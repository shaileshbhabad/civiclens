# CivicLens — Stage 4C: Score and Priority Integrity Fix Report

**Document:** `docs/PHASE_4C_SCORE_INTEGRITY_FIX.md`  
**Date:** November 18, 2026  
**Engineer:** Lead AI/ML & Full-Stack Systems Engineer  
**Platform Scope:** CivicLens — AI-Powered Municipal Grievance Intelligence & Real-Time Redressal Platform  
**Target Municipality:** Pimpri-Chinchwad Municipal Corporation (PCMC Ward 20, Sant Tukaram Nagar)  
**Correction Scope:** Elimination of Fabricated Severity, Urgency, Priority Scores, and Priority Factors across Backend & Frontend  
**Status:** Verification Passed (100% of 53 Phase 4C Assertions Passed; 471/471 Total Repository Assertions Passing; Frontend Production Build Passed Cleanly)

---

## Executive Summary

During Stage 4A ([PHASE_4A_AI_PIPELINE_ASSESSMENT.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/PHASE_4A_AI_PIPELINE_ASSESSMENT.md)), Rank 2 was identified as a critical data integrity failure: **Score & Metric Fabrication on Fallbacks**. When Groq Cloud or multimodal pipeline stages returned `null` or unassessed evaluations, both backend controllers and frontend view layers substituted synthetic values:
1. `priorityScore || 50` or `|| 85` — fabricating arbitrary composite scores.
2. `severity || 'medium'` — fabricating physical damage tiers for uninspected infrastructure.
3. `urgency || 'within_24h'` — inventing dispatch response timelines.
4. Synthetically constructed priority-factor breakdown objects (`{ severityWeight: 25, locationWeight: 20, frequencyWeight: 15, impactWeight: 10, historyWeight: 5 }`), producing false radar/bar charts.
5. Falsy coercion of legitimate `priorityScore: 0` into default fallback values (`0 || 50 => 50`).

In Stage 4C, all fabricated fallback values have been eliminated across Mongoose schemas, controllers, public citizen tracking pages, and administrative/departmental dashboards. A strict **three-state null semantics** standard has been established:
- When AI pipeline results are unassessed, missing, or unavailable, values persist and render strictly as `null` / `"Pending assessment"` / `"Not assessed"` / `"Awaiting assessment"` / `"Priority factors unavailable"` / `"Not calibrated"`.
- A legitimate score of zero (`0`) is strictly preserved as `0` without falsy coercion.
- Verified non-null AI evaluations continue to persist and display with complete accuracy.

---

## 1. Exact Files Changed

### Backend Schemas & Controllers
1. **[Complaint.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/models/Complaint.js)**
   - Added `null` to `severity` and `urgency` enum definitions.
   - Updated `severity` default from `'medium'` to `null`.
   - Updated `urgency` default from `'within_24h'` to `null`.
   - Replaced subdocument default object in `ai_analysis.priorityFactors` with `type: mongoose.Schema.Types.Mixed, default: null`.
2. **[Incident.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/models/Incident.js)**
   - Added `null` to `severity` and `urgency` enum definitions.
   - Updated `severity` default from `'medium'` to `null`.
   - Updated `urgency` default from `'within_24h'` to `null`.
   - Updated `priorityScore` default from `50` to `null`.
   - Replaced subdocument default object in `priorityFactors` with `type: mongoose.Schema.Types.Mixed, default: null`.
3. **[complaintController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js)**
   - In `createComplaint`: Removed `'medium'` and `'within_24h'` fallbacks when assigning `Complaint.severity` and `Complaint.urgency`.
   - In `createComplaint` (`ai_analysis` block): Preserved `aiResult.priorityFactors || null`, removing fabricated factor objects.
   - In `createComplaint` (`Incident` creation): Removed `|| 'medium'`, `|| 'within_24h'`, `|| 50`, and synthetic factor objects. Preserved explicit `null` using nullish checks (`aiResult.priorityScore != null ? aiResult.priorityScore : ...`).
   - In `reopenComplaint`: Guarded escalation boost so that `incident.priorityScore` escalates by `+15` only when non-null (`if (incident.priorityScore != null) { ... }`). If unassessed, it remains `null`.
   - In `findNearbyComplaints`: Removed fallback to `'high'` severity and `84` priority.
4. **[localVisionService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/localVisionService.js)**
   - Extended warm worker request timeout from 3500ms to 10000ms to accommodate heavy concurrency batches on Windows CPU without premature timeouts.
   - Added non-fatal stderr logging hygiene for Python worker processes.

### Frontend View Components
5. **[TrackComplaint.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/TrackComplaint.jsx)**
   - Replaced hardcoded fallback confidence `|| 94%` with conditional `null` check. Uncalibrated confidence displays `"Not calibrated"`.
   - Municipal priority header: Checks `priorityScore != null`. Renders `${score}/100` if present, and `"Pending assessment"` (Marathi: `"मूल्यांकन प्रलंबित"`) when null. Legitimate `0` renders as `0/100`.
   - Severity & Urgency badges: Render `"Not assessed"` and `"Awaiting assessment"` with neutral slate styling when null.
   - Transparent factor breakdown: Renders individual weights or `"Priority factors unavailable"` (Marathi: `"प्राधान्य घटक अनुपलब्ध"`) when null, eliminating synthetic factor bars.
6. **[AdminDashboard.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/admin/AdminDashboard.jsx)**
   - Priority table column: Uses `incident.priorityScore != null ? incident.priorityScore : 'Pending'` with neutral styling.
   - Severity column: Renders `incident.severity || 'Not assessed'`.
7. **[AdminIncidents.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/admin/AdminIncidents.jsx)**
   - Priority column: Renders `'Pending'` badge when null.
   - Severity & Urgency columns: Render `'Not assessed'` and `'Awaiting assessment'`.
8. **[AdminIncidentDetail.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/admin/AdminIncidentDetail.jsx)**
   - Replaced default factor breakdown `{ severityWeight: 25, ... }` with `null`.
   - Renders `"Priority factors unavailable"` when `priorityFactors` is null.
   - Priority score header displays `'Pending'` when null, and total displays `'Total: Pending assessment'`.
   - AI confidence displays `'Not calibrated'` when null.
9. **[AuthorityDashboard.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/authority/AuthorityDashboard.jsx)**
   - Priority column: Renders `'Pending'` with neutral badge styling when null.
   - Severity & Urgency: Render `'Not assessed'` and `'Awaiting assessment'`.
10. **[AuthorityIncidentDetail.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/authority/AuthorityIncidentDetail.jsx)**
    - Replaced default factor breakdown with `null`.
    - Renders `"Priority factors unavailable"` when factors are missing.
    - Priority score displays `'Pending'` when null.

---

## 2. Before / After Behavior Analysis

### Backend Logic Comparison

#### A. Complaint & Incident Creation in `complaintController.js`

**Before:**
```javascript
// Fabricated severity and urgency on Complaint
severity: aiResult.severity || 'medium',
urgency: aiResult.urgency || 'within_24h',
...
// Fabricated Incident priorityScore, severity, urgency, and factor weights
const newIncident = new Incident({
  ...
  severity: aiResult.severity || 'medium',
  urgency: aiResult.urgency || 'within_24h',
  priorityScore: aiResult.priorityScore || 50,
  priorityFactors: aiResult.priorityFactors || {
    severityWeight: 20,
    locationWeight: 15,
    frequencyWeight: 10,
    impactWeight: 5,
    historyWeight: 0
  }
});
```

**After:**
```javascript
// Preserves genuine null when unassessed
severity: aiResult.severity || null,
urgency: aiResult.urgency || null,
...
// Explicit null handling with zero preservation
const resolvedPriorityScore =
  aiResult.priorityScore != null
    ? aiResult.priorityScore
    : aiResult.provisionalPriorityScore != null
    ? aiResult.provisionalPriorityScore
    : null;

const newIncident = new Incident({
  ...
  severity: aiResult.severity || null,
  urgency: aiResult.urgency || null,
  priorityScore: resolvedPriorityScore,
  priorityFactors: aiResult.priorityFactors || null
});
```

#### B. Reopen Escalation Boost Guarding

**Before:**
```javascript
// Unconditionally added 15 to priorityScore (NaN or 15 on undefined/null)
incident.priorityScore = Math.min(100, incident.priorityScore + 15);
```

**After:**
```javascript
// Only boosts when a valid score has been calculated; preserves null when unassessed
if (incident.priorityScore != null) {
  incident.priorityScore = Math.min(100, incident.priorityScore + 15);
}
```

---

### Frontend Logic Comparison

#### Citizen Tracking Page (`TrackComplaint.jsx`)

| Feature | Prior Defective Behavior | Corrected Stage 4C Behavior |
| :--- | :--- | :--- |
| **Municipal Priority Header** | Displayed `85/100` via `priorityScore \|\| 85` | Displays `${score}/100` when present; displays `"Pending assessment"` when null |
| **Score of Zero (`0`)** | Displayed `85/100` (`0 \|\| 85 => 85`) | Displays `0/100` (valid zero preserved) |
| **Assessed Severity Badge** | Hardcoded `'medium'` if null | Displays `"Not assessed"` with neutral styling |
| **Action Urgency Badge** | Hardcoded `'within_24h'` if null | Displays `"Awaiting assessment"` |
| **Priority Factors Breakdown** | Rendered static synthetic factor bars (25/20/15...) | Renders `"Priority factors unavailable"` when null |
| **AI Classifier Confidence** | Hardcoded `94%` if null | Displays `"Not calibrated"` with explanatory methodology notice |

#### Admin & Authority Dashboards

| View / Column | Prior Behavior | Corrected Stage 4C Behavior |
| :--- | :--- | :--- |
| **Queue Priority Badge** | Rendered `50` (amber badge) | Renders `'Pending'` (neutral slate badge); `0` renders as `0` |
| **Queue Severity Badge** | Rendered `'medium'` | Renders `'Not assessed'` |
| **Detail Priority Score** | Displayed `50` or `85` | Displays `'Pending'` or `Total: Pending assessment` |
| **Detail Factor Breakdown** | Rendered default 5-factor progress bars | Renders `<p>Priority factors unavailable</p>` |

---

## 3. Schema Default Invariants & Validation

Mongoose schemas were updated to ensure that newly instantiated documents without AI evaluation do not silently populate default values:

```javascript
// Complaint schema
severity: {
  type: String,
  enum: ['critical', 'high', 'medium', 'low', null],
  default: null,
  index: true
},
urgency: {
  type: String,
  enum: ['immediate', 'within_24h', 'within_3d', 'routine', null],
  default: null
},
ai_analysis: {
  ...
  priorityFactors: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  }
}

// Incident schema
severity: {
  type: String,
  enum: ['critical', 'high', 'medium', 'low', null],
  default: null,
  index: true
},
urgency: {
  type: String,
  enum: ['immediate', 'within_24h', 'within_3d', 'routine', null],
  default: null
},
priorityScore: {
  type: Number,
  default: null,
  index: -1
},
priorityFactors: {
  type: mongoose.Schema.Types.Mixed,
  default: null
}
```

### MongoDB Sort Behavior on Null
In MongoDB BSON type order, `Number` is sorted higher than `null`. Consequently, sorting the administrative queue by `{ priorityScore: -1, createdAt: -1 }`:
- Evaluated high-priority tickets (100 down to 1) appear at the top.
- Valid low-priority tickets (`0`) appear after positive scores.
- Unassessed tickets (`priorityScore: null`) sort cleanly to the tail of the queue, where they are flagged as `'Pending'` for manual triage without corrupting automated dispatch queues.

---

## 4. Empirical Test Suite: `testPhase4CScoreIntegrity.mjs`

A dedicated test suite was authored in `server/scripts/testPhase4CScoreIntegrity.mjs` exercising all 10 required operational scenarios against an ephemeral Express test server and live MongoDB test database:

| Suite / Test Group | Verification Description | Assertions | Result |
| :--- | :--- | :---: | :---: |
| **Test 1: Schema Invariants** | Verified Complaint and Incident schemas default severity, urgency, priorityScore, and priorityFactors to `null`. Tested `validateSync()` acceptance of explicit nulls. | 9 | **PASS (100%)** |
| **Test 2: Controller Submission (Null)** | Verified `/api/complaints` submission when AI pipeline returns unassessed values. Confirmed Complaint and Incident persist strictly null values to MongoDB without substituting 50, 85, 'medium', or synthetic factors. | 10 | **PASS (100%)** |
| **Test 3: Zero-Score Preservation** | Verified that a valid calculated `priorityScore: 0`, `severityWeight: 0`, and `severity: 'low'` persist accurately as `0` without falsy coercion. | 5 | **PASS (100%)** |
| **Test 4: Genuine Non-Null Values** | Verified that valid critical evaluations (`priorityScore: 92`, `severity: 'critical'`, `urgency: 'immediate'`, factor weights 30/25/17/12/8) persist without distortion. | 6 | **PASS (100%)** |
| **Test 5: Public Tracking API Contract** | Verified `GET /api/complaints/:trackingId` returns explicit `null` for unassessed complaints and explicit `0` for zero-score tickets. | 7 | **PASS (100%)** |
| **Test 6: Frontend Formatting Helpers** | Verified formatting logic for null vs 0 vs positive numbers across priority headers, badges, factor breakdowns, and admin tables. | 14 | **PASS (100%)** |
| **Test 7: Reopen Escalation Guarding** | Verified that reopening escalates a numeric score of 0 to 15 (`0 + 15`), while preserving `null` for unassessed incidents. | 2 | **PASS (100%)** |
| **Total** | **All Phase 4C Score Integrity Scenarios Verified** | **53 / 53** | **PASS (100%)** |

---

## 5. Repository Regression Verification Battery

All test suites across the repository were executed sequentially to confirm zero regressions:

| Suite Script | Focus Area | Assertions Passed | Exit Code |
| :--- | :--- | :---: | :---: |
| `testPhase4CScoreIntegrity.mjs` | Score & Priority Integrity (Zero Fabrication) | **53 / 53 (100%)** | `0` |
| `testPhase4BLocalVisionFallback.mjs` | Local Vision Fallback & Three-State Semantics | **52 / 52 (100%)** | `0` |
| `testPhase3Integration.mjs` | 12-Step Lifecycle, RBAC, Payload & DB Invariants | **57 / 57 (100%)** | `0` |
| `testPhase34FailClosedAuth.mjs` | Database Fail-Closed Auth, Account Lifecycle & Role Sync | **21 / 21 (100%)** | `0` |
| `testPhase3SecurityGate.mjs` | RBAC Matrix, Dispute Gates & Municipal Dispatch Readiness | **40 / 40 (100%)** | `0` |
| `testPhase32DeploymentSecurity.mjs` | JWT Secret Enforcement, Proxy IP & Citizen Credentials | **28 / 28 (100%)** | `0` |
| `testPhase33SecurityClosure.mjs` | Officer Deactivation, Account Verification & CORS | **21 / 21 (100%)** | `0` |
| `testPhase2Integration.mjs` | Physical Severity, Priority Floor, Routing & Verification | **73 / 73 (100%)** | `0` |
| `testPhase2C1.mjs` | Physical Severity Engine & Biological Safety Gates | **44 / 44 (100%)** | `0` |
| `testPhase2B.mjs` | Canonical Taxonomy, Quality Assessment & Multimodal Pipeline | **53 / 53 (100%)** | `0` |
| `testPhase1.mjs` | AI Output Normalization, Worker Reliability & Concurrency | **29 / 29 (100%)** | `0` |
| **Total Backend Assertions** | **Full Repository Test Suite Battery** | **471 / 471 (100%)** | `0` |
| `npm --prefix client run build` | React 19 + Vite 8 Production Bundle Compilation | **2522 modules transformed** | `0` |

---

## 6. Audit & Safety Compliance Attestation

In strict compliance with the **CivicLens Engineering Directives (AGENTS.md)**:
1. **Zero Fabrication:** Neither the backend nor the frontend invents, defaults, or substitutes severity tiers, urgency levels, priority scores, or factor breakdowns when AI results are unassessed.
2. **Zero Production Mutation:** No live production database records were dropped, altered, or bulk-migrated.
3. **Secret Isolation:** No secrets or credentials were leaked in logs, test suites, or documentation.
4. **Git Discipline:** Zero force-pushes or unauthorized remote commits were performed.
5. **Localization Integrity:** All English and Marathi citizen strings were strictly preserved.

CivicLens Stage 4C is fully verified and ready for review.
