// Domain-separated HMAC state and PKCE verifier; no login-start database allocation.
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const unhex=(s:string)=>Uint8Array.from(s.match(/../g)??[],x=>parseInt(x,16));
const encoder=new TextEncoder();
export type OAuthContext={origin:string;clientId:string;secret:string;owner:string};
const key=(c:OAuthContext)=>crypto.subtle.importKey('raw',encoder.encode(c.secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
const payload=(c:OAuthContext,purpose:string,state:string,expiry:number)=>encoder.encode(JSON.stringify(['taiyou-oauth-v2',purpose,c.origin,c.clientId,c.owner,state,expiry]));
async function mac(c:OAuthContext,purpose:string,state:string,expiry:number){return hex(new Uint8Array(await crypto.subtle.sign('HMAC',await key(c),payload(c,purpose,state,expiry))));}
export async function issueOAuth(c:OAuthContext,now:number){
 const state=hex(crypto.getRandomValues(new Uint8Array(32))),expiry=now+600;
 return {state,verifier:await mac(c,'pkce',state,expiry),cookie:state+'.'+expiry+'.'+await mac(c,'cookie',state,expiry)};
}
export async function validateOAuth(c:OAuthContext,state:string,cookie:string,now:number){
 const match=/^([a-f0-9]{64})\.(\d{1,12})\.([a-f0-9]{64})$/.exec(cookie);
 if(!match||match[1]!==state)return null;
 const expiry=Number(match[2]);if(!Number.isSafeInteger(expiry)||expiry<=now||expiry>now+600)return null;
 if(!await crypto.subtle.verify('HMAC',await key(c),unhex(match[3]!),payload(c,'cookie',state,expiry)))return null;
 return {expiry,verifier:await mac(c,'pkce',state,expiry)};
}
// Best-effort isolate-local guard. Not distributed; Cloudflare Access remains the edge boundary.
export class AuthThrottle {
 private buckets=new Map<string,{until:number;count:number}>();
 allow(key:string,now:number,limit=20){
  let bucket=this.buckets.get(key);
  if(bucket&&bucket.until<=now){this.buckets.delete(key);bucket=undefined;}
  if(!bucket){
   if(this.buckets.size>=2048){for(const [k,b] of this.buckets)if(b.until<=now)this.buckets.delete(k);if(this.buckets.size>=2048)return false;}
   bucket={until:now+60,count:0};this.buckets.set(key,bucket);
  }
  if(bucket.count>=limit)return false;
  bucket.count++;return true;
 }
}

// Authenticate session cookie format and lifetime before spending any D1 read.
export const SESSION_AGE=8*60*60;
export async function issueSession(c:OAuthContext,now:number){const nonce=hex(crypto.getRandomValues(new Uint8Array(32))),expiry=now+SESSION_AGE;return {token:nonce+'.'+expiry+'.'+await mac(c,'session',nonce,expiry),expiry};}
export async function validSession(c:OAuthContext,token:string,now:number){const m=/^([a-f0-9]{64})\.(\d{1,12})\.([a-f0-9]{64})$/.exec(token);if(!m)return false;const expiry=Number(m[2]);if(!Number.isSafeInteger(expiry)||expiry<=now||expiry>now+SESSION_AGE)return false;return crypto.subtle.verify('HMAC',await key(c),unhex(m[3]!),payload(c,'session',m[1]!,expiry));}
