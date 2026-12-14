// Match Novel Library src/lib/ratings.ts.
export const RATING_LABELS=['Terrible','Very Poor','Poor','Below Average','Average','Decent','Good','Very Good','Excellent','Masterpiece'] as const;
export function ratingLabel(value:number){return RATING_LABELS[value-1]??'Not rated';}
export function ratingSummary(value:number|null){return value===null?'':value+'/10 · '+ratingLabel(value);}
