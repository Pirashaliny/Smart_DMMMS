# 02 — Product MVP Specification

The MVP is the smallest product that can show a customer **"this brought me sales"**. Everything not listed here is out of scope until the month-3 gate (see [01-BUSINESS-PLAN](01-BUSINESS-PLAN.md)).

## 1. Roles

| Role | Can do |
|---|---|
| **owner** | Everything, including team, plan and deleting the company |
| **admin** | Everything except deleting the company and changing the owner |
| **editor** | Create/edit/schedule posts, use AI, work leads, edit auto-replies |
| **viewer** | Read only (useful for a client approver or an agency's client) |
| **platform admin** (SMART staff, custom claim `admin`) | Set plan/status for any company, onboard WhatsApp numbers |

A user can belong to many companies (agencies). The company switcher in the top bar changes the **active company**.

## 2. Screens and features

### 2.1 Auth
- Email + password sign-up, email verification, login, password reset.
- Unverified users cannot reach the app.

### 2.2 Onboarding (create company)
Fields: business name, industry, WhatsApp business number (shown in order links), languages (any of `en`, `ta`, `si`), brand voice (friendly / professional / fun / premium), short description, products & price notes, target audience, location/city.
Result: the company is created on the **server** (callable `createCompany`), the user becomes **owner**, the plan is `trial` with 14 days, and the company is set as active.

### 2.3 Dashboard ("Is it working?")
For the selected month:
- Posts published / scheduled / failed
- WhatsApp inquiries (leads) this month, leads won, **sales value (LKR)** from won leads
- **Top posts by inquiries** (attributed via the tracking code)
- Onboarding checklist until complete: company profile → connect Facebook/Instagram → connect WhatsApp → first post → first lead
- AI usage this month vs plan limit

### 2.4 Create post (composer)
- Caption editor with **AI Write**: topic/offer, language (`en`/`ta`/`si`/mixed), tone, goal (sell / announce / engage / festival). Returns **3 options** plus suggested hashtags. The user picks one and edits it.
- Media: up to 10 images or 1 video (Firebase Storage, `companies/{id}/media/...`). Instagram requires media.
- Channels: choose from connected Facebook Pages / Instagram accounts.
- **"Add Order on WhatsApp link"** toggle (on by default when WhatsApp is connected): adds `https://wa.me/<number>?text=<prefilled message with code #P-XXXX>`. Every post gets a unique short code.
- Draft / Publish now / Schedule (date-time in the company timezone, default `Asia/Colombo`).
- Validation before scheduling: time is in the future, each channel is connected and healthy, Instagram has media, caption length fits.

### 2.5 Posts & calendar
- List with status per channel: `draft`, `scheduled`, `publishing`, `published`, `partially_published`, `failed`, `cancelled`.
- Month calendar view.
- Actions: edit draft, cancel scheduled, retry failed channels (server-side), delete.
- Shows the platform error message and what to do next (e.g. "Reconnect Facebook").

### 2.6 Channels (connect accounts)
- **Facebook + Instagram:** "Connect with Facebook" → Meta OAuth → list the Pages the user manages (and their linked Instagram professional accounts) → the user ticks which ones to connect. Tokens stay on the server, encrypted.
- **WhatsApp:** during the pilot this is connected by SMART staff (platform admin) with the customer's phone number ID and system-user token. Once SMART is a Meta Tech Provider, it moves to Embedded Signup.
- Status per channel: `connected`, `needs_reauth`, `disconnected`. Disconnect deletes the tokens.

### 2.7 Leads (WhatsApp sales inbox)
- Every new WhatsApp sender becomes a lead: phone, profile name, first message, last message time, source post (when the message carries `#P-XXXX`).
- Status pipeline: `new` → `contacted` → `won` / `lost`. When marked won, enter the **order value (LKR)**.
- Lead detail shows the message history received through the webhook.
- Filter by status and by source post.

### 2.8 Auto-replies
- **Welcome reply:** sent to a new lead's first message (once per lead per 24 hours).
- **Keyword replies:** any of several keywords (e.g. `price, vilai, mila`) → reply text. First match wins, in priority order.
- Replies go out only inside WhatsApp's 24-hour customer-service window (which is always the case for a reply to an incoming message).

### 2.9 Settings
- Company profile & brand (used by the AI).
- Team: list members and roles. MVP: the owner adds a member by email (the user must already have an account). Invite emails come later.
- Plan & usage: current plan, status, trial end date, AI usage. Upgrades go through "Contact us" / payment link (manual activation in MVP, PayHere in phase 5).

## 3. Plan limits (enforced on the server)

| Limit | trial | starter | business | agency |
|---|---|---|---|---|
| AI generations / month | 30 | 60 | 200 | 600 |
| Team members | 2 | 1 | 3 | 10 |
| Scheduled + published posts / month | 30 | 60 | 200 | 1,000 |

Companies per owner: 2, or 10 if the owner has at least one company on the `agency` plan. Limits live in `functions/src/plans.js`, which is the single source of truth.
If a plan is `expired` or `suspended`, the company can still read its data but cannot publish or use AI.

## 4. Non-functional requirements

- **Tenant isolation:** every read and write is scoped to a company the user is a member of (Firestore rules + server checks). Tested in the emulator.
- **Tokens** never reach the browser. They are encrypted at rest (AES-256-GCM with the key in Secret Manager).
- **No double publishing:** one job per (post, channel), claimed in a transaction. Uncertain outcomes are never retried blindly.
- Times are stored in UTC and shown in the company timezone.
- Works on mobile browsers (owners use phones).
- English UI first. Tamil/Sinhala UI translation comes after launch; AI **content** supports all three from day one.

## 5. Out of scope for MVP

TikTok, YouTube and LinkedIn publishing; AI images/video; comment inbox; approvals workflow (viewer role covers basic client review); analytics pulled from platform insights; PayHere automation (manual first); invite emails; mobile app.
