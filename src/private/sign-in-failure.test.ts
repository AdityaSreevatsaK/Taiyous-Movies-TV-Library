import {it,expect} from 'vitest';
import {parseSignInFailure,signInFailureUrl} from './sign-in-failure';
it('accepts only fixed sign-in failure codes',()=>{
 expect(parseSignInFailure(new URL(signInFailureUrl('cancelled'),'https://private.example').search)).toBe('cancelled');
 for(const search of ['','?sign-in=','?sign-in=toString','?sign-in=__proto__','?sign-in=%3Cb%3E','?error=cancelled'])expect(parseSignInFailure(search)).toBeNull();
});
