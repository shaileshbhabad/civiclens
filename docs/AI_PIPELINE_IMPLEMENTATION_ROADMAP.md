# CivicLens AI Pipeline: Phased Implementation Roadmap

**Document ID:** `DOCS-AI-ROADMAP-005`  
**Execution Horizon:** 6 Phased Sprints  
**Target Architecture:** Fully Autonomous, Evidence-Driven Civic Intelligence Engine

---

## Roadmap Overview

```mermaid
gantt
    title CivicLens AI Pipeline Transformation Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Stability
    Eliminate Fake Forensics & Timeout Fixes   :p1, 2026-11-16, 5d
    section Phase 2: Understanding
    ONNX Local Runtime & Zero-Bias Multimodal  :p2, after p1, 7d
    section Phase 3: Routing
    Jurisdiction & Subcategory Routing Engine  :p3, after p2, 6d
    section Phase 4: Incident Risk
    Safe Duplicate Clustering & Calibrated Priority :p4, after p3, 6d
    section Phase 5: Forensics
    Authentic Dual-Image Resolution Forensics :p5, after p4, 7d
    section Phase 6: Benchmark
    CL-BENCH-1000 Automation & Performance Tuning :p6, after p5, 5d
```

---

## Phase-by-Phase Engineering Work Breakdown

### Phase 1: Stabilize Existing AI & Eliminate Synthetic Scoring
*Primary Goal: Remove artificial string-hash scoring, correct model input handling, and eliminate the 37-second process freeze.*

| Attribute | Specification |
|---|---|
| **Files to Modify** | `server/src/services/resolutionVerificationService.js`, `server/src/services/localVisionService.js`, `server/src/services/groqService.js`, `server/src/controllers/complaintController.js` |
| **Dependencies** | None |
| **Technical Risks** | Low. Existing endpoints continue to return expected JSON envelopes. |
| **Implementation Tasks** | 1. Remove ASCII character-code string hashing (lines 53–55 in `resolutionVerificationService.js`).<br>2. Temporarily guard `localVisionService.predict()` to bypass the 37s cold spawn when unprimed, falling back cleanly to Groq Vision without waiting 10s.<br>3. Validate that `groqService.analyzeReport` enforces strict schema parsing and graceful fallback when Groq API keys are absent. |
| **Acceptance Criteria** | 1. Zero random or string-hash calculations in server responses.<br>2. Cold complaint submission latency drops below 2.0 seconds.<br>3. Zero child-process kill warnings in server logs. |
| **Tests Required** | Submit sample complaint with no `GROQ_API_KEY`; verify clean fallback to rule engine without hanging. |
| **Rollback Plan** | Git revert to `main` commit `6609999`. |

---

### Phase 2: Intelligent Issue Understanding & Local ONNX Runtime
*Primary Goal: Transition local MobileNetV3 to in-process ONNX runtime (<25ms) and remove citizen category prior bias.*

| Attribute | Specification |
|---|---|
| **Files to Modify** | `server/scripts/exportOnnx.py` (New), `server/models/civiclens_model.onnx` (New), `server/src/services/localVisionService.js`, `server/src/services/groqService.js` |
| **Dependencies** | Phase 1 complete. `onnxruntime-node` package in `server`. |
| **Technical Risks** | Low. PyTorch weights are already trained and validated at 91.66% accuracy. |
| **Implementation Tasks** | 1. Export `civiclens_model.pt` to ONNX format with fixed input tensor shape `[1, 3, 224, 224]`.<br>2. Rewrite `localVisionService.js` to execute via `onnxruntime-node` in-process.<br>3. Refactor multimodal prompt in `groqService.js` to remove `Category: "${category}"`, forcing the vision model to inspect pixels objectively. |
| **Acceptance Criteria** | 1. Local vision model inference executes in **$< 30\text{ ms}$**.<br>2. Memory usage during local inference is $< 50\text{ MB}$ without spawning Python. |
| **Tests Required** | Run 100 consecutive local inference calls; verify zero child process spawns and P95 latency $< 30\text{ ms}$. |
| **Rollback Plan** | Switch `localVisionService.js` back to file-based prediction script. |

---

### Phase 3: Autonomous Municipal Routing & Subcategory Taxonomy
*Primary Goal: Implement the 24-subcategory taxonomy and deterministic department routing matrix.*

| Attribute | Specification |
|---|---|
| **Files to Modify** | `server/src/config/municipalTaxonomy.js` (New), `server/src/services/routingService.js` (New), `server/src/controllers/complaintController.js`, `server/src/models/Complaint.js` |
| **Dependencies** | Phase 2 complete. |
| **Technical Risks** | Backward compatibility: existing database records have 6 top-level categories. Subcategories must be optional or default to general. |
| **Implementation Tasks** | 1. Create `municipalTaxonomy.js` containing the 24-subcategory mapping, target SLAs, and safety levels.<br>2. Implement `routingService.js` to resolve primary department, secondary support agency, and review flags.<br>3. Implement PCMC geographic bounding check ($18.55^\circ \le \text{lat} \le 18.75^\circ$, $73.70^\circ \le \text{lng} \le 73.95^\circ$). |
| **Acceptance Criteria** | 1. 100% of recognized subcategories map to verified PCMC departments.<br>2. Out-of-bounds complaints are flagged with `JURISDICTION_REVIEW` instead of defaulting to DY Patil Campus. |
| **Tests Required** | Test synthetic complaints across all 24 subcategories; verify correct department assignment. |
| **Rollback Plan** | Disable subcategory router; fall back to top-level category string mapping. |

---

### Phase 4: Safe Duplicate Clustering & Dynamic Priority Synthesis
*Primary Goal: Replace unindexed in-memory Haversine loops with native MongoDB 2dsphere queries and multi-factor matching.*

| Attribute | Specification |
|---|---|
| **Files to Modify** | `server/src/services/hotspotService.js`, `server/src/controllers/complaintController.js`, `server/src/models/Incident.js` |
| **Dependencies** | Phase 3 complete. |
| **Technical Risks** | Medium. Modifying clustering logic impacts incident report counts and dashboard aggregates. |
| **Implementation Tasks** | 1. Refactor `findDuplicateIncident` to use MongoDB `$geoNear` / `$near` with `$maxDistance: 80` meters.<br>2. Add subcategory equivalence check before merging.<br>3. Ensure child complaints retain independent status tracking so resolving one does not falsely mark unrepaired duplicates as resolved.<br>4. Implement empirical historical recurrence query for priority Factor 5. |
| **Acceptance Criteria** | 1. Zero cross-street false merges (defects $> 80\text{m}$ or different subcategories never merge).<br>2. Duplicate scan query execution time drops from 400ms to $< 15\text{ ms}$. |
| **Tests Required** | Create two separate pothole complaints 100m apart; verify they generate two distinct incidents. |
| **Rollback Plan** | Revert `findDuplicateIncident` to 150m category filter. |

---

### Phase 5: Authentic Dual-Image Resolution Forensics
*Primary Goal: Implement true computer vision comparison between Before and After photographs.*

| Attribute | Specification |
|---|---|
| **Files to Modify** | `server/src/services/resolutionVerificationService.js`, `server/src/controllers/complaintController.js` |
| **Dependencies** | Phase 1 & 2 complete. Groq Multimodal Vision API. |
| **Technical Risks** | Low. Triggered only when complaints are marked resolved. |
| **Implementation Tasks** | 1. Rebuild `resolutionVerificationService.verifyResolution` to pass both `beforeImage` and `afterImage` to `qwen/qwen3.8-27b`.<br>2. Calculate structural landmark alignment and surface repair completion scores.<br>3. Block automatic resolution if similarity score $< 50\%$, escalating to human supervisor. |
| **Acceptance Criteria** | 1. False Accept Rate (FAR) on fraudulent/reused after photos drops below $3.0\%$.<br>2. Supervisors receive structured forensic reports citing specific visual evidence. |
| **Tests Required** | Test resolution verification with: a) Identical pothole repaired; b) Unrelated selfie; c) Photo of a clean living room. Verify only (a) is approved. |
| **Rollback Plan** | Keep contractor resolution in pending state awaiting manual supervisor click. |

---

### Phase 6: Automated Evaluation & Performance Tuning
*Primary Goal: Integrate `CL-BENCH-1000` automated evaluation suite and continuous telemetry.*

| Attribute | Specification |
|---|---|
| **Files to Modify** | `server/scripts/evaluatePipeline.mjs` (New), `server/package.json` |
| **Dependencies** | Phases 1–5 complete. |
| **Technical Risks** | None (offline benchmarking). |
| **Implementation Tasks** | 1. Create automated test runner executing all 1,000 benchmark cases.<br>2. Output confusion matrices and latency percentiles to `dataset/evaluation_report.json`. |
| **Acceptance Criteria** | Pipeline achieves Macro-F1 $\ge 0.88$, Duplicate Precision $\ge 95\%$, and Resolution FAR $\le 3\%$. |
| **Tests Required** | `npm run test:ai-bench`. |
