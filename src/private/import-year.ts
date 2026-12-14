/** Explicit missing-value markers are not contradictory release years. */
export function normaliseImportYear(raw:string):string{
 const value=raw.normalize('NFKC').trim();
 return /^(?:[-–—−]+|n\s*\/?\s*a\.?|unknown|not available|not applicable|not specified)$/i.test(value)?'':value;
}
export function validImportYear(value:string):boolean{
 return !value||(/^\d{4}$/.test(value)&&Number(value)>=1870&&Number(value)<=2200);
}
