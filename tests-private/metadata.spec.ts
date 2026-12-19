import {selectTheme} from './theme-control';
import {test,expect} from '@playwright/test';
test('TMDB search shows activation errors, empty results and selectable matches inline',async({page})=>{
  let mode:'disabled'|'empty'|'results'='disabled';let description='Provider description';
  await page.route('https://images.unsplash.com/**',route=>route.fulfill({status:404}));
  const records: any[]=[];
  await page.route('**/api/private/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});
    if(url.pathname.endsWith('/metadata/logo'))return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="black"/></svg>'});
    if(url.pathname.endsWith('/records')){
      if(route.request().method()==='POST'){const op=route.request().postDataJSON();const remote={key:op.key,revision:op.baseRevision+1,value:op.value};records.push(remote);return route.fulfill({json:{status:'applied',remote}});}
      return route.fulfill({json:{records,next:null}});
    }
    if(url.pathname.endsWith('/metadata/catalogue'))return route.fulfill({json:{items:(url.searchParams.get('ids')??'').split(',').filter(Boolean).map(key=>{const [kind,id]=key.split(':');return {kind,id,genres:['Drama'],poster:'/synthetic.png'};})}});
    if(url.pathname.endsWith('/metadata/details'))return route.fulfill({json:{kind:'movie',id:'42',title:'Provider title',genres:['Provider genre'],synopsis:description,runtime:100,poster:'/synthetic.png',seasons:[]}});
    if(url.pathname.endsWith('/metadata/poster'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGNMqehhYGBgYmBgQFAAGuQBblzGPtIAAAAASUVORK5CYII=','base64')});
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
  await expect(page.locator('.private-metadata-feedback')).toContainText('TMDB_TERMS_APPROVED=true');
  mode='empty';await page.getByRole('button',{name:'Find on TMDB'}).click();
  await expect(page.locator('.private-metadata-feedback')).toContainText('No matching movies');
  mode='results';await page.getByRole('button',{name:'Find on TMDB'}).click();
  await expect(page.locator('.private-metadata-feedback')).toContainText('1 match found');
  await expect(page.getByRole('button',{name:'Add selected title'})).toBeVisible();
  await expect(page.locator('.metadata-match img')).toHaveAttribute('src',/metadata\/poster/);
  await page.getByLabel('Kind',{exact:true}).selectOption('tv');
  await expect(page.getByRole('button',{name:'Add selected title'})).toHaveCount(0);
  await page.getByLabel('Kind',{exact:true}).selectOption('movie');
  await page.getByRole('button',{name:'Find on TMDB'}).click();
  await page.getByRole('button',{name:'Add selected title'}).click();
  await expect(page.getByRole('dialog',{name:'Personal details'})).toBeVisible();expect(records.length).toBe(0);
  await page.getByRole('button',{name:'Skip & add'}).click();
  await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
  await expect.poll(()=>records.length).toBe(1);
  expect(records[0].value.entry).toMatchObject({title:'Synthetic match',genres:[],sourceIds:[{provider:'tmdb',id:'42'}]});
  expect(records[0].value.entry).not.toHaveProperty('synopsis');
  expect(records[0].value.entry).not.toHaveProperty('releaseYear');
  expect(records[0].value.entry).not.toHaveProperty('artwork');
  expect(records[0].value.entry).not.toHaveProperty('poster');
  await expect(page.locator('.poster-tile img')).toHaveAttribute('src',/metadata\/poster/);
  await page.getByRole('link',{name:'Open Synthetic match',exact:true}).click();
  await expect(page.getByText('Provider description',{exact:true})).toBeVisible();
  expect(records.length).toBe(1);
  const titleUrl=page.url();description='Updated live provider description';
  await page.reload();await expect(page).toHaveURL(titleUrl);
  await expect(page.getByRole('heading',{name:'Synthetic match',exact:true})).toBeVisible();
  await expect(page.getByText('Updated live provider description',{exact:true})).toBeVisible();
  await expect(page.getByText('Provider description',{exact:true})).toHaveCount(0);
  expect(records.length).toBe(1);expect(records[0].value.entry).not.toHaveProperty('synopsis');expect(records[0].value.entry.genres).toEqual([]);
});


test('link an existing title without replacing any personal fields',async({page})=>{
  const initial={schemaVersion:2,entry:{id:'existing-film',kind:'movie',title:'Fictional existing film',aliases:['Personal alias'],genres:['Drama'],releaseYear:2024},progress:{kind:'movie',mediaId:'existing-film',status:'completed',watched:true,updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:9,notes:'Personal notes',seasonRatings:[],favourite:true,collections:['Weekend']},history:[{id:'event-1',date:'2026-11-28'}]};
  let record={key:'movie:existing-film',revision:1,value:initial};let writes=0;
  await page.route('**/api/private/**',async route=>{const url=new URL(route.request().url());
    if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-link-owner'}});
    if(url.pathname.endsWith('/records')){if(route.request().method()==='POST'){const op=route.request().postDataJSON();expect(op.key).toBe(record.key);expect(op.baseRevision).toBe(1);writes++;record={key:op.key,revision:2,value:op.value};return route.fulfill({json:{status:'applied',remote:record}});}return route.fulfill({json:{records:[record],next:null}});}
    if(url.pathname.endsWith('/metadata/catalogue'))return route.fulfill({json:{items:(url.searchParams.get('ids')??'').split(',').filter(Boolean).map(key=>{const [kind,id]=key.split(':');return {kind,id,genres:['Drama'],poster:'/synthetic.png'};})}});
    if(url.pathname.endsWith('/metadata/details'))return route.fulfill({json:{kind:'movie',id:'42',genres:[],poster:'/synthetic.png',seasons:[]}});
    if(url.pathname.endsWith('/metadata/poster'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGNMqehhYGBgYmBgQFAAGuQBblzGPtIAAAAASUVORK5CYII=','base64')});
    if(url.pathname.endsWith('/metadata'))return route.fulfill({json:{results:[{kind:'movie',id:'42',title:'Fictional provider match',year:2025,poster:'/synthetic.png',synopsis:'Transient description'}]}});
    return route.fulfill({status:404});
  });
  await page.goto('/private');await page.getByRole('link',{name:'Open Fictional existing film'}).click();await page.getByText('Metadata and notes',{exact:true}).click();await page.getByRole('button',{name:'Find matching title'}).click();await page.getByRole('button',{name:'Link Fictional provider match'}).click();await expect.poll(()=>writes).toBe(1);await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();expect(record.value).toEqual({...initial,entry:{...initial.entry,sourceIds:[{provider:'tmdb',id:'42'}]}});await page.getByRole('link',{name:'My Library',exact:true}).click();await expect(page.locator('.poster-tile img')).toHaveAttribute('src',/metadata\/poster/);await page.reload();await expect(page.getByRole('heading',{name:'Fictional existing film'})).toBeVisible();await expect(page.locator('.poster-tile img')).toHaveAttribute('src',/metadata\/poster/);expect(writes).toBe(1);
});

test('guided matching explicitly links a title and advances without changing annotations',async({page})=>{
 const first={schemaVersion:2,entry:{id:'queue-a',kind:'movie',title:'Fictional Alpha',aliases:[],genres:[]},progress:{kind:'movie',mediaId:'queue-a',status:'completed',watched:true,updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:9,notes:'Keep me',seasonRatings:[],favourite:true},history:[]};
 const second={...first,entry:{...first.entry,id:'queue-b',title:'Fictional Beta'},progress:{...first.progress,mediaId:'queue-b'}};
 const records=[{key:'movie:queue-a',revision:1,value:first},{key:'movie:queue-b',revision:1,value:second}];let writes=0;
 await page.route('**/api/private/**',route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});
  if(path.endsWith('/records')){
   if(request.method()==='POST'){const op=request.postDataJSON();writes++;const remote={key:op.key,revision:op.baseRevision+1,value:op.value};records[records.findIndex(r=>r.key===op.key)]=remote;return route.fulfill({json:{status:'applied',remote}});}
   return route.fulfill({json:{records,next:null}});
  }
  if(path.endsWith('/metadata'))return route.fulfill({json:{results:[{kind:'movie',id:'42',title:'Provider Alpha'}]}});
  return route.fulfill({status:404});
 });
 await page.goto('/');await page.getByRole('link',{name:'Master Controls',exact:true}).click();
 await expect(page.getByText('2 titles without a TMDB link.',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'Find match',exact:true}).click();await expect(page.getByRole('button',{name:'Link Provider Alpha'})).toBeVisible();expect(writes).toBe(0);
 await page.getByRole('button',{name:'Link Provider Alpha'}).click();
 await expect.poll(()=>writes).toBe(1);await expect(page.getByRole('heading',{name:'Fictional Beta'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
 expect(records[0].value).toEqual({...first,entry:{...first.entry,sourceIds:[{provider:'tmdb',id:'42'}]}});
 await page.getByRole('button',{name:'Skip title'}).click();await expect(page.getByText('All remaining titles skipped for this session.')).toBeVisible();
 await page.getByRole('button',{name:'Revisit skipped titles'}).click();await expect(page.getByRole('heading',{name:'Fictional Beta'})).toBeVisible();expect(writes).toBe(1);
});

test('linked series automatically displays transient story and TV totals; discovery searches both kinds',async({page})=>{
 await page.route('https://images.unsplash.com/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="844"><rect width="100%" height="100%" fill="#718b9a"/></svg>'}));
 const record={schemaVersion:2,entry:{id:'linked-tv',kind:'tv',title:'Fictional series',aliases:[],genres:[],seasons:[],sourceIds:[{provider:'tmdb',id:'42'}]},progress:{kind:'tv',mediaId:'linked-tv',status:'completed',watchedEpisodeIds:[],updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:10,notes:'Personal',seasonRatings:[],favourite:true},history:[]};let writes=0;const kinds:string[]=[];
 await page.route('**/api/private/**',route=>{const req=route.request(),url=new URL(req.url());if(req.method()==='POST')writes++;if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});if(url.pathname.endsWith('/records'))return route.fulfill({json:{records:[{key:'tv:linked-tv',revision:1,value:record}],next:null}});if(url.pathname.endsWith('/metadata/catalogue'))return route.fulfill({json:{items:(url.searchParams.get('ids')??'').split(',').filter(Boolean).map(key=>{const [kind,id]=key.split(':');return {kind,id,genres:['Drama'],poster:'/synthetic.png'};})}});
    if(url.pathname.endsWith('/metadata/details'))return route.fulfill({json:{kind:'tv',id:'42',genres:['Comedy'],runtime:22,seasonCount:12,episodeCount:279,cast:[{id:'1',name:'Fictional actor',character:'Lead character',profile:'/actor.png'}],synopsis:'Fictional story overview.',poster:'/fiction.png',backdrop:'/fiction.png',seasons:[{number:1,name:'Season 1',episodeCount:17}]}});if(url.pathname.endsWith('/metadata/poster'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGNMqehhYGBgYmBgQFAAGuQBblzGPtIAAAAASUVORK5CYII=','base64')});if(url.pathname.endsWith('/metadata')){const kind=url.searchParams.get('kind')!;kinds.push(kind);return route.fulfill({json:{results:[{kind,id:kind==='tv'?'42':'43',title:kind==='tv'?'Fictional series':'Fictional film'}]}});}return route.fulfill({status:404});});
 await page.goto('/');await page.getByRole('link',{name:'Open Fictional series'}).click();await expect(page.getByText('Fictional story overview.',{exact:true})).toBeVisible();await expect(page.getByText('12 seasons',{exact:true})).toBeVisible();await expect(page.getByText('279 episodes',{exact:true})).toBeVisible();await expect(page.getByRole('region',{name:'Seasons and episodes'}).getByText('17 episodes',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Track Season 1'})).toHaveCount(0);await expect(page.getByText('Fictional actor',{exact:true})).toBeVisible();await expect(page.getByText('Lead character',{exact:true})).toBeVisible();await expect(page.locator('.cast-portrait img')).toHaveAttribute('src',/metadata\/poster/);await expect(page.locator('.cinema-backdrop')).toHaveAttribute('src',/^https:\/\/images\.unsplash\.com\//);await expect(page.getByRole('link',{name:'View Fictional actor filmography on TMDB (opens in a new tab)'})).toHaveAttribute('href','https://www.themoviedb.org/person/1');expect(writes).toBe(0);
 await page.getByRole('link',{name:'My Library',exact:true}).click();await page.getByRole('button',{name:'Add titles'}).click();await page.getByLabel('Kind',{exact:true}).selectOption('all');await page.getByLabel('Title',{exact:true}).fill('Fictional');await page.getByLabel('Title',{exact:true}).press('Enter');await expect(page.getByRole('heading',{name:'Fictional film'})).toBeVisible();await expect(page.getByRole('button',{name:'In your library · Open'})).toBeVisible();expect(kinds.sort()).toEqual(['movie','tv']);expect(writes).toBe(0);
});

test('linked title keeps every genre and exposes just one favourite toggle in the hero',async({page})=>{
 let record={schemaVersion:2,entry:{id:'genre-film',kind:'movie',title:'Fictional genre film',aliases:[],genres:['Comedy','Owner tag'],sourceIds:[{provider:'tmdb',id:'42'}]},progress:{kind:'movie',mediaId:'genre-film',status:'completed',watched:true,updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:9,notes:'Private notes',seasonRatings:[],favourite:true},history:[]};let writes=0;
 await page.route('**/api/private/**',route=>{const req=route.request(),url=new URL(req.url());if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});if(url.pathname.endsWith('/records')){if(req.method()==='POST'){const op=req.postDataJSON();writes++;record=op.value;return route.fulfill({json:{status:'applied',remote:{key:op.key,revision:writes+1,value:record}}});}return route.fulfill({json:{records:[{key:'movie:genre-film',revision:writes+1,value:record}],next:null}});}if(url.pathname.endsWith('/metadata/catalogue'))return route.fulfill({json:{items:(url.searchParams.get('ids')??'').split(',').filter(Boolean).map(key=>{const [kind,id]=key.split(':');return {kind,id,genres:['Drama'],poster:'/synthetic.png'};})}});
    if(url.pathname.endsWith('/metadata/details'))return route.fulfill({json:{kind:'movie',id:'42',genres:['Comedy','Drama','Family'],seasons:[]}});return route.fulfill({status:404});});
 await page.setViewportSize({width:900,height:850});await page.goto('/');await page.getByRole('link',{name:'Open Fictional genre film'}).click();
 const hero=page.locator('.cinema-hero'),genres=hero.getByRole('list',{name:'Genres'});await expect(genres.getByRole('listitem')).toHaveText(['Comedy','Drama','Family','Owner tag']);await expect(genres.getByRole('link',{name:'Drama',exact:true})).toHaveAttribute('href','/tags/drama');await expect(page.locator('.tag-editor').getByRole('link',{name:'Drama',exact:true})).toBeVisible();expect(writes).toBe(0);
 const favourite=hero.getByRole('button',{name:'Favourite',exact:true});await expect(favourite).toHaveAttribute('aria-pressed','true');await expect(hero.getByRole('checkbox')).toHaveCount(0);await expect(hero.getByRole('button',{name:'Metadata & notes'})).toHaveCount(0);
 await favourite.click();await expect.poll(()=>record.annotations.favourite).toBe(false);await expect(favourite).toHaveAttribute('aria-pressed','false');await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();expect(record.entry.genres).toEqual(['Comedy','Owner tag']);expect(record.annotations.notes).toBe('Private notes');expect(writes).toBe(1);
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:900});await expect(favourite).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);}
});

test('photographic hero keeps backdrop pixels bright with local contrast across palettes',async({page})=>{
 const record={schemaVersion:2,entry:{id:'bright-film',kind:'movie',title:'Fictional bright film',aliases:[],genres:[],sourceIds:[{provider:'tmdb',id:'42'}]},progress:{kind:'movie',mediaId:'bright-film',status:'planned',watched:false,updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:8,notes:'',seasonRatings:[],favourite:false},history:[]};
 // A high-key synthetic photograph surrogate makes unintended full-image darkening obvious.
 const image='<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="#e9e3d5"/><rect y="450" width="1280" height="270" fill="#77a2af"/><circle cx="1000" cy="190" r="135" fill="#f5bc70"/><path d="M0 530L390 200 700 500 900 320 1280 600V720H0Z" fill="#8ca395"/></svg>';
 await page.route('https://images.unsplash.com/**',route=>route.fulfill({contentType:'image/svg+xml',body:image}));
 await page.route('**/api/private/**',route=>{const url=new URL(route.request().url());if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});if(url.pathname.endsWith('/records'))return route.fulfill({json:{records:[{key:'movie:bright-film',revision:1,value:record}],next:null}});if(url.pathname.endsWith('/metadata/catalogue'))return route.fulfill({json:{items:(url.searchParams.get('ids')??'').split(',').filter(Boolean).map(key=>{const [kind,id]=key.split(':');return {kind,id,genres:['Drama'],poster:'/synthetic.png'};})}});
    if(url.pathname.endsWith('/metadata/details'))return route.fulfill({json:{kind:'movie',id:'42',genres:['Drama','Comedy'],backdrop:'/bright.jpg',poster:'/bright.jpg',runtime:100,seasons:[]}});if(url.pathname.endsWith('/metadata/poster'))return route.fulfill({contentType:'image/svg+xml',body:image});return route.fulfill({status:404});});
 await page.goto('/');await page.getByRole('link',{name:'Open Fictional bright film'}).click();const hero=page.locator('.cinema-hero');await expect(hero.locator('.cinema-backdrop')).toBeVisible();// naturalWidth is density-corrected for srcset width descriptors, not the encoded asset width.
 await expect.poll(()=>hero.locator('.cinema-backdrop').evaluate(async(img:HTMLImageElement)=>{try{await img.decode();return img.complete&&img.naturalWidth>0&&img.naturalHeight>0&&Math.abs(img.naturalWidth/img.naturalHeight-1280/720)<0.01;}catch{return false;}})).toBe(true);
 for(const theme of ['dark','plum','sepia','sage']){await selectTheme(page,theme);await expect(page.locator('html')).toHaveAttribute('data-screen-theme',theme);const styles=await hero.evaluate(el=>{const image=getComputedStyle(el.querySelector('.cinema-backdrop')!),heading=getComputedStyle(el.querySelector('.cinema-heading')!);return {opacity:image.opacity,filter:image.filter,mask:image.maskImage,veil:getComputedStyle(el,'::before').backgroundImage,heading:heading.backgroundColor};});expect(styles.opacity).toBe('1');expect(styles.filter).toBe('none');expect(styles.mask).toBe('none');expect(styles.veil).toContain('rgba(8, 20, 38, 0.25)');expect(styles.veil).toContain('65%');expect(styles.heading).toBe('rgba(8, 14, 22, 0.77)');}
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:900});await expect(hero.getByRole('heading',{name:'Fictional bright film'})).toBeVisible();await expect(page.getByLabel('Synchronisation counts')).toHaveCount(0);const banner=await hero.boundingBox(),heart=await hero.getByRole('button',{name:'Favourite',exact:true}).boundingBox();expect(banner&&heart).toBeTruthy();expect(width-banner!.width).toBeLessThanOrEqual(50);expect(banner!.x+banner!.width-heart!.x-heart!.width).toBeLessThanOrEqual(24);expect(heart!.y-banner!.y).toBeLessThanOrEqual(24);const collection=hero.getByRole('button',{name:/Add to collection/}),action=await collection.boundingBox(),cover=await hero.locator('.cinema-cover').boundingBox(),overview=await hero.locator('.record-overview').boundingBox();expect(action&&cover&&overview).toBeTruthy();expect(action!.y).toBeGreaterThanOrEqual(heart!.y+heart!.height);expect(Math.abs(action!.x+action!.width-heart!.x-heart!.width)).toBeLessThanOrEqual(1);expect(action!.x).toBeGreaterThanOrEqual(banner!.x);expect(action!.x+action!.width).toBeLessThanOrEqual(banner!.x+banner!.width);for(const region of [cover!,overview!])expect(action!.x>=region.x+region.width-1||action!.y+action!.height<=region.y+1).toBe(true);await collection.click({trial:true});expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);if(width===390||width===1280)await hero.screenshot({path:'test-results-private/screenshots/bright-hero-'+width+'.png',animations:'disabled'});}
});

test('add dialog supports cancellation, personal details and skipping to defaults',async({page})=>{
 const records:any[]=[];let writes=0;
 await page.route('**/api/private/**',route=>{const req=route.request(),url=new URL(req.url());if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});if(url.pathname.endsWith('/records')){if(req.method()==='POST'){const op=req.postDataJSON();writes++;const remote={key:op.key,revision:op.baseRevision+1,value:op.value};records.push(remote);return route.fulfill({json:{status:'applied',remote}});}return route.fulfill({json:{records,next:null}});}if(url.pathname.endsWith('/metadata/catalogue'))return route.fulfill({json:{items:(url.searchParams.get('ids')??'').split(',').filter(Boolean).map(key=>{const [kind,id]=key.split(':');return {kind,id,genres:['Drama'],poster:'/synthetic.png'};})}});
    if(url.pathname.endsWith('/metadata/details'))return route.fulfill({json:{kind:url.searchParams.get('kind'),id:url.searchParams.get('id'),genres:[],seasons:[]}});if(url.pathname.endsWith('/metadata')){const kind=url.searchParams.get('kind');return route.fulfill({json:{results:[{kind,id:kind==='movie'?'42':'43',title:kind==='movie'?'Fictional film':'Fictional series',year:2025}]}});}return route.fulfill({status:404});});
 await page.goto('/');await page.getByRole('button',{name:'Add titles'}).click();await page.getByLabel('Title',{exact:true}).fill('Fictional');await page.getByRole('button',{name:'Find on TMDB'}).click();const add=page.getByRole('button',{name:'Add selected title'}),dialog=page.getByRole('dialog',{name:'Personal details'});
 await add.click();await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:'Completed',exact:true}).click();await dialog.getByRole('button',{name:'Rate 8 out of 10'}).click();await dialog.getByLabel('Favourite',{exact:true}).check();await dialog.getByLabel('Notes (optional)').fill('Personal note');await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(add).toBeFocused();expect(writes).toBe(0);
 await add.click();await expect(dialog.getByRole('button',{name:'Planned',exact:true})).toHaveAttribute('aria-pressed','true');await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);expect(writes).toBe(0);
 await add.click();await dialog.getByRole('button',{name:'Completed',exact:true}).click();await dialog.getByRole('button',{name:'Rate 8 out of 10'}).click();await dialog.getByLabel('Favourite',{exact:true}).check();await dialog.getByLabel('Notes (optional)').fill('Personal note');await page.setViewportSize({width:390,height:844});await expect(dialog).toBeVisible();await dialog.screenshot({path:'test-results-private/screenshots/add-title-390.png',animations:'disabled'});await dialog.getByRole('button',{name:'Add to library',exact:true}).click();await expect(dialog).toHaveCount(0);await expect.poll(()=>writes).toBe(1);expect(records[0].value.progress).toMatchObject({status:'completed',watched:true});expect(records[0].value.annotations).toMatchObject({rating:8,favourite:true,notes:'Personal note'});expect(records[0].value.history).toEqual([]);
 await page.getByRole('button',{name:'Add titles'}).click();await page.getByLabel('Kind',{exact:true}).selectOption('tv');await page.getByLabel('Title',{exact:true}).fill('Fictional');await page.getByRole('button',{name:'Find on TMDB'}).click();await add.click();await expect(dialog.getByRole('button',{name:'Watching',exact:true})).toBeVisible();await dialog.getByRole('button',{name:'Completed',exact:true}).click();await dialog.getByRole('button',{name:'Rate 10 out of 10'}).click();await dialog.getByLabel('Favourite',{exact:true}).check();await dialog.getByLabel('Notes (optional)').fill('Discard this');await page.setViewportSize({width:1280,height:900});await dialog.screenshot({path:'test-results-private/screenshots/add-title-1280.png',animations:'disabled'});await dialog.getByRole('button',{name:'Skip & add'}).click();await expect(dialog).toHaveCount(0);await expect.poll(()=>writes).toBe(2);expect(records[1].value.progress).toMatchObject({status:'planned',watchedEpisodeIds:[]});expect(records[1].value.annotations).toEqual({rating:null,favourite:false,notes:'',seasonRatings:[]});expect(records[1].value.history).toEqual([]);
});

test('live-only genre links match both media kinds after direct navigation and reload without writes',async({page})=>{
 const time='2026-11-29T00:00:00.000Z',annotations={rating:null,notes:'',seasonRatings:[],favourite:false,collections:['Asian dramas']};
 const records=[{key:'movie:genre-movie',revision:1,value:{schemaVersion:2,entry:{id:'genre-movie',kind:'movie',title:'Fictional genre movie',aliases:[],genres:[],sourceIds:[{provider:'tmdb',id:'42'}]},progress:{kind:'movie',mediaId:'genre-movie',status:'completed',watched:true,updatedAt:time},annotations,history:[]}},{key:'tv:genre-series',revision:1,value:{schemaVersion:2,entry:{id:'genre-series',kind:'tv',title:'Fictional genre series',aliases:[],genres:[],seasons:[],sourceIds:[{provider:'tmdb',id:'43'}]},progress:{kind:'tv',mediaId:'genre-series',status:'completed',watchedEpisodeIds:[],updatedAt:time},annotations,history:[]}}];let writes=0;
 await page.route('https://images.unsplash.com/**',r=>r.fulfill({status:404}));await page.route('**/api/private/**',r=>{const u=new URL(r.request().url());if(r.request().method()==='POST')writes++;if(u.pathname.endsWith('/session'))return r.fulfill({json:{owner:'synthetic-owner'}});if(u.pathname.endsWith('/records'))return r.fulfill({json:{records,next:null}});if(u.pathname.endsWith('/metadata/catalogue'))return r.fulfill({json:{items:(u.searchParams.get('ids')??'').split(',').filter(Boolean).map(key=>{const [kind,id]=key.split(':');return {kind,id,genres:['Drama'],poster:'/synthetic.png'};})}});
    if(u.pathname.endsWith('/metadata/details'))return r.fulfill({json:{kind:u.searchParams.get('kind'),id:u.searchParams.get('id'),genres:['Drama'],seasons:[]}});return r.fulfill({status:404});});
 await page.setViewportSize({width:1280,height:900});await page.goto('/tv-series/genre-series');const hero=page.locator('.cinema-hero'),membership=hero.getByRole('navigation',{name:'In collections'});await expect(membership).toBeVisible();await expect(hero.getByRole('navigation',{name:'Browse tags'}).getByRole('link',{name:'Drama',exact:true})).toBeVisible();await expect(page.locator('.tag-editor').getByRole('link',{name:'Drama',exact:true})).toBeVisible();await expect(page.locator('.record-side .detail-card-icon')).toHaveCount(3);const banner=await hero.boundingBox(),strip=await membership.boundingBox();expect(strip!.x+strip!.width).toBeGreaterThan(banner!.x+banner!.width*.7);await page.screenshot({path:'test-results-private/screenshots/genre-parity-1280.png',fullPage:true,animations:'disabled'});await page.locator('.tag-editor').getByRole('link',{name:'Drama',exact:true}).click();await expect(page).toHaveURL(/\/tags\/drama$/);await expect(page.getByRole('link',{name:'Open Fictional genre movie'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional genre series'})).toBeVisible();await page.reload();await expect(page.getByRole('link',{name:'Open Fictional genre movie'})).toBeVisible();await expect(page.getByRole('link',{name:'Open Fictional genre series'})).toBeVisible();expect(writes).toBe(0);
 await page.getByRole('link',{name:'Open Fictional genre series'}).click();await page.setViewportSize({width:390,height:844});await expect(hero.getByRole('navigation',{name:'Browse tags'})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);await page.screenshot({path:'test-results-private/screenshots/genre-parity-390.png',fullPage:true,animations:'disabled'});
});


test('catalogue batches 15 linked titles, reuses the index on filters and fetches full details only when opened',async({page})=>{
 const time='2026-11-29T00:00:00.000Z',annotations={rating:null,notes:'',seasonRatings:[],favourite:false};
 const records=Array.from({length:15},(_,i)=>({key:'movie:batch-'+i,revision:1,value:{schemaVersion:2,entry:{kind:'movie',id:'batch-'+i,title:'Fictional title '+i,aliases:[],genres:[],sourceIds:[{provider:'tmdb',id:String(i+1)}]},progress:{kind:'movie',mediaId:'batch-'+i,status:'planned',watched:false,updatedAt:time},annotations,history:[]}}));
 let batches=0,details=0,writes=0;
 await page.route('**/api/private/**',route=>{const req=route.request(),url=new URL(req.url());if(req.method()==='POST')writes++;
  if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});
  if(url.pathname.endsWith('/records'))return route.fulfill({json:{records,next:null}});
  if(url.pathname.endsWith('/metadata/catalogue')){batches++;const keys=url.searchParams.get('ids')!.split(',');expect(keys).toHaveLength(15);return route.fulfill({json:{items:keys.map(key=>({kind:'movie',id:key.split(':')[1],genres:['Drama'],poster:'/synthetic.png'}))}});}
  if(url.pathname.endsWith('/metadata/details')){details++;expect(url.searchParams.get('include')).toBe('cast');return route.fulfill({json:{kind:'movie',id:url.searchParams.get('id'),genres:['Drama'],poster:'/synthetic.png',synopsis:'Synthetic detail',seasons:[]}});}
  if(url.pathname.endsWith('/metadata/poster'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGNMqehhYGBgYmBgQFAAGuQBblzGPtIAAAAASUVORK5CYII=','base64')});return route.fulfill({status:404});
 });
 await page.goto('/library');await expect(page.locator('.poster-tile img')).toHaveCount(15);expect(batches).toBe(1);expect(details).toBe(0);
 await page.getByLabel('Search',{exact:true}).fill('Fictional title 1');await expect(page.locator('.poster-tile')).toHaveCount(6);await page.getByLabel('Search',{exact:true}).fill('');await expect(page.locator('.poster-tile img')).toHaveCount(15);expect(batches).toBe(1);expect(details).toBe(0);
 await page.getByRole('link',{name:'Open Fictional title 0',exact:true}).click();await expect(page.getByText('Synthetic detail',{exact:true})).toBeVisible();expect(details).toBe(1);
 await page.getByRole('link',{name:'My Library',exact:true}).click();await expect(page.locator('.poster-tile img')).toHaveCount(15);expect(batches).toBe(1);expect(details).toBe(1);expect(writes).toBe(0);
});


test('Overview continue watching loads covers through a single summary batch',async({page})=>{
 const record={schemaVersion:2,entry:{id:'overview-tv',kind:'tv',title:'Fictional ongoing series',aliases:[],genres:[],seasons:[],sourceIds:[{provider:'tmdb',id:'42'}]},progress:{kind:'tv',mediaId:'overview-tv',status:'watching',watchedEpisodeIds:[],updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:null,notes:'',seasonRatings:[],favourite:false},history:[]};let batches=0,details=0;
 await page.route('**/api/private/**',route=>{const url=new URL(route.request().url());if(url.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});if(url.pathname.endsWith('/records'))return route.fulfill({json:{records:[{key:'tv:overview-tv',revision:1,value:record}],next:null}});if(url.pathname.endsWith('/metadata/catalogue')){batches++;expect(url.searchParams.get('ids')).toBe('tv:42');return route.fulfill({json:{items:[{kind:'tv',id:'42',genres:[],poster:'/overview.png'}]}});}if(url.pathname.endsWith('/metadata/details'))details++;if(url.pathname.endsWith('/metadata/poster'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGNMqehhYGBgYmBgQFAAGuQBblzGPtIAAAAASUVORK5CYII=','base64')});return route.fulfill({status:404});});
 await page.goto('/overview');await expect(page.locator('.poster-tile img')).toHaveAttribute('src',/overview.png/);expect(batches).toBe(1);expect(details).toBe(0);await expect(page.getByText('Created by Taiyou',{exact:false})).toBeVisible();
 await page.getByRole('link',{name:'My Library',exact:true}).click();await expect(page.locator('.poster-tile img')).toHaveAttribute('src',/overview.png/);expect(batches).toBe(1);expect(details).toBe(0);
});

test('continuous shelf renders all 30 titles and loads original languages once in bounded batches',async({page})=>{
 const time='2026-11-29T00:00:00.000Z',annotations={rating:null,notes:'',seasonRatings:[],favourite:false};
 const records=Array.from({length:30},(_,i)=>{const kind=i%2?'tv':'movie',id='continuous-'+String(i).padStart(2,'0');return {key:kind+':'+id,revision:1,value:{schemaVersion:2,entry:{kind,id,title:'Fictional continuous '+String(i).padStart(2,'0'),aliases:[],genres:[],...(kind==='tv'?{seasons:[]}:{}),sourceIds:[{provider:'tmdb',id:String(i+1)}]},progress:{kind,mediaId:id,status:'planned',...(kind==='tv'?{watchedEpisodeIds:[]}:{watched:false}),updatedAt:time},annotations,history:[]}};}).sort((a,b)=>a.key.localeCompare(b.key));
 let batches=0,writes=0,details=0;
 await page.route('**/api/private/**',route=>{const req=route.request(),u=new URL(req.url());if(req.method()==='POST')writes++;if(u.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});if(u.pathname.endsWith('/records')){const after=u.searchParams.get('after')??'',remaining=records.filter(r=>r.key>after),part=remaining.slice(0,20);return route.fulfill({json:{records:part,next:remaining.length>20?part.at(-1)!.key:null}});}if(u.pathname.endsWith('/metadata/catalogue')){batches++;const keys=u.searchParams.get('ids')!.split(',');expect(keys.length).toBeLessThanOrEqual(24);return route.fulfill({json:{items:keys.map(key=>{const [kind,id]=key.split(':');return {kind,id,genres:['Drama'],originalLanguage:kind==='tv'?'ko':'en'};})}});}if(u.pathname.endsWith('/metadata/details')){details++;return route.fulfill({json:{kind:u.searchParams.get('kind'),id:u.searchParams.get('id'),genres:[],originalLanguage:'ko',seasons:[]}});}return route.fulfill({status:404});});
 await page.goto('/library');await expect(page.locator('.poster-tile')).toHaveCount(30);await expect(page.getByRole('navigation',{name:'Catalogue pages'})).toHaveCount(0);const language=page.getByLabel('Language',{exact:true});await expect(language.locator('option[value="ko"]')).toHaveCount(1);await expect.poll(()=>batches).toBe(2);await language.selectOption('ko');await expect(page.locator('.poster-tile')).toHaveCount(15);await page.getByRole('navigation',{name:'Library sections'}).getByRole('link',{name:'Drama',exact:true}).click();await expect(page.locator('.poster-tile')).toHaveCount(15);await page.getByRole('link',{name:'Open Fictional continuous 01',exact:true}).click();await expect(page.getByRole('region',{name:'Title information'}).getByText('Korean',{exact:true})).toBeVisible();await expect.poll(()=>details).toBe(1);await page.getByRole('navigation',{name:'Library sections'}).getByRole('link',{name:'My Library',exact:true}).click();await expect(page.locator('.poster-tile')).toHaveCount(30);await page.getByRole('link',{name:'Open Fictional continuous 29',exact:true}).scrollIntoViewIfNeeded();await expect(page.getByRole('link',{name:'Open Fictional continuous 29',exact:true})).toBeInViewport();expect(batches).toBe(2);expect(writes).toBe(0);
});

test('Drama cast is collapsed by default and can be expanded and collapsed again',async({page})=>{
 const record={schemaVersion:2,entry:{kind:'tv',id:'drama-cast',title:'Fictional drama',aliases:[],genres:[],seasons:[],sourceIds:[{provider:'tmdb',id:'42'}]},progress:{kind:'tv',mediaId:'drama-cast',status:'planned',watchedEpisodeIds:[],updatedAt:'2026-11-29T00:00:00.000Z'},annotations:{rating:null,seasonRatings:[],notes:'',favourite:false,seriesCategory:'drama'},history:[]};
 await page.route('**/api/private/**',route=>{const u=new URL(route.request().url());if(u.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});if(u.pathname.endsWith('/records'))return route.fulfill({json:{records:[{key:'tv:drama-cast',revision:1,value:record}],next:null}});if(u.pathname.endsWith('/metadata/catalogue'))return route.fulfill({json:{items:[{kind:'tv',id:'42',genres:[],originalLanguage:'ko',year:2010}]}});if(u.pathname.endsWith('/metadata/details'))return route.fulfill({json:{kind:'tv',id:'42',genres:[],originalLanguage:'ko',year:2010,seasons:[{number:0,name:'Specials',episodeCount:1},{number:1,name:'Season 1',episodeCount:20}],cast:[{id:'1',name:'Fictional drama actor'}]}});return route.fulfill({status:404});});
 await page.goto('/tv-series/drama-cast');const cast=page.getByRole('region',{name:'Cast',exact:true});await expect(cast.getByRole('button',{name:'Show cast',exact:true})).toHaveAttribute('aria-expanded','false');await expect(cast.getByText('Fictional drama actor',{exact:true})).toBeHidden();await cast.getByRole('button',{name:'Show cast',exact:true}).click();await expect(cast.getByText('Fictional drama actor',{exact:true})).toBeVisible();await cast.getByRole('button',{name:'Hide cast',exact:true}).click();await expect(cast.getByText('Fictional drama actor',{exact:true})).toBeHidden();await page.reload();await expect(cast.getByRole('button',{name:'Show cast',exact:true})).toHaveAttribute('aria-expanded','false');
 await expect(page.getByRole('region',{name:'Seasons and episodes'}).locator('.season-summary-row strong')).toHaveText(['Season 1','Specials']);const info=page.getByRole('region',{name:'Title information'});await expect(info.getByRole('link',{name:'2010',exact:true})).toHaveAttribute('href','/library?year=2010');await expect(info.getByRole('link',{name:'Korean',exact:true})).toHaveAttribute('href','/library?language=ko');await info.getByRole('link',{name:'2010',exact:true}).click();await expect(page.getByRole('link',{name:'Open Fictional drama'})).toBeVisible();await page.reload();await expect(page.getByRole('link',{name:'Open Fictional drama'})).toBeVisible();await page.getByRole('link',{name:'Open Fictional drama'}).click();await info.getByRole('link',{name:'Korean',exact:true}).click();await expect(page.getByLabel('Language',{exact:true})).toHaveValue('ko');await expect(page.getByRole('link',{name:'Open Fictional drama'})).toBeVisible();
});

test('195-title cold backfill and warm reload use D1 summaries, with zero warm TMDB lookups',async({page})=>{
 const time='2026-11-29T00:00:00.000Z',annotations={rating:null,notes:'',seasonRatings:[],favourite:false};
 const records=Array.from({length:195},(_,i)=>{const id='cached-'+String(i).padStart(3,'0');return {key:'movie:'+id,revision:1,value:{schemaVersion:2,entry:{kind:'movie',id,title:'Fictional cache '+i,aliases:[],genres:[],sourceIds:[{provider:'tmdb',id:String(i+1)}]},progress:{kind:'movie',mediaId:id,status:'planned',watched:false,updatedAt:time},annotations,history:[]}};});
 const persisted=new Map<string,{kind:'movie';id:string;genres:string[];year:number;originalLanguage:string}>();
 let reads=0,cacheReads=0,upstream=0,details=0,writes=0;
 await page.route('**/api/private/**',route=>{const req=route.request(),u=new URL(req.url());if(req.method()==='POST')writes++;
  if(u.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});
  if(u.pathname.endsWith('/records')){reads++;expect(u.searchParams.get('limit')).toBe('100');const remaining=records.filter(r=>r.key>(u.searchParams.get('after')??'')),part=remaining.slice(0,100);return route.fulfill({json:{records:part,next:remaining.length>100?part.at(-1)!.key:null}});}
  if(u.pathname.endsWith('/metadata/catalogue-cache')){cacheReads++;const keys=u.searchParams.get('ids')!.split(',');expect(keys.length).toBeLessThanOrEqual(80);return route.fulfill({json:{enabled:true,items:keys.flatMap(k=>persisted.has(k)?[persisted.get(k)!]:[])}});}
  if(u.pathname.endsWith('/metadata/catalogue')){const keys=u.searchParams.get('ids')!.split(',');expect(keys.length).toBeLessThanOrEqual(24);const items=keys.map(k=>{upstream++;const item={kind:'movie' as const,id:k.split(':')[1]!,genres:['Drama'],year:2010,originalLanguage:'ko'};persisted.set(k,item);return item;});return route.fulfill({json:{items}});}
  if(u.pathname.endsWith('/metadata/details'))details++;
  return route.fulfill({status:404});
 });
 await page.goto('/library');await expect(page.locator('.poster-tile')).toHaveCount(195);await page.getByRole('link',{name:'Master Controls',exact:true}).click();await expect(page.getByText(/195 of 195 linked titles loaded/)).toBeVisible();expect(upstream).toBe(195);expect(cacheReads).toBe(3);expect(reads).toBe(2);
 await page.goto('/library?year=2010');await expect(page.locator('.poster-tile')).toHaveCount(195);await expect(page.getByLabel('Language',{exact:true}).locator('option[value="ko"]')).toHaveCount(1);
 await page.getByRole('link',{name:'Master Controls',exact:true}).click();await expect(page.getByText(/195 of 195 linked titles loaded/)).toBeVisible();expect(cacheReads).toBe(6);expect(reads).toBe(4);expect(upstream).toBe(195);expect(details).toBe(0);expect(writes).toBe(0);
});

test('large cold catalogue requests first visible covers first and publishes them before the rest',async({page})=>{
 const time='2026-11-29T00:00:00.000Z',annotations={rating:null,notes:'',seasonRatings:[],favourite:false};
 const records=Array.from({length:30},(_,i)=>{const id='priority-'+String(i).padStart(2,'0');return {key:'movie:'+id,revision:1,value:{schemaVersion:2,entry:{kind:'movie',id,title:'Fictional priority '+String(i).padStart(2,'0'),aliases:[],genres:[],sourceIds:[{provider:'tmdb',id:String(90030-i)}]},progress:{kind:'movie',mediaId:id,status:'planned',watched:false,updatedAt:time},annotations,history:[]}};});
 const batches:string[][]=[];let details=0,writes=0,release!:()=>void;const blocked=new Promise<void>(resolve=>{release=resolve;});
 await page.route('**/api/private/**',async route=>{const req=route.request(),u=new URL(req.url());if(req.method()==='POST')writes++;
  if(u.pathname.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});
  if(u.pathname.endsWith('/records'))return route.fulfill({json:{records,next:null}});
  if(u.pathname.endsWith('/metadata/catalogue-cache'))return route.fulfill({json:{enabled:false,items:[]}});
  if(u.pathname.endsWith('/metadata/catalogue')){const keys=u.searchParams.get('ids')!.split(',');batches.push(keys);if(batches.length===2)await blocked;return route.fulfill({json:{items:keys.map(key=>({kind:'movie',id:key.split(':')[1],genres:[],poster:'/priority'+key.split(':')[1]+'.png'}))}});}
  if(u.pathname.endsWith('/metadata/details'))details++;
  if(u.pathname.endsWith('/metadata/poster'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGNMqehhYGBgYmBgQFAAGuQBblzGPtIAAAAASUVORK5CYII=','base64')});
  return route.fulfill({status:404});
 });
 try{
  await page.setViewportSize({width:390,height:844});await page.goto('/library');await expect(page.locator('.poster-tile')).toHaveCount(30);
  await expect(page.locator('.poster-tile img')).toHaveCount(6);expect(batches[0]).toEqual(Array.from({length:6},(_,i)=>'movie:'+(90030-i)));
  const first=page.locator('.poster-tile img').first();await expect(first).toHaveAttribute('loading','eager');await expect(first).toHaveAttribute('srcset',/size=thumbnail.*185w/);
  await expect.poll(()=>first.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
  expect(details).toBe(0);expect(writes).toBe(0);
 }finally{release();}
 await expect(page.locator('.poster-tile img')).toHaveCount(30);await expect(page.locator('.poster-tile img').nth(6)).toHaveAttribute('loading','lazy');expect(batches.map(b=>b.length)).toEqual([6,24]);expect(new Set(batches.flat()).size).toBe(30);
 await page.getByRole('link',{name:'Movies',exact:true}).click();await expect(page.locator('.poster-tile img')).toHaveCount(30);expect(batches).toHaveLength(2);expect(details).toBe(0);expect(writes).toBe(0);
});
