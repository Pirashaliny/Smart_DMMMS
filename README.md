# SMARTMARK

**Post in Tamil, Sinhala and English, and turn every post into WhatsApp orders.**
A sales tool for Sri Lankan small businesses and agencies, by SMART Pvt Ltd.

- AI captions (Claude) in English, Tamil, Sinhala, Tanglish and Singlish, in the brand's voice
- Facebook Page + Instagram publishing and scheduling
- "Order on WhatsApp" link with a tracking code on every post
- WhatsApp Cloud API auto-replies + lead inbox (new → contacted → won, with LKR value)
- Dashboard: which post brought how many inquiries, orders and rupees
- Multi-company (agencies), roles owner / admin / editor / viewer, plus a platform-admin (super admin) page for SMART staff

**Stack:** React 18 + Vite + Tailwind · Firebase Auth, Firestore, Storage, Hosting · Cloud Functions (Node 22, `asia-south1`) · Meta Graph API · Anthropic API.

## Folder structure

```text
src/                 web app (pages, components, context, lib)
functions/           Cloud Functions (functions/src/…), .env.<projectId> settings
firebase/            firestore.rules, storage.rules, firestore.indexes.json
tests/               security rules tests
scripts/             set-admin, init-secrets, firebase-java21 helpers
docs/                plan, architecture, production setup
.github/workflows/   ci.yml (checks on every PR) · deploy.yml (main → Firebase)
```

## Go live / deploy

Step by step, including who does what: **[docs/07-PRODUCTION-SETUP.md](docs/07-PRODUCTION-SETUP.md)**.

```bash
npm install && (cd functions && npm install)
npm run deploy        # build + firebase deploy --project production
```

After setup, every merge to `main` deploys automatically through GitHub Actions.

Checks: `npm run lint` · `npm run build` · `npm run test:rules`

## For AI assistants and new developers

Read **[MEMORY.md](MEMORY.md)** (current state, next steps) and **[AGENTS.md](AGENTS.md)** (working rules: checks, commit after every change, token-saving, security). `CLAUDE.md` loads both automatically for Claude Code.

## Docs

Start at [docs/PROJECT-SUMMARY.md](docs/PROJECT-SUMMARY.md), then [docs/README.md](docs/README.md).
