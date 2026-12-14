import {describe,it,expect,vi} from 'vitest';
import {getDetails,getSeason,addSeasonDetails,validPoster} from './enrichment';
import type {VideoEntry} from '../domain/types';
const entry:VideoEntry={kind:'tv',id:'local-tv',title:'My title',aliases:[],genres:['My genre'],sourceIds:[{provider:'tmdb',id:'42'}],seasons:[]};
describe('TMDB enrichment boundary',()=>{
 it('normalises live provider metadata without mutating personal entries',async()=>{
   const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({id:42,genres:[{name:'Drama'}],poster_path:'/fiction.jpg',seasons:[{season_number:0,name:'Specials',episode_count:1}]}));
   const details=await getDetails('tv','42','fake-token',fetcher);
   expect(entry).toMatchObject({title:'My title',genres:['My genre']});
   expect(details.poster).toBe('/fiction.jpg');
   expect(entry).not.toHaveProperty('artwork');
   expect(validPoster('/../bad.jpg')).toBe(false);
   expect(validPoster('https://evil.example/a.jpg')).toBe(false);

 });
 it('imports specials idempotently without changing stable episode identities or manual overrides',async()=>{
   const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({season_number:0,name:'Specials',episodes:[{id:11,season_number:0,episode_number:1,name:'Special',runtime:20}]}));
   const data=await getSeason('42',0,'fake-token',fetcher);
   const first=await addSeasonDetails(entry,'42',data);
   if(first.kind!=='tv')throw Error('Expected TV');
   const season=first.seasons[0]!,episode=season.episodes[0]!;
   const edited={...first,seasons:[{...season,episodes:[{...episode,title:'My episode'}]}]};
   expect(await addSeasonDetails(edited,'42',data)).toEqual(edited);
   expect(season.isSpecial).toBe(true);
   expect(episode.title).toBe('Episode 1');
   expect(episode).not.toHaveProperty('runtimeMinutes');
   expect(episode.id).not.toBe('11');
   await expect(addSeasonDetails({...entry,seasons:[{id:'manual-season',title:'Specials',episodes:[]}]},'42',data)).rejects.toThrow();
 });
});

it('normalises transient TV counts, runtime and backdrop without persisting them',async()=>{
 const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({id:42,name:'Fictional series',episode_run_time:[22],number_of_seasons:12,number_of_episodes:279,backdrop_path:'/fiction.jpg',overview:'Story',seasons:[{season_number:1,name:'Season 1',episode_count:17}]}));
 expect(await getDetails('tv','42','fake-token',fetcher)).toMatchObject({runtime:22,seasonCount:12,episodeCount:279,backdrop:'/fiction.jpg',synopsis:'Story'});
});

it('requests bounded cast credits only for a detail page and sanitises profiles',async()=>{
 const body={id:42,genres:[],credits:{cast:[{id:1,name:'Fictional actor',character:'A role',profile_path:'/actor.jpg'},{id:1,name:'Duplicate'},{id:2,name:'Another actor',profile_path:'https://unsafe.example/a.jpg'},{id:'bad',name:'Invalid'}]}};
 const fetcher=vi.fn<typeof fetch>().mockImplementation(async()=>Response.json(body));
 const basic=await getDetails('movie','42','fake-token',fetcher);expect(basic.cast).toBeUndefined();expect(String(fetcher.mock.calls[0]![0])).not.toContain('append_to_response');
 const full=await getDetails('movie','42','fake-token',fetcher,true);expect(String(fetcher.mock.calls[1]![0])).toContain('append_to_response=credits');expect(full.cast).toEqual([{id:'1',name:'Fictional actor',character:'A role',profile:'/actor.jpg'},{id:'2',name:'Another actor'}]);
});

it('preserves multiple distinct provider genres for film and TV',async()=>{
 for(const kind of ['movie','tv'] as const){const fetcher=vi.fn<typeof fetch>().mockImplementation(async()=>Response.json({id:42,genres:[{name:'Comedy'},{name:'Drama'},{name:'Family'},{name:'Comedy'}]}));expect((await getDetails(kind,'42','fake-token',fetcher)).genres).toEqual(['Comedy','Drama','Family']);}
});

it('passes original language through transient details and summary parsing',async()=>{const {parseDetails}=await import('./enrichment');const {parseSummaries,createSummaryIndex}=await import('./catalogue-metadata');const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({id:42,original_language:'ko',genres:[]}));const d=await getDetails('tv','42','fake-token',fetcher);expect(d.originalLanguage).toBe('ko');expect(parseDetails({...d,originalLanguage:'invalid-language'}).originalLanguage).toBeUndefined();const load=vi.fn(async()=>d),read=createSummaryIndex();const result=await read(['tv:42'],load);expect(parseSummaries(result,['tv:42'])[0]?.originalLanguage).toBe('ko');await read(['tv:42'],load);expect(load).toHaveBeenCalledTimes(1);});
