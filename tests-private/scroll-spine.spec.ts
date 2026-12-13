import {selectTheme} from './theme-control';
import {test,expect,type Page} from '@playwright/test';

const palettes = {
  dark:['#111214','#b68c45','#e3bd76','#f3d79d'],
  plum:['#211b2a','#b480b6','#e2b3df','#f1bdf0'],
  sage:['#dce7d7','#527958','#345c3d','#a0c99b'],
  sepia:['#f1e9db','#77698a','#554968','#b8a7cb'],
} as const;

async function openLibrary(page:Page){
  await page.route('**/api/private/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/session'))return route.fulfill({json:{owner:'synthetic-owner'}});
    if(path.endsWith('/records'))return route.fulfill({json:{records:[],next:null}});
    return route.fulfill({status:404});
  });
  await page.goto('/');
  await expect(page.locator('.private-navigation')).toBeVisible();
  // Test-only generic overflow panel: future panels must inherit the same CSS.
  await page.evaluate(()=>{
    const panel=document.createElement('div');
    panel.id='scroll-spine-probe';panel.tabIndex=0;
    panel.style.cssText='width:180px;height:120px;overflow:auto;margin:12px;';
    const child=document.createElement('div');child.style.cssText='width:400px;height:800px';
    child.textContent='Synthetic overflow probe';panel.append(child);
    const spacer=document.createElement('div');spacer.style.height='1000px';
    document.querySelector('.private-main')!.append(panel,spacer);
  });
}

async function inspect(page:Page){
  return page.evaluate(()=>{
    const root=document.documentElement;
    const elements=[root,document.querySelector('.private-navigation')!,document.querySelector('#scroll-spine-probe')!];
    return {
      fine:matchMedia('(hover: hover) and (pointer: fine)').matches,
      rich:matchMedia('(hover: hover) and (pointer: fine)').matches&&CSS.supports('selector(::-webkit-scrollbar)')&&!matchMedia('(forced-colors: active)').matches,
      standard:CSS.supports('scrollbar-color','red blue'),
      states:elements.map(el=>{
        const css=getComputedStyle(el),thumb=CSS.supports('selector(::-webkit-scrollbar)')?getComputedStyle(el,'::-webkit-scrollbar-thumb'):null;
        return {tokens:['track','thumb','hover','glow'].map(k=>css.getPropertyValue('--library-scroll-'+k).trim()),
          width:css.getPropertyValue('scrollbar-width'),color:css.getPropertyValue('scrollbar-color'),
          trackWidth:thumb?getComputedStyle(el,'::-webkit-scrollbar').width:'',gradient:thumb?.backgroundImage??'',glow:thumb?.boxShadow??'',radius:thumb?.borderRadius??''};
      })
    };
  });
}

test('all four themes style root, navigation and new scroll panels without replacing native scrolling',async({page,browserName})=>{
  await page.setViewportSize({width:390,height:650});
  await openLibrary(page);
  for(const [theme,colors] of Object.entries(palettes)){
    await selectTheme(page,theme);
    await expect(page.locator('html')).toHaveAttribute('data-screen-theme',theme);
    const result=await inspect(page);
    if(browserName==='chromium')expect(result.rich).toBe(true);
    for(const [i,state] of result.states.entries()){
      expect(state.tokens,theme).toEqual([...colors]);
      if(result.rich){
        if(result.standard)expect(state.color).toBe('auto');
        // WebKit does not consistently expose scrollbar pseudo computed styles.
        if(browserName==='chromium'){
          expect(state.trackWidth).toBe(i===0?'18px':'10px');
          expect(state.gradient).toContain('linear-gradient');
          expect(state.glow).toContain('inset');
          expect(state.radius).toBe('999px');
        }
      }else if(result.standard){
        const rgb=(hex:string)=>'rgb('+[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')+')';
        expect(state.color).toBe(rgb(colors[1])+' '+rgb(colors[0]));
      }
    }
    const luminance=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
    const contrast=(a:string,b:string)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
    expect(contrast(colors[0],colors[1])).toBeGreaterThanOrEqual(3);
    expect(contrast(colors[0],colors[2])).toBeGreaterThanOrEqual(3);
  }
  const nav=page.locator('.private-navigation');
  await nav.evaluate(el=>{el.scrollLeft=el.scrollWidth;});
  await expect.poll(()=>nav.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
  const panel=page.locator('#scroll-spine-probe');
  await panel.focus();await page.keyboard.press('End');
  await expect.poll(()=>panel.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(0);
  if(browserName==='chromium'){
    // Assert the static hover/active rule keeps the gradient and increases only the inset glow.
    const rules=await page.evaluate(()=>{
      const flatten=(list:CSSRuleList):CSSStyleRule[]=>Array.from(list).flatMap(rule=>rule instanceof CSSStyleRule?[rule]:'cssRules' in rule?flatten((rule as CSSGroupingRule).cssRules):[]);
      return Array.from(document.styleSheets).flatMap(sheet=>flatten(sheet.cssRules)).filter(rule=>rule.selectorText.includes('::-webkit-scrollbar-thumb')).map(rule=>({selector:rule.selectorText,shadow:rule.style.boxShadow,animation:rule.style.animation,transition:rule.style.transition}));
    });
    const interaction=rules.find(rule=>rule.selector.includes(':hover')&&rule.selector.includes(':active'));
    expect(interaction?.shadow).toContain('5px 2px');
    expect(interaction?.animation).toBe('');
    expect(interaction?.transition).toBe('');
    await page.emulateMedia({forcedColors:'active'});
    const forced=await inspect(page);
    for(const state of forced.states){expect(state.color).toBe('auto');expect(state.width).toBe('auto');}
    await page.emulateMedia({forcedColors:'none',reducedMotion:'reduce'});
    const reduced=await inspect(page);
    expect(reduced.states[0].tokens).toEqual([...palettes.sepia]);
  }
});

test.describe('touch input',()=>{
  test.use({hasTouch:true,viewport:{width:390,height:650}});
  test('native overflow remains scrollable without desktop scrollbar sizing',async({page})=>{
    await openLibrary(page);
    const result=await inspect(page);
    if(!result.fine){
      // Firefox's touch emulation may force hidden overlay scrollbars. Compare
      // with native controls in the same browser context, not desktop geometry.
      const native=await page.context().newPage();
      try{
        await native.setContent('<style>html,body,div{scrollbar-width:auto}body{min-height:200vh}div{height:100px;width:100px;overflow:auto}span{display:block;width:300px;height:300px}</style><div><span></span></div>');
        const widths=await native.evaluate(()=>[document.documentElement,document.querySelector('div')!].map(el=>getComputedStyle(el).getPropertyValue('scrollbar-width')));
        for(const [i,state] of result.states.entries())expect(state.width).toBe(widths[i===0?0:1]);
      }finally{await native.close();}
      const hidesByAuthor=await page.evaluate(()=>{
        const contains=(rules:CSSRuleList):boolean=>Array.from(rules).some(rule=>rule instanceof CSSStyleRule?rule.style.getPropertyValue('scrollbar-width')==='none':'cssRules' in rule&&contains((rule as CSSGroupingRule).cssRules));
        return Array.from(document.styleSheets).some(sheet=>contains(sheet.cssRules));
      });
      expect(hidesByAuthor).toBe(false);
    }
    const panel=page.locator('#scroll-spine-probe');
    await panel.evaluate(el=>el.scrollTo(100,200));
    await expect.poll(()=>panel.evaluate(el=>el.scrollTop)).toBe(200);
    await expect.poll(()=>panel.evaluate(el=>el.scrollLeft)).toBe(100);
  });
});
