// Provider responses are untrusted, even from an allowlisted host.
export async function readBoundedJson(response:Response,limit:number):Promise<unknown>{
 const declared=response.headers.get('Content-Length');
 if(declared!==null&&Number(declared)>limit){await response.body?.cancel().catch(()=>{});throw new Error('Provider response too large');}
 const reader=response.body?.getReader();
 if(!reader)throw new Error('Provider response missing');
 const decoder=new TextDecoder('utf-8',{fatal:true});let size=0;let result='';
 try{
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit)throw new Error('Provider response too large');result+=decoder.decode(value,{stream:true});}
  return JSON.parse(result+decoder.decode());
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
