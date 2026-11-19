# CivicLens — Stage 4E: Visual Severity Estimation Integrity Report

**Document:** `docs/PHASE_4E_VISUAL_SEVERITY_INTEGRITY_REPORT.md`  
**Date:** November 18, 2026  
**Status:** Verification Complete (Zero Failures, 100% Passing)  
**Lead Engineer:** Senior Computer Vision & AI Reliability Engineer  
**Scope:** VLM Visual Severity Integrity, Scale Anchor Grounding, Elimination of Category-Only & Citizen-Text Fabrication, Non-Calibration Documentation & Field-Verified Distinction  

---

## 1. Executive Summary

In Stage 4E, CivicLens inspected and corrected the visual severity estimation pipeline to guarantee that VLM-assisted visual estimates are honestly represented as **uncertain, ordinal AI observations**—never as measured physical metric dimensions, verified physical severity, or calibrated probabilities.

### Key Corrections Delivered:
1. **Separation of Visual Evidence from Citizen Text:**
   - In `ContextualScaleEstimator`, removed reliance on `textualEvidence.normalizedText` in keyword scaling branches. Citizen text (e.g., claiming "massive crater" or "deep pothole") can no longer manufacture visual defect dimensions (`D_dim`) when the photograph lacks observable scale.
   - In `PhysicalSeverityEngine`, removed citizen text from `_evaluateMaterial` and `_evaluateHazard`. Citizen text claiming "collapse" or "live wire" cannot manufacture visual structural collapse or acute lethal hazards in the visual assessment pipeline.
2. **Visual Anchor & Unanchored Ordinal Scale Grounding:**
   - When a valid physical anchor (TIRE, CURB, FOOTWEAR, LANE_MARKING) and relative ratio exist, the estimate is classified as an anchor-relative perspective bounding ratio (`EXTERNAL_RVAG_RATIO_INPUT` or `VLM_ANCHORED_ORDINAL_ESTIMATE`).
   - When no physical anchor is identified in the scene (or contradictory anchors exist), VLM scale tokens are explicitly classified as `VLM_UNANCHORED_ORDINAL_ESTIMATE`.
   - Updated scale tier descriptions and limitations to state that without calibrated metric fiducials or laser distance, pixel dimensions cannot be measured or converted to metric ground truth.
3. **Elimination of Category-Label-Only Severity & Hazard Fabrication:**
   - Removed category-based defaulting in `_evaluateMaterial` (which previously defaulted `ROAD-POTH` to 12 pts `FRACTURED_SUBBASE` without visual observation).
   - Removed category-based defaulting in `_evaluateHazard` (which previously defaulted `ELEC-WIRE`, `ROAD-MANH`, and `ROAD-POTH` to 25 pts `ACUTE_LETHAL_RISK` and 18 pts `CARRIAGEWAY_COLLISION` without visual observation).
   - Acute lethal risks and carriageway hazards now strictly require observable threat geometry in visual imagery (`visObs`).
4. **Subjective Confidence vs. Calibrated Probability:**
   - Enforced `calibratedProbability: null` throughout `visualExtractor.js`, `physicalSeverityEngine.js`, and `multimodalPipeline.js`.
   - Documented in provenance that VLM confidence represents an uncalibrated heuristic score, not a calibrated probability.
5. **Field-Verified vs. AI-Supported Evidence Distinction:**
   - Implemented `getAssessmentType()` and `getAssessmentTypeLabel()` in `client/src/utils/helpers.js` to distinguish `FIELD_VERIFIED`, `LEGACY_ESTIMATE`, and `AI_SUPPORTED_ESTIMATE`.
   - Updated citizen tracking (`TrackComplaint.jsx`), admin incident detail (`AdminIncidentDetail.jsx`), and authority incident detail (`AuthorityIncidentDetail.jsx`) to display clear badges distinguishing AI-supported estimates from field-verified findings and historical legacy estimates.
6. **Verification Battery & Zero Regression:**
   - Created dedicated `testPhase4EVisualSeverity.mjs` verifying all 9 core requirements (19 / 19 assertions passed, 100%).
   - All 14 repository regression test suites passed (621 / 621 assertions, 100%).
   - Frontend production build (`vite build`) succeeded in 1.55s with zero errors.

---

## 2. Core Visual Anchors and VLM Severity Elements Identified

| Component | Modality Source | Observed Elements / Anchors | Evidence Source Classification | Failure / Missing Semantics |
| :--- | :--- | :--- | :--- | :--- |
| **Defect Dimensions ($D_{\text{dim}} \in [0, 40]$)** | Visual perspective bounding | Anchors: `TIRE`, `CURB`, `FOOTWEAR`, `LANE_MARKING`. VLM tokens: `MINOR`, `MODERATE`, `MAJOR`, `EXTENSIVE`, `SEVERE`. | `EXTERNAL_RVAG_RATIO_INPUT` (anchored ratio), `VLM_ANCHORED_ORDINAL_ESTIMATE`, `VLM_UNANCHORED_ORDINAL_ESTIMATE`. | `UNAVAILABLE` ($D_{\text{dim}} = \text{null}$) if unanchored and no VLM scale token. |
| **Material Degradation ($M_{\text{mat}} \in [0, 20]$)** | Visual surface inspection | Bitumen fracture, coarse aggregate, structural collapse, wall/pole failure, wearing course spalling. | `AI_SUPPORTED_VISUAL_OBSERVATION`, `CATEGORY_CONTAINER_RULE` (for sanitation loose waste). | `UNAVAILABLE` ($M_{\text{mat}} = \text{null}$) if image missing/blurry; $0$ if surface intact. |
| **Immediate Hazard ($H_{\text{haz}} \in [0, 25]$)** | Visual kinetic geometry | Open cavity, exposed conductor/wire, unstable pole, carriageway lane obstruction, walkway tripping defect. | `AI_SUPPORTED_VISUAL_OBSERVATION`, `CITIZEN_REPORTED_TEXT` (unsubstantiated $\to$ UNAVAILABLE). | `NOT_APPLICABLE` ($0$ pts) if benign; `UNAVAILABLE` if unobserved/missing. |
| **Biological Contamination ($E_{\text{bio}} \in [0, 15]$)** | Visual liquid/vector observation | Surface sewage effluent, decomposing carcass, rotting organic wet waste, stagnant pooling. | `AI_SUPPORTED_VISUAL_OBSERVATION`, `CATEGORY_APPLICABILITY_RULE` (infrastructure = 0 pts). | `UNAVAILABLE` for unclassified without visual corroboration. |

---

## 3. Detailed Integrity Corrections

### A. Contextual Scale Estimator (`contextualScaleEstimator.js`)
1. **Elimination of Citizen Text Infiltration:**
   - Previous logic in Branch C concatenated `textualEvidence?.normalizedText` with VLM `rawObs`. A citizen complaint stating "massive crater" could assign 40 points (`EXTENSIVE`) to optical defect dimensions even if the photo was empty or showed a minor crack.
   - Corrected to inspect `rawObs` exclusively. Citizen text cannot manufacture visual evidence.
2. **Anchor Grounding & Unanchored Ordinal Distinction:**
   - When VLM scale token is present without an anchor (or when anchors contradict, e.g. `tire` + `curbstone` $\to$ `NONE`), `evidenceSource` is explicitly tagged as `VLM_UNANCHORED_ORDINAL_ESTIMATE`.
   - Bounded rationale and limitations disclaim metric units:
     > *"Unanchored qualitative visual estimate only. Without a verified physical scale reference or metric fiducial in the frame, optical dimensions cannot be measured or calibrated to physical units."*
3. **No Default Scale Fallback:**
   - If an image contains a defect but lacks anchor ratios, VLM tokens, or visual scale cues, $D_{\text{dim}}$ evaluates to `UNAVAILABLE` with `score: null` (never defaults to 20 pts / MODERATE).

### B. Physical Severity Engine (`physicalSeverityEngine.js`)
1. **Material Degradation Grounding in Visual Evidence Only:**
   - In `_evaluateMaterial`, removed `${textualEvidence?.normalizedText || ''}` from keyword evaluation.
   - Removed category-based fallback `if (subcategoryId === 'ROAD-POTH') return 12 pts`. Material degradation now requires visual observation of fractured wearing course, exposed subbase, or cavity in `visObs`.
2. **Immediate Hazard Grounding in Visual Threat Geometry:**
   - In `_evaluateHazard`, removed category-only assignment of `ACUTE_LETHAL_RISK` (previously granted solely on `subcategoryId === 'ELEC-WIRE'` or `'ROAD-MANH'`).
   - Removed category-only assignment of `CARRIAGEWAY_COLLISION` (previously granted solely on `'ROAD-POTH'`).
   - If citizen text reports acute danger ("live wire", "open manhole") but visual evidence does not corroborate it, the engine preserves `UNAVAILABLE` with `score: null` and `evidenceSource: 'CITIZEN_REPORTED_TEXT'`.
   - If visual imagery explicitly observes open cavities, exposed wires, or lane obstacles, it assigns the appropriate hazard level with `evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION'` and notes the mandatory limitation:
     > *"A photograph CANNOT establish electrical voltage, live current, or internal structural stability. AI agreement never becomes FIELD_CONFIRMED."*
3. **Provenance & Non-Calibration Disclaimers:**
   - Added `assessmentType: 'AI_SUPPORTED_ESTIMATE'` (or `'FIELD_VERIFIED'` when inspector-verified).
   - Added `calibratedProbability: null`.
   - Added `ordinalNatureNotice`:
     > *"Visual severity scores represent uncertain, ordinal AI observations—not calibrated probabilities, physical metric measurements, or field-verified findings."*

### C. Visual Evidence Extractor (`visualExtractor.js`)
- Explicitly set `calibratedProbability: null` on the returned visual evidence representation, documenting that subjective model confidence is not a calibrated probability.

### D. Presentation & User Experience (`TrackComplaint.jsx`, `AdminIncidentDetail.jsx`, `AuthorityIncidentDetail.jsx`, `helpers.js`)
- Exported `getAssessmentType(record)` and `getAssessmentTypeLabel(type, lang)` from `client/src/utils/helpers.js`.
- Citizen tracking and administrative detail views now display distinct badges:
  - **`Field-Verified`** (`फील्ड पडताळणी`): When confirmed on-site by a municipal engineer (`status === 'verified'` or `fieldVerified: true`).
  - **`AI Estimate`** (`एआय अंदाज`): When generated by the AI vision and late-fusion pipeline.
  - **`Legacy Estimate`** (`लेगसी अंदाज`): When originating from historical unverified records without Phase 2C provenance.
- Added visual subtitle to defect features: `(Qualitative Visual Estimate)` / `(गुणात्मक दृश्य अंदाज)`.

---

## 4. Dedicated Stage 4E Verification Test Battery

**Command:**
```bash
node server/scripts/testPhase4EVisualSeverity.mjs
```

**Results:** `19 / 19 passed (100%)`

```
Suite 1: No Usable Visual Scale Reference
  [PASS] 1.1: Missing photograph returns UNAVAILABLE with null score and anchor NONE
  [PASS] 1.2: Blurry image (isUsable: false) returns UNAVAILABLE without default scale
  [PASS] 1.3: Usable image with defect detected but NO anchor and NO scale token returns UNAVAILABLE (never defaults to MODERATE)

Suite 2: Missing or Contradictory Visual Anchors
  [PASS] 2.1: Contradictory anchors (tire + curbstone) resolve to anchor NONE without fabricating a primary anchor
  [PASS] 2.2: Negated anchor in observation ("no tire visible") resolves to anchor NONE

Suite 3: VLM Estimate Without Pixel-Level Measurement
  [PASS] 3.1: VLM scale token without anchor is flagged as VLM_UNANCHORED_ORDINAL_ESTIMATE with unanchored limitation
  [PASS] 3.2: External RVAG ratio with valid tire anchor provides anchored perspective bounding

Suite 4: Citizen Text Cannot Manufacture Visual Evidence
  [PASS] 4.1: Citizen text describing "massive crater" does NOT manufacture visual defect dimensions (D_dim remains UNAVAILABLE)
  [PASS] 4.2: Citizen text reporting "live wire" without visual observation does NOT manufacture visual acute hazard
  [PASS] 4.3: Citizen text reporting "collapse" without visual observation does NOT manufacture structural collapse

Suite 5: Category Labels Alone Cannot Establish Severity or Hazards
  [PASS] 5.1: Subcategory ELEC-WIRE with clean/benign imagery does NOT automatically award ACUTE_LETHAL_RISK
  [PASS] 5.2: Subcategory ROAD-POTH with benign footpath imagery does NOT automatically award CARRIAGEWAY_COLLISION

Suite 6: Genuine Zero and Null Remain Distinct
  [PASS] 6.1: defectDetected === false evaluates to NOT_APPLICABLE (score 0), NOT UNAVAILABLE (null)
  [PASS] 6.2: Unobserved defect scale evaluates to UNAVAILABLE (score null), NEVER fabricated zero

Suite 7: Subjective VLM Confidence vs Calibrated Probability
  [PASS] 7.1: visualExtractor explicitly sets calibratedProbability: null
  [PASS] 7.2: PhysicalSeverityEngine provenance sets calibratedProbability: null and documents ordinal nature

Suite 8: Field-Verified Evidence Distinction & Frontend Presentation
  [PASS] 8.1: Input with FIELD_VERIFIED evidence source sets provenance assessmentType to FIELD_VERIFIED
  [PASS] 8.2: helpers.getAssessmentType distinguishes FIELD_VERIFIED, LEGACY_ESTIMATE, AI_SUPPORTED_ESTIMATE, and UNASSESSED

Suite 9: Partial Assessment Strict Null Propagation
  [PASS] 9.1: When defectDimensions is UNAVAILABLE, overall physicalSeverity score is strictly null
```

---

## 5. Complete Repository Regression Battery (All 14 Test Suites)

Every test suite in `server/scripts/` was executed standalone via Node.js v24 ESM:

| # | Test Suite Filename | Focus / Domain | Passed | Failed | Total | Status |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: |
| 1 | `testPhase1.mjs` | PyTorch Vision Worker & Inference Latency | 29 | 0 | 29 | PASS |
| 2 | `testPhase2B.mjs` | Multimodal Evidence Pipeline & Late Fusion Engine | 53 | 0 | 53 | PASS |
| 3 | `testPhase2C1.mjs` | Physical Severity Engine & Three-State Semantics | 44 | 0 | 44 | PASS |
| 4 | `testPhase2Integration.mjs` | Operational Priority Engine & Municipal Routing | 73 | 0 | 73 | PASS |
| 5 | `testPhase32DeploymentSecurity.mjs` | JWT Secret Security, IP Spoofing & Citizen Secret Auth | 28 | 0 | 28 | PASS |
| 6 | `testPhase33SecurityClosure.mjs` | Officer Deactivation, Account Verification & CORS | 21 | 0 | 21 | PASS |
| 7 | `testPhase34FailClosedAuth.mjs` | Database Fail-Closed Auth & Role Sync | 21 | 0 | 21 | PASS |
| 8 | `testPhase3Integration.mjs` | 12-Step Complaint Lifecycle & Live DB Security | 57 | 0 | 57 | PASS |
| 9 | `testPhase3SecurityGate.mjs` | Production Security Gate & 5-Condition Dispatch | 40 | 0 | 40 | PASS |
| 10 | `testPhase4BLocalVisionFallback.mjs` | MobileNetV3 4-Class Null Defect Semantics | 52 | 0 | 52 | PASS |
| 11 | `testPhase4CScoreIntegrity.mjs` | Zero-Fabrication for Priority, Severity & Urgency | 55 | 0 | 55 | PASS |
| 12 | `testPhase4C2LegacyPresentation.mjs` | Legacy Provenance Detection & Clarification Presentation | 92 | 0 | 92 | PASS |
| 13 | `testPhase4DVoiceFallback.mjs` | Voice Processing Fallback Integrity & Zero Pothole Default | 37 | 0 | 37 | PASS |
| 14 | `testPhase4EVisualSeverity.mjs` | **Visual Severity Estimation Integrity & Scale Anchors** | 19 | 0 | 19 | PASS |
| **Total** | **All 14 Automated Test Suites** | **Certified Aggregate Repository Battery** | **621** | **0** | **621** | **100%** |

$$\text{Aggregate Test Count} = 29 + 53 + 44 + 73 + 28 + 21 + 21 + 57 + 40 + 52 + 55 + 92 + 37 + 19 = 621$$

---

## 6. Frontend Production Build Verification

**Command:**
```bash
npm --prefix client run build
```

**Terminal Output:**
```
vite v8.3.4 building client environment for production...
transforming...
✓ 2522 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                     1.78 kB │ gzip:   0.79 kB
dist/assets/index-B5q5iuiv.css    105.79 kB │ gzip:  20.97 kB
dist/assets/index-CHGuxnCr.js   1,338.25 kB │ gzip: 355.91 kB
✓ built in 1.55s
```
**Exit Code:** `0`  
**Duration:** `1.55s`  
**Errors:** `0`

---

## 7. Governance & Deployment Safeguards

- **Strict Constraint Adherence:** Zero database records deleted or modified; zero configuration changes; zero third-party packages installed; no git commit or git push executed.
- **Contract Compatibility:** All Mongoose schemas (`Complaint`, `Incident`), late-fusion contracts, and Phase 2C contracts remain fully backward compatible.
