# MB Solar Discover 2026

**Interactive Expo Engagement & Lead Intelligence System** built for **MB Solar Hub** (*India's #1 Solar Aggregator Platform*) at **RE-NXT Solar & Renewable Energy Expo 2026, Vijayawada**.

## Architecture

- **Frontend (`/frontend`)**: React 19 + Vite + Tailwind CSS v4 + Framer Motion + Lucide React + Recharts.
- **Backend (`/backend`)**: FastAPI + Pydantic v2 + SQLAlchemy 2.0 + PyJWT + bcrypt + SlowAPI rate limiting.
- **Data Science & Reporting (`/backend/app/services`)**: Pandas + RapidFuzz + NumPy + OpenPyXL multi-sheet Excel & CSV exports.
- **Database (`/supabase/migrations`)**: PostgreSQL schema with foreign-key indexes, check constraints, triggers, and Row-Level Security (RLS).

## Quick Local Setup

### 1. Backend (FastAPI + Built-in SQLite)

```powershell
cd d:\expo\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

SQLite (`mb_solar_discover.db` with WAL mode enabled for concurrent mobile visits) is ready out of the box—no external database setup required for the expo. An initial admin account is seeded automatically (`admin@mbsolarhub.com` / `ChangeMe@2026!`). Set `DATABASE_URL` only if you later choose to connect PostgreSQL.

### 2. Frontend (React + Vite)

```powershell
cd d:\expo\frontend
npm run dev
```

- Public Visitor Experience: `http://localhost:5173/`
- Privacy Information Page: `http://localhost:5173/privacy`
- Management Analytics Dashboard: `http://localhost:5173/admin`

### 3. Generate Exhibition QR Code

```powershell
d:\expo\backend\.venv\Scripts\python.exe d:\expo\scripts\generate_qr.py --url "https://your-vercel-domain.vercel.app/?utm_source=renxt_expo&utm_medium=qr&utm_campaign=solar_discover"
```

## Replit Deployment (Single-App + Built-in SQLite)

1. Push this repo to GitHub (or upload the `d:\expo` folder to a new **Replit** project). [`.replit`](file:///d:/expo/.replit) is already configured.
2. In Replit **Secrets**, set:
   - `JWT_SECRET_KEY` = any long random secret string
   - `ADMIN_BOOTSTRAP_EMAIL` = `admin@mbsolarhub.com`
   - `ADMIN_BOOTSTRAP_PASSWORD` = your strong admin password
3. Click **Run** to test in the Replit preview, then click **Deploy → Reserved VM** (recommended so the server never sleeps and SQLite stays persistent during the expo).
4. Copy your live Replit URL (e.g., `https://mb-solar-discover.replit.app`) and generate the QR code:
   ```powershell
   d:\expo\backend\.venv\Scripts\python.exe d:\expo\scripts\generate_qr.py --url "https://YOUR-REPLIT-URL.replit.app/?utm_source=renxt_expo&utm_medium=qr&utm_campaign=solar_discover"
   ```

## Alternative Cloud Deployment (Vercel + Render + Supabase)

1. **Supabase PostgreSQL**: Run `supabase/migrations/20261204000001_initial_schema.sql` in your Supabase SQL Editor.
2. **Render Backend**: Deploy `backend/` using `render.yaml`, setting `DATABASE_URL`, `JWT_SECRET_KEY`, `ADMIN_BOOTSTRAP_PASSWORD`, and `CORS_ORIGINS`.
3. **Vercel Frontend**: Deploy `frontend/` with `VITE_API_BASE_URL` pointing to your Render backend URL.
