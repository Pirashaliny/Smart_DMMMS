# SMARTMARK — Project Summary

**Owner:** SMART Pvt Ltd · **Status:** v2 code built (2026-11-28); production setup and real-account testing are next · **Full details:** [docs/README.md](README.md)

## 1. What it is, in one line

> **A sales tool for Sri Lankan small businesses: AI writes posts in Tamil, Sinhala or English, every post carries an "Order on WhatsApp" button, and the dashboard shows which post brought how many orders and how many rupees.**

It is not just a post scheduler. We sell **customers to businesses**, and the software is the proof.

## 2. What it does (the 5-step loop)

1. **AI writes the post.** The owner types "new sarees arrived, 10% off" and gets 3 captions in English, தமிழ், සිංහල, Tanglish or Singlish, in the brand's voice.
2. **It publishes to Facebook and Instagram**, right away or at a scheduled time.
3. **Every post gets an "Order on WhatsApp" link** with a tracking code (e.g. `#P-7KQ2`).
4. **When a customer messages on WhatsApp:**
   - an auto-reply goes out instantly, even at 2 a.m.
   - the customer is saved as a **lead**
   - the system knows **which post** brought them
5. **The owner marks the lead "Won – LKR 4,500"**, and the dashboard shows: *this post → 14 inquiries → 5 orders → LKR 22,500*.

## 3. How it works (technically, in brief)

| Part | Technology |
|---|---|
| Web app (phone + desktop) | React + Tailwind, on Firebase Hosting |
| Login, database, file storage | Firebase Auth, Firestore, Storage |
| Server logic | Firebase Cloud Functions (Node 22, Mumbai region) |
| AI captions | Claude (Anthropic API) |
| Facebook / Instagram / WhatsApp | Meta official APIs (Graph API, WhatsApp Cloud API) |

Security: each company's data is fully separated (tested with 44 automated attack tests), and social-media tokens are encrypted and never reach the browser.

## 4. Value for the customer

| Their problem today | With SMARTMARK |
|---|---|
| No time or ideas to write posts | AI writes them in 30 seconds, in their language |
| WhatsApp replies are late, so customers leave | Instant auto-reply; no lead is missed |
| They don't know which post works | They see which post brought orders and money |
| They can't afford a marketing person | LKR 3,900/month, or our team runs it for them |

## 5. Value for SMART (how we make money)

**A. Done-for-you (DFY) service: quick cash from week 2**
- Our team runs the client's social media and WhatsApp using SMARTMARK.
- **LKR 35,000–75,000 per month + one-time setup fee of LKR 10,000–25,000.**
- We can sell this now, before the self-serve product is polished.

**B. Self-serve SaaS: long-term margin**
- Starter **LKR 3,900** · Business **LKR 7,900** · Agency **LKR 19,900** per month, with a 14-day free trial.
- Customers use it themselves, so staff cost is low and the target margin is about 75%.

**Break-even (example):** a team of 2 developers + 1 sales/onboarding person at about LKR 600k/month needs **~15 DFY clients**, or **8 DFY + 40 SaaS** customers. Everything above that is profit.
**Running cost is low:** about LKR 6 per AI generation, cheap Firebase hosting, and WhatsApp replies to customers are free under Meta's current pricing.

## 6. The plan (12 weeks)

| Weeks | Work |
|---|---|
| 0–2 | Meta Business verification, Meta app, PayHere account; **sign 5 DFY pilot clients** |
| 1–3 | Foundation ✅ (done in code) |
| 3–5 | Test Facebook/Instagram with real accounts |
| 4–6 | Tune AI captions with Tamil/Sinhala native speakers |
| 5–7 | Test the WhatsApp sales loop with a real number |
| 7–8 | Billing (PayHere) and admin |
| 8–10 | Security check, backups, submit Meta app review |
| 10–12 | Production launch; convert pilots to paying customers |

**Stop / go rules**
- No 5 pilots within 2 weeks → rethink the positioning.
- Fewer than 10 paying customers by month 3 → stop SaaS work and keep it as an internal agency tool.
- 40+ paying customers with churn under 5% by month 6 → expand (TikTok, YouTube, India/Malaysia).

## 7. Where we are now

- ✅ Code ready: Facebook, Instagram, WhatsApp, AI, leads, dashboard, admin. 44 security tests pass; CI runs on every PR.
- ✅ Production deploy is set up: GitHub `main` → Firebase, automatically.
- ⬜ Production Firebase project, Meta app, Anthropic key and secrets still need to be created. Follow [07-PRODUCTION-SETUP](07-PRODUCTION-SETUP.md), then run its real test checklist.
- ⬜ Business approvals (Meta verification, Tech Provider, PayHere) not started.

## 8. Who sees what

| Screen | Who | Purpose |
|---|---|---|
| Customer app (Dashboard, Posts, Leads, …) | Each business and its team | Run their own company |
| Settings → Team (owner/admin roles) | The **customer's** owner/admins | Manage their own staff |
| **Platform admin** (`/admin`) = super admin | **SMART staff only** | See all clients, set plans after payment, connect WhatsApp numbers |

**One line:** *We are not selling software. We are selling customers to businesses, and the software proves it.*
