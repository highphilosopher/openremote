const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const ROOT = __dirname;
const CONFIG_FILE = path.join(ROOT, 'config.json');

// Default configuration
const DEFAULT_CONFIG = {
  obsHost: '127.0.0.1',
  obsPort: 4455,
  obsPassword: '',
  openlpHost: '127.0.0.1',
  openlpPort: 4316,
  openlpUser: '',
  openlpPass: '',
  mapping_song: '',
  mapping_scripture: '',
  mapping_message: '',
  mapping_prayer: '',
  map_keywords: []
};

// Load or create config
function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    }
  } catch (err) {
    console.warn('Failed to read config.json, using defaults:', err.message);
  }
  return { ...DEFAULT_CONFIG };
}

function saveConfig(config) {
  if (!Array.isArray(config.map_keywords)) config.map_keywords = [];
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
}

// Initialize config file if it doesn't exist
if (!fs.existsSync(CONFIG_FILE)) {
  saveConfig(DEFAULT_CONFIG);
  console.log('Created config.json with default settings.');
}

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
  // API: GET/POST /api/config — load or save settings
  if (req.url === '/api/config') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET') {
      const config = loadConfig();
      const body = JSON.stringify(config);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(body);
      return;
    }

    if (req.method === 'POST') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', () => {
        try {
          const newConfig = { ...loadConfig(), ...JSON.parse(body) };
          saveConfig(newConfig);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
      return;
    }
  }

  // API: GET /api/status — returns current connection status
  if (req.url === '/api/status' && req.method === 'GET') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      obs: 'disconnected',
      openlp: 'disconnected',
      timestamp: Date.now()
    }));
    return;
  }

  // API: POST /api/connect/obs — initiate OBS connection from server
  if (req.url === '/api/connect/obs' && req.method === 'POST') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { obsHost, obsPort, obsPassword } = JSON.parse(body);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, message: 'Config saved, client will connect' }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // Redirect / to /index.html
  if (req.url === '/') {
    res.writeHead(302, { Location: '/index.html' });
    res.end();
    return;
  }

  // Serve static files
  let filePath = path.join(ROOT, req.url);
  const ext = path.extname(filePath).toLowerCase();

  if (!ext || !extMap[ext]) {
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
  console.log(`\n  Service Control\n  http://127.0.0.1:${PORT}\n  Settings: ${CONFIG_FILE}\n\n  Press Ctrl+C to stop\n`);
});
