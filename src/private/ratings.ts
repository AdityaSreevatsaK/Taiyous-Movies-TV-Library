// Same personal ten-point scale as Taiyou's Novel Library.
export const RATING_LABELS=['Terrible','Very Poor','Poor','Below Average','Average','Decent','Good','Very Good','Excellent','Masterpiece'] as const;
export function ratingLabel(value:number|null){return value!==null&&Number.isInteger(value)&&value>=1&&value<=10?RATING_LABELS[value-1]:'Not rated';}
