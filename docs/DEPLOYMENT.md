# CampusDrive Deployment Guide (Zero-Cost Stack)

## Step 1: Supabase (PostgreSQL + Private Storage)
1. Create a free project at https://supabase.com (no credit card required).
2. Open **SQL Editor** and run:
   - `database/migrations/001_initial_schema.sql`
   - `database/migrations/002_rls_and_policies.sql`
   *(Alternatively, set `DATABASE_URL` in `backend/.env` and run `npm run migrate`.)*
3. Confirm in **Storage** that bucket `campusdrive-files` exists and is marked **Private** (NOT public).
4. Gather credentials:
   - **Database URI:** Project Settings → Database → Connection string (Transaction or Session Pooler URI)
   - **Project URL:** Project Settings → API → Project URL
   - **Service Role Key:** Project Settings → API → `service_role` key (**Backend ONLY — never put in frontend!**)

## Step 2: Render (Backend Node.js API)
1. Push this repository to GitHub.
2. In Render, create a **New Web Service** connected to your repo (or use the included `render.yaml`).
   - Root Directory: `backend`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Plan: **Free**
   - Health Check Path: `/health`
3. Set Environment Variables in Render:
   - `NODE_ENV=production`
   - `PORT=5000`
   - `ROLL_NO=<your exact ABES roll number>`
   - `JWT_SECRET=<random 64-char hex secret>`
   - `DATABASE_URL=<supabase pooler URI>`
   - `DATABASE_SSL=true`
   - `SUPABASE_URL=<https://xxx.supabase.co>`
   - `SUPABASE_SERVICE_ROLE_KEY=<service_role_key>`
   - `SUPABASE_STORAGE_BUCKET=campusdrive-files`
   - `CORS_ORIGIN=<your Vercel frontend URL, e.g. https://campusdrive.vercel.app>`
   - `PUBLIC_BASE_URL=<your Render backend URL, e.g. https://campusdrive-api.onrender.com>`
   - `HUGGINGFACE_API_KEY=<optional free Hugging Face token>`
4. Verify `GET https://<your-render-url>/health` returns `{ roll_no, problem: 3, commit }`.

## Step 3: Vercel (Frontend React + Vite)
1. In Vercel, import the same GitHub repository.
   - Root Directory: `frontend`
   - Framework Preset: `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`
2. Add Environment Variables:
   - `VITE_API_URL=<your Render backend URL, no trailing slash>`
   - `VITE_SHARE_BASE_URL=<your Render backend URL, no trailing slash>`
3. Deploy! (`frontend/vercel.json` handles React Router SPA fallback automatically.)
4. Copy the live Vercel URL back into Render's `CORS_ORIGIN` variable and redeploy Render if needed.
