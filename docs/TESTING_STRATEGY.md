# CivicLens Comprehensive Testing Strategy

This document establishes the testing hierarchy, test execution commands, regression verification procedures, and continuous integration strategy for CivicLens.

---

## 1. Testing Hierarchy

```mermaid
flowchart TD
    Lint["1. Static Analysis & Linting\n(oxlint - Syntax, React Compiler rules, unused code)"]
    Build["2. Production Build Verification\n(Vite production build, chunk analysis)"]
    Unit["3. Unit & Model Logic Tests\n(Priority scoring formula, distance calculations, regex escaping)"]
    Integration["4. API & Auth Integration Tests\n(Express route responses, JWT verification, error envelopes)"]
    Regression["5. Non-Destructive Regression Verification\n(Citizen zero-login reporting, complaint tracking, bilingual UI)"]

    Lint --> Build --> Unit --> Integration --> Regression
```

---

## 2. Test Execution Commands

### 2.1 Static Analysis & Linting
```bash
# Frontend static linting (oxlint)
cd client && npm run lint

# Backend syntax and ESM module validation
node --check server/src/index.js
```

### 2.2 Production Build Verification
```bash
# Client production compilation
cd client && npm run build
```
- **Success Criteria:** Exit code 0, zero Vite bundle errors, output generated in `dist/`.

### 2.3 Database Connectivity Test
```bash
# Atlas connectivity and roundtrip ping latency
cd server && node -r dotenv/config src/testAtlasConnection.js
```

---

## 3. Non-Destructive Regression Verification Matrix

| Workflow | Verification Method | Target Expected Result |
|---|---|---|
| **Citizen Complaint Submission** | `POST /api/complaints` with synthetic test payload | Status 201, valid tracking ID returned, priority score computed |
| **Duplicate Detection** | `GET /api/complaints/nearby-duplicates?lat=18.6231&lng=73.8159` | Status 200, array of nearby issues within 220m |
| **Tracking Lookup** | `GET /api/complaints/:trackingId` | Status 200, complaint record with populated incident cluster |
| **48-Hour Dispute Re-open** | `POST /api/complaints/:id/reopen` with dispute reason | Status 200, status reverts to `in_progress`, priority boosts +15 |
| **Citizen Satisfaction Rating** | `POST /api/complaints/:id/verify-resolution` | Status 200, star rating recorded, `citizenVerified: true` |
| **Dashboard Metrics** | `GET /api/dashboard/stats` | Status 200, category breakdown, 7-day trend, department stats |
| **Locality Hotspot Radar** | `GET /api/dashboard/hotspots?radius=350` | Status 200, scored spatial cluster array returned |
| **Bilingual Localization** | Switch language toggle in UI | Seamless switch between English and Marathi labels without missing keys |
