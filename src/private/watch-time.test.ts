import {describe,it,expect} from 'vitest';
import {newPersonalRecord,recordViewing} from './records';
import type {PersonalRecord} from './records';
import type {CatalogueSummary} from './catalogue-metadata';
import type {MovieEntry,TelevisionEntry,MovieProgress,TelevisionProgress} from '../domain/types';
import {watchTime,durationLabel,dayDurationLabel} from './watch-time';

const base={title:'Synthetic title',aliases:[],genres:[]};
const movie=(id:string,runtimeMinutes?:number,status:MovieProgress['status']='completed'):PersonalRecord=>{
 const entry:MovieEntry={...base,kind:'movie',id,runtimeMinutes,sourceIds:[{provider:'tmdb',id}]};
 const r=newPersonalRecord(entry);
 return {...r,progress:{kind:'movie',mediaId:id,watched:status==='completed',status,updatedAt:r.progress.updatedAt}};
};
const series=(id:string,status:TelevisionProgress['status'],seasons:TelevisionEntry['seasons']=[],watchedEpisodeIds:string[]=[]):PersonalRecord=>{
 const r=newPersonalRecord({...base,kind:'tv',id,seasons,sourceIds:[{provider:'tmdb',id}]});
 return {...r,progress:{kind:'tv',mediaId:id,status,watchedEpisodeIds,updatedAt:r.progress.updatedAt}};
};
const summary=(kind:'movie'|'tv',id:string,extra:Partial<CatalogueSummary>):CatalogueSummary=>({kind,id,genres:[],...extra});
const ep=(id:string,runtimeMinutes?:number)=>({id,title:id,sequence:1,runtimeMinutes});
describe('watch time',()=>{
 it('uses local movie runtime first, ignores planned titles and does not double count viewing events',()=>{
  const film=recordViewing(recordViewing(movie('101',120),{id:'event-01',date:null}),{id:'event-02',date:null});
  const index=new Map([['movie:101',summary('movie','101',{runtime:90})],['movie:102',summary('movie','102',{runtime:100})]]);
  const result=watchTime([film,movie('102'),movie('103',90,'planned'),movie('104')],index);
  expect(result.movie).toEqual({minutes:220,estimatedMinutes:0,included:2,incomplete:1});
  expect(result.all).toEqual(result.movie);
 });
 it('combines drama estimates and explicit TV episode runtimes without counting unwatched specials',()=>{
  const drama=series('201','completed',[{id:'specials',title:'Specials',isSpecial:true,episodes:[ep('special-1',15),ep('special-2',25)]}],['special-1']);
  const tv=series('202','watching',[{id:'regular',title:'Season 1',episodes:[ep('episode-1',45),ep('episode-2'),ep('episode-3',60)]}],['episode-1','episode-2','unknown']);
  const index=new Map([['tv:201',summary('tv','201',{runtime:66,episodeCount:20,originalLanguage:'ko'})],['tv:202',summary('tv','202',{runtime:40,episodeCount:10,originalLanguage:'en'})]]);
  const result=watchTime([drama,tv,movie('105',100)],index);
  expect(result.drama).toEqual({minutes:1335,estimatedMinutes:1320,included:1,incomplete:0});
  expect(result.tv).toEqual({minutes:85,estimatedMinutes:40,included:1,incomplete:1});
  expect(result.all).toEqual({minutes:1520,estimatedMinutes:1360,included:3,incomplete:1});
  expect(durationLabel(1320)).toBe('22h 0m');
 });
 it('does not infer time for partial series without episode records or completed series without metadata',()=>{
  const index=new Map([['tv:301',summary('tv','301',{runtime:50,episodeCount:12})]]);
  const result=watchTime([series('301','watching'),series('302','completed')],index);
  expect(result.all).toEqual({minutes:0,estimatedMinutes:0,included:0,incomplete:1});
 });
});

it('formats watch time in 24-hour days while preserving exact hours and minutes',()=>{
 expect(dayDurationLabel(67675)).toBe('47 days');expect(durationLabel(67675)).toBe('1,127h 55m');expect(dayDurationLabel(9659)).toBe('6.71 days');expect(dayDurationLabel(45578)).toBe('31.65 days');expect(dayDurationLabel(12438)).toBe('8.64 days');expect(dayDurationLabel(1440)).toBe('1 day');expect(dayDurationLabel(0)).toBe('0 days');expect(dayDurationLabel(1)).toBe('<0.01 days');
});
