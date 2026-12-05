# GATE CS 2027 — Personal Preparation & PYQ Management Platform

A full-stack, MongoDB-backed GATE Computer Science preparation platform built around 1,985 extracted PYQs spanning GATE 2007–2026 (30 distinct sessions), accessible from anywhere when connected to your MongoDB Atlas cluster.

---

## Workspace Structure

- `CS/` & `CS_sol/` — Original source PDFs (24 question papers + 9 official answer key PDFs)
- `FILE_INVENTORY.md`, `PYQ_EXTRACTION_REPORT.md`, `SUBJECT_TOPIC_MAPPING.csv`, `MANUAL_REVIEW.csv`, `QUESTIONS.json`, `data/diagrams/` — Phase 1 extracted PYQ dataset & reports
- `database/` — MongoDB index initializer (`migrate.js`), PYQ & paper test seeder (`import_pyqs.js`), backup/restore scripts (`backup.sh`, `restore.sh`), plus legacy reference schema (`migrations/001_initial_schema.sql`)
- `backend/` — Node.js + Express (CommonJS) REST API with `mongodb`, `bcrypt`, and JWT authentication
- `frontend/` — React + Vite + Tailwind CSS + Recharts application
- `API_DOCS.md` — Complete backend endpoint reference

---

## 1. Database Initialization (MongoDB / MongoDB Atlas)

1. Have a MongoDB URI ready (e.g. a MongoDB Atlas `mongodb+srv://...` connection string so your preparation history is accessible from anywhere, or a remote/local `mongodb://...` instance).
2. Create `backend/.env` from `backend/.env.example`:
   ```bash
   cp backend/.env.example backend/.env
   ```
   Edit `backend/.env` and set:
   - `MONGODB_URI` (your MongoDB Atlas or server URI)
   - `DB_NAME=gate_cs_2027`
   - `JWT_SECRET` (strong random secret)
3. Install dependencies (if not already installed):
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```
4. Create all MongoDB indexes and import all 1,985 PYQs plus 30 official previous-year paper tests:
   ```bash
   cd backend
   npm run migrate
   npm run import-pyqs
   ```
   *(Both commands are idempotent and safe to re-run without duplicating records.)*

---

## 2. Running Locally on Mac

### Development Mode (Two Terminals)
- **Terminal 1 (Backend API on port 4000):**
  ```bash
  cd backend
  npm run dev
  ```
- **Terminal 2 (Frontend Vite dev server on port 5173):**
  ```bash
  cd frontend
  npm run dev
  ```
Open `http://localhost:5173` in your browser.

### Production Single-Server Mode
Build the frontend once (`cd frontend && npm run build`) and run only `cd backend && npm start` — Express automatically serves the built `frontend/dist` bundle alongside `/api/*` on `http://localhost:4000`.

---

## 3. Authentication Setup (First-Time Login)

- On your very first visit to `http://localhost:5173`, the platform checks MongoDB `users` count (`users = 0`) and shows the **First-Time Account Initialization** screen.
- Username defaults to **`Ankit`**, pre-populated with your profile (`Ankit Singh`, `GATE 2027`, `70+ marks`, `IIT Roorkee`).
- Choose your personal password (minimum 6 characters). It is hashed using `bcrypt` (12 salt rounds) and stored in the MongoDB `users` collection.
- All subsequent sessions require signing in via JWT authentication.

---

## 4. Backup & Restore

*(Requires MongoDB Database Tools: `mongodump` / `mongorestore`)*

- **Create a compressed MongoDB backup:**
  ```bash
  ./database/backup.sh
  ```
  Saves a timestamped archive dump to `database/backups/gate_cs_2027_<timestamp>.archive.gz`.
- **Restore from a backup:**
  ```bash
  ./database/restore.sh database/backups/gate_cs_2027_<timestamp>.archive.gz
  ```
