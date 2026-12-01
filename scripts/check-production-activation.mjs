// Read-only public boundary check. Never sends credentials, cookies or mutations.
const origin='https://taiyous-movies-tv-library.pages.dev';
async function check(){
  const shell=await fetch(origin+'/private',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  const shellOk=shell.status===200&&shell.headers.get('content-type')?.includes('text/html')&&shell.headers.get('content-security-policy')?.includes("default-src 'self'");
  await shell.body?.cancel();
  if(!shellOk)throw new Error('Static shell or required security headers unavailable');
  for(const path of ['/api/private/session','/api/private/records','/api/private/metadata?kind=movie&q=synthetic']){
    const response=await fetch(origin+path,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(10000)});
    const status=response.status;
    const secure=response.headers.get('content-type')?.includes('application/json')&&response.headers.get('cache-control')?.includes('no-store');
    if(status!==401||!secure){await response.body?.cancel();throw new Error('Expected anonymous denial at '+path+' (HTTP '+status+')');}
    const body=await response.json();
    if(body.error!=='Sign-in required')throw new Error('Unexpected authentication response');
  }
  console.log('Production enabled; anonymous session, records and metadata requests denied. Owner sign-in and persistence remain untested.');
}
for(let attempt=1;attempt<=12;attempt++){
  try{await check();break;}
  catch(error){if(attempt===12)throw error;console.log('Activation not verified (attempt '+attempt+'): '+error.message);await new Promise(resolve=>setTimeout(resolve,10000));}
}
