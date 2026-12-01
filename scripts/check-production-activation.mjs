// Public boundary check plus one ephemeral login attempt. Never sends credentials or cookies, follows the provider redirect, or writes catalogue records.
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
  // One ephemeral OAuth attempt on the approved production origin. Never follow the redirect or log its URL/state/cookie.
  const login=await fetch(origin+'/api/private/login',{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(login.status!==303){await login.body?.cancel();throw new Error('Login initiation failed (HTTP '+login.status+')');}
  const location=new URL(login.headers.get('location')??'https://invalid.example');
  if(location.origin!=='https://huggingface.co'||location.pathname!=='/oauth/authorize'||location.searchParams.get('code_challenge_method')!=='S256'||!location.searchParams.get('state')||!login.headers.get('set-cookie')?.includes('__Host-taiyou-screen-oauth=')){await login.body?.cancel();throw new Error('Login redirect or state cookie invalid');}
  await login.body?.cancel();
  console.log('Production enabled; anonymous requests denied and OAuth initiation succeeded. Owner callback and persistence remain untested.');
}
for(let attempt=1;attempt<=12;attempt++){
  try{await check();break;}
  catch(error){if(attempt===12)throw error;console.log('Activation not verified (attempt '+attempt+'): '+error.message);await new Promise(resolve=>setTimeout(resolve,10000));}
}
