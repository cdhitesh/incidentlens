# Code0 log

How I used the Code0 VS Code extension (v2.3.5, free OpenRouter models, 50 requests a day)
while building IncidentLens, what I checked myself, and what happened. The exact prompts are
in [code0-prompts.md](code0-prompts.md).

## 1. First backend prompt: Code0 built a second app next to mine (18 Dec)

**Task:** I asked Code0 to help with the backend setup. The prompt did not limit which files it
could change.

**What Code0 did:**
- Created 9 files outside `server/src` (`server/app.js`, `server/server.js`, `models/`,
  `routes/`, `services/`, ...). That made a second, parallel app with `dotenv`, CORS open to `*`,
  and business logic inside the routes. All three break my project rules.
- Overwrote `server/package.json`. My `test` and `dev` scripts and the Jest config were gone, and
  the versions went back to Express 4, Zod 3 and Mongoose 8.
- The next day, its status report listed its own parallel files as "completed" and said the
  controllers and the health/ready endpoints were "missing". They already existed in `server/src`.

**How it helped:** It generated a full Express structure from one prompt. Its mistakes taught me
to give Code0 exact file limits, which made the next two tasks go well.

**What I verified:** `npm test` failed with "Missing script: test" and `npm run lint` showed 12
errors, all in Code0's files. I compared its status report with the real folders.

**Outcome:** I did not approve its plan. I restored `package.json` (the versions were still
correct in `package-lock.json`), moved the 9 files out of the repo as evidence, and removed an
empty folder it had created by mistake, literally named `{config,models,routes,...}`. Lint was
clean again and all 24 tests passed.

**Lesson:** every later prompt names the exact files Code0 may touch and says "Never modify
package.json. Do not run terminal commands."

## 2. Deployments feature: useful code, but its own summary was not fully true (19 Dec)

**Task:** Prompt 1: add the Deployments API (model, Zod validators, service, controller,
routes) and `relatedDeployments` in the incident detail.

**What Code0 did:** It followed the folder pattern and created the model and validators,
registered the router in `app.js`, and added `relatedDeployments` to `getIncidentById`. It ended
with: "All changes follow the established pattern ... No new libraries were added."

**How it helped:** After reading PROJECT_RULES.md, it followed the existing routes → controllers →
services → models pattern and wired the new feature into the incident detail.

**What went wrong:** I had also asked Claude to build the same step, and both worked on the same
files at the same time. Claude's model and validator files replaced Code0's first versions. Code0's
changes to `app.js` and `incident.service.js` stayed.

**What I verified:**
- ESLint failed: `incident.service.js` had an unused `import { Deployment }` (no-unused-vars).
- `app.js` registered `/api/deployments` twice.
- I added tests for the rules Code0 was asked to follow: the 60-minute window (a deployment at
  exactly 60 minutes is included, at 61 it is not), case-insensitive service names, other
  services excluded, and 400 for a date in the future.

**Outcome:** I fixed both problems and made the two queries in `getIncidentById` run in parallel.
Lint was clean and 38 tests passed.

**Lesson:** an AI's summary of its own work is a claim, not proof. Lint and tests found what
the summary missed. Also: only one AI tool edits the code at a time.

## 3. Read-only review and bug hunt (19 Dec)

**Task:** Prompt 2: review the riskiest files (grouping, status changes, AI analysis, error
handler) and list real problems. No edits allowed.

**How it helped:** It found a real bug that 64 tests had missed: an accepted analysis could be
silently replaced. It also made me check two claims I would otherwise have taken on trust.

**What Code0 found, and what I verified for each finding:**

| # | Code0's finding | Real? | How I checked | What I did |
|---|---|---|---|---|
| 1 | Prompt injection: alert text is sent to the AI, so a crafted alert could steer the `likelyCause` text | **Partly** | The evidence check already rejects invented IDs (a test sends an alert saying "ignore all previous instructions" and passes). But the check cannot prove the wording of `likelyCause` is true. | Documented it as a known limitation. The text is shown as plain text next to its evidence, and a human must accept it. |
| 2 | Analysing again overwrites an **accepted** analysis back to "pending" | **Yes** | Read `analyzeIncident`: nothing checked the old decision. | An accepted analysis is now final: 409 `ANALYSIS_ALREADY_ACCEPTED`, checked before the AI call (no wasted request) and again in the database update (in case someone accepts while the AI is answering). A rejected one can still be replaced. The UI hides "Analyse again" after accept. Added 2 tests. |
| 3 | `errorHandler` returns `details`, which could leak sensitive data | **No** | Searched for every `new AppError(`. Only the validation middleware passes `details`, and it contains only the location, field name and Zod message, never the body or headers. | No change. |
| 4 | `AbortSignal.timeout()` makes fetch fail with `AbortError`, so timeouts are reported as `AI_REQUEST_FAILED` | **No** | Ran an experiment on my Node (v26): `fetch` to a server that never answers, with `AbortSignal.timeout(500)`. It rejected with name **`TimeoutError`**, which is what the code checks. | No change. The test's fake timeout uses the same error name. |

**Outcome:** 1 real bug fixed with tests, 1 limitation documented, 2 false findings rejected with
evidence. Lint clean, 66 tests pass, frontend builds.

**Lesson:** a review from an AI is a list of leads, not facts. Finding 4 sounded convincing, but a
ten-line experiment showed it was wrong.
