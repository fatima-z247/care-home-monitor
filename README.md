# Care Home Monitor

A responsive care-home monitoring dashboard for the Stage 1 scenario. It displays resident status, reported wearable positions, room sensor readings, medication records and unacknowledged alerts.

## Public website

**Azure App Service:** The deployment workflow targets the Azure Web App named `AmoraNest`. Confirm the exact public hostname in Azure Portal → App Services → AmoraNest → Overview → Default domain, then replace this line with that URL.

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

Configure the challenge device feed to send its messages to:

```
https://YOUR-PUBLIC-HOSTNAME/api/feed
```

The server also exposes `GET /api/state` for the dashboard and `POST /api/ack` to acknowledge an alert. The dashboard considers the feed stale after 20 seconds without device data.

## Deploy to Azure

The GitHub Actions workflow at `.github/workflows/main_amoranest.yml` builds/tests the Node.js app and deploys it to the Azure Web App `AmoraNest` when changes are pushed to `main`.

Required Azure deployment secrets are configured in GitHub repository settings. Do not put credentials, tokens or private feed keys in source files.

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

## Tools used

- GitHub and GitHub Actions
- Microsoft Azure App Service
- Node.js built-in HTTP server and test runner
- ChatGPT (GPT-6) for the dashboard redesign
- Earlier project work recorded in the original README (Claude / Claude Sonnet 5.5)

## Stage 1 submission reminders

- Add the exact public website URL above after confirming the Azure default domain.
- Add the required project chat exports to `agent-sessions/`, removing all credentials and tokens first.
- Keep the full Git history and deployment workflow in this repository.
