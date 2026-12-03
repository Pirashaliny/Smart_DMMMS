# 01 — Business Plan

**Product:** SMARTMARK (repo: Smart_DMMMS) · **Owner:** SMART Pvt Ltd · **Status:** Approved direction, v2 (replaces the old 75-doc "SMARTMARK AI" plan)

## 1. One-line pitch

> **"Post in Tamil, Sinhala and English, and turn every post into WhatsApp orders, then see which post brought the money."**

SMARTMARK is a sales tool for Sri Lankan small businesses and the agencies that serve them. It is not just a scheduler. It connects three things that today live in three separate apps:

1. **Create:** AI writes local-language captions and offers in the brand's voice (Tamil / Sinhala / English / mixed).
2. **Publish:** schedule to Facebook Pages and Instagram, with a tracked **"Order on WhatsApp"** link on every post.
3. **Sell:** WhatsApp auto-replies to every inquiry right away, saves each one as a **lead**, and the owner marks it *won* with a value. The dashboard then shows **posts → inquiries → orders → rupees**.

## 2. Why this can win (the honest reasons)

| Global tools (Buffer, Hootsuite, Later, Publer, Metricool) | SMARTMARK |
|---|---|
| Scheduling + generic English AI | Tamil/Sinhala/English AI tuned for local selling (prices in LKR, local festivals, local tone) |
| No WhatsApp sales loop | WhatsApp auto-reply + lead inbox + post-to-order attribution |
| Measures likes/reach | Measures **inquiries and sales per post**, the thing an owner pays for |
| USD pricing, card only, self-serve | LKR pricing, local payment, phone/WhatsApp onboarding and support |
| No humans to help | Optional **done-for-you** plan run by SMART's own team |

We do **not** compete on "more platforms" or "more AI features". We compete on **"this tool brought me customers."**

## 3. Target customers (in order)

1. **Instagram/Facebook sellers** (clothing, cakes, cosmetics, electronics, home food). They already sell through DMs and WhatsApp and feel the pain of slow replies and lost leads.
2. **Service SMEs** (salons, tuition classes, clinics, restaurants, travel). They take bookings over WhatsApp.
3. **Small digital-marketing agencies and freelancers** who run 5–30 of these businesses (Agency plan, multi-company).

Geography: Sri Lanka first (Tamil + Sinhala). Next: Tamil-speaking businesses in Tamil Nadu, Malaysia and Singapore, but only after the Sri Lanka gates below are met.

## 4. Revenue model: cash early, SaaS over time

Two products on **one codebase**:

### A. Done-for-you (DFY) managed plan: the quick money (from week 2)
SMART's team uses SMARTMARK to run the client's social media and WhatsApp: 12–20 posts a month, auto-replies, lead follow-up, and a monthly sales report.
This brings revenue **before** the self-serve product is polished, and every DFY client is a real-world test of the software.

### B. Self-serve SaaS: margin and scale (from month 3)

Pricing is a **hypothesis to validate in interviews**. Figures are LKR/month.

| Plan | Price | For | Includes |
|---|---|---|---|
| Starter | 3,900 | Solo seller | 1 company, FB+IG, 1 WhatsApp number, 60 AI generations, lead inbox |
| Business | 7,900 | Growing SME | 1 company, 200 AI generations, 3 team members, sales report |
| Agency | 19,900 | Agencies/freelancers | 10 companies, 600 AI generations, 10 team members |
| Done-for-you | 35,000–75,000 | Owner with no time | Everything above, run by SMART staff |
| Setup fee (one-time) | 10,000–25,000 | Everyone who needs it | Meta Business/Page fixes, WhatsApp number setup, brand profile |

Rules:
- 14-day trial with full features. **No free plan.** Free users generate support cost, not revenue.
- Annual plan = 2 months free, offered only after month 6.
- AI is limited per month on every plan. **Never unlimited.**

## 5. Unit economics (estimates, re-check monthly)

Assumes about LKR 300 = USD 1. Verify current rates and vendor prices before using these figures.

| Cost item | Estimate per Business customer / month |
|---|---|
| AI (Claude Opus 5.5 at about $0.02 per 3-option generation × 200) | ~LKR 1,200 (worst case, every generation used) |
| Firebase (Firestore, Functions, Storage, Hosting) | ~LKR 100–300 at small scale |
| WhatsApp Cloud API | Replies inside the customer-started 24-hour service window are free under Meta's current pricing; template/marketing messages are charged (verify Meta's current rates) |
| Payment gateway | ~3–4% of the bill |
| **Gross margin target** | **≥ 75% on SaaS, ≥ 50% on DFY (staff time)** |

Break-even example: a team of 2 developers + 1 sales/onboarding person at roughly LKR 600k/month needs about **8 DFY clients + 40 SaaS customers**, or about **15 DFY clients** on their own. DFY covers costs first and SaaS adds margin later.

## 6. Go / No-go gates

| When | Gate | If missed |
|---|---|---|
| End of week 2 | 20 customer interviews done, **5 DFY pilots agreed** (paid or deposit) | Re-check the positioning before writing more code |
| End of month 3 | **10 paying** (DFY or SaaS), at least 60% of pilots say "it brought me inquiries" | Stop SaaS work; keep it as an internal agency tool |
| End of month 6 | **40+ paying**, monthly churn < 5%, gross margin hits target | Freeze new features and fix retention |
| Month 9+ | Gates met → expand: TikTok/YouTube, Tamil Nadu / Malaysia, partner agencies | — |

## 7. Biggest risks and what we do about them

| Risk | Mitigation |
|---|---|
| Meta app review / business verification delays | Start on day 1. Use DFY (our own access as page admin) until approval comes through |
| WhatsApp multi-company needs Meta **Tech Provider** + Embedded Signup | Apply early. Until then, SMART staff onboard each customer's number manually (see roadmap) |
| Payments (no Stripe in Sri Lanka) | PayHere recurring billing. Until then, bank transfer + manual activation by admin |
| AI cost spikes | Monthly limits per plan, low effort setting, usage dashboard |
| Customers churn when they don't see results | The sales report proves value every month. DFY team does monthly check-ins |
| Small team gets buried in support | Self-serve onboarding checklist, WhatsApp support hours, FAQ |

## 8. What we will NOT do in year 1

AI video, competitor scraping, a full unified inbox for every platform, TikTok/YouTube/LinkedIn publishing, native mobile apps, white-label, a global launch, or a rewrite into another stack.
