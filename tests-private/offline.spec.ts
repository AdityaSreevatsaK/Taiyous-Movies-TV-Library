import {expect,test} from '@playwright/test';
test('private vault survives offline reload, rejects wrong password and synchronises after reconnecting',async({page,context})=>{
  const records=new Map<string,{key:string;revision:number;value:unknown}>();
  const handler:Parameters<typeof page.route>[1]=async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});
    if(url.pathname.endsWith('/records')&&req.method()==='GET')return route.fulfill({json:{records:[...records.values()],next:null}});
    if(url.pathname.endsWith('/records')&&req.method()==='POST'){
      const op=req.postDataJSON();
      const existing=records.get(op.key);
      if((existing?.revision??0)!==op.baseRevision)return route.fulfill({status:409,json:{status:'conflict',remote:existing??{key:op.key,revision:0,value:null}}});
      const remote={key:op.key,revision:op.baseRevision+1,value:op.value};
      records.set(op.key,remote);
      return route.fulfill({json:{status:'applied',remote}});
    }
    return route.fulfill({status:404});
  };
  await page.route('**/api/private/**',handler);
  await page.goto('/private');
  await page.getByLabel('Offline vault passphrase').fill('synthetic-passphrase-123');
  await page.getByRole('button',{name:'Open trusted-device library'}).click();
  await expect(page.getByRole('heading',{name:'My library.'})).toBeVisible();
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await page.getByLabel('Title',{exact:true}).fill('Synthetic offline film');
  await page.getByRole('button',{name:'Add title',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Synthetic offline film'})).toBeVisible();
  await expect.poll(()=>records.size).toBe(1);
  await expect(page.getByRole('button',{name:'Synchronise',exact:true})).toBeEnabled();
  await page.unroute('**/api/private/**');
  await context.setOffline(true);
  await page.reload();
  await page.getByLabel('Offline vault passphrase').fill('incorrect-passphrase-123');
  await page.getByRole('button',{name:'Open trusted-device library'}).click();
  await expect(page.getByRole('status')).toContainText('Wrong passphrase');
  await page.getByLabel('Offline vault passphrase').fill('synthetic-passphrase-123');
  await page.getByRole('button',{name:'Open trusted-device library'}).click();
  await expect(page.getByRole('heading',{name:'Synthetic offline film'})).toBeVisible();
  await page.getByLabel('Your rating').selectOption('9');
  await expect(page.getByLabel('Your rating')).toHaveValue('9');
  await expect(page.getByText(/1 pending/)).toBeVisible();
  await page.route('**/api/private/**',handler);
  await context.setOffline(false);
  await expect.poll(()=>Array.from(records.values()).map(r=>({revision:r.revision,rating:(r.value as {annotations?:{rating?:number}})?.annotations?.rating}))).toEqual([{revision:2,rating:9}]);
  await expect(page.getByText(/0 pending/)).toBeVisible();
});
