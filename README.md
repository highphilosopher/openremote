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

### 3. Open the App

Just open `index.html` in a browser on the same machine that runs OpenLP and OBS:

- Double-click `index.html` in File Explorer, or
- Open via: `http://127.0.0.1:4316` (if you host it alongside OpenLP)

**No server needed.** It's a single-page app with no build step.

### 4. Configure

1. Click the ⚙ (Settings) tab
2. Enter the OBS and OpenLP host/port/password
3. Click **Connect** for each service
4. Set up scene mappings:
   - **Category mappings** match OpenLP slide types (e.g., "BibleSong" → OBS scene "Worship")
   - **Keyword mappings** match any slide whose title contains your keyword (e.g., "Prayer" → OBS scene "Prayer Time")
5. Click **Save Settings**

## File Structure

```
index.html          # Main page (single-file app)
css/style.css       # Styles
js/app.js           # Application logic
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
