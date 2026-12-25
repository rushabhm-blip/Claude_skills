// Deep collection: GitHub returns at most 1,000 results per search, so each
// search is split into star ranges until every range fits. Resumable.
import fs from 'node:fs';
const OUT = new URL('../data/candidates.json', import.meta.url);
const token = process.env.GITHUB_TOKEN, DELAY = token ? 2200 : 6300, MIN = 10;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const state = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT)) : { done: [], repos: {} };
if (process.argv.includes('--fresh')) state.done = state.done.filter(k => !k.startsWith('deep:'));
const done = new Set(state.done);
const queries = ['topic:claude-skills', 'topic:claude-skill', 'topic:claude-code-skills', 'topic:claude-code-skill', 'topic:agent-skills', 'topic:agent-skill',
  'claude skill in:name,description', 'skill topic:claude-code in:name,description', 'agent skill in:name,description', 'codex skill in:name,description'];
const save = () => { state.done = [...done]; const t = new URL('../data/candidates.tmp', import.meta.url); fs.writeFileSync(t, JSON.stringify(state)); fs.renameSync(t, OUT); };

async function search(q, page) {
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=100&page=${page}`;
  for (let i = 0; i < 8; i++) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'skills-directory', ...(token && { authorization: `Bearer ${token}` }) }, signal: AbortSignal.timeout(30000) });
      if (r.ok) { const j = await r.json(); await sleep(DELAY); return j; }
      const wait = Number(r.headers.get('retry-after')) * 1000 || Number(r.headers.get('x-ratelimit-reset')) * 1000 - Date.now();
      await sleep(Math.min(Math.max(wait || 0, 5000), 90000) + 1000);
    } catch { await sleep(5000); }
  }
  throw Error('gave up on ' + q);
}
function add(items, q) {
  for (const x of items) {
    const old = state.repos[x.id];
    state.repos[x.id] = { name: x.full_name, url: x.html_url, desc: x.description || '', stars: x.stargazers_count, topics: x.topics || [], lang: x.language, license: x.license?.spdx_id || null,
      pushed: x.pushed_at, created: x.created_at, fork: x.fork, archived: x.archived, size: x.size, branch: x.default_branch, queries: [...new Set([...(old?.queries || []), q])] };
  }
}
async function range(q, lo, hi) {
  const key = `deep:${q}|${lo}..${hi}`;
  if (done.has(key)) return;
  const full = `${q} stars:${hi === Infinity ? '>=' + lo : lo + '..' + hi}`;
  const first = await search(full, 1);
  add(first.items, q);
  if (first.total_count > 1000 && hi > lo) {
    const mid = hi === Infinity ? Math.max(lo * 4, lo + 1) : Math.floor(Math.sqrt(lo * (hi + 1)));
    const cut = Math.min(Math.max(mid, lo), hi === Infinity ? 1e9 : hi - 1);
    await range(q, cut + 1, hi); await range(q, lo, cut);
  } else for (let p = 2; p <= Math.min(10, Math.ceil(first.total_count / 100)); p++) add((await search(full, p)).items, q);
  done.add(key); save();
  console.log(key, first.total_count, 'total', Object.keys(state.repos).length);
}
for (const q of queries) try { await range(q, MIN, Infinity); } catch (e) { console.log('FAILED', e.message); }
save(); console.log('DEEP DONE', Object.keys(state.repos).length);
