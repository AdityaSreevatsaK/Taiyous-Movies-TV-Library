/** Fixed codes and wording for a failed sign-in. Provider text and parameters are never shown. */
export const signInMessages={
 cancelled:'Sign-in was cancelled. Nothing has changed.',
 expired:'This sign-in attempt was invalid, has expired or was already used.',
 owner:'That Hugging Face account does not own this library. Switch to the owner account first.',
 failed:'Hugging Face could not confirm your sign-in.',
 busy:'Too many sign-in requests. Wait a minute first.',
 unavailable:'The private service is temporarily unavailable.'
} as const;
export type SignInFailure=keyof typeof signInMessages;
export function parseSignInFailure(search:string):SignInFailure|null{
 const code=new URLSearchParams(search).get('sign-in');
 return code!==null&&Object.hasOwn(signInMessages,code)?code as SignInFailure:null;
}
export const signInFailureUrl=(code:SignInFailure)=>'/private?sign-in='+code;
