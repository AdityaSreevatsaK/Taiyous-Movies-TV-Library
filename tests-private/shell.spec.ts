import {selectTheme,themeTrigger,themePalette} from './theme-control';
import {openCloud,syncCloud,expectSyncEnabled} from './cloud-control';
import {test,expect} from '@playwright/test';
const record={schemaVersion:2,entry:{id:'synthetic-shell',kind:'movie',title:'Fictional screening',aliases:[],genres:[]},progress:{kind:'movie',mediaId:'synthetic-shell',status:'planned',watched:false,updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:8,notes:'',seasonRatings:[],favourite:false},history:[]};
test('root and legacy URL are the same authenticated library; development demo is not public',async({page})=>{
 await page.addInitScript(()=>sessionStorage.setItem('taiyou-screen-auto-login-attempted','1'));await page.route('**/api/private/**',route=>route.fulfill({status:401,json:{error:'Sign-in required'}}));
 for(const path of ['/','/private','/__demo']){
  await page.goto(path);await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Not connected'})).toBeVisible();await expect(page.getByText('Public demo',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'The catalogue'})).toHaveCount(0);
 }
});
test('all four themes persist, brand follows palette and cloud status is truthful',async({page,context})=>{
 let failure=false;
 await page.route('**/api/private/**',async route=>{const p=new URL(route.request().url()).pathname;
 if(p.endsWith('/session'))return route.fulfill({status:failure?503:200,json:failure?{error:'Unavailable'}:{owner:'synthetic-owner'}});
 if(p.endsWith('/records'))return route.fulfill({json:{records:[{key:'movie:synthetic-shell',revision:1,value:record}],next:null}});
 return route.fulfill({status:404});});
 await page.setViewportSize({width:390,height:900});await page.goto('/');
 await expect(page.getByRole('heading',{name:'Fictional screening'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
 const picker=themeTrigger(page);await expect(picker).toHaveAccessibleName('Choose colour theme, currently Charcoal');await expect(picker).toHaveAttribute('aria-expanded','false');await expect(themePalette(page)).toHaveCount(0);await picker.click();await expect(themePalette(page).getByRole('button')).toHaveCount(4);await expect(themePalette(page).getByRole('button',{name:'Use Charcoal theme'})).toHaveAttribute('aria-pressed','true');await page.keyboard.press('Escape');await expect(picker).toBeFocused();
 for(const id of ['dark','plum','sepia','sage']){
  await selectTheme(page,id);
  await expect(page.locator('html')).toHaveAttribute('data-screen-theme',id);
  const light=['sepia','sage'].includes(id);
  await expect(page.locator('.screen-brand img')).toHaveAttribute('src','/branding/sun-'+(light?'light':'dark')+'.webp');
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href','/branding/favicon-transparent-'+(light?'light':'dark')+'.svg');await expect(page.locator('link[rel=icon]')).toHaveAttribute('type','image/svg+xml');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:'test-results-private/screenshots/theme-'+id+'-390.png',animations:'disabled'});
 }
 await page.reload();await expect(picker).toHaveAccessibleName('Choose colour theme, currently Sage');await expect(page.getByRole('heading',{name:'Fictional screening'})).toBeVisible();
 expect(await page.evaluate(()=>Object.keys(localStorage))).toEqual(['taiyou.screen.theme.v1']);
 await page.setViewportSize({width:1280,height:900});await selectTheme(page,'sepia');await page.screenshot({path:'test-results-private/screenshots/theme-sepia-1280.png',animations:'disabled'});
 await selectTheme(page,'dark');await page.screenshot({path:'test-results-private/screenshots/theme-charcoal-1280.png',animations:'disabled'});
 await page.getByRole('button',{name:'Cloud connected'}).click();await expect(page.getByText('Hugging Face sign-in · Cloudflare D1 storage')).toBeVisible();await page.getByRole('button',{name:'Cloud settings'}).click();await expect(page.getByRole('heading',{name:'Data and account'})).toBeVisible();
 await context.setOffline(true);await expect(page.getByRole('button',{name:'Offline',exact:true})).toBeVisible();await openCloud(page);await expect(page.getByRole('button',{name:'Synchronise',exact:true})).toBeDisabled();await page.locator('.cloud-status-toggle').click();
 failure=true;await context.setOffline(false);await expect(page.getByRole('button',{name:'Cloud unavailable'})).toBeVisible();
 failure=false;await syncCloud(page);await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
});

test('keyboard skip and cloud disclosure dismissal return focus',async({page})=>{
 await page.addInitScript(()=>sessionStorage.setItem('taiyou-screen-auto-login-attempted','1'));await page.route('**/api/private/**',route=>route.fulfill({status:401,json:{error:'Sign-in required'}}));
 await page.goto('/');await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toBeVisible();
 await page.keyboard.press('Tab');await expect(page.getByRole('link',{name:'Skip to library'})).toBeFocused();
 await page.keyboard.press('Enter');await expect(page.locator('#private-content')).toBeFocused();
 const pill=page.getByRole('button',{name:'Not connected'});await pill.click();
 await expect(pill).toHaveAttribute('aria-expanded','true');await page.keyboard.press('Escape');
 await expect(pill).toHaveAttribute('aria-expanded','false');await expect(pill).toBeFocused();
 await pill.click();await page.getByRole('heading',{name:/Every story/}).click();
 await expect(pill).toHaveAttribute('aria-expanded','false');
 await pill.click();await page.getByRole('button',{name:'Close',exact:true}).click();
 await expect(pill).toBeFocused();
});
test('a changed owner session cannot enable further edits',async({page})=>{
 let owner='synthetic-owner';let writes=0;
 await page.route('**/api/private/**',route=>{
  const req=route.request(),p=new URL(req.url()).pathname;
  if(p.endsWith('/session'))return route.fulfill({json:{owner}});
  if(p.endsWith('/records')&&req.method()==='GET')return route.fulfill({json:{records:[{key:'movie:synthetic-shell',revision:1,value:record}],next:null}});
  if(req.method()==='POST')writes++;
  return route.fulfill({status:404});
 });
 await page.goto('/');await expect(page.getByRole('heading',{name:'Fictional screening'})).toBeVisible();
 owner='different-owner';await syncCloud(page);
 await expect(page.getByRole('button',{name:'Session expired'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Library locked'})).toBeVisible();await expect(page.getByRole('heading',{name:'Fictional screening'})).toHaveCount(0);await expect(page.getByRole('button',{name:'Add titles'})).toHaveCount(0);expect(writes).toBe(0);owner='synthetic-owner';await page.getByRole('button',{name:'Unlock library'}).click();await expect(page.getByRole('heading',{name:'Fictional screening'})).toBeVisible();
});

test('palette contrast and control boundaries meet targeted contrast thresholds',async({page})=>{
 await page.addInitScript(()=>sessionStorage.setItem('taiyou-screen-auto-login-attempted','1'));await page.route('**/api/private/**',route=>route.fulfill({status:401,json:{error:'Sign-in required'}}));
 await page.goto('/');await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toBeVisible();
 for(const id of ['dark','plum','sepia','sage']){
  await selectTheme(page,id);
  await expect(page.locator('html')).toHaveAttribute('data-screen-theme',id);
  const ratios=await page.evaluate(()=>{
   const css=getComputedStyle(document.documentElement);
   const lum=(token:string)=>css.getPropertyValue(token).trim().slice(1).match(/../g)!.map(s=>parseInt(s,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[0.2126,0.7152,0.0722][i]!,0);
   const ratio=(a:string,b:string)=>(Math.max(lum(a),lum(b))+0.05)/(Math.min(lum(a),lum(b))+0.05);
   const backgrounds=['--screen-bg','--screen-surface','--screen-pale'];
   return {text:Math.min(...['--screen-text','--screen-muted','--screen-accent'].flatMap(c=>backgrounds.map(b=>ratio(c,b)))),primary:ratio('--screen-ink','--screen-accent'),control:Math.min(...backgrounds.map(b=>ratio('--screen-control',b)))};
  });
  expect(ratios.text,id).toBeGreaterThanOrEqual(4.5);expect(ratios.primary,id).toBeGreaterThanOrEqual(4.5);expect(ratios.control,id).toBeGreaterThanOrEqual(3);
 }
});
test('read-only synchronisation performs one catalogue pull, not two',async({page})=>{
 let reads=0,writes=0;
 await page.route('**/api/private/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});
  if(path.endsWith('/records')&&req.method()==='GET'){reads++;return route.fulfill({json:{records:[{key:'movie:synthetic-shell',revision:1,value:record}],next:null}});}
  if(req.method()==='POST')writes++;
  return route.fulfill({status:404});
 });
 await page.goto('/');await expect(page.getByRole('heading',{name:'Fictional screening'})).toBeVisible();expect(reads).toBe(1);
 await syncCloud(page);
 await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
 await expect(page.getByText('Saved to cloud. Synchronisation complete.',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
 expect(reads).toBe(2);expect(writes).toBe(0);
});

test('Novel-style cloud control is a single square icon with a status dot',async({page})=>{
 await page.addInitScript(()=>sessionStorage.setItem('taiyou-screen-auto-login-attempted','1'));await page.route('**/api/private/**',route=>route.fulfill({status:401,json:{error:'Sign-in required'}}));await page.goto('/');const toggle=page.getByRole('button',{name:'Not connected'});await expect(toggle).toBeVisible();const box=await toggle.boundingBox();expect(box?.width).toBe(42);expect(box?.height).toBe(42);await expect(toggle.locator('.cloud-status-dot')).toBeVisible();await expect(toggle).toHaveText('');
});

test('cloud outline uses the same Lucide path and dot geometry as Novel Library',async({page})=>{await page.addInitScript(()=>sessionStorage.setItem('taiyou-screen-auto-login-attempted','1'));await page.route('**/api/private/**',r=>r.fulfill({status:401,json:{error:'Sign-in required'}}));await page.goto('/');const toggle=page.locator('.cloud-status-toggle');await expect(toggle.locator('svg path')).toHaveAttribute('d','M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9');await expect(toggle.locator('.cloud-status-dot')).toHaveClass(/is-disconnected/);for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:900});const bounds=await toggle.boundingBox();expect(bounds?.width).toBe(42);expect(bounds?.height).toBe(42);}});

test('startup is theme-aware and hides private content until session and catalogue resolve',async({page})=>{
 let release!:()=>void;const gate=new Promise<void>(r=>release=r);
 await page.addInitScript(()=>localStorage.setItem('taiyou.screen.theme.v1','sage'));
 await page.route('**/api/private/**',async r=>{const path=new URL(r.request().url()).pathname;if(path.endsWith('/session'))return r.fulfill({json:{owner:'synthetic-owner'}});if(path.endsWith('/records')){await gate;return r.fulfill({json:{records:[{key:'movie:synthetic-shell',revision:1,value:record}],next:null}});}return r.fulfill({status:404});});
 await page.goto('/');const splash=page.locator('.library-bootstrap');await expect(splash).toBeVisible();await expect(splash).toContainText('Checking your private catalogue');await expect(splash).toHaveCSS('background-color','rgb(220, 231, 215)');await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toHaveCount(0);await expect(page.getByRole('heading',{name:'Fictional screening'})).toHaveCount(0);
 await page.screenshot({path:'test-results-private/screenshots/startup-sage.png',animations:'disabled'});release();await expect(page.getByRole('heading',{name:'Fictional screening'})).toBeVisible();await expect(splash).toHaveCount(0);
});
test('automatic login attempts once and falls back without a redirect loop',async({page})=>{
 let logins=0;
 await page.route('**/api/private/**',r=>{const path=new URL(r.request().url()).pathname;if(path.endsWith('/login')){logins++;return r.fulfill({status:303,headers:{location:'/private'},body:''});}return r.fulfill({status:401,json:{error:'Sign-in required'}});});
 await page.goto('/');await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toBeVisible();expect(logins).toBe(1);await page.reload();await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toBeVisible();expect(logins).toBe(1);
});
test('explicit sign out suppresses automatic login after reload',async({page})=>{
 let signedIn=true,logins=0;
 await page.route('**/api/private/**',r=>{const path=new URL(r.request().url()).pathname;if(path.endsWith('/login')){logins++;return r.fulfill({status:303,headers:{location:'/private'},body:''});}if(path.endsWith('/logout')){signedIn=false;return r.fulfill({json:{ok:true}});}if(!signedIn)return r.fulfill({status:401,json:{error:'Sign-in required'}});if(path.endsWith('/session'))return r.fulfill({json:{owner:'synthetic-owner'}});return r.fulfill({json:{records:[],next:null}});});
 await page.goto('/settings');await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toBeVisible();await page.reload();await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toBeVisible();expect(logins).toBe(0);
});

test('blocked browser storage falls back to explicit sign-in and never loops',async({page})=>{
 let logins=0;
 await page.addInitScript(()=>{Object.defineProperty(window,'sessionStorage',{get(){throw new DOMException('Storage blocked','SecurityError');}});});
 await page.route('**/api/private/**',r=>{if(new URL(r.request().url()).pathname.endsWith('/login'))logins++;return r.fulfill({status:401,json:{error:'Sign-in required'}});});
 await page.goto('/');await expect(page.getByRole('link',{name:'Sign in with Hugging Face'})).toBeVisible();await expect(page.locator('.library-bootstrap')).toHaveCount(0);expect(logins).toBe(0);
});
