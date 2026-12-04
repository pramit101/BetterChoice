# Deploying the backend to Railway

## 1. Create the service

1. railway.app → sign in with GitHub → **New Project** → **Deploy from GitHub repo** → `pramit101/BetterChoice`
2. Open the new service → **Settings**:
   - **Branch:** `main` (or `feature/ai-scan-subscriptions` until it's merged)
   - **Root Directory:** `backend`
   - **Region:** Southeast Asia (Singapore), closest to the Supabase database in Tokyo
   - **Healthcheck Path:** `/health`
   - Build and start commands can stay empty; Railway runs `npm run build` (Prisma generate) and `npm start` from `package.json`

## 2. Environment variables

Service → **Variables** → **Raw Editor**, paste these keys with the values from `backend/.env`:

```
DATABASE_URL=
DIRECT_URL=
GEMINI_API_KEY=
USDA_KEY=
FIREBASE_PROJECT_ID=
REVENUECAT_WEBHOOK_AUTH=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

The last two let account deletion remove the user's meal photos from Supabase
Storage (Supabase → Project Settings → API → `service_role` key). Without them,
accounts are still deleted but photos are left behind. Keep the service role key
server-side only; never put it in the app's `.env`.

Don't set `PORT`; Railway provides it.

## 3. Get a public URL

Service → **Settings → Networking → Generate Domain**. You get something like
`https://betterchoice-production.up.railway.app`.

Check it: open `https://<your-domain>/health` → `{"ok":true}`.

## 4. Point things at it

- **App:** `constants/IP.tsx` → `export const IP = "https://<your-domain>";`
- **RevenueCat:** Integrations → Webhooks → URL `https://<your-domain>/api/webhooks/revenuecat`,
  Authorization header = the full `REVENUECAT_WEBHOOK_AUTH` value (including `Bearer `).
  Send a test event; Railway's **Deploy Logs** should show `RevenueCat …: ignored: TEST`.

## Database migrations

Migrations are **not** run on deploy. When a new one is added, run it once from this machine:

```
cd backend && npx prisma migrate deploy
```

## Updating

Every push to the selected branch redeploys automatically. Logs are under the service's **Deployments** tab.
