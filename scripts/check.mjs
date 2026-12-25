// Stops a bad refresh from being published: compares the new list with the last committed one.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const next = JSON.parse(fs.readFileSync(process.argv[2] || 'site/repos.json', 'utf8'));
const prev = JSON.parse(execFileSync('git', ['show', 'HEAD:site/repos.json'], { maxBuffer: 256e6 }).toString());
const n = next.repos.length, p = prev.repos.length, img = l => l.repos.filter(r => r.i).length;
const problems = [];
if (n < p * 0.85) problems.push(`list shrank from ${p} to ${n}`);
if (img(next) < img(prev) * 0.8) problems.push(`images fell from ${img(prev)} to ${img(next)}`);
for (const t of prev.topics) {
  const count = l => l.repos.filter(r => r.t[0] === t.id).length;
  if (count(prev) && count(next) < count(prev) * 0.5) problems.push(`topic "${t.name}" fell from ${count(prev)} to ${count(next)}`);
}
if (new Set(next.repos.map(r => r.n)).size !== n) problems.push('duplicate repositories');
console.log(`previous ${p}, new ${n}, images ${img(next)}`);
if (problems.length) { console.error('Not publishing:\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('Check passed');
