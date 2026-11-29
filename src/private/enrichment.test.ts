import {describe,it,expect,vi} from 'vitest';
import {getDetails,getSeason,addDetails,addSeasonDetails,validPoster,posterPath} from './enrichment';
import type {VideoEntry} from '../domain/types';
const entry:VideoEntry={kind:'tv',id:'local-tv',title:'My title',aliases:[],genres:['My genre'],sourceIds:[{provider:'tmdb',id:'42'}],seasons:[]};
describe('TMDB enrichment boundary',()=>{
 it('normalises provider metadata and fills only missing values',async()=>{
   const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({id:42,genres:[{name:'Drama'}],poster_path:'/fiction.jpg',seasons:[{season_number:0,name:'Specials',episode_count:1}]}));
   const details=await getDetails('tv','42','fake-token',fetcher);
   const next=addDetails(entry,details);
   expect(next).toMatchObject({title:'My title',genres:['My genre']});
   expect(posterPath(next)).toBe('/fiction.jpg');
   expect(validPoster('/../bad.jpg')).toBe(false);
   expect(validPoster('https://evil.example/a.jpg')).toBe(false);
   expect(()=>addDetails(entry,{...details,id:'43'})).toThrow();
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
   expect(episode.id).not.toBe('11');
   await expect(addSeasonDetails({...entry,seasons:[{id:'manual-season',title:'Specials',episodes:[]}]},'42',data)).rejects.toThrow();
 });
});
