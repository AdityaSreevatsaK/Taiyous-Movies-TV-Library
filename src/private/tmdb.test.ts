import {describe,it,expect,vi} from 'vitest';
import {searchMetadata,candidateEntry} from './tmdb';
describe('metadata search',()=>{
 it('normalises bounded results and keeps provider ID separate from local ID',async()=>{
   const request=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({results:[{id:42,title:'Synthetic',release_date:'2020-01-01',overview:'Example',poster_path:'/synthetic.jpg',original_language:'ko',original_title:'Synthetic original',adult:false},{id:43,title:'Excluded',adult:true}]})));
   const [result]=await searchMetadata('movie','Synthetic','fake-token',request);
   expect(result).toEqual({kind:'movie',id:'42',title:'Synthetic',year:2020,synopsis:'Example',poster:'/synthetic.jpg',originalLanguage:'ko',originalTitle:'Synthetic original'});
   expect(candidateEntry(result!,'opaque-1','My own label',2021)).toEqual({id:'opaque-1',kind:'movie',title:'My own label',aliases:[],genres:[],releaseYear:2021,sourceIds:[{provider:'tmdb',id:'42'}]});
   expect(String(request.mock.calls[0]?.[0])).toContain('https://api.themoviedb.org/3/search/movie?');
 });
});


describe('TMDB upstream failures',()=>{
  it.each([[401,'TMDB_AUTH_FAILED'],[403,'TMDB_AUTH_FAILED'],[429,'TMDB_RATE_LIMITED'],[503,'TMDB_UNAVAILABLE']])('maps HTTP %i to a safe error code',async(status,code)=>{
    const request=vi.fn<typeof fetch>().mockResolvedValue(new Response('Do not return provider payload',{status:Number(status)}));
    await expect(searchMetadata('movie','Synthetic','fake-token',request)).rejects.toMatchObject({code});
  });
});
