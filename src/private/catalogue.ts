import {watchTime} from './watch-time';
import {mediaCategory,recordLanguage,summaryFor} from './series-category';
import type {CatalogueSummary} from './catalogue-metadata';
import {liveTagsFor,tagKey} from './tags';
import type {PersonalRecord} from './records';
export type SortOrder='title'|'rating'|'year'|'recent';
type Filters={query:string;kind:string;category?:string;language?:string;releaseYear?:number;summaries?:ReadonlyMap<string,CatalogueSummary>;status:string;collection:string;genre:string;rating:string;favourites:boolean;rewatchOnly?:boolean;watchedEpisodes?:boolean;tag?:string;liveGenres?:ReadonlyMap<string,readonly string[]>;sort:SortOrder};
const normal=(s:string)=>s.normalize('NFKC').toLowerCase().trim();
const names=(values:string[])=>Array.from(new Map(values.map(v=>[normal(v),v])).values()).sort((a,b)=>a.localeCompare(b));
export const collectionNames=(records:PersonalRecord[])=>names(records.flatMap(r=>r.annotations.collections??[]));
export const genreNames=(records:PersonalRecord[])=>names(records.flatMap(r=>r.entry.genres));
const latest=(r:PersonalRecord)=>r.history.reduce((max,h)=>h.date&&h.date>max?h.date:max,'');
export function selectRecords(records:PersonalRecord[],f:Filters){
  const q=normal(f.query);
  const result=records.filter(r=>(f.kind==='all'||r.entry.kind===f.kind)&&(!f.category||f.category==='all'||mediaCategory(r,summaryFor(r,f.summaries)?.originalLanguage)===f.category)&&(!f.language||f.language==='all'||(recordLanguage(r,summaryFor(r,f.summaries)?.originalLanguage)||'unknown')===f.language)&&(!f.releaseYear||(r.entry.releaseYear??summaryFor(r,f.summaries)?.year)===f.releaseYear)&&(f.status==='all'||r.progress.status===f.status)
    &&(f.collection==='all'||(r.annotations.collections??[]).some(v=>tagKey(v)===tagKey(f.collection.slice(5))))
    &&(f.genre==='all'||r.entry.genres.some(v=>normal(v)===normal(f.genre.slice(5))))
    &&(!f.tag||liveTagsFor(r,f.liveGenres).some(t=>tagKey(t)===tagKey(f.tag!)))
    &&(!f.favourites||r.annotations.favourite)&&(!f.rewatchOnly||r.annotations.rewatch===true)
    &&(!f.watchedEpisodes||(r.entry.kind==='tv'&&r.progress.kind==='tv'&&r.entry.seasons.some(s=>s.episodes.some(e=>r.progress.kind==='tv'&&r.progress.watchedEpisodeIds.includes(e.id)))))
    &&(f.rating==='all'||(f.rating==='unrated'?r.annotations.rating===null:f.rating==='rated'?r.annotations.rating!==null:r.annotations.rating!==null&&r.annotations.rating>=Number(f.rating)))
    &&[r.entry.title,...r.entry.aliases,...r.entry.genres,...(r.annotations.personalTags??[]),...(r.annotations.collections??[])].some(v=>normal(v).includes(q)));
  const recentDates=f.sort==='recent'?new Map(result.map(r=>[r,latest(r)])):null;
  return result.sort((a,b)=>{
    const order=f.sort==='rating'?(b.annotations.rating??0)-(a.annotations.rating??0):f.sort==='year'?(b.entry.releaseYear??0)-(a.entry.releaseYear??0):recentDates?(recentDates.get(b)??'').localeCompare(recentDates.get(a)??''):0;
    return order||a.entry.title.localeCompare(b.entry.title)||a.entry.id.localeCompare(b.entry.id);
  });
}
export function catalogueStats(records:PersonalRecord[],summaries?:ReadonlyMap<string,CatalogueSummary>){
  let moviesCompleted=0,seriesCompleted=0,dramasCompleted=0,tvCompleted=0,episodesWatched=0,knownMinutes=0,planned=0,favourites=0,loggedViews=0,unknownDates=0,ratingTotal=0,rated=0;
  const recent:{key:string;title:string;date:string;episode?:string}[]=[];
  for(const r of records){
    if(r.progress.status==='planned')planned++;
    if(r.annotations.favourite)favourites++;
    if(r.annotations.rating!==null){rated++;ratingTotal+=r.annotations.rating;}
    const episodes=r.entry.kind==='tv'?r.entry.seasons.flatMap(s=>s.episodes):[];
    if(r.entry.kind==='movie'&&r.progress.kind==='movie'&&r.progress.watched){moviesCompleted++;knownMinutes+=r.entry.runtimeMinutes??0;}
    if(r.progress.kind==='tv'){
      if(r.progress.status==='completed'){seriesCompleted++;if(mediaCategory(r,summaryFor(r,summaries)?.originalLanguage)==='drama')dramasCompleted++;else tvCompleted++;}
      const watched=new Set(r.progress.watchedEpisodeIds);
      for(const ep of episodes)if(watched.has(ep.id)){episodesWatched++;knownMinutes+=ep.runtimeMinutes??0;}
    }
    for(const h of r.history){loggedViews++;if(!h.date){unknownDates++;continue;}recent.push({key:r.entry.kind+':'+r.entry.id+':'+h.id,title:r.entry.title,date:h.date,...(h.episodeId?{episode:episodes.find(e=>e.id===h.episodeId)?.title??'Unknown episode'}:{})});}
  }
  recent.sort((a,b)=>b.date.localeCompare(a.date)||a.key.localeCompare(b.key));
  return {watchTime:watchTime(records,summaries),moviesCompleted,seriesCompleted,dramasCompleted,tvCompleted,episodesWatched,knownMinutes,planned,favourites,loggedViews,unknownDates,averageRating:rated?ratingTotal/rated:null,recent:recent.slice(0,10)};
}
