/** Presentation only: keep all provider genres and supplementary owner genres.
 * Never write provider metadata into a personal record. */
export function displayGenresFor(provider:readonly string[],personal:readonly string[]):string[]{
 const seen=new Set<string>(),result:string[]=[];
 for(const label of [...provider,...personal]){
  const value=label.trim(),key=value.normalize('NFKC').toLowerCase();
  if(!key||seen.has(key))continue;
  seen.add(key);result.push(value);
 }
 return result;
}
