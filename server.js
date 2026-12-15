#!/usr/bin/env node
// QR code generator for Node.js console output (uses half-block chars for square modules)
function generateQRCodeAscii(text) {
  try {
    const fs = require('fs');
    const path = require('path');
    
    const libPath = path.join(__dirname, 'js', 'qrcode-generator.js');
    if (fs.existsSync(libPath)) {
      const libContent = fs.readFileSync(libPath, 'utf8');
      eval(libContent);
      
      if (typeof qrcode !== 'undefined') {
        const qr = qrcode(0, 'M');
        qr.addData(text);
        qr.make();
        
        const moduleCount = qr.getModuleCount();
        let ascii = '';
        // Pair rows: each terminal row represents 2 QR modules
        // Top dark + bottom dark = █
        // Top dark + bottom light = ▀
        // Top light + bottom dark = ▄
        // Both light = space
        for (let row = 0; row < moduleCount; row += 2) {
          for (let col = 0; col < moduleCount; col++) {
            const topDark = qr.isDark(row, col);
            const bottomDark = row + 1 < moduleCount ? qr.isDark(row + 1, col) : false;
            if (topDark && bottomDark) ascii += '█';
            else if (topDark && !bottomDark) ascii += '▀';
            else if (!topDark && bottomDark) ascii += '▄';
            else ascii += ' ';
          }
          ascii += '\n';
        }
        return ascii;
      }
    }
  } catch (e) {
    console.error('QR code generation failed:', e.message);
  }
  
  return 'QR generation failed';
}


const http = require('http');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PORT = 8080;
const ROOT = __dirname;
const CONFIG_FILE = path.join(ROOT, 'config.json');

// Detect the real LAN IP on every startup
let localIP;
try {
  const output = execSync('ipconfig', { encoding: 'utf8' });
  
  // Strategy: Find the adapter that has a "Default Gateway" and is not virtual
  const lines = output.split('\n');
  let currentAdapter = '';
  let currentIPv4 = '';
  let hasGateway = false;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Check if this line indicates a new adapter section
    if (line.includes('Ethernet') || line.includes('Wi-Fi') || line.includes('Adapter')) {
      currentAdapter = line;
      currentIPv4 = '';
      hasGateway = false;
      continue;
    }
    
    // Check for IPv4
    if (line.includes('IPv4')) {
      const parts = line.split(':');
      currentIPv4 = parts[parts.length - 1].trim();
      continue;
    }
    
    // Check for Default Gateway (indicates a real network)
    if (line.includes('Default Gateway')) {
      hasGateway = true;
      continue;
    }
    
    // Check if we hit a blank line (new section starting)
    if (line.trim() === '' && currentIPv4) {
      // Skip link-local, loopback, and known virtual adapters
      if (currentIPv4 !== '127.0.0.1' && 
          !currentIPv4.startsWith('169.254') && 
          !currentIPv4.startsWith('172.28.') &&  // Hyper-V host only
          !currentIPv4.startsWith('172.17.') &&  // Docker
          !currentIPv4.startsWith('192.168.56') && // VirtualBox
          !currentIPv4.startsWith('10.0.75') &&   // WSL
          !currentIPv4.startsWith('10.0.0.')) {    // Common VM range
      
        // Prefer physical adapters (Ethernet/Wi-Fi) over virtual
        if (currentAdapter.includes('Ethernet') || currentAdapter.includes('Wi-Fi')) {
          localIP = currentIPv4;
          break;
        } else if (!localIP) {
          // Fallback to any adapter with gateway
          localIP = currentIPv4;
        }
      }
    }
  }
  
  // If still no IP, try the last found IPv4 with gateway
  if (!localIP) {
    currentAdapter = '';
    currentIPv4 = '';
    hasGateway = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      if (line.includes('Ethernet') || line.includes('Wi-Fi') || line.includes('Adapter')) {
        currentAdapter = line;
        currentIPv4 = '';
        hasGateway = false;
        continue;
      }
      
      if (line.includes('IPv4')) {
        const parts = line.split(':');
        currentIPv4 = parts[parts.length - 1].trim();
        continue;
      }
      
      if (line.includes('Default Gateway')) {
        hasGateway = true;
        continue;
      }
      
      if (line.trim() === '' && currentIPv4 && hasGateway) {
        if (currentIPv4 !== '127.0.0.1' && 
            !currentIPv4.startsWith('169.254')) {
          localIP = currentIPv4;
          break;
        }
      }
    }
  }
} catch (e) {
  // Fallback to Node's os module
  const os = require('os');
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        localIP = iface.address;
        break;
      }
    }
    if (localIP) break;
  }
}
if (!localIP) localIP = '127.0.0.1';

console.log(`\n  Detected LAN IP: ${localIP}\n`);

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
      config.serverIp = localIP;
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

  // /qr — render a real QR code (SVG) for the server URL, scannable on any phone
  if (req.url === '/qr' || req.url === '/qr.html') {
    try {
      const libPath = path.join(__dirname, 'js', 'qrcode-generator.js');
      const libContent = fs.readFileSync(libPath, 'utf8');
      eval(libContent);
      const qr = qrcode(0, 'M');
      qr.addData(`http://${localIP}:${PORT}`);
      qr.make();
      const svg = qr.createSvgTag({ moduleCount: qr.getModuleCount(), cellSize: 10, quietZone: 2, scalable: true });
      const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Open Remote — Scan to Connect</title>
<style>
  body { display: flex; align-items: center; justify-content: center; min-height: 100vh;
         margin: 0; background: #1a1a2e; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
  .card { background: #fff; border-radius: 16px; padding: 32px; text-align: center;
          box-shadow: 0 8px 32px rgba(0,0,0,0.4); }
  h1 { color: #16213e; margin: 0 0 16px; font-size: 22px; }
  p { color: #555; margin: 16px 0 0; font-size: 15px; }
  svg { width: 280px; height: 280px; }
</style>
</head>
<body>
<div class="card">
  <h1>Open Remote</h1>
  ${svg}
  <p>Scan with your phone or tablet<br>to open the control panel</p>
  <p style="font-family:monospace; font-size:13px; color:#333;">http://${localIP}:${PORT}</p>
</div>
</body>
</html>`;
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(html);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('QR generation failed: ' + err.message);
    }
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

server.listen(PORT, '0.0.0.0', () => {
  const qrCodeText = `http://${localIP}:${PORT}`;
  const qrCode = generateQRCodeAscii(qrCodeText);
  const W = 50; // interior box width
  
  const boxTop = `  ╔${'═'.repeat(W)}╗`;
  const boxMid = `  ╠${'═'.repeat(W)}╣`;
  const boxBot = `  ╚${'═'.repeat(W)}╝`;
  const row = (content) => {
    const c = String(content).slice(0, W);
    return `  ║${c.padEnd(W)}║`;
  };
  const blank = row('');
  
  // Pad QR code lines to box width, centered
  const qrLines = qrCode.split('\n').map(line => {
    const pad = W - line.length;
    const left = Math.floor(pad / 2);
    const right = pad - left;
    return ' '.repeat(left) + line + ' '.repeat(right);
  });
  
  console.log([
    boxTop,
    row('            OPEN REMOTE'),
    boxMid,
    blank,
    row(`  Web Interface: http://${localIP}:${PORT}`),
    row(`  OBS WebSocket: ws://${localIP}:4455`),
    row(`  OpenLP Remote: http://${localIP}:4316`),
    blank,
    row('  QR Code:'),
    ...qrLines.map(l => row(l)),
    blank,
    row(`  Scannable QR page: http://${localIP}:${PORT}/qr`),
    boxBot,
    '',
    `  Settings: ${CONFIG_FILE}`,
    '',
    '  Press Ctrl+C to stop',
    ''
  ].join('\n'));
});
