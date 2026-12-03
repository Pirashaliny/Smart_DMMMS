# 04 — Roadmap: Scratch to Production (12 weeks)

Team assumed: **2 full-stack developers**, **1 sales/onboarding person**, part-time designer, and the CEO/PO. Business tasks run **in parallel** with code from day 1, because Meta and payment approvals are the slowest part of the whole plan.

Legend: ✅ done in the v2 rewrite (2026-11-28) · ⬜ to do

---

## Phase 0: Business setup (week 0–2, starts immediately, runs in parallel)

| # | Task | Owner | Done when |
|---|---|---|---|
| 0.1 | ⬜ Register/verify **Meta Business** for SMART Pvt Ltd (business documents, domain, phone) | CEO | Business Verification approved |
| 0.2 | ⬜ Create the **Meta App** (type Business). Add Facebook Login for Business, Instagram Graph API, WhatsApp | Dev | App ID and secret stored in Secret Manager |
| 0.3 | ⬜ Publish **Privacy Policy, Terms, Data Deletion** pages on the domain (Meta requires them) | CEO | Public URLs live |
| 0.4 | ⬜ Apply as a **Meta Tech Provider** (for multi-company WhatsApp via Embedded Signup) | CEO | Application submitted |
| 0.5 | ⬜ Create the production Firebase project (Blaze plan, budget alert LKR 10k), see [07](07-PRODUCTION-SETUP.md) | Dev | Project exists, billing alert set |
| 0.6 | ⬜ Anthropic API account + key; set a monthly spend limit | Dev | Key in Secret Manager |
| 0.7 | ⬜ **PayHere** merchant account (recurring billing) | CEO | Merchant approved |
| 0.8 | ⬜ 20 customer interviews (sellers + 3 agencies). Validate price, the WhatsApp pain and languages | Sales | Notes in `docs/research/` |
| 0.9 | ⬜ Sign **5 done-for-you pilots** (deposit or first month paid) | Sales | 5 signed |

**Gate:** if 0.9 is not met, re-check positioning before more feature work.

## Phase 1: Foundation (week 1–3)

| # | Task | Status |
|---|---|---|
| 1.1 | Clean repo, remove wrong docs/junk/out-of-scope code | ✅ |
| 1.2 | New data model: companies + members + subcollections | ✅ |
| 1.3 | Firestore + Storage rules on membership/roles; server-only collections | ✅ |
| 1.4 | Emulator rules tests (`npm run test:rules`, 44 cases passing) | ✅ |
| 1.5 | `createCompany` / `setActiveCompany` / `addMember` / `removeMember` callables | ✅ |
| 1.6 | Onboarding screen with brand profile | ✅ |
| 1.7 | Company switcher (agency) | ✅ |
| 1.8 | GitHub Actions CI: lint + build + functions load + rules tests on every PR (`.github/workflows/ci.yml`) | ✅ |
| 1.9 | ⬜ First production deploy + GitHub auto-deploy (`.github/workflows/deploy.yml`), see [07 §B](07-PRODUCTION-SETUP.md) | ✅ workflow, ⬜ deploy |
| 1.10 | Set the platform-admin custom claim for SMART staff (`scripts/set-admin.mjs`) | ✅ script, ⬜ run it for staff |

## Phase 2: Channels & publishing (week 3–5)

| # | Task | Status |
|---|---|---|
| 2.1 | Meta OAuth with signed state → long-lived token → list Pages + linked IG | ✅ code, ⬜ tested with a real app |
| 2.2 | Connect selected Pages/IG; encrypted page tokens | ✅ code |
| 2.3 | Publish engine: jobs, transaction claim, retry/backoff, needs_reauth | ✅ code |
| 2.4 | Facebook adapter (text, photo, multi-photo, video by URL) | ✅ code |
| 2.5 | Instagram adapter (image, carousel, reel with status polling) | ✅ code |
| 2.6 | ⬜ Test on production (Meta app in Development mode) with a real test Page + IG account: all formats, failure cases | ⬜ |
| 2.7 | ⬜ Notifications for failure / needs_reauth (in-app ✅; email ⬜ later) | partial |

## Phase 3: AI Studio (week 4–6)

| # | Task | Status |
|---|---|---|
| 3.1 | `generateCaption` with brand profile, 3 languages, goals, structured output | ✅ |
| 3.2 | Monthly usage limit + refund on failure | ✅ |
| 3.3 | ⬜ Build an evaluation set: 30 real briefs × 3 languages; a Tamil- and a Sinhala-speaking staff member scores them; tune the prompt | ⬜ |
| 3.4 | ⬜ "30-day content plan" generator (festival-aware: Thai Pongal, Avurudu, Vesak, Deepavali, Ramadan, Christmas) | ⬜ |
| 3.5 | ⬜ Saved hashtag sets / caption templates | ⬜ |

## Phase 4: WhatsApp sales loop (week 5–7)

| # | Task | Status |
|---|---|---|
| 4.1 | Webhook: signature check, routing by phone_number_id, lead upsert, message log | ✅ |
| 4.2 | Auto-replies: welcome + keyword (priority, once per 24h) | ✅ |
| 4.3 | Tracking code `#P-XXXX` + wa.me link in posts → lead attribution | ✅ |
| 4.4 | Leads screen: status pipeline + won value | ✅ |
| 4.5 | Dashboard: inquiries, won, value, top posts | ✅ |
| 4.6 | Admin: connect a customer's WhatsApp number (pilot/manual) | ✅ |
| 4.7 | ⬜ Reply to a lead from the app (free-form inside the 24h window) | ⬜ |
| 4.8 | ⬜ Embedded Signup once Tech Provider is approved | ⬜ |

## Phase 5: Billing & admin (week 7–8)

| # | Task | Status |
|---|---|---|
| 5.1 | Plans + limits enforced server-side; trial expiry | ✅ |
| 5.2 | `adminSetPlan` callable for manual activation (bank transfer) | ✅ |
| 5.3 | ⬜ PayHere recurring checkout + signed notify webhook → plan active | ⬜ |
| 5.4 | ⬜ Simple admin page: companies list, plan, status, usage | ⬜ |
| 5.5 | ⬜ Invoice/receipt email | ⬜ |

## Phase 6: Hardening & Meta app review (week 8–10)

| # | Task |
|---|---|
| 6.1 | ⬜ Security review against [03-ARCHITECTURE §3](03-ARCHITECTURE.md); extend rules tests for every collection |
| 6.2 | ⬜ Error monitoring (Cloud Logging alerts on function errors > 5/min; scheduler failures) |
| 6.3 | ⬜ Firestore daily export to Cloud Storage (backups), and test one restore |
| 6.4 | ⬜ Record the **Meta App Review** screencasts (connect Page, publish, IG publish, WhatsApp reply) and submit for `pages_manage_posts`, `pages_show_list`, `pages_read_engagement`, `instagram_basic`, `instagram_content_publish`, `business_management`, `whatsapp_business_messaging`, `whatsapp_business_management` |
| 6.5 | ⬜ Load check: 500 scheduled posts in the same minute (test company on production) |
| 6.6 | ⬜ Mobile UI pass (owners use phones) |
| 6.7 | ⬜ Help pages / FAQ in English + Tamil + Sinhala |

## Phase 7: Production launch (week 10–12)

| # | Task |
|---|---|
| 7.1 | ⬜ Run the [07 real test checklist](07-PRODUCTION-SETUP.md) on production |
| 7.2 | ⬜ Move the DFY pilots onto production |
| 7.3 | ⬜ Convert pilots to paid; collect 3 case studies ("post → X orders") |
| 7.4 | ⬜ Open self-serve sign-up with 14-day trial |
| 7.5 | ⬜ Month-3 gate review (10 paying) |

## After launch (month 4–12, only if the gates pass)

Priority by customer demand: in-app WhatsApp replies & templates → content-plan generator → AI images → approvals for agency clients → platform insights (reach/engagement) → Tamil/Sinhala UI → TikTok → YouTube → Tamil Nadu / Malaysia expansion.
