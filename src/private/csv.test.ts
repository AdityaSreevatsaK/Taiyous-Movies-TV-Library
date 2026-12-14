import {describe,it,expect} from 'vitest';
import {importCsv,parseCsv} from './csv';
describe('CSV import preview',()=>{
 it('parses quoted commas, escaped quotes and embedded newlines',()=>{
   expect(parseCsv('title,kind\r\n"A, ""B""\nC",movie')).toEqual([['title','kind'],['A, "B"\nC','movie']]);
 });
 it('preserves film/TV identity and skips exact title/year/kind duplicates',()=>{
   let n=0;const id=()=> 'id-'+(++n);
   const result=importCsv('title,kind,year,rating,status,watch_date\nFilm,movie,2020,9,completed,2026-11-29\nFilm,tv,2020,8,planned,\nFilm,movie,2020,9,completed,',[],id);
   expect(result.records).toHaveLength(2);
   expect(result.records[0]?.history[0]?.date).toBe('2026-11-29');
   expect(result.skipped).toEqual(['Film']);
 });
 it('rejects invalid ratings, statuses and malformed rows',()=>{
   expect(()=>importCsv('title,kind,rating\nFilm,movie,0',[],()=> 'id-1')).toThrow();
   expect(()=>importCsv('title,kind,status\nFilm,movie,watching',[],()=> 'id-1')).toThrow();
   expect(()=>parseCsv('title,kind\n"unclosed,movie')).toThrow();
 });
});

it('accepts missing year placeholders without fabricating release years and rejects genuine invalid years',()=>{const result=importCsv('title,kind,year\nFictional One,movie,-\nFictional Two,tv,N/A\nFictional Three,movie,Unknown\nFictional Four,tv,2020',[]);expect(result.records.map(r=>r.entry.releaseYear)).toEqual([undefined,undefined,undefined,2020]);expect(()=>importCsv('title,kind,year\nFictional,movie,201x',[])).toThrow('invalid release year');});
