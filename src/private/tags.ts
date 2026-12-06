import type {PersonalRecord} from './records';
export const tagKey=(label:string)=>label.normalize('NFKC').replace(/\s+/g,' ').trim().toLowerCase();
export function validLabel(label:unknown,max=45):label is string{return typeof label==='string'&&label===label.trim()&&!!tagKey(label)&&label.length<=max&&tagKey(label).length<=max&&!/[\u0000-\u001f\u007f/\\]/.test(label.normalize('NFKC'))&&tagKey(label)!=='.'&&tagKey(label)!=='..';}
export function mergeLabels(values:readonly string[]){const labels=new Map<string,string>();for(const label of values)if(!labels.has(tagKey(label)))labels.set(tagKey(label),label);return [...labels.values()].sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:'base',numeric:true})||a.localeCompare(b));}
export function personalLabel(raw:string,known:readonly string[]){const label=raw.normalize('NFKC').replace(/\s+/g,' ').trim();if(!validLabel(label))throw new Error('Use 1–45 characters without slashes or control characters');return known.find(x=>tagKey(x)===tagKey(label))??label.toLowerCase().replace(/(^|[\s-])(\p{L})/gu,(_,space:string,letter:string)=>space+letter.toUpperCase());}
export const genreIdentity=(r:PersonalRecord)=>{const id=r.entry.sourceIds?.find(x=>x.provider==='tmdb')?.id;return id?r.entry.kind+':'+id:undefined;};
export const recordTags=(r:PersonalRecord,live:readonly string[]=[])=>mergeLabels([...r.entry.genres,...live,...(r.annotations.personalTags??[])].filter(g=>validLabel(g)));
export const liveTagsFor=(r:PersonalRecord,index?:ReadonlyMap<string,readonly string[]>)=>recordTags(r,index?.get(genreIdentity(r)??'')??[]);
export const libraryTags=(records:readonly PersonalRecord[])=>mergeLabels(records.flatMap(r=>recordTags(r)));
export function suggestions(query:string,known:readonly string[]){const q=tagKey(query);return q?known.filter(x=>tagKey(x).includes(q)).sort((a,b)=>Number(!tagKey(a).startsWith(q))-Number(!tagKey(b).startsWith(q))).slice(0,6):[];}
