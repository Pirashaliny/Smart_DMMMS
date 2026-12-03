# MEMORY — SMARTMARK project state

> **Read this first.** It is the single source of truth for "where are we?". Keep it short.
> **Update it in the same commit as any meaningful change** (see AGENTS.md §3).
> Last updated: **2026-11-28**

## 1. What this project is (30 seconds)
**SMARTMARK** (repo `Smart_DMMMS`, owner SMART Pvt Ltd, Sri Lanka) is a sales tool for Sri Lankan small businesses and agencies:
AI writes posts (EN / Tamil / Sinhala / Tanglish / Singlish) → publish to Facebook Page + Instagram with an **"Order on WhatsApp" link carrying a tracking code `#P-XXXX`** → WhatsApp Cloud API webhook turns each message into a **lead** and auto-replies → owner marks the lead **won (LKR value)** → dashboard shows inquiries / orders / rupees **per post**.
Money: done-for-you managed plan (LKR 35k–75k/month) for quick cash + SaaS Starter 3,900 / Business 7,900 / Agency 19,900 LKR, 14-day trial. Details: `docs/PROJECT-SUMMARY.md`, `docs/01-BUSINESS-PLAN.md`.

## 2. Stack and layout
React 18 + Vite + Tailwind (`src/`) · Firebase Auth, Firestore, Storage, Hosting · Cloud Functions Node 22, firebase-functions 6, firebase-admin 13 (modular imports), region **asia-south1** (`functions/src/`) · Meta Graph API · Anthropic API (model `claude-opus-5-5`).
```text
src/            pages/, components/, context/ (Auth, Company), lib/ (firebase, api, constants, hooks, format)
functions/src/  index.js, company.js, ai.js, publisher.js, channels.js, whatsapp.js, plans.js, meta/, lib/
firebase/       firestore.rules, storage.rules, firestore.indexes.json
tests/          rules.test.mjs (44 security cases)
scripts/        set-admin.mjs, init-secrets.mjs, firebase-java21.mjs
docs/           PROJECT-SUMMARY, 01–07 (07 = production setup, step by step)
.github/        workflows/ci.yml (PR checks), workflows/deploy.yml (push to main → Firebase)
```
Data model: everything under `companies/{cid}/…` (members, channels, posts, leads/{phone}/messages, autoReplies, usage/{yyyymm}, notifications, aiLogs). Server-only: `channelSecrets`, `jobs`, `oauthSessions`, `waNumbers`. Access = membership doc `companies/{cid}/members/{uid}` written only by functions. Full design: `docs/03-ARCHITECTURE.md`.

## 3. Environments, config, secrets
| What | Where |
|---|---|
| Firebase project | **`smartmark-lk`** (alias `production` in `.firebaserc`) |
| Live site | https://smartmark-lk.web.app |
| Web config (public) | `.env.production` (committed) |
| Function settings (not secret) | `functions/.env.smartmark-lk`: APP_URL, META_REDIRECT_URI, META_GRAPH_VERSION=v23.0, META_LOGIN_CONFIG_ID |
| Secrets | Google Secret Manager only: META_APP_ID, META_APP_SECRET, ANTHROPIC_API_KEY, TOKEN_ENC_KEY, OAUTH_STATE_SECRET, WHATSAPP_VERIFY_TOKEN |
| Local secret files (git-ignored, never commit/print) | `.env`, `.env.fb` (old prototype Meta values), `serviceAccountKey.json` (old `dmm-saas` project) |
| Meta app | "DMMMS Poster": Business type, **business verification done**, Development mode. Uses Facebook Login for Business (config_id, not scope). OAuth redirect URI + app domain set |
| GitHub | `smart-matrixgroup/Smart_DMMMS`; work on branch `v2-smartmark-rewrite`, PR #1 into `main` |

## 4. Status
**Done**
- v2 rewrite (old 75 ChatGPT docs and v1 code removed), tenant-safe rules, Meta OAuth (signed state), encrypted tokens, job-based publisher, Claude captions, WhatsApp webhook + leads + attribution + auto-replies, dashboard, super-admin page (`/admin`: client counts, set plan, connect WhatsApp).
- Verified: build, lint (0 warnings), 44/44 rules tests, functions load; one emulator end-to-end run (3 bugs found and fixed). The demo/emulator tooling was then removed: the user chose **production-only testing**.
- Production: project created, Auth Email/Password on, web app registered, **Firestore created (asia-south1) + rules/indexes deployed, hosting deployed**.

**Blocked: waiting for the user to activate the Blaze plan** (card short of the USD 30 initial charge). Until then Cloud Functions, Secret Manager and Storage don't work, so the live site can sign up but not create a company.

**Next, in order** (detail: `docs/07-PRODUCTION-SETUP.md` §B):
1. User: activate Blaze, then Storage → Get started (asia-south1, production mode).
2. Agent: `npm run secrets:init` (random secrets).
3. User: set META_APP_ID, META_APP_SECRET, ANTHROPIC_API_KEY with `firebase functions:secrets:set … --project production` in their own terminal.
4. Agent: `npm run deploy` (all), then verify.
5. User signs up; downloads a new service-account key; agent runs `scripts/set-admin.mjs <email>`.
6. User: GitHub environment `production` + secret `FIREBASE_SERVICE_ACCOUNT` (auto-deploy); WhatsApp webhook in the Meta app.
7. Real test checklist: `docs/07` §C. Then merge PR #1.

**Not verified yet:** anything against real Meta/WhatsApp/Anthropic, scheduled posts firing, media upload.
**Known code to-dos:** functions unit tests; in-app WhatsApp reply; PayHere billing; email invites; delete company + Meta data-deletion callback. List: `docs/05-CODE-STATUS-AND-CHANGES.md` §4.

## 5. Decisions (don't reopen without the user)
- Stay on Firebase. **No Spring Boot rewrite.**
- MVP platforms are Facebook, Instagram and WhatsApp only. TikTok, YouTube, LinkedIn and AI video come after the business gates (docs/01 §6).
- Production-only testing; no demo or emulator app setup (emulators only for the rules tests).
- Secrets never in files, chat or logs. The user pastes them into their own terminal.
- firebase-functions 6 / admin 13 kept for now (upgrading is optional).

## 6. History (newest first, one line each)
- 2026-11-29: Login page rebuilt to match `assets/BPOST2LEAD Social Selling Login.png` reference — split-screen: dark hero left (logo, gradient "Customer" headline, 4 feature cards, CSS laptop mockup, floating FB/IG/WhatsApp chips) + white glass auth card right (gradient login button, Google button, 👋 emoji). Fits laptop screen without scroll, entrance fade only, no mouse-move animations; build + lint pass.
- 2026-11-28: Production: smartmark-lk created; hosting, Firestore rules and indexes deployed; FL4B config_id support; repo reorganized (`firebase/`, scripts, deploy workflow); demo tooling removed; MEMORY.md + AGENTS.md added.
- 2026-11-28: Emulator E2E run, 3 fixes (chat order, mid-conversation welcome, admin "Paying" card), super-admin client overview, CI added, PR #1 opened.
- 2026-11-28: v2 rewrite of code + docs to the new business plan (WhatsApp-orders sales tool).
- 2026-11-28: Review of v1: found a tenant-isolation hole, fake social connect, stuck publishing, no AI.
