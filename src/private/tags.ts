import type {PersonalRecord} from './records';
export const tagKey=(label:string)=>label.normalize('NFKC').replace(/\s+/g,' ').trim().toLowerCase();
export function validLabel(label:unknown,max=45):label is string{return typeof label==='string'&&label===label.trim()&&!!tagKey(label)&&label.length<=max&&tagKey(label).length<=max&&!/[\u0000-\u001f\u007f/\\]/.test(label.normalize('NFKC'))&&tagKey(label)!=='.'&&tagKey(label)!=='..';}
export function mergeLabels(values:readonly string[]){const labels=new Map<string,string>();for(const label of values)if(!labels.has(tagKey(label)))labels.set(tagKey(label),label);return [...labels.values()].sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:'base',numeric:true}));}
export function personalLabel(raw:string,known:readonly string[]){const label=raw.normalize('NFKC').replace(/\s+/g,' ').trim();if(!validLabel(label))throw new Error('Use 1–45 characters without slashes or control characters');return known.find(x=>tagKey(x)===tagKey(label))??label.toLowerCase().replace(/(^|[\s-])(\p{L})/gu,(_,space:string,letter:string)=>space+letter.toUpperCase());}
export const recordTags=(r:PersonalRecord)=>mergeLabels([...(r.annotations.personalTags??[]),...r.entry.genres.filter(g=>validLabel(g))]);
export const libraryTags=(records:readonly PersonalRecord[])=>mergeLabels(records.flatMap(recordTags));
export function suggestions(query:string,known:readonly string[]){const q=tagKey(query);return q?known.filter(x=>tagKey(x).includes(q)).sort((a,b)=>Number(!tagKey(a).startsWith(q))-Number(!tagKey(b).startsWith(q))).slice(0,6):[];}
