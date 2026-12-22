import {syncCloud} from './cloud-control';
import {test,expect,type Page} from '@playwright/test';
import type {PersonalRecord} from '../src/private/records';
import type {RemoteRecord,WriteOperation} from '../src/private/sync';
const title='Synthetic draft film',key='movie:draft-film';
const initial:PersonalRecord={schemaVersion:2,entry:{id:'draft-film',kind:'movie',title,aliases:[],genres:[]},progress:{kind:'movie',mediaId:'draft-film',status:'planned',watched:false,updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:null,seasonRatings:[],notes:'',favourite:false},history:[]};
// A label wrapping a prefilled textarea includes its text, so locate these fields structurally.
const notesField=(page:Page)=>page.locator('.personal-notes textarea');
async function open(page:Page){
 const state={remote:{key,revision:1,value:initial} as RemoteRecord,owner:'synthetic-owner',signedIn:true};
 await page.route('https://images.unsplash.com/**',r=>r.fulfill({status:404}));
 await page.route('**/api/private/**',r=>{
  const req=r.request(),path=new URL(req.url()).pathname;
  if(!state.signedIn)return r.fulfill({status:401,json:{error:'Sign-in required'}});
  if(path.endsWith('/session'))return r.fulfill({json:{owner:state.owner}});
  if(path.endsWith('/records')&&req.method()==='GET')return r.fulfill({json:{records:[state.remote],next:null}});
  if(path.endsWith('/records')){const op=req.postDataJSON() as WriteOperation;if(op.baseRevision!==state.remote.revision)return r.fulfill({status:409,json:{status:'conflict',remote:state.remote}});state.remote={key,revision:op.baseRevision+1,value:op.value};return r.fulfill({json:{status:'applied',remote:state.remote}});}
  return r.fulfill({status:404});
 });
 await page.goto('/movies/draft-film');await expect(notesField(page)).toBeVisible();
 return state;
}
test('typed text survives another save, navigation and a privacy lock without reaching browser storage',async({page})=>{
 const state=await open(page),notes=notesField(page),synopsis=page.locator('.detail-form-grid textarea');
 await page.getByText('Metadata and notes',{exact:true}).click();await synopsis.fill('Unsaved synopsis draft');
 await notes.fill('Saved comment');await page.getByRole('button',{name:'Save comments'}).click();
 await expect(page.getByRole('status',{name:'Library update'})).toContainText('Comments saved');
 expect(state.remote.value?.annotations.notes).toBe('Saved comment');await expect(synopsis).toHaveValue('Unsaved synopsis draft');
 await notes.fill('Unsaved comment draft');await page.getByLabel('New personal tag').fill('Unsaved tag draft');
 await page.getByRole('link',{name:'My Library',exact:true}).click();await page.getByRole('link',{name:'Open '+title}).click();
 await expect(notes).toHaveValue('Unsaved comment draft');await expect(synopsis).toBeVisible();await expect(synopsis).toHaveValue('Unsaved synopsis draft');
 state.signedIn=false;await syncCloud(page);await expect(page.getByRole('heading',{name:'Library locked'})).toBeVisible();
 await expect(page.locator('textarea')).toHaveCount(0);const html=await page.content();expect(html).not.toContain('Unsaved comment draft');expect(html).not.toContain('Unsaved synopsis draft');
 expect(await page.evaluate(()=>JSON.stringify([{...localStorage},{...sessionStorage}]))).not.toContain('Unsaved');
 state.signedIn=true;await page.getByRole('button',{name:'Unlock library'}).click();
 await expect(notes).toHaveValue('Unsaved comment draft');await expect(synopsis).toHaveValue('Unsaved synopsis draft');await expect(page.getByLabel('New personal tag')).toHaveValue('Unsaved tag draft');
 await page.getByRole('button',{name:'Save details'}).click();await expect.poll(()=>state.remote.value?.entry.synopsis).toBe('Unsaved synopsis draft');
 await expect(notes).toHaveValue('Unsaved comment draft');expect(state.remote.value?.annotations.notes).toBe('Saved comment');
});
test('a record changed elsewhere keeps the draft but blocks saving until reviewed',async({page})=>{
 const state=await open(page),notes=notesField(page),save=page.getByRole('button',{name:'Save comments'});
 await notes.fill('Typed here');
 state.remote={key,revision:2,value:{...initial,annotations:{...initial.annotations,notes:'Saved on another device'}}};await syncCloud(page);
 await expect(page.getByRole('alert')).toContainText('Saved on another device');await expect(notes).toHaveValue('Typed here');await expect(save).toBeDisabled();
 await page.getByRole('button',{name:'Keep my text'}).click();await expect(page.getByRole('alert')).toHaveCount(0);await save.click();
 await expect.poll(()=>state.remote.value?.annotations.notes).toBe('Typed here');expect(state.remote.revision).toBe(3);
});
test('an account change discards drafts',async({page})=>{
 const state=await open(page),notes=notesField(page);await notes.fill('Typed by the first account');
 state.owner='different-owner';await syncCloud(page);await expect(page.getByRole('heading',{name:'Library locked'})).toBeVisible();
 state.owner='synthetic-owner';await page.getByRole('button',{name:'Unlock library'}).click();await expect(notes).toHaveValue('');
});
test('add-title details survive a privacy lock and are discarded on cancel',async({page})=>{
 const state=await open(page);
 await page.route(/\/api\/private\/metadata\?/,r=>state.signedIn?r.fulfill({json:{results:[{id:'90001',kind:'movie',title:'Synthetic candidate',genres:[]}]}}):r.fulfill({status:401,json:{error:'Sign-in required'}}));
 await page.goto('/add');await page.getByRole('searchbox',{name:'Title'}).fill('Synthetic candidate');await page.getByRole('button',{name:'Find on TMDB'}).click();
 const add=page.getByRole('button',{name:'Add selected title'}),dialog=page.getByRole('dialog',{name:'Personal details'}),notes=dialog.locator('textarea');
 await add.click();await dialog.getByRole('button',{name:'Rate 7 out of 10'}).click();await notes.fill('Unsaved first impression');
 // The modal covers the cloud control, so expire the session through the reconnect handler.
 state.signedIn=false;await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await expect(page.getByRole('heading',{name:'Library locked'})).toBeVisible();await expect(dialog).toHaveCount(0);
 state.signedIn=true;await page.getByRole('button',{name:'Unlock library'}).click();
 await expect(notes).toHaveValue('Unsaved first impression');await expect(dialog.getByRole('button',{name:'Rate 7 out of 10'})).toHaveAttribute('aria-pressed','true');
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await add.click();await expect(notes).toHaveValue('');
});
test('a cancelled sign-in explains itself, does not loop and resumes the original link',async({page})=>{
 let logins=0,signedIn=false;
 await page.route('https://images.unsplash.com/**',r=>r.fulfill({status:404}));
 await page.route('**/api/private/**',r=>{
  const path=new URL(r.request().url()).pathname;
  if(path.endsWith('/login')){signedIn=++logins>1;return r.fulfill({status:303,headers:{location:signedIn?'/private':'/private?sign-in=cancelled'},body:''});}
  if(!signedIn)return r.fulfill({status:401,json:{error:'Sign-in required'}});
  if(path.endsWith('/session'))return r.fulfill({json:{owner:'synthetic-owner'}});
  return path.endsWith('/records')?r.fulfill({json:{records:[{key,revision:1,value:initial}],next:null}}):r.fulfill({status:404});
 });
 await page.goto('/movies/draft-film');await expect(page.getByRole('alert')).toContainText('Sign-in was cancelled');expect(logins).toBe(1);await expect(page).toHaveURL(/\/private$/);
 await page.getByRole('link',{name:'Try again'}).click();await expect(page).toHaveURL(/\/movies\/draft-film$/);await expect(notesField(page)).toBeVisible();expect(logins).toBe(2);
});
test('a failed sign-in opened in a new tab does not restart automatically, and unknown codes are not shown',async({page})=>{
 let logins=0;
 await page.route('**/api/private/**',r=>{if(new URL(r.request().url()).pathname.endsWith('/login'))logins++;return r.fulfill({status:401,json:{error:'Sign-in required'}});});
 await page.goto('/private?sign-in=owner');await expect(page.getByRole('alert')).toContainText('does not own this library');await expect(page.getByRole('link',{name:'Try again'})).toBeVisible();expect(logins).toBe(0);
 await page.evaluate(()=>sessionStorage.setItem('taiyou-screen-auto-login-attempted','1'));
 await page.goto('/private?sign-in=Injected%20text');await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toBeVisible();await expect(page.getByRole('alert')).toHaveCount(0);await expect(page.locator('body')).not.toContainText('Injected');
});
