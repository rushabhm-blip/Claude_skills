// Confirms each candidate really contains SKILL.md files, highest-starred first.
// Reads only git file listings (no checkout, nothing from the repos is executed).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
const D = fileURLToPath(new URL('../data/', import.meta.url));
const LIMIT = Number(process.argv[2] || 50000), WORKERS = 16;
const cands = Object.values(JSON.parse(fs.readFileSync(D + 'candidates.json')).repos);
const outFile = D + 'verified.json';
const out = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile)) : {};
const tmp = D + '.tmp/'; fs.mkdirSync(tmp, { recursive: true });

const git = (args, timeout = 90000) => new Promise((ok, no) => execFile('git',
  ['-c', 'credential.helper=', '-c', 'core.hooksPath=/dev/null', '-c', 'core.longpaths=true', ...args],
  { timeout, maxBuffer: 256e6, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LFS_SKIP_SMUDGE: '1' } },
  (e, so) => e ? no(e) : ok(so)));

const queue = cands.filter(r => !r.fork && !r.archived && r.stars >= 10 && /^[\w.-]+\/[\w.-]+$/.test(r.name))
  .sort((a, b) => b.stars - a.stars).slice(0, LIMIT).filter(r => out[r.name]?.pushed !== r.pushed);
console.log('to check', queue.length);
let n = 0;
async function one(r) {
  const dir = path.join(tmp, r.name.replace('/', '__'));
  try {
    await git(['clone', '-q', '--depth', '1', '--filter=blob:none', '--no-checkout', '--', `https://github.com/${r.name}.git`, dir]);
    const files = (await git(['-C', dir, 'ls-tree', '-r', '-z', '--name-only', 'HEAD'])).split('\0').filter(Boolean);
    const skills = files.filter(f => /(^|\/)skill\.md$/i.test(f) && !/(^|\/)(node_modules|tests?|fixtures|__tests__)\//i.test(f));
    // Copies of one skill for several tools (.claude, .cursor...) count once, by folder name.
    const names = [...new Set(skills.map(f => (f.split('/').slice(-2, -1)[0] || r.name.split('/')[1]).toLowerCase()))];
    const roots = skills.map(f => f.replace(/[^/]*$/, ''));
    const scripts = files.some(f => /\.(sh|py|js|mjs|cjs|ts|ps1|bat|rb)$/i.test(f) && roots.some(p => f.startsWith(p)));
    out[r.name] = { pushed: r.pushed, count: names.length, names: names.slice(0, 60), paths: skills.slice(0, 5), scripts, files: files.length,
      plugin: files.includes('.claude-plugin/marketplace.json') };
  } catch (e) { out[r.name] = { error: String(e.message).slice(0, 200) }; }
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  if (++n % 50 === 0) { fs.writeFileSync(outFile, JSON.stringify(out)); console.log(n, 'with skills', Object.values(out).filter(v => v.count).length, 'errors', Object.values(out).filter(v => v.error).length); }
}
await Promise.all(Array.from({ length: WORKERS }, async () => { while (queue.length) await one(queue.shift()); }));
fs.writeFileSync(outFile, JSON.stringify(out));
console.log('DONE', n, 'with skills', Object.values(out).filter(v => v.count).length);
