import type {PersonalRecord} from './records';
import type {CatalogueSummary} from './catalogue-metadata';
export type SeriesCategory='drama'|'tv';
export type MediaCategory='movie'|SeriesCategory;
export const mediaCategories=[{id:'drama',label:'Drama',view:'drama'},{id:'tv',label:'TV Series',view:'tv'},{id:'movie',label:'Movies',view:'movies'}] as const;
const aliases:Record<string,string>={chinese:'zh',mandarin:'zh',cantonese:'yue',korean:'ko',japanese:'ja',thai:'th',taiwanese:'zh',english:'en',hindi:'hi',telugu:'te',tamil:'ta',malayalam:'ml',kannada:'kn',filipino:'tl',tagalog:'tl',indonesian:'id',malay:'ms',vietnamese:'vi',spanish:'es',french:'fr',german:'de',turkish:'tr',russian:'ru'};
export function languageCode(raw?:string):string{
 const key=raw?.normalize('NFKC').trim().toLowerCase()??'';
 if(!key||/^(?:[-–—]+|n\s*\/?\s*a\.?|unknown|not specified|not available)$/.test(key))return '';
 return (Object.hasOwn(aliases,key)?aliases[key]!:key==='cn'||key==='cmn'?'zh':key);
}
export function languageLabel(raw?:string):string{
 const code=languageCode(raw);if(!code)return 'Unknown';
 try{return new Intl.DisplayNames(['en'],{type:'language',fallback:'none'}).of(code)??code;}catch{return code.charAt(0).toUpperCase()+code.slice(1);}
}
export function sourceSeriesCategory(language?:string):SeriesCategory|undefined{
 const code=languageCode(language);return !code?undefined:/^(?:zh|yue|ko|ja|th|tl|id|ms|vi)$/.test(code)?'drama':'tv';
}
export function recordLanguage(record:PersonalRecord,live?:string):string{
 const source=/^Source language:[ \t]*([^\r\n]+)$/m.exec(record.annotations.notes)?.[1];
 return languageCode(live)||languageCode(source);
}
export function summaryFor(record:PersonalRecord,items?:ReadonlyMap<string,CatalogueSummary>){
 const id=record.entry.sourceIds?.find(x=>x.provider==='tmdb')?.id;return id?items?.get(record.entry.kind+':'+id):undefined;
}
export function mediaCategory(record:PersonalRecord,live?:string):MediaCategory{
 if(record.entry.kind==='movie')return 'movie';
 const source=/^Source language:[ \t]*([^\r\n]+)$/m.exec(record.annotations.notes)?.[1];
 return record.annotations.seriesCategory??sourceSeriesCategory(source)??sourceSeriesCategory(live)??'tv';
}
