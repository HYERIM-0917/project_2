import { POST } from '../app/api/search/route.js';

export default async function search(request, response) {
  const body = await readBody(request);
  const result = await POST(new Request(`https://${request.headers.host || 'localhost'}/api/search`, { method: 'POST', headers: request.headers, body }));
  response.statusCode = result.status;
  result.headers.forEach((value, key) => response.setHeader(key, value));
  response.end(await result.text());
}

async function readBody(request) { const chunks = []; for await (const chunk of request) chunks.push(chunk); return Buffer.concat(chunks); }
