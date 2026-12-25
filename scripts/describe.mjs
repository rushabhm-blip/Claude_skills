// For repos without a usable English description, read the one inside their SKILL.md.
import fs from 'node:fs';
const F = new URL('../data/skilldesc.json', import.meta.url);
const repos = JSON.parse(fs.readFileSync(new URL('../site/repos.json', import.meta.url))).repos.filter(r => !r.o);
const ver = JSON.parse(fs.readFileSync(new URL('../data/verified.json', import.meta.url)));
const out = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : {};
const q = repos.filter(r => !(r.n in out) && ver[r.n]?.paths?.length), total = q.length; let err = 0;
await Promise.all(Array.from({ length: 16 }, async () => { for (let r; r = q.shift();) try {
  const p = ver[r.n].paths[0].split('/').map(encodeURIComponent).join('/');
  const x = await fetch(`https://raw.githubusercontent.com/${r.n}/HEAD/${p}`, { signal: AbortSignal.timeout(12000) });
  if (!x.ok) { if (x.status === 404) out[r.n] = ''; else err++; continue; }
  const head = (await x.text()).match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/)?.[1] || '';
  const m = head.match(/^description:[ \t]*([>|][+-]?[ \t]*\r?\n)?([\s\S]*?)(?=\r?\n[\w-]+:|$(?![\s\S]))/m);
  out[r.n] = (m?.[2] || '').replace(/\s+/g, ' ').trim().replace(/^["']|["']$/g, '').slice(0, 500);
} catch { err++; } }));
fs.writeFileSync(F, JSON.stringify(out));
console.log('read', total, 'errors', err);
