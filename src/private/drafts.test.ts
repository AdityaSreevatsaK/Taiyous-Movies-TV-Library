import {describe,it,expect} from 'vitest';
import {DraftStore} from './drafts';
const key='movie:synthetic',saved={title:'Saved title',synopsis:'Saved synopsis'};
describe('in-memory form drafts',()=>{
 it('keeps drafts separate per title, form and field',()=>{
  const drafts=new DraftStore();drafts.open('owner');
  drafts.set(key,'details','title','Typed title',saved.title);drafts.set(key,'comments','notes','Typed notes','');
  expect(drafts.view(key,'details',saved)).toEqual({values:{title:'Typed title',synopsis:'Saved synopsis'},dirty:true,stale:[]});
  expect(drafts.view('tv:synthetic','details',saved).dirty).toBe(false);
  drafts.discard(key,'comments',['notes']);
  expect(drafts.view(key,'comments',{notes:''}).values.notes).toBe('');expect(drafts.view(key,'details',saved).values.title).toBe('Typed title');
 });
 it('forgets a draft that returns to, or is saved as, the stored value',()=>{
  const drafts=new DraftStore();drafts.set(key,'details','title','Typed',saved.title);drafts.set(key,'details','title',saved.title,saved.title);expect(drafts.size).toBe(0);
  drafts.set(key,'details','title','Typed',saved.title);drafts.settle(key,'details',{...saved,title:'Typed'});expect(drafts.size).toBe(0);
 });
 it('reports a changed record as stale until the owner reviews it, without losing the text',()=>{
  const drafts=new DraftStore();drafts.set(key,'details','title','Typed',saved.title);
  const newer={title:'Newer title',synopsis:'Newer synopsis'};
  expect(drafts.view(key,'details',newer)).toEqual({values:{title:'Typed',synopsis:'Newer synopsis'},dirty:true,stale:['title']});
  drafts.set(key,'details','title','Typed more',newer.title);expect(drafts.view(key,'details',newer).stale).toEqual(['title']);
  drafts.rebase(key,'details',newer);expect(drafts.view(key,'details',newer)).toMatchObject({values:{title:'Typed more'},stale:[]});
 });
 it('restores only for the same account and clears on request',()=>{
  const drafts=new DraftStore();drafts.open('owner');drafts.set(key,'comments','notes','Typed','');
  drafts.open('owner');expect(drafts.size).toBe(1);drafts.open('another');expect(drafts.size).toBe(0);
  drafts.set(key,'comments','notes','Typed','');drafts.clear();expect(drafts.size).toBe(0);
 });
});
