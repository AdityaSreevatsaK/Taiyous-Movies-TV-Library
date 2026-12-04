import {describe,it,expect} from 'vitest';
import {displayGenresFor} from './display-genres';
describe('display genres',()=>{
 it('shows every provider genre with supplementary personal genres and no duplicates',()=>{
  const provider=['Comedy','Drama','Family'],personal=[' comedy ','Personal tag','Ｄｒａｍａ'];
  expect(displayGenresFor(provider,personal)).toEqual(['Comedy','Drama','Family','Personal tag']);
  expect(personal).toEqual([' comedy ','Personal tag','Ｄｒａｍａ']);
 });
 it('preserves single-genre and unlinked records without inventing genres',()=>{
  expect(displayGenresFor(['Comedy'],[])).toEqual(['Comedy']);
  expect(displayGenresFor([],['Personal tag'])).toEqual(['Personal tag']);
  expect(displayGenresFor([],[])).toEqual([]);
 });
});
