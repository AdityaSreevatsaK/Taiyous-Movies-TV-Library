import {describe,it,expect} from 'vitest';
import {planImport} from './import-merge';
import {newPersonalRecord,recordKey} from './records';
import {fromRemote} from './sync';
const film=(id:string,title:string,provider?:string)=>newPersonalRecord({kind:'movie',id,title,aliases:[],genres:[],...(provider?{sourceIds:[{provider:'tmdb',id:provider}]}:{})});
describe('import merge planning',()=>{
 it('does not resurrect tombstones, duplicate provider identities or normalized titles',()=>{
  const existing=film('existing','Existing title','42');
  const tombstone=fromRemote({key:'movie:deleted',revision:2,value:null});
  const fresh=film('fresh','Fresh title','43');
  const input=[film('deleted','Renamed deleted'),film('other','Existing Title'),film('alias','Different title','42'),fresh,film('duplicate','Different fresh name','43')];
  const plan=planImport(input,[fromRemote({key:recordKey(existing),revision:1,value:existing}),tombstone]);
  expect(plan.records).toEqual([fresh]);expect(plan.skipped).toHaveLength(4);
 });
});
