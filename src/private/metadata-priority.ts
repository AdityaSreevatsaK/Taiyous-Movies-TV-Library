/** Select the next bounded batch, using current UI order only for pending keys. */
export function priorityBatch(pending:ReadonlySet<string>,priority:readonly string[],limit:number):string[]{
 const batch=new Set<string>();
 for(const key of priority){if(pending.has(key))batch.add(key);if(batch.size>=limit)return [...batch];}
 for(const key of pending){batch.add(key);if(batch.size>=limit)break;}
 return [...batch];
}
