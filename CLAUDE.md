# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`claude-lametric` reads your Claude usage stats and pushes them to a **LaMetric Time** device (via the "My Data DIY" app in HTTP Push mode) on an interval. TypeScript, ESM, Node 18+.

## Commands

- `npm run dev` — run via `tsx` (no build), reloads on change
- `npm run build` — compile to `dist/` (`tsc`)
- `npm start` — run the compiled build (`dist/bin/cli.js`)
- `npm test` — full Vitest suite
- `npm run test:watch` — Vitest watch mode
- `npx vitest run test/domain/normalise.test.ts` — a single test file
- `npx vitest run -t "overlapping ticks"` — tests matching a name
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` / `npm run format` — ESLint (flat config) / Prettier

**Don't run the app to "verify" a change.** `npm start` launches a forever `setInterval` loop that pushes to a real device, and needs a configured `.env` (else it fails fast at startup). Use the test suite to verify; the core is designed to be tested with fakes.

## Architecture

Two independent concerns, wired together by a single composition root.

**1. Reading Claude usage — Strategy pattern.** `UsageProvider` (`src/usage/usage-provider.ts`) has three implementations in `src/usage/providers/`:
- `oauth` — token from `~/.claude/.credentials.json` or the macOS Keychain → `api.anthropic.com/api/oauth/usage`
- `cli` — drives `claude /usage` in a PTY (node-pty) and scrapes the rendered panel
- `cookie` — reads the claude.ai `sessionKey` from browser sqlite via sql.js

`src/usage/resolver.ts` orders them (`auto` = oauth → cli → cookie), tries each, and falls through on failure (throws "All auth methods failed" if none work). Each provider is a **thin shell over pure, unit-tested helpers** in `src/usage/internal/` (`cli-parser`, `creds`, `browser-cookies`) — put logic in the helpers, keep providers as I/O glue.

**2. Pushing to LaMetric.** `src/lametric/lametric-client.ts` POSTs `{ frames }` to the device's local API with **HTTP Basic auth** (`dev:<LAMETRIC_API_KEY>`). `frame-builder.ts` builds frames from normalized usage; `icons.ts` holds the icon IDs.

`src/domain/` is pure: `types.ts` (shared types) and `normalise.ts` (raw usage → `{ sessionPct, weekPct, resetText }`).

`src/app/runner.ts` is the orchestrator: one `tick()` = resolve usage → `normalise` → `buildFrames` → `client.push`. It has an **overlap guard** (skips a tick while the previous is still running — the PTY path can take ~25s against a 60s+ interval) and swallows tick errors so the loop survives. `start()`/`stop()` own the `setInterval`.

`bin/cli.ts` is the **composition root** — the only place that constructs concretions (config, providers, client, logger) and injects them into `Runner`. Everything else depends on interfaces (`UsageProvider`, `LaMetricClient`, `Logger`), which is what makes the core unit-testable (fakes / a stub `fetch`). Data flow: `bin/cli.ts` → `loadConfig` → build deps → `Runner.start()` → loop.

## Conventions that bite

- **NodeNext modules:** relative imports MUST carry `.js` extensions, even in `.ts` and test files (`import { x } from './foo.js'`). tsconfig is `strict` + `noUncheckedIndexedAccess`, so index/`match()` access needs guards or asserted captures.
- **`LaMetricClient` dual export** (`lametric-client.ts`): an `interface LaMetricClient` (type) and `const LaMetricClient = HttpLaMetricClient` (value) intentionally share a name. `new LaMetricClient(...)` uses the value; `: LaMetricClient` uses the interface. This is valid — don't "fix" it.
- **Fail-fast config** lives in `src/config/env.ts`: missing `PUSH_URL`, invalid `AUTH_METHOD`/`INTERVAL_SEC`, or a local `/api/v2/` URL without `LAMETRIC_API_KEY` throws at startup. Add new validation here, not scattered.
- **`normalise` reset fields** follow the *selected primary window* (five_hour, else seven_day) — not always five_hour. A regression test covers the fallback path; keep that behavior.

## Device / usage gotchas (from README)

- The push URL is the device's **local API** (`http://<ip>:8080/api/v2/widget/update/...`). The widget ID in it is **not** a credential — Basic auth via `LAMETRIC_API_KEY` is required, and a missing/wrong key yields `401 Authorization is required`.
- The Claude usage endpoint **rate-limits frequent polling**; `INTERVAL_SEC` should be `300` (5 min). Values like `60` trigger `429 Too Many Requests` after a few minutes.

## Repo / workflow notes

- **Do NOT add a `Co-Authored-By: Claude` trailer to commits** (project preference). Stage files explicitly by name; commit only when asked.
- `docs/superpowers/` holds the design spec and implementation plan — **gitignored** (local-only context, not tracked). Read it for background; don't commit it.
- `.env*` is blocked by local permission settings — you cannot read `.env`/`.env.example`. Ask the user about their contents instead of reading them.
- This repo is intended to be **public**; keep real device IDs/secrets out of tracked files.
