import {it,expect} from 'vitest';
import {RATING_LABELS,ratingLabel,ratingSummary} from './ratings';
it('uses Novel Library ten-point descriptions',()=>{expect(RATING_LABELS).toEqual(['Terrible','Very Poor','Poor','Below Average','Average','Decent','Good','Very Good','Excellent','Masterpiece']);expect(ratingLabel(8)).toBe('Very Good');expect(ratingSummary(10)).toBe('10/10 · Masterpiece');expect(ratingSummary(null)).toBe('');});
