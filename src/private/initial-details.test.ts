import {describe,it,expect} from 'vitest';
import {initialRecord,defaultInitialDetails} from './initial-details';
import type {VideoEntry} from '../domain/types';
const movie:VideoEntry={id:'movie-1',kind:'movie',title:'Fictional film',aliases:[],genres:[]};
const tv:VideoEntry={id:'tv-1',kind:'tv',title:'Fictional series',aliases:[],genres:[],seasons:[]};
const now='2026-12-05T00:00:00.000Z';
describe('initial personal details',()=>{
 it('skips to planned and unrated without a viewing event',()=>{for(const entry of [movie,tv]){const r=initialRecord(entry,defaultInitialDetails,now);expect(r.progress.status).toBe('planned');expect(r.annotations).toEqual({rating:null,notes:'',favourite:false,seasonRatings:[]});expect(r.history).toEqual([]);}});
 it('sets completed film with a rating and no fabricated date',()=>{const r=initialRecord(movie,{status:'completed',rating:8,notes:'Great film',favourite:true},now);expect(r.progress).toEqual({kind:'movie',mediaId:movie.id,status:'completed',watched:true,updatedAt:now});expect(r.annotations).toMatchObject({rating:8,notes:'Great film',favourite:true});expect(r.history).toEqual([]);});
 it('sets series status without inventing episode progress',()=>{expect(initialRecord(tv,{...defaultInitialDetails,status:'completed'},now).progress).toEqual({kind:'tv',mediaId:tv.id,status:'completed',watchedEpisodeIds:[],updatedAt:now});expect(initialRecord(tv,{...defaultInitialDetails,status:'watching'},now).progress.status).toBe('watching');});
 it('rejects invalid status or rating',()=>{expect(()=>initialRecord(movie,{...defaultInitialDetails,status:'watching'},now)).toThrow();expect(()=>initialRecord(tv,{...defaultInitialDetails,rating:11},now)).toThrow();});
});

it('sets an independent rewatch flag for both kinds',()=>{for(const entry of [movie,tv])expect(initialRecord(entry,{...defaultInitialDetails,rewatch:true},now).annotations).toMatchObject({rewatch:true,favourite:false,rating:null});});
