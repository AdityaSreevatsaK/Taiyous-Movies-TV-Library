// Deliberately fixed, previously observed Cloudflare branch alias; no production requests.
const origin='https://feature-private-tracker-foun.taiyous-movies-tv-library.pages.dev';
const routes=['/api/private/session','/api/private/records','/api/private/readiness'];
async function check(){
  const shell=await fetch(origin+'/private',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(shell.status!==200||!shell.headers.get('content-type')?.includes('text/html')||!shell.headers.get('content-security-policy')?.includes("default-src 'self'"))throw new Error('Private static shell not available with required security headers');
  // Cancel shell body; never log contents or send cookies.
  await shell.body?.cancel();
  for(const path of routes){
    const response=await fetch(origin+path,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),headers:{'X-Taiyou-Request':'1'}});
    if(response.status!==503||!response.headers.get('content-type')?.includes('application/json')||!response.headers.get('cache-control')?.includes('no-store')){
      await response.body?.cancel();
      throw new Error('Disabled preview boundary not verified for '+path+' (HTTP '+response.status+')');
    }
    const body=await response.json();
    const expected=path.endsWith('/readiness')?{status:'unavailable'}:{error:'Private service is not configured'};
    if(JSON.stringify(body)!==JSON.stringify(expected))throw new Error('Unexpected disabled response shape');
  }
}
for(let attempt=1;attempt<=8;attempt++){
  try{await check();console.log('Verified static private shell and three disabled API boundaries on Cloudflare preview. No credentials, writes or personal data used.');break;}
  catch(error){if(attempt===8)throw error;console.log('Preview check not ready (attempt '+attempt+'): '+error.message);await new Promise(resolve=>setTimeout(resolve,10000));}
}
