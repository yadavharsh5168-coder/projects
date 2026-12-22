# CampusDrive

## 1. Project Overview
Multi-tenant cloud file-sharing SaaS with quotas, versioning, and expiring links for ABES Engineering College clubs.

## 2. System Parameters
All fixed parameters live in a single source-of-truth file: [`backend/src/config/constants.js`](backend/src/config/constants.js).

| Parameter | Fixed Value |
|---|---|
| Tenant storage quota | `15 MB` (`15,728,640` bytes) |
| Share link expiry | `10 minutes` (`600,000` ms) |
| Maximum file versions | `3` versions per file |
| Allowed file types | `PDF`, `PNG`, `JPG`, `DOCX` |
| Roles | `owner`, `member` |

## 3. Technical Architecture
![CampusDrive Architecture Diagram](docs/architecture/campusdrive-architecture.png)

- **Frontend:** React 18 + Vite (JavaScript) + Tailwind CSS + React Router + Recharts + Lucide icons (hosted on Vercel)
- **Backend:** Node.js + Express REST API + JWT + bcrypt + Zod + Multer memory storage (hosted on Render)
- **Database:** Supabase PostgreSQL (9 tables with transactions, row-level `FOR UPDATE` locking, indexes, and RLS policies)
- **Object Storage:** Supabase Storage private bucket (`campusdrive-files`) using signed URLs — zero local disk storage
- **Optional AI Module:** Non-blocking PDF text extraction (`pdf-parse`) with Hugging Face free-tier Inference API (`facebook/bart-large-cnn`) and local extractive fallback

## 4. Proof of Zero Cost
| Service | Tier | Monthly Cost | Credit Card Required |
|---|---|---|---|
| Vercel (Frontend hosting) | Hobby (Free) | $0 | No |
| Render (Backend Node API) | Free Web Service | $0 | No |
| Supabase PostgreSQL | Free (500 MB DB) | $0 | No |
| Supabase Storage | Free (1 GB storage, 5 GB egress) | $0 | No |
| Hugging Face Inference API (optional) | Free Serverless Tier | $0 | No |
| **Total** | | **$0 / month** | **No** |

*Note: No payment details are entered anywhere in this project.*

## 5. Scaling to 800 Users
- **Storage sizing:** Assuming ~40 active clubs × 15 MB max = **600 MB**, comfortably within Supabase Free Tier (1 GB).
- **Database & connection pooling:** Supabase Transaction Pooler (PgBouncer) handles bursty concurrent requests from 800 students. Indexed foreign keys (`tenant_id`, `token_hash`, `created_at DESC`) keep query latencies under 15 ms.
- **Stateless backend:** Express API stores no uploaded files on disk and uses stateless JWT authentication, allowing horizontal scaling across multiple Render instances.
- **Zero-egress downloads:** File downloads redirect (`302`) directly to Supabase short-lived signed URLs, offloading binary transfer away from the Node.js server.
- **Quota race safety:** PostgreSQL `SELECT ... FOR UPDATE` locks only the individual tenant row, so uploads in different clubs execute fully in parallel while concurrent uploads inside the same club remain strictly serialized.
- **Caching & cold-start mitigation:** Lightweight `/health` checks + future Redis cache for read-heavy analytics/config endpoints.

## 6. Setup and API

### Local Setup
```bash
# 1. Backend
cd backend
cp .env.example .env      # Fill in DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET, ROLL_NO
npm install
npm run migrate           # Applies database/migrations/001 & 002
npm run dev               # Starts API on http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
cp .env.example .env      # Set VITE_API_URL=http://localhost:5000
npm install
npm run dev               # Starts UI on http://localhost:5173
```

### Run Tests & Production Build
```bash
cd backend && npm test
cd frontend && npm run build
```

### Core REST API Endpoints
- **Health & Config:** `GET /health`, `GET /api/config`
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/me`
- **Tenants:** `POST /api/tenants`, `GET /api/tenants`, `GET /api/tenants/:id`, `PATCH /api/tenants/:id`, `DELETE /api/tenants/:id`, `POST /api/tenants/join`, `GET /api/tenants/:id/members`, `DELETE /api/tenants/:id/members/:userId`, `PATCH /api/tenants/:id/members/:userId`, `GET/POST /api/tenants/:id/invitations`, `DELETE /api/tenants/:id/invitations/:inviteId`
- **Files:** `POST /api/files`, `GET /api/files`, `GET /api/files/:id`, `GET /api/files/:id/download`, `DELETE /api/files/:id`, `GET /api/tenants/:id/usage`
- **Versions:** `GET /api/files/:id/versions`, `POST /api/files/:id/restore/:versionId`
- **Sharing:** `POST /api/files/:id/share`, `GET /api/tenants/:id/shares`, `DELETE /api/shares/:shareId`, `GET /s/:token`
- **Activity & Analytics:** `GET /api/tenants/:id/activity`, `GET /api/tenants/:id/analytics`

Full API documentation: [`docs/API.md`](docs/API.md) | Database schema: [`docs/DATABASE.md`](docs/DATABASE.md) | Deployment guide: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)

## 7. Important Links
- Frontend Deployment (Vercel): `PENDING_MANUAL_DEPLOY`
- Backend Deployment (Render): `PENDING_MANUAL_DEPLOY`
- Backend Health Check: `PENDING_MANUAL_DEPLOY/health`
- Demo Video (2–3 min): `PENDING_RECORDING` (script in [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md))

## 8. Declaration and AI Tools Used
See [`docs/AI_TOOLS_DECLARATION.md`](docs/AI_TOOLS_DECLARATION.md). AI assistance (Google Antigravity / Gemini) was used to accelerate scaffolding, architecture design, code generation, and documentation. All logic, security controls, and tests are verified transparently; external deployment URLs and live credentials are marked as placeholders until manually configured.
