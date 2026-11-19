# CivicLens — Phase 2C.1 Independent Technical & Safety Audit
## Deterministic Physical Severity Engine & Relative Visual Anchor Geometry (RVAG)

**Document ID:** `CL-AUDIT-P2C1-001`  
**Audit Date:** 2026-11-16  
**Auditor:** Independent Senior Software Engineer & AI Safety Auditor  
**Audit Target:** Phase 2C.1 Source Code, Scripts, Contracts, and Implementation Report  
**Contract Version Baseline:** `2.3.3`  
**Reference Design Specification:** [PHYSICAL_SEVERITY_ENGINE_DESIGN.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHYSICAL_SEVERITY_ENGINE_DESIGN.md) (v2.3.3)  
**Reference Data Contracts:** [PHASE_2C_DATA_CONTRACTS.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_DATA_CONTRACTS.md) (v2.3.3)  
**Implementation Report:** [PHASE_2C1_IMPLEMENTATION_REPORT.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C1_IMPLEMENTATION_REPORT.md)  
**Git Branch:** `feature/ai-pipeline-phase-1-stabilization`  

---

## 1. Executive Summary & Overall Verdict

### **OVERALL AUDIT VERDICT: APPROVED WITH CORRECTIONS**

The Phase 2C.1 implementation successfully establishes a **pure deterministic calculation** for Physical Severity ($S_{\text{phys}} = \min(100, D_{\text{dim}} + M_{\text{mat}} + H_{\text{haz}} + E_{\text{bio}})$) that is completely decoupled from external LLM completions, database transactions, GIS spatial calculations, and operational priority dispatch.

Empirical test verification confirmed that:
- Composite score null propagation and three-state component hygiene (`CALCULATED`, `NOT_APPLICABLE`, `UNAVAILABLE`) operate without numeric score fabrication.
- Unavailable components strictly propagate $S_{\text{phys}} = \text{null}$ and `derivedLegacySeverity = null`.
- Domain applicability rules (`CAT-ROADS`, `CAT-ELEC`, `CAT-PUBL` biohazard non-applicability; `CAT-SANI` container degradation rules) are strictly respected.
- All 53 Phase 2B tests and 29 Phase 1 tests pass with zero regressions.
- The React 19 / Vite client bundle compiles with 0 errors in 2.09 seconds.

However, the audit identified **two major architectural findings** in `contextualScaleEstimator.js` regarding the origin of visual anchor ratios and fallback behavior for unobserved scales, and **two minor findings** regarding output projection and test coverage.

---

## 2. Audit Area Breakdown & Detailed Findings

### 2.1 Audit Area 1: Contextual Scale Estimator (`contextualScaleEstimator.js`)
**Files Audited:** [contextualScaleEstimator.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/severity/contextualScaleEstimator.js) (`lines 70-190`)

#### Finding 1.1: Relative Ratio Origin & Lack of Pixel-Level CV Geometry
- **Severity:** **MAJOR FINDING**
- **Function:** `ContextualScaleEstimator.estimate()` (`lines 71-95`)
- **Evidence:**  
  `relativeRatio` is read directly from `visualEvidence.rvag.relativeRatio` (`line 93`). In the live multimodal pipeline (`visualExtractor.js`), no computer-vision segmentation model (e.g. Mask R-CNN or OpenCV contour detector) exists to compute the pixel ratio:
  $$R_{\text{anchor}} = \frac{\text{Area}(\text{Defect Segment Px})}{\text{Area}(\text{Anchor Px})}$$
  In real citizen uploads, `visualEvidence.rvag` is not populated; therefore, `relativeRatio` is always `null`. Real-world scale estimation falls back entirely to VLM ordinal tokens (`cloudVLM.estimatedPhysicalScale`) or keyword heuristics.
- **Safety Risk:** The system documentation asserts Relative Visual Anchor Geometry (RVAG) ratios, but in production this ratio is currently an external interface fixture rather than an in-process optical measurement.

#### Finding 1.2: Anchor Detection via VLM Substring Token Matching
- **Severity:** **MAJOR FINDING**
- **Function:** `ContextualScaleEstimator.estimate()` (`lines 77-90`)
- **Evidence:**  
  Anchor detection is performed via string search over VLM observations:
  ```javascript
  const allTokens = [...detectedObjects, rawObs, surfaceMat].join(' ').toLowerCase();
  if (allTokens.includes('tire') || allTokens.includes('tyre') || allTokens.includes('wheel')) {
    detectedAnchor = 'TIRE';
  }
  ```
  If the VLM generates a negative or speculative sentence in `rawObservations` (e.g., *"No vehicle tires or curbs visible near the defect"*), the substring match will register `detectedAnchor = 'TIRE'`.
- **Safety Risk:** Autoregressive language model hallucinations can manufacture apparent anchor references that do not physically exist in the camera frame.

#### Finding 1.3: Fallback Default to MODERATE (20 Points) on Unobserved Scale
- **Severity:** **MAJOR FINDING**
- **Function:** `ContextualScaleEstimator.estimate()` (`lines 161-165`)
- **Evidence:**  
  ```javascript
  } else {
    // Default to MODERATE if usable image detected defect without extreme scale indicator
    scaleTier = 'MODERATE';
    evidenceSource = 'INFERRED_DEFAULT_MODERATE';
  }
  ```
  When an image is usable and a defect is flagged, but neither scale tier nor scale keywords are found, the estimator defaults to `scaleTier = 'MODERATE'` ($20\text{ points}$).
- **Safety Risk:** Under the architectural specification ([PHYSICAL_SEVERITY_ENGINE_DESIGN.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHYSICAL_SEVERITY_ENGINE_DESIGN.md) Section 5.1), unobserved optical scale must evaluate to `UNOBSERVED` ($D_{\text{dim}} = \text{null}$, `status = 'UNAVAILABLE'`). Assigning $20\text{ points}$ by default constitutes an unsupported measurement assumption that circumvents null propagation.

#### Finding 1.4: Defect Absence Gate in Scale Estimator
- **Severity:** **MINOR FINDING**
- **Function:** `ContextualScaleEstimator.estimate()` (`lines 45-68`)
- **Evidence:**  
  `ContextualScaleEstimator.estimate()` checks `visualEvidence.imageQuality.isUsable`, but does NOT verify `visualEvidence.defectDetected !== false`. If a citizen uploads a high-quality photo of a clean, defect-free street (`defectDetected = false`), and no scale tokens exist, line 163 will evaluate the scene as `scaleTier = 'MODERATE'` ($20\text{ points}$) rather than returning `0` or `NOT_APPLICABLE`.

---

### 2.2 Audit Area 2: Deterministic Physical Severity Engine (`physicalSeverityEngine.js`)
**Files Audited:** [physicalSeverityEngine.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/severity/physicalSeverityEngine.js) (`lines 59-248`, `330-645`)

#### Finding 2.1: Mathematical Clamping & Score Boundaries
- **Evaluation:** **VERIFIED COMPLIANT**
- **Evidence:**  
  - $D_{\text{dim}} \in [0, 40]$: Enforces `Math.max(0, Math.min(40, points))` and properly caps `CAT-ELEC` at $30\text{ pts}$ (`lines 171, 226`).
  - $M_{\text{mat}} \in [0, 20]$: Enforces `Math.max(0, Math.min(20, points))` (`line 320`).
  - $H_{\text{haz}} \in [0, 25]$: Enforces `Math.max(0, Math.min(25, points))` (`line 444`).
  - $E_{\text{bio}} \in [0, 15]$: Enforces `Math.max(0, Math.min(15, points))` (`line 561`).
  - Composite Sum: $S_{\text{phys}} = \min(100, \max(0, D + M + H + E))$ (`line 159`). Tested with overshot scores ($115 \to 100$) in Test 14.

#### Finding 2.2: Three-State Component Semantics & Strict Null Propagation
- **Evaluation:** **VERIFIED COMPLIANT**
- **Evidence:**  
  Every component emits `status: 'CALCULATED' | 'NOT_APPLICABLE' | 'UNAVAILABLE'`.
  In `PhysicalSeverityEngine.evaluate()` (`lines 143-177`), `missingComponents` tracks all `UNAVAILABLE` components. If `missingComponents.length > 0`:
  - `finalScore` is strictly `null` (`line 175`).
  - `derivedLegacySeverity` is strictly `null` (`line 176`).
  - `overallStatus` evaluates to `'PARTIAL_ASSESSMENT'` (if `calculatedCount > 0`) or `'UNAVAILABLE'` (if `calculatedCount === 0`).
  Unavailable evidence is never converted into zero.

#### Finding 2.3: Taxonomy Category Applicability & Fallback Safety
- **Evaluation:** **VERIFIED COMPLIANT**
- **Evidence:**  
  - Non-biological categories (`CAT-ROADS`, `CAT-ELEC`, `CAT-PUBL`, `CAT-UNKN`) set $E_{\text{bio}}$ to `NOT_APPLICABLE` with $0\text{ points}$ (`line 573`).
  - Sanitation category (`CAT-SANI`) checks `hasPhysicalContainer` and asset tokens. When uncontained waste on street surface is evaluated, $M_{\text{mat}}$ sets `NOT_APPLICABLE` with $0\text{ points}$ (`lines 328-344`).
  - Invalid subcategories (`INVALID-XYZ`) cleanly fall back to `UNKN-GENR` / `CAT-UNKN` via `isValidSubcategory()` (`lines 84-88`) without crashing.

#### Finding 2.4: Quantized Legacy Severity Mapping
- **Evaluation:** **VERIFIED COMPLIANT**
- **Evidence:**  
  Mapping matches the specification exactly (`lines 163-171`):
  - $S_{\text{phys}} \ge 80 \implies \text{'critical'}$
  - $60 \le S_{\text{phys}} < 80 \implies \text{'high'}$
  - $35 \le S_{\text{phys}} < 60 \implies \text{'medium'}$
  - $0 \le S_{\text{phys}} < 35 \implies \text{'low'}$
  - $S_{\text{phys}} = \text{null} \implies \text{null}$ strictly.

---

### 2.3 Audit Area 3: Electrical & Kinetic Life-Safety Hazards
**Files Audited:** [physicalSeverityEngine.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/severity/physicalSeverityEngine.js) (`lines 455-530`)

#### Finding 3.1: Precautionary 25-Point Hazard Scoring for Exposed Wires
- **Evaluation:** **VERIFIED COMPLIANT WITH OBSERVATION**
- **Evidence:**  
  Under `ELEC-WIRE`, the engine awards $H_{\text{haz}} = 25$ (`ACUTE_LETHAL_RISK`) based on observable geometry (`lines 490-499`).
  The code attaches an explicit limitation:
  `"AI-supported visual geometry only. A photograph CANNOT establish electrical voltage, live current, or internal structural stability. AI agreement never becomes FIELD_CONFIRMED."`
  Additionally, `provenance.isMetricLabRequired` evaluates to `true` (`line 206`).
- **Observation:** This assignment represents a conservative municipal precautionary policy (treating an exposed conductor on a street as an acute life hazard until certified de-energized by an electrical linesman). It does NOT constitute a claim that the voltage is physically verified.

#### Finding 3.2: Isolation of FIELD_CONFIRMED Status
- **Evaluation:** **VERIFIED COMPLIANT**
- **Evidence:**  
  Neither `PhysicalSeverityEngine` nor `LateFusionEngine` sets `hazardEvidenceStatus` to `FIELD_CONFIRMED`. In Phase 2B, the status remains `AI_HYPOTHESIS_PENDING_INSPECTION`. AI multimodal concordance never elevates a report to `FIELD_CONFIRMED`.

#### Finding 3.3: Output Projection Discards Component Limitations & Rationales
- **Severity:** **MINOR FINDING**
- **Function:** `PhysicalSeverityEngine.evaluate()` (`lines 214-237`)
- **Evidence:**  
  While `_evaluateHazard()` and `_evaluateBiohazard()` return structured objects containing `rationale` and `limitation` fields (`line 498`), the return projection of `evaluate()` constructs `breakdown.immediateHazard` with only `{ status, score, hazardLevel }` and `breakdown.biologicalContamination` with only `{ status, score, biohazardLevel }`.
  As a result, the critical safety disclaimer (*"A photograph CANNOT establish electrical voltage..."*) is stripped from the returned object and does not reach API consumers.

---

### 2.4 Audit Area 4: Multimodal Pipeline Integration (`multimodalPipeline.js`)
**Files Audited:** [multimodalPipeline.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/evidence/multimodalPipeline.js) (`lines 89-155`)

#### Finding 4.1: Strictly Additive Integration & Zero Side Effects
- **Evaluation:** **VERIFIED COMPLIANT**
- **Evidence:**  
  `PhysicalSeverityEngine.evaluate()` is called at line 90 after `LateFusionEngine.fuse(evidence)` has already completed.
  - The classification result `fusion` is passed by reference but never mutated.
  - Raw model confidence (`rawModelConfidence`) remains preserved without inflation.
  - `calibratedProbability` remains strictly `null`.
  - Decision states (`CONFIRMED`, `PROVISIONAL`, `CONFLICTING`, `MACRO_AGREEMENT_UNRESOLVED`) are untouched.
  - Department routing gates (`Central Triage Desk`, `PROVISIONAL_INSPECTION_REQUIRED`) remain identical.
  - `physicalSeverity` is attached as an independent top-level key in the return object (`line 152`).
  - No database write operations, schema updates, or network calls are triggered.

---

### 2.5 Audit Area 5: Test Suite Evaluation (`testPhase2C1.mjs`)
**Files Audited:** [testPhase2C1.mjs](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/scripts/testPhase2C1.mjs) (`25 Test Cases`)

#### Finding 5.1: Test Authenticity & Engine Invocation
- **Evaluation:** **VERIFIED COMPLIANT**
- **Evidence:**  
  All 25 tests invoke actual functions (`PhysicalSeverityEngine.evaluate()`, `ContextualScaleEstimator.estimate()`, `multimodalPipeline.process()`). No assertions evaluate mock strings or tautological boolean flags.

#### Finding 5.2: Direct Synthetic Inputs vs Token Extraction Coverage
- **Severity:** **MINOR FINDING**
- **Evidence:**  
  In Suite 1 (Tests 1, 2, 3), inputs are passed as direct synthetic overrides (`defectDimensions: { scaleTier: 'EXTENSIVE' }`). While this accurately tests the score summation, boundary clamping, and legacy mapping of `PhysicalSeverityEngine`, it bypasses the internal token parsing and RVAG ratio branches of `ContextualScaleEstimator`.
  Test 22 tests `ContextualScaleEstimator` directly with RVAG input, but additional tests feeding raw `cloudVLM` objects with conflicting tokens into `PhysicalSeverityEngine` would strengthen regression defense.

---

### 2.6 Audit Area 6: Reproducibility, Git Integrity & Independent Test Execution

#### Finding 6.1: Independent Test Suite Reproduction
Every test suite was independently executed in the terminal. All results reproduced with 100% fidelity:

| Test Script | Execution Command | Result | Duration | Notes |
| :--- | :--- | :---: | :---: | :--- |
| **Phase 2C.1 Suite** | `node server/scripts/testPhase2C1.mjs` | **25 / 25 PASSED** | ~1.5 s | Tests 1-25 pass cleanly with exit code 0. |
| **Phase 2B Suite** | `node server/scripts/testPhase2B.mjs` | **53 / 53 PASSED** | ~7.2 s | Classification, safety gates, and confidence integrity verified. |
| **Phase 1 Suite** | `node server/scripts/testPhase1.mjs` | **29 / 29 PASSED** | ~8.1 s | Warm MobileNetV3 inference P50: $223.29\text{ ms}$, P95: $269.0\text{ ms}$. |
| **Frontend Build** | `npm --prefix client run build` | **BUILT (0 errors)** | 2.09 s | Vite v8.3.4 client production bundle compiled cleanly. |

#### Finding 6.2: Git Working Tree & Untracked Files Status
- **Current Branch:** `feature/ai-pipeline-phase-1-stabilization`
- **Untracked Directories:** `server/src/services/severity/`, `server/src/services/evidence/`, `server/src/taxonomy/`.
- **Modified Tracked Files:** 7 files in `server/` from earlier stabilization work (cleanly preserved).
- **Deployment Status:** **No deployment occurred.** No production environment variables, database records, or hosting settings were modified.

---

## 3. Comprehensive Finding Summary Table

| ID | Category | Finding Summary | Severity | Impact on Phase 2C.2 |
| :--- | :--- | :--- | :---: | :---: |
| **F-01** | RVAG Metric Grounding | `relativeRatio` is read from synthetic input; live VLM currently provides no pixel-segmentation ratios. | **MAJOR** | None (Stage 2C.2 is GIS/spatial context). |
| **F-02** | Anchor Token Parsing | Anchor detection uses string substring matching on VLM text tokens; vulnerable to VLM hallucinations. | **MAJOR** | None. |
| **F-03** | Scale Fallback Policy | `ContextualScaleEstimator` defaults to `MODERATE` (20 pts) when scale tokens are missing, rather than `UNAVAILABLE` (`null`). | **MAJOR** | Recommend corrective patch prior to Stage 2C.3. |
| **F-04** | Defect Absence Gate | `ContextualScaleEstimator` does not check `visualEvidence.defectDetected === false`. | **MINOR** | Recommend adding `defectDetected === false => score: 0`. |
| **F-05** | Output Disclaimers | Component `limitation` strings (e.g. electrical voltage notice) are discarded in the output projection. | **MINOR** | Expose `limitations` in `breakdown.immediateHazard`. |
| **F-06** | Synthetic Test Coverage | Suite 1 tests use direct synthetic overrides rather than end-to-end `cloudVLM` mock payloads. | **MINOR** | Add end-to-end VLM token fixtures in next test iteration. |

---

## 4. Ranked Corrective Action Plan

Prioritized by architectural and safety impact:

### Priority 1 (High): Correct Scale Fallback to Strict Null (`F-03` & `F-04`)
- In `server/src/services/severity/contextualScaleEstimator.js`:
  1. Add check: If `visualEvidence.defectDetected === false`, return `status: 'NOT_APPLICABLE'`, `score: 0`, `scaleTier: 'MICRO'`, `rationale: 'No civic defect detected in visual scene.'`
  2. Modify fallback: If defect is detected but scale cannot be determined from RVAG ratio, VLM scale tier, or keywords, do NOT default to `MODERATE` (20 pts). Instead, return `status: 'UNAVAILABLE'`, `score: null`, `scaleTier: 'UNASSESSED'`, `rationale: 'Defect visible but optical perspective lacks measurable scale references.'`

### Priority 2 (Medium): Expose Component Limitations in Assessment Output (`F-05`)
- In `server/src/services/severity/physicalSeverityEngine.js`:
  Include `limitation: h_haz.limitation` and `rationale: h_haz.rationale` in `breakdown.immediateHazard` and `breakdown.biologicalContamination` so API consumers and administrative review screens retain the explicit disclaimer that 2D photos cannot establish electrical voltage or microbial pathogen counts.

### Priority 3 (Medium): Computer Vision Segmentation Roadmap (`F-01` & `F-02`)
- For subsequent phases (Phase 2F / Advanced Vision), integrate a localized bounding box / segmentation model (e.g. ONNX YOLO-v8 or MobileNetV3 Object Detector) into `visualExtractor.js` to compute verifiable pixel bounding ratios between defect masks and anchor boxes, eliminating reliance on raw LLM text tokens for geometric measurement.

---

## 5. Formal Recommendation on Phase 2C.2 Authorization

### **RECOMMENDATION: AUTHORIZE PHASE 2C.2 TO PROCEED**

**Rationale:**
1. **Scope Boundary Separation:** Phase 2C.2 focuses exclusively on **Operational Context & GIS Layer Integration** (spatial buffering, arterial traffic impact, sensitive zone lookups, and historical recurrence indexing). It does not compute physical severity ($S_{\text{phys}}$) or final operational priority ($P_{\text{ops}}$).
2. **Mathematical Invariant Stability:** The mathematical summation, boundary clamping, category applicability matrix, and strict null propagation in `physicalSeverityEngine.js` are robust and 100% verified.
3. **Additive Safety:** Phase 2C.1 does not break any Phase 1 or Phase 2B contracts. All existing classification, routing, and safety gate features remain fully operational.
4. **Corrective Scheduling:** The Priority 1 corrections (`F-03` and `F-04`) can be cleanly applied in a surgical, non-breaking patch before Stage 2C.3 (Operational Priority Synthesis) begins.

Phase 2C.2 is clear to commence.
