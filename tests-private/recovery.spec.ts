import {test,expect,type Page,type Route} from '@playwright/test';
import type {PersonalRecord} from '../src/private/records';
import type {RemoteRecord,WriteOperation} from '../src/private/sync';
const title='Synthetic two-device film';
const initial:PersonalRecord={schemaVersion:2,entry:{id:'movie-conflict',kind:'movie',title,aliases:[],genres:[]},progress:{kind:'movie',mediaId:'movie-conflict',status:'planned',watched:false,updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:null,seasonRatings:[],notes:'',favourite:false},history:[]};
const key='movie:movie-conflict';
function backend(){
  let remote:RemoteRecord={key,revision:1,value:initial};
  let lastOperation:string|null=null,loseResponse=false,writes=0;
  const handler=async(route:Route)=>{
    const request=route.request(),url=new URL(request.url());
    if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-conflict-owner'}});
    if(url.pathname.endsWith('/records')&&request.method()==='GET')return route.fulfill({json:{records:[remote],next:null}});
    if(url.pathname.endsWith('/records')&&request.method()==='POST'){
      const op=request.postDataJSON() as WriteOperation;
      if(op.key!==key)return route.fulfill({status:400,json:{error:'Unexpected key'}});
      if(op.id===lastOperation&&op.baseRevision+1===remote.revision)return route.fulfill({json:{status:'applied',remote}});
      if(op.baseRevision!==remote.revision)return route.fulfill({status:409,json:{status:'conflict',remote}});
      writes++;remote={key,revision:remote.revision+1,value:op.value};lastOperation=op.id;
      if(loseResponse){loseResponse=false;return route.abort('failed');}
      return route.fulfill({json:{status:'applied',remote}});
    }
    if(url.pathname.endsWith('/logout'))return route.fulfill({json:{ok:true}});
    return route.fulfill({status:404});
  };
  return {handler,get remote(){return remote;},get writes(){return writes;},loseNext(){loseResponse=true;}};
}
async function open(page:Page,handler:(route:Route)=>Promise<void>){
  await page.route('**/api/private/**',handler);await page.goto('/private');
  await expect(page.getByRole('heading',{name:title})).toBeVisible();
  await page.getByRole('button',{name:'Open '+title}).click();
  await expect(page.getByRole('button',{name:'Synchronise',exact:true})).toBeEnabled();
}
test('two online devices preserve conflicting edits and explicitly resolve them',async({browser})=>{
  const a=await browser.newContext(),b=await browser.newContext(),server=backend();
  try{
    const pa=await a.newPage(),pb=await b.newPage();
    await open(pa,server.handler);await open(pb,server.handler);
    await pa.getByRole('button',{name:'Rate 9 out of 10',exact:true}).click();await expect.poll(()=>server.remote.value?.annotations.rating).toBe(9);
    await expect(pa.getByText(/0 pending/)).toBeVisible();
    await pb.getByRole('button',{name:'Rate 7 out of 10',exact:true}).click();
    await expect(pb.getByRole('heading',{name:'Sync conflict: '+title})).toBeVisible();
    await expect(pb.getByRole('button',{name:'Rate 7 out of 10',exact:true})).toHaveAttribute('aria-pressed','true');
    expect(server.remote.value?.annotations.rating).toBe(9);
    pb.once('dialog',d=>d.accept());
    await pb.getByRole('button',{name:'Keep local',exact:true}).click();
    await expect(pb.getByRole('heading',{name:'Sync conflict: '+title})).toHaveCount(0);
    await expect(pb.getByRole('button',{name:'Synchronise',exact:true})).toBeEnabled();
    await expect.poll(()=>server.remote.value?.annotations.rating).toBe(7);
    await expect(pb.getByText(/0 pending/)).toBeVisible();
    await pa.getByRole('button',{name:'Synchronise',exact:true}).click();
    await expect(pa.getByRole('button',{name:'Rate 7 out of 10',exact:true})).toHaveAttribute('aria-pressed','true');
    expect(server.remote.revision).toBe(3);expect(server.writes).toBe(2);
  }finally{await a.close();await b.close();}
});
test('lost write acknowledgement is retried with no duplicate server revision',async({page})=>{
  const server=backend();await open(page,server.handler);server.loseNext();
  await page.getByRole('button',{name:'Rate 8 out of 10',exact:true}).click();
  await expect.poll(()=>server.remote.value?.annotations.rating).toBe(8);
  await expect(page.getByRole('status')).toContainText('Unsaved edits retained in this tab only');
  await expect(page.getByText(/1 pending/)).toBeVisible();
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Resolve and synchronise');
  await page.getByRole('button',{name:'Synchronise',exact:true}).click();
  await expect(page.getByText(/0 pending/)).toBeVisible();
  expect(server.remote.revision).toBe(2);expect(server.writes).toBe(1);
});
