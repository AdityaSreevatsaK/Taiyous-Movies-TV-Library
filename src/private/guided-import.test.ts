import {describe,it,expect} from 'vitest';
import {extractLegacy,buildImported,suggestedMatch} from './guided-import';
describe('legacy movie and drama import',()=>{
 it('extracts banner headers, all worksheets, movie rows and notes without inventing ratings',()=>{
  const rows=extractLegacy([{name:'Confirmed',date1904:false,rows:[['Drama'],['Sl No','Name','Year','No. Of Episodes','Language','Status','Personal Opinion','IMDb'],['1','Fictional film','2020','Movie','Korean','Completed','Nice','8.5'],['2','Fictional series','2021','12','Japanese','On Hold','Keep'],['3','Uncertain','','','Thai','','']]},{name:'IDK',date1904:false,rows:[['Name'],['Another (2022)']]}],'Drama.xlsx');
  expect(rows).toHaveLength(4);expect(rows.map(r=>[r.kind,r.status,r.year])).toEqual([['movie','completed','2020'],['tv','paused','2021'],['tv','',''],['tv','','2022']]);
  const c={kind:'movie' as const,id:'42',title:'Fictional film',year:2020,originalLanguage:'ko'};expect(suggestedMatch(rows[0]!,[c])).toEqual(c);
  expect(suggestedMatch({...rows[0]!,year:''},[c])).toEqual(c);expect(suggestedMatch(rows[0]!,[c,{...c,id:'43'}])).toBeUndefined();
  const record=buildImported(rows[0]!,c,'local-1');expect(record.entry.sourceIds).toEqual([{provider:'tmdb',id:'42'}]);expect(record.annotations.rating).toBeNull();expect(record.annotations.notes).toContain('Source IMDb score: 8.5');expect(record.history).toEqual([]);expect(()=>buildImported(rows[2]!)).toThrow();
 });
});

it('accepts a unique exact title without a source year but leaves ambiguity and conflicting facts unresolved',()=>{
 const row=extractLegacy([{name:'List',date1904:false,rows:[['Name','Status'],['Fictional title','Completed']]}],'Movies.xlsx')[0]!;
 const c={kind:'movie' as const,id:'1',title:'Fictional title',year:2020,originalLanguage:'en'};
 expect(suggestedMatch(row,[c])).toEqual(c);expect(suggestedMatch(row,[c,{...c,id:'2',year:1990}])).toBeUndefined();
 expect(suggestedMatch({...row,year:'2020'},[c,{...c,id:'2',year:1990}])).toEqual(c);expect(suggestedMatch({...row,year:'2021'},[c])).toBeUndefined();expect(suggestedMatch({...row,language:'Korean'},[c])).toBeUndefined();expect(suggestedMatch({...row,language:'English'},[c])).toEqual(c);expect(suggestedMatch({...row,language:'English'},[{...c,originalLanguage:undefined}])).toBeUndefined();expect(suggestedMatch(row,[{...c,title:'Other',originalTitle:'Fictional title'}])?.id).toBe('1');expect(suggestedMatch(row,[{...c,title:'Fictional titles'}])).toBeUndefined();
});
