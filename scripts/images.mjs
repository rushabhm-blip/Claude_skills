// Finds one example image per listed repo, taken from its own README.
// Only GitHub-hosted images are considered; they are linked, not copied.
import fs from 'node:fs';
const F = new URL('../data/images.json', import.meta.url);
const repos = JSON.parse(fs.readFileSync(new URL('../site/repos.json', import.meta.url))).repos;
const out = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : {};
const HOST = /^(raw\.githubusercontent\.com|github\.com|user-images\.githubusercontent\.com|[\w-]+\.github\.io)$/;
const BAD = /badge|shield|star-history|trendshift|visitor|contrib|avatar|sponsor|donat|coffee|wechat|weixin|qr[-_ ]?code|\bqr\b|discord|telegram|favicon|\/actions\/|alipay|reward/i;
const GOOD = /demo|example|sample|screenshot|screen|preview|output|showcase|result|gallery|usage|before|after|render|case/i;
const MEH = /logo|icon|banner|header|cover|hero|architecture|flow|social/i;
const get = (u, h = {}) => fetch(u, { headers: { 'user-agent': 'skills-directory', ...h }, signal: AbortSignal.timeout(12000) });

function size(b) { // width/height from the first bytes
  if (b.length < 30) return;
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString('latin1', 0, 3) === 'GIF') return [b.readUInt16LE(6), b.readUInt16LE(8)];
  if (b.toString('latin1', 8, 12) === 'WEBP') {
    const k = b.toString('latin1', 12, 16);
    if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (k === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1];
  }
  if (b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  const s = b.toString('utf8'), v = s.match(/<svg[^>]*viewBox=["'][\d.-]+[ ,]+[\d.-]+[ ,]+([\d.]+)[ ,]+([\d.]+)/);
  if (v) return [+v[1], +v[2]];
}
async function find(r) {
  let md;
  for (const n of ['README.md', 'readme.md', 'Readme.md']) { const x = await get(`https://raw.githubusercontent.com/${r.n}/HEAD/${n}`); if (x.ok) { md = await x.text(); break; } if (x.status !== 404) throw Error('http ' + x.status); }
  if (!md) return null;
  const c = [];
  for (const m of md.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)[^)]*\)|<img\b[^>]*>/gi)) {
    const tag = m[2] ? null : m[0];
    const src = m[2] || tag.match(/src=["']([^"']+)/i)?.[1], alt = m[1] || tag?.match(/alt=["']([^"']*)/i)?.[1] || '';
    if (!src) continue;
    let u; try { u = new URL(src.replace(/&amp;/g, '&').replace(/^\//, './'), `https://raw.githubusercontent.com/${r.n}/HEAD/`); } catch { continue; }
    const g = u.hostname === 'github.com' && u.pathname.match(/^\/([^/]+\/[^/]+)\/(?:blob|raw)\/(.+)/);
    if (g) u = new URL(`https://raw.githubusercontent.com/${g[1]}/${g[2]}`);
    if (u.protocol !== 'https:' || !HOST.test(u.hostname) || (u.hostname === 'github.com' && !u.pathname.startsWith('/user-attachments/'))) continue;
    const t = alt + ' ' + decodeURI(u.pathname.split('/').slice(3).join('/'));
    if (BAD.test(t)) continue;
    c.push([(GOOD.test(t) ? 3 : 0) - (MEH.test(t) ? 2 : 0) - c.length * .15, u.href, alt]);
  }
  for (const [, u, alt] of c.sort((a, b) => b[0] - a[0]).slice(0, 6)) try {
    const x = await get(u, { range: 'bytes=0-65535' });
    if (!x.ok || !/^image\//.test(x.headers.get('content-type') || '')) { x.body?.cancel(); continue; }
    const total = +(x.headers.get('content-range')?.split('/')[1] || x.headers.get('content-length') || 0);
    if (total > 5e6) { x.body?.cancel(); continue; }
    const d = size(Buffer.from(await x.arrayBuffer()));
    if (!d || d[0] < 320 || d[1] < 160 || d[0] / d[1] > 3.2 || d[0] / d[1] < .4) continue;
    return { u, a: alt.slice(0, 120), w: Math.round(d[0]), h: Math.round(d[1]) };
  } catch {}
  return null;
}
const q = repos.filter(r => !(r.n in out)); let err = 0; const total = q.length;
await Promise.all(Array.from({ length: 16 }, async () => { for (let r; r = q.shift();) try { out[r.n] = await find(r); } catch { err++; } }));
fs.writeFileSync(F, JSON.stringify(out));
console.log('looked at', total, 'errors', err, '| with image', repos.filter(r => out[r.n]).length, 'of', repos.length);
