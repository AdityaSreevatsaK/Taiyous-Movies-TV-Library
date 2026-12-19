import type {PersonalRecord} from './records';
import type {CatalogueSummary} from './catalogue-metadata';
import {mediaCategory,summaryFor} from './series-category';

type Bucket={minutes:number;estimatedMinutes:number;included:number;incomplete:number};
const bucket=():Bucket=>({minutes:0,estimatedMinutes:0,included:0,incomplete:0});
const runtime=(n:number|undefined)=>typeof n==='number'&&Number.isFinite(n)&&n>0?n:0;
/** One viewing of each completed film/series, or known tracked episodes.
 * History may duplicate completion; do not add repeat events or infer viewing dates.
 * Estimates use regular episode counts, not unrecorded Specials. */
export function watchTime(records:readonly PersonalRecord[],summaries?:ReadonlyMap<string,CatalogueSummary>){
 const all=bucket(),movie=bucket(),drama=bucket(),tv=bucket();
 for(const r of records){
  const summary=summaryFor(r,summaries),category=mediaCategory(r,summary?.originalLanguage);
  let minutes=0,estimated=0,missing=false,eligible=false;
  if(r.entry.kind==='movie'&&r.progress.kind==='movie'){
   eligible=r.progress.watched||r.progress.status==='completed';
   if(!eligible)continue;
   minutes=runtime(r.entry.runtimeMinutes)||runtime(summary?.runtime);
   missing=!minutes;
  }else if(r.entry.kind==='tv'&&r.progress.kind==='tv'){
   const watched=new Set(r.progress.watchedEpisodeIds),completed=r.progress.status==='completed';
   eligible=completed||watched.size>0;if(!eligible)continue;
   const average=runtime(summary?.runtime);
   const regular=r.entry.seasons.filter(s=>!s.isSpecial),episodes=r.entry.seasons.flatMap(s=>s.episodes);
   const knownIds=new Set(episodes.map(e=>e.id));
   const add=(ep:{runtimeMinutes?:number})=>{const own=runtime(ep.runtimeMinutes);minutes+=own||average;if(!own&&average)estimated+=average;if(!own&&!average)missing=true;};
   if(completed){
    const local=regular.flatMap(s=>s.episodes);
    const count=summary?.episodeCount;
    if(count!==undefined&&count>0&&average){
     // Provider count is the regular episode total; prefer explicit runtimes for known slots.
     const usable=local.slice(0,count);
     usable.forEach(add);
     const rest=Math.max(0,count-usable.length)*average;minutes+=rest;estimated+=rest;
     if(local.length>count)missing=true;
    }else if(local.length){
     local.forEach(add);
     if(count===undefined||count!==local.length)missing=true;
    }else missing=true;
    // Explicitly watched specials only, never assume completion includes them.
    for(const season of r.entry.seasons.filter(s=>s.isSpecial))for(const ep of season.episodes)if(watched.has(ep.id))add(ep);
    if([...watched].some(id=>!knownIds.has(id)))missing=true;
   }else{
    for(const ep of episodes)if(watched.has(ep.id))add(ep);
    // The ID represents explicit progress, but cannot be resolved to a known episode.
    if([...watched].some(id=>!knownIds.has(id)))missing=true;
   }
  }
  if(!eligible)continue;
  for(const b of [all,{movie,drama,tv}[category]]){
   b.minutes+=minutes;b.estimatedMinutes+=estimated;if(minutes>0)b.included++;if(missing)b.incomplete++;
  }
 }
 return {all,movie,drama,tv};
}
export function durationLabel(minutes:number){const rounded=Math.round(minutes);return Math.floor(rounded/60).toLocaleString('en')+'h '+rounded%60+'m';}

/** 24-hour days, rounded for display only. Exact minute totals remain unchanged. */
export function dayDurationLabel(minutes:number){const days=minutes/1440;if(days>0&&days<0.005)return '<0.01 days';const rounded=Math.round(days*100)/100;return rounded.toLocaleString('en',{maximumFractionDigits:2})+(rounded===1?' day':' days');}
