---
name: deployment-review
description: Architecture and configuration review runbook for CivicLens production hosting on Vercel, Render, and MongoDB Atlas.
---

# CivicLens Deployment Review Runbook

Use this skill when auditing, configuring, or reviewing deployment environments, build pipelines, and environment variables for CivicLens.

## Core Principles
- Strictly read-only: Never deploy, mutate hosting settings, or alter environment variables on production without explicit written approval.
- Maintain absolute separation between Local, Staging/Preview, and Production environments.
- Never output secret values in inspection logs or reports.

---

## Deployment Review Workflows

### 1. Frontend Hosting (Vercel)
1. **Production URL:** `https://civiclens-pcmc.vercel.app`.
2. **Build Configuration:**
   - Root Directory: `client`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Framework Preset: `Vite`
3. **Environment Variables:**
   - Verify that `VITE_API_BASE_URL` is configured in Vercel to point to the production backend on Render (e.g., `https://civiclens-api.onrender.com`).
   - Confirm that local `.env` files are not uploaded to Vercel.

### 2. Backend Hosting (Render)
1. **Runtime Configuration:**
   - Environment: `Node.js`
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start` (runs `node src/index.js`)
2. **Health Check Endpoint:**
   - Verify `/api/health` returns `200 OK` with database connection status.
3. **Required Environment Variables on Render:**
   - `PORT`: (assigned dynamically by Render, fallback to 5000)
   - `NODE_ENV`: `production`
   - `MONGODB_URI`: Atlas connection string
   - `JWT_SECRET`: High-entropy production signing key
   - `GROQ_API_KEY`: Groq Cloud API key
   - `ADMIN_DEFAULT_PASSWORD`: Production admin seed password

### 3. Database Connectivity (MongoDB Atlas)
1. **Network Access Whitelisting:**
   - Ensure Render outbound IP addresses or `0.0.0.0/0` (with strong user credentials) is allowed in Atlas Network Access.
2. **Connection Pooling & Timeouts:**
   - Verify Mongoose connection configuration in `server/src/config/db.js` uses appropriate `serverSelectionTimeoutMS: 5000`.

### 4. Rollback & Disaster Recovery Procedures
1. **Vercel Rollback:**
   - Previous deployments can be instantly re-promoted via Vercel Dashboard -> Deployments -> Instant Rollback.
2. **Render Rollback:**
   - Roll back to previous successful commit via Render Dashboard -> Deploys.
3. **Database Safeguards:**
   - Ensure point-in-time recovery / daily snapshots are active in MongoDB Atlas.
