# Code0 prompts

Prompts used with the Code0 VS Code extension. Claude (Anthropic) helped me draft them so each
task fits in a few requests (the free OpenRouter tier allows 50 requests a day).
Start a new Code0 chat for each prompt. Results and what I verified are in docs/code0-log.md.

Guard line added to every prompt after attempt 1 (Code0 created files outside server/src and
overwrote package.json):
"Never modify package.json. Do not run terminal commands and do not ask me questions."

## Attempt 1 (18 Dec): first backend prompt
A broad "build the backend" prompt with no file limits. Result: see log entry 1.

## Prompt 1 (19 Dec): Deployments feature
```
Only edit files inside server/src. Never modify package.json. Do not create files outside
server/src. Do not run terminal commands and do not ask me questions; make all changes in one go.
Read PROJECT_RULES.md and follow the patterns already in server/src
(routes -> controllers -> services -> models, Zod schemas in validators/,
validate middleware, AppError for errors, ES modules).

Add a Deployments feature:
1. server/src/models/Deployment.js: service (string, required, trimmed),
   version (required), author (required), description (optional, max 1000),
   deployedAt (Date, required). Timestamps on. Index on { service: 1, deployedAt: -1 }.
2. server/src/validators/deployment.validators.js: z.strictObject body for
   create (service/version/author 1-100 chars trimmed, description optional
   max 1000, deployedAt optional ISO datetime, default now). Query schema for
   list: optional service, page (default 1), limit (default 20, max 100).
3. server/src/services/deployment.service.js: createDeployment and
   listDeployments (newest deployedAt first, returns
   { items, page, limit, total, totalPages } like listIncidents).
   Also export findRelatedDeployments(service, firstAlertAt): same service
   (exact match, case-insensitive, escape regex characters), deployedAt between
   firstAlertAt minus 60 minutes and firstAlertAt (inclusive), newest first.
4. Controller + server/src/routes/deployment.routes.js: POST /api/deployments
   (201) and GET /api/deployments. Register the router in server/src/app.js.
5. In server/src/services/incident.service.js getIncidentById, add
   relatedDeployments using findRelatedDeployments.
No new libraries. At the end, list every file you changed and explain why.
```

## Prompt 2 (19 Dec): Review and bug hunt (read-only)
```
Review only the files listed below. Do NOT edit any file, do not run terminal commands,
do not ask me questions, and do not read any other files.
server/src/services/alert.service.js
server/src/services/incident.service.js
server/src/services/analysis.service.js
server/src/services/llm.service.js
server/src/services/deployment.service.js
server/src/middleware/errorHandler.js
client/src/useApi.js
Look only for real problems: bugs, race conditions, missing validation, wrong HTTP status
codes, NoSQL or regex injection, secrets that could leak, and prompt injection in the AI
analysis. Give one numbered list, most serious first, at most 8 findings. For each: file and
line, what is wrong, a concrete example of how it fails, and a suggested fix.
No style comments. If you are not sure about a finding, say so.
```
