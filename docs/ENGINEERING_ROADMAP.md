# CivicLens Master Engineering Roadmap (Phases 0 — 5)

This document establishes the authoritative, phased engineering roadmap for optimizing CivicLens without breaking existing functionality, API contracts, institutional themes, or bilingual support.

---

## Roadmap Overview

```mermaid
flowchart LR
    P0["Phase 0:\nEngineering Foundation"] --> P1["Phase 1:\nCritical Security & Auth"]
    P1 --> P2["Phase 2:\nDatabase & Performance"]
    P2 --> P3["Phase 3:\nAI Pipeline & ONNX"]
    P3 --> P4["Phase 4:\nFrontend & Mobile UX"]
    P4 --> P5["Phase 5:\nQuality & Release"]
```

---

## Phase 0 — Engineering Foundation (Current Phase)
*Focus: AI-assisted development infrastructure, Git hygiene, technical documentation, CI automation, and baseline auditing.*

| Task ID | Task Description | Priority | Evidence / Metric | Affected Files | Dependencies | Risk | Complexity | Validation Method | Approval Required? |
|---|---|---|---|---|---|---|---|---|---|
| **P0-1** | Antigravity AI Directive Manual & Workspace Rules | High | Need structured agent boundaries | `AGENTS.md`, `.agents/rules/*.md` | None | None | Low | File existence & YAML frontmatter verification | No |
| **P0-2** | Reusable Engineering Skills & Specialist Agents | High | Complex multi-tier workflows | `.agents/skills/*`, `.agents/agents/*` | P0-1 | None | Low | Antigravity discovery verification | No |
| **P0-3** | Technical Documentation Suite | High | Knowledge gaps in actual implementation | `docs/*.md` | Source code audit | None | Medium | Document cross-check against code | No |
| **P0-4** | Non-Destructive GitHub CI Pipeline | High | Lack of automated PR validation | `.github/workflows/civiclens-ci.yml` | None | Low | Low | GitHub Action lint & build run | Yes (PR merge) |

---

## Phase 1 — Critical Security & Access Control
*Focus: Protecting administrative boundaries, eliminating hardcoded passwords, restricting payload sizes, and applying rate limits.*

| Task ID | Task Description | Priority | Evidence / Metric | Affected Files | Dependencies | Risk | Complexity | Validation Method | Approval Required? |
|---|---|---|---|---|---|---|---|---|---|
| **P1-1** | Server-Side JWT Verification Middleware | **Critical** | Zero auth middleware on Express mutation routes; public access to authority CRUD | `server/src/middleware/auth.js`, `server/src/routes/authRoutes.js`, `server/src/routes/complaintRoutes.js`, `server/src/routes/incidentRoutes.js` | None | Low | Low | Unauthenticated requests return 401; valid token returns 200 | Yes |
| **P1-2** | Admin Credential Environment Isolation | **Critical** | Admin password `'171264'` hardcoded in plaintext in `adminService.js` | `server/src/services/adminService.js`, `server/.env.example` | None | Low | Low | Server boots and authenticates admin via `process.env.ADMIN_DEFAULT_PASSWORD` | Yes |
| **P1-3** | Global Request Body Scoping & DoS Protection | High | `express.json({ limit: '35mb' })` with no rate limiter | `server/src/index.js` | None | Low | Low | Large payloads rejected with 413; rapid requests throttled with 429 | Yes |
| **P1-4** | Strict CORS Whitelist Configuration | Medium | `cors({ origin: '*', credentials: true })` | `server/src/index.js` | None | Low | Low | Disallowed origins receive CORS block; allowed hosts succeed | Yes |
| **P1-5** | ReDoS Regex Sanitization in Search | Medium | Unescaped search queries passed to `$regex` | `server/src/controllers/complaintController.js` | None | Low | Low | Special characters (`.*+?`) do not cause catastrophic backtracking | No |

---

## Phase 2 — Database & Backend Performance
*Focus: Eliminating the 80-second sequential query bottleneck, enforcing projections, and optimizing geospatial index queries.*

| Task ID | Task Description | Priority | Evidence / Metric | Affected Files | Dependencies | Risk | Complexity | Validation Method | Approval Required? |
|---|---|---|---|---|---|---|---|---|---|
| **P2-1** | Atomic Aggregations for Dashboard Statistics | **High** | 21 sequential round trips taking ~80s on cache miss; 14 queries in 7-day loop | `server/src/controllers/dashboardController.js` | None | Low | Medium | Execution latency measured under 300 ms; exact match of returned counts | Yes |
| **P2-2** | Mandatory Projections for List Queries | High | Unprojected `Complaint.find()` transferring megabytes of Base64 strings | `server/src/controllers/complaintController.js`, `server/src/services/hotspotService.js` | None | Low | Low | Response payload size drops by 90%+; memory usage verified | No |
| **P2-3** | Native Geospatial Proximity Queries | Medium | In-memory Haversine loop over `limit(100)` complaints | `server/src/controllers/complaintController.js` (`checkDuplicateComplaints`) | None | Low | Low | Spatial duplicates return accurately using MongoDB `$near` / `$geoWithin` | No |
| **P2-4** | Bounded LRU Cache & Targeted Invalidation | Medium | Unbounded `Map` in `cache.js`; `invalidateAll()` wiping entire cache | `server/src/config/cache.js`, `server/src/routes/complaintRoutes.js` | None | Low | Low | Cache invalidates only modified entity prefixes (`dashboard:`, `incidents:`) | No |
| **P2-5** | Schema Index Deduplication | Low | Redundant single-field indexes covered by compound index prefixes | `server/src/models/Complaint.js`, `server/src/models/Incident.js` | None | Low | Low | Verify `.explain("executionStats")` on queries before removing redundant indexes | Yes |

---

## Phase 3 — AI & Vision Inference Acceleration
*Focus: Reducing local model inference latency from 37.7 seconds to <30 ms, eliminating process kills, and enhancing resolution verification.*

| Task ID | Task Description | Priority | Evidence / Metric | Affected Files | Dependencies | Risk | Complexity | Validation Method | Approval Required? |
|---|---|---|---|---|---|---|---|---|---|
| **P3-1** | Local Model ONNX Runtime Migration | **High** | Spawning Python child process takes 37.7s, exceeding 10s timeout | `server/scripts/predictImage.py`, `server/src/services/localVisionService.js` | Model weights | Low | Medium | Inference benchmark completes in <30 ms with identical classification outputs | Yes |
| **P3-2** | Multimodal Computer-Vision Resolution Verification | Medium | String-hash simulation used instead of true image comparison | `server/src/services/resolutionVerificationService.js` | None | Low | Medium | Before/after photo pairs verified by `qwen/qwen3.8-27b` multimodal model | Yes |
| **P3-3** | AI Triage Fallback Telemetry | Low | Need tracking of when Groq API falls back to heuristic engine | `server/src/services/groqService.js` | None | None | Low | Metrics log whether inference was cloud Groq, local ONNX, or heuristic | No |

---

## Phase 4 — Frontend & Mobile Optimization
*Focus: Breaking the 1.32 MB monolithic bundle, improving mobile rendering, and reducing redundant polling traffic.*

| Task ID | Task Description | Priority | Evidence / Metric | Affected Files | Dependencies | Risk | Complexity | Validation Method | Approval Required? |
|---|---|---|---|---|---|---|---|---|---|
| **P4-1** | Route-Based Code Splitting (`React.lazy`) | **High** | Monolithic 1,323 kB bundle; reporting form loads Recharts & Admin suites | `client/src/App.jsx`, `client/vite.config.js` | None | Low | Low | Citizen entry bundle drops below 250 kB; Vite warning eliminated | Yes |
| **P4-2** | Adaptive Polling in Complaint Tracking | Medium | Rigid 2.5s polling interval bypassing browser cache | `client/src/pages/citizen/TrackComplaint.jsx` | None | Low | Low | Background tab polling pauses; network requests drop by 75% | No |
| **P4-3** | Mobile Canvas Heap & Blob Streaming | Medium | Low-memory Android tabs crashing on heavy Base64 canvas conversions | `client/src/pages/citizen/ComplaintForm.jsx` | None | Low | Low | Peak V8 memory usage during photo capture drops by >60% | No |
| **P4-4** | Leaflet Canvas Marker Rendering | Low | SVG DOM re-renders causing frame drops with dense markers | `client/src/components/IncidentHeatmap.jsx` | None | Low | Low | 60 FPS panning and zooming on mobile with 100+ incidents | No |

---

## Phase 5 — Quality, Reliability & Release Validation
*Focus: Full regression verification, non-destructive smoke testing, and production deployment sign-off.*

| Task ID | Task Description | Priority | Evidence / Metric | Affected Files | Dependencies | Risk | Complexity | Validation Method | Approval Required? |
|---|---|---|---|---|---|---|---|---|---|
| **P5-1** | End-to-End Non-Destructive Smoke Test Suite | High | Need confidence before production release | `server/src/scripts/testEndpoints.js` | Phases 1–4 | Low | Medium | All 8 regression test suites execute and report 100% pass | Yes |
| **P5-2** | Production Deployment Validation | High | Pre-release sanity check | Vercel & Render configs | P5-1 | Medium | Low | Staging environment verified before promoting to production | Yes |
| **P5-3** | Performance Benchmark Verification | Medium | Validate targets against measured baselines | Documentation reports | Phases 1–4 | None | Low | Benchmark comparisons documented with empirical proof | No |
