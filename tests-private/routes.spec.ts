import {test,expect,type Page} from '@playwright/test';
const updatedAt='2026-11-29T00:00:00.000Z';
const annotations={rating:null,seasonRatings:[],notes:'',favourite:false};
const records=[{key:'movie:film-route',revision:1,value:{schemaVersion:2,entry:{kind:'movie',id:'film-route',title:'Fictional route film',aliases:[],genres:[]},progress:{kind:'movie',mediaId:'film-route',status:'completed',watched:true,updatedAt},annotations,history:[]}},{key:'tv:series-route',revision:1,value:{schemaVersion:2,entry:{kind:'tv',id:'series-route',title:'Fictional route series',aliases:[],genres:[],seasons:[]},progress:{kind:'tv',mediaId:'series-route',status:'planned',watchedEpisodeIds:[],updatedAt},annotations,history:[]}}];
async function mock(page:Page,initial=true,entries=records){
 let signedIn=initial,writes=0;
 await page.route('https://images.unsplash.com/**',r=>r.fulfill({status:404}));
 await page.route('**/api/private/**',r=>{const req=r.request(),path=new URL(req.url()).pathname;
  if(path.endsWith('/login')){signedIn=true;return r.fulfill({status:303,headers:{location:'/private'},body:''});}
  if(req.method()==='POST')writes++;
  if(!signedIn)return r.fulfill({status:401,json:{error:'Sign-in required'}});
  if(path.endsWith('/session'))return r.fulfill({json:{owner:'synthetic-routes-owner'}});
  if(path.endsWith('/records'))return r.fulfill({json:{records:entries,next:null}});
  return r.fulfill({status:404});
 });return ()=>writes;
}
test('actual title and section links survive direct navigation, reload and browser history',async({page})=>{
 const writes=await mock(page);await page.goto('/library');
 const film=page.getByRole('link',{name:'Open Fictional route film'}),series=page.getByRole('link',{name:'Open Fictional route series'});
 await expect(film).toHaveAttribute('href','/movies/film-route');await expect(series).toHaveAttribute('href','/tv-series/series-route');await film.click();
 await expect(page).toHaveURL(/\/movies\/film-route$/);await expect(page.getByRole('heading',{name:'Fictional route film',exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('heading',{name:'Fictional route film',exact:true})).toBeVisible();
 await page.goBack();await expect(page).toHaveURL(/\/library$/);await expect(series).toBeVisible();await page.goForward();await expect(page).toHaveURL(/\/movies\/film-route$/);await expect(page.getByRole('heading',{name:'Title details'})).toHaveCount(1);
 await page.getByRole('link',{name:'TV Series',exact:true}).click();await expect(page).toHaveURL(/\/tv-series$/);await expect(series).toBeVisible();await expect(film).toHaveCount(0);
 await page.goto('/tv-series/series-route');await expect(page.getByRole('heading',{name:'Fictional route series',exact:true})).toBeVisible();
 await page.goto('/movies/unknown-id');await expect(page.getByRole('heading',{name:'Title or page not found'})).toBeVisible();await expect(film).toHaveCount(0);expect(writes()).toBe(0);
});
test('overview filtered links retain their intended shelf after refresh',async({page})=>{
 await mock(page);await page.goto('/overview');const tile=page.getByRole('link',{name:/Films completed/});await expect(tile).toHaveAttribute('href','/movies?filter=completed');await tile.click();await expect(page).toHaveURL(/\/movies\?filter=completed$/);await expect(page.getByLabel('Watch status')).toHaveValue('completed');await page.reload();await expect(page.getByLabel('Watch status')).toHaveValue('completed');await page.getByRole('button',{name:'Clear filters'}).click();await expect(page).toHaveURL(/\/movies$/);await expect(page.getByLabel('Watch status')).toHaveValue('all');
});
test('unauthenticated deep link resumes after same-tab owner sign-in',async({page})=>{
 const writes=await mock(page,false);await page.goto('/tv-series/series-route');
 // The initial unauthenticated session triggers one top-level login automatically.
 await expect(page).toHaveURL(/\/tv-series\/series-route$/);await expect(page.getByRole('heading',{name:'Fictional route series',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>sessionStorage.getItem('taiyou-screen-return-route'))).toBeNull();expect(writes()).toBe(0);
});

test('returning from a title restores the originating shelf filters without exposing them in the URL',async({page})=>{
 await mock(page);await page.goto('/library');await page.getByRole('button',{name:'More filters'}).click();await page.getByLabel('Search',{exact:true}).fill('Fictional route film');await page.getByLabel('Watch status').selectOption('completed');
 await page.getByRole('link',{name:'Open Fictional route film'}).click();await expect(page).toHaveURL(/\/movies\/film-route$/);await page.goBack();await expect(page).toHaveURL(/\/library$/);await expect(page.getByLabel('Search',{exact:true})).toHaveValue('Fictional route film');await expect(page.getByLabel('Watch status')).toHaveValue('completed');await expect(page.getByRole('link',{name:'Open Fictional route series'})).toHaveCount(0);
 await page.getByRole('link',{name:'Open Fictional route film'}).click();await page.getByRole('link',{name:'My Library',exact:true}).click();await expect(page.getByLabel('Search',{exact:true})).toHaveValue('Fictional route film');await expect(page.getByLabel('Watch status')).toHaveValue('completed');
});


test('Hub return is a native no-referrer footer link on catalogue, details and settings',async({page})=>{
 const writes=await mock(page);await page.setViewportSize({width:320,height:640});await page.goto('/library');
 const hub=page.getByRole('link',{name:'Back to Taiyou Hub',exact:true});
 for(const path of ['/library','/movies/film-route','/settings']){
  await page.goto(path);await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();await expect(hub).toHaveAttribute('href','https://taiyous-shared-core.pages.dev/');await expect(hub).toHaveAttribute('rel','noreferrer');await expect(hub).toHaveAttribute('referrerpolicy','no-referrer');await expect(hub.locator('svg')).toHaveCount(1);await hub.scrollIntoViewIfNeeded();await expect(hub).toBeInViewport();const box=await hub.boundingBox();expect(box!.height).toBeGreaterThanOrEqual(44);await hub.click({trial:true});
 }
 let referrer:string|undefined;await page.route('https://taiyous-shared-core.pages.dev/',r=>{referrer=r.request().headers()['referer'];return r.fulfill({contentType:'text/html',body:'Synthetic Hub'});});await hub.click();await expect(page).toHaveURL('https://taiyous-shared-core.pages.dev/');expect(referrer).toBeUndefined();expect(writes()).toBe(0);
});

 test('footer keeps Hub and creator credit centred and About at the right edge',async({page})=>{
 await mock(page);await page.goto('/library');const footer=page.locator('.library-footer'),hub=footer.getByRole('link',{name:'Back to Taiyou Hub'}),about=footer.getByRole('button',{name:'About & credits'}),creator=footer.locator('.site-credit-text');await expect(creator).toContainText('Created by Taiyou');
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:750});await footer.scrollIntoViewIfNeeded();const f=(await footer.boundingBox())!,h=(await hub.boundingBox())!,a=(await about.boundingBox())!,c=(await creator.boundingBox())!;expect(Math.abs(h.x+h.width/2-f.x-f.width/2)).toBeLessThanOrEqual(2);expect(Math.abs(c.x+c.width/2-f.x-f.width/2)).toBeLessThanOrEqual(2);expect(f.x+f.width-a.x-a.width).toBeLessThanOrEqual(14);expect(a.x+a.width).toBeLessThanOrEqual(f.x+f.width);if(width>480){expect(a.x).toBeGreaterThanOrEqual(h.x+h.width);expect(Math.abs(a.y+a.height/2-h.y-h.height/2)).toBeLessThanOrEqual(2);}else expect(a.y).toBeGreaterThanOrEqual(h.y+h.height);await about.click({trial:true});}
 await about.click();await expect(page).toHaveURL(/\/settings$/);await expect(page.locator('#provider-credits')).toBeVisible();
 });

test('short browser titles show authenticated detail names and follow navigation, reload and history',async({page})=>{
 await mock(page);await page.goto('/');await expect(page).toHaveTitle('TMTVL - Home Page');
 await page.getByRole('link',{name:'Movies',exact:true}).click();await expect(page).toHaveTitle('TMTVL - Movies');
 await page.getByRole('link',{name:'Open Fictional route film'}).click();await expect(page).toHaveTitle('TMTVL - Fictional route film');await page.reload();await expect(page).toHaveTitle('TMTVL - Fictional route film');
 await page.goBack();await expect(page).toHaveTitle('TMTVL - Movies');await page.goForward();await expect(page).toHaveTitle('TMTVL - Fictional route film');
 await page.goto('/tags/synthetic-label');await expect(page).toHaveTitle('TMTVL - Tags');await page.goto('/settings');await expect(page).toHaveTitle('TMTVL - Master Controls');
});

test('Add titles opens discovery and Excel import, then closes back to the originating shelf',async({page})=>{
 const writes=await mock(page);await page.goto('/movies?filter=completed');await page.getByLabel('Search',{exact:true}).fill('Fictional route film');
 const add=page.getByRole('button',{name:'+ Add titles',exact:true});await expect(add).toHaveAttribute('aria-expanded','false');await add.click();await expect(page).toHaveURL(/\/add$/);
 await expect(page.getByRole('heading',{name:'Import from Excel',exact:true})).toBeVisible();await expect(page.getByLabel('Choose Excel, CSV or JSON')).toBeVisible();await expect(page.getByRole('heading',{name:'Find your next film or series'})).toBeVisible();
 const close=page.getByRole('button',{name:'− Close add titles',exact:true});await expect(close).toHaveAttribute('aria-expanded','true');await close.click();await expect(page).toHaveURL(/\/movies\?filter=completed$/);await expect(page.getByLabel('Search',{exact:true})).toHaveValue('Fictional route film');await expect(page.getByLabel('Watch status')).toHaveValue('completed');await expect(page.getByRole('heading',{name:'Import from Excel'})).toHaveCount(0);await expect(add).toHaveAttribute('aria-expanded','false');expect(writes()).toBe(0);
 await page.goto('/add');await close.click();await expect(page).toHaveURL(/\/library$/);expect(writes()).toBe(0);
});

test('Master Controls is the final library navigation item and switches between management and analytics',async({page})=>{
 const writes=await mock(page);await page.goto('/library');const nav=page.getByRole('navigation',{name:'Library sections'}),master=nav.getByRole('link',{name:'Master Controls',exact:true});await expect(nav.getByRole('link').last()).toHaveAccessibleName('Master Controls');await master.click();await expect(page).toHaveURL(/\/settings$/);const tabs=page.getByRole('navigation',{name:'Master Controls sections'});await expect(tabs.getByRole('link',{name:'Library management'})).toHaveAttribute('aria-current','page');await tabs.getByRole('link',{name:'Analytics'}).click();await expect(page).toHaveURL(/\/statistics$/);await expect(page.getByRole('region',{name:'Watch time'})).toBeVisible();await expect(tabs.getByRole('link',{name:'Analytics'})).toHaveAttribute('aria-current','page');await tabs.getByRole('link',{name:'Library management'}).click();await expect(page).toHaveURL(/\/settings$/);expect(writes()).toBe(0);
});

test('watch time shows days and reveals hours on hover and keyboard focus',async({page})=>{
 const entries=records.map(r=>r.key==='movie:film-route'?{...r,value:{...r.value,entry:{...r.value.entry,runtimeMinutes:120}}}:r);
 const writes=await mock(page,true,entries);await page.goto('/statistics');const region=page.getByRole('region',{name:'Watch time'}),values=region.locator('.watch-duration');await expect(values).toHaveCount(4);await expect(region.locator('.watch-duration-days')).toHaveText(['0.08 days','0.08 days','0 days','0 days']);const total=values.first(),hours=total.locator('[role=tooltip]');await expect(hours).toBeHidden();await total.hover();await expect(hours).toHaveText('2h 0m');await expect(hours).toBeVisible();await region.getByRole('heading',{name:'Watch time'}).hover();await expect(hours).toBeHidden();await total.focus();await expect(hours).toBeVisible();await expect(total).toHaveAccessibleDescription('2h 0m');expect(writes()).toBe(0);
});
