# Service Control

A touchscreen-friendly web interface for controlling **OBS Studio** and **OpenLP** during church services — all from one page.

## Features

- **OBS Scene Switching** — Big buttons for every scene, with the current scene highlighted
- **OpenLP Slide & Service Navigation** — Next/previous slide and service item buttons, clickable service item list
- **Output Controls** — Start/stop streaming and recording in OBS from the interface
- **Audio Muting** — Mute/unmute OBS audio sources directly
- **Auto-Scene Mapping** — When OpenLP shows a slide matching a keyword or type, automatically switch the corresponding OBS scene
- **Display Controls** — Blank, show, or hide the OpenLP projection screen

## Setup

### 1. Enable OBS WebSocket

1. In OBS Studio, go to **Tools → WebSocket Server Settings**
2. Check **Enable WebSocket Server**
3. Set a password (remember it — you'll enter it in Settings)
4. Note the port (default: `4455`)

### 2. Enable OpenLP Remote Interface

1. In OpenLP, go to **Settings → Remote Interface**
2. Check **Enable Remote Interface**
3. Note the port (default: `4316`)
4. (Optional) Set a username/password for API authentication

### 3. Host the App

Choose one of these options:

**Option A — Quick server (recommended)**

Make sure you have Node.js installed, then either:

```
node server.js
```

or double-click `start.bat`. This serves the app on `http://127.0.0.1:8080` with no dependencies to install.

**Option B — Any static web server**

```
python -m http.server 8080
# or
npx serve . 8080
# or drop into IIS / Apache / nginx
```

**Option C — Open it directly**

Double-click `index.html` in File Explorer. Works fine on the machine itself but won't be reachable from other devices on the network.

### 4. Configure

Settings are saved server-side in `config.json` — any browser that opens the page gets the same settings and auto-connects.

1. Open the ⚙ Settings tab
2. Enter the OBS and OpenLP host/port/password
3. Click **Save Settings** — this writes to `config.json` on the server
4. The app auto-connects to both services (green dots appear in the status bar)
5. Set up scene mappings:
   - **Category mappings** match OpenLP slide types (e.g., "BibleSong" → OBS scene "Worship")
   - **Keyword mappings** match any slide whose title contains your keyword (e.g., "Prayer" → OBS scene "Prayer Time")
6. Any user opening the page in any browser will see the same settings and auto-connect

You can also edit `config.json` directly on the server. Changes take effect on the next page load.

## File Structure

```
index.html              # Main page (self-contained)
server.js               # Node.js static server (built-in, no npm install)
start.bat               # Double-click to start on http://127.0.0.1:8080
config.json             # Server-side settings (OBS/OpenLP host, port, password, mappings)
css/style.css           # Styles
js/app.js               # Application logic
js/obs-websocket-js.js  # OBS WebSocket client (bundled from CDN)
README.md               # Setup instructions
```

## How Auto-Scene Mapping Works

When OpenLP changes a slide, the app checks the slide's type and title against your mappings:

1. **Category match** — If the OpenLP slide type contains "BibleSong", "Hymn", "Scripture", etc., it switches to the mapped OBS scene
2. **Keyword match** — If the slide title contains a keyword you've configured, it switches to that scene

Leave a field blank to disable that mapping.

## Connection

The app connects to both services every time the page loads (or when you click Connect):

- **OBS**: WebSocket on port 4455 (default)
- **OpenLP**: HTTP REST API on port 4316 (default), polling every 2.5 seconds

Settings are saved in your browser's localStorage and persist across sessions.
