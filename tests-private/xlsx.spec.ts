import {expect,test} from '@playwright/test';
// Minimal stored ZIP fixture. The import path must reject formulas, not evaluate them.
function zip(parts:Record<string,string>):Buffer{
  const local:Buffer[]=[],central:Buffer[]=[];let offset=0;
  for(const [name,content] of Object.entries(parts)){
    const n=Buffer.from(name),data=Buffer.from(content);
    let crc=0xffffffff;
    for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    crc=(crc^0xffffffff)>>>0;
    const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt32LE(crc,14);l.writeUInt32LE(data.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(n.length,26);
    local.push(l,n,data);
    const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
    central.push(c,n);offset+=l.length+n.length+data.length;
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(Object.keys(parts).length,8);end.writeUInt16LE(Object.keys(parts).length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,directory,end]);
}
function workbook(formula=false){
  return zip({
    'xl/workbook.xml':'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Titles" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml':'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>title</t></is></c><c r="B1" t="inlineStr"><is><t>kind</t></is></c><c r="C1" t="inlineStr"><is><t>rating</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Imported fictional film</t></is></c><c r="B2" t="inlineStr"><is><t>movie</t></is></c><c r="C2">'+(formula?'<f>4+4</f>':'')+'<v>8</v></c></row></sheetData></worksheet>'
  });
}
test('Excel preview validates and imports rows, rejects formula cells',async({page})=>{
  const records:unknown[]=[];
  await page.route('**/api/private/**',async route=>{
    if(route.request().url().endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});
    if(route.request().method()==='POST'){const op=route.request().postDataJSON();const remote={key:op.key,revision:1,value:op.value};records.push(remote);return route.fulfill({json:{status:'applied',remote}});}
    return route.fulfill({json:{records,next:null}});
  });
  await page.goto('/private');
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  const input=page.getByLabel('Choose Excel, CSV or JSON');
  await input.setInputFiles({name:'formula.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:workbook(true)});
  await expect(page.getByRole('status',{name:'Library notice'})).toContainText('Formula cells');
  await input.setInputFiles({name:'titles.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:workbook()});
  await expect(page.getByText(/1 new titles/)).toBeVisible();
  await page.getByRole('button',{name:'Confirm import'}).click();
  await expect(page.getByRole('heading',{name:'Imported fictional film'})).toBeVisible();
  await page.getByRole('button',{name:'Open Imported fictional film'}).click();
  await expect(page.getByRole('button',{name:'Rate 8 out of 10',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
  expect(records).toHaveLength(1);
});
