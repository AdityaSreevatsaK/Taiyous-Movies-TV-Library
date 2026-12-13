import {expect,type Page} from '@playwright/test';
const names={dark:'Charcoal',plum:'Plum',sage:'Sage',sepia:'Sepia'} as const;
export const themeTrigger=(page:Page)=>page.getByRole('button',{name:/Choose colour theme, currently/});
export const themePalette=(page:Page)=>page.getByRole('group',{name:'Choose colour theme'});
export async function selectTheme(page:Page,id:string){
 const trigger=themeTrigger(page);await trigger.click();
 await expect(trigger).toHaveAttribute('aria-expanded','true');
 await themePalette(page).getByRole('button',{name:'Use '+names[id as keyof typeof names]+' theme',exact:true}).click();
 await expect(trigger).toHaveAttribute('aria-expanded','false');
 await expect(page.locator('html')).toHaveAttribute('data-screen-theme',id);
}
