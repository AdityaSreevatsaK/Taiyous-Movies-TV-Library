// Restricted OOXML reader for a tabular first worksheet; no scripts, formulas, remote relationships or extraction to disk.
const LIMIT=16_000_000;
interface Part {name:string;method:number;flags:number;crc:number;compressed:number;size:number;offset:number}
const decoder=new TextDecoder('utf-8',{fatal:true});
function crc32(bytes:Uint8Array):number{
  let crc=0xffffffff;
  for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
}
function zip(buffer:ArrayBuffer){
  if(buffer.byteLength<22||buffer.byteLength>20_000_000)throw new Error('Invalid or oversized workbook');
  const view=new DataView(buffer),bytes=new Uint8Array(buffer);
  const u16=(n:number)=>view.getUint16(n,true),u32=(n:number)=>view.getUint32(n,true);
  let end=-1;
  for(let i=buffer.byteLength-22;i>=Math.max(0,buffer.byteLength-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===buffer.byteLength){end=i;break;}
  if(end<0||u16(end+4)!==0||u16(end+6)!==0||u16(end+8)!==u16(end+10))throw new Error('Unsupported ZIP directory');
  const count=u16(end+10),size=u32(end+12),start=u32(end+16);
  if(count>2048||start+size!==end)throw new Error('Invalid ZIP directory');
  let p=start;const parts=new Map<string,Part>();
  for(let i=0;i<count;i++){
    if(p+46>end||u32(p)!==0x02014b50)throw new Error('Invalid ZIP entry');
    const length=u16(p+28),extra=u16(p+30),comment=u16(p+32),next=p+46+length+extra+comment;
    if(next>end||u16(p+34)!==0)throw new Error('Invalid ZIP entry');
    const name=decoder.decode(bytes.subarray(p+46,p+46+length));
    if(!name||name.includes('\\')||name.startsWith('/')||name.split('/').includes('..')||parts.has(name))throw new Error('Unsafe or duplicate ZIP entry');
    parts.set(name,{name,flags:u16(p+8),method:u16(p+10),crc:u32(p+16),compressed:u32(p+20),size:u32(p+24),offset:u32(p+42)});
    p=next;
  }
  if(p!==end)throw new Error('Invalid ZIP directory size');
  let total=0;
  async function read(name:string):Promise<string>{
    const part=parts.get(name);
    if(!part)throw new Error('Workbook part missing: '+name);
    if(part.flags&1||![0,8].includes(part.method)||part.size>LIMIT||part.compressed>20_000_000||part.offset+30>start)throw new Error('Unsupported or oversized workbook part');
    const o=part.offset;
    if(u32(o)!==0x04034b50||u16(o+8)!==part.method||(u16(o+6)&1))throw new Error('Invalid local ZIP entry');
    const offset=o+30+u16(o+26)+u16(o+28);
    if(offset+part.compressed>start||decoder.decode(bytes.subarray(o+30,o+30+u16(o+26)))!==name)throw new Error('Invalid ZIP entry bounds');
    total+=part.size;if(total>32_000_000)throw new Error('Workbook expansion exceeds limit');
    const compressed=bytes.slice(offset,offset+part.compressed);
    let result:Uint8Array;
    if(part.method===0)result=compressed;
    else{
      const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const reader=stream.getReader(),chunks:Uint8Array[]=[];let received=0;
      try{while(true){const {done,value}=await reader.read();if(done)break;received+=value.byteLength;if(received>part.size||received>LIMIT)throw new Error('Workbook expansion exceeds declared size');chunks.push(value);}}
      finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
      result=new Uint8Array(received);let pos=0;for(const chunk of chunks){result.set(chunk,pos);pos+=chunk.byteLength;}
    }
    if(result.byteLength!==part.size||crc32(result)!==part.crc)throw new Error('Workbook integrity check failed');
    return decoder.decode(result);
  }
  return {read,has:(name:string)=>parts.has(name)};
}
const elements=(root:Document|Element,name:string)=>Array.from(root.getElementsByTagNameNS('*',name));
function xml(text:string):Document{
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw new Error('Unsafe workbook XML');
  const doc=new DOMParser().parseFromString(text,'application/xml');
  if(elements(doc,'parsererror').length)throw new Error('Malformed workbook XML');
  return doc;
}
function sheetPath(target:string):string{
  const path=target.startsWith('/')?target.slice(1):'xl/'+target;
  if(!/^xl\/worksheets\/[a-zA-Z0-9_.-]+\.xml$/.test(path))throw new Error('Unsupported worksheet relationship');
  return path;
}
function column(ref:string):number{
  const m=/^([A-Z]{1,3})[1-9][0-9]*$/.exec(ref);
  if(!m)throw new Error('Invalid cell reference');
  let c=0;for(const ch of m[1]!)c=c*26+ch.charCodeAt(0)-64;
  if(c>30)throw new Error('Workbook has more than 30 columns');
  return c-1;
}
function excelDate(value:string,date1904:boolean):string{
  if(!/^\d+(?:\.0+)?$/.test(value))return value;
  const n=Number(value);
  if(!Number.isSafeInteger(n)||n>110000||(!date1904&&n<=60))throw new Error('Unsupported Excel date serial');
  const base=date1904?Date.UTC(1904,0,1):Date.UTC(1899,11,30);
  return new Date(base+n*86400000).toISOString().slice(0,10);
}
const csvCell=(s:string)=>'"'+s.replace(/"/g,'""')+'"';
export type WorkbookSheet={name:string;rows:string[][];date1904:boolean};
export async function readWorkbook(buffer:ArrayBuffer,firstOnly=false):Promise<WorkbookSheet[]>{
  const archive=zip(buffer);
  if(archive.has('xl/vbaProject.bin'))throw new Error('Macro-enabled workbooks are not accepted');
  const workbook=xml(await archive.read('xl/workbook.xml'));
  const sheets=elements(workbook,'sheet').filter(s=>!['hidden','veryHidden'].includes(s.getAttribute('state')??''));
  if(!sheets.length||sheets.length>20)throw new Error('Unsupported worksheet count');
  const rels=xml(await archive.read('xl/_rels/workbook.xml.rels'));
  const shared=archive.has('xl/sharedStrings.xml')?elements(xml(await archive.read('xl/sharedStrings.xml')),'si').map(x=>elements(x,'t').map(t=>t.textContent??'').join('')):[];
  if(shared.length>300000)throw new Error('Too many shared strings');
  const result:WorkbookSheet[]=[];let totalRows=0;
  for(const first of (firstOnly?sheets.slice(0,1):sheets)){
  const relationship=first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')??first.getAttribute('r:id');
  const rel=elements(rels,'Relationship').find(x=>x.getAttribute('Id')===relationship);
  if(!rel||rel.getAttribute('TargetMode')==='External'||!rel.getAttribute('Type')?.endsWith('/worksheet'))throw new Error('Invalid worksheet relationship');
  const target=rel.getAttribute('Target');if(!target)throw new Error('Missing worksheet path');
  const sheet=xml(await archive.read(sheetPath(target)));
  const source=elements(sheet,'row');
  totalRows+=source.length;if(totalRows>10001)throw new Error('Workbook contains too many rows');
  const rows:string[][]=[];
  const date1904=['1','true'].includes(elements(workbook,'workbookPr')[0]?.getAttribute('date1904')??'');
  for(const node of source){
    const row:string[]=[];const used=new Set<number>();
    for(const cell of elements(node,'c')){
      const ref=cell.getAttribute('r');if(!ref)throw new Error('Missing cell reference');
      if(elements(cell,'f').length)throw new Error('Formula cells are not accepted; paste values before import');
      const type=cell.getAttribute('t')??'n',raw=elements(cell,'v')[0]?.textContent??'';
      if(!raw&&type!=='inlineStr')continue;
      const index=column(ref);
      if(used.has(index))throw new Error('Duplicate worksheet cell');used.add(index);
      let value=raw;
      if(type==='s'){
        if(!/^\d+$/.test(raw)||shared[Number(raw)]===undefined)throw new Error('Invalid shared string index');
        value=shared[Number(raw)]!;
      }else if(type==='inlineStr')value=elements(cell,'t').map(x=>x.textContent??'').join('');
      else if(!['n','str','d','b'].includes(type))throw new Error('Unsupported worksheet cell type');
      if(value.length>10000)throw new Error('Worksheet cell too long');
      row[index]=value;
    }
    if(row.some(s=>s?.trim()))rows.push(Array.from({length:row.length},(_,i)=>row[i]??''));
  }
  result.push({name:first.getAttribute('name')??'Worksheet',rows,date1904});
  }
  return result;
}
export function sheetToCsv(sheet:WorkbookSheet):string{
  const {rows,date1904}=sheet;
  const header=rows[0];
  if(!header)throw new Error('Empty worksheet');
  const watch=header.findIndex(x=>x.trim().toLowerCase()==='watch_date');
  let output='';
  for(const [i,row] of rows.entries()){
    if(row.length>header.length)throw new Error('Worksheet row has unexpected columns');
    const values=Array.from({length:header.length},(_,j)=>i>0&&j===watch?excelDate(row[j]??'',date1904):row[j]??'');
    output+=values.map(csvCell).join(',')+'\n';
    if(output.length>2_000_000)throw new Error('Converted workbook exceeds CSV limit');
  }
  return output;
}

export async function xlsxToCsv(buffer:ArrayBuffer):Promise<string>{return sheetToCsv((await readWorkbook(buffer,true))[0]!);}
