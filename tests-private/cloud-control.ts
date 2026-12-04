import {expect,type Page} from '@playwright/test';
export async function openCloud(page:Page){const toggle=page.locator('.cloud-status-toggle');await expect(toggle).toBeVisible();if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();}
export async function syncCloud(page:Page){await openCloud(page);await page.getByRole('button',{name:'Synchronise',exact:true}).click();}
export async function expectSyncEnabled(page:Page){await openCloud(page);await expect(page.getByRole('button',{name:'Synchronise',exact:true})).toBeEnabled();await page.locator('.cloud-status-toggle').click();}
