import {describe,it,expect,vi} from 'vitest';
import {readBoundedJson} from './bounded-json';
describe('bounded provider response parsing',()=>{
 it('decodes UTF-8 across chunk boundaries',async()=>{
  const bytes=new TextEncoder().encode('{"title":"映画"}');
  const stream=new ReadableStream<Uint8Array>({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b));c.close();}});
  expect(await readBoundedJson(new Response(stream),100)).toEqual({title:'映画'});
 });
 it('cancels an oversized response even without a content length',async()=>{
  const cancel=vi.fn();const response=new Response(new ReadableStream<Uint8Array>({start(c){c.enqueue(new Uint8Array(20));},cancel}));
  await expect(readBoundedJson(response,10)).rejects.toThrow('Provider response too large');expect(cancel).toHaveBeenCalledOnce();
 });
 it('rejects declared oversize and malformed JSON',async()=>{
  await expect(readBoundedJson(new Response('{}',{headers:{'Content-Length':'100'}}),10)).rejects.toThrow('Provider response too large');
  await expect(readBoundedJson(new Response('not json'),100)).rejects.toThrow();
 });
});
