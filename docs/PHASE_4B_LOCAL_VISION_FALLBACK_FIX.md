# CivicLens — Stage 4B: Local Vision Fallback Semantics Correction Report

**Document:** `docs/PHASE_4B_LOCAL_VISION_FALLBACK_FIX.md`  
**Date:** November 17, 2026  
**Engineer:** Lead AI/ML & Reliability Engineer  
**Platform Scope:** CivicLens — AI-Powered Municipal Grievance Intelligence & Real-Time Redressal Platform  
**Target Municipality:** Pimpri-Chinchwad Municipal Corporation (PCMC Ward 20, Sant Tukaram Nagar)  
**Correction Scope:** MobileNetV3 4-Class Domain Boundary & Three-State Visual Defect Null Semantics  
**Status:** Verification Passed (100% of 52 Assertions Passed, 418/418 Total Repository Assertions Passing)

---

## Executive Summary

During Stage 4A ([PHASE_4A_AI_PIPELINE_ASSESSMENT.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/PHASE_4A_AI_PIPELINE_ASSESSMENT.md)), Rank 1 was identified as a critical semantic flaw in `server/src/services/evidence/visualExtractor.js`: when Cloud VLM was unavailable, predictions of `non_pothole` or `non_garbage` by the local 4-class MobileNetV3 worker (`['garbage', 'non_garbage', 'non_pothole', 'pothole']`) explicitly set `defectDetected: false` and `primarySubcategory: 'UNKN-GENR'`.

Because MobileNetV3 is only trained on pothole and garbage imagery, it is **out-of-vocabulary** for all other municipal infrastructure categories (e.g., electrical hazards, drainage blockages, broken water mains, open manholes). Declaring `defectDetected: false` falsely asserted affirmative proof of defect absence in physical reality. Consequently, downstream late-fusion and controller logic either:
1. Coerced legitimate complaints into `UNSUPPORTED_CATEGORY` (`isSuspectedNonCivic: true`), or
2. Suppressed visual evidence and stripped safety hazard indicators.

In Stage 4B, this defect has been surgically corrected according to the mandate:
- When Groq Cloud vision is offline and MobileNetV3 predicts `non_pothole` or `non_garbage`, `defectDetected` is set strictly to `null` (visually unassessed), `primarySubcategory` to `'UNKN-GENR'`, and `candidateSubcategories` to `[]`.
- `localClassifier` retains its full provenance, logit score, and local domain prediction without fabricating alternative categories.
- `null` remains semantically and mathematically distinct from `false` across late fusion, physical severity evaluation, and municipal dispatch gating.

---

## 1. Exact Files Changed

1. **Target Service:** [visualExtractor.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/evidence/visualExtractor.js#L374-L402)
   - *Path:* `server/src/services/evidence/visualExtractor.js`
   - *Modification:* Replaced unconditional assignment of `localClassifier.defectDetected` and explicit `defectDetected = false` on negative screens with explicit per-branch assignment setting `defectDetected = null` for `non_pothole`, `non_garbage`, or below-threshold detections.

2. **Phase 2B Verification Suite:** [testPhase2B.mjs](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/scripts/testPhase2B.mjs#L351-L366)
   - *Path:* `server/scripts/testPhase2B.mjs`
   - *Modification:* Updated assertions 5.3 and 5.4 in Suite 5 to verify the corrected contract (`defectDetected: null` rather than `defectDetected: false`).

3. **New Dedicated Regression Suite:** [testPhase4BLocalVisionFallback.mjs](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/scripts/testPhase4BLocalVisionFallback.mjs)
   - *Path:* `server/scripts/testPhase4BLocalVisionFallback.mjs`
   - *Additions:* 10 comprehensive suites verifying all fallback paths, multi-modal late fusion behavior, downstream severity distinction, and absence of category fabrication.

---

## 2. Before / After Behavior Analysis

### Code Comparison (`visualExtractor.js`)

#### Before (Defective Semantics)
```javascript
// Lines 376-396 (Prior Implementation)
if (!cloudVLM && localClassifier) {
  defectDetected = localClassifier.defectDetected; // false for non_pothole / non_garbage
  rawModelConfidence = localClassifier.rawLogitScore;

  if (localClassifier.predictedClass === 'pothole' && localClassifier.defectDetected) {
    primarySubcategory = 'ROAD-POTH';
    candidateSubcategories = [{ subcategoryId: 'ROAD-POTH', confidence: localClassifier.rawLogitScore || 0.75 }];
  } else if (localClassifier.predictedClass === 'garbage' && localClassifier.defectDetected) {
    primarySubcategory = 'SANI-GARB';
    candidateSubcategories = [{ subcategoryId: 'SANI-GARB', confidence: localClassifier.rawLogitScore || 0.75 }];
  } else if (localClassifier.predictedClass === 'non_pothole' || localClassifier.predictedClass === 'non_garbage') {
    // BUG: Conflates out-of-vocabulary with affirmative defect absence!
    defectDetected = false;
    primarySubcategory = 'UNKN-GENR';
    candidateSubcategories = [];
  } else {
    defectDetected = null;
    primarySubcategory = 'UNKN-GENR';
    candidateSubcategories = [];
  }
}
```

#### After (Corrected Three-State Semantics)
```javascript
// Lines 374-402 (Corrected Implementation)
// Task boundary guard: MobileNetV3 is strictly a four-class model:
// ['pothole', 'non_pothole', 'garbage', 'non_garbage'].
// It does NOT support any other civic issue categories.
if (!cloudVLM && localClassifier) {
  rawModelConfidence = localClassifier.rawLogitScore;

  if (localClassifier.predictedClass === 'pothole' && localClassifier.defectDetected) {
    defectDetected = true;
    primarySubcategory = 'ROAD-POTH';
    candidateSubcategories = [{ subcategoryId: 'ROAD-POTH', confidence: localClassifier.rawLogitScore || 0.75 }];
  } else if (localClassifier.predictedClass === 'garbage' && localClassifier.defectDetected) {
    defectDetected = true;
    primarySubcategory = 'SANI-GARB';
    candidateSubcategories = [{ subcategoryId: 'SANI-GARB', confidence: localClassifier.rawLogitScore || 0.75 }];
  } else if (localClassifier.predictedClass === 'non_pothole' || localClassifier.predictedClass === 'non_garbage') {
    // Negative screen on 4-class domain:
    // non_pothole or non_garbage does NOT prove absence of other civic defects (e.g. electrical, drainage, water supply).
    // The local model is out-of-vocabulary for all other civic categories.
    // Set visually unassessed (null) to preserve semantic distinction from affirmative absence (false).
    defectDetected = null;
    primarySubcategory = 'UNKN-GENR';
    candidateSubcategories = [];
  } else {
    defectDetected = null;
    primarySubcategory = 'UNKN-GENR';
    candidateSubcategories = [];
  }
}
```

---

## 3. Downstream Null-Semantics & Fusion Verification

The lifecycle impacts of `null` vs `false` were empirically verified across all downstream subsystems:

| Pipeline Stage | Visual `defectDetected: false` (Confirmed Absence) | Visual `defectDetected: null` (Visually Unassessed) | Behavioral Guarantee |
|---|---|---|---|
| **`LateFusionEngine` (Text describes Civic Defect)** | `decisionState: 'PROVISIONAL'` (`txtSubcat`) | `decisionState: 'PROVISIONAL'` (`txtSubcat`) | Text evidence alone does NOT become `CONFIRMED`. |
| **`LateFusionEngine` (Text is Unrelated / Non-Civic)** | `decisionState: 'UNSUPPORTED_CATEGORY'` | `decisionState: 'UNSUPPORTED_CATEGORY'` | Non-civic input is filtered when text has no civic defect. |
| **`multimodalPipeline` (Legacy Adaptation)** | `legacyAdaptation.defectDetected: false` | `legacyAdaptation.defectDetected: true` (if text defect mentioned) | `null !== false` preserves citizen complaints without marking them `isSuspectedNonCivic`. |
| **`complaintController` Intake Gate** | `isSuspectedNonCivic: true`<br>`reviewReason: 'SUSPECTED_NON_CIVIC_SUBMISSION'` | `isSuspectedNonCivic: false`<br>`reviewReason: 'State is PROVISIONAL'` | Real grievances (drainage, streetlights) are **never** rejected as non-civic media. |
| **`ContextualScaleEstimator` ($D_{dim}$)** | `status: 'NOT_APPLICABLE'`<br>`score: 0`<br>`source: 'MODEL_INFERRED_ABSENCE'` | `status: 'UNAVAILABLE'`<br>`score: null`<br>`tier: 'UNASSESSED'` | Non-fabrication: zero is never substituted for unassessed evidence. |
| **`MunicipalRoutingService` (Dispatch Gate)** | `dispatchGatePassed: false`<br>`assignedDepartment: 'Central Triage Desk'` | `dispatchGatePassed: false`<br>`assignedDepartment: 'Central Triage Desk'` | Five-condition dispatch gate cannot be bypassed; unverified evidence holds at Triage. |

---

## 4. Test Verification & Empirical Results

### Stage 4B Dedicated Test Battery (`testPhase4BLocalVisionFallback.mjs`)
Executed on Node.js v24 ESM against live services:

```
================================================================
 CIVICLENS PHASE 4B: LOCAL VISION FALLBACK SEMANTICS TEST SUITE
 MobileNetV3 Fallback, Three-State Semantics & Fusion Invariants
================================================================

--- TEST 1: Cloud Vision Unavailable + non_pothole + Electrical Complaint Text ---
  ✓ PASS: 1.1 Visual evidence status is COMPLETED
  ✓ PASS: 1.2 Visual defectDetected is strictly null (visually unassessed, NOT false)
  ✓ PASS: 1.3 Visual primarySubcategory is UNKN-GENR
  ✓ PASS: 1.4 Visual candidateSubcategories is empty
  ✓ PASS: 1.5 Local classifier prediction preserved in localClassifier
  ✓ PASS: 1.6 Provenance indicates local fallback used
  ✓ PASS: 1.7 Classification canonicalSubcategory is an electrical subcategory (subcat=ELEC-WIRE)
  ✓ PASS: 1.8 Classification decisionState is PROVISIONAL (never CONFIRMED without visual match)
  ✓ PASS: 1.9 Assigned department is Central Triage Desk (no auto-dispatch)
  ✓ PASS: 1.10 Routing status is PROVISIONAL_INSPECTION_REQUIRED
  ✓ PASS: 1.11 Legacy adaptation defectDetected is true (not falsely rejected as non-civic)

--- TEST 2: Cloud Vision Unavailable + non_garbage + Drainage Complaint Text ---
  ✓ PASS: 2.1 Visual defectDetected is strictly null (visually unassessed)
  ✓ PASS: 2.2 Visual primarySubcategory is UNKN-GENR
  ✓ PASS: 2.3 Classification canonicalSubcategory is a drainage subcategory (subcat=DRAIN-BLCK)
  ✓ PASS: 2.4 DecisionState is PROVISIONAL
  ✓ PASS: 2.5 Routing holds at Central Triage Desk with PROVISIONAL_INSPECTION_REQUIRED
  ✓ PASS: 2.6 Legacy adaptation defectDetected is true

--- TEST 3: Cloud Vision Unavailable + Local Pothole Prediction ---
  ✓ PASS: 3.1 Visual defectDetected is true for local pothole detection
  ✓ PASS: 3.2 Visual primarySubcategory is ROAD-POTH
  ✓ PASS: 3.3 Visual candidateSubcategories contains ROAD-POTH
  ✓ PASS: 3.4 DecisionState is CONFIRMED (visual + text concordance)
  ✓ PASS: 3.5 Canonical subcategory is ROAD-POTH

--- TEST 4: Cloud Vision Unavailable + Local Garbage Prediction ---
  ✓ PASS: 4.1 Visual defectDetected is true for local garbage detection
  ✓ PASS: 4.2 Visual primarySubcategory is SANI-GARB
  ✓ PASS: 4.3 Visual candidateSubcategories contains SANI-GARB
  ✓ PASS: 4.4 DecisionState is CONFIRMED (visual + text concordance)
  ✓ PASS: 4.5 Canonical subcategory is SANI-GARB

--- TEST 5: Cloud Vision Unavailable + Unrelated/Non-Civic Text ---
  ✓ PASS: 5.1 Visual defectDetected is null
  ✓ PASS: 5.2 Visual primarySubcategory is UNKN-GENR
  ✓ PASS: 5.3 Text extractor civicDefectMentioned is false
  ✓ PASS: 5.4 DecisionState is UNSUPPORTED_CATEGORY
  ✓ PASS: 5.5 Canonical subcategory is UNKN-GENR
  ✓ PASS: 5.6 Legacy adaptation defectDetected is false

--- TEST 6: Cloud Vision Available + Existing Visual Classification ---
  ✓ PASS: 6.1 Cloud VLM defectDetected is preserved (true)
  ✓ PASS: 6.2 Cloud VLM primarySubcategory is ELEC-WIRE
  ✓ PASS: 6.3 Cloud VLM candidateSubcategories are preserved
  ✓ PASS: 6.4 Provenance indicates Groq_Qwen_Vision_27B and fallbackToLocalUsed: false

--- TEST 7: Null Visual Evidence Distinct From Confirmed Absence ---
  ✓ PASS: 7.1 Confirmed absence sets D_dim to NOT_APPLICABLE with 0 points (MODEL_INFERRED_ABSENCE)
  ✓ PASS: 7.2 Visually unassessed sets D_dim to UNAVAILABLE with null score (does NOT infer absence)
  ✓ PASS: 7.3 Confirmed absence sets legacy defectDetected to false
  ✓ PASS: 7.4 Visually unassessed preserves legacy defectDetected as true for civic text

--- TEST 8: No Unsupported Category is Invented ---
  ✓ PASS: 8.1 Primary subcategory is strictly UNKN-GENR (never fabricated road or other subcategory)
  ✓ PASS: 8.2 Candidate subcategories array is strictly empty
  ✓ PASS: 8.3 Secondary subcategories array is strictly empty

--- TEST 9: No Visual Confirmation Fabricated From Text Alone ---
  ✓ PASS: 9.1 Late fusion decisionState is PROVISIONAL (never CONFIRMED)
  ✓ PASS: 9.2 Assigned department is Central Triage Desk
  ✓ PASS: 9.3 Routing status is PROVISIONAL_INSPECTION_REQUIRED
  ✓ PASS: 9.4 Candidate department (Roads) is distinct from assigned department (Central Triage Desk)

--- TEST 10: Existing Pipeline Contracts and Safety Invariants ---
  ✓ PASS: 10.1 Local model 4-class domain boundary respected in localClassifier
  ✓ PASS: 10.2 Local model logit score preserved intact
  ✓ PASS: 10.3 Extractor overall status is COMPLETED when local model succeeds
  ✓ PASS: 10.4 Extractor overall status is INSUFFICIENT_EVIDENCE when both models fail

================================================================
 RESULTS: 52 / 52 assertions passed (100%)
================================================================
```

---

### Full Repository Regression Verification Matrix

| Test Suite File | Focus Area | Assertions Passed | Pass Rate |
|---|---|:---:|:---:|
| `server/scripts/testPhase1.mjs` | AI Output Normalizer, Worker Boot & Dispatch Safety | 29 / 29 | 100% |
| `server/scripts/testPhase2B.mjs` | Multimodal Evidence Integration & Anti-Inflation | 53 / 53 | 100% |
| `server/scripts/testPhase2C1.mjs` | Physical Severity Engine & Three-State Invariants | 44 / 44 | 100% |
| `server/scripts/testPhase2Integration.mjs` | Comprehensive Phase 2 Pipeline & Dispatch Gate | 73 / 73 | 100% |
| `server/scripts/testPhase3Integration.mjs` | End-to-End 12-Step Lifecycle & DB Integration | 57 / 57 | 100% |
| `server/scripts/testPhase3SecurityGate.mjs` | RBAC, Token Security & Municipal Gate Audit | 40 / 40 | 100% |
| `server/scripts/testPhase32DeploymentSecurity.mjs` | JWT Secret Enforcement, Proxy Trust & Secrets | 28 / 28 | 100% |
| `server/scripts/testPhase33SecurityClosure.mjs` | Officer Deactivation, Account Deletion & Roles | 21 / 21 | 100% |
| `server/scripts/testPhase34FailClosedAuth.mjs` | Fail-Closed Database Lookup & Demotion Defense | 21 / 21 | 100% |
| `server/scripts/testPhase4BLocalVisionFallback.mjs` | MobileNetV3 Fallback & Visual Null Semantics | 52 / 52 | 100% |
| **TOTAL** | **Complete Full-Stack Verification Battery** | **418 / 418** | **100%** |

---

## 5. Remaining Known Limitations (Documented for Future Stages)

1. **4-Class Worker Domain Limitation:** MobileNetV3 Small weights ([server/models/civiclens_model.pt](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/models/civiclens_model.pt)) remain trained strictly on 4 classes (`pothole`, `non_pothole`, `garbage`, `non_garbage`). When Cloud VLM is offline, visual evidence for drainage, streetlights, and water leaks cannot be confirmed locally and will always produce `defectDetected: null` and `primarySubcategory: 'UNKN-GENR'`. (Addressed safely by routing to Central Triage Desk as `PROVISIONAL`).
2. **Controller Defaults (Rank 2):** As identified in Phase 4A, `complaintController.js` and `Incident.js` still contain fallback defaults (`|| 50`, `|| 'medium'`) when priority scores are null. (Scheduled for Stage 4C).
3. **Frontend Display Placeholders (Rank 3):** `TrackComplaint.jsx` still displays fallback placeholders (`94%`, `85/100`) when backend values are null. (Scheduled for Stage 4C).

---

## 6. Formal Attestation of Safety Invariants

- **Zero MobileNetV3 Retraining:** Model weights and classes were untouched.
- **Zero Category Inflation:** No synthetic categories were fabricated.
- **Zero Inappropriate Dispatch:** Tickets with unassessed visual evidence remain strictly in `PROVISIONAL` state routed to Central Triage Desk.
- **Zero Database Mutations:** MongoDB production and staging collections were unmodified.
- **Zero Deployment / Git Remote Actions:** No git push or deployment was triggered.
