import {describe,it,expect} from 'vitest';
import {newPersonalRecord,parsePersonalRecord,recordViewing,exportLibrary,importLibrary} from './records';
import {catalogueStats,selectRecords} from './catalogue';
const film=newPersonalRecord({kind:'movie',id:'film-01',title:'Fiction',genres:['Drama'],aliases:['Alias'],runtimeMinutes:100});
const tagged=parsePersonalRecord({...film,annotations:{...film.annotations,collections:['Weekend'],rating:9,favourite:true}});
const tv=newPersonalRecord({kind:'tv',id:'tv-01',title:'Fiction',aliases:[],genres:[],seasons:[{id:'season-01',title:'One',episodes:[{id:'episode-01',title:'Start',sequence:1,runtimeMinutes:20}]}]});
describe('catalogue experience',()=>{
 it('preserves old records and validates collections and backup round trips',()=>{
  expect(parsePersonalRecord(film)).toEqual(film);
  expect(importLibrary(exportLibrary([tagged]))).toEqual([tagged]);
  expect(()=>parsePersonalRecord({...tagged,annotations:{...tagged.annotations,collections:['Weekend','weekend']}})).toThrow();
 });
 it('combines filters and sorts without mutating input',()=>{
  expect(selectRecords([tv,tagged],{query:'alias',kind:'all',status:'planned',collection:'name:weekend',genre:'name:Drama',rating:'8',favourites:true,sort:'rating'})).toEqual([tagged]);
 });
 it('counts known runtime and explicit dated events without inventing TV completion',()=>{
  const watched=parsePersonalRecord({...tv,progress:{...tv.progress,watchedEpisodeIds:['episode-01','missing-episode'],status:'watching'}});
  const logged=recordViewing(watched,{id:'event-01',episodeId:'episode-01',date:'2026-11-29'});
  const stats=catalogueStats([logged,tagged]);
  expect(stats).toMatchObject({moviesCompleted:0,seriesCompleted:0,episodesWatched:1,knownMinutes:20,averageRating:9,loggedViews:1,recent:[{episode:'Start',date:'2026-11-29'}]});
 });
});

it('filters rewatch independently of favourites and rating',()=>{const marked=parsePersonalRecord({...tv,annotations:{...tv.annotations,rewatch:true}});expect(selectRecords([tagged,marked],{query:'',kind:'all',status:'all',collection:'all',genre:'all',rating:'all',favourites:false,rewatchOnly:true,sort:'title'})).toEqual([marked]);});

it('separates categories and original languages without changing record identity',()=>{const drama=parsePersonalRecord({...tv,annotations:{...tv.annotations,notes:'Source language: Korean'}});const other=parsePersonalRecord({...tv,entry:{...tv.entry,id:'tv-other',sourceIds:[{provider:'tmdb',id:'42'}]},progress:{...tv.progress,mediaId:'tv-other'},annotations:{...tv.annotations,notes:'Source language: Japanese',seriesCategory:'tv'}});const summaries=new Map([['tv:42',{kind:'tv' as const,id:'42',genres:[],originalLanguage:'ja'}]]);const options={query:'',kind:'all',status:'all',collection:'all',genre:'all',rating:'all',favourites:false,sort:'title' as const,summaries};expect(selectRecords([film,drama,other],{...options,category:'drama'})).toEqual([drama]);expect(selectRecords([film,drama,other],{...options,category:'tv'})).toEqual([other]);expect(selectRecords([film,drama,other],{...options,category:'movie'})).toEqual([film]);expect(selectRecords([film,drama,other],{...options,language:'ko'})).toEqual([drama]);expect(selectRecords([film,drama,other],{...options,language:'ja'})).toEqual([other]);expect(selectRecords([film,drama,other],{...options,language:'unknown'})).toEqual([film]);expect(()=>parsePersonalRecord({...film,annotations:{...film.annotations,seriesCategory:'drama'}})).toThrow();expect(importLibrary(exportLibrary([other]))).toEqual([other]);});

it('plans collection removal without deleting titles or unrelated fields',async()=>{const {planCollectionRemoval}=await import('./collection-removal');const original=parsePersonalRecord({...tagged,annotations:{...tagged.annotations,collections:['Weekend','Other']}});const plan=planCollectionRemoval([original,tv],'weekend');expect(plan).toHaveLength(1);expect(plan[0]!.after).toEqual({...original,annotations:{...original.annotations,collections:['Other']}});expect(original.annotations.collections).toEqual(['Weekend','Other']);expect(planCollectionRemoval([tv],'Weekend')).toEqual([]);});

it('counts completed dramas and other TV series separately using the catalogue classification',()=>{const drama=parsePersonalRecord({...tv,progress:{...tv.progress,status:'completed'},annotations:{...tv.annotations,seriesCategory:'drama'}});const other=parsePersonalRecord({...tv,entry:{...tv.entry,id:'tv-other'},progress:{...tv.progress,mediaId:'tv-other',status:'completed'},annotations:{...tv.annotations,seriesCategory:'tv'}});expect(catalogueStats([film,drama,other,tv])).toMatchObject({seriesCompleted:2,dramasCompleted:1,tvCompleted:1});});

it('filters release years using owner overrides then transient provider year',()=>{const linked=parsePersonalRecord({...film,entry:{...film.entry,sourceIds:[{provider:'tmdb',id:'42'}]}});const opts={query:'',kind:'all',status:'all',collection:'all',genre:'all',rating:'all',favourites:false,sort:'title' as const,releaseYear:2010,summaries:new Map([['movie:42',{kind:'movie' as const,id:'42',genres:[],year:2010}]])};expect(selectRecords([linked,tv],opts)).toEqual([linked]);expect(selectRecords([parsePersonalRecord({...linked,entry:{...linked.entry,releaseYear:2011}})],opts)).toEqual([]);});
