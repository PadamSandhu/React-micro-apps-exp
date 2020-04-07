const fs = require('fs');
const http = require('http');
const path = require('path');

const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function resolveAssetPath(requestUrl) {
  let cleanPath;
  try {
    cleanPath = decodeURIComponent((requestUrl || '/').split('?')[0]);
  } catch (_err) {
    return null;
  }
  const relative = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  const candidate = path.resolve(DIST_DIR, relative);

  if (!candidate.startsWith(DIST_DIR + path.sep) && candidate !== DIST_DIR) {
    return null;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }
  if (!path.extname(relative)) {
    return path.resolve(DIST_DIR, 'index.html');
  }
  return null;
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  const filePath = resolveAssetPath(req.url);
  if (!filePath || !fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff'
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  fs.createReadStream(filePath).pipe(res);
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    process.stdout.write(`Micro-frontend host listening on http://${HOST}:${PORT}\n`);
  });
}

module.exports = { server, resolveAssetPath };
