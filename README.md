# Care Home Monitor

A responsive care-home monitoring dashboard built for the Stage 1 challenge. It displays resident status, wearable positions, room sensor readings, medication records and unacknowledged alerts.

## Public website

**Live website:** https://amoranest-dfevdpckg3bfcsef.swedencentral-01.azurewebsites.net/

**Device-feed receiving address:** https://amoranest-dfevdpckg3bfcsef.swedencentral-01.azurewebsites.net/api/feed

The receiving address above must be registered in the BCU participant setup portal before the challenge feed will send device messages. A working website deployment does not, by itself, mean the live feed is connected. After registration, verify that real device messages arrive and that the dashboard connection status changes from stale to live.

## Dashboard features

- Overview with connection status, attention summary and recent alerts.
- Floor plan showing rooms A, B and C, corridor and lounge.
- Resident cards with wearable location, bed, door, kettle and pillbox readings.
- Medication schedule status based on the Stage 1 rules.
- Alert centre with a staff acknowledgement action.
- Responsive layout for desktop, tablet and mobile.

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm test
npm start
```

Then open http://localhost:3000.

No third-party npm packages are required.

## Live device feed

Register this exact URL in the BCU participant setup portal:

```
https://amoranest-dfevdpckg3bfcsef.swedencentral-01.azurewebsites.net/api/feed
```

The feed sends JSON HTTP POST messages to this endpoint. The server accepts `state_snapshot`, `state_change`, `fall_detected` and `heartbeat` messages. The server also exposes:

- `GET /api/state` — current dashboard state.
- `POST /api/ack` — acknowledge an alert.

The dashboard considers the feed stale after 20 seconds without device data. Heartbeats do not count as device readings. Do not use sample or manually fabricated messages as evidence of a real live connection.

## Deploy to Azure

The GitHub Actions workflow at `.github/workflows/main_amoranest.yml` builds/tests the Node.js app and deploys it to the Azure Web App `AmoraNest` when changes are pushed to `main`.

Required Azure deployment secrets are configured in GitHub repository settings. Do not put credentials, tokens or private feed keys in source files.

A deployment package is also kept in `care-home-monitor.zip`.

## Alert rules and limitations

- Red: possible fall, resident reported outside, or an unacknowledged critical event.
- Amber: stale or incomplete data, overdue medication, or selected unusual night-time activity.
- Green: no concern detected by the available readings.

**Important:** This is a project prototype, not a certified clinical safety system. It has no staff login and the incoming feed endpoint does not authenticate senders. Do not use it as a substitute for in-person checks, call-bell response, medication administration records or normal care-home escalation procedures.

## Project files

- `server.js` — HTTP server and API routes.
- `rules.js` — feed processing and resident status rules.
- `public/index.html` — dashboard structure.
- `public/assets/app.css` — responsive visual design.
- `public/assets/app.js` — navigation, live refresh, floor plan and alert interactions.
- `test/rules.test.js` — automated rule tests.
- `.github/workflows/main_amoranest.yml` — Azure deployment workflow.
- `care-home-monitor.zip` — deployment package.

## Tools used

- GitHub and GitHub Actions
- Microsoft Azure App Service
- Node.js built-in HTTP server and test runner
- ChatGPT (GPT-6) for code review, guidance and dashboard work
- Earlier project work recorded in the original README (Claude / Claude Sonnet 5.5)

## Stage 1 submission checklist

- [x] Public website URL documented.
- [x] Device-feed receiving URL documented.
- [ ] Register the receiving URL in the BCU participant setup portal.
- [ ] Verify real device messages reach the endpoint and the dashboard reports live data.
- [ ] Add exported project AI conversations to `agent-sessions/`, removing secrets and credentials first. Export conversations from the relevant AI tools; do not create fictional transcripts.
- [x] Include the deployment workflow and a deployment ZIP package.
- [ ] Confirm the ZIP package is current and that deployment/run instructions match it.
- [ ] Check the full Git history and required milestone commit labels.
- [ ] Make the final `[Final]` commit after all required checks and submission files are complete.

The Stage 1 brief also requires `54sun` to have collaborator access if this repository is private.
