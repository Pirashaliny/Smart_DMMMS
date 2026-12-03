# 05 — Code Status, Review Notes and Required Changes

Snapshot: **2026-11-28, v2 rewrite**. Update this file whenever something below changes.

## 1. What happened in the v2 rewrite

| Area | Before (v1) | Now (v2) |
|---|---|---|
| Docs | 75 template docs (duplicated twice) planning a Spring Boot/PostgreSQL product that did not match the code | 7 focused docs in `docs/` matching the actual Firebase code |
| Tenant security | Rules trusted a user-editable `users.companyId` → **any user could read/write any company** | Membership docs written only by the server; 44 emulator tests |
| Social connect | "Connect" button wrote fake *connected* records | Real Meta OAuth (signed state) → choose Pages/IG → encrypted tokens |
| Publishing | "Publish now" left posts stuck; tokens in the wrong shape; double-publish risk | Job per channel, transactional claim, retry/backoff, `needs_reauth`, never retries uncertain outcomes |
| AI | None | Claude captions in EN/TA/SI/Tanglish/Singlish, brand-aware, monthly limits |
| WhatsApp | Replied for **every** company on any message; no signature check | Signature verified, routed by phone number ID, leads + attribution + auto-replies |
| Platforms | 6 half-built (TikTok, YouTube, LinkedIn included) | Facebook, Instagram, WhatsApp only (MVP scope) |
| Uploads | Cloudinary unsigned preset (anyone could upload) + EmailJS keys in the browser | Firebase Storage with rules; Firebase Auth emails |
| Junk | 5.9 MB `memory.md` file listing, dead files | Removed |

## 2. Verified

- `npm run build` ✅, `npm run lint` ✅ (0 warnings), `npm run test:rules` ✅ 44/44. All three also run in GitHub CI on every PR.
- All Cloud Functions load, and the pure logic (status calculation, caption + WhatsApp link builder, auto-reply picker, tracking-code regex, encryption, signed state, Sri Lanka month key) was checked.
- 2026-11-28: the full flow was exercised once against local emulators (sign up → company → publish → WhatsApp webhook → lead attribution → auto-replies → won → dashboard → platform admin). Three bugs it found are fixed: chat order, a welcome sent mid-conversation, and the "Paying" card counting trials. That demo setup has since been removed; testing is now done on production ([07 §C](07-PRODUCTION-SETUP.md)).
- Functions run on **firebase-functions 6 + firebase-admin 13** (Node 22). Upgrading to v7/v14 is optional.

## 3. NOT verified yet: run the [real test checklist](07-PRODUCTION-SETUP.md) on production

| Item | Checklist row |
|---|---|
| Meta OAuth (connect Page + Instagram) | C2 |
| AI captions with a real Anthropic key; Tamil/Sinhala quality | C3 (+ roadmap 3.3 evaluation by native speakers) |
| Facebook publish: text, 1 photo, multi-photo, video | C4 |
| Instagram publish: image, carousel, reel | C5 |
| Scheduled posts firing on time | C6 |
| Image/video upload to Storage | C4–C5 |
| WhatsApp webhook, attribution, auto-reply on a real phone | C7–C8 |
| `META_GRAPH_VERSION` (default `v23.0`) still supported | 07 §E |

## 4. Known gaps and the changes still needed (priority order)

1. ~~**CI**~~: done (`.github/workflows/ci.yml`: lint, build, functions load check, rules tests on every PR).
2. **Functions tests**: unit tests for `publisher.js` (claim, retry, status) and `whatsapp.js` (dedupe, routing) with the Firestore emulator (`scripts/firebase-java21.mjs` runs it with Java 21).
3. **In-app WhatsApp reply** from the lead drawer (free-form inside the 24h window).
4. **PayHere** recurring checkout + notify webhook. Billing is manual through the Admin page until then.
5. **Member invites by email**. Today the person must already have an account.
6. **Delete company / export data** flow (needed for privacy policy and Meta data-deletion callback).
7. **Meta data-deletion callback** endpoint (Meta requires one for app review).
8. **Instagram long videos**: container polling waits up to 150 s inside one run; very long reels may need a deferred check job.
9. **Firestore costs**: Dashboard reads up to 300 posts + 1,000 leads on each visit. Add monthly aggregate docs when customers pass ~1,000 leads/month.
10. **Bundle size**: the Firebase chunk is ~500 kB (≈119 kB gzip). Lazy-load pages if mobile load time becomes a problem.
11. **i18n**: the UI is English only; add Tamil/Sinhala UI strings after launch.
12. **Old local secrets**: delete the root `.env` (old Express prototype) and the old `dmm-saas` `serviceAccountKey.json`. See [07 step 1](07-PRODUCTION-SETUP.md).

## 5. Code map

```text
src/
  main.jsx, App.jsx                 routes + providers
  lib/firebase.js                   Firebase init (region asia-south1, config from .env.production)
  lib/api.js                        wrappers for every callable + error messages
  lib/constants.js                  languages, roles, statuses, plan limits (mirror of functions/src/plans.js)
  lib/hooks.js, lib/format.js       live Firestore hooks, dates/LKR/tracking code
  context/AuthContext.jsx           auth, email verification, admin claim
  context/CompanyContext.jsx        memberships, active company, role
  components/                       AppLayout (sidebar, company switcher, notifications), Guards, CompanyForm, MediaUploader, ui
  pages/                            auth/*, Onboarding, Dashboard, Composer, Posts, Leads, AutoReplies, Channels, Settings, Admin
functions/src/
  index.js                          exports
  lib/                              firebase, config (secrets/params), crypto, guard, notify
  plans.js                          plan limits (source of truth)
  company.js, ai.js, publisher.js, channels.js, whatsapp.js
  meta/                             graph client, publish adapters, oauth
firebase/                         firestore.rules, storage.rules, firestore.indexes.json
tests/rules.test.mjs                security rules tests (44)
scripts/set-admin.mjs               grant platform-admin (super admin) claim
scripts/init-secrets.mjs            create random production secrets in Secret Manager
scripts/firebase-java21.mjs         run the Firebase CLI with Java 21 (rules tests)
.github/workflows/                  ci.yml (PR checks), deploy.yml (main → Firebase)
```
