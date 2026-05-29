# Claude LaMetric

Pushes your Claude usage stats to a **LaMetric Time** device using the **My Data DIY** app in **HTTP Push** mode. Your machine reads your Claude usage and POSTs it to your device's local push URL on an interval — nothing needs to listen for inbound connections.

<p align="center">
  <img src="assets/lametric-claude.png" alt="Claude usage on a LaMetric Time device: session percentage with a progress bar, and the time until reset" width="600">
</p>

## What it displays

| Frame | Content |
| --- | --- |
| 1 | Session usage as a goal progress bar (0–100%), branded with the Claude icon |
| 2 | Time until the session resets (e.g. "3h 26m") |

_Pictured above: frame 1 (top) and frame 2 (bottom) cycling on the device._

## How usage auth works

The app reads your Claude usage via the first method that succeeds:

| Priority | Method | Requires |
| --- | --- | --- |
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

### 1. Configure the LaMetric device (in the LaMetric phone app)

1. Open the **LaMetric** app on your phone (your device must already be set up and on your Wi-Fi).
2. Go to the **LaMetric Market**, search for **My Data DIY**, and install it to your device.
3. Tap the **My Data DIY** app in your device's app list, then open its settings.
4. Set the communication type to **Push** (HTTP Push) — **not** Poll.
5. Copy the **push URL** it shows. It looks like:

   ``` url
   http://192.168.x.x:8080/api/v2/widget/update/com.lametric.diy.devwidget/<widget-id>
   ```

   It contains your device's **local IP**, so the machine running this app must be on the **same network** as the device.
6. Get your **device API key**: in the phone app go to **Device → Settings → Device API Key**. Long-press to copy it; tap **Generate API Key** if one doesn't exist yet.

### 2. Configure the app (on your machine)

```bash
git clone <repo-url>
cd claude-lametric
npm install
cp .env.example .env
```

Edit `.env`:

- `PUSH_URL` — the push URL from step 1.5
- `LAMETRIC_API_KEY` — the device API key from step 1.6
- *(optional)* `INTERVAL_SEC`, `AUTH_METHOD` (see [Configuration](#configuration))

### 3. Run

```bash
npm run dev                  # development (tsx, no build, reloads on change)
# or, for production:
npm run build && npm start
```

On success you'll see logs like:

``` txt
[app] claude-lametric starting (push every 300s)
[usage] session 34% | reset 2h 14m
[push] ✓ Sent frames to LaMetric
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

``` txt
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
| --- | --- | --- |
| `PUSH_URL` | yes | The My Data DIY HTTP Push URL (local device API) |
| `LAMETRIC_API_KEY` | yes (local) | Device API key; sent as Basic auth `dev:<key>` |
| `PUSH_TOKEN` | no | Legacy cloud push access token (sent as `X-Access-Token`) |
| `INTERVAL_SEC` | no (default 300) | Refresh interval in seconds. **300 (5 min) is recommended** — see note below. |
| `AUTH_METHOD` | no (default auto) | `auto` \| `oauth` \| `cookie` \| `cli` |
| `SINGLE_FRAME` | no (default false) | `true`/`1` pushes only the session-usage frame (no reset frame), so the device shows one static frame instead of auto-cycling |

> **Pick a sane interval.** The Claude usage endpoint rate-limits frequent polling, so short intervals (like 60s) can trigger `429 Too Many Requests` after a few minutes. Use **`INTERVAL_SEC=300`** (5 minutes). The numbers track a 5-hour session window and a 7-day week, so polling more often adds no real freshness.

## Run in the background

Build first (`npm run build`), then keep the compiled app running.

### macOS (launchd)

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

Then `launchctl load ~/Library/LaunchAgents/com.claude-lametric.plist`.

### Linux

Quick background run:

```bash
npm run build
nohup npm start > ~/claude-lametric.log 2>&1 &
```

For a managed service, wrap `node /path/to/claude-lametric/dist/bin/cli.js` in a systemd **user** service.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Push URL returned 401: ... Authorization is required` | `LAMETRIC_API_KEY` is missing or wrong. Re-copy it from the LaMetric app (**Device → Settings → Device API Key**). |
| `Local device PUSH_URL requires LAMETRIC_API_KEY` (on startup) | Set `LAMETRIC_API_KEY` in `.env`. |
| `All auth methods failed` | No Claude usage source worked. Ensure at least one: `~/.claude/.credentials.json` exists (run `claude` once), you're logged into claude.ai in Chrome/Firefox, or `claude` is on your `PATH`. Or force one with `AUTH_METHOD`. |
| Connection refused / timeout when pushing | The device's IP likely changed, or your machine isn't on the same network. Re-copy the push URL from the My Data DIY app. |
| macOS + Chrome cookies don't work | Chrome encrypts cookies with the Keychain on macOS. Use `AUTH_METHOD=oauth` or `AUTH_METHOD=cli`, or log in via Firefox. |
| Nothing appears on the device | Confirm My Data DIY is set to **HTTP Push** (not Poll) and that the app is in the device's app loop. |
| `429 Too Many Requests` (after a few minutes) | You're polling the Claude usage endpoint too often. Raise `INTERVAL_SEC` to `300` (5 min). |

## License

MIT
