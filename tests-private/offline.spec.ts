import {openCloud,syncCloud,expectSyncEnabled} from './cloud-control';
import {expect,test} from '@playwright/test';
test('authenticated library opens without a passphrase and saves to cloud only',async({page,context})=>{
  const records=new Map<string,{key:string;revision:number;value:unknown}>();
  let signedIn=true;
  await page.route('**/api/private/**',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(!signedIn)return route.fulfill({status:401,json:{error:'Sign-in required'}});
    if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});
    if(url.pathname.endsWith('/logout')){signedIn=false;return route.fulfill({json:{ok:true}});}
    if(url.pathname.endsWith('/records')&&req.method()==='GET')return route.fulfill({json:{records:[...records.values()],next:null}});
    if(url.pathname.endsWith('/records')&&req.method()==='POST'){
      const op=req.postDataJSON(),remote={key:op.key,revision:op.baseRevision+1,value:op.value};
      records.set(op.key,remote);return route.fulfill({json:{status:'applied',remote}});
    }
    return route.fulfill({status:404});
  });
  await page.goto('/private');
  await expect(page.getByRole('heading',{name:'My library.'})).toBeVisible();
  await expect(page.getByLabel('Offline vault passphrase',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Add titles'}).click();
  await page.getByLabel('Title',{exact:true}).fill('Synthetic cloud film');
  await page.getByRole('button',{name:'Add title',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Synthetic cloud film'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
  expect(records.size).toBe(1);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Synthetic cloud film'})).toBeVisible();
  await expect.poll(()=>page.evaluate(async()=>({databases:(await indexedDB.databases()).length,local:localStorage.length,session:sessionStorage.length,workers:(await navigator.serviceWorker.getRegistrations()).length}))).toEqual({databases:0,local:0,session:0,workers:0});
  await context.setOffline(true);
  await expect(page.getByText('Offline. Reconnect',{exact:false})).toBeVisible();
  await expect(page.getByRole('button',{name:'Open Synthetic cloud film'})).toBeEnabled();
  await page.getByRole('button',{name:'Open Synthetic cloud film'}).click();
  await expect(page.getByRole('button',{name:'Rate 8 out of 10',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'My Library',exact:true}).click();
  await context.setOffline(false);
  await expectSyncEnabled(page);
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Synthetic cloud film'})).toHaveCount(0);
  await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Synthetic cloud film'})).toHaveCount(0);
});
