import {describe,it,expect} from 'vitest';
import {parseRoute,shelfUrl,titleUrl,routeUrl,libraryPageTitle,type View} from './library-routes';
describe('private library routes',()=>{
 it('round trips every section and preserves root and legacy aliases',()=>{
  const views:View[]=['library','overview','drama','movies','tv','watchlist','history','collections','stats','settings','add'];
  for(const view of views){expect(parseRoute(shelfUrl(view))).toMatchObject({view,selectedKey:null,unavailable:false});expect(parseRoute(shelfUrl(view)+'/')).toMatchObject({view,unavailable:false});}
  for(const path of ['/','/private','/private/'])expect(parseRoute(path).view).toBe('library');
 });
 it('uses stable local identity across titles and media types',()=>{
  for(const kind of ['movie','tv'] as const){const href=titleUrl({kind,id:'import:AB_12'});const route=parseRoute(href);expect(route.selectedKey).toBe(kind+':import:AB_12');expect(routeUrl(route)).toBe(href);}
  expect(titleUrl({kind:'movie',id:'same-id'})).not.toBe(titleUrl({kind:'tv',id:'same-id'}));
 });
 it('round trips overview presets and rejects unrelated values',()=>{
  expect(shelfUrl('movies','completed')).toBe('/movies?filter=completed');expect(parseRoute('/movies','?filter=completed').preset).toBe('completed');
  expect(parseRoute('/tv-series','?filter=episodes').preset).toBe('episodes');expect(parseRoute('/library','?filter=rated').preset).toBe('rated');expect(parseRoute('/library','?filter=favourites').preset).toBe('favourites');
  expect(parseRoute('/movies','?filter=episodes').preset).toBeNull();expect(parseRoute('/library','?filter=private%20title').preset).toBeNull();
 });
 it('rejects malformed identifiers and unknown paths',()=>{
  for(const path of ['/movies/%2Fetc','/tv-series/%00bad','/movies/%ZZ','/movies/..','/movies/a','/movies/one/two','//evil.example','/api/private/records','/unknown'])expect(parseRoute(path).unavailable,path).toBe(true);
  expect(()=>titleUrl({kind:'movie',id:'../bad'})).toThrow();
 });
});

it('uses concise tab labels for all routes without including private names or IDs',()=>{
 const labels:Record<string,string>={'/':'Home Page','/private':'Home Page','/library':'Home Page','/overview':'Overview','/drama':'Drama','/movies':'Movies','/tv-series':'TV Series','/watchlist':'Watchlist','/viewing-history':'History','/collections':'Collections','/statistics':'Statistics','/settings':'Master Controls','/add':'Add Titles','/movies/synthetic-id':'Details','/tv-series/synthetic-id':'Details','/tags/private-label':'Tags','/collections/private-label':'Collections','/unknown':'Page Not Found'};
 for(const [path,label] of Object.entries(labels))expect(libraryPageTitle(parseRoute(path))).toBe('TMTVL - '+label);
 expect(libraryPageTitle(parseRoute('/movies','?filter=completed'))).toBe('TMTVL - Movies');
});

it('supports Drama and aggregate series presets without changing TV detail identity',()=>{expect(shelfUrl('drama','completed')).toBe('/drama?filter=completed');expect(parseRoute('/drama','?filter=watching').preset).toBe('watching');expect(parseRoute('/library','?filter=series-completed').preset).toBe('series-completed');expect(titleUrl({kind:'tv',id:'series-01'})).toBe('/tv-series/series-01');});

it('round trips only validated year and language browse routes',()=>{for(const href of ['/library?year=2010','/library?language=ko']){const [path,query]=href.split('?');expect(routeUrl(parseRoute(path!,'?'+query))).toBe(href);}expect(parseRoute('/library','?year=9999').releaseYear).toBeUndefined();expect(parseRoute('/library','?language=private-title').language).toBeUndefined();});
