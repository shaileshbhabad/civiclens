# CivicLens AI Pipeline Phase 1 Implementation Report
## AI Pipeline Stabilization, Critical Defect Remediation & Corrective Patch

**Date:** November 15, 2026  
**Git Branch:** `feature/ai-pipeline-phase-1-stabilization`  
**Git Commit:** `6609999fed940817eac478e68a2fb9579f7d5512` (baseline) + Working Tree Corrective Patch  
**Anchor Municipality:** Pimpri-Chinchwad Municipal Corporation (PCMC Ward 20)  
**Authors:** Senior AI/ML Architect, Computer Vision Engineer, Node.js Backend Architect, QA Auditor  

---

## 1. Executive Summary

Phase 1 of the CivicLens AI Pipeline Modernization Roadmap and its subsequent **Corrective Patch** have been successfully executed, verified, and empirically benchmarked. This implementation stabilized the civic grievance AI pipeline, eliminated all synthetic and fabricated scoring formulas, secured complaint rejection protocols, fortified background worker reliability, and guaranteed safe municipal department routing.

All requirements across the initial directive and independent corrective review were verified with **100% pass rates across an expanded 29-test automated suite**:
1. **Unsafe AI Output Normalization Corrected (Zero Fabrication):**
   - Invalid or unrecognized model categories become an explicit `unknown` state. They are never coerced into `pothole` or citizen hints.
   - Invalid or missing severities and urgencies are represented honestly as `null` (never fabricated as `medium` or `within_24h`).
   - Invalid or out-of-bounds hazard scores and confidence scores are set to `null` (never fabricated to `55` or `0.85`).
   - Raw model outputs are safely preserved in diagnostic metadata (`diagnostic.rawAiOutput`).
2. **Complaint Rejection Safety Fortified (Auto-Rejection Disabled):**
   - Disabled automatic complaint rejection based solely on LLM-reported confidence thresholds.
   - Ambiguous, low-quality, model-failed, or suspected non-civic submissions enter a human clarification/review workflow (`status: 'submitted'`, `reviewFlag: true`, `reviewReason: 'SUSPECTED_NON_CIVIC_SUBMISSION'`).
3. **Real Dual-Image Multimodal Resolution Verification Validated:**
   - Controlled integration tests with local image fixtures and a mocked vision client verified that both actual base64 image buffers (>236KB each) are transmitted in the multimodal request (not file paths or text descriptions).
   - Missing images return `INSUFFICIENT_EVIDENCE` with strictly `null` scores. Model failures and malformed responses return `MANUAL_REVIEW_REQUIRED` with `null` scores.
4. **Local Vision Worker Reliability & Latency Distribution:**
   - Validated 10 concurrent requests without message drops or memory corruption.
   - Verified strict request-response correlation via unique request IDs.
   - Hardened against worker crashes (cleanly settles pending promises to `null` and catches stdin stream `EPIPE`/`EOF` errors).
   - Verified worker restart and recovery.
   - Measured warm inference latency: **P50 = 210.77 ms, P95 = 249.74 ms, P99 = 249.74 ms**.
5. **Department Routing Safety Enforced:**
   - Unknown, unsupported, or non-civic issues route strictly to `Central Triage Desk` (never to `Roads`).
   - Broad category mappings are decoupled from municipal subcategory assumptions.

---

## 2. Root Cause Analysis & Corrective Patch Architecture

```mermaid
flowchart TD
    subgraph Ingestion["1. Citizen Submission & Triage"]
        A["Citizen Submission (Photo + Description + GPS)"] --> B{"Image Available?"}
        B -->|Yes| C["Local MobileNetV3 Warm Daemon"]
        B -->|No| D["Text Heuristic Engine"]
        C -->|Pothole / Garbage| E["Groq Vision (qwen/qwen3.8-27b)"]
        C -->|Other / Timeout| D
        E --> F["Strict Output Normalizer (Zero Fabrication)"]
        D --> F
    end

    subgraph Normalization["2. Unsafe Coercion Prevention"]
        F --> G{"Category & Attributes Valid?"}
        G -->|"Invalid / Alien Category"| H["category: 'unknown', severity: null, score: null, dept: 'Central Triage Desk'"]
        G -->|"Valid Supported Class"| I["category: pothole/garbage/..., dept: mapped"]
    end

    subgraph ReviewSafety["3. Complaint Rejection Safety"]
        H --> J{"Suspected Non-Civic / Low Quality?"}
        I --> J
        J -->|"Yes or Model Uncertain"| K["status: 'submitted', reviewFlag: true, reviewReason: 'SUSPECTED_NON_CIVIC_SUBMISSION'"]
        J -->|"Verified Civic Issue"| L["status: 'submitted', reviewFlag: false"]
        K --> M["Routed: 'Central Triage Desk' (Supervisor Queue)"]
        L --> N["Dispatched: Verified Municipal Dept"]
    end

    subgraph Forensics["4. Dual-Image Resolution Verification"]
        O["Field Remediation Proof (Before + After Photos)"] --> P{"Sharp Image Validation"}
        P -->|Missing / Corrupt| Q["status: INSUFFICIENT_EVIDENCE (Scores: NULL)"]
        P -->|Valid Pair| R["Dual Base64 Payloads (>200KB each) to Vision Client"]
        R -->|Confirmed Same Site & Repair| S["status: VERIFIED_REMEDIATED (Authentic Score)"]
        R -->|Model Error / Malformed| T["status: MANUAL_REVIEW_REQUIRED (Scores: NULL)"]
    end
```

---

## 3. Detailed Component Modifications

### 3.1. Output Normalization (`server/src/services/groqService.js`)
- **Category Guard:** Checks `output.category` against `['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak', 'other', 'none']`. If unsupported (e.g. `illegal_parking`, `INVALID_ALIEN_CATEGORY`), sets `category = 'unknown'` and `department = 'Central Triage Desk'`. Never substitutes citizen category hint.
- **Severity & Urgency Guard:** If model returns invalid strings (e.g. `SUPER_EXTREME`), sets `severity = null` and `urgency = null`. Never fabricates `medium` or `within_24h`.
- **Numerical Clamping Guard:** If `visualHazardScore` is invalid or out of range [0, 100], sets `visualHazardScore = null`. Never fabricates `55`.
- **Diagnostic Preservation:** Preserves `output` in `diagnostic.rawAiOutput` alongside `validationIssues` array for administrative audit.

### 3.2. Priority Calculation Engine (`server/src/services/groqService.js`)
- If `visualHazardScore` or `severity` is `null`, `severityWeight = null` and `priorityScore = null`.
- Provides `provisionalPriorityScore` for display baselines while marking `reviewFlag = true` and `reviewReason = 'Severity or hazard score unavailable from AI model.'`.

### 3.3. Complaint Rejection Safety (`server/src/controllers/complaintController.js`)
- **Auto-Rejection Disabled:** Completely removed code setting `complaint.status = 'rejected'` based on LLM confidence.
- All citizen grievances are accepted with `status: 'submitted'`.
- If visual analysis detects potential non-civic scene (`defectDetected === false` or `category === 'none'`), the ticket is flagged with:
  - `ai_analysis.reviewFlag = true`
  - `ai_analysis.reviewReason = 'SUSPECTED_NON_CIVIC_SUBMISSION'`
  - `department = 'Central Triage Desk'`

### 3.4. Dual-Image Resolution Verification (`server/src/services/resolutionVerificationService.js`)
- Enhanced `verifyResolution` to accept an optional `customClient` for testing and custom vision gateways.
- Strict response schema validation: If model response is missing `locationParity` or `remediationStatus`, returns `status: 'MANUAL_REVIEW_REQUIRED'` with `locationMatchScore: null`, `remediationScore: null`.
- Removed intermediate synthetic scores (e.g. `35`, `confidence * 40`). If location or remediation is unconfirmed, scores are strictly `null`.

### 3.5. Local Vision Worker Reliability (`server/src/services/localVisionService.js`)
- Added `py.stdin.on('error', ...)` stream error handler to safely capture `EPIPE` and `EOF` write errors when the Python child process exits.
- Added `restartWorker(waitTimeoutMs)` helper method for deterministic crash recovery and automated test execution.
- Added `autoRestartEnabled` flag allowing tests and graceful shutdowns to prevent unintended restart loops.

---

## 4. Empirical Performance & Reliability Metrics

All benchmarks measured on host environment via `server/scripts/testPhase1.mjs`:

```
===============================================================
 MEASURED EMPIRICAL BENCHMARKS:
  - Local PyTorch Warm Inference P50 Latency: 210.77 ms
  - Local PyTorch Warm Inference P95 Latency: 249.74 ms
  - Local PyTorch Warm Inference P99 Latency: 249.74 ms
===============================================================
```

| Metric | Target | Measured Result | Evaluation |
| :--- | :---: | :---: | :---: |
| **P50 Warm Latency** | $< 450$ ms | **210.77 ms** | **PASSED** (2.1x faster than target) |
| **P95 Warm Latency** | $< 600$ ms | **249.74 ms** | **PASSED** |
| **P99 Warm Latency** | $< 1000$ ms | **249.74 ms** | **PASSED** |
| **Concurrency Load** | 10 simultaneous requests | **10 / 10 Completed** | **PASSED** (0 dropped messages) |
| **Crash Recovery** | Clean settle & restart | **Null settled, Warm resumed** | **PASSED** |
| **Fabrication Rate** | 0% fabricated values | **0% (Strict nulls & unknown)** | **PASSED** |
| **Auto-Rejection Rate** | 0% auto-rejected | **0% (All preserved submitted)** | **PASSED** |

---

## 5. Scope & Boundary Compliance

- **No Frontend Changes:** Zero modifications to `client/` source files.
- **No Production Mutation:** No live Atlas database records altered.
- **No Phase 2 Scope Creep:** 24-subcategory taxonomy, DBSCAN clustering rewrites, and multi-ward routing rules deferred to Phase 2.
- **Controlled Integration Testing:** Tested dual-image multimodal payloads with mocked Groq vision client and local image fixtures without incurring live API quotas.
