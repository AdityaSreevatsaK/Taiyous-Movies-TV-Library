import {test,expect} from '@playwright/test';
test('TMDB search shows activation errors, empty results and selectable matches inline',async({page})=>{
  let mode:'disabled'|'empty'|'results'='disabled';
  const records: any[]=[];
  await page.route('**/api/private/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});
    if(url.pathname.endsWith('/metadata/logo'))return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="black"/></svg>'});
    if(url.pathname.endsWith('/records')){
      if(route.request().method()==='POST'){const op=route.request().postDataJSON();const remote={key:op.key,revision:op.baseRevision+1,value:op.value};records.push(remote);return route.fulfill({json:{status:'applied',remote}});}
      return route.fulfill({json:{records,next:null}});
    }
    if(url.pathname.endsWith('/metadata/details'))return route.fulfill({json:{kind:'movie',id:'42',title:'Provider title',genres:['Provider genre'],synopsis:'Provider description',runtime:100,poster:'/synthetic.png',seasons:[]}});
    if(url.pathname.endsWith('/metadata/poster'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPfoAAAAASUVORK5CYII=','base64')});
    if(url.pathname.endsWith('/metadata')){
      if(mode==='disabled')return route.fulfill({status:503,json:{error:'Metadata provider not configured',code:'TMDB_TERMS_REQUIRED'}});
      return route.fulfill({json:{results:mode==='empty'?[]:[{kind:'movie',id:'42',title:'Synthetic match',year:2025,synopsis:'Provider description',poster:'/synthetic.png'}]}});
    }
    return route.fulfill({status:404});
  });
  await page.goto('/private');
  await expect(page.getByRole('heading',{name:'My library.'})).toBeVisible();
  await page.getByRole('button',{name:'Add titles'}).click();
  await page.getByLabel('Title',{exact:true}).fill('Synthetic');
  await page.getByRole('button',{name:'Find on TMDB'}).click();
  await expect(page.getByRole('status')).toContainText('TMDB_TERMS_APPROVED=true');
  mode='empty';await page.getByRole('button',{name:'Find on TMDB'}).click();
  await expect(page.getByRole('status')).toContainText('No matching movies');
  mode='results';await page.getByRole('button',{name:'Find on TMDB'}).click();
  await expect(page.getByRole('status')).toContainText('1 match found');
  await expect(page.getByRole('button',{name:'Add selected title'})).toBeVisible();
  await expect(page.locator('.metadata-match img')).toHaveAttribute('src',/metadata\/poster/);
  await page.getByLabel('Kind',{exact:true}).selectOption('tv');
  await expect(page.getByRole('button',{name:'Add selected title'})).toHaveCount(0);
  await page.getByLabel('Kind',{exact:true}).selectOption('movie');
  await page.getByRole('button',{name:'Find on TMDB'}).click();
  await page.getByRole('button',{name:'Add selected title'}).click();
  await expect(page.getByText(/0 pending/)).toBeVisible();
  await expect.poll(()=>records.length).toBe(1);
  expect(records[0].value.entry).toMatchObject({title:'Synthetic',genres:[],sourceIds:[{provider:'tmdb',id:'42'}]});
  expect(records[0].value.entry).not.toHaveProperty('synopsis');
  expect(records[0].value.entry).not.toHaveProperty('releaseYear');
  expect(records[0].value.entry).not.toHaveProperty('artwork');
  expect(records[0].value.entry).not.toHaveProperty('poster');
  await expect(page.locator('.poster-tile img')).toHaveAttribute('src',/metadata\/poster/);
  await page.getByRole('button',{name:'Open Synthetic',exact:true}).click();
  await page.getByText('Metadata and notes',{exact:true}).click();
  await page.getByRole('button',{name:'Load live TMDB details'}).click();
  await expect(page.getByText('Provider description',{exact:true})).toBeVisible();
  expect(records.length).toBe(1);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Synthetic',exact:true})).toBeVisible();
  await expect(page.getByText('Provider description',{exact:true})).toHaveCount(0);
});


test('link an existing title without replacing any personal fields',async({page})=>{
  const initial={schemaVersion:2,entry:{id:'existing-film',kind:'movie',title:'Fictional existing film',aliases:['Personal alias'],genres:['Drama'],releaseYear:2024},progress:{kind:'movie',mediaId:'existing-film',status:'completed',watched:true,updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:9,notes:'Personal notes',seasonRatings:[],favourite:true,collections:['Weekend']},history:[{id:'event-1',date:'2026-11-28'}]};
  let record={key:'movie:existing-film',revision:1,value:initial};let writes=0;
  await page.route('**/api/private/**',async route=>{const url=new URL(route.request().url());
    if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-link-owner'}});
    if(url.pathname.endsWith('/records')){if(route.request().method()==='POST'){const op=route.request().postDataJSON();expect(op.key).toBe(record.key);expect(op.baseRevision).toBe(1);writes++;record={key:op.key,revision:2,value:op.value};return route.fulfill({json:{status:'applied',remote:record}});}return route.fulfill({json:{records:[record],next:null}});}
    if(url.pathname.endsWith('/metadata/details'))return route.fulfill({json:{kind:'movie',id:'42',genres:[],poster:'/synthetic.png',seasons:[]}});
    if(url.pathname.endsWith('/metadata/poster'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPfoAAAAASUVORK5CYII=','base64')});
    if(url.pathname.endsWith('/metadata'))return route.fulfill({json:{results:[{kind:'movie',id:'42',title:'Fictional provider match',year:2025,poster:'/synthetic.png',synopsis:'Transient description'}]}});
    return route.fulfill({status:404});
  });
  await page.goto('/private');await page.getByRole('button',{name:'Open Fictional existing film'}).click();await page.getByText('Metadata and notes',{exact:true}).click();await page.getByRole('button',{name:'Find matching title'}).click();await page.getByRole('button',{name:'Link Fictional provider match'}).click();await expect.poll(()=>writes).toBe(1);await expect(page.getByText(/0 pending/)).toBeVisible();expect(record.value).toEqual({...initial,entry:{...initial.entry,sourceIds:[{provider:'tmdb',id:'42'}]}});await page.getByRole('button',{name:'Back to library'}).click();await expect(page.locator('.poster-tile img')).toHaveAttribute('src',/metadata\/poster/);await page.reload();await expect(page.getByRole('heading',{name:'Fictional existing film'})).toBeVisible();await expect(page.locator('.poster-tile img')).toHaveAttribute('src',/metadata\/poster/);expect(writes).toBe(1);
});
