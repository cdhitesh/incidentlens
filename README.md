# IncidentLens

When a service breaks, monitoring tools send the same alert again and again, and on-call engineers
waste time working out which alerts belong together and what changed. **IncidentLens** groups
duplicate alerts into one incident, shows the deployments made just before it started, and
suggests a likely root cause. Every claim in that suggestion must point to a real alert,
deployment or note, and the backend rejects any AI answer that cites an ID it did not send.

Built with MongoDB, Express, React and Node.js (MERN).

![Incident detail with a root-cause suggestion](docs/screenshots/incident-detail.png)

## Features

- **Alert grouping.** Alerts with the same service and type (ignoring case and extra spaces) join
  one open incident. The count goes up and severity can only rise. This stays correct when two
  identical alerts arrive at the same moment.
- **Status workflow.** Only `open → investigating → resolved`. Any other change returns 409. A new
  alert after "resolved" opens a new incident.
- **Timeline and notes.** Every alert, status change, note and analysis is recorded in order.
- **Deployments.** Record deployments. Each incident lists deployments of the same service in the
  60 minutes before its first alert.
- **Dashboard.** Unresolved incidents by severity, plus the average time to acknowledge and to
  resolve (a MongoDB aggregation).
- **Evidence-checked root cause.** An AI model (any OpenAI-compatible API, such as OpenRouter)
  suggests a cause. The answer is rejected if it is not valid JSON, cites no evidence, or cites
  an unknown ID. In that case, or on an error or a 30-second timeout, a rule-based suggestion is
  used. The engineer accepts or rejects the result. An accepted result is final.
- **Frontend.** Dashboard, filterable and paginated incident list, incident detail, "Send test
  alert" and "Add deployment" forms. Every page has loading, empty and error states, and the
  layout works on phones.

## User workflow

1. **An alert arrives.** A monitoring tool (or "Send test alert") posts it to `POST /api/alerts`.
   It joins the open incident for the same service and type, or opens a new one.
2. **The engineer sees it.** The dashboard shows unresolved incidents by severity. The incident
   list can be filtered by status, severity and service.
3. **The engineer investigates.** On the incident page they click "Start investigating", read
   the timeline and alerts, see deployments of that service from the hour before, and add notes.
4. **The app suggests a cause.** "Suggest root cause" returns a cause with evidence (real
   alert, deployment or note IDs) and next steps. The engineer accepts or rejects it.
5. **The engineer resolves it.** "Mark resolved" closes the incident. The dashboard averages
   update, and a new alert for the same problem opens a fresh incident.

Deployments are recorded on the Deployments page (or by a CI pipeline through
`POST /api/deployments`), so they can be linked to incidents.

## Tech stack

| Part | Technology |
|---|---|
| Backend | Node.js 22+, Express 5, Mongoose 9, Zod 4 (validation), Pino (logs), Helmet |
| Database | MongoDB (Atlas in development, in-memory MongoDB in tests) |
| Frontend | React 19, React Router, Vite |
| Tests | Jest, Supertest, mongodb-memory-server |
| Quality | ESLint, GitHub Actions (lint + tests + build on every push) |

## Architecture

```mermaid
flowchart LR
  UI[React app<br/>client/src] -->|"fetch /api (api.js)"| R[Express routes]
  subgraph Backend [server/src]
    R --> V[Zod validation<br/>middleware]
    V --> C[Controllers]
    C --> S[Services<br/>business logic]
    S --> M[Mongoose models]
    S -->|incident data as JSON| L[llm.service.js]
  end
  M --> DB[(MongoDB)]
  L -->|chat/completions, 30 s timeout| AI[OpenAI-compatible API]
  S -. answer rejected or AI fails .-> RB[Rule-based fallback]
```

Each request goes **routes → validation → controllers → services → models**. Business logic lives
only in services. Errors always use one shape:
`{ "error": { "code", "message", "details" }, "requestId" }`.

### Key design decisions

- **No duplicate incidents under concurrency.** A *partial unique index* on `fingerprint` (only
  where `isOpen: true`) allows one open incident per service and type. If two requests try to
  create it at once, one fails with a duplicate-key error and retries once, so it attaches to the
  incident the other request created. Alerts attach with a single atomic `findOneAndUpdate`.
- **Safe status changes.** The update filter includes the current status, so two people clicking
  at once cannot skip a step. The second request gets 409.
- **The AI cannot invent evidence.** The backend sends only real IDs and checks every
  `evidenceId` against that set. Alert and note text goes in a separate data message, and the
  system prompt says it is untrusted data. Even if an alert says "ignore your instructions", an
  answer citing a fake ID is still rejected (this is tested).
- **Secrets stay on the server.** The AI key is read from `.env`, sent only in the Authorization
  header, and never logged or returned. Logs redact auth headers and cookies.
- **Case-insensitive service matching without regex.** Deployments use a MongoDB *collation*
  (strength 2), and the index has the same collation so queries can use it. The incident
  search does use user text in a regex, so special characters are escaped first.
- **Health vs ready.** `/api/health` says the process is running. `/api/ready` returns 503 until
  the database is connected. The server starts even if MongoDB is down and retries every 5 s.

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Process is running |
| GET | `/api/ready` | 200 if the database is connected, else 503 |
| POST | `/api/alerts` | Send an alert: groups it into an incident (201) |
| GET | `/api/incidents` | List: `status`, `severity`, `service` (search), `page`, `limit` |
| GET | `/api/incidents/:id` | Detail with latest alerts, timeline, related deployments, analysis |
| PATCH | `/api/incidents/:id/status` | `{ "status": "investigating" \| "resolved" }` |
| POST | `/api/incidents/:id/notes` | `{ "text": "..." }` (1-1000 characters) |
| POST | `/api/incidents/:id/analysis` | Create a root-cause suggestion (AI or rule-based) |
| PATCH | `/api/incidents/:id/analysis` | `{ "decision": "accepted" \| "rejected" }` |
| POST | `/api/deployments` | Record a deployment (201) |
| GET | `/api/deployments` | List: `service`, `page`, `limit` |
| GET | `/api/stats` | Dashboard numbers |

Example:

```bash
curl -X POST http://localhost:5000/api/alerts \
  -H "Content-Type: application/json" \
  -d '{"service":"payments-api","type":"high-latency","severity":"high","message":"p99 above 2s"}'
```

## Setup

You need **Node.js 22 or newer** and a MongoDB database (a free MongoDB Atlas cluster works).

```bash
git clone https://github.com/<your-username>/incidentlens.git
cd incidentlens

# Backend
cd server
npm install
cp .env.example .env      # then edit .env (see below)
npm run seed              # optional: demo data (deletes existing data, refuses in production)
npm run dev               # http://localhost:5000

# Frontend (in a second terminal)
cd client
npm install
npm run dev               # http://localhost:5173
```

### Environment variables (`server/.env`)

| Name | Required | Description |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string |
| `CLIENT_ORIGIN` | yes | Frontend URL allowed by CORS, e.g. `http://localhost:5173` |
| `PORT` | no | Default `5000` |
| `NODE_ENV` | no | `development`, `test` or `production` |
| `LOG_LEVEL` | no | Default `info` |
| `LLM_BASE_URL` | no | OpenAI-compatible API, default `https://openrouter.ai/api/v1` |
| `LLM_API_KEY` | no | Leave empty to use only the rule-based suggestion |
| `LLM_MODEL` | no | Model ID, for example one from openrouter.ai/models |

The server checks these at startup and stops with a clear message (names only, never values) if
something is wrong. `.env` is in `.gitignore`.

## Tests

```bash
cd server
npm test       # 66 tests, using an in-memory MongoDB (never the real database)
npm run lint
```

What the tests cover: grouping and severity rules, **simultaneous duplicate alerts**, invalid
input and unknown fields, a new incident after resolve, every allowed and forbidden status change (also two clicks at the same moment),
notes, search with regex characters, pagination, the related-deployment window (including the
exact 60-minute edge), stats with known numbers, the 100 kb body limit, broken JSON, request IDs,
and the AI analysis with a **fake AI**: a valid answer, an invented ID (including a
prompt-injection alert), empty evidence, non-JSON text, a timeout, an HTTP error, and
accept/reject rules. GitHub Actions runs lint and tests for the backend, and lint and build for
the frontend.

## Screenshots

| Dashboard | Incidents |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Incidents](docs/screenshots/incidents.png) |

| Deployments |
|---|
| ![Deployments](docs/screenshots/deployments.png) |

## How I used AI tools

### Code0: 3 development tasks

I used the Code0 VS Code extension for three tasks. Full details are in
[docs/code0-log.md](docs/code0-log.md), and the exact prompts are in
[docs/code0-prompts.md](docs/code0-prompts.md).

| # | Task (type) | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | Backend setup (API creation) | Generated a full Express structure (models, routes, services) from one prompt, and showed me what happens when a prompt has no file limits | `npm test` failed ("Missing script: test") and lint showed 12 errors: it had built a second app outside `server/src` and overwritten `package.json` | Rejected its plan and restored the project. Every later prompt names the exact files it may touch |
| 2 | Deployments feature (API creation, database integration) | Wrote the route registration and added `relatedDeployments` to the incident detail, following my folder pattern | Lint found an unused import, and `app.js` registered the route twice. I added tests for the 60-minute window edge, case-insensitive service names and future dates | Fixed both issues. The feature works and is covered by tests |
| 3 | Review and bug hunt (debugging) | Read the riskiest files and listed 4 possible problems | Checked each one: read the code, searched every error call, and ran a timeout experiment on Node 26 | 1 real bug fixed with 2 new tests (an accepted analysis could be overwritten), 1 limitation documented, 2 claims disproved |

What I learned: Code0 is fast at code that follows an existing pattern, but its summaries of its
own work were not always true. Lint and tests found what its summary missed.

### Claude

**Claude (Anthropic)** helped me plan the project, write most of the code and tests, and draft
this README and the Code0 prompts. I reviewed the code, ran lint and tests after every step, and
I can explain each part.

## Known limitations

- No login or user accounts: anyone who can reach the API can change incidents.
- `POST /api/alerts` has no API key or rate limit, so a real deployment would need both.
- Only the latest analysis is kept. A pending or rejected one is replaced by a new analysis
  (the timeline keeps the history), and an accepted one is final.
- The evidence check proves that the AI cites real items, but it cannot prove that the
  `likelyCause` text is right. A crafted alert message could still steer the wording. That is why
  the text is shown as plain text (never HTML), next to its evidence, and a human must accept it.
- The incident detail shows the latest 50 alerts, and the analysis uses the latest 20.
- Related deployments use a fixed 60-minute window.
- Free AI models can be slow or rate limited (OpenRouter's free tier allows 50 requests a day).
  The rule-based fallback keeps the feature working.
- No frontend unit tests. The frontend is checked by lint, the production build and manual
  testing.
