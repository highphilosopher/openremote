# Open Remote — Agent Guide

## Project Overview

Open Remote is a touchscreen-friendly web interface for controlling OBS Studio and OpenLP
during church services. It runs as a Node.js server on port 8080 and provides a web UI
for scene switching, slide navigation, streaming/recording controls, and audio muting.

- **Repository:** `highphilosopher/openremote`
- **npm package:** `openremote-control`
- **Winget package:** `highphilosopher.openremote-control` (pending submission)
- **Node.js requirement:** >= 20.0.0

## File Structure

| File | Purpose |
|------|---------|
| `server.js` | Node.js HTTP server, config API, IP detection, QR code console output |
| `index.html` | Main web page (self-contained, no build step) |
| `js/app.js` | Application logic — OBS/OpenLP connections, scene rendering, mappings |
| `js/obs-websocket-js.js` | Bundled OBS WebSocket client (v5.0.8) |
| `js/qrcode-generator.js` | Bundled QR code generator (v1.4.4) |
| `css/style.css` | Dark theme, touch-friendly styles |
| `config.json` | Server-side settings (OBS/OpenLP hosts, ports, passwords, mappings) |
| `start.bat` | Windows double-click launcher |
| `package.json` | npm package config, bin entry, pkg targets |
| `.github/workflows/publish.yml` | npm publish via OIDC trusted publishing |
| `.github/workflows/build.yml` | Standalone binary builds via @yao-pkg/pkg |
| `winget/highphilosopher/.../` | Winget manifest files (for future submission) |

## Publishing a New Version

### npm (automated via GitHub Actions)

Trusted publishing is configured on npm for this repository. No tokens are stored or needed.

**Steps:**
1. Bump the version in `package.json` (e.g., `1.1.0`)
2. Commit and push to GitHub
3. Create a GitHub Release with a tag like `v1.1.0`
4. Both workflows trigger automatically:
   - `publish.yml` → publishes to npm with provenance
   - `build.yml` → builds standalone binaries, uploads as Release assets

**Manual trigger (skip the release step):**
```bash
gh workflow run publish.yml
```

**Check the run:**
```bash
gh run list --workflow publish.yml --limit 1
gh run view <run_id> --log-failed
```

### Standalone Binaries (automated via GitHub Actions)

The `build.yml` workflow uses `@yao-pkg/pkg` to compile the app into a single executable
for four targets: Windows x64, Linux x64, macOS Intel, and macOS Apple Silicon.

**Trigger:** Push a tag matching `v*` (e.g., `v1.1.0`) or create a GitHub Release.

**Output files** (uploaded as GitHub Release assets):
- `openremote-control.exe` (Windows)
- `openremote-control` (Linux)
- `openremote-control` (macOS Intel)
- `openremote-control` (macOS Apple Silicon)

### winget (manual, when ready)

1. Fork `microsoft/winget-pkgs`
2. Copy the manifest from `winget/highphilosopher/openremote-control/1.0.0/` into the
   appropriate directory structure
3. Update the `InstallerSha256` with the real hash from the GitHub Release
4. Run `wingetcreate validate` locally
5. Create a PR — Microsoft reviewers approve (typically a few days)

## Key Conventions

- **Package name:** `openremote-control` (npm, winget, binary name)
- **GitHub repo:** `highphilosopher/openremote` (does NOT change with package name)
- **Server port:** 8080
- **OBS WebSocket port:** 4455
- **OpenLP Remote port:** 4316
- **Server binds to:** `0.0.0.0` (LAN access)

## QR Code Access

The QR code that bootstraps access from a phone is served at `http://IP:8080/qr`.
This endpoint renders a **real SVG QR code** (square modules, always scannable) in a
minimal web page. This is the reliable QR access path.

**Why not a terminal QR code?** Terminal character cells have a ~1:2 aspect ratio (taller
than wide), so any text-based QR code (`█` or `▀`/`▄` half-blocks) renders with distorted,
non-square modules that most phone cameras can't decode. A terminal QR is unreliable.

The server console **still prints** a best-effort ASCII QR (half-block chars) as a bonus,
plus the `/qr` URL for the guaranteed-scannable web page. If the ASCII QR doesn't scan,
open `http://IP:8080/qr` in a browser and scan that.

The QR code library (`js/qrcode-generator.js`) is used in two places:
1. `server.js` → `/qr` endpoint (SVG QR for the web page)
2. `server.js` → console ASCII QR (half-block chars, best-effort)

The Settings tab no longer shows a QR (redundant — if you're in Settings you're already
connected on a device).

## Pitfalls

- **`git push` hangs in this environment** — use the GitHub API (blob → tree → commit →
  ref update) via `gh api` instead.
- **`npm login` session tokens are 2-hour** — for publishing, use `npm publish --otp=CODE`
  or the GitHub Actions trusted publishing (preferred).
- **npm trusted publisher config is 48-hour expiry if unused** — create the config and
  publish within the same day.
- **OneDrive locks the project folder** — can't rename/move it in-place; copy to a new
  name instead.
- **`@yao-pkg/pkg` needs `--no-signature`** on the build command for unsigned binaries.
- **The `bin` field in package.json** was auto-corrected by npm on publish from a string
  to an object. Run `npm pkg fix` if you see the warning again.

## Troubleshooting

- **Port 8080 in use:** A previous `node.exe` is still running. Kill it with:
  `taskkill /F /IM node.exe`
- **OBS WebSocket auth fails:** Verify the password in `config.json` matches the one
  set in OBS Studio (Tools → WebSocket Server Settings)
- **OpenLP not responding:** Verify the Remote Interface is enabled in OpenLP
  (Settings → Remote Interface) and the port is 4316
- **QR code not scanning:** Make sure the device is on the same network. The QR encodes
  the full `http://IP:8080` URL — verify the IP is correct.
