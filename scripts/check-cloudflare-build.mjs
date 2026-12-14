import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const html = await readFile('dist/index.html', 'utf8');
const headers = await readFile('dist/_headers', 'utf8');

assert.match(html, /src="\/assets\/[^"]+\.js"/,
  'Cloudflare Pages builds must reference root-relative JavaScript assets');
assert.match(html, /href="\/assets\/[^"]+\.css"/,
  'Cloudflare Pages builds must reference root-relative CSS assets');
assert.doesNotMatch(html, /\/Taiyous-Movies-TV-Library\/assets\//,
  'GitHub Pages subpath assets are not valid for the Cloudflare origin');
assert.match(headers, /X-Content-Type-Options:\s*nosniff/,
  'Cloudflare Pages must publish the baseline security headers');
assert.match(headers, /Content-Security-Policy:/,
  'Cloudflare Pages must publish a CSP for this static demo');
console.log('Cloudflare Pages /dist assets and baseline security headers validated.');

for (const asset of ['sun-dark.webp','sun-light.webp','favicon-dark.png','favicon-light.png','favicon-transparent-dark.svg','favicon-transparent-light.svg','taiyou-app-192.png','taiyou-app-512.png']) assert((await readFile('dist/branding/'+asset)).length>100,'Missing approved brand asset: '+asset);
const manifest=JSON.parse(await readFile('dist/manifest.webmanifest','utf8'));assert.equal(manifest.start_url,'/');assert.equal(manifest.icons.length,2);

// The historic fictional catalogue must not enter the production bundle.
const {readdir}=await import('node:fs/promises');
for (const name of await readdir('dist/assets')) if(name.endsWith('.js')) assert.doesNotMatch(await readFile('dist/assets/'+name,'utf8'),/The Glass Garden/,'Development fixture leaked into production');

assert.match(html,/<title>TMTVL - Home Page<\/title>/);
assert.match(html,/href="\/branding\/favicon-transparent-dark\.svg"/);
for(const name of ['dark','light']){const svg=await readFile('dist/branding/favicon-transparent-'+name+'.svg','utf8');assert.match(svg,/<svg\b/);assert.doesNotMatch(svg,/<(?:rect|image|script|foreignObject)\b/i);}
