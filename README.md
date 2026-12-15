# Open Remote

A touchscreen-friendly web interface for controlling **OBS Studio** and **OpenLP** during church services — all from one page, accessible from any device on the network.

> **Open Remote** is designed for ease of use during live services. Big buttons, clear visual feedback, and automatic connections make it simple for anyone to manage both streaming and presentation controls from a phone, tablet, or laptop.

## Features

### OBS Studio Controls
- **Scene Switching** — Large tap-friendly buttons for every scene, with the currently active scene highlighted in green
- **Streaming & Recording** — One-tap start/stop buttons for both streaming and recording
- **Audio Muting** — Mute and unmute individual audio sources directly from the interface

### OpenLP Controls
- **Slide Navigation** — Next and previous slide buttons
- **Service Navigation** — Move forward and backward through service items
- **Service Item List** — Tap any service item to jump directly to it
- **Display Control** — Show, hide, or blank the projection screen

### Automation
- **Auto-Scene Mapping** — When OpenLP shows a slide matching a configured keyword or type, Open Remote automatically switches to the corresponding OBS scene (e.g., a worship song triggers the worship camera)
- **Auto-Connect** — Connection settings are saved on the server. Anyone opening the page automatically connects to both services — no manual login required

### Remote Access
- **QR Code** — On startup, Open Remote prints a scannable QR code to the console, making it easy to open the control page from your phone or tablet
- **Any Device, Any Browser** — Works on phones, tablets, laptops, and smart TVs running Chrome, Firefox, or Edge
- **Shared Settings** — Every device sees the same configuration, so multiple operators can work from the same machine

## Installation

Open Remote can be installed in several ways, depending on your preference:

### Option 1 — No install (fastest)

Just run it directly with no setup:

```
npx openremote-control
```

This downloads the latest version from [npm](https://www.npmjs.com/package/openremote-control), runs it, and keeps it cached for next time. Zero installation.

### Option 2 — Global install

For repeated use, install globally:

```
npm install -g openremote-control
openremote-control
```

### Option 3 — Download the standalone executable

No Node.js needed. Download a single `.exe` from the [Releases page](https://github.com/highphilosopher/openremote/releases):

1. Go to [Releases](https://github.com/highphilosopher/openremote/releases)
2. Download the latest `openremote-control.exe`
3. Double-click to run

The executable bundles Node.js internally — no installation required.

### Option 4 — Windows Package Manager (winget)

If you have winget (Windows 10/11):

```
winget install OpenRemote
```

*(Winget package coming soon. Until then, use Option 3.)*

### Option 5 — Source (Mac / Linux)

Install Node.js, then run:

**Mac (Homebrew):**
```
brew install node
npm install -g openremote-control
openremote-control
```

**Linux (Ubuntu/Debian):**
```
sudo apt install nodejs npm
npm install -g openremote-control
openremote-control
```

**Linux (Arch):**
```
sudo pacman -S nodejs npm
npm install -g openremote-control
openremote-control
```

## Quick Start

1. **Enable OBS WebSocket**
   - In OBS Studio: **Tools → WebSocket Server Settings**
   - Check **Enable WebSocket Server**
   - Set a password and note the port (default: `4455`)

2. **Enable OpenLP Remote Interface**
   - In OpenLP: **Settings → Remote Interface**
   - Check **Enable Remote Interface**
   - Note the port (default: `4316`)
   - (Optional) Set a username/password for API authentication

3. **Start Open Remote**
   - Make sure [Node.js](https://nodejs.org) is installed on the machine running OBS and OpenLP
   - Double-click `start.bat`, or run `node server.js` in a terminal
   - Open the printed URL in any browser, or scan the QR code with your phone

4. **Connect**
   - Open Remote auto-connects to both services the first time you open the page
   - If a connection fails, open the ⚙ Settings tab, confirm the host/port/password, and click **Save Settings**

## Important: Use Static IP Addresses

Open Remote communicates across your local network using IP addresses. For the most reliable experience, assign **static (fixed) IP addresses** to:

- The computer running Open Remote (and OBS Studio)
- Any computer running OpenLP

With DHCP, IP addresses can change unexpectedly — especially after a router reboot or power outage. A changing IP breaks the connection without warning and requires you to update the settings every time.

### How to set a static IP

**Windows (Open Remote machine):**
1. Open **Settings → Network & Internet → Ethernet** (or Wi-Fi)
2. Click **Edit** next to "IP assignment"
3. Change from *Automatic (DHCP)* to *Manual*
4. Enter your preferred IP address, subnet mask, and gateway

**Windows (OpenLP machine):**
- Same steps as above, but on the computer running OpenLP

**Router-level (recommended):**
- Most routers let you assign a static IP to a device by its MAC address. This is the most reliable method because the router always hands out the same IP regardless of the device's settings.

Once all devices have static IPs, the connection works reliably with no maintenance required.

## How It Works

### Open Remote → OBS Studio

Open Remote connects to OBS Studio via **WebSocket** (built into OBS via the WebSocket Server plugin). This gives full two-way control:

- Switch scenes
- Start/stop streaming and recording
- Mute/unmute audio sources

The connection is automatic and persists across page reloads.

### Open Remote → OpenLP

Open Remote connects to OpenLP via its built-in **HTTP Remote API**. This gives read and write access to:

- Current service items and their slide content
- Slide and service progression
- Projection display control (show/hide/blank)

Open Remote polls OpenLP every 500ms to keep the interface in sync with what's actually being displayed.

### Auto-Scene Mapping

Open Remote bridges the two applications automatically. When OpenLP changes a slide:

1. Open Remote checks the slide's type and title
2. If it matches a configured category (e.g., "BibleSong", "Scripture", "Message", "Prayer") or keyword, Open Remote switches to the corresponding OBS scene
3. This means the correct camera, graphics, and composition appear automatically as the service moves through its order of service

Configure mappings in the ⚙ Settings tab.

## Configuration

All settings are saved on the server in `config.json`, not in any browser's storage. This means:

- Every device that opens the page sees the same settings
- You never need to enter credentials or host addresses on multiple devices
- Changes made on one device immediately apply to all others

### Edit Settings

1. Open the ⚙ Settings tab in any browser connected to Open Remote
2. Update OBS host, port, and password
3. Update OpenLP host, port, username, and password
4. Configure scene mappings:
   - **Category mappings** — match OpenLP slide types (e.g., `BibleSong` → scene "Worship")
   - **Keyword mappings** — match any slide title containing your keyword (e.g., "Announcements" → scene "Announcements")
5. Click **Save Settings**

### Edit `config.json` Directly

You can also edit `config.json` in a text editor. Changes take effect the next time any browser loads the page.

## File Structure

```
index.html              Main page (self-contained, no build step)
server.js               Node.js static server (no npm install required)
start.bat               Double-click to start on http://127.0.0.1:8080
config.json             Server-side settings (OBS/OpenLP hosts, port, password, mappings)
css/style.css           Styles (dark theme, touch-friendly)
js/app.js               Application logic
js/obs-websocket-js.js  OBS WebSocket client (bundled)
js/qrcode-generator.js  QR code generator
README.md               This file
```

## Requirements

- **OBS Studio** with WebSocket Server enabled (port 4455 by default)
- **OpenLP** with Remote Interface enabled (port 4316 by default)
- **Node.js** (any recent version) — only needed for npm installation. The standalone `.exe` from Releases bundles Node.js internally
- **No npm dependencies** — everything is self-contained

## Distribution & Installation

Open Remote supports multiple installation methods:

| Method | What it does | Best for |
|--------|-------------|----------|
| `npx openremote-control` | Runs from npm cache, no install | Quick one-off use |
| `npm install -g openremote-control` | Global install, available everywhere on the machine | Users who run it often |
| GitHub Releases `.exe` | Standalone executable, no Node.js needed | Users without Node.js |
| `winget install OpenRemote` | Windows Package Manager | Managed IT environments |
| `brew install node && npm install -g openremote-control` | Mac/Linux via package manager | Mac and Linux users |

The [GitHub Actions workflow](.github/workflows/build.yml) automatically builds standalone binaries for Windows, macOS (Intel and Apple Silicon), and Linux on every release. These are uploaded as Release assets so anyone can download them without installing anything.

## Troubleshooting

### Can't connect to OBS or OpenLP

- Check that the services are running and their ports are correct
- Verify the firewall allows inbound connections on ports 4455 (OBS) and 4316 (OpenLP)
- If OpenLP requires authentication, confirm the username and password in Settings

### QR code doesn't appear or doesn't scan

- Make sure you're opening the page from a device on the same network as the server
- The QR code shows the LAN IP address of the machine running Open Remote — verify this matches your network

### Open Remote stops working after running for a while

- This was a known issue that has been fixed — the WebSocket connection now properly cleans up listeners on reconnect

### OpenLP slide navigation is slow

- Open Remote polls OpenLP every 500ms. If it still feels sluggish, check your network latency between devices.

### I changed the IP address but nothing works

- Open Remote doesn't track IP changes automatically. If the host IP changes, update it in the ⚙ Settings tab and save.
- The best solution is to assign static IPs (see above) so addresses never change.

## License

This project is open source and available for personal and church use.

## Feedback & Issues

Questions, suggestions, or feature requests? [Open an issue on GitHub](https://github.com/highphilosopher/openremote/issues).
