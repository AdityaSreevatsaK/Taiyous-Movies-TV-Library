// Initial acceptance on the owner-approved existing origin; intentionally disabled-only.
// Never requests credentials, private rows, provider tokens or mutations.
const origin='https://taiyous-movies-tv-library.pages.dev';
async function check(){
  const shell=await fetch(origin+'/private',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(shell.status!==200||!shell.headers.get('content-type')?.includes('text/html')||!shell.headers.get('content-security-policy')?.includes("default-src 'self'")){
    await shell.body?.cancel();
    throw new Error('Static application shell or security headers not ready');
  }
  await shell.body?.cancel();
  for(const path of ['/api/private/session','/api/private/records','/api/private/login','/api/private/readiness']){
    const readiness=path.endsWith('/readiness');
    const response=await fetch(origin+path,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(10000),headers:{'X-Taiyou-Request':'1'}});
    const expected=readiness?200:503;
    if(response.status!==expected||!response.headers.get('content-type')?.includes('application/json')||!response.headers.get('cache-control')?.includes('no-store')){
      await response.body?.cancel();
      throw new Error('Unexpected HTTP status or headers for '+path+' (HTTP '+response.status+')');
    }
    const body=await response.json();
    if(JSON.stringify(body)!==JSON.stringify(readiness?{status:'ready'}:{error:'Private service is not configured'}))throw new Error('Unexpected response shape for '+path);
  }
}
for(let attempt=1;attempt<=12;attempt++){
  try{await check();console.log('Verified production shell, disabled API boundaries and read-only D1 schema/configuration readiness. No private records or provider authentication tested.');break;}
  catch(error){if(attempt===12)throw error;console.log('Deployment readiness not yet confirmed (attempt '+attempt+'): '+error.message);await new Promise(resolve=>setTimeout(resolve,10000));}
}
