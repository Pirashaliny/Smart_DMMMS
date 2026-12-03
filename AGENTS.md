# AGENTS.md — rules for any AI (Claude, GPT, Gemini, Copilot…) working on this repo

## 0. Start every session like this (cheap and fast)
1. Read **`MEMORY.md`** (current state, next steps, decisions). Most questions are answered there.
2. Read only the doc you need, not all of them:
   - business → `docs/PROJECT-SUMMARY.md`
   - design / data model → `docs/03-ARCHITECTURE.md`
   - deploy / setup → `docs/07-PRODUCTION-SETUP.md`
   - open issues → `docs/05-CODE-STATUS-AND-CHANGES.md`
3. The person you work with usually writes in **Tanglish** (Tamil in English letters). Reply in simple Tanglish with technical words in English, and explain plainly.

## 1. Save tokens
- **Never read:** `node_modules/`, `functions/node_modules/`, `dist/`, `package-lock.json`, `functions/package-lock.json`, `*.log`.
- **Never open secret files:** `.env`, `.env.fb`, `.env.*` (except `.env.example`, `.env.production`), `serviceAccountKey.json`, `functions/.secret.local`. To check them, list key names only (`sed -E 's/=.*/=<hidden>/'`).
- Search with grep/glob first, then read only the lines you need. Don't re-read a file you just wrote.
- Don't repeat long command output; filter it (`| tail`, `| grep`).
- Don't re-plan settled things: §5 of MEMORY.md lists the decisions.
- Keep MEMORY.md short: replace outdated lines instead of piling new ones on top; history is one line per entry.

## 2. Rules for code
- **Security first.** Every function that takes a `companyId` must call `requireMember()` (`functions/src/lib/guard.js`). Clients may only create and edit **draft** posts; all status changes go through functions. Tokens stay encrypted (`lib/crypto.js`) and never go to the client or logs.
- **Firestore/Storage rules** (`firebase/*.rules`): after any change, run `npm run test:rules` and add a test case to `tests/rules.test.mjs` for the new path.
- Plan limits live in `functions/src/plans.js`; mirror them in `src/lib/constants.js` (`PLAN_LIMITS`).
- Function region is `asia-south1` in both `functions/src/lib/config.js` and `src/lib/firebase.js`.
- New secret → `defineSecret` in `functions/src/lib/config.js` + add it to the function's `secrets: [...]` + document it in `docs/07` and MEMORY.md §3. New non-secret setting → `defineString` + `functions/.env.example` + `functions/.env.smartmark-lk`.
- AI calls use the Anthropic SDK with model `claude-opus-5-5` (see `functions/src/ai.js`). Keep monthly usage limits and the refund-on-failure.
- MVP scope only (Facebook, Instagram, WhatsApp). Ask before adding platforms or big features.
- Match the existing style: small files, plain JS, Tailwind utility classes, `.card` / `.btn-primary` / `.input-field` classes from `src/index.css`.

## 3. After every change (required)
1. Check: `npm run lint` and `npm run build`; for functions also `node -e "require('./functions/src/index.js')"`; for rules `npm run test:rules`.
2. Update **MEMORY.md** (status, next steps, a one-line history entry) and any doc the change affects.
3. **Commit right away** with a clear message (what changed and why). Never commit secrets; before committing, run `git diff --cached --name-only` and make sure no `.env*` secret file or key file is listed.
4. Push the branch (`git push`). Work happens on a feature branch with a PR into `main`. Never commit straight to `main`: a merge to `main` **deploys to production automatically**.

## 4. Things only the human can do: ask, don't attempt
Payments/billing (Blaze, Anthropic credit, PayHere), creating or verifying accounts (Meta, Google, GitHub), approving permissions, and typing secrets. Give exact step-by-step instructions and the exact command; the human pastes secrets into **their own terminal**, never into chat.

## 5. Useful commands
```bash
npm run dev                       # local web app (uses .env.production → talks to the LIVE project; be careful)
npm run lint && npm run build
npm run test:rules                # emulator-based security tests (Java 21 via scripts/firebase-java21.mjs)
npm run secrets:init              # create random secrets in Secret Manager (skips existing ones)
npm run deploy                    # build + deploy everything to production (smartmark-lk)
firebase deploy --only hosting|firestore|functions|storage --project production
node scripts/set-admin.mjs <email>   # with GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json
```
Windows note: if the Firestore emulator fails with "Unable to establish loopback connection", set `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:/tmp`.
