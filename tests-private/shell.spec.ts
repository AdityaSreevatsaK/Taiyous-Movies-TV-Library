import {test,expect} from '@playwright/test';
const record={schemaVersion:2,entry:{id:'synthetic-shell',kind:'movie',title:'Fictional screening',aliases:[],genres:[]},progress:{kind:'movie',mediaId:'synthetic-shell',status:'planned',watched:false,updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:8,notes:'',seasonRatings:[],favourite:false},history:[]};
test('root and legacy URL are the same authenticated library; development demo is not public',async({page})=>{
 await page.route('**/api/private/**',route=>route.fulfill({status:401,json:{error:'Sign-in required'}}));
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
 const picker=page.getByLabel('Colour theme');await expect(picker).toHaveValue('dark');await expect(picker.locator('option')).toHaveCount(4);
 for(const id of ['dark','plum','sepia','sage']){
  await picker.selectOption(id);
  await expect(page.locator('html')).toHaveAttribute('data-screen-theme',id);
  const light=['sepia','sage'].includes(id);
  await expect(page.locator('.screen-brand img')).toHaveAttribute('src','/branding/sun-'+(light?'light':'dark')+'.webp');
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href','/branding/favicon-'+(light?'light':'dark')+'.png');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:'test-results-private/screenshots/theme-'+id+'-390.png',animations:'disabled'});
 }
 await page.reload();await expect(picker).toHaveValue('sage');await expect(page.getByRole('heading',{name:'Fictional screening'})).toBeVisible();
 expect(await page.evaluate(()=>Object.keys(localStorage))).toEqual(['taiyou.screen.theme.v1']);
 await page.setViewportSize({width:1280,height:900});await picker.selectOption('sepia');await page.screenshot({path:'test-results-private/screenshots/theme-sepia-1280.png',animations:'disabled'});
 await picker.selectOption('dark');await page.screenshot({path:'test-results-private/screenshots/theme-charcoal-1280.png',animations:'disabled'});
 await page.getByRole('button',{name:'Cloud connected'}).click();await expect(page.getByText('Hugging Face sign-in · Cloudflare D1 storage')).toBeVisible();await page.getByRole('button',{name:'Cloud settings'}).click();await expect(page.getByRole('heading',{name:'Data and account'})).toBeVisible();
 await context.setOffline(true);await expect(page.getByRole('button',{name:'Offline',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Synchronise',exact:true})).toBeDisabled();
 failure=true;await context.setOffline(false);await expect(page.getByRole('button',{name:'Cloud unavailable'})).toBeVisible();
 failure=false;await page.getByRole('button',{name:'Synchronise',exact:true}).click();await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
});

test('keyboard skip and cloud disclosure dismissal return focus',async({page})=>{
 await page.route('**/api/private/**',route=>route.fulfill({status:401,json:{error:'Sign-in required'}}));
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
 owner='different-owner';await page.getByRole('button',{name:'Synchronise',exact:true}).click();
 await expect(page.getByRole('button',{name:'Session expired'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Add titles'})).toBeDisabled();expect(writes).toBe(0);
});
