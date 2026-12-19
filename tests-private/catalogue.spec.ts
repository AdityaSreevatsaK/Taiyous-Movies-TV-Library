import {selectTheme} from './theme-control';
import {openCloud,syncCloud,expectSyncEnabled} from './cloud-control';
import {test,expect,type Page} from '@playwright/test';
const now='2026-11-29T00:00:00.000Z';
const movie={schemaVersion:2,entry:{id:'film-01',kind:'movie',title:'Fictional Lantern',aliases:['The Lantern'],genres:['Drama'],releaseYear:2024,runtimeMinutes:120},progress:{kind:'movie',mediaId:'film-01',status:'completed',watched:true,updatedAt:now},annotations:{rating:9,seasonRatings:[],notes:'',favourite:true,collections:['Weekend']},history:[{id:'event-01',date:'2026-11-28'}]};
const tv={schemaVersion:2,entry:{id:'tv-01',kind:'tv',title:'Fictional Voyage',aliases:[],genres:['Science fiction'],releaseYear:2025,seasons:[{id:'season-01',title:'Season 1',episodes:[{id:'episode-01',title:'Pilot',sequence:1,runtimeMinutes:42}]}]},progress:{kind:'tv',mediaId:'tv-01',status:'watching',watchedEpisodeIds:['episode-01'],updatedAt:now},annotations:{rating:null,seasonRatings:[],notes:'',favourite:false},history:[{id:'event-02',date:'2026-11-29',episodeId:'episode-01'}]};
async function openLibrary(page:Page){
  const records=new Map<string,{key:string;revision:number;value:unknown}>([['movie:film-01',{key:'movie:film-01',revision:1,value:movie}],['tv:tv-01',{key:'tv:tv-01',revision:1,value:tv}]]);
  await page.route('**/api/private/**',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-catalogue-owner'}});
    if(url.pathname.endsWith('/records')&&req.method()==='GET')return route.fulfill({json:{records:[...records.values()],next:null}});
    if(url.pathname.endsWith('/records')&&req.method()==='POST'){
      const op=req.postDataJSON(),existing=records.get(op.key);
      if((existing?.revision??0)!==op.baseRevision)return route.fulfill({status:409,json:{status:'conflict',remote:existing??{key:op.key,revision:0,value:null}}});
      const remote={key:op.key,revision:op.baseRevision+1,value:op.value};records.set(op.key,remote);return route.fulfill({json:{status:'applied',remote}});
    }
    return route.fulfill({status:404});
  });
  await page.goto('/private');
  await expect(page.getByRole('heading',{name:'Fictional Lantern'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Fictional Voyage'})).toBeVisible();
  await expectSyncEnabled(page);
  return records;
}
for(const width of [320,375,390,768,1280]){
  test('private catalogue fits '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:900});await openLibrary(page);
    const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,offenders:Array.from(document.querySelectorAll('main *')).filter(el=>{const rect=el.getBoundingClientRect();return rect.width>0&&rect.right>window.innerWidth+1&&getComputedStyle(el).position!=='absolute';}).slice(0,10).map(el=>({tag:el.tagName,cls:el.className,right:el.getBoundingClientRect().right}))}));
    expect(layout.overflow,JSON.stringify(layout.offenders)).toBeLessThanOrEqual(1);
    if(width===390||width===1280)await page.screenshot({path:'test-results-private/screenshots/private-'+width+'.png',fullPage:true,animations:'disabled'});
  });
}
test('combined filters, statistics and collection editing survive synchronisation',async({page})=>{
  const records=await openLibrary(page);
  await page.getByRole('link',{name:'Statistics',exact:true}).click();
  await expect(page.getByLabel('Viewing statistics')).toContainText('9.0 / 10');
  await expect(page.getByText('2026-11-29 · Fictional Voyage · Pilot')).toBeVisible();
  await page.getByRole('link',{name:'My Library',exact:true}).click();
  await page.getByRole('button',{name:'More filters'}).click();
  await page.getByLabel('Collection',{exact:true}).selectOption('name:Weekend');
  await page.getByLabel('Rating filter').selectOption('8');
  await expect(page.getByRole('heading',{name:'Fictional Lantern'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Fictional Voyage'})).toHaveCount(0);
  await page.getByRole('button',{name:'Clear filters'}).click();
  await page.getByRole('link',{name:'Open Fictional Voyage'}).click();
  const article=page.getByRole('article').filter({has:page.getByRole('heading',{name:'Fictional Voyage'})});
  await article.getByRole('button',{name:/Add to collection/}).click();
  const picker=page.getByRole('dialog',{name:'Add to collection'});await picker.getByRole('button',{name:'Add to Weekend',exact:true}).click();
  await expect(picker).toHaveCount(0);await expect(article.getByRole('navigation',{name:'In collections'}).getByRole('link',{name:'Weekend'})).toBeVisible();
  await expect.poll(()=> (records.get('tv:tv-01')?.value as typeof tv & {annotations:{collections?:string[]}}).annotations.collections).toEqual(['Weekend']);
  await page.getByRole('link',{name:'My Library',exact:true}).click();
  await page.getByLabel('Collection',{exact:true}).selectOption('name:Weekend');
  await expect(page.getByRole('heading',{name:'Fictional Voyage'})).toBeVisible();
});

test('catalogue navigation separates editing and administration',async({page})=>{await page.setViewportSize({width:1280,height:900});await openLibrary(page);const cards=page.locator('.poster-tile');expect(await cards.count()).toBe(2);expect((await cards.first().boundingBox())!.width).toBeLessThan(230);await expect(page.getByLabel('Choose Excel, CSV or JSON')).toHaveCount(0);await page.getByRole('link',{name:'Movies',exact:true}).click();await expect(page.getByRole('heading',{name:'Fictional Voyage'})).toHaveCount(0);await page.getByRole('link',{name:'TV Series',exact:true}).click();await expect(page.getByRole('heading',{name:'Fictional Lantern'})).toHaveCount(0);await page.getByRole('link',{name:'Open Fictional Voyage'}).click();await expect(page.getByRole('group',{name:'Your rating'})).toBeVisible();await page.getByRole('link',{name:'TV Series',exact:true}).click();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toBeFocused();await page.getByRole('link',{name:'Master Controls',exact:true}).click();await expect(page.getByLabel('Choose Excel, CSV or JSON')).toBeVisible();});

test('approved brand and two-column mobile layout are visible',async({page})=>{await page.setViewportSize({width:390,height:900});await openLibrary(page);const mark=page.locator('.screen-brand img');await expect(mark).toBeVisible();await expect.poll(()=>mark.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);const cards=page.locator('.poster-tile');const first=await cards.nth(0).boundingBox(),second=await cards.nth(1).boundingBox();expect(first?.y).toBe(second?.y);expect(second?.x).toBeGreaterThan(first!.x);await expect(page.locator('link[rel=icon]')).toHaveAttribute('href','/branding/favicon-transparent-dark.svg');await expect(page.locator('link[rel=icon]')).toHaveAttribute('type','image/svg+xml');const favicon=await page.request.get('/branding/favicon-transparent-dark.svg');expect(favicon.ok()).toBe(true);expect(favicon.headers()['content-type']).toContain('image/svg+xml');expect(await favicon.text()).not.toMatch(/<(?:rect|image|script|foreignObject)\b/i);});

test('import confirmation refreshes cloud and skips newly added duplicate titles',async({page})=>{
 const records=await openLibrary(page);
 await page.getByRole('link',{name:'Master Controls',exact:true}).click();
 await page.getByLabel('Choose Excel, CSV or JSON').setInputFiles({name:'titles.csv',mimeType:'text/csv',buffer:Buffer.from('title,kind,year\nNew film,movie,2025')});
 await expect(page.getByText('1 new titles; 0 duplicate candidates skipped.')).toBeVisible();
 const added={...movie,entry:{...movie.entry,id:'new-from-other-device',title:'New film',releaseYear:2025},progress:{...movie.progress,mediaId:'new-from-other-device'}};
 records.set('movie:new-from-other-device',{key:'movie:new-from-other-device',revision:1,value:added});
 await page.getByRole('button',{name:'Confirm import'}).click();
 const summary=page.getByRole('region',{name:'Import progress'});
 await expect(summary.getByRole('heading',{name:'Import complete',exact:true})).toBeVisible();
 await expect(summary.getByText('0 of 0 titles saved to cloud')).toBeVisible();
 await expect(summary.getByText('1 skipped',{exact:false})).toBeVisible();
 await expect(summary.getByText('No new titles needed saving.')).toBeVisible();
 await expect(summary.getByRole('progressbar')).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'New film',exact:true})).toHaveCount(1);
 expect(records.size).toBe(3);
});

test('season summary is read-only and preserves existing episode history',async({page})=>{
 const records=await openLibrary(page);const original=JSON.stringify(records.get('tv:tv-01'));
 await page.getByRole('link',{name:'Open Fictional Voyage'}).click();
 const seasons=page.getByRole('region',{name:'Seasons and episodes'});await expect(seasons.getByText('Season 1',{exact:true})).toBeVisible();await expect(seasons.getByText('1 episode',{exact:true})).toBeVisible();await expect(seasons.getByRole('button')).toHaveCount(0);await expect(seasons.getByRole('checkbox')).toHaveCount(0);expect(JSON.stringify(records.get('tv:tv-01'))).toBe(original);
});

for(const width of [320,390,768,1280]){
 test('refined title details layout and quiet sync at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:900});await openLibrary(page);
  await syncCloud(page);
  await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
  await expect(page.getByText('Saved to cloud. Synchronisation complete.',{exact:true})).toHaveCount(0);
  await page.getByRole('link',{name:'Open Fictional Voyage'}).click();
  await expect(page.getByRole('button',{name:'Back to library'})).toHaveCount(0);
  await expect(page.getByLabel('Synchronisation counts')).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'My library.'})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Fictional Voyage'})).toBeVisible();
  await expect(page.getByText('This product uses the TMDB API but is not endorsed or certified by TMDB.',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Match on TMDB'}).click();
  await expect(page.getByRole('button',{name:'Find matching title'})).toBeVisible();
  const field=await page.getByLabel('TMDB title search').boundingBox(),button=await page.getByRole('button',{name:'Find matching title'}).boundingBox();
  expect(field&&button).toBeTruthy();expect(Math.max(button!.x-(field!.x+field!.width),button!.y-(field!.y+field!.height))).toBeGreaterThanOrEqual(8);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  if(width===390||width===1280){await selectTheme(page,'sage');await page.screenshot({path:'test-results-private/screenshots/refined-details-'+width+'.png',fullPage:true,animations:'disabled'});}
  await page.getByRole('link',{name:'My Library',exact:true}).click();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toBeFocused();
  await page.getByRole('button',{name:'About & credits'}).click();await expect(page.getByRole('heading',{name:'About & credits'})).toBeVisible();
  await expect(page.getByText('This product uses the TMDB API but is not endorsed or certified by TMDB.',{exact:true})).toBeVisible();
 });
}

test('overview numeric tiles lead to their corresponding filtered shelves',async({page})=>{
 await openLibrary(page);await page.getByRole('link',{name:'Overview',exact:true}).click();
 await page.getByRole('link',{name:/Films completed/}).click();await expect(page.getByRole('heading',{name:'Fictional Lantern'})).toBeVisible();await expect(page.getByRole('heading',{name:'Fictional Voyage'})).toHaveCount(0);
 await page.getByRole('link',{name:'Overview',exact:true}).click();await page.getByRole('link',{name:/Episodes watched/}).click();await expect(page.getByLabel('Has watched episodes')).toBeChecked();await expect(page.getByRole('heading',{name:'Fictional Voyage'})).toBeVisible();
 await page.getByRole('link',{name:'Overview',exact:true}).click();await page.getByRole('link',{name:/Average rating/}).click();await expect(page.getByLabel('Rating filter')).toHaveValue('rated');await expect(page.getByRole('heading',{name:'Fictional Lantern'})).toBeVisible();await expect(page.getByRole('heading',{name:'Fictional Voyage'})).toHaveCount(0);
});

test('personal tags and collection picker work across movie and series, including direct links',async({page})=>{
 await page.route('https://images.unsplash.com/**',r=>r.fulfill({status:404}));const records=await openLibrary(page);await page.getByRole('link',{name:'Open Fictional Lantern'}).click();await page.getByLabel('New personal tag').fill('comfort watch');await page.getByRole('button',{name:'Add tag',exact:true}).click();await expect.poll(()=>(records.get('movie:film-01')?.value as any).annotations.personalTags).toEqual(['Comfort Watch']);await expect(page.getByRole('navigation',{name:'Browse tags'}).getByRole('link',{name:'Comfort Watch'})).toBeVisible();await page.getByRole('navigation',{name:'Browse tags'}).getByRole('link',{name:'Comfort Watch'}).click();await expect(page).toHaveURL(/\/tags\/comfort%20watch$/);await expect(page.getByRole('link',{name:'Open Fictional Lantern'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toHaveCount(0);await page.reload();await expect(page.getByRole('link',{name:'Open Fictional Lantern'})).toBeVisible();await page.getByRole('link',{name:'My Library',exact:true}).click();await page.getByRole('link',{name:'Open Fictional Voyage'}).click();await expect(page.getByLabel('Suggested existing tags')).toHaveCount(0);await page.getByLabel('New personal tag').fill('comfort');await page.getByRole('button',{name:'Comfort Watch',exact:true}).click();await expect.poll(()=>(records.get('tv:tv-01')?.value as any).annotations.personalTags).toEqual(['Comfort Watch']);await page.getByRole('navigation',{name:'Browse tags'}).getByRole('link',{name:'Comfort Watch'}).click();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional Lantern'})).toBeVisible();await page.getByRole('link',{name:'Collections',exact:true}).click();await page.getByLabel('First title').selectOption('tv:tv-01');await page.getByRole('button',{name:'Create collection',exact:true}).click();const picker=page.getByRole('dialog',{name:'Add to collection'});await picker.getByLabel('Collection name').fill('Evening picks');await picker.getByRole('button',{name:'Create & add'}).click();await expect(picker).toHaveCount(0);await page.getByRole('link',{name:/Evening picks/}).click();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional Lantern'})).toHaveCount(0);await page.reload();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toBeVisible();await page.getByRole('link',{name:'Open Fictional Voyage'}).click();await page.setViewportSize({width:390,height:900});await expect(page.getByRole('heading',{name:'Tags & genres'})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);await page.screenshot({path:'test-results-private/screenshots/organise-title-390.png',fullPage:true,animations:'disabled'});
});

test('mixed tags share alphabetical links and allow direct personal removal',async({page})=>{
 await page.route('https://images.unsplash.com/**',r=>r.fulfill({status:404}));const records=await openLibrary(page);await page.getByRole('link',{name:'Open Fictional Lantern'}).click();const card=page.locator('.tag-editor');const input=card.getByLabel('New personal tag');await input.fill('romance');await card.getByRole('button',{name:'Add tag',exact:true}).click();await expect.poll(()=>(records.get('movie:film-01')?.value as any).annotations.personalTags).toEqual(['Romance']);await input.fill('action');await card.getByRole('button',{name:'Add tag',exact:true}).click();await expect.poll(()=>(records.get('movie:film-01')?.value as any).annotations.personalTags).toEqual(['Romance','Action']);const chips=card.locator('.organise-chips');await expect(chips.getByRole('link')).toHaveText(['Action','Drama','Romance']);await expect(chips.getByRole('button')).toHaveCount(2);await expect(chips.getByRole('button',{name:'Remove tag Drama',exact:true})).toHaveCount(0);await expect(chips.locator('a.organise-tag svg')).toHaveCount(3);expect(await input.evaluate(el=>{const s=getComputedStyle(el);return [s.borderRadius,s.fontSize];})).toEqual(['9px','13px']);const styles=await chips.locator('a').evaluateAll(els=>els.map(el=>{const s=getComputedStyle(el);return [s.padding,s.backgroundColor,s.border,s.fontSize,s.borderRadius,s.gap];}));expect(styles.every(x=>JSON.stringify(x)===JSON.stringify(styles[0]))).toBe(true);for(const width of [320,375,390,768,1280]){await page.setViewportSize({width,height:900});const joined=chips.locator('.tag-chip').filter({has:page.getByRole('button',{name:'Remove tag Romance',exact:true})});const link=await joined.getByRole('link').boundingBox(),remove=await joined.getByRole('button').boundingBox();expect(link&&remove).toBeTruthy();expect(Math.abs(link!.x+link!.width-remove!.x)).toBeLessThanOrEqual(1);expect(Math.abs(link!.y-remove!.y)).toBeLessThanOrEqual(1);expect(Math.abs(link!.height-remove!.height)).toBeLessThanOrEqual(1);await joined.getByRole('link').click({trial:true});await joined.getByRole('button').click({trial:true});}await expect(page.getByRole('navigation',{name:'Browse tags'}).getByRole('link')).toHaveText(['Action','Drama','Romance']);for(const width of [320,375,390,768,1280]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);if(width===390||width===1280)await card.screenshot({path:'test-results-private/screenshots/unified-tags-'+width+'.png',animations:'disabled'});}
 await page.getByText('Metadata and notes',{exact:true}).click();const management=page.getByRole('region',{name:'Manage personal tags'});await expect(management.getByRole('button',{name:'Remove tag Drama',exact:true})).toHaveCount(0);await expect(management.getByRole('button',{name:'Remove tag Romance',exact:true})).toBeVisible();await page.getByText('Metadata and notes',{exact:true}).click();await chips.getByRole('button',{name:'Remove tag Romance',exact:true}).click();await expect.poll(()=>(records.get('movie:film-01')?.value as any).annotations.personalTags).toEqual(['Action']);await expect(chips.getByRole('link')).toHaveText(['Action','Drama']);await page.reload();await expect(page.locator('.tag-editor .organise-chips').getByRole('link')).toHaveText(['Action','Drama']);
});

test('rating meanings and independent rewatch flag persist on both media kinds',async({page})=>{
 await page.route('https://images.unsplash.com/**',r=>r.fulfill({status:404}));const records=await openLibrary(page);await page.getByRole('link',{name:'Open Fictional Lantern'}).click();await expect(page).toHaveTitle('TMTVL - Fictional Lantern');const group=page.getByRole('group',{name:'Your rating'});await expect(group.getByRole('button',{name:'Rate 1 out of 10',exact:true})).toHaveAttribute('title','Terrible');await expect(group.getByRole('button',{name:'Rate 10 out of 10',exact:true})).toHaveAttribute('title','Masterpiece');await group.getByRole('button',{name:'Rate 8 out of 10',exact:true}).click();await expect(group.getByText('My rating · 8/10 · Very Good',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
 const toggle=page.getByRole('button',{name:'Worth a rewatch',exact:true});await expect(toggle).toHaveAttribute('aria-pressed','false');await toggle.click();await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();expect((records.get('movie:film-01')?.value as any).annotations).toMatchObject({rewatch:true,favourite:true,rating:8});await page.reload();await expect(toggle).toHaveAttribute('aria-pressed','true');
 await page.getByRole('link',{name:'My Library',exact:true}).click();await page.getByRole('button',{name:'More filters'}).click();await page.getByLabel('Worth a rewatch only').check();await expect(page.getByRole('link',{name:'Open Fictional Lantern'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toHaveCount(0);await page.getByRole('button',{name:'Clear filters'}).click();await page.getByRole('link',{name:'Open Fictional Voyage'}).click();await expect(page).toHaveTitle('TMTVL - Fictional Voyage');await toggle.click();await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();expect((records.get('tv:tv-01')?.value as any).annotations).toMatchObject({rewatch:true,favourite:false,rating:null});await toggle.click();await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();expect((records.get('tv:tv-01')?.value as any).annotations.rewatch).toBe(false);
});

test('main navigation alone filters shelves and explicit Drama classification persists',async({page})=>{const records=await openLibrary(page);const tabs=page.getByRole('group',{name:'Media categories'}),nav=page.getByRole('navigation',{name:'Library sections'});await expect(tabs).toHaveCount(0);for(const name of ['Drama','TV Series','Movies']){await expect(nav.getByRole('link',{name,exact:true})).toHaveCount(1);await expect(page.getByRole('button',{name,exact:true})).toHaveCount(0);}await nav.getByRole('link',{name:'Movies',exact:true}).click();await expect(page.getByRole('link',{name:'Open Fictional Lantern'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toHaveCount(0);await nav.getByRole('link',{name:'TV Series',exact:true}).click();await page.getByRole('link',{name:'Open Fictional Voyage'}).click();const category=page.getByRole('combobox',{name:'Library category',exact:true});await expect(category).toBeVisible();await expect(category).toHaveValue('tv');await category.selectOption('drama');await expect(category).toHaveValue('drama');await expect.poll(()=>(records.get('tv:tv-01')?.value as any).annotations.seriesCategory).toBe('drama');await page.getByRole('navigation',{name:'Library sections'}).getByRole('link',{name:'Drama',exact:true}).click();await expect(page).toHaveURL(/\/drama$/);await expect(page).toHaveTitle('TMTVL - Drama');await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional Lantern'})).toHaveCount(0);await page.reload();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toBeVisible();await expect(tabs).toHaveCount(0);await page.getByRole('navigation',{name:'Library sections'}).getByRole('link',{name:'TV Series',exact:true}).click();await expect(page).toHaveURL(/\/tv-series$/);await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toHaveCount(0);await page.setViewportSize({width:320,height:700});expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);});

test('deleting a collection requires confirmation and keeps every title and other membership',async({page})=>{
 const records=await openLibrary(page);
 await page.getByRole('link',{name:'Open Fictional Voyage'}).click();
 await page.getByRole('button',{name:/Add to collection/}).click();
 await page.getByRole('dialog',{name:'Add to collection'}).getByRole('button',{name:'Add to Weekend',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Add to collection'})).toHaveCount(0);
 await expect.poll(()=>(records.get('tv:tv-01')?.value as any).annotations.collections).toEqual(['Weekend']);
 await page.getByRole('button',{name:/Add to collection/}).click();
 const picker=page.getByRole('dialog',{name:'Add to collection'});
 await picker.getByLabel('Collection name').fill('Other shelf');
 await picker.getByRole('button',{name:'Create & add'}).click();
 await expect(picker).toHaveCount(0);
 await expect.poll(()=>(records.get('tv:tv-01')?.value as any).annotations.collections).toEqual(['Weekend','Other shelf']);
 await page.getByRole('navigation',{name:'Library sections'}).getByRole('link',{name:'Collections',exact:true}).click();
 const remove=page.getByRole('button',{name:'Delete collection Weekend',exact:true});
 const before=JSON.stringify([...records]);
 page.once('dialog',dialog=>dialog.dismiss());await remove.click();expect(JSON.stringify([...records])).toBe(before);
 page.once('dialog',dialog=>{expect(dialog.message()).toContain('2 title(s)');return dialog.accept();});await remove.click();
 await expect.poll(()=>(records.get('movie:film-01')?.value as any).annotations.collections).toEqual([]);
 await expect.poll(()=>(records.get('tv:tv-01')?.value as any).annotations.collections).toEqual(['Other shelf']);
 await expect(remove).toHaveCount(0);await expect(page.getByRole('button',{name:'Delete collection Other shelf',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
 const film=records.get('movie:film-01')?.value as any,series=records.get('tv:tv-01')?.value as any;
 expect(film.entry).toEqual(movie.entry);expect(film.progress).toEqual(movie.progress);expect(film.history).toEqual(movie.history);expect(film.annotations.rating).toBe(9);expect(series.entry).toEqual(tv.entry);expect(series.progress).toEqual(tv.progress);expect(series.history).toEqual(tv.history);expect(records.size).toBe(2);
 await page.reload();await expect(page.getByRole('button',{name:'Delete collection Weekend',exact:true})).toHaveCount(0);await expect(page.getByRole('link',{name:'Open Fictional Lantern'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toBeVisible();
});

test('dedicated shelves have compact primary filters and a separate advanced panel',async({page})=>{
 await page.setViewportSize({width:1280,height:900});await openLibrary(page);
 for(const name of ['Drama','TV Series','Movies']){await page.getByRole('navigation',{name:'Library sections'}).getByRole('link',{name,exact:true}).click();await expect(page.getByRole('group',{name:'Media categories'})).toHaveCount(0);await expect(page.getByLabel('Search',{exact:true})).toBeVisible();await expect(page.getByLabel('Language',{exact:true})).toBeVisible();await expect(page.getByLabel('Watch status',{exact:true})).toBeVisible();await expect(page.getByRole('group',{name:'Advanced filters'})).toHaveCount(0);const bounds=await page.getByLabel('Search',{exact:true}).boundingBox();expect(bounds!.width).toBeLessThanOrEqual(321);}
 await page.getByRole('button',{name:'More filters'}).click();const panel=page.getByRole('group',{name:'Advanced filters'});await expect(panel.getByLabel('Collection',{exact:true})).toBeVisible();await expect(panel.getByLabel('Rating filter')).toBeVisible();await expect(panel.getByLabel('Favourites only')).toBeVisible();await page.getByLabel('Watch status').selectOption('completed');await expect(page.getByRole('link',{name:'Open Fictional Lantern'})).toBeVisible();await page.getByRole('button',{name:'Fewer filters'}).click();await expect(panel).toHaveCount(0);await expect(page.getByLabel('Watch status')).toHaveValue('completed');await page.setViewportSize({width:320,height:700});await page.getByRole('button',{name:'More filters'}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
test('Overview separates completed dramas from other TV series and links to the matching shelf',async({page})=>{
 const records=await openLibrary(page);const existing=records.get('tv:tv-01')!;records.set('tv:tv-01',{...existing,value:{...tv,progress:{...tv.progress,status:'completed'},annotations:{...tv.annotations,seriesCategory:'drama'}}});const other={...tv,entry:{...tv.entry,id:'tv-02',title:'Fictional other series'},progress:{...tv.progress,mediaId:'tv-02',status:'completed'}};records.set('tv:tv-02',{key:'tv:tv-02',revision:1,value:other});await page.goto('/overview');const stats=page.getByLabel('Viewing statistics');const dramas=stats.getByRole('link',{name:/Dramas completed/}),series=stats.getByRole('link',{name:/TV series completed/});await expect(dramas).toContainText('1');await expect(series).toContainText('1');await expect(dramas).toHaveAttribute('href','/drama?filter=completed');await dramas.click();await expect(page.getByLabel('Watch status')).toHaveValue('completed');await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional other series'})).toHaveCount(0);await page.getByRole('navigation',{name:'Library sections'}).getByRole('link',{name:'Overview',exact:true}).click();await series.click();await expect(page.getByRole('link',{name:'Open Fictional other series'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toHaveCount(0);
});

test('detail organisation stays compact and collection management is in the hero',async({page})=>{await openLibrary(page);await page.getByRole('link',{name:'Open Fictional Lantern'}).click();const hero=page.locator('.cinema-hero');await expect(hero.getByRole('button',{name:/Add to collection/})).toBeVisible();await expect(hero.getByRole('navigation',{name:'In collections'}).getByRole('link',{name:'Weekend'})).toBeVisible();await expect(page.locator('.collection-info')).toHaveCount(0);const side=page.locator('.record-side');await expect(side.locator(':scope > *').last()).toContainText('Metadata and notes');await expect(side.locator(':scope > *').nth(2)).toContainText('Comments & viewing notes');await expect(page.getByLabel('Suggested existing tags')).toHaveCount(0);await page.setViewportSize({width:320,height:700});expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);});

test('scoped shelves retain optional media filtering without duplicate navigation',async({page})=>{await openLibrary(page);const nav=page.getByRole('navigation',{name:'Library sections'});await page.getByRole('button',{name:'More filters'}).click();await expect(page.getByLabel('Media type',{exact:true})).toHaveCount(0);await nav.getByRole('link',{name:'Collections',exact:true}).click();await expect(page.getByRole('group',{name:'Media categories'})).toHaveCount(0);await page.getByRole('button',{name:'More filters'}).click();const type=page.getByLabel('Media type',{exact:true});await type.selectOption('movie');await expect(page.getByRole('link',{name:'Open Fictional Lantern'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toHaveCount(0);await type.selectOption('all');await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toBeVisible();await nav.getByRole('link',{name:'My Library',exact:true}).click();await expect(page.getByRole('link',{name:'Open Fictional Voyage'})).toBeVisible();});
