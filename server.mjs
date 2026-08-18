import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { POST } from './app/api/search/route.js';
import { POST as POST_TEMPLATE } from './app/api/template/route.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 4173);
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };

const server = http.createServer(async (request, response) => {
  try {
    if (request.method === 'POST' && (request.url === '/api/search' || request.url === '/api/template')) {
      const chunks = []; for await (const chunk of request) chunks.push(chunk);
      const body = Buffer.concat(chunks);
      const handler = request.url === '/api/template' ? POST_TEMPLATE : POST;
      const result = await handler(new Request(`http://localhost${request.url}`, { method: 'POST', headers: request.headers, body }));
      response.writeHead(result.status, Object.fromEntries(result.headers)); response.end(await result.text()); return;
    }
    if (request.method !== 'GET') { response.writeHead(405); response.end('Method Not Allowed'); return; }
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = normalize(join(root, relative));
    if (!filePath.startsWith(root)) { response.writeHead(403); response.end('Forbidden'); return; }
    const data = await readFile(filePath); response.writeHead(200, { 'content-type': mime[extname(filePath)] || 'application/octet-stream', 'cache-control': 'no-cache' }); response.end(data);
  } catch { response.writeHead(404); response.end('Not Found'); }
});
server.listen(port, () => console.log(`Briefly server running at http://localhost:${port}`));
