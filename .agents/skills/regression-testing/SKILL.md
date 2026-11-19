---
name: regression-testing
description: Non-destructive regression testing and verification runbook for CivicLens citizen reporting, bilingual UX, AI triage, maps, and admin workflows.
---

# CivicLens Regression Testing Runbook

Use this skill to execute comprehensive, non-destructive regression verification across CivicLens after code or architectural adjustments.

## Core Principles
- Use synthetic test data only. Never mutate real citizen complaints or production records.
- Never claim a test passed unless the command, script, or check was executed and confirmed.
- Report all failures honestly with full error messages.

---

## Regression Verification Checklist

### 1. Build & Static Analysis Integrity
1. **Frontend Production Build:**
   ```bash
   cd client && npm run build
   ```
   - Must complete with exit code 0.
   - Output files must be properly generated in `dist/`.
2. **Lint & React Compiler Rules:**
   ```bash
   cd client && npx oxlint
   ```
   - Must not contain syntax errors or fatal lint blocks.
3. **Backend Syntax & Dependency Validation:**
   ```bash
   node --check server/src/index.js
   ```

### 2. Citizen Reporting & Zero-Login Workflow
1. **Complaint Submission API:**
   Test submitting a synthetic complaint to local or staging API:
   - Request: `POST /api/complaints` with description, category, and coordinates `[73.8159, 18.6231]`.
   - Verify tracking ID is returned matching format: `CL-YYYYMMDD-XXXX`.
   - Verify status is initialized to `submitted` or `rejected` based on AI defect validation.
2. **Pre-Submission Duplicate Detection:**
   - Request: `GET /api/complaints/nearby-duplicates?lat=18.6231&lng=73.8159&category=pothole`.
   - Verify array of nearby active issues within 220m is returned.
3. **Bilingual Localization:**
   - Verify UI switches cleanly between English and Marathi (`mr`) without missing translation keys.

### 3. Grievance Lifecycle & Tracking
1. **Tracking Endpoint:**
   - Request: `GET /api/complaints/:trackingId`.
   - Verify complaint record with populated incident details is returned.
2. **48-Hour Dispute Window:**
   - Test `POST /api/complaints/:id/reopen` with dispute reason.
   - Verify status transitions back to `in_progress` and priority score receives +15 boost.
3. **Citizen Satisfaction Rating:**
   - Test `POST /api/complaints/:id/verify-resolution` with rating (1–5) and feedback.

### 4. Administrative Redressal Workflows
1. **Incident Clustering & Upvoting:**
   - Test `POST /api/incidents/:id/upvote`.
   - Verify report count increments and priority score dynamically recalculates.
2. **Resolution & Cascading Closure:**
   - Verify resolving a parent incident cascades `status: 'resolved'` to all merged citizen complaint tickets.
3. **Dashboard Metrics & Hotspots:**
   - Verify `GET /api/dashboard/stats` returns category breakdown, 7-day trend, and department performance.
   - Verify `GET /api/dashboard/hotspots` returns scored locality clusters.
