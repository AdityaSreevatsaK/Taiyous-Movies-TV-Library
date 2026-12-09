import {createHash} from 'node:crypto';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';

const normalized=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const validId=s=>typeof s==='string'&&/^[1-9]\d{0,14}$/.test(s);
const validYear=y=>Number.isInteger(y)&&y>=1870&&y<=2200;
function sourceUrl(s){if(typeof s!=='string'||s.length>1024)throw Error('Invalid research source');const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!u.hostname.includes('.'))throw Error('Use an HTTPS source URL without credentials, queries or fragments');return u.href;}
export function parseManifest(input){
 if(!Array.isArray(input)||input.length<1||input.length>500)throw Error('Expected an array of 1–500 research entries');
 return input.map((x,i)=>{
  if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['kind','title','year','tmdbId','sourceUrl'].includes(k)))throw Error('Invalid fields in entry '+(i+1));
  if(!['movie','tv'].includes(x.kind)||typeof x.title!=='string'||!x.title.trim()||x.title.length>200||/[\u0000-\u001f\u007f]/.test(x.title)||!validYear(x.year)||x.tmdbId!==undefined&&!validId(x.tmdbId))throw Error('Invalid kind, title, year or TMDB ID in entry '+(i+1));
  return {kind:x.kind,title:x.title.trim(),year:x.year,...(x.tmdbId?{tmdbId:x.tmdbId}:{}),...(x.sourceUrl?{sourceUrl:sourceUrl(x.sourceUrl)}:{})};
 });
}
async function boundedJson(response){if(!response.ok){await response.body?.cancel();throw Error('TMDB HTTP '+response.status);}if(Number(response.headers.get('content-length'))>1_000_000){await response.body?.cancel();throw Error('Provider response too large');}const reader=response.body?.getReader();if(!reader)throw Error('Missing provider body');const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,body='';try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1_000_000)throw Error('Provider response too large');body+=decoder.decode(value,{stream:true});}return JSON.parse(body+decoder.decode());}finally{await reader.cancel().catch(()=>{});}}
async function getTmdb(path,params,token,request){
 const u=new URL('https://api.themoviedb.org/3/'+path);u.search=new URLSearchParams(params).toString();
 return boundedJson(await request(u,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)}));
}
function matches(row,x){const year=String(x[row.kind==='movie'?'release_date':'first_air_date']??'').slice(0,4);const titles=row.kind==='movie'?[x.title,x.original_title]:[x.name,x.original_name];return x.adult!==true&&String(row.year)===year&&titles.some(t=>typeof t==='string'&&normalized(t)===normalized(row.title));}
function makeRecord(row,id,now){
 const local='bulk-'+createHash('sha256').update(JSON.stringify([row.kind,id?'tmdb:'+id:normalized(row.title)+':'+row.year])).digest('hex').slice(0,32);
 const entry={kind:row.kind,id:local,title:row.title,aliases:[],genres:[],releaseYear:row.year,...(id?{sourceIds:[{provider:'tmdb',id}]}:{}),...(row.kind==='tv'?{seasons:[]}:{})};
 return {schemaVersion:2,entry,progress:{kind:row.kind,mediaId:local,status:'planned',updatedAt:now,...(row.kind==='movie'?{watched:false}:{watchedEpisodeIds:[]})},annotations:{rating:null,seasonRatings:[],notes:'',favourite:false},history:[]};
}
export async function prepareBulk(input,{token='',request=fetch,now=new Date().toISOString()}={}){
 const rows=parseManifest(input),records=[],report=[],ids=new Set(),names=new Set();
 for(const row of rows){
  let id,verification,reason;
  try{
   if(token){
    if(row.tmdbId){const result=await getTmdb(row.kind+'/'+row.tmdbId,{language:'en-US'},token,request);if(String(result.id)!==row.tmdbId||!matches(row,result))throw Error('Explicit TMDB ID does not match title/year/kind');id=row.tmdbId;}
    else{const result=await getTmdb('search/'+row.kind,{query:row.title,include_adult:'false',language:'en-US',page:'1'},token,request);const exact=Array.isArray(result.results)?result.results.filter(x=>x&&Number.isSafeInteger(x.id)&&validId(String(x.id))&&matches(row,x)):[];if(exact.length===1)id=String(exact[0].id);else if(exact.length>1)throw Error('Ambiguous TMDB matches; supply reviewed ID');}
    if(id)verification='tmdb-api-confirmed';
   }
   if(!id){
    if(row.tmdbId){
     const u=row.sourceUrl?new URL(row.sourceUrl):null;
     if(token||!u||!['www.themoviedb.org','themoviedb.org'].includes(u.hostname)||!new RegExp('^/'+row.kind+'/'+row.tmdbId+'(?:[-/]|$)').test(u.pathname))throw Error('TMDB ID requires API verification or matching reviewed TMDB source URL');
     id=row.tmdbId;verification='research-supplied-not-api-verified';
    }else if(row.sourceUrl)verification='research-supplied-manual-entry';
    else throw Error('No unique verified match; supply year/ID or reviewed external source');
   }
   const key=row.kind+':'+normalized(row.title)+':'+row.year,provider=id?row.kind+':'+id:null;
   if(names.has(key)||provider&&ids.has(provider))throw Error('Duplicate candidate');
   names.add(key);if(provider)ids.add(provider);
   records.push(makeRecord(row,id,now));
  }catch(e){reason=e instanceof Error?e.message:'Lookup failed';if(!['No unique verified match; supply year/ID or reviewed external source','Ambiguous TMDB matches; supply reviewed ID','Explicit TMDB ID does not match title/year/kind','TMDB ID requires API verification or matching reviewed TMDB source URL','Duplicate candidate','Provider response too large','Missing provider body'].includes(reason)&&!/^TMDB HTTP \d{3}$/.test(reason))reason='Lookup failed';}
  report.push({...row,...(reason?{status:'needs-review',reason}:{status:'ready',verification,...(id?{tmdbId:id}:{})})});
 }
 return {backup:{schemaVersion:2,records},report};
}
async function main(){const input=process.argv[2],out=process.argv[3];if(!input||!out)throw Error('Usage: node scripts/prepare-bulk-import.mjs manifest.json output-dir');if((await stat(input)).size>1_000_000)throw Error('Manifest exceeds size limit');const result=await prepareBulk(JSON.parse(await readFile(input,'utf8')),{token:process.env.TMDB_READ_TOKEN??''});await mkdir(out,{recursive:true});await writeFile(join(out,'library-import.json'),JSON.stringify(result.backup,null,2));await writeFile(join(out,'review-report.json'),JSON.stringify(result.report,null,2));console.log('Prepared '+result.backup.records.length+' candidates; '+result.report.filter(x=>x.status!=='ready').length+' need review. No cloud writes.');}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(()=>{console.error('Bulk import preparation failed. Check the manifest format and input file.');process.exitCode=1;});
