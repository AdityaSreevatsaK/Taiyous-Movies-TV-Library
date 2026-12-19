import {describe,it,expect} from 'vitest';
import {priorityBatch} from './metadata-priority';
describe('metadata priority',()=>{
 it('selects only pending keys, deduplicates priority and preserves bounded fallback order',()=>{
  const pending=new Set(['movie:1','movie:2','movie:3','tv:4']);
  expect(priorityBatch(pending,['tv:4','tv:4','movie:9','movie:3'],2)).toEqual(['tv:4','movie:3']);
  expect(priorityBatch(pending,['movie:3'],3)).toEqual(['movie:3','movie:1','movie:2']);
  expect(priorityBatch(pending,[],24)).toEqual([...pending]);
 });
 it('reprioritises the next batch without fetching already consumed identities again',()=>{
  const pending=new Set(['movie:1','movie:2','movie:3','tv:4']);
  for(const key of priorityBatch(pending,['movie:3'],1))pending.delete(key);
  expect(priorityBatch(pending,['tv:4','movie:3'],2)).toEqual(['tv:4','movie:1']);
 });
});
