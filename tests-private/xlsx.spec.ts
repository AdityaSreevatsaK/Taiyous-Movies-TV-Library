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
  await page.getByRole('link',{name:'Settings',exact:true}).click();
  const input=page.getByLabel('Choose Excel, CSV or JSON');
  await input.setInputFiles({name:'formula.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:workbook(true)});
  await expect(page.getByRole('status',{name:'Library notice'})).toContainText('Formula cells');
  await input.setInputFiles({name:'titles.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:workbook()});
  await expect(page.getByText(/1 new titles/)).toBeVisible();
  await page.getByRole('button',{name:'Confirm import'}).click();
  await expect(page.getByRole('heading',{name:'Imported fictional film'})).toBeVisible();
  await page.getByRole('link',{name:'Open Imported fictional film'}).click();
  await expect(page.getByRole('button',{name:'Rate 8 out of 10',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
  expect(records).toHaveLength(1);
});

function legacyWorkbook(bulk=false){const cell=(ref:string,value:string)=>'<c r="'+ref+'" t="inlineStr"><is><t>'+value+'</t></is></c>';const sheet=(rows:string[][])=>'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((value,j)=>cell(String.fromCharCode(65+j)+(i+1),value)).join('')+'</row>').join('')+'</sheetData></worksheet>';return zip({'xl/workbook.xml':'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Confirmed" sheetId="1" r:id="rId1"/><sheet name="IDK" sheetId="2" r:id="rId2"/></sheets></workbook>','xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>','xl/worksheets/sheet1.xml':sheet(bulk?[['Name','Status'],...Array.from({length:100},(_,i)=>['Fictional batch title '+(i+1),i%2?'Completed':''])]:[['Drama'],['Sl No','Name','Year','No. Of Episodes','Status','Personal Opinion'],['1','Fictional film','2020','Movie','Completed','Keep my note']]),'xl/worksheets/sheet2.xml':sheet(bulk?[['Name']]:[['Name'],['Fictional series (2022)']])});}
test('legacy multi-sheet extraction checks TMDB and previews before any private write',async({page})=>{
 let writes=0,searches=0;const records:any[]=[];
 await page.route('**/api/private/**',async route=>{const req=route.request(),url=new URL(req.url());if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});if(url.pathname.endsWith('/records')){if(req.method()==='POST'){writes++;const op=req.postDataJSON(),remote={key:op.key,revision:1,value:op.value};records.push(remote);return route.fulfill({json:{status:'applied',remote}});}return route.fulfill({json:{records,next:null}});}if(url.pathname.endsWith('/metadata')){searches++;const kind=url.searchParams.get('kind'),q=url.searchParams.get('q');expect(q).not.toContain('Keep my note');return route.fulfill({json:{results:[{kind,id:kind==='movie'?'42':'43',title:q,year:kind==='movie'?2020:2022,originalLanguage:'ko',poster:'/synthetic.png'}]}});}if(url.pathname.endsWith('/metadata/poster'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPfoAAAAASUVORK5CYII=','base64')});if(url.pathname.endsWith('/metadata/catalogue'))return route.fulfill({json:{items:[]}});return route.fulfill({status:404});});
 await page.goto('/settings');await page.getByLabel('Choose Excel, CSV or JSON').setInputFiles({name:'Drama.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:legacyWorkbook()});await expect(page.getByText(/2 extracted rows/)).toBeVisible();expect(writes).toBe(0);expect(searches).toBe(0);
 await expect(page.getByText('Blank viewing statuses default to Planned.')).toBeVisible();await page.getByRole('button',{name:'Check with TMDB'}).click();await expect(page.getByText(/2 ready ·/)).toBeVisible();expect(searches).toBe(2);expect(writes).toBe(0);await expect(page.getByRole('article')).toHaveCount(0);await page.getByRole('button',{name:'Ready (2)',exact:true}).click();await expect(page.getByRole('article')).toHaveCount(2);await expect(page.getByText(/TMDB: Fictional film · 2020 · Korean/)).toBeVisible();await expect(page.getByRole('article',{name:'Fictional film',exact:true}).locator('img')).toHaveAttribute('src',/synthetic.png/);await expect(page.getByRole('textbox',{name:'Title',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Import ready titles (2)'}).click();await expect(page.getByText(/2 new titles/)).toBeVisible();expect(writes).toBe(0);
 await page.getByRole('button',{name:'Confirm import'}).click();await expect.poll(()=>writes).toBe(2);expect(records.map(x=>[x.value.entry.kind,x.value.progress.status,x.value.entry.sourceIds[0].id])).toEqual(expect.arrayContaining([['movie','completed','42'],['tv','planned','43']]));expect(records.find(x=>x.value.entry.kind==='movie').value.annotations.notes).toContain('Keep my note');expect(records.every(x=>x.value.annotations.rating===null)).toBe(true);
});

test('ambiguous import displays visual candidate choices and only imports a confirmed selection',async({page})=>{
 let writes=0;await page.route('**/api/private/**',route=>{const req=route.request(),url=new URL(req.url());if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});if(req.method()==='POST'){writes++;return route.fulfill({status:409});}if(url.pathname.endsWith('/records'))return route.fulfill({json:{records:[],next:null}});if(url.pathname.endsWith('/metadata')){const kind=url.searchParams.get('kind'),title=url.searchParams.get('q');return route.fulfill({json:{results:kind==='movie'?[{kind,id:'41',title,year:2020,originalLanguage:'en',poster:'/first.jpg'},{kind,id:'42',title,year:2020,originalLanguage:'ko',poster:'/second.jpg'}]:[{kind,id:'43',title,year:2022,originalLanguage:'ja',poster:'/third.jpg'}]}});}if(url.pathname.endsWith('/metadata/poster'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPfoAAAAASUVORK5CYII=','base64')});return route.fulfill({status:404});});
 await page.setViewportSize({width:390,height:750});await page.goto('/settings');await page.getByLabel('Choose Excel, CSV or JSON').setInputFiles({name:'Drama.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:legacyWorkbook()});await expect(page.getByText(/2 extracted rows/)).toBeVisible();await expect(page.getByText('Blank viewing statuses default to Planned.')).toBeVisible();await page.getByRole('button',{name:'Check with TMDB'}).click();await expect(page.getByText('Matching complete. Confident matches are ready to import.')).toBeVisible();await expect(page.getByRole('article')).toHaveCount(1);const card=page.getByRole('article',{name:'Fictional film',exact:true});await expect(card.getByRole('button',{name:/Fictional film 2020 · Korean/})).toBeVisible();await expect(card.locator('img')).toHaveCount(2);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);await card.getByRole('button',{name:/Fictional film 2020 · Korean/}).click();await expect(page.getByText(/2 ready ·/)).toBeVisible();await expect(page.getByRole('article')).toHaveCount(0);await page.getByRole('button',{name:'Import ready titles (2)'}).click();await expect(page.getByText(/2 new titles/)).toBeVisible();expect(writes).toBe(0);
});

test('100 exact matches require no individual review and remain unwritten before final confirmation',async({page})=>{
 test.setTimeout(60000);let searches=0,writes=0,active=0,peak=0;
 await page.route('**/api/private/**',async route=>{const req=route.request(),url=new URL(req.url());if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});if(req.method()==='POST'){writes++;return route.fulfill({status:409});}if(url.pathname.endsWith('/records'))return route.fulfill({json:{records:[],next:null}});if(url.pathname.endsWith('/metadata')){const title=url.searchParams.get('q')!,id=String(1000+(++searches));active++;peak=Math.max(peak,active);await new Promise(resolve=>setTimeout(resolve,350));try{return await route.fulfill({json:{results:[{kind:'movie',id,title,year:2020,originalLanguage:'en'}]}});}finally{active--;}}return route.fulfill({status:404});});
 await page.goto('/settings');await page.getByLabel('Choose Excel, CSV or JSON').setInputFiles({name:'Movies.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:legacyWorkbook(true)});await expect(page.getByText(/100 extracted rows/)).toBeVisible();await page.getByRole('button',{name:'Check with TMDB'}).click();await expect(page.getByText(/100 ready · 0 need review/)).toBeVisible({timeout:45000});await expect(page.getByRole('article')).toHaveCount(0);expect(searches).toBe(100);expect(peak).toBeGreaterThan(1);expect(peak).toBeLessThanOrEqual(4);expect(writes).toBe(0);await page.getByRole('button',{name:'Ready (100)',exact:true}).click();await expect(page.getByRole('article')).toHaveCount(12);await expect(page.getByText('Page 1 of 9')).toBeVisible();await page.getByRole('button',{name:'Import ready titles (100)',exact:true}).click();await expect(page.getByText(/100 new titles/)).toBeVisible();expect(writes).toBe(0);
});

test('Excel is accessible directly from Add titles and closing an unconfirmed import never writes',async({page})=>{
 let writes=0;
 await page.route('**/api/private/**',route=>{const req=route.request();if(req.url().endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});if(req.method()==='POST'){writes++;return route.fulfill({status:409});}return route.fulfill({json:{records:[],next:null}});});
 await page.setViewportSize({width:390,height:750});await page.goto('/library');await page.getByRole('button',{name:'+ Add titles',exact:true}).click();await expect(page.getByRole('heading',{name:'Import from Excel',exact:true})).toBeVisible();await page.getByLabel('Choose Excel, CSV or JSON').setInputFiles({name:'titles.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:workbook()});await expect(page.getByText(/1 new titles/)).toBeVisible();expect(writes).toBe(0);
 page.once('dialog',dialog=>dialog.dismiss());await page.getByRole('button',{name:'− Close add titles',exact:true}).click();await expect(page.getByRole('button',{name:'Confirm import'})).toBeVisible();
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'− Close add titles',exact:true}).click();await expect(page).toHaveURL(/\/library$/);await page.getByRole('button',{name:'+ Add titles',exact:true}).click();await expect(page.getByRole('button',{name:'Confirm import'})).toHaveCount(0);expect(writes).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
