// Collects candidate repos from GitHub's official search API.
// Works without a token (10 searches/min); set GITHUB_TOKEN to go faster.
import fs from 'node:fs';
const OUT = new URL('../data/candidates.json', import.meta.url);
const token = process.env.GITHUB_TOKEN;
const DELAY = token ? 2200 : 6500;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const queries = []; // [query, pages]
for (const t of ['claude-skills', 'claude-code-skills', 'claude-skill', 'agent-skills', 'claude-code-skill']) queries.push([`topic:${t}`, 8]);
queries.push(['awesome claude skills in:name,description', 2]);
// Per-category searches keep the directory from being only developer tools.
const keywords = ['video', 'video editing', 'remotion', 'ffmpeg', 'youtube', 'design', 'ui ux', 'frontend', 'figma',
  'image', 'music', 'audio', 'marketing', 'seo', 'ads', 'social media', 'writing', 'humanizer', 'translation',
  'slides', 'pdf', 'excel', 'data analysis', 'database', 'research', 'academic paper', 'finance', 'trading', 'legal',
  'sales', 'product manager', 'resume', 'education', 'learning', 'security', 'pentest', 'devops', 'aws', 'testing',
  'code review', 'mobile', 'ios', 'android', 'game', '3d', 'automation', 'browser', 'obsidian', 'notion', 'email',
  'memory', 'health', 'bioinformatics', 'ecommerce', 'diagram'];
for (const k of keywords) queries.push([`${k} claude skill in:name,description,topics`, 1]);
// Making audio is under-described on GitHub, so it gets its own searches.
for (const k of ['music', 'music generation', 'suno', 'song', 'text to speech', 'tts', 'elevenlabs', 'voiceover', 'voice cloning', 'sound effects', 'podcast', 'midi', 'ableton', 'audio']) queries.push([`${k} skill in:name,description,topics`, 1]);

// Architecture and CAD, also hard to find with general searches.
for (const k of ['floor plan', 'floorplan', 'architecture design building', 'architects', 'bim', 'revit', 'autocad', 'sketchup', 'ifc', 'interior design', 'cad', '户型', '建筑']) queries.push([`${k} skill in:name,description,topics`, 1]);

const fresh = process.argv.includes('--fresh');
const state = !fresh && fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT)) : { done: [], repos: {} };
for (const [q, pages] of queries) for (let page = 1; page <= pages; page++) {
  const key = `${q}#${page}`;
  if (state.done.includes(key)) continue;
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=100&page=${page}`;
  let items;
  for (let attempt = 0; attempt < 6 && !items; attempt++) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'skills-directory', ...(token && { authorization: `Bearer ${token}` }) } });
      if (r.ok) items = (await r.json()).items;
      else {
        const reset = Number(r.headers.get('x-ratelimit-reset')) * 1000 - Date.now();
        await sleep(Math.min(Math.max(reset, 5000), 90000) + 1000);
      }
    } catch { await sleep(5000); }
  }
  if (!items) { console.log('FAILED', key); continue; }
  for (const x of items) {
    const old = state.repos[x.id];
    state.repos[x.id] = {
      name: x.full_name, url: x.html_url, desc: x.description || '', stars: x.stargazers_count, topics: x.topics || [],
      lang: x.language, license: x.license?.spdx_id || null, pushed: x.pushed_at, created: x.created_at,
      fork: x.fork, archived: x.archived, size: x.size, branch: x.default_branch,
      queries: [...new Set([...(old?.queries || []), q])],
    };
  }
  state.done.push(key);
  fs.writeFileSync(OUT, JSON.stringify(state));
  console.log(key, items.length, 'total', Object.keys(state.repos).length);
  await sleep(DELAY);
  if (items.length < 100) break;
}
// Hand-picked repos (e.g. spotted on Instagram): one owner/name per line in data/extra.txt
const extra = new URL('../data/extra.txt', import.meta.url);
const have = new Set(Object.values(state.repos).map(r => r.name.toLowerCase()));
for (const line of fs.existsSync(extra) ? fs.readFileSync(extra, 'utf8').split(/\r?\n/) : []) {
  const name = line.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(name) || have.has(name.toLowerCase())) continue;
  const r = await fetch('https://api.github.com/repos/' + name, { headers: { 'user-agent': 'skills-directory', ...(token && { authorization: `Bearer ${token}` }) } });
  if (!r.ok) { console.log('extra failed', name, r.status); continue; }
  const x = await r.json();
  state.repos[x.id] = { name: x.full_name, url: x.html_url, desc: x.description || '', stars: x.stargazers_count, topics: x.topics || [], lang: x.language, license: x.license?.spdx_id || null, pushed: x.pushed_at, created: x.created_at, fork: x.fork, archived: x.archived, size: x.size, branch: x.default_branch, queries: ['extra'] };
  console.log('extra added', x.full_name);
}
fs.writeFileSync(OUT, JSON.stringify(state));
console.log('DONE', Object.keys(state.repos).length);
