// Non-secret preferences only. A failed or cancelled redirect never loops.
const ATTEMPT='taiyou-screen-auto-login-attempted',SIGNED_OUT='taiyou-screen-explicit-signout';
export function beginAutoSignIn(tab:Storage,preferences:Storage):boolean{
 try{if(preferences.getItem(SIGNED_OUT)||tab.getItem(ATTEMPT))return false;tab.setItem(ATTEMPT,'1');return tab.getItem(ATTEMPT)==='1';}catch{return false;}
}
export function markManualSignIn(tab:Storage,preferences:Storage){try{preferences.removeItem(SIGNED_OUT);tab.setItem(ATTEMPT,'1');}catch{/* manual navigation still works */}}
export function markSignedOut(tab:Storage,preferences:Storage){try{preferences.setItem(SIGNED_OUT,'1');tab.setItem(ATTEMPT,'1');}catch{/* explicit sign-out still works */}}
export function clearSignInAttempt(tab:Storage){try{tab.removeItem(ATTEMPT);}catch{/* optional */}}
