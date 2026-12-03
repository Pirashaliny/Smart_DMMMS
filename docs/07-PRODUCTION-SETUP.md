# 07 — Production Setup, Go-Live and Real Testing

One Firebase project (`production`) runs the live app. Code goes **GitHub → (merge to `main`) → GitHub Actions → Firebase**.

Legend: **[You]** = only you can do it (accounts, payment, approvals) · **[Claude]** = Claude can run it from this computer once you say OK.

---

## A. Where every setting lives

| File / place | What | Committed? |
|---|---|---|
| `.env.production` | Firebase **web** config for the website (public identifiers, not secrets) | Yes |
| `.env.example` | Template for the file above | Yes |
| `functions/.env.<projectId>` | Non-secret function settings: `APP_URL`, `META_REDIRECT_URI`, `META_GRAPH_VERSION`, `META_LOGIN_CONFIG_ID` | Yes |
| `functions/.env.example` | Template for the file above | Yes |
| **Google Secret Manager** | `META_APP_ID`, `META_APP_SECRET`, `ANTHROPIC_API_KEY`, `TOKEN_ENC_KEY`, `OAUTH_STATE_SECRET`, `WHATSAPP_VERIFY_TOKEN` | Never in files |
| GitHub → Settings → Secrets → `FIREBASE_SERVICE_ACCOUNT` | Key that lets GitHub Actions deploy | Never in files |
| `.firebaserc` | Which Firebase project is `production` | Yes |
| `.env` (old prototype) | Old Express settings. **Not used by this code.** Delete it (step 1) | No (ignored) |
| `serviceAccountKey.json` | Admin key, used only by `scripts/set-admin.mjs` on your computer | No (ignored) |

---

## B. Go-live steps (do them in order)

### 1. Clean up old secrets **[You]**
- GitHub → Settings → Developer settings → Fine-grained tokens → **revoke** the token that was pasted in chat.
- Root `.env` holds an old Meta app secret and page token. If you will reuse that Meta app, note its **App ID** first. Then in Meta for Developers → App → Settings → Basic, click **Reset** on the App Secret, and delete the `.env` file.
- The current `serviceAccountKey.json` belongs to the old project `dmm-saas`. Delete it; you will download a new one in step 10.

### 2. Create the Firebase project **[Claude with your OK, or You]**
- Pick a project ID (lowercase, globally unique), e.g. `smartmark-lk`.
- **Claude:** `firebase projects:create <id> --display-name "SMARTMARK"`, then sets `.firebaserc`.
- **Or you:** https://console.firebase.google.com → Add project. Google Analytics not needed.

### 3. Turn on billing (Blaze plan) **[You]**
Firebase Console → bottom-left **Upgrade** → Blaze → choose or create a billing account (card).
Then Google Cloud Console → Billing → **Budgets & alerts** → budget LKR 10,000/month with alerts at 50/90/100%.
Cloud Functions, Secret Manager and calls to Meta/Anthropic do not work without Blaze.

### 4. Turn on the Firebase services
- **[You]** Authentication → Get started → **Email/Password** → Enable.
- **[You]** Authentication → Templates → set the sender name to "SMARTMARK" (optional).
- **[Claude]** Firestore database in `asia-south1`: `firebase firestore:databases:create "(default)" --location asia-south1 --project production`
- **[You]** Storage → Get started → production mode → location `asia-south1`.

### 5. Website config **[Claude]**
`firebase apps:create web SMARTMARK --project production`, then `firebase apps:sdkconfig web --project production`. The values go into `.env.production`, and Claude also writes `functions/.env.<projectId>` with the real URLs.

### 6. Anthropic API key (AI captions) **[You]**
https://console.anthropic.com → sign up as SMART Pvt Ltd → Billing (add credit) → **Limits: set a monthly spend limit** (e.g. USD 30) → API Keys → Create key. Keep it for step 8; don't paste it in chat.

### 7. Meta app (Facebook, Instagram, WhatsApp) **[You]**
1. https://business.facebook.com → create/choose the **SMART Pvt Ltd** business → Settings → Security Center → **Start verification** (business documents). Approval takes days to weeks.
2. https://developers.facebook.com → My Apps → use the existing Business app (**DMMMS Poster**, already business-verified) or **Create app** → type **Business** → connect it to the business above.
3. **Add use cases**: *Manage everything on your Page* (already there), the Instagram content-publishing use case, and *WhatsApp*. In each use case → Customize → **Add** these permissions: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `business_management`, `instagram_basic`, `instagram_content_publish`, `whatsapp_business_messaging`, `whatsapp_business_management`.
4. Facebook Login for Business → Settings → **Valid OAuth Redirect URIs** = `https://asia-south1-<projectId>.cloudfunctions.net/metaOAuthCallback`
   Facebook Login for Business → **Configurations → Create configuration**: name "SMARTMARK connect", login variation *General*, access token *User access token*, assets *Pages* + *Instagram accounts*, the permissions above. Copy the **Configuration ID** into `functions/.env.<projectId>` as `META_LOGIN_CONFIG_ID` (it is not secret).
5. App settings → Basic: App domains = `<projectId>.web.app`; Privacy Policy URL, Terms URL, User data deletion URL (pages on your company website). Copy the **App ID** and **App Secret** for step 8.
6. While the app is in **Development mode**, only people added under App roles → Roles (Admins/Testers) can connect Pages. That is enough for real testing. Going public needs **App Review** (docs/04 step 6.4).
7. Apply to become a **Tech Provider** (WhatsApp → Get started), so customers can connect WhatsApp themselves later.

### 8. Secrets **[Claude runs the first command, you run the last three]**
```powershell
npm run secrets:init
```
This creates `TOKEN_ENC_KEY`, `OAUTH_STATE_SECRET` and `WHATSAPP_VERIFY_TOKEN` with random values. You never see or copy them.
Then you run these in **your own** terminal. Each one asks for the value; paste it there, not in chat:
```powershell
firebase functions:secrets:set META_APP_ID --project production
```
```powershell
firebase functions:secrets:set META_APP_SECRET --project production
```
```powershell
firebase functions:secrets:set ANTHROPIC_API_KEY --project production
```

### 9. First deploy **[Claude]**
`npm run deploy` publishes the website, rules, indexes and functions. On the first deploy, Firebase asks you to allow the Storage rules to read Firestore. Answer **Yes**, or approve it in Console → Storage → Rules.
The site is then live at `https://<projectId>.web.app`.

### 10. Make yourself platform admin (super admin) **[You + Claude]**
- **[You]** Sign up on the live site with your work email and verify it.
- **[You]** Firebase Console → Project settings → Service accounts → **Generate new private key** → save it as `serviceAccountKey.json` in the project folder (git-ignores it).
- **[Claude]** `node scripts/set-admin.mjs you@yourcompany.lk` (with `GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json`). Log out and in again: **Platform admin** appears in the menu.

### 11. Automatic deploys from GitHub **[You]**
1. Google Cloud Console (same project) → IAM & Admin → Service accounts → **Create**: name `github-deploy`.
2. Give it these roles: *Firebase Admin*, *Cloud Functions Admin*, *Cloud Run Admin*, *Service Account User*, *Secret Manager Viewer*, *Artifact Registry Administrator*, *Cloud Scheduler Admin*, *Cloud Build Editor*, *API Keys Viewer*.
3. That account → Keys → Add key → JSON → download.
4. GitHub → repo → Settings → **Environments** → New environment `production` → Add secret **`FIREBASE_SERVICE_ACCOUNT`** = the whole JSON file's content. Then delete the downloaded file.
5. From now on, every merge to `main` deploys automatically (Actions tab → "Deploy to Firebase").

### 12. WhatsApp webhook **[You]**
Meta app → WhatsApp → Configuration → Webhook:
- Callback URL: `https://asia-south1-<projectId>.cloudfunctions.net/whatsappWebhook`
- Verify token: run `firebase functions:secrets:access WHATSAPP_VERIFY_TOKEN --project production` in your terminal and paste the output
- Click **Verify and save**, then **Manage** → subscribe to **messages**.

---

## C. Real test checklist (production)

Use your own test Facebook Page with a linked Instagram **Professional** account, plus Meta's free WhatsApp **test number** (WhatsApp → API Setup).

| # | Test | Pass when |
|---|---|---|
| 1 | Sign up, verify email, create company | Dashboard shows "14 days left" |
| 2 | Channels → **Connect with Facebook** → choose your Page + Instagram | Both show *Connected* |
| 3 | Create post → **AI write** in Tamil and in Sinhala | 3 options come back, in natural language |
| 4 | Publish now: text only, then 1 photo, then 3 photos, to Facebook | Posts appear on the Page; "View" links work |
| 5 | Publish 1 photo to Instagram | Post appears on Instagram |
| 6 | Schedule a post 5 minutes ahead | It goes out on time (status *Published*) |
| 7 | Connect WhatsApp: Platform admin → *Connect WhatsApp* with the test number's Phone number ID, WABA ID and a token (WhatsApp → API Setup) | Channel shows *Connected* |
| 8 | From your phone, tap the *Order on WhatsApp* link in a published post and send | Lead appears with the post code; auto-reply arrives on the phone |
| 9 | Mark the lead *Won* with a value | Dashboard shows the sales value and the top post |
| 10 | Platform admin page | Your company is counted; set plan → *Business* works |
| 11 | Second user, different company | Cannot see the first company's anything |

Note: the Meta **test number's** temporary token expires after 24 hours. For a real customer, use a permanent system-user token (section D).

## D. Connecting a customer's WhatsApp (until Tech Provider is approved)
1. The customer's Meta Business → Settings → System users → Add → Admin → **Add assets**: their WhatsApp account (full control) → **Generate token** with `whatsapp_business_messaging`, `whatsapp_business_management`, permanent.
2. Copy their **Phone number ID** and **WhatsApp Business Account ID** (WhatsApp Manager).
3. SMARTMARK → Platform admin → Connect WhatsApp → paste them in. The token is encrypted and never shown again.

## E. Everyday operations
- **Release:** open a PR → CI (lint, build, functions load, 44 rules tests) must pass → merge → auto-deploy.
- **Rules tests on your computer:** `npm run test:rules` (needs Java 21+; `scripts/firebase-java21.mjs` finds it automatically).
- **Watch:** Firebase Console → Functions → Logs (errors in `runDueJobs`, `whatsappWebhook`). Weekly: channels showing *Reconnect needed*, failed posts, AI usage.
- **Backups:** Cloud Console → Firestore → Import/Export: schedule a daily export to a bucket.
- **Never** change `TOKEN_ENC_KEY` after customers connect. It would make every saved token unreadable.
- Before each release, check `META_GRAPH_VERSION` in `functions/.env.<projectId>` is still supported.
