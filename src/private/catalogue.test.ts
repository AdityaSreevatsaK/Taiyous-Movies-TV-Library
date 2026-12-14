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
