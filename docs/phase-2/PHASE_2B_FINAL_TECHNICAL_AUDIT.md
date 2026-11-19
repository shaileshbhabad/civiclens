# CIVICLENS — PHASE 2B FINAL TECHNICAL AUDIT & CORRECTIVE PATCH REPORT

**Document Version:** 1.0.0  
**Audit Date:** November 15, 2026  
**Auditor:** Principal Software Architect, Senior AI/ML Systems Engineer & Database Architect  
**Repository Branch:** `feature/ai-pipeline-phase-1-stabilization`  
**Latest Baseline Commit:** `6609999 feat(ai-model): integrate user-trained MobileNetV3 model weights (91.66% val acc) into dual-engine verification pipeline`  
**Scope:** Phase 2B (Classification & Multimodal Evidence Integration)  

---

## 1. Executive Summary & Audit Objective

This technical audit was conducted prior to authorizing Phase 2C to inspect the source code, deterministic rules, data contracts, and test fixtures implemented in Phase 2B. 

Rather than relying on self-reported metrics, this audit inspected the actual source code in `server/src/`, measured empirical latencies of the local PyTorch worker, evaluated raw confidence values, checked Mongoose schema constraints, and tested all 16 operational scenarios defined in the Phase 2 roadmap.

### Final Technical Audit Verdict:
```
================================================================================
FINAL VERDICT: [A. APPROVED FOR PHASE 2C]
All 6 audit defects identified during source inspection have been resolved via 
surgical corrective patches. 100% test pass rate achieved across 38 Phase 2B 
tests and 29 Phase 1 regression tests. Zero production deployment or production 
database mutation occurred.
================================================================================
```

---

## 2. Technical Findings, Severity & Corrective Actions

### Finding 1: Artificial Confidence Inflation in Late-Fusion Concordance
- **Severity:** `HIGH` (Integrity & Accuracy Violation)
- **Source File & Function:** `server/src/services/evidence/lateFusionEngine.js` -> `LateFusionEngine.fuse()`
- **Evidence:**
  ```javascript
  // Defective code in initial Phase 2B implementation (Line 119):
  rawModelConfidence = Math.min(0.99, Math.round((Math.max(visConf, txtConf) + 0.05) * 100) / 100);
  ```
  The engine artificially added `+0.05` to raw model confidence whenever visual and textual subcategories agreed. This violated the fundamental zero-fabrication directive by manufacturing statistical confidence without empirical calibration.
- **Correction Performed:**
  1. Removed the `+0.05` arithmetic boost. `rawModelConfidence` now strictly preserves the maximum unadjusted raw model confidence score (`Math.round(Math.max(visConf, txtConf) * 100) / 100`).
  2. Preserved the individual unadjusted modal confidences in the output: `visualRawConfidence` and `textualRawConfidence`.
  3. Stored cross-modal alignment in a separate field: `uncalibratedFusionScore = Math.round(((visConf + txtConf) / 2) * 100) / 100`, explicitly documented as an uncalibrated heuristic concordance index, NOT a calibrated probability.
  4. Enforced `calibratedProbability: null`.
  5. Added architectural documentation emphasizing that multimodal concordance is a heuristic indicator of multi-extractor alignment and never mathematical proof of ground truth correctness.
- **Tests Executed:** `testPhase2B.mjs` Suite 2 (Tests 2.1, 2.2, 2.3, 2.4).
- **Actual Results:** PASSED. Raw confidence preserved at 0.92 (never 0.97).

---

### Finding 2: False `CONFIRMED` State for Intra-Macro Subcategory Disagreement
- **Severity:** `HIGH` (Classification Soundness & Auditability)
- **Source File & Function:** `server/src/services/evidence/lateFusionEngine.js` -> `LateFusionEngine.fuse()`
- **Evidence:**
  ```javascript
  // Defective code in initial Phase 2B implementation (Lines 122-130):
  else if (visMacro === txtMacro && visMacro !== 'CAT-UNKN') {
    decisionState = 'CONFIRMED';
    canonicalSubcategory = visSubcat;
    ...
  }
  ```
  When the visual extractor predicted `ROAD-POTH` (pothole) and the text extractor predicted `ROAD-SURF` (damaged road surface), both mapped to macro-category `CAT-ROADS`. The engine assigned `decisionState: 'CONFIRMED'`, falsely asserting that the subcategory was confirmed by multimodal consensus.
- **Correction Performed:**
  1. Introduced explicit decision state: `'MACRO_AGREEMENT_UNRESOLVED'`.
  2. Subcategory predictions differing within the same macro category are now classified as `MACRO_AGREEMENT_UNRESOLVED`, setting `isAmbiguous: true`.
  3. Visual defect provides candidate primary subcategory while textual defect is preserved in `secondarySubcategories`.
  4. Added human-readable audit trail in `contradictionDetails`:
     `"Macro-category agreement on ${visMacro}, but subcategory is unresolved between visual (${visSubcat}) and textual (${txtSubcat}). Requires human supervisor adjudication."`
  5. Updated `Complaint` Mongoose schema enum to include `'MACRO_AGREEMENT_UNRESOLVED'`.
  6. Updated `complaintController.js` to route `MACRO_AGREEMENT_UNRESOLVED` to `Central Triage Desk`.
- **Tests Executed:** `testPhase2B.mjs` Suite 3 (Test 3.2), Suite 9 (Test 9.2).
- **Actual Results:** PASSED. State is `MACRO_AGREEMENT_UNRESOLVED`, flagged for review, routed to Central Triage Desk.

---

### Finding 3: End-to-End Test Inconsistency on Demo Image Fixture vs. Genuine Pothole
- **Severity:** `MEDIUM` (Test Rigor & Transparency)
- **Source File & Function:** `server/scripts/testPhase2B.mjs` -> Test 6.1 (now Suite 8)
- **Evidence:**
  In the initial Phase 2B test run, the full pipeline test reported `decisionState: 'PROVISIONAL'` for an image-plus-Marathi-text input, while the implementation report claimed it verified `CONFIRMED`.
  **Investigation Details:**
  1. **Image Fixture Used:** `/images/resolutions/pothole_before.jpg` (a 1376x768 demo frontend preview image).
  2. **Image Usability:** Sharp evaluated `isUsable: true`, `blurScore: 4135.8`, `brightnessScore: 114`.
  3. **Visual Model Inference:** The test environment had no live Groq API key (`cloudVLM: null`). When the local PyTorch `MobileNetV3` model evaluated this specific demo photo, it classified it as `predictedClass: 'non_pothole'`, `rawLogitScore: 0.8938`, `defectDetected: false`.
  4. **Visual Extractor Output:** Because MobileNetV3 screened it as `non_pothole`, `visualExtractor` mapped `primarySubcategory: 'UNKN-GENR'`.
  5. **Text Extractor Output:** Text `"रस्त्यावर मोठा खड्डा पडला आहे..."` parsed keyword `"खड्डा"` $\to$ `primarySubcategory: 'ROAD-POTH'`.
  6. **Late Fusion Input:** Visual = `UNKN-GENR`, Text = `ROAD-POTH` (Case 3D).
  7. **Late Fusion Result:** `PROVISIONAL` (since only text detected a civic issue).
- **Correction Performed:**
  Separated into two documented empirical tests in Suite 8:
  - **Test 8.1 (Genuine Dataset Pothole):** Uses `server/dataset/pothole/img (1).jpg` from the training distribution. MobileNetV3 warm worker classifies `pothole` (0.9344, `defectDetected: true`), Marathi text parses `ROAD-POTH`, producing exact concordance $\to$ `CONFIRMED` (`ROAD-POTH`, confidence `0.93`, no +0.05 inflation).
  - **Test 8.2 (Demo Resolution Fixture):** Explicitly documents that MobileNetV3 evaluates `/images/resolutions/pothole_before.jpg` as `non_pothole` (0.8938), resulting in negative screening to `UNKN-GENR` and provisional text classification $\to$ `PROVISIONAL`.
- **Tests Executed:** `testPhase2B.mjs` Suite 8 (Tests 8.1 and 8.2).
- **Actual Results:** PASSED. Both fixture behaviors are transparently verified and documented.

---

### Finding 4: Fabricated Visual Hazard Score Default (50/75)
- **Severity:** `HIGH` (Zero-Fabrication Compliance)
- **Source File & Function:** `server/src/services/groqService.js` -> `analyzeReport()`
- **Evidence:**
  ```javascript
  // Defective code in initial Phase 2B implementation (Line 214):
  visualHazardScore: classification.isSafetyHazard ? 90 : (resolvedSeverity === 'high' ? 75 : 50)
  ```
  This converted unobserved visual hazard scores into a fabricated default score of 50 or 75, directly violating the Phase 1 zero-fabrication mandate.
- **Correction Performed:**
  1. `visualHazardScore` is now strictly `null` unless:
     - The subcategory is an authoritative safety-critical class in canonical taxonomy $\to$ `90`.
     - The visual model explicitly observed an immediate visual hazard (`visualHazardIdentified === true`) $\to$ `75`.
     - Otherwise $\to$ `null`.
  2. `severity` and `urgency` in `ai_analysis` are now strictly `null` when not observed by AI models.
  3. `priorityScore` is strictly `null` across all Phase 2B responses (calculation deferred to Phase 2C).
- **Tests Executed:** `testPhase2B.mjs` Suite 7 (Tests 7.1, 7.2, 7.3).
- **Actual Results:** PASSED. Non-hazard complaints report `visualHazardScore: null`, while safety-critical reports report `90`.

---

### Finding 5: Incomplete Provenance and Negative Label Handling in Local Vision Fallback
- **Severity:** `MEDIUM` (Model Governance & Task Boundary Safety)
- **Source File & Function:** `server/src/services/evidence/visualExtractor.js` -> `extract()`
- **Evidence:**
  1. MobileNetV3 negative classes (`non_pothole`, `non_garbage`) were not explicitly safeguarded against being converted to alternative civic categories.
  2. When Cloud VLM timed out or was unconfigured, the error was logged to console but omitted from the structured `provenance` metadata.
  3. When both cloud VLM and local classifier failed or were unready, `visualExtractor` deceptively returned `status: 'COMPLETED'` with `UNKN-GENR`.
- **Correction Performed:**
  1. Explicitly implemented branch handling for all 4 MobileNetV3 classes:
     - `'pothole'` $\to$ `primarySubcategory: 'ROAD-POTH'`, `defectDetected: true`.
     - `'garbage'` $\to$ `primarySubcategory: 'SANI-GARB'`, `defectDetected: true`.
     - `'non_pothole'` $\to$ `primarySubcategory: 'UNKN-GENR'`, `defectDetected: false` (strictly never mapped to road surface damage or footpath damage).
     - `'non_garbage'` $\to$ `primarySubcategory: 'UNKN-GENR'`, `defectDetected: false` (strictly never mapped to debris dumping or sanitation).
  2. Added `cloudVLMAttempted`, `cloudVLMError`, and `fallbackToLocalUsed` to `provenance`.
  3. When both cloud and local classifiers fail or are unready, visual extractor returns `status: 'INSUFFICIENT_EVIDENCE'`, `executionStatus: 'FAILED'`, and records the error message.
- **Tests Executed:** `testPhase2B.mjs` Suite 5 (Tests 5.1, 5.2, 5.3, 5.4, 5.5).
- **Actual Results:** PASSED. All 4 classes verified; dual model failure correctly triggers `INSUFFICIENT_EVIDENCE` with `executionStatus: 'FAILED'`.

---

### Finding 6: Test Suite Transparency & Operational Coverage Gaps
- **Severity:** `MEDIUM` (Testing Quality & Reproducibility)
- **Source File & Function:** `server/scripts/testPhase2B.mjs`
- **Evidence:**
  The initial test suite lacked explicit concurrency stress tests, simulated model failures, and did not distinguish between unit fixture tests, mock tests, and live worker executions.
- **Correction Performed:**
  Expanded the test suite from 33 to 38 comprehensive, reproducible tests:
  - **Live Worker Tests:** Live PyTorch inference against warm persistent worker on genuine dataset images (P50 = 183.5ms).
  - **Unit Fixture Tests:** Sharp quality checks, Laplacian blur variance, underexposure filters, vernacular lexical keyword matching, urgency extraction.
  - **Deterministic Fusion Tests:** All combinations of concordance, intra-macro unresolved disagreement, cross-macro contradiction, provisional single-modality, insufficient evidence, and multiple defect safety elevation.
  - **Model Mock Tests:** Controlled unit tests verifying extractor mapping for all 4 MobileNetV3 labels and dual-model failure.
  - **Operational & Schema Tests:** 5-way concurrent pipeline submission (0.3ms), Mongoose schema validation for `MACRO_AGREEMENT_UNRESOLVED`, and virtual `derivedSubcategory` resolution for legacy database records.
- **Tests Executed:**
  - `node server/scripts/testPhase2B.mjs`: **38 PASSED / 0 FAILED** (100% pass rate).
  - `node server/scripts/testPhase1.mjs`: **29 PASSED / 0 FAILED** (Zero regression).
  - `client` build (`npm run build`): Vite v8.3.4 compiled cleanly in **2.17s** with 0 errors.

---

## 3. Detailed Operational State Matrix

| State Name | Trigger Criteria | Automated Dispatch? | Routing Destination | Ambiguity Flag |
|---|---|:---:|---|:---:|
| **`CONFIRMED`** | Visual and text extractors agree on the identical canonical subcategory (e.g. `ROAD-POTH` + `ROAD-POTH`). | **YES** | Target Functional Department | `isAmbiguous: false` |
| **`MACRO_AGREEMENT_UNRESOLVED`** | Visual and text extractors agree on macro category (e.g. `CAT-ROADS`), but differ on subcategory (`ROAD-POTH` vs `ROAD-SURF`). | **NO** | `Central Triage Desk` | `isAmbiguous: true` |
| **`CONFLICTING`** | High-confidence disagreement across macro categories (e.g. Photo shows Garbage, Text describes Water Leak). | **NO** | `Central Triage Desk` | `isAmbiguous: true`, `contradictionDetected: true` |
| **`PROVISIONAL`** | Only single modality available (text-only or photo-only), or one modality is unclassifiable (`UNKN-GENR`). | **YES (With Flag)** | Target Department (Tagged `Provisional Inspection Required`) | `isAmbiguous: true` |
| **`INSUFFICIENT_EVIDENCE`** | Both image and description are unanalyzable, blurry, corrupt, or missing. | **NO** | Citizen Notification Queue (Request clearer photo) | `isAmbiguous: true` |
| **`UNSUPPORTED_CATEGORY`** | Both extractors indicate non-municipal scene (clean road, indoor room, private civil dispute). | **NO** | `Central Triage Desk` (Polite jurisdictional advice) | `isAmbiguous: false` |

---

## 4. Source Inspection of Legacy API Fields

| Field Name | Type | Source in Phase 2B | Operational Semantics | Zero Fabrication Guarantee |
|---|---|---|---|---|
| `category` | String | `mapSubcategoryToLegacyCategory(canonicalSubcat)` | Legacy category string (`pothole`, `garbage`, `drainage`, `streetlight`, `water_leak`, `other`) for backward compatibility with React 19 UI components. | Derived deterministically from canonical taxonomy. Never coerced to `pothole`. |
| `subcategoryId` | String | `LateFusionEngine.canonicalSubcategory` | Canonical subcategory ID (`ROAD-POTH` through `PUBL-SIGN` or `UNKN-GENR`). | Canonical 25-class registry standard. |
| `decisionState` | String | `LateFusionEngine.decisionState` | Exact classification state (`CONFIRMED`, `MACRO_AGREEMENT_UNRESOLVED`, `PROVISIONAL`, `CONFLICTING`, `INSUFFICIENT_EVIDENCE`, `UNSUPPORTED_CATEGORY`). | Deterministic fusion matrix rule. |
| `severity` | String or null | `cloudVLM.estimatedPhysicalScale` or `isSafetyHazard` | `'critical'` for safety hazards, `'high'` for SEVERE, `'medium'` for MODERATE, `'low'` for MINOR; otherwise `null`. | **Null when unobserved.** Never fabricated. |
| `urgency` | String or null | `isSafetyHazard` or `urgencyCues` | `'immediate'` for safety hazards or accident/hospital/school text cues; otherwise `null`. | **Null when unobserved.** Never fabricated. |
| `rawModelConfidence` | Number or null | Max unadjusted model confidence | Unaltered raw model confidence score from agreeing/selected model (0.00 to 1.00). | **Zero inflation.** +0.05 boost eliminated. |
| `uncalibratedFusionScore` | Number or null | `(visRaw + txtRaw) / 2` | Uncalibrated heuristic concordance index across modalities. | Distinct from calibrated probability. |
| `calibratedProbability` | null | `null` | Statistical calibrated probability ($p_{\text{cal}}$). | **Strictly null** pending Platt scaling in Phase 2E. |
| `visualHazardScore` | Number or null | `isSafetyHazard` (90) or `visualHazardIdentified` (75) | Quantitative hazard score for high-risk hazards; otherwise `null`. | **Null when unobserved.** No fabricated 50. |
| `priorityScore` | null | `null` | Operational composite priority score. | **Strictly null** in Phase 2B (deferred to Phase 2C). |
| `candidateDepartment` | String | `subcatInfo.candidateDepartment` | Recommended municipal department from taxonomy routing table. | Designated as candidate recommendation, NOT verified municipal dispatch. |
| `reviewFlag` | Boolean | Pipeline safety guard | Flag indicating submission requires supervisor or field inspection review. | Set true for conflicts, unresolved states, safety hazards, and uncalibrated models. |
| `reviewReason` | String | Pipeline diagnostics | Human-readable explanation of review flag cause. | Contains explicit modal discrepancy details. |

---

## 5. Git Status and Working Tree Verification

- **Current Git Branch:** `feature/ai-pipeline-phase-1-stabilization`
- **Latest Commit Hash:** `6609999`
- **Modified Tracked Files:**
  - `server/src/controllers/complaintController.js` (Added `MACRO_AGREEMENT_UNRESOLVED` triage routing).
  - `server/src/models/Complaint.js` (Added `MACRO_AGREEMENT_UNRESOLVED` to `decisionState` enum).
  - `server/src/services/groqService.js` (Eliminated hazard score fabrication; null severity/urgency defaults).
  - `server/src/services/evidence/lateFusionEngine.js` (Eliminated +0.05 inflation; added `MACRO_AGREEMENT_UNRESOLVED`; preserved raw confidences; added `uncalibratedFusionScore`).
  - `server/src/services/evidence/visualExtractor.js` (Handled all 4 MobileNetV3 classes; added provenance error and fallback tracking).
  - `server/src/services/evidence/multimodalPipeline.js` (Added `MACRO_AGREEMENT_UNRESOLVED` review and analysisStatus mapping).
- **Created Untracked Phase 2B Files:**
  - `server/src/taxonomy/canonicalTaxonomy.js`
  - `server/src/services/evidence/textExtractor.js`
  - `server/src/services/evidence/evidenceRepresentation.js`
  - `server/scripts/testPhase2B.mjs` (38-test verification suite)
  - `docs/phase-2/PHASE_2B_FINAL_TECHNICAL_AUDIT.md` (This document)
- **Production Guard:**
  - Zero changes to production Vercel frontend or Render backend configurations.
  - Zero production MongoDB Atlas database connections opened or mutated.
  - Zero third-party dependencies added.

---

## 6. Remaining Limitations & Transition to Phase 2C

1. **Uncalibrated Confidence:** As mandated by the zero-fabrication directive, model confidence remains raw and uncalibrated (`calibratedProbability: null`). Platt scaling will be fitted on curated municipal calibration datasets in Phase 2E.
2. **Priority Calculation:** Composite priority scoring is strictly deferred to Phase 2C (`priorityScore: null`).
3. **AUTHORIZATION GATE:** Phase 2B is complete, audited, and patched. **Phase 2C is ready to commence upon user authorization.**
