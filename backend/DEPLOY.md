# Deploy the CASMOH backend on Railway

Result: the API runs at `https://<your-app>.up.railway.app/api` (or your own domain).

Cost: Railway Hobby $5/month (includes $5 of usage) + MongoDB Atlas free + Cloudinary free.

---

## 1. MongoDB Atlas (free database)
1. Sign up at https://www.mongodb.com/cloud/atlas/register
2. **Create cluster** → **M0 Free** → AWS → region **Paris** or **Frankfurt**.
3. **Database Access** → *Add New Database User* → username + **strong** password (save them).
4. **Network Access** → *Add IP Address* → **Allow access from anywhere** (`0.0.0.0/0`).
   Railway has no fixed IP on Hobby, so this is needed; the strong password protects the database.
5. **Connect → Drivers** → copy the string and add the database name `casmoh` before `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/casmoh?retryWrites=true&w=majority`

**Move your current data (optional)** — with MongoDB Database Tools installed, on your PC:
```
mongodump --uri "<local DATABASE_URL>" --out dump
mongorestore --uri "<Atlas connection string>" dump
```

---

## 2. Push the code to GitHub
Railway deploys from GitHub. Commit your work and push the branch you want to deploy
(e.g. `main`). `.env` files are git-ignored, so secrets are never pushed.

---

## 3. Create the Railway project
1. Go to https://railway.com → sign in **with GitHub** → choose the **Hobby** plan.
2. **New Project → Deploy from GitHub repo** → select `ColisExpress`
   (allow Railway access to the repo if asked).
3. Click the new service → **Settings**:
   | Setting | Value |
   |---|---|
   | Source → **Root Directory** | `backend` |
   | Source → **Branch** | the branch to deploy (e.g. `main`) |
   | Build → **Custom Build Command** | `npm ci --include=dev && npm run build` |
   | Deploy → **Custom Start Command** | `npm start` |
   | Deploy → **Healthcheck Path** | `/api/health` |
   | Deploy → **Replicas** | **1** (live tracking needs a single instance) |
   | Deploy → **Region** | an EU region (e.g. Amsterdam) |

   > Why `--include=dev`: `NODE_ENV=production` makes npm skip devDependencies,
   > but TypeScript (a devDependency) is needed to build.

---

## 4. Add the environment variables
Service → **Variables** → **Raw Editor** → paste and fill (see `.env.example`):
```
NODE_ENV=production
DATABASE_URL=<Atlas string from step 1>
JWT_SECRET=<64+ random characters>
CORS_ORIGINS=https://your-website-domain
ADMIN_EMAIL=<client admin email>
ADMIN_PASSWORD=<strong password>
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://<your-app>.up.railway.app/api/backup/google/callback
TWILIO_ACCOUNT_SID=...
TWILIO_AUTH_TOKEN=...
TWILIO_WHATSAPP_FROM=whatsapp:+...
TWILIO_CONTENT_SID=...
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```
- Do **not** set `PORT`: Railway sets it automatically and the server reads it.
- Generate `JWT_SECRET` on your PC:
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- Leave `CORS_ORIGINS` empty until the website is online, then set it.

Click **Deploy** (or *Apply changes*).

---

## 5. Get the public address
Service → **Settings → Networking → Generate Domain**.
You get `https://<your-app>.up.railway.app`.
- Put this address in `GOOGLE_REDIRECT_URI` (step 4) if you had not yet.
- Open `https://<your-app>.up.railway.app/api/health` → must show `{"status":"ok"}`.
- **Own domain (optional):** *Networking → Custom Domain* → `api.yourdomain.com` →
  add the **CNAME** record Railway shows in your domain's DNS. HTTPS is automatic.

---

## 6. Create the admin account
Skip this if you imported your existing data (the admin already exists).

On your PC, in `backend/`, run the seed once against Atlas (PowerShell):
```
$env:NODE_ENV="production"; $env:DATABASE_URL="<Atlas string>"; $env:ADMIN_EMAIL="<email>"; $env:ADMIN_PASSWORD="<password>"; npm run build; npm run seed:admin
```
Then you can delete `ADMIN_PASSWORD` from the Railway variables.

---

## 7. Outside services
1. **Google Cloud Console** → Credentials → your OAuth client → **Authorized redirect URIs** →
   add `https://<your-app>.up.railway.app/api/backup/google/callback`.
   Then **Google Auth Platform → Audience → Publish app**.
2. **Twilio**: use an approved WhatsApp sender (not the sandbox) for real customers.
   Incoming webhook (if used): `https://<your-app>.up.railway.app/api/whatsapp/webhook`.
3. **Railway → Workspace → Usage**: set a **usage limit** (e.g. $10) to avoid surprises.

---

## 8. Point the apps to the API
- Website `frontend/.env`: `VITE_API_URL=https://<your-app>.up.railway.app/api`
- Mobile `mobile/.env`: `EXPO_PUBLIC_API_URL=https://<your-app>.up.railway.app/api`

---

## Updating later
Push to the deployed branch on GitHub → Railway builds and deploys automatically.

## Logs and problems
- Service → **Deployments** → click a deployment → **Build Logs** / **Deploy Logs**.
- `DATABASE_URL is not defined` → variable missing.
- `JWT_SECRET must be set` → add a JWT_SECRET of 32+ characters.
- `MongoServerSelectionError` → Atlas Network Access is not `0.0.0.0/0`, or wrong password.
- Build fails with `tsc: not found` → the Custom Build Command from step 3 is missing.
