# claude-lametric

Pushes your Claude usage stats to a **LaMetric Time** device using the **My Data DIY** app in **HTTP Push** mode. Your machine reads your Claude usage and POSTs it to your device's local push URL on an interval — nothing needs to listen for inbound connections.

## What it displays

| Frame | Content |
|---|---|
| 1 | Session usage as a goal progress bar (0–100%), branded with the Claude icon |
| 2 | Time until the session resets (e.g. "2h 14m") |
| 3 | Weekly usage % — if available (e.g. "W 72%") |

## How usage auth works

The app reads your Claude usage via the first method that succeeds:

| Priority | Method | Requires |
|---|---|---|
| 1 | OAuth API | Claude Code credentials (`~/.claude/.credentials.json` or macOS Keychain) |
| 2 | CLI `/usage` | `claude` CLI on PATH (driven via a PTY) |
| 3 | Web cookie | claude.ai `sessionKey` cookie in Chrome/Firefox |

Force one with `AUTH_METHOD=oauth|cli|cookie` (default `auto`). Your credentials never leave your machine.

## How device auth works

The push URL points at your device's **local API**, e.g.
`http://192.168.x.x:8080/api/v2/widget/update/com.lametric.diy.devwidget/<widget-id>`.
That API requires **HTTP Basic auth** — username `dev`, password = your **device API key** — so you must set `LAMETRIC_API_KEY`. The widget ID in the URL is not a credential.

## Requirements

- Node.js 18+
- LaMetric Time device on your local network with the **My Data DIY** app installed
- One of the three usage-auth methods above

## Setup

1. Install **My Data DIY** from the LaMetric Market; set its data type to **HTTP Push** and copy the **push URL**.
2. Get your **device API key**: LaMetric app → **Device → Settings → Device API Key**.
3. Configure:
   ```bash
   npm install
   cp .env.example .env
   # edit .env: set PUSH_URL and LAMETRIC_API_KEY
   ```
4. Run:
   ```bash
   npm run dev                  # development (tsx, no build, reloads on change)
   # or, for production:
   npm run build && npm start
   ```

## Development

```bash
npm run dev        # run with tsx (no build)
npm test           # run the Vitest suite
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm run build      # compile to dist/
npm start          # run the compiled build (dist/bin/cli.js)
```

## Project structure

```
src/
  config/    env loading + validation
  domain/    types + usage normalization
  usage/     UsageProvider strategy + oauth/cookie/cli providers + resolver
  lametric/  frame builder + push client + icons
  shared/    logger, ansi helpers
  app/       Runner orchestrator
bin/cli.ts   composition root (wires everything together)
```

## Configuration

| Variable | Required | Description |
|---|---|---|
| `PUSH_URL` | yes | The My Data DIY HTTP Push URL (local device API) |
| `LAMETRIC_API_KEY` | yes (local) | Device API key; sent as Basic auth `dev:<key>` |
| `PUSH_TOKEN` | no | Legacy cloud push access token (sent as `X-Access-Token`) |
| `INTERVAL_SEC` | no (default 60) | Refresh interval in seconds |
| `AUTH_METHOD` | no (default auto) | `auto` \| `oauth` \| `cookie` \| `cli` |

## Run in the background (macOS launchd)

Create `~/Library/LaunchAgents/com.claude-lametric.plist` pointing at the built entrypoint:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.claude-lametric</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/local/bin/node</string>
    <string>/path/to/claude-lametric/dist/bin/cli.js</string>
  </array>
  <key>WorkingDirectory</key><string>/path/to/claude-lametric</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/tmp/claude-lametric.log</string>
  <key>StandardErrorPath</key><string>/tmp/claude-lametric.err</string>
</dict>
</plist>
```

Then `launchctl load ~/Library/LaunchAgents/com.claude-lametric.plist` (run `npm run build` first).

## License

MIT
