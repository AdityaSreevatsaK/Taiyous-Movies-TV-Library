import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const totals = { js: 0, css: 0 };
async function walk(directory) {
  for (const dirent of await readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, dirent.name);
    if (dirent.isDirectory()) await walk(filename);
    else if (dirent.isFile()) {
      const size = (await stat(filename)).size;
      if (filename.endsWith('.js')) totals.js += size;
      if (filename.endsWith('.css')) totals.css += size;
    }
  }
}
await walk('dist');
const budgets = { js: 400_000, css: 70_000 };
for (const type of ['js', 'css']) {
  console.log(`${type.toUpperCase()}: ${totals[type]} bytes (limit ${budgets[type]})`);
  if (totals[type] > budgets[type]) process.exitCode = 1;
}
