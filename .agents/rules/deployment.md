---
description: Deployment, hosting environment, CI/CD, and infrastructure rules for CivicLens
trigger: glob
globs: "**/.github/**, **/vercel.json, **/render.yaml, **/client/vite.config.js, **/server/src/index.js"
---

# CivicLens Deployment & DevOps Rules

## 1. Hosting Architecture
- **Frontend:** Vercel (`https://civiclens-pcmc.vercel.app`), built via `npm run build` in `client/`.
- **Backend:** Render web service, started via `npm start` in `server/`.
- **Database:** MongoDB Atlas (AWS Mumbai, replica set).
- **AI Acceleration:** Groq Cloud LPU.

## 2. Environment Segregation
- **Absolute Separation:** Never connect local or staging builds to production MongoDB Atlas or production cloud services.
- **Environment Variables:**
  - Frontend: `VITE_API_BASE_URL` (points to Render backend URL in production).
  - Backend: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `GROQ_API_KEY`, `NODE_ENV`.
- **Zero Production Mutations:** Never deploy, trigger builds, or modify production environment variables on Vercel or Render without explicit user approval.

## 3. Continuous Integration (CI)
- **CI Safety:** CI runs must execute non-destructive checks only: linting (`oxlint`), production build verification (`vite build`), and unit tests.
- **Zero Secrets in CI:** CI workflows must not require production database connection strings or paid API keys.
- **Lockfile Enforcement:** Use `npm ci` with existing `package-lock.json` files for reproducible builds.
