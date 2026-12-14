import {normaliseImportYear,validImportYear} from './import-year';
import {newPersonalRecord,parsePersonalRecord,recordViewing,type PersonalRecord} from './records';
import type {VideoEntry,VideoProgress} from '../domain/types';

// RFC 4180-style quoted fields, escaped quotes, CRLF, embedded newlines; no formula execution.
export function parseCsv(text:string):string[][] {
  if(text.length>2_000_000)throw new Error('CSV exceeds size limit');
  const rows:string[][]=[]; let row:string[]=[],field='',quoted=false,closed=false;
  const add=()=>{row.push(field);field='';closed=false;if(row.length>30)throw new Error('Too many columns');};
  const finish=()=>{add();if(row.some(v=>v.trim()))rows.push(row);row=[];if(rows.length>10001)throw new Error('Too many rows');};
  text=text.replace(/^\uFEFF/,'');
  for(let i=0;i<text.length;i++){
    const c=text[i]!;
    if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
    if(c===','){add();continue;}
    if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;finish();continue;}
    if(closed)throw new Error('Unexpected text after closing quote');
    if(c==='"'){if(field)throw new Error('Unexpected quote');quoted=true;continue;}
    field+=c;
  }
  if(quoted)throw new Error('Unclosed quoted field');
  if(field||row.length||closed)finish();
  return rows;
}
export const duplicateKey=(entry:VideoEntry)=>[entry.kind,entry.title.normalize('NFKC').trim().toLowerCase(),entry.releaseYear??''].join('|');
export function importCsv(text:string,existing:PersonalRecord[],id:()=>string=()=>crypto.randomUUID(),now=new Date().toISOString()):{records:PersonalRecord[];skipped:string[]}{
  const [header,...rows]=parseCsv(text);
  if(!header)throw new Error('Empty CSV');
  const columns=header.map(v=>v.trim().toLowerCase());
  if(new Set(columns).size!==columns.length||!columns.includes('title')||!columns.includes('kind'))throw new Error('CSV requires unique title and kind headers');
  const seen=new Set(existing.map(r=>duplicateKey(r.entry))),records:PersonalRecord[]=[],skipped:string[]=[];
  for(const [index,row] of rows.entries()){
    if(row.length!==columns.length)throw new Error('Row '+(index+2)+': column count mismatch');
    const get=(key:string)=>row[columns.indexOf(key)]?.trim()??'';
    const title=get('title'),kind=get('kind').toLowerCase(),year=normaliseImportYear(get('year')),rating=get('rating'),status=get('status').toLowerCase()||'planned',date=get('watch_date');
    if(kind!=='movie'&&kind!=='tv')throw new Error('Row '+(index+2)+': kind must be movie or tv');
    if(!validImportYear(year))throw new Error('Row '+(index+2)+': invalid release year');
    const base={id:id(),title,aliases:[],genres:[],...(year?{releaseYear:Number(year)}:{})};
    const entry:VideoEntry=kind==='movie'?{...base,kind}:{...base,kind,seasons:[]};
    const key=duplicateKey(entry);
    if(seen.has(key)){skipped.push(title);continue;}
    let record=newPersonalRecord(entry,now);
    const progress:VideoProgress=kind==='movie'
      ?{kind,mediaId:entry.id,watched:status==='completed',status:status as 'planned'|'completed'|'dropped',updatedAt:now}
      :{kind,mediaId:entry.id,watchedEpisodeIds:[],status:status as 'planned'|'watching'|'completed'|'paused'|'dropped',updatedAt:now};
    record=parsePersonalRecord({...record,progress,annotations:{...record.annotations,rating:rating?Number(rating):null,notes:get('notes')}});
    if(date)record=recordViewing(record,{id:id(),date});
    seen.add(key);records.push(record);
  }
  return {records,skipped};
}
