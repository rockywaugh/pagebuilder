# Deploy PageBuilder on Railway

Production URL: **https://pagebuilder.biz**  
GitHub repo deploys from **`main`**. This guide is what you do in Railway, GitHub, Google, and Stripe. Merging the Railway PR does not finish the dashboard work.

Pushes to `main` should auto-deploy. Turn on **Wait for CI** so a red GitHub Actions run blocks the deploy.

## Do you need the custom domain first?

You can create the Railway service and first deploy without `pagebuilder.biz` attached. Set `NEXT_PUBLIC_APP_URL` to the Railway URL for that first boot, then switch it to `https://pagebuilder.biz` when the domain is live and **redeploy** (Next.js inlines `NEXT_PUBLIC_*` at build time).

Google OAuth and the live Stripe webhook **do** need `https://pagebuilder.biz` before those features work in production. Local `http://localhost:3000` redirect URIs can stay in Google for development.

---

## Persistent volume (SQLite)

PageBuilder stores accounts, analytics, projects, uploads, and published HTML on disk. Railway’s container filesystem is ephemeral unless you mount a volume.

| Railway setting | Value |
|---|---|
| Mount path | `/data` |
| App env var | `DATA_DIR=/data` |

Files that land on the volume:

- `/data/accounts.sqlite` — users
- `/data/analytics.sqlite` — analytics and shop orders
- `/data/projects/` — page JSON
- `/data/uploads/` — photos
- `/data/published/` — live HTML
- `/data/outbox/`, `/data/guest-tokens.json`, `/data/sites.json`

Create the volume **before** the first production traffic you care about. A deploy without the volume starts with an empty database.

Local default is still `./data` when `DATA_DIR` is unset.

---

## Production env checklist

Set these on the Railway **service** (Variables). Mark **required** ones before you point real users at the domain.

| Variable | Required | Where to get it |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | **Yes** | `https://pagebuilder.biz` (no trailing slash). Must be present at **build** time. |
| `SESSION_SECRET` | **Yes** | Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. New value, not the local one. |
| `DATA_DIR` | **Yes** on Railway | `/data` (must match the volume mount). |
| `CLEANUP_SECRET` | **Yes** in production | Same generator as `SESSION_SECRET`. |
| `GOOGLE_CLIENT_ID` | For Google SSO | [Google Cloud Credentials](https://console.cloud.google.com/apis/credentials) → OAuth client ID, type **Web application**. |
| `GOOGLE_CLIENT_SECRET` | For Google SSO | Same OAuth client. |
| `STRIPE_SECRET_KEY` | For real payments | [Stripe API keys](https://dashboard.stripe.com/apikeys) live `sk_live_…` (use `sk_test_…` until you are ready). Production **rejects** demo checkout. |
| `STRIPE_WEBHOOK_SECRET` | With Stripe | Stripe webhook endpoint signing secret `whsec_…` for `https://pagebuilder.biz/api/stripe/webhook`. |
| `STRIPE_PRICE_EXPORT` | Optional | Stripe Price ID `price_…` one-time $29. App can fall back to that amount. |
| `STRIPE_PRICE_MEMBERSHIP` | Optional | Recurring monthly $19. |
| `STRIPE_PRICE_DEPLOY` | Optional | Recurring monthly $10. |
| `STRIPE_PRICE_HOSTED_LOGIN` | Optional | Recurring monthly $5. |
| `STRIPE_PRICE_HOSTED_CHECKOUT` | Optional | Recurring monthly $5. |
| `RESEND_API_KEY` | For real email | [Resend API keys](https://resend.com/api-keys) `re_…`. Without it, codes go to `/data/outbox`. |
| `MAIL_FROM` | With Resend | Verified domain, e.g. `PageBuilder <noreply@pagebuilder.biz>`. |
| `OPENAI_API_KEY` | Optional | [OpenAI API keys](https://platform.openai.com/api-keys). Studio works without it. |
| `OPENAI_MODEL` | Optional | Default `gpt-4.1-mini`. |
| `APPLE_CLIENT_ID` | Optional | Apple Services ID. Needs HTTPS + this domain. |
| `APPLE_TEAM_ID` | Optional | Apple Developer membership Team ID. |
| `APPLE_KEY_ID` | Optional | Sign in with Apple key ID. |
| `APPLE_PRIVATE_KEY` | Optional | `.p8` contents (`\n` for newlines is fine). |
| `ALLOWED_ORIGINS` | Optional | Comma-separated extra hosts if you also serve a `www` or Railway URL. |

Railway also injects `PORT` and `RAILWAY_PUBLIC_DOMAIN`. Do not override `PORT`. `RAILWAY_PUBLIC_DOMAIN` is added to the CSRF allow-list automatically.

---

## Railway setup (step by step)

### 1. Connect GitHub

1. Open [Railway](https://railway.app) → **New** → **GitHub Repo**.
2. Select `rockywaugh/pagebuilder` (or the repo that holds this code).
3. Set the production branch to **`main`**.
4. Railway will detect Nixpacks + `railway.json` (`npm run build` / `npm run start`, healthcheck `/api/health`). Nixpacks is pinned to **Node 22** (`nixpacks.toml`) because the app uses `node:sqlite`, which is not in Node 20.

### 2. Wait for CI

1. In the service → **Settings** → **Wait for CI** (or the GitHub deploy trigger equivalent).
2. Merges to `main` run `.github/workflows/ci.yml` (typecheck and production build must pass; lint is reported but does not fail the gate yet because of existing React hook warnings).
3. Railway should deploy only after that check is green.

### 3. Volume

1. Service → **Volumes** → **Add volume**.
2. **Mount path:** `/data`
3. Set variable `DATA_DIR` = `/data`.

### 4. Variables

Add the table above. At minimum for a first production boot:

```
NEXT_PUBLIC_APP_URL=https://pagebuilder.biz
SESSION_SECRET=<new 64-char hex>
DATA_DIR=/data
CLEANUP_SECRET=<new 64-char hex>
```

Add Google and Stripe when those features should work on the live site.

Trigger a **redeploy** after changing `NEXT_PUBLIC_APP_URL` so the client bundle picks it up.

### 5. Custom domain

1. Railway service → **Settings** → **Networking** → **Custom domain**.
2. Add `pagebuilder.biz` (and `www` if you use it).
3. Point DNS as Railway shows (usually a CNAME to `*.up.railway.app`, or an ALIAS/A record).
4. Wait for HTTPS to provision.

### 6. Google redirect URI

In [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials), edit the **Web application** client:

- Authorized JavaScript origins: `https://pagebuilder.biz`
- Authorized redirect URIs: `https://pagebuilder.biz/api/auth/oauth/callback`

Keep the localhost rows if you still sign in locally.

### 7. Stripe webhook

1. Stripe Dashboard → **Developers** → **Webhooks** → **Add endpoint**.
2. Endpoint URL: `https://pagebuilder.biz/api/stripe/webhook`
3. Events:

   - `checkout.session.completed`
   - `invoice.paid`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`

4. Copy the endpoint’s signing secret into `STRIPE_WEBHOOK_SECRET`.
5. Use **live** keys only when you intend to charge real cards.

---

## Healthcheck

`GET https://pagebuilder.biz/api/health` returns `{ "ok": true, "service": "pagebuilder" }`. Railway uses that path after each deploy.

## Local production build

```bash
NEXT_PUBLIC_APP_URL=https://pagebuilder.biz \
SESSION_SECRET=local-prod-check-secret-at-least-32-chars \
npm run build
npm run start
```

Then open `/api/health`. Do not point `DATA_DIR` at production data from your laptop.
