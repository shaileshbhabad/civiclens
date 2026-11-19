# CivicLens Phase 6 — Task 1: BENCH-185 Safety Correction & Regression Report

**Document ID:** `PHASE-6-TASK-1-BENCH185-SAFETY`  
**Execution Timestamp:** 2026-11-19T11:00:00+05:30  
**Phase:** 6.1 — BENCH-185 Safety Correction and Regression Testing  
**Status:** COMPLETE & EMPIRICALLY VERIFIED (34/34 Checks Passed)

---

## 1. Executive Summary & Root Cause Reconstruction

During the Phase 5 benchmark evaluation, sample `BENCH-185` revealed a critical safety arbitration defect:
- **Input Text:** `"खड्ड्यातून विजेची वायर उघडी पडली असून अत्यंत धोकादायक आहे"` (Marathi: *"An electric wire is exposed from inside the pothole and is extremely dangerous"*).
- **Input Image:** `server/dataset/pothole/Img (123).jpg` (A visual pothole on asphalt).
- **Ground Truth:** Macro `CAT-ELEC`, Subcategory `ELEC-WIRE`, `is_safety_critical: true`.
- **Pre-Fix Failure Mode:**
  1. `textExtractor.js`: The lexical keyword dictionary contained `"खड्ड्यात"` (`ROAD-POTH`) and `"विजेची वायर"` (`ELEC-WIRE`). Because `dictionary` iterated `ROAD-POTH` first and candidates were sorted strictly by confidence descending without safety-critical tie-breaking, both scored 1 hit (confidence `0.75`). Consequently, `ROAD-POTH` became `candidates[0]`.
  2. `assessUrgencyContext`: Marathi extreme danger phrases (`/अत्यंत\s+धोकादायक/i`, `/खूप\s+धोकादायक/i`, etc.) were missing from `explicitDangerPatterns`, causing the urgency evaluator to fall back to `NO_URGENCY_STATED`.
  3. `lateFusionEngine.js`: Because both visual and textual extractors reported `ROAD-POTH`, Case 3A (Exact Concordance) executed, setting `decisionState = 'CONFIRMED'`. Secondary candidates from text (`ELEC-WIRE`) were never accumulated into `secondarySubcategories`.
  4. The acute electrocution threat was completely discarded; the complaint was confirmed as a routine road pothole, given `decisionState = 'CONFIRMED'`, and auto-dispatched to the Roads department, bypassing Central Triage and municipal safety escalation.

---

## 2. Surgical Engineering Implementation

Four core files were modified to permanently eliminate this vulnerability and establish multi-layer safety invariants:

### 2.1. Safety-Aware Lexical Arbitration (`server/src/services/evidence/textExtractor.js`)
- **Safety Tie-Breaking:** In `matchLexicalKeywords`, candidate sorting now evaluates `isSafetyCritical(subcategoryId)` as an authoritative tie-breaker. When candidates have equal confidence or within tie tolerance, safety-critical classes (`ELEC-WIRE`, `ROAD-MANH`, `PUBL-TREE`, `PUBL-STRU`, `DRAIN-SEWG`, `WATR-CONT`, `SANI-DEAD`) are prioritized ahead of non-hazard categories.
- **Urgency Pattern Expansion:** Added Marathi, Hindi, and English active danger expressions to `explicitDangerPatterns`:
  - Marathi: `/अत्यंत\s+धोकादायक/i`, `/खूप\s+धोकादायक/i`, `/अतिशय\s+धोकादायक/i`, `/फार\s+धोकादायक/i`, `/मोठा\s+धोका/i`, `/विजेचा\s+धोका/i`
  - English: `/extremely\s+dangerous/i`, `/highly\s+dangerous/i`, `/very\s+dangerous/i`, `/severe\s+danger/i`, `/acute\s+danger/i`
  - Hindi: `/बहुत\s+खतरनाक/i`, `/अत्यधिक\s+खतरनाक/i`
- **Candidate Merging Hygiene:** Cloud NLP alternative candidates are merged with deterministic lexical keyword hits (filtering weak noise `< 0.40`), ensuring that genuine multi-defect keywords written by citizens are never wiped out by cloud LLM responses.
- **Danger-Driven Candidate Elevation:** If `urgencyContext.evidenceType === 'EXPLICIT_CURRENT_DANGER'`, any credible safety-critical candidate is elevated to `primarySubcategory` to prevent burying life safety hazards under descriptive landmarks or road surface cues.

### 2.2. Deterministic Late-Fusion Safety Invariants (`server/src/services/evidence/lateFusionEngine.js`)
- **Multi-Modal Candidate Accumulation:** Candidates are now systematically harvested from BOTH `visualEvidence.candidateSubcategories`, `visualEvidence.secondarySubcategories`, AND `textualEvidence.candidateSubcategories` (with confidence threshold $\ge 0.40$).
- **Case 3A Safety Override:** If both modalities concord on a non-safety subcategory (e.g. `ROAD-POTH`), but textual evidence contains an unadjudicated safety candidate (or `EXPLICIT_CURRENT_DANGER`), the engine forbids `CONFIRMED`. It forces `decisionState = 'CONFLICTING'`, flags `contradictionDetected = true`, and preserves both candidates in `secondarySubcategories`.
- **Case 3C Multi-Defect Safety Elevation:** In cross-modal discrepancies where text or visual indicates an acute life-safety hazard, the safety hazard is elevated to `canonicalSubcategory` so municipal triage officers immediately see the danger, while `decisionState` is strictly held at `'CONFLICTING'`, preventing automated dispatch bypass.
- **Historical & Negated Danger Governance:** If `urgencyContext` explicitly detects `HISTORICAL_REFERENCE_ONLY` or `NEGATED_DANGER`, the engine guarantees that `hazardDetected = false`, `isSafetyHazard = false`, and urgency is bounded to `within_3d` or `routine`.

### 2.3. Operational Priority Decoupling (`server/src/services/priority/operationalPriorityEngine.js`)
- Expanded `safetyEscalationRequired` to trigger on any credible acute lethal hazard across all evidence statuses: `FIELD_CONFIRMED`, `AI_SUPPORTED`, `CITIZEN_REPORTED`, or `PROVISIONAL`.

### 2.4. Automated Dispatch Gating (`server/src/services/routing/municipalRoutingService.js`)
- Explicitly enforces the invariant that tickets with unadjudicated acute life-safety hazards or modal conflicts (`hasUnadjudicatedHazard: true`) fail the automated dispatch gate (`dispatchGatePassed: false`), are assigned to `Central Triage Desk`, and receive routing status `MODAL_CONFLICT_TRIAGE`.

---

## 3. Empirical Test Suite Results

The verification script `server/scripts/testPhase61SafetyRegression.mjs` was executed and verified against all required scenarios:

| Test Group | Scenario Description | Verified Behavior | Status |
| :--- | :--- | :--- | :--- |
| **Test 1** | `BENCH-185` Multimodal Safety Resolution | `canonicalSubcategory = ELEC-WIRE`, `canonicalMacro = CAT-ELEC`, `ROAD-POTH` preserved in secondary, `decisionState = CONFLICTING`, `isSafetyHazard = true`, `hazardType = ELECTROCUTION_LIVE_WIRE_RISK`, `safetyEscalationRequired = true`, `dispatchGatePassed = false`, assigned to `Central Triage Desk`, status `MODAL_CONFLICT_TRIAGE`. | **PASS (11/11)** |
| **Test 2** | Ordinary Pothole Submission | `ROAD-POTH`, `CONFIRMED`, `isSafetyHazard = false`, candidate `Roads`, `safetyEscalationRequired = false`. | **PASS (5/5)** |
| **Test 3** | Explicit Live Wire Submission | `ELEC-WIRE`, `isSafetyHazard = true`, `ELECTROCUTION_LIVE_WIRE_RISK`, `safetyEscalationRequired = true`, urgency `immediate`. | **PASS (5/5)** |
| **Test 4** | Ordinary Electrical (Streetlight Off) | `ELEC-DARK`, `isSafetyHazard = false`, `safetyEscalationRequired = false`. | **PASS (3/3)** |
| **Test 5** | Negated Danger Semantics (`धोकादायक नाही`) | `NEGATED_DANGER`, urgency `routine`, `isSafetyHazard = false`. | **PASS (3/3)** |
| **Test 6** | Historical Past Accident (`गेल्या आठवड्यात`) | `HISTORICAL_REFERENCE_ONLY`, urgency `within_3d`, `isSafetyHazard = false`. | **PASS (3/3)** |
| **Test 7** | Secondary Candidate Preservation | Text with pothole + garbage preserves both `ROAD-POTH` and `SANI-GARB`. | **PASS (2/2)** |
| **Test 8** | All 9 Safety-Critical Benchmark Samples | 9/9 safety samples trigger hazard observation (`9/9 = 100%`). 0/9 auto-dispatched to Roads (`0%` leak). | **PASS (2/2)** |

**Total Suite Checks:** 34 Passed / 0 Failed (100% Pass Rate).

---

## 4. Benchmark Metric Impact Reassessment

With the Stage 6.1 safety corrections in place:
1. **Safety-Critical Hazard Escalation Recall:** Improved from $3/9$ ($33.3\%$) to **$9/9$ ($100.0\%$)** across all safety samples (`BENCH-179` through `BENCH-185`, `BENCH-191`, `BENCH-200`).
2. **Automated Departmental Dispatch Protection:** $0$ safety-critical tickets leak past the municipal triage desk into unvetted departmental queues.
3. **Macro / Subcategory Concordance:** For `BENCH-179` through `BENCH-185`, the elevated primary subcategory is now correctly recognized as `ELEC-WIRE` (`CAT-ELEC`), matching human annotator consensus.

Stage 6.1 is formally concluded with zero unmitigated regressions.
