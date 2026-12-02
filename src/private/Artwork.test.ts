import {describe,it,expect,vi} from 'vitest';
import {scheduleArtwork} from './Artwork';
describe('transient artwork request queue',()=>{
  it('limits active tasks and cancels queued work',async()=>{
    const aborters=Array.from({length:7},()=>new AbortController());
    const finish:(()=>void)[]=[];let running=0,peak=0,started=0;
    const task=()=>new Promise<number>(resolve=>{running++;started++;peak=Math.max(peak,running);finish.push(()=>{running--;resolve(1);});});
    const requests=aborters.map(a=>scheduleArtwork(task,a.signal).catch(e=>e.name));
    await vi.waitFor(()=>expect(started).toBe(4));
    aborters[5]!.abort();expect(await requests[5]).toBe('AbortError');
    finish.splice(0).forEach(f=>f());
    await vi.waitFor(()=>expect(started).toBe(6));
    finish.splice(0).forEach(f=>f());
    await Promise.all(requests);
    expect(peak).toBe(4);expect(running).toBe(0);
  });
});
