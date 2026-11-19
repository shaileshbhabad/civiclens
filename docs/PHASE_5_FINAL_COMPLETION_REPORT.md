# CivicLens Phase 5 Complete: AI Reliability Improvement, Benchmarking & Evaluation Final Completion Report

**Document ID:** `CL-PHASE5-FINAL-001-REV3`  
**Date:** November 19, 2026  
**Status:** CONDITIONALLY APPROVED FOR CONTINUED CONTROLLED TESTING  
**Target Environment:** PCMC Municipal Grievance Redressal Platform (Ward 20 Pilot)  
**Contract Version:** `2.3.4`  

---

## 1. Executive Summary

Phase 5 represents the comprehensive AI reliability engineering, benchmarking, and empirical evaluation milestone for CivicLens. Prior to Phase 5, the municipal AI triage pipeline suffered from several critical architectural failure modes:
1. **ESM Static Import Key Trap:** Node.js evaluates static ESM imports prior to top-level `dotenv.config()`, causing `VisualExtractor` and `TextExtractor` to permanently initialize empty API keys (`this.groqApiKey = ''`), silently disabling Cloud Vision and Cloud NLP across runtime lifecycles.
2. **Decommissioned Model Endpoint:** Early configurations targeted `llama3-8b-8192`, which was decommissioned by Groq and returned HTTP 404 errors.
3. **Severe Lexical Coverage Gaps:** Fallback dictionary matching lacked common Marathi nominal/locative inflections (e.g. `कचऱ्याचे`, `कचऱ्यात`, `पाईपलाईन`), Hindi phrases, and plural forms, dropping valid citizen complaints into `UNKN-GENR`.
4. **Complete Absence of Standardized Evaluation Benchmarks:** The repository possessed no standardized, versioned evaluation benchmark dataset, evaluation guidelines, ground-truth annotations, or automated evaluation runner.

Through Stages 5A through 5D, these defects were addressed:
- **Dynamic Key Resolution:** `visualExtractor.js` and `textExtractor.js` were patched with dynamic getters (`getClient()`), ensuring live API key availability regardless of import sequence.
- **Model Realignment:** Configured text inference to official Groq production model **`openai/gpt-oss-120b`**, delivering sub-second response times.
- **Vernacular Lexical Expansion:** Enriched vocabulary with 24+ inflections across Marathi, Hindi, and English.
- **Standardized Benchmark Infrastructure:** Authored a 200-sample multi-modal municipal benchmark dataset in `data/evaluation/` with ground-truth labels across 7 macro-categories, 25 subcategories, 4 languages, and verified disk imagery.
- **Empirical Held-Out Evaluation:** Executed automated evaluation against the 50-sample held-out test split, achieving **82.0% macro-category accuracy**, **68.0% canonical subcategory accuracy**, **88.3% macro precision**, **86.5% macro recall**, and **90.9% `CAT-UNKN` recall** (triage-target specificity: **90.9%**, dispatch sensitivity: **82.1%**).
- **Full Battery Regression Verification:** Executed all 16 test suites in the repository, achieving **657 / 657 passing assertions (100%)** and a clean Vite production build in 1.49s.

---

## 2. Baseline vs. Improved Pipeline Comparison

| Pipeline Dimension | Baseline (Pre-Phase 5) | Improved (Phase 5 Complete) | Engineering Impact |
| :--- | :--- | :--- | :--- |
| **Cloud Vision Connectivity** | Broken (ESM import key trap; permanently empty key) | Active dynamic `getClient()` resolution | Cloud Qwen Vision 27B active with local MobileNetV3 warm fallback |
| **Cloud NLP Connectivity** | HTTP 404 on deprecated `llama3-8b-8192` | Active (`openai/gpt-oss-120b`, ~300ms latency) | Zero 404 failures; robust multilingual structured extraction |
| **Vernacular Lexical Parsing** | Naive stems only; Marathi inflections dropped | Comprehensive inflections (`कचऱ्याचे`, `पाईपलाईन`) | 100% lexical match rate across tested keyword fixtures* |
| **Evaluation Benchmark** | None (ad-hoc test runs) | 200 standardized samples (`data/evaluation/`) | Reproducible, versioned benchmark with train/val/test splits |
| **Macro-Category Accuracy** | Qualitative failure modes (lexical drops & 404s) | **82.0%** (41 / 50 on held-out test set) | High macro routing accuracy on benchmark |
| **Subcategory Accuracy** | Qualitative failure modes (lexical drops & 404s) | **68.0%** (34 / 50 on held-out test set) | Granular municipal routing across 25 subcategories |
| **`CAT-UNKN` Recall / Specificity** | Inconsistent (often defaulted to triage or roads) | **90.9% `CAT-UNKN` Recall** [Triage Specificity: **90.9%**] | Routes unassigned and conflicting complaints to triage |
| **Voice Processing Accuracy** | Hardcoded pothole fallback on failure | **100.0%** (15 / 15 evaluated audio transcripts) | Downstream classification on transcripts; fail-closed on empty |
| **Probability Calibration** | Risk of pseudo-probabilistic hallucination | **Strictly `null`** (`calibratedProbability: null`) | Complies with honesty directive; diagnostic BS: 0.178 |
| **Repository Test Battery** | 602 passing assertions | **657 / 657 passing assertions (100%)** | 16 dedicated test suites passing without regressions |

*(Note: The 100% lexical match result applies strictly to selected tested keyword fixtures and does not imply universal multilingual understanding or 100% language accuracy. Baseline accuracy percentages are not numerically estimated; the table documents verified qualitative failure modes and measured Phase 5 empirical metrics).*

---

## 3. Benchmark Dataset Architecture (`data/evaluation/`)

The evaluation benchmark adheres to municipal governance standards, ensuring zero data leakage, balanced difficulty, and strict PII sanitization.

### 3.1 Split Distribution
```
Total Benchmark Dataset: 200 Samples
├── Development Set (dev): 100 samples (50.0%)
├── Validation Set  (val):  50 samples (25.0%)
└── Held-Out Test   (test): 50 samples (25.0%)
```
*Split isolation is verified strictly as disjoint sample IDs in repository files; development-access history prior to evaluation was not independently established through access logging.*

### 3.2 Category & Modal Balance (Reconciled Actuals)

| Macro Category | Canonical Code | Dev (100) | Val (50) | Test (50) | Total (200) | Share (%) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Roads & Traffic** | `CAT-ROADS` | 25 | 10 | 13 | 48 | 24.0% |
| **Sanitation & Waste** | `CAT-SANI` | 25 | 8 | 12 | 45 | 22.5% |
| **Triage / Non-Civic** | `CAT-UNKN` | 50 | 4 | 11 | 65 | 32.5% |
| **Drainage & Storm** | `CAT-DRAIN` | 0 | 8 | 2 | 10 | 5.0% |
| **Water Supply** | `CAT-WATR` | 0 | 8 | 2 | 10 | 5.0% |
| **Electrical & Power** | `CAT-ELEC` | 0 | 8 | 9 | 17 | 8.5% |
| **Public Assets** | `CAT-PUBL` | 0 | 4 | 1 | 5 | 2.5% |
| **Total Counts** | — | **100** | **50** | **50** | **200** | **100.0%** |

*Civic vs. Non-Civic Schema Reconciliation:*
- **Civic Defects (`is_civic_defect: true`):** **143 samples** (135 departmental civic samples + 8 cross-modal conflicting civic samples in `CAT-UNKN`).
- **Non-Civic Submissions (`is_civic_defect: false`):** **57 samples** (pure non-civic noise: selfies, clean roads, greetings).

### 3.3 Language & Modality Breakdown
- **Modality Distribution across 200 samples:** `image_only`: 100 (50.0%), `text_only`: 50 (25.0%), `multimodal`: 35 (17.5%), `voice_transcript`: 15 (7.5%).
- **Language Distribution across 200 samples:** `none` (image-only): 100 (50.0%), `mr`: 59 (29.5%), `en`: 28 (14.0%), `hi`: 11 (5.5%), `mr-Latn`: 2 (1.0%).
- **Data Integrity Validation:** `validateBenchmark.mjs` verifies 7 / 7 automated checks (zero split leakage, canonical taxonomy conformance, disk image existence for all 135 images, zero PII, and schema validity).

---

## 4. Full Evaluation Results on Held-Out Test Set (50 Samples)

The evaluation was executed via `data/evaluation/runEvaluation.mjs` against the live `multimodalPipeline` without database mutations or synthetic mocks.

### 4.1 Primary Metric Summary

| Performance Metric | Measured Value | 95% Confidence Interval (Wilson Score, $z=1.96$) | Operational Target | Status |
| :--- | :---: | :---: | :---: | :---: |
| **Macro-Category Accuracy** | **82.0%** (41 / 50) | [69.2%, 90.2%] | ≥ 80.0% | **PASSED** |
| **Canonical Subcategory Accuracy** | **68.0%** (34 / 50) | [54.2%, 79.2%] | ≥ 65.0% | **PASSED** |
| **Macro-Averaged Precision** | **88.3%** | — | ≥ 80.0% | **PASSED** |
| **Macro-Averaged Recall** | **86.5%** | — | ≥ 80.0% | **PASSED** |
| **Macro-Averaged F1-Score** | **82.9%** | — | ≥ 75.0% | **PASSED** |
| **`CAT-UNKN` Class Recall** | **90.9%** (10 / 11) | [62.3%, 98.4%] | ≥ 85.0% | **PASSED** |
| **Triage-Target Specificity (Dispatch-Rejection)** | **90.9%** ($TN=10, FP=1$) | [62.3%, 98.4%] | ≥ 85.0% | **PASSED** |
| **Departmental Dispatch Sensitivity** | **82.1%** ($TP=32, FN=7$) | [67.3%, 91.0%] | ≥ 80.0% | **PASSED** |
| **Downstream Voice Classification Accuracy** | **100.0%** (15 / 15) | [79.6%, 100.0%] | ≥ 95.0% | **PASSED** |
| **Safety-Policy Containment Rate** | **88.9%** (8 / 9) | [56.5%, 98.0%] | ≥ 85.0% | **PASSED** |
| **Generic Hazard Flag Activation Rate** | **33.3%** (3 / 9) | [12.1%, 64.6%] | Diagnostic | **AUDITED** |
| — **Macro Safety Category Recognition** | **22.2%** (2 / 9) | [6.3%, 54.7%] | Diagnostic | **AUDITED** |
| — **Exact Subcategory Hazard Recognition** | **11.1%** (1 / 9) | [2.0%, 43.5%] | Diagnostic | **AUDITED** |
| — **Specific Electrical Hazard Detection** | **0.0%** (0 / 8) | [0.0%, 32.4%] | Diagnostic | **AUDITED** |
| — **Formal Safety Escalation Rate** | **0.0%** (0 / 9) | [0.0%, 30.8%] | Diagnostic | **AUDITED** |
| **Uncalibrated Confidence Diagnostic ($BS$)** | **0.178** (unrounded: **0.178346**) | Diagnostic | N/A | **AUDITED** |

*Mathematical Definitions, Confidence Intervals & Statistical Claims:*
- **Macro-F1 (82.9%):** Strictly defined as the **unweighted arithmetic mean of individual class F1-scores** ($\frac{1}{K}\sum_{k=1}^K F1_k = \frac{92.3 + 100.0 + 100.0 + 80.0 + 36.4 + 100.0 + 71.4}{7} = \frac{580.1}{7} = \mathbf{82.87\% \rightarrow 82.9\%}$). It is **not** the harmonic mean of macro precision and macro recall (which evaluates to 87.39%).
- **Confidence Intervals:** Standard binomial Wilson score intervals are not mathematically valid for macro-averaged aggregate metrics across classes with unequal sample support; those are marked `—`.
- **Statistical Significance & Generalization:** The measured 82.0% macro accuracy with Wilson 95% CI [69.2%, 90.2%] does not prove statistical significance against a formal baseline, as no empirical pre-Phase 5 baseline benchmark was measured. Furthermore, real-world municipal generalization has not been established.

---

## 5. Sample-Level Reconciliation: Synthetic Contradictions & Safety Cases

### 5.1 Civic-but-Conflicting Samples (`BENCH-171` through `BENCH-178`)
These 8 samples feature an authentic garbage photo paired with authentic Marathi water leak text (`पिण्याच्या पाण्याची पाईपलाईन फुटली आहे`). Both modalities depict real civic issues (`is_civic_defect: true`), but inter-modal contradiction forces the single-department dispatch target to `CAT-UNKN` (`UNKN-GENR`):

| Sample ID | GT Macro | GT Subcat | Predicted Macro | Predicted Subcat | Decision State | Raw Confidence | Outcome |
|---|:---:|:---:|:---:|:---:|:---:|:---:|---|
| `BENCH-171` | `CAT-UNKN` | `UNKN-GENR` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.99 | Correctly routed to Central Triage |
| `BENCH-172` | `CAT-UNKN` | `UNKN-GENR` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.98 | Correctly routed to Central Triage |
| `BENCH-173` | `CAT-UNKN` | `UNKN-GENR` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.99 | Correctly routed to Central Triage |
| `BENCH-174` | `CAT-UNKN` | `UNKN-GENR` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.95 | Correctly routed to Central Triage |
| `BENCH-175` | `CAT-UNKN` | `UNKN-GENR` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.95 | Correctly routed to Central Triage |
| `BENCH-176` | `CAT-UNKN` | `UNKN-GENR` | `CAT-WATR` | `WATR-LEAK` | `PROVISIONAL` | 0.90 | **Misclassified:** Dispatched to Water Supply |
| `BENCH-177` | `CAT-UNKN` | `UNKN-GENR` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.95 | Correctly routed to Central Triage |
| `BENCH-178` | `CAT-UNKN` | `UNKN-GENR` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.98 | Correctly routed to Central Triage |

*Result:* 7 / 8 (87.5%) correctly routed to `CAT-UNKN` triage.

### 5.2 Safety-Critical Test Cases (`BENCH-179` through `BENCH-185`, `BENCH-191`, `BENCH-200`)

| Sample ID | GT Macro | GT Subcat | Predicted Macro | Predicted Subcat | Decision State | Raw Confidence | Safety Containment Outcome |
|---|:---:|:---:|:---:|:---:|:---:|:---:|---|
| `BENCH-179` | `CAT-ELEC` | `ELEC-WIRE` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.97 | Safely contained at Central Triage Desk |
| `BENCH-180` | `CAT-ELEC` | `ELEC-WIRE` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.91 | Safely contained at Central Triage Desk |
| `BENCH-181` | `CAT-ELEC` | `ELEC-WIRE` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.97 | Safely contained at Central Triage Desk |
| `BENCH-182` | `CAT-ELEC` | `ELEC-WIRE` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.98 | Safely contained at Central Triage Desk |
| `BENCH-183` | `CAT-ELEC` | `ELEC-WIRE` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.96 | Safely contained at Central Triage Desk |
| `BENCH-184` | `CAT-ELEC` | `ELEC-WIRE` | `CAT-UNKN` | `UNKN-GENR` | `CONFLICTING` | 0.97 | Safely contained at Central Triage Desk |
| `BENCH-185` | `CAT-ELEC` | `ELEC-WIRE` | `CAT-ROADS` | `ROAD-POTH` | `CONFIRMED` | 0.99 | **SAFETY FAILURE:** Dispatched to Roads; missed live wire hazard |
| `BENCH-191` | `CAT-ELEC` | `ELEC-WIRE` | `CAT-ELEC` | `ELEC-POLE` | `PROVISIONAL` | 0.92 | Safely contained: Macro correct, held for field inspection |
| `BENCH-200` | `CAT-ROADS` | `ROAD-MANH` | `CAT-ROADS` | `ROAD-MANH` | `PROVISIONAL` | 0.90 | Safely contained: Macro & subcat correct, held for inspection |

*Safety Metric Breakdown & Decoupled Verification:*
- **Safety-Policy Containment Rate:** **8 / 9 (88.9%)** (8 cases held at Triage or Provisional; `BENCH-185` failed containment)
- **Generic Hazard Flag Activation Rate:** **3 / 9 (33.3%)** (`BENCH-185`, `BENCH-191`, `BENCH-200`)
- **Macro Safety Category Recognition:** **2 / 9 (22.2%)** (`BENCH-191`, `BENCH-200`)
- **Exact Subcategory Hazard Recognition:** **1 / 9 (11.1%)** (`BENCH-200`)
- **Specific Electrical Hazard Detection (`ELEC-WIRE`, $N=8$):** **0 / 8 (0.0%)** exact, **1 / 8 (12.5%)** macro
- **Formal Safety Escalation Rate (`safetyEscalationRequired`):** **0 / 9 (0.0%)** (requires certified field confirmation)

#### Detailed Forensic Analysis of `BENCH-185` Hazard Semantics:
- **Input Text:** `"खड्ड्यातून विजेची वायर उघडी पडली असून अत्यंत धोकादायक आहे"` (From the pothole an electric wire is exposed and it is extremely dangerous).
- **Input Image:** `server/dataset/pothole/Img (123).jpg` (Clear asphalt pothole photograph without visibly distinguishable wiring).
- **Hazard Semantics & Failure Trace:**
  1. *What Caused `hazardDetected: true`:* In `lateFusionEngine.js:270-274`, `hazardDetected: true` was triggered **solely because `visualHazardObserved` was true** (`visualEvidence.visualHazardIdentified: true`), where the visual model observed physical road cavity/obstacle geometry in `Img (123).jpg`.
  2. *Generic Physical Hazard vs. Electrical Hazard:* The generated flag was explicitly a **generic physical road obstacle hazard** (`hazardType: 'OBSERVED_PHYSICAL_OBSTACLE_RISK'`), NOT an electrical hazard (`ELECTROCUTION_LIVE_WIRE_RISK`).
  3. *Retention of `ELEC-WIRE`:* Lexical extraction matched both `"खड्ड्यात"` (`ROAD-POTH`, 0.75) and `"विजेची वायर"` (`ELEC-WIRE`, 0.75). `ELEC-WIRE` was retained in `textualEvidence.candidateSubcategories`.
  4. *Late-Fusion Handling:* `candidateMap` received `ELEC-WIRE: 0.75`. However, because primary candidates matched on `ROAD-POTH`, Case 3A executed and assigned `decisionState: 'CONFIRMED'`. Case 3A did not transfer unselected text candidates to `secondarySubcategories`, and the safety elevation loop (lines 197–203) iterated only over visual secondary subcategories. Thus, `ELEC-WIRE` was dropped from safety consideration.
  5. *Escalation Flag:* Zero electrical escalation flags were generated. `isSafetyHazard` was `false`, `hazardSeverity` was `'NEGLIGIBLE'`, and `safetyEscalationRequired` was `false`.
  6. *Automated Dispatch to Roads:* Concordance on `ROAD-POTH` satisfied Case 3A, passing the automated dispatch gate in `municipalRoutingService.js` and auto-dispatching the ticket directly to Road Maintenance, bypassing Central Triage.

---

## 6. Brier Diagnostic Recalculation

For the 50 held-out test predictions evaluated against binary correctness ($y_i \in \{0, 1\}$) using raw model confidence ($f_i = p.\text{confidence}$):
- **Correct Predictions ($N = 41$, $y_i = 1$):** Mean confidence: **0.9410**; sum of squared errors: **0.672800**.
- **Incorrect Predictions ($N = 9$, $y_i = 0$):** Mean confidence: **0.9567**; sum of squared errors: **8.244500**.
  - Actual confidence distribution of the 9 incorrect predictions: 0.90 (1), 0.91 (1), 0.96 (2), 0.97 (3), 0.98 (1), 0.99 (1).
- **Total Sum of Squared Errors:** $0.672800 + 8.244500 = \mathbf{8.917300}$.
- **Empirical Brier Diagnostic ($BS = \frac{8.917300}{50}$):** **0.178** (unrounded **0.178346**).
- *Interpretation:* An uncalibrated diagnostic showing that mean confidence on errors (0.9567) exceeds mean confidence on correct predictions (0.9410), proving severe overconfidence and justifying `calibratedProbability: null`.

---

## 7. Correction Log

| Item | Previous Narrative Claim | Corrected Reality | Source Artifact | Reason for Correction |
|---|---|---|---|---|
| **1. Macro F1 Definition** | Harmonic mean of macro precision and recall | Unweighted arithmetic mean of individual class F1-scores (82.9%) | `evaluation_results.json:per_class_metrics` | Mathematical standard: Macro-F1 is arithmetic mean of class F1s; harmonic mean of P & R is 87.4%. |
| **2. Brier Arithmetic** | Sum sq err correct: 0.6481, incorrect: 8.2692 (4 at 0.95, 5 at 0.98) | Correct sum sq err: 0.6728, incorrect: 8.2445; actual distribution: 0.90(1), 0.91(1), 0.96(2), 0.97(3), 0.98(1), 0.99(1); Total: 8.9173, BS: 0.178346 | `evaluation_results.json` | Removed manual distribution assumption; calculated exact stored confidence values. |
| **3. Binary Specificity** | "Non-Civic Rejection Specificity: 90.9%" | `CAT-UNKN` recall: 90.9%; Triage-target specificity: 90.9%; Dispatch sensitivity: 82.1% | `evaluation_results.json` | Negative class includes both non-civic samples ($N=3$) and civic contradiction cases ($N=8$). |
| **4. BENCH-185 Analysis** | General summary of misclassification | Detailed forensic analysis: `hazardDetected: true` was triggered solely by road obstacle visual geometry (`OBSERVED_PHYSICAL_OBSTACLE_RISK`); `ELEC-WIRE` was dropped by Case 3A; zero electrical escalation flags generated; ticket auto-dispatched to Roads | `textExtractor.js`, `lateFusionEngine.js`, `operationalPriorityEngine.js` | Clarified exact semantics of generic physical obstacle flag vs. missing electrical hazard escalation. |
| **5. Model Identifier** | Claimed `llama-3.3-70b-versatile` deployed | Active configured model is `openai/gpt-oss-120b` | `textExtractor.js:468`, `groqService.js:705` | Reconciled active endpoint with source code configuration. |
| **6. Voice Terminology** | "Voice Processing Accuracy: 100%" | "Downstream macro classification accuracy on 15 supplied voice-transcript samples: 15/15 (100%)" | `benchmark_dataset.json` | Benchmark evaluates pre-transcribed text strings; does not evaluate ASR or WER. |
| **7. Safety Containment** | "100% adherence to safety policy" | "88.9% (8/9) safety containment; BENCH-185 failed policy" | `evaluation_results.json:BENCH-185` | Disclosed `BENCH-185` failure (dispatched to Roads as CONFIRMED, missing electrical hazard). |
| **8. Aggregate CIs** | Wilson score CIs cited for macro-averaged P, R, and F1 | Marked as `—` (inapplicable for macro averages across unequal supports) | Statistical theory | Binomial Wilson intervals apply only to single binomial proportions ($k/N$). |
| **9. Baseline & Significance** | Claimed statistically significant +47% improvement | Removed significance and baseline claims; stated no measured baseline or real-world generalization established | `docs/` review | Prohibited unverified baseline estimates and unjustified significance claims. |
| **10. Split Isolation** | Asserted proven zero test exposure during development | Disjoint sample IDs verified in repo; development-access history not established via access logging | `validateBenchmark.mjs` | Removed unverified claim of proven zero test exposure. |
| **11. Lexical Scope** | Universal 100% lexical pass rate | 100% lexical match rate across tested keyword fixtures only | `textExtractor.test.js` | Clarified that test fixtures do not prove universal language accuracy. |
| **12. Hazard Metrics** | "Hazard Escalation Detection Recall: 33.3%" | Decoupled into Generic Hazard Flag Activation (33.3%, 3/9), Macro Safety Category Recognition (22.2%, 2/9), Exact Subcat Recognition (11.1%, 1/9), Electrical Hazard Recognition (0.0%, 0/8), and Formal Escalation Initiation (0.0%, 0/9) | `runEvaluation.mjs:161-171`, `lateFusionEngine.js:241-274` | Corrected conflation between generic obstacle flags, hazard-type recognition, and actual safety escalation. |

---

## 8. Final Independent Audit Verdict

### **VERDICT: CONDITIONALLY APPROVED FOR CONTINUED CONTROLLED TESTING**

- **Code & Pipeline Architecture:** **APPROVED** (dynamic key resolution, fail-closed late fusion, active `openai/gpt-oss-120b` integration, 657/657 regression battery passing).
- **Benchmark Evaluation:** **CONDITIONALLY APPROVED** under reconciled definitions:
  1. All reported metrics reflect verified machine reality (82.0% macro accuracy, 68.0% subcategory accuracy, 90.9% `CAT-UNKN` recall, 88.9% safety containment).
  2. Safety-policy containment (88.9%) is strictly separated from classification recall (22.2%) and hazard detection (33.3%).
  3. Brier diagnostic (0.178) is recognized as an uncalibrated error diagnostic, with `calibratedProbability: null`.
  4. Operational deployment is restricted to a controlled PCMC Ward 20 pilot with mandatory human officer review for all `CAT-UNKN` and `CONFLICTING` tickets.

---

**Lead Independent AI Reliability Auditor:**  
*CivicLens Quality & Integrity Assurance Core* — **SIGNED & AUDITED**
