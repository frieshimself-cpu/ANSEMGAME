// check.js — syntax-checks every source module with `node --check`.
// Usage: node tools/check.js   (or: npm run check)
import { readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

function walk(dir) {
  let files = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files = files.concat(walk(p));
    else if (name.endsWith('.js')) files.push(p);
  }
  return files;
}

let ok = 0, fail = 0;
for (const f of walk(root)) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    ok++;
    console.log('  ok  ', f.replace(root, 'src'));
  } catch (e) {
    fail++;
    console.error('  FAIL', f.replace(root, 'src'));
    console.error(String(e.stderr || e.message));
  }
}
console.log(`\n${ok} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
