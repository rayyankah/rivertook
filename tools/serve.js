// A tiny local web server: npm start, then open http://localhost:8123
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
const root = join(import.meta.dirname, '..'), types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
createServer(async (q, s) => {
  const f = normalize(join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')));
  try { if (!f.startsWith(root + sep)) throw 0; const b = await readFile(f); s.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(b); } catch { s.writeHead(404); s.end('Not found'); }
}).listen(8123, '127.0.0.1', () => console.log('http://localhost:8123'));
