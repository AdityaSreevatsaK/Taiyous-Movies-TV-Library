import {validLabel,tagKey} from './tags';
import type {VideoEntry} from '../domain/types';
export type View='library'|'overview'|'drama'|'movies'|'tv'|'watchlist'|'history'|'collections'|'stats'|'settings'|'add';
export type Preset='completed'|'series-completed'|'watching'|'episodes'|'rated'|'favourites';
export interface LibraryRoute {view:View;selectedKey:string|null;preset:Preset|null;unavailable:boolean;tag?:string;collection?:string;releaseYear?:number;language?:string}
const paths:Record<View,string>={library:'/library',overview:'/overview',drama:'/drama',movies:'/movies',tv:'/tv-series',watchlist:'/watchlist',history:'/viewing-history',collections:'/collections',stats:'/statistics',settings:'/settings',add:'/add'};
const idPattern=/^[A-Za-z0-9][A-Za-z0-9_.:-]{1,99}$/;
const permitted=(view:View,value:string|null):value is Preset=>((view==='movies'||view==='tv'||view==='drama')&&value==='completed')||((view==='tv'||view==='drama')&&(value==='watching'||value==='episodes'))||(view==='library'&&(value==='rated'||value==='favourites'||value==='series-completed'||value==='watching'||value==='episodes'));
export function shelfUrl(view:View,preset:Preset|null=null):string{
 return paths[view]+(permitted(view,preset)?'?filter='+preset:'');
}
export const validBrowseLanguage=(value:string)=>/^[a-z]{2,3}$/.test(value);
export function yearUrl(year:number){if(!Number.isInteger(year)||year<1870||year>2200)throw new Error('Invalid release year');return '/library?year='+year;}
export function languageUrl(language:string){if(!validBrowseLanguage(language))throw new Error('Invalid language');return '/library?language='+language;}
export function tagUrl(tag:string):string{const key=tagKey(tag);if(!validLabel(key))throw new Error('Invalid tag');return '/tags/'+encodeURIComponent(key);}
export function collectionUrl(name:string):string{const key=tagKey(name);if(!validLabel(key,80))throw new Error('Invalid collection');return '/collections/'+encodeURIComponent(key);}
export function titleUrl(entry:Pick<VideoEntry,'kind'|'id'>):string{
 if(!idPattern.test(entry.id))throw new Error('Invalid title identifier');
 return (entry.kind==='movie'?paths.movies:paths.tv)+'/'+encodeURIComponent(entry.id);
}
export function parseRoute(pathname:string,search=''):LibraryRoute{
 const ordinary=(view:View='library',unavailable=false):LibraryRoute=>({view,selectedKey:null,preset:null,unavailable});
 const path=pathname.length>1?pathname.replace(/\/$/,''):pathname;
 if(path==='/'||path==='/private')return ordinary();
 const view=(Object.keys(paths) as View[]).find(v=>paths[v]===path);
 if(view){const params=new URLSearchParams(search),value=params.get('filter'),year=params.get('year')??'',language=params.get('language')??'';return {...ordinary(view),preset:permitted(view,value)?value:null,...(view==='library'&&!value&&/^\d{4}$/.test(year)&&Number(year)>=1870&&Number(year)<=2200?{releaseYear:Number(year)}:{}),...(view==='library'&&!value&&!year&&validBrowseLanguage(language)?{language}:{})};}
 const scoped=/^\/(tags|collections)\/([^/]+)$/.exec(path);
 if(scoped){try{const name=decodeURIComponent(scoped[2]!);const tag=scoped[1]==='tags';if(!validLabel(name,tag?45:80))return ordinary('library',true);return tag?{...ordinary(),tag:tagKey(name)}:{...ordinary('collections'),collection:tagKey(name)};}catch{return ordinary('library',true);}}
 const match=/^\/(movies|tv-series)\/([^/]+)$/.exec(path);
 if(match){try{
  const id=decodeURIComponent(match[2]!);if(!idPattern.test(id))return ordinary('library',true);
  const kind=match[1]==='movies'?'movie':'tv';
  return {...ordinary(kind==='movie'?'movies':'tv'),selectedKey:kind+':'+id};
 }catch{return ordinary('library',true);}}
 return ordinary('library',true);
}
export function routeUrl(route:LibraryRoute):string{
 if(route.unavailable)return shelfUrl('library');
 if(route.selectedKey){const colon=route.selectedKey.indexOf(':');const kind=route.selectedKey.slice(0,colon);if(kind!=='movie'&&kind!=='tv')throw new Error('Invalid title kind');return titleUrl({kind,id:route.selectedKey.slice(colon+1)});}
 if(route.tag)return tagUrl(route.tag);
 if(route.collection)return collectionUrl(route.collection);
 if(route.view==='library'&&route.releaseYear!==undefined)return yearUrl(route.releaseYear);
 if(route.view==='library'&&route.language)return languageUrl(route.language);
 return shelfUrl(route.view,route.preset);
}
const RETURN_KEY='taiyou-screen-return-route';
/** Only a validated same-origin route, never a token, title, query text or record. */
export function rememberSignInRoute(route:LibraryRoute){
 try{if(route.unavailable){sessionStorage.removeItem(RETURN_KEY);return;}sessionStorage.setItem(RETURN_KEY,JSON.stringify({href:routeUrl(route),time:Date.now()}));}catch{/* storage can be unavailable */}
}
export function consumeSignInRoute(pathname:string):string|null{
 try{
  const raw=sessionStorage.getItem(RETURN_KEY);sessionStorage.removeItem(RETURN_KEY);
  if(pathname!=='/private'||!raw||raw.length>1200)return null;
  const value=JSON.parse(raw) as {href?:unknown;time?:unknown};
  if(typeof value.href!=='string'||typeof value.time!=='number'||Date.now()-value.time>600_000||value.time>Date.now())return null;
  if(!value.href.startsWith('/')||value.href.startsWith('//')||value.href.includes('\\'))return null;
  const url=new URL(value.href,window.location.origin);
  if(url.origin!==window.location.origin||url.hash)return null;
  const route=parseRoute(url.pathname,url.search);
  return !route.unavailable&&routeUrl(route)===value.href?value.href:null;
 }catch{return null;}
}

/** Short route labels; detail name is supplied only for an authenticated loaded record. */
export function libraryPageTitle(route:LibraryRoute,selectedTitle?:string):string{
 const labels:Record<View,string>={library:'Home Page',overview:'Overview',drama:'Drama',movies:'Movies',tv:'TV Series',watchlist:'Watchlist',history:'History',collections:'Collections',stats:'Statistics',settings:'Master Controls',add:'Add Titles'};
 return 'TMTVL - '+(route.unavailable?'Page Not Found':route.selectedKey?(selectedTitle?.trim()||'Details'):route.tag?'Tags':labels[route.view]);
}
