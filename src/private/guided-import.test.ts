import {describe,it,expect} from 'vitest';
import {extractLegacy,buildImported,suggestedMatch,assessMatch} from './guided-import';
describe('legacy movie and drama import',()=>{
 it('extracts banner headers, all worksheets, movie rows and notes without inventing ratings',()=>{
  const rows=extractLegacy([{name:'Confirmed',date1904:false,rows:[['Drama'],['Sl No','Name','Year','No. Of Episodes','Language','Status','Personal Opinion','IMDb'],['1','Fictional film','2020','Movie','Korean','Completed','Nice','8.5'],['2','Fictional series','2021','12','Japanese','On Hold','Keep'],['3','Uncertain','','','Thai','','']]},{name:'IDK',date1904:false,rows:[['Name'],['Another (2022)']]}],'Drama.xlsx');
  expect(rows).toHaveLength(4);expect(rows.map(r=>[r.kind,r.status,r.year])).toEqual([['movie','completed','2020'],['tv','paused','2021'],['tv','planned',''],['tv','planned','2022']]);
  const c={kind:'movie' as const,id:'42',title:'Fictional film',year:2020,originalLanguage:'ko'};expect(suggestedMatch(rows[0]!,[c])).toEqual(c);
  expect(suggestedMatch({...rows[0]!,year:''},[c])).toEqual(c);expect(suggestedMatch(rows[0]!,[c,{...c,id:'43'}])).toBeUndefined();
  const record=buildImported(rows[0]!,c,'local-1');expect(record.entry.sourceIds).toEqual([{provider:'tmdb',id:'42'}]);expect(record.annotations.rating).toBeNull();expect(record.annotations.notes).toContain('Source IMDb score: 8.5');expect(record.history).toEqual([]);expect(buildImported(rows[2]!).progress.status).toBe('planned');expect(()=>buildImported({...rows[2]!,status:'',rawStatus:'Unrecognised'})).toThrow();
 });
});

it('accepts a unique exact title without a source year but leaves ambiguity and conflicting facts unresolved',()=>{
 const row=extractLegacy([{name:'List',date1904:false,rows:[['Name','Status'],['Fictional title','Completed']]}],'Movies.xlsx')[0]!;
 const c={kind:'movie' as const,id:'1',title:'Fictional title',year:2020,originalLanguage:'en'};
 expect(suggestedMatch(row,[c])).toEqual(c);expect(suggestedMatch(row,[c,{...c,id:'2',year:1990}])).toBeUndefined();
 expect(suggestedMatch({...row,year:'2020'},[c,{...c,id:'2',year:1990}])).toEqual(c);expect(suggestedMatch({...row,year:'2021'},[c])).toBeUndefined();expect(suggestedMatch({...row,language:'Korean'},[c])).toBeUndefined();expect(suggestedMatch({...row,language:'English'},[c])).toEqual(c);expect(suggestedMatch({...row,language:'English'},[{...c,originalLanguage:undefined}])).toBeUndefined();expect(suggestedMatch(row,[{...c,title:'Other',originalTitle:'Fictional title'}])?.id).toBe('1');expect(suggestedMatch(row,[{...c,title:'Fictional titles'}])).toBeUndefined();
});

it('defaults missing and whitespace-only statuses to Planned, preserving explicit and unknown statuses',()=>{const rows=extractLegacy([{name:'List',date1904:false,rows:[['Name','Status'],['One',''],['Two','  '],['Three','Completed'],['Four','Dropped'],['Five','Unrecognised']]}],'Movies.xlsx');expect(rows.map(r=>r.status)).toEqual(['planned','planned','completed','dropped','']);expect(buildImported(rows[0]!).progress).toMatchObject({status:'planned',watched:false});expect(()=>buildImported(rows[4]!)).toThrow();});

it('treats explicit missing year markers as absent throughout extraction, matching and record creation',()=>{
 const markers=['',' ','-','--','–','—','−','N/A','n / a','NA','Unknown','Not specified','Not available'];
 const candidate={kind:'tv' as const,id:'42',title:'Fictional series',year:2019,originalLanguage:'zh'};
 const rows=extractLegacy([{name:'Confirmed',date1904:false,rows:[['Name','Year','Language','Status'],...markers.map(year=>['Fictional series',year,'Chinese','Dropped'])]}],'Drama.xlsx');
 for(const [i,row] of rows.entries()){expect(row.year).toBe('');expect(suggestedMatch(row,[candidate])).toEqual(candidate);const imported=buildImported({...row,year:markers[i]!},candidate,'synthetic-id');expect(imported.entry.releaseYear).toBeUndefined();expect(imported.entry.sourceIds).toEqual([{provider:'tmdb',id:'42'}]);expect(imported.progress.status).toBe('dropped');expect(suggestedMatch({...row,year:markers[i]!},[candidate])).toEqual(candidate);}
 const row=rows[0]!;const suffix=extractLegacy([{name:'List',date1904:false,rows:[['Name','Year'],['Fictional series (2019)','-']]}],'Drama.xlsx')[0]!;expect(suffix).toMatchObject({title:'Fictional series',year:'2019'});
 for(const year of ['201x','0','9999','2020-2021']){expect(assessMatch({...row,year},[candidate]).reason).toContain('Invalid release year');expect(()=>buildImported({...row,year},candidate)).toThrow('Invalid release year');}
 expect(assessMatch({...row,year:'2020'},[candidate]).reason).toContain('Release year differs');expect(assessMatch({...row,language:'Korean'},[candidate]).reason).toContain('Language differs');expect(assessMatch(row,[candidate,{...candidate,id:'43'}]).reason).toBe('Multiple exact matches');expect(assessMatch(row,[{...candidate,title:'Different title'}]).reason).toContain('No exact title');expect(assessMatch(row,[]).reason).toBe('No TMDB matches found');
});

it('retains owner-supplied drama workbook classification without changing film kind',()=>{const rows=extractLegacy([{name:'List',date1904:false,rows:[['Name','Language','No. Of Episodes'],['Fictional Asian','Korean','12'],['Fictional English','English','12'],['Fictional unknown','','12'],['Fictional film','Chinese','Movie']]}],'Drama.xlsx');expect(rows.map(r=>r.seriesCategory)).toEqual(['drama','tv','drama',undefined]);expect(buildImported(rows[0]!).annotations.seriesCategory).toBe('drama');expect(buildImported(rows[3]!).annotations.seriesCategory).toBeUndefined();});
