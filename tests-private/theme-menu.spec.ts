import {test,expect} from '@playwright/test';
import {themeTrigger,themePalette} from './theme-control';
const themes=['Charcoal','Plum','Sage','Sepia'];
const ids=['dark','plum','sage','sepia'];
test('compact picker geometry, explicit selection and focus across all themes and viewports',async({page})=>{
 await page.route('**/api/private/**',r=>r.fulfill({json:r.request().url().endsWith('/session')?{owner:'synthetic-owner'}:{records:[],next:null}}));
 await page.goto('/');await expect(page.getByRole('button',{name:'Cloud connected'})).toBeVisible();
 const trigger=themeTrigger(page),palette=themePalette(page);
 for(const width of [320,375,390,768,1280]){
  await page.setViewportSize({width,height:width===768?420:700});
  for(let i=0;i<themes.length;i++){
   const previous=await page.locator('html').getAttribute('data-screen-theme');
   await expect(palette).toHaveCount(0);await trigger.click();
   await expect(trigger).toHaveAttribute('aria-expanded','true');await expect(palette.getByRole('button')).toHaveCount(4);
   await expect(page.locator('html')).toHaveAttribute('data-screen-theme',previous!);
   const active=palette.getByRole('button',{pressed:true});await expect(active).toHaveCount(1);await expect(active).toBeFocused();await expect(active.locator('svg')).toHaveCount(1);
   const geometry=await palette.evaluate(el=>{const p=el.getBoundingClientRect(),c=Array.from(el.querySelectorAll('button')).map(b=>{const r=b.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,height:r.height}});return {left:p.left,right:p.right,top:p.top,bottom:p.bottom,w:document.documentElement.clientWidth,h:innerHeight,c,columns:getComputedStyle(el.querySelector('.theme-menu-grid')!).gridTemplateColumns,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};});
   expect(geometry.left).toBeGreaterThanOrEqual(0);expect(geometry.right).toBeLessThanOrEqual(geometry.w+1);expect(geometry.top).toBeGreaterThanOrEqual(0);expect(geometry.bottom).toBeLessThanOrEqual(geometry.h+1);expect(geometry.overflow).toBeLessThanOrEqual(1);expect(geometry.columns.split(' ')).toHaveLength(2);expect(geometry.c[0].y).toBe(geometry.c[1].y);expect(geometry.c[1].x).toBeGreaterThan(geometry.c[0].right);for(const c of geometry.c)expect(c.height).toBeGreaterThanOrEqual(44);
   const choice=palette.getByRole('button',{name:'Use '+themes[i]+' theme'});await choice.click();await expect(palette).toHaveCount(0);await expect(trigger).toBeFocused();await expect(trigger).toHaveAccessibleName('Choose colour theme, currently '+themes[i]);await expect(page.locator('html')).toHaveAttribute('data-screen-theme',ids[i]);
   const contrast=await trigger.evaluate(el=>{const s=getComputedStyle(el);const lum=(rgb:string)=>rgb.match(/[\d.]+/g)!.slice(0,3).map(x=>Number(x)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,j)=>sum+v*[.2126,.7152,.0722][j],0);const a=lum(s.color),b=lum(s.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);});expect(contrast).toBeGreaterThanOrEqual(4.5);
  }
 }
 await trigger.focus();await page.keyboard.press('Enter');await expect(palette.getByRole('button',{name:'Use Sepia theme'})).toBeFocused();await page.keyboard.press('ArrowLeft');await expect(palette.getByRole('button',{name:'Use Sage theme'})).toBeFocused();await page.keyboard.press('Enter');await expect(trigger).toHaveAccessibleName('Choose colour theme, currently Sage');await expect(trigger).toBeFocused();
 await trigger.click();await page.keyboard.press('Escape');await expect(trigger).toBeFocused();await expect(palette).toHaveCount(0);
 await trigger.click();await page.locator('.screen-brand').click();await expect(palette).toHaveCount(0);await expect(page.locator('html')).toHaveAttribute('data-screen-theme','sage');
 await page.reload();await expect(trigger).toHaveAccessibleName('Choose colour theme, currently Sage');await expect(palette).toHaveCount(0);
});
