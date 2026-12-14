import {sourceSeriesCategory,type SeriesCategory} from './series-category';
import {normaliseImportYear,validImportYear} from './import-year';
import {newPersonalRecord,parsePersonalRecord,type PersonalRecord} from './records';
import type {WorkbookSheet} from './xlsx';
import type {MetadataCandidate} from './tmdb';
import type {WatchStatus,VideoEntry} from '../domain/types';

export type ExtractedRow={id:string;sheet:string;title:string;kind:'movie'|'tv';year:string;rawStatus:string;status:WatchStatus|'';notes:string;language:string;episodes:string;seriesCategory?:SeriesCategory};
export const normalTitle=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const headerKey=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
export function extractLegacy(sheets:WorkbookSheet[],fileName:string):ExtractedRow[]{
 const rows:ExtractedRow[]=[];
 for(const [si,sheet] of sheets.entries()){
  const index=sheet.rows.slice(0,10).findIndex(row=>row.some(c=>['name','title','movie name','series name'].includes(headerKey(c))));
  if(index<0)continue;
  const headers=sheet.rows[index]!.map(headerKey),col=(...names:string[])=>headers.findIndex(x=>names.includes(x));
  const titleCol=col('name','title','movie name','series name'),episodesCol=headers.findIndex(x=>x.includes('episodes'));
  const defaultKind=episodesCol>=0||/drama|series|television|tv/i.test(fileName)?'tv':'movie';
  for(const [ri,cells] of sheet.rows.slice(index+1).entries()){
   const get=(i:number)=>i<0?'':(cells[i]??'').trim();
   let title=get(titleCol);if(!title)continue;
   const episodes=get(episodesCol),rawKind=get(col('kind','type')).toLowerCase();
   const kind=rawKind==='movie'||/^movie$/i.test(episodes)?'movie':rawKind==='tv'||rawKind==='series'?'tv':defaultKind;
   const rawStatus=get(col('status','watch status','viewing status')),s=headerKey(rawStatus);
   const status:WatchStatus|''=!s?'planned':s==='completed'||s==='complete'||s==='finished'?'completed':s==='dropped'?'dropped':s==='next'||s==='planned'||s==='plan to watch'||s==='watch next'?'planned':s==='watching'||s==='currently watching'?kind==='tv'?'watching':'':s==='on hold'||s==='paused'?kind==='tv'?'paused':'':'';
   let year=normaliseImportYear(get(col('year','release year')));const suffix=/\s*\((\d{4})\)$/.exec(title);if(!year&&suffix){year=suffix[1]!;title=title.slice(0,suffix.index).trim();}
   const opinion=get(col('personal opinion','opinion','notes')),language=get(col('language')),imdb=get(col('imdb')),rt=get(col('rotten tomatoes'));
   const notes=[opinion,language?'Source language: '+language:'',episodes?'Source episode count/type: '+episodes:'',imdb?'Source IMDb score: '+imdb:'',rt?'Source Rotten Tomatoes value: '+rt:''].filter(Boolean).join('\n');
   const seriesCategory=kind==='tv'?(sourceSeriesCategory(language)??(/drama/i.test(fileName)?'drama':undefined)):undefined;
   rows.push({id:si+':'+ri,sheet:sheet.name,title,kind,year,rawStatus,status,notes,language,episodes,...(seriesCategory?{seriesCategory}:{})});
  }
 }
 if(!rows.length)throw Error('No recognisable title rows found');
 if(rows.length>1000)throw Error('Import at most 1,000 titles per file');
 return rows;
}
const languageAliases:Record<string,string>={mandarin:'zh',cantonese:'cn',chinese:'zh',korean:'ko',japanese:'ja',english:'en',hindi:'hi',telugu:'te',tamil:'ta',malayalam:'ml',kannada:'kn',thai:'th',spanish:'es',french:'fr',filipino:'tl',tagalog:'tl',indonesian:'id',turkish:'tr',russian:'ru',german:'de',bengali:'bn',marathi:'mr'};
export function languageName(code?:string):string{
 if(!code)return 'Language unknown';
 try{return new Intl.DisplayNames(['en'],{type:'language'}).of(code)??code;}catch{return code;}
}
function languageMatches(source:string,code?:string):boolean{
 const label=normalTitle(source);
 if(!label||['unknown','n a','na','not specified'].includes(label))return true;
 if(!code)return false;
 const mapped=Object.hasOwn(languageAliases,label)?languageAliases[label]:undefined;
 return (mapped===code)||(label==='chinese'&&['zh','cn','yue'].includes(code))||(label==='cantonese'&&['cn','yue'].includes(code))||label===code||label===normalTitle(languageName(code));
}
export function assessMatch(row:ExtractedRow,candidates:MetadataCandidate[]):{candidate?:MetadataCandidate;reason:string}{
 const title=normalTitle(row.title),year=normaliseImportYear(row.year);
 if(!title)return {reason:'Title is missing or invalid'};
 if(!validImportYear(year))return {reason:'Invalid release year: '+row.year};
 if(!candidates.length)return {reason:'No TMDB matches found'};
 const exact=candidates.filter(c=>c.kind===row.kind&&(normalTitle(c.title)===title||!!c.originalTitle&&normalTitle(c.originalTitle)===title));
 if(!exact.length)return {reason:'No exact title and media type match'};
 const yearMatches=exact.filter(c=>!!c.year&&(!year||String(c.year)===year));
 if(!yearMatches.length)return {reason:year?'Release year differs or is missing on TMDB':'TMDB release year is missing'};
 const eligible=yearMatches.filter(c=>languageMatches(row.language,c.originalLanguage));
 if(!eligible.length)return {reason:'Language differs or is missing on TMDB'};
 const distinct=new Map(eligible.map(c=>[c.id,c]));
 if(distinct.size!==1)return {reason:'Multiple exact matches'};
 const candidate=[...distinct.values()][0]!;
 if(exact.some(c=>c.id!==candidate.id&&(!year||!c.year||String(c.year)===year)&&(!row.language||!c.originalLanguage||languageMatches(row.language,c.originalLanguage))))return {reason:'Multiple possible exact matches'};
 return {candidate,reason:''};
}
export function suggestedMatch(row:ExtractedRow,candidates:MetadataCandidate[]){return assessMatch(row,candidates).candidate;}
export function buildImported(row:ExtractedRow,candidate?:MetadataCandidate,id:string=crypto.randomUUID()):PersonalRecord{
 const yearText=normaliseImportYear(row.year),year=yearText?Number(yearText):undefined;
 if(!row.title.trim()||row.title.length>200)throw Error('Title is missing or too long');
 if(!row.status)throw Error('Viewing status needs review');
 if(!validImportYear(yearText))throw Error('Invalid release year: '+row.year);
 if(row.kind==='movie'&&!['completed','planned','dropped'].includes(row.status))throw Error('Review movie status');
 if(candidate&&candidate.kind!==row.kind)throw Error('Media type mismatch');
 const base={id,title:row.title.trim(),aliases:[],genres:[],...(year?{releaseYear:year}:{}),...(candidate?{sourceIds:[{provider:'tmdb',id:candidate.id}]}:{})};
 const entry:VideoEntry=row.kind==='movie'?{...base,kind:'movie'}:{...base,kind:'tv',seasons:[]};
 const record=newPersonalRecord(entry);
 return parsePersonalRecord({...record,progress:{...record.progress,status:row.status,...(row.kind==='movie'?{watched:row.status==='completed'}:{})},annotations:{...record.annotations,notes:row.notes,...(row.kind==='tv'&&row.seriesCategory?{seriesCategory:row.seriesCategory}:{})}});
}
