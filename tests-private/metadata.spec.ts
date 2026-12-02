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
    if(url.pathname.endsWith('/metadata/details'))return route.fulfill({json:{kind:'movie',id:'42',title:'Provider title',genres:['Provider genre'],synopsis:'Provider description',runtime:100,seasons:[]}});
    if(url.pathname.endsWith('/metadata')){
      if(mode==='disabled')return route.fulfill({status:503,json:{error:'Metadata provider not configured',code:'TMDB_TERMS_REQUIRED'}});
      return route.fulfill({json:{results:mode==='empty'?[]:[{kind:'movie',id:'42',title:'Synthetic match',year:2025,synopsis:'Provider description'}]}});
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
  await page.getByRole('button',{name:'Open Synthetic',exact:true}).click();
  await page.getByText('Metadata and notes',{exact:true}).click();
  await page.getByRole('button',{name:'Load live TMDB details'}).click();
  await expect(page.getByText('Provider description',{exact:true})).toBeVisible();
  expect(records.length).toBe(1);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Synthetic',exact:true})).toBeVisible();
  await expect(page.getByText('Provider description',{exact:true})).toHaveCount(0);
});
