import { readFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';

const html = await readFile('dist/index.html', 'utf8');
assert.ok(html.includes('/Taiyous-Movies-TV-Library/assets/'),
  'Vite output must use the GitHub Pages repository subpath');
assert.ok(!html.includes('http://127.0.0.1:5173'),
  'Built output must not depend on the local development server');
console.log('Synthetic GitHub Pages bundle has the expected repo-relative URL base.');
