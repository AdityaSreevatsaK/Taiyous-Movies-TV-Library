import { expect, test } from '@playwright/test';

for (const width of [320, 375, 390, 768, 1280]) {
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/__demo');
    await expect(page.getByRole('heading', { name: /Every story/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'The catalogue' })).toBeVisible();
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    if (width === 390 || width === 1280) {
      await page.screenshot({ path: `test-results/screenshots/demo-${width}px.png`, fullPage: true, animations: 'disabled' });
    }
  });
}

test('film progress never affects series with the same title, and resets on refresh', async ({ page }) => {
  await page.goto('/__demo');
  await page.getByRole('button', { name: 'Films', exact: true }).click();
  await page.getByRole('button', { name: 'View details for The Glass Garden (film)' }).click();
  await page.getByRole('button', { name: 'Mark film watched' }).click();
  await expect(page.getByRole('button', { name: 'Mark not watched' })).toBeVisible();
  await page.getByRole('button', { name: 'Close details' }).click();

  await page.getByRole('button', { name: 'TV series', exact: true }).click();
  await page.getByRole('button', { name: 'View details for The Glass Garden (TV series)' }).click();
  await expect(page.getByText('0 of 4 listed episodes watched.', { exact: false })).toBeVisible();
  await page.getByRole('checkbox', { name: /The First Key/ }).check();
  await expect(page.getByRole('checkbox', { name: /The First Key/ })).toBeChecked();
  await page.getByRole('checkbox', { name: /A Winter Letter/ }).check();
  await expect(page.getByText('2 of 4 listed episodes watched.', { exact: false })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'View details for The Glass Garden (TV series)' }).click();
  await expect(page.getByRole('checkbox', { name: /The First Key/ })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: /A Winter Letter/ })).not.toBeChecked();
});

test('search, genre and status filtering work and empty states have a reset', async ({ page }) => {
  await page.goto('/__demo');
  await page.getByRole('searchbox', { name: 'Search titles & aliases' }).fill('Cartographers');
  await expect(page.getByRole('button', { name: 'View details for The Mapmakers (TV series)' })).toBeVisible();
  await expect(page.getByText('1 title', { exact: true })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search titles & aliases' }).fill('nothing matches this');
  await expect(page.getByRole('heading', { name: 'No matching titles' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByText('7 titles', { exact: true })).toBeVisible();
  await page.getByLabel('Genre').selectOption('Fantasy');
  await expect(page.getByText('2 titles', { exact: true })).toBeVisible();
  await page.getByLabel('Genre').selectOption('all');
  await page.getByRole('button', { name: 'View details for The Last Lantern (film)' }).click();
  await page.getByRole('button', { name: 'Mark film watched' }).click();
  await page.getByLabel('Watch status').selectOption('completed');
  await expect(page.getByText('1 title', { exact: true })).toBeVisible();
});

test('keyboard skip navigation and labels, no outbound requests', async ({ page }) => {
  const outbound: string[] = [];
  page.on('request', req => {
    if (!req.url().startsWith('http://127.0.0.1:5173/')) outbound.push(req.url());
  });
  await page.goto('/__demo');
  await expect(page.getByRole('heading', { name: 'The catalogue' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to catalogue' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'The catalogue' })).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Search titles & aliases' })).toBeVisible();
  expect(outbound).toEqual([]);
});
