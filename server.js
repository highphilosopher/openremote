const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const ROOT = __dirname;

const extMap = {
  '.html': 'text/html',
  '.css':  'text/css',
  '.js':   'text/javascript',
  '.json': 'application/json',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
  '.ttf':  'font/ttf'
};

const server = http.createServer((req, res) => {
  // Redirect / to /index.html
  if (req.url === '/') {
    res.writeHead(302, { Location: '/index.html' });
    res.end();
    return;
  }

  let filePath = path.join(ROOT, req.url);
  const ext = path.extname(filePath).toLowerCase();

  if (!ext || !extMap[ext]) {
    // Try appending .html
    filePath = path.join(ROOT, req.url + '.html');
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': extMap[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  Service Control\n  http://127.0.0.1:${PORT}\n\n  Press Ctrl+C to stop\n`);
});
