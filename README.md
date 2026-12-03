# ChronoSync AI

A simple meeting coordinator on self-hosted n8n. A message arrives on Gmail or Slack. A local LLM decides only whether it is about a meeting. If not, it is dropped (no reply, nothing stored). If yes, Google Calendar is checked: free and inside working hours means the event is created with a Google Meet link and the sender gets "Booked"; otherwise the sender gets "Sorry, I am not free at that time."

## What is live and what is not

| Part | Status |
|---|---|
| Google Calendar free/busy, event with Meet link, "not free" and ignore branches | Built, tested live against a calendar named "ChronoSync Test" (through the workflow's test webhook) |
| Slack: DM to the bot | Built, tested live by the owner (shown in the demo video) |
| Slack: DMs sent to the owner (workflow replies as the owner) | Built, tested live by the owner (shown in the demo video) |
| Gmail trigger and Gmail reply | Built, credential connected, NOT tested with a real email |
| Discord, WhatsApp | In the original proposal, but dropped: not part of the delivered system |
| Sender allowlist, DRY_RUN switch, rate limit, duplicate protection, alternative-slot negotiation, cancel/reschedule, timezone handling | Not part of this simple version |

## The workflow (`workflows/chronosync-simple.json`)

Gmail Trigger / Slack events (from the Socket Mode bridge) / test webhook -> common message -> local LLM (is it a meeting, start, duration) -> Parse (valid time, Mon to Fri 10:00 to 19:00 IST, not in the past) -> meeting? (no: drop) -> Google Calendar availability -> free: create event with Meet and reply "Booked"; busy or outside hours: reply "not free". Replies go back on the same channel.

Services (`docker-compose.yml`): `n8n` and `slack-bridge`. Ollama runs natively on the host. The bridge connects outbound to Slack (Socket Mode), so no public URL or tunnel is needed.

## Setup from a clean machine

1. Install Docker Desktop, Node 20+ and Ollama. Run `ollama pull qwen3.5:9b` and keep Ollama running.
2. `cp .env.example .env`, set `N8N_ENCRYPTION_KEY` (`openssl rand -hex 32`) and `OWNER_EMAIL`.
3. `docker compose up -d --build`, open http://localhost:5678, create the owner account, then Settings > n8n API > create a key and put it in `.env` as `N8N_API_KEY`.
4. Google: create a Cloud project, enable Google Calendar API and Gmail API, set up the OAuth consent screen (External, Testing, add yourself as a test user; Testing tokens expire after 7 days), create a Web client with redirect `http://localhost:5678/rest/oauth2-credential/callback`. In n8n create a Google Calendar OAuth2 credential and a Gmail OAuth2 credential (paste client id and secret yourself, sign in). In Google Calendar create a calendar named `ChronoSync Test`.
5. Copy `config/credential-ids.example.json` to `config/credential-ids.json` and fill it: `{"googleCalendarOAuth2Api":"<credential id>","gmailOAuth2":"<credential id>","calendar_id":"<ChronoSync Test calendar id>"}`. The credential id is the last part of the credential URL in n8n; the calendar id is under the calendar's settings, Integrate calendar.
6. `node scripts/build-simple.mjs && node scripts/deploy-simple.mjs` builds, imports and publishes the workflow through the n8n API.
7. Slack (optional): create a Slack app with Socket Mode on; bot scopes `chat:write`, `im:history`, `app_mentions:read`; bot events `message.im`, `app_mention`; for DMs sent to you add user scopes `im:history`, `chat:write` and the user event `message.im`; create an app-level token with `connections:write`. Put `SLACK_BOT_TOKEN`, `SLACK_USER_TOKEN`, `SLACK_APP_TOKEN`, `SLACK_BOT_USER_ID`, `OWNER_SLACK_USER_ID` in `.env` and run `docker compose up -d`.

## Importing the exported workflow instead

`workflows/chronosync-simple.json` is the n8n export (credential IDs and the calendar ID are placeholders). In n8n choose Import from file, attach your own Google Calendar and Gmail credentials to the four Google nodes, set the calendar in the two Google Calendar nodes, and publish. The `$env` values it reads (`OLLAMA_*`, `OWNER_EMAIL`, `SLACK_*`) come from `.env` through docker compose.

## Tests

```
node tests/simple-eval.mjs      # 42 messages through the real workflow, real model, real calendar
```
Raw results: `tests/results/simple-raw.csv`, `simple-raw.json`, `simple-summary.json`, and `simple-run1-before-fix-*` (first run). The test creates real events on the ChronoSync Test calendar and assumes it is run on 3 Dec 2026 (messages use explicit dates).

## Dependency versions

n8n 3.4.2 (Docker image `n8nio/n8n:3.4.2`), @slack/socket-mode 2.0.5 (bridge, Node 24 image), Ollama 0.40.16 with model qwen3.5:9b, Node 24, Luxon (inside n8n), Docker Desktop 4.54.0.
