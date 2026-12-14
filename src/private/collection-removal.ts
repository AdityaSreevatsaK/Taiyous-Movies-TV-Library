import {parsePersonalRecord,type PersonalRecord} from './records';
import {tagKey,validLabel} from './tags';
export function planCollectionRemoval(records:readonly PersonalRecord[],name:string){
 if(!validLabel(name,80))throw new Error('Invalid collection');
 const key=tagKey(name);
 return records.flatMap(before=>{
  const memberships=before.annotations.collections??[];
  if(!memberships.some(c=>tagKey(c)===key))return [];
  const after=parsePersonalRecord({...before,annotations:{...before.annotations,collections:memberships.filter(c=>tagKey(c)!==key)}});
  return [{before,after}];
 });
}
