---
name: civiclens-audit
description: Comprehensive technical audit runbook for CivicLens covering architecture, frontend bundles, backend latency, database queries, AI pipeline, security, and mobile performance.
---

# CivicLens Full-Stack Technical Audit Runbook

Use this skill to conduct a comprehensive, evidence-based technical audit of CivicLens across all tiers.

## Operational Modes
- **Default Mode:** Strictly read-only.
- **Rule:** Do not modify code, dependencies, or database records during audit execution.
- **Measurement Standard:** Never fabricate performance metrics. Establish baselines using real builds, timing commands, and query execution plans.

---

## Step-by-Step Audit Workflow

### 1. Frontend Architecture & Bundle Inspection
1. Navigate to `client/` and run a production build:
   ```bash
   cd client && npm run build
   ```
2. Record output asset sizes from `dist/assets/`:
   - Inspect JavaScript bundle size and gzip size.
   - Check if Vite issues bundle size warnings (>500 kB).
3. Inspect `client/src/App.jsx` for route code splitting:
   - Identify static imports vs `React.lazy` imports.
4. Run static lint analysis:
   ```bash
   cd client && npx oxlint
   ```
   - Note cascading re-render warnings, unused imports, or hook immutability issues.

### 2. Backend & API Latency Profiling
1. Inspect `server/src/index.js` for security headers, payload limits, and middleware chain.
2. Check routes and controllers for:
   - Unauthenticated administrative routes (`/api/auth/authorities`, `/api/incidents/:id/status`).
   - Large unprojected payloads in `getAllComplaints` or `getMyComplaints`.
   - Sequential query loops in `dashboardController.js` (`getDashboardStats`).
3. Benchmark roundtrip latency to MongoDB Atlas using `server/src/testAtlasConnection.js`.

### 3. Database & Geospatial Audit
1. Inspect Mongoose schemas in `server/src/models/`:
   - Identify redundant indexes where a single-field index duplicates a compound index prefix.
   - Verify GeoJSON `[longitude, latitude]` 2dsphere index configuration.
2. Inspect geospatial algorithms:
   - Check if `checkDuplicateComplaints` uses native MongoDB `$near`/`$geoWithin` or manual JavaScript in-memory loops.

### 4. AI & Vision Inference Audit
1. Measure cold-start inference timing for local PyTorch model:
   ```powershell
   Measure-Command { python server/scripts/predictImage.py --image server/dataset/pothole/pothole_sample_1.jpg --model server/models/civiclens_model.pt }
   ```
2. Compare cold start latency against the child process timeout in `server/src/services/localVisionService.js`.
3. Inspect Groq multimodal prompt schema and fallback heuristic engine in `server/src/services/groqService.js`.
4. Audit `server/src/services/resolutionVerificationService.js` to distinguish genuine computer-vision feature analysis from heuristic string-hash simulations.

### 5. Security & Access Control Review
1. Check for hardcoded credentials in `server/src/services/adminService.js`.
2. Verify if JWT tokens sent in `Authorization: Bearer` headers are validated by Express middleware.
3. Review CORS configuration (`origin: '*'` vs `credentials: true`).
4. Inspect input sanitization for regex queries and text descriptions.

---

## Deliverables & Output Schema

Generate an audit report containing:
1. **Executive Summary:** High-level status and empirical baselines.
2. **Confirmed Findings:** Detailed root causes, affected files, and technical explanations.
3. **Severity Classification:** Critical, High, Medium, Low.
4. **Prioritized Optimization Roadmap:** Concrete steps, implementation complexity, and regression risks.
