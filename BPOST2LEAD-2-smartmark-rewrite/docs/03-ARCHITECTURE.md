# 03 — Architecture

**Decision:** stay on **React + Firebase**. Do **not** rewrite in Spring Boot/PostgreSQL. A small team ships faster on Firebase, it costs very little at our scale, and nothing in the MVP needs relational SQL. Revisit only past ~1,000 paying companies or when enterprise reporting needs it (then export to BigQuery first).

## 1. Overview

```text
Browser (React + Vite + Tailwind, Firebase Hosting)
   │  Firebase Auth (email/password)
   │  Firestore SDK: reads + simple writes, guarded by firebase/firestore.rules
   │  Storage SDK: media upload, guarded by firebase/storage.rules
   │  Callable functions: every sensitive action
   ▼
Cloud Functions v2 (Node 20, region asia-south1)
   ├─ company:   createCompany, addMember, removeMember          (functions/src/company.js)
   ├─ ai:        generateCaption (Claude API)                    (functions/src/ai.js)
   ├─ posts:     schedulePost, cancelPost, retryPost             (functions/src/publisher.js)
   ├─ meta:      metaAuthUrl, metaOAuthCallback (HTTP),
   │             listMetaAssets, connectMetaAssets               (functions/src/meta/oauth.js)
   ├─ channels:  disconnectChannel, adminConnectWhatsApp,
   │             adminSetPlan, adminFindCompanies                (functions/src/channels.js)
   ├─ scheduler: runDueJobs (every 1 minute)                     (functions/src/publisher.js)
   └─ webhook:   whatsappWebhook (HTTP, signature-verified)      (functions/src/whatsapp.js)
   │
   ├─ Secret Manager: META_APP_ID, META_APP_SECRET, ANTHROPIC_API_KEY,
   │                  TOKEN_ENC_KEY, OAUTH_STATE_SECRET, WHATSAPP_VERIFY_TOKEN
   ▼
Meta Graph API (Facebook Pages, Instagram, WhatsApp Cloud API) · Anthropic API
```

## 2. Data model (Firestore)

Everything a customer owns lives **under its company document**. Membership is a sub-document, so rules check one path.

```text
users/{uid}
  name, email, activeCompanyId, createdAt

companies/{companyId}
  name, industry, description, products, audience, city,
  languages[], brandVoice, whatsappNumber, timezone,
  plan: 'trial'|'starter'|'business'|'agency'|'dfy',
  planStatus: 'active'|'expired'|'suspended', trialEndsAt,
  ownerId, createdAt                         ← plan fields writable by server only

companies/{id}/members/{uid}      uid, role, email, name, addedAt ← server writes only
                                  (the app lists "my companies" with a collection-group query on uid)
companies/{id}/channels/{chId}    platform ('facebook'|'instagram'|'whatsapp'),
                                  externalId, name, pictureUrl, status, connectedAt, lastError
                                  ← server writes only, no tokens
companies/{id}/posts/{postId}     caption, mediaPaths[], mediaUrls[], mediaType,
                                  channelIds[], status, scheduledAt, trackingCode,
                                  waLinkEnabled, results{chId:{status,externalPostId,error,url}},
                                  createdBy, createdAt, updatedAt
companies/{id}/leads/{phone}      phone, name, firstMessage, lastMessage, lastMessageAt,
                                  sourcePostId, sourceCode, status, value, createdAt
companies/{id}/leads/{phone}/messages/{msgId}  direction ('in'|'out'), text, at
companies/{id}/autoReplies/{id}   type ('welcome'|'keyword'), keywords[], reply, active, priority
companies/{id}/usage/{yyyymm}     aiGenerations, postsScheduled, postsPublished ← server writes only
companies/{id}/aiLogs/{id}        model, tokens, language (cost tracking) ← server only
companies/{id}/notifications/{id} type, title, message, link, read, createdAt

── server-only (rules deny all client access) ──
channelSecrets/{companyId}_{chId}  encrypted access token, tokenType, expiresAt
jobs/{postId}_{chId}               companyId, postId, channelId, runAt, status
                                   ('queued'|'running'|'done'|'failed'|'cancelled'),
                                   attempts, leaseUntil, lastError
oauthSessions/{id}                 uid, companyId, encrypted user token, pages[], expiresAt (15 min)
waNumbers/{phoneNumberId}          companyId, channelId   ← webhook routing index
```

### Why this shape
- Rules = `exists(companies/{id}/members/{uid})`. The old design trusted a user-editable `companyId` field, which let any user read another company's data. That hole is gone by construction.
- Subcollections keep each tenant's queries naturally scoped.
- `jobs` is top-level so the scheduler can query due work across all companies with one index.

## 3. Security model

| Layer | Rule |
|---|---|
| Firestore rules | Members read company data; editors+ write posts/leads/autoReplies; plan, members, channels, usage are server-only; server-only collections deny all |
| Storage rules | `companies/{id}/media/**`: editor+ can write JPG/PNG/WebP/MP4/MOV ≤ 100 MB; single files are publicly readable by URL (Meta must fetch them); listing is members-only |
| Tests | `npm run test:rules`: 44 attack + normal-flow cases against both rule files in the emulator |
| Functions | Every callable re-checks membership + role + plan status. They never trust a `companyId` without checking membership |
| OAuth | `state` = HMAC-SHA256-signed `{uid, companyId, nonce, exp}`. Callback rejects bad/expired state |
| Tokens | AES-256-GCM, key in Secret Manager, never logged, never sent to the client |
| WhatsApp webhook | Verifies `X-Hub-Signature-256` with the Meta app secret over the raw body; routes by `phone_number_id` through `waNumbers` |
| Admin | Firebase custom claim `admin: true`, set by a script with the service account (never from the app) |

## 4. Publishing engine

1. `schedulePost(companyId, postId)` validates the post and plan, then writes one job per channel with id `{postId}_{channelId}`. The deterministic id makes a repeated click harmless (idempotent).
2. `runDueJobs` runs every minute and queries `jobs where status=='queued' and runAt<=now` (limit 25).
3. Each job is **claimed in a transaction** (`queued → running`, `leaseUntil = now+5min`). If two runs overlap, only one wins.
4. The adapter publishes (Facebook `/{page}/feed|photos|videos`, Instagram container → `media_publish`).
5. Result:
   - success → job `done`, `post.results[ch] = {status:'published', externalPostId}`
   - **transient** (network, 5xx, rate limit) before the request was accepted → `queued` again with backoff 2, 10, 30 min, max 4 attempts
   - **auth error** (token expired/revoked) → channel `needs_reauth`, job `failed`, owner notified
   - **permanent** (bad media, policy) → job `failed` with a readable message
6. The post's overall status is recalculated from its results.
7. A job stuck in `running` past its lease is marked `failed` with "unknown, check the page". It is not retried, so a post can never go out twice.

## 5. WhatsApp sales loop

```text
Post caption  ──► "Order on WhatsApp: https://wa.me/9477xxxxxxx?text=Hi!%20I'm%20interested%20%23P-7KQ2"
Customer taps ──► WhatsApp opens with the code prefilled ──► sends
Meta webhook  ──► whatsappWebhook: verify signature → waNumbers[phone_number_id] → company
              ──► upsert leads/{phone} (sourceCode=P-7KQ2 → sourcePostId)
              ──► save message, pick auto-reply (keyword → welcome), send via Cloud API
              ──► notification "New inquiry from <name>"
Owner         ──► Leads screen: contacted → won (value LKR 4,500)
Dashboard     ──► Post P-7KQ2: 14 inquiries, 5 won, LKR 22,500
```

## 6. AI (captions)

- Callable `generateCaption` → Anthropic API, model `claude-opus-5-5`, low effort, structured JSON output (`options[3]: {caption, hashtags[]}`), server-side fallback enabled.
- The prompt includes the brand profile (voice, products, audience, city), the language and the goal. User input is treated as data, not instructions.
- Usage is counted in a transaction on `usage/{yyyymm}` before the call. If the call fails, the count is refunded. Over the limit → `resource-exhausted`.
- The caption is always editable. Nothing is published without the user clicking.

## 7. Environments

| Env | Firebase project | Use |
|---|---|---|
| tests | emulators (`demo-smartmark`) | security rules tests (CI and `npm run test:rules`) |
| production | alias `production` in `.firebaserc` | live app; deployed by GitHub Actions on every merge to `main` (Meta app in Development mode until App Review) |

The production project runs on the Blaze plan (needed for Functions, Secret Manager and outbound calls). Region `asia-south1` (Mumbai) is closest to Sri Lanka.

## 8. When to change the architecture

| Signal | Change |
|---|---|
| Reports need joins/aggregations across many months | Firestore → BigQuery export + scheduled aggregates |
| Scheduler runs >25 due jobs every minute | Move dispatch to Cloud Tasks (one task per job) |
| >50 WhatsApp messages/second | Queue webhook processing through Pub/Sub |
| Enterprise SSO / audit export | Separate admin service; not before then |
