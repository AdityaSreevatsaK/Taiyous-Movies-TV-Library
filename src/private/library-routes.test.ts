import {describe,it,expect} from 'vitest';
import {parseRoute,shelfUrl,titleUrl,routeUrl,type View} from './library-routes';
describe('private library routes',()=>{
 it('round trips every section and preserves root and legacy aliases',()=>{
  const views:View[]=['library','overview','movies','tv','watchlist','history','collections','stats','settings','add'];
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
