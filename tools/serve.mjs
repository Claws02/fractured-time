// A tiny local server for playing and testing: node tools/serve.mjs [port]
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, normalize, extname } from 'node:path';
const root = join(import.meta.dirname, '..'), type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const port = +process.argv[2] || 8123;
createServer(async (q, r) => {
  const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try { const b = await readFile(join(root, path.endsWith('/') ? `${path}index.html` : path)); r.writeHead(200, { 'content-type': type[extname(path)] || (path.endsWith('/') ? 'text/html' : 'application/octet-stream'), 'cache-control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/`));
