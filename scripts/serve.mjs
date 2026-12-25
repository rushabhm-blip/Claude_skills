import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../site/', import.meta.url)), types = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8' };
http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return s.writeHead(404).end('Not found');
  s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(s);
}).listen(4173, '127.0.0.1', () => console.log('http://localhost:4173'));
