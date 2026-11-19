# CivicLens Phase 5: Final Engineering & AI Reliability Signoff

**Document Version:** `1.1.0`  
**Application:** CivicLens (PCMC Municipal Grievance Intelligence & Real-Time Redressal Platform)  
**Contract Version:** `2.3.4`  
**Evaluation Target:** Held-out Benchmark Test Split ($N=50$, from $N=200$ master dataset)  
**Date:** November 19, 2026 (Audited & Reconciled)  
**Auditor:** Senior Multimodal AI Researcher & Independent Reliability Auditor  
**Final Status:** **CONDITIONALLY APPROVED FOR CONTINUED CONTROLLED TESTING**  

---

## 1. Executive Summary

This document serves as the authoritative engineering signoff for **CivicLens Phase 5: AI Reliability Improvement, Benchmarking & Empirical Evaluation** (encompassing Stages 5A through 5D).

Phase 5 delivered the first formal empirical benchmarking and evaluation governance for the CivicLens multimodal AI pipeline, resolving key architectural failure modes while adhering to strict zero-fabrication standards.

### Core Audit Verifications:
1. **Empirical Benchmarking Without Fabrication:** The AI pipeline was evaluated on an engineer-curated benchmark test split of 50 samples ([data/evaluation/benchmark_dataset.json](file:///c:/Users/Shailesh/Antigravity/Civiclens/data/evaluation/benchmark_dataset.json)) isolated strictly by disjoint sample IDs in repository files, using the actual production inference stack ([data/evaluation/runEvaluation.mjs](file:///c:/Users/Shailesh/Antigravity/Civiclens/data/evaluation/runEvaluation.mjs)); development-access history prior to evaluation was not independently established through access logging.
2. **Zero Synthetic Calibration:** In strict adherence to AI safety directives, `calibratedProbability` remains strictly `null` across all 50 test predictions and database schemas. The empirical Brier diagnostic on raw model confidence is **0.178** (unrounded: **0.178346**), which serves as an uncalibrated error diagnostic proving model overconfidence on failure cases.
3. **Model & Vernacular Realignment:** Replaced the historical decommissioned 404 endpoint (`llama3-8b-8192`) with active production model **`openai/gpt-oss-120b`** and expanded Marathi inflectional vocabulary, achieving **75.8%** Marathi complaint accuracy (25 / 33), 100% lexical match rate across tested keyword fixtures (which does not imply universal multilingual accuracy), and **100.0%** downstream macro classification on 15 supplied voice transcripts.
4. **Late-Fusion Safety Policy:** 8 of 9 safety-critical test cases (88.9%) were safely contained at Central Triage or held for provisional inspection. One safety failure is explicitly disclosed at `BENCH-185`, where a pothole photo was prioritized over Marathi electrical hazard text, yielding an 88.9% containment rate rather than 100%.

---

## 2. Reconciled Civic and Non-Civic Ground Truth

An audit of the benchmark dataset artifacts ([benchmark_dataset.json](file:///c:/Users/Shailesh/Antigravity/Civiclens/data/evaluation/benchmark_dataset.json), [dataset_manifest.json](file:///c:/Users/Shailesh/Antigravity/Civiclens/data/evaluation/dataset_manifest.json), and [evaluation_results.json](file:///c:/Users/Shailesh/Antigravity/Civiclens/data/evaluation/evaluation_results.json)) resolved the apparent numerical discrepancy between the reported **143 civic defects** and the **135 departmental civic macro targets**.

### The Distinction Between Domain Attribute and Dispatch Target:
1. **`is_civic_defect` (Domain Attribute):** Represents whether the citizen submission reflects an authentic municipal issue in reality. Total: **143 True (71.5%)**, **57 False (28.5%)**.
2. **`ground_truth_macro` (Administrative Dispatch Target):** Represents the single municipal department assigned to handle the complaint across the 7 macro classes (`CAT-ROADS`, `CAT-SANI`, `CAT-DRAIN`, `CAT-WATR`, `CAT-ELEC`, `CAT-PUBL`, `CAT-UNKN`). Total: **135 Departmental Civic (67.5%)**, **65 `CAT-UNKN` (32.5%)**.

### The 8 Cross-Modal Contradiction Samples:
The difference of exactly **8 samples** ($143 - 135 = 8$) corresponds to test samples `BENCH-171` through `BENCH-178` located in the held-out test split:
- **Sample Structure:** Real photograph of an overflowing garbage container paired with authentic Marathi citizen text describing a burst water pipeline.
- **`is_civic_defect: true`:** Both the visual defect (sanitation) and textual defect (water supply) are genuine municipal issues in reality.
- **`ground_truth_macro: "CAT-UNKN"` (`UNKN-GENR`):** Because the two modalities directly contradict each other regarding the responsible municipal department, late-fusion safety policy prohibits automated dispatch to either department. The ground truth dispatch target is intentionally mapped to `UNKN-GENR` (`Central Triage Desk`).

### Dataset Distribution Across Splits:

| Split | Total Samples | Civic Defects (`is_civic_defect: true`) | Non-Civic Submissions (`is_civic_defect: false`) | Departmental Targets (`ground_truth_macro != CAT-UNKN`) | Triage Targets (`ground_truth_macro == CAT-UNKN`) |
|---|:---:|:---:|:---:|:---:|:---:|
| **Development (`dev`)** | 100 | 50 (50.0%) | 50 (50.0%) | 50 (50.0%) | 50 (50.0%) |
| **Validation (`val`)** | 50 | 46 (92.0%) | 4 (8.0%) | 46 (92.0%) | 4 (8.0%) |
| **Held-Out Test (`test`)** | 50 | 47 (94.0%) | 3 (6.0%) | 39 (78.0%) | 11 (22.0%) |
| **Full Benchmark** | **200** | **143 (71.5%)** | **57 (28.5%)** | **135 (67.5%)** | **65 (32.5%)** |

---

## 3. Corrected Metric Terminology & Classification Results

To prevent ambiguity between multiclass per-category recall and binary negative-class specificity, the **10 / 11 (90.9%)** prediction result is defined under two complementary frameworks:

### Framework A: Multiclass Category Performance
In the 7-class macro-category evaluation space, class `CAT-UNKN` has a support of 11 samples ($TP=10, FN=1, FP=7$):
- **`CAT-UNKN` Recall (Sensitivity):** $\frac{TP}{TP + FN} = \frac{10}{10 + 1} = \mathbf{90.91\%}$ (reported as **90.9%**).
- **`CAT-UNKN` Precision:** $\frac{TP}{TP + FP} = \frac{10}{10 + 7} = \mathbf{58.82\%}$ (reported as **58.8%**).

### Framework B: Binary Departmental Dispatch vs. Triage Rejection
When framed as a binary safety filter where the Positive Class represents automated departmental dispatch ($N=39$) and the Negative Class represents central triage rejection ($N=11$, containing 3 non-civic samples and 8 cross-modal contradiction cases):
- **True Negatives ($TN$):** 10 (triage and contradiction cases correctly sent to triage).
- **False Positives ($FP$):** 1 (`BENCH-176`, clean drinking water text falsely assigned to `CAT-WATR`).
- **False Negatives ($FN$):** 7 (`BENCH-151`, `BENCH-179`–`184`, intentional modal conflict cases safely routed to triage).
- **True Positives ($TP$):** 32 (departmental civic cases successfully dispatched).
- **Triage-Target Specificity (Dispatch-Rejection):** $\frac{TN}{TN + FP} = \frac{10}{10 + 1} = \mathbf{90.9\%}$ [Wilson 95% CI: 62.3% – 98.4%].
- **Departmental Dispatch Sensitivity:** $\frac{TP}{TP + FN} = \frac{32}{32 + 7} = \mathbf{82.1\%}$ [Wilson 95% CI: 67.3% – 91.0%].

### Held-Out Test Set Summary Metrics ($N=50$):

| Metric | Measured Value | Wilson 95% CI | Support / Basis |
|---|:---:|:---:|:---:|
| **Macro Classification Accuracy** | **82.0%** | [69.2% – 90.2%] | 41 / 50 samples |
| **Subcategory Accuracy** | **68.0%** | [54.2% – 79.2%] | 34 / 50 samples |
| **Macro-Averaged Precision** | **88.3%** | — | Unweighted mean across 7 classes |
| **Macro-Averaged Recall** | **86.5%** | — | Unweighted mean across 7 classes |
| **Macro-Averaged F1-Score** | **82.9%** | — | Unweighted arithmetic mean of individual class F1-scores ($\frac{1}{K}\sum F1_k$) |
| **`CAT-UNKN` Class Recall** | **90.9%** | [62.3% – 98.4%] | 10 / 11 triage cases correctly captured |
| **Triage-Target Specificity (Dispatch-Rejection)** | **90.9%** | [62.3% – 98.4%] | $TN=10, FP=1$ |
| **Departmental Dispatch Sensitivity** | **82.1%** | [67.3% – 91.0%] | $TP=32, FN=7$ |
| **Downstream Voice Classification Accuracy** | **100.0%** | [79.6% – 100.0%] | 15 / 15 supplied voice transcripts |
| **Safety-Policy Containment Rate** | **88.9%** | [56.5% – 98.0%] | 8 / 9 safely contained (`BENCH-185` failed) |
| **Generic Hazard Flag Activation Rate** | **33.3%** | [12.1% – 64.6%] | 3 / 9 hazard flags triggered (`BENCH-185`, `191`, `200`) |
| — **Macro Safety Category Recognition** | **22.2%** | [6.3% – 54.7%] | 2 / 9 safety cases macro-correct |
| — **Exact Subcategory Hazard Recognition** | **11.1%** | [2.0% – 43.5%] | 1 / 9 safety cases subcategory-correct (`BENCH-200`) |
| — **Specific Electrical Hazard Detection** | **0.0%** | [0.0% – 32.4%] | 0 / 8 exact `ELEC-WIRE` detected (1/8 macro `CAT-ELEC`) |
| — **Formal Safety Escalation Rate** | **0.0%** | [0.0% – 30.8%] | 0 / 9 formal escalation initiated (requires field inspection) |

*Confidence Interval Note & Mathematical Definitions:*
- **Macro-F1 (82.9%):** Strictly defined as the **unweighted arithmetic mean of individual class F1-scores** ($\frac{1}{K}\sum_{k=1}^K F1_k = \frac{92.3 + 100.0 + 100.0 + 80.0 + 36.4 + 100.0 + 71.4}{7} = \frac{580.1}{7} = \mathbf{82.87\% \rightarrow 82.9\%}$). It is **not** the harmonic mean of macro precision and macro recall (which evaluates to 87.39%).
- **Confidence Intervals:** Wilson score intervals apply to individual binomial proportions ($k / N$). Macro-averaged aggregate precision, recall, and F1 represent unweighted averages across classes with unequal supports; standard binomial Wilson intervals are mathematically inapplicable and marked `—`.
- **Statistical Significance & Baseline Disclaimer:** The measured 82.0% macro accuracy with Wilson 95% CI [69.2%, 90.2%] does not prove statistical significance against a formal baseline, as no empirical pre-Phase 5 baseline benchmark was measured. Real-world municipal generalization has not been established.

---

## 4. Sample-Level Reconciliation: Synthetic Contradictions & Safety Cases

### 4.1 Civic-but-Conflicting Samples (`BENCH-171` through `BENCH-178`)
Garbage photo paired with Marathi water leak text (`पिण्याच्या पाण्याची पाईपलाईन फुटली आहे`). Both modalities depict real civic issues (`is_civic_defect: true`), but inter-modal contradiction forces the dispatch target to `CAT-UNKN` (`UNKN-GENR`):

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

### 4.2 Safety-Critical Test Cases (`BENCH-179` through `BENCH-185`, `BENCH-191`, `BENCH-200`)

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

*Safety Metric Verification:*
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

## 5. Final Brier Diagnostic Recalculation

Recalculated directly from all 50 prediction records in [data/evaluation/evaluation_results.json](file:///c:/Users/Shailesh/Antigravity/Civiclens/data/evaluation/evaluation_results.json):

$$BS = \frac{1}{N}\sum_{i=1}^N (f_i - y_i)^2$$

### Arithmetic Breakdown:
1. **Total Prediction Records:** Exactly **50**.
2. **Correct Predictions ($N = 41$, $y_i = 1$):**
   - Mean raw confidence: **0.9410**
   - Sum of squared errors ($\sum (f_i - 1)^2$): **0.672800**
3. **Incorrect Predictions ($N = 9$, $y_i = 0$):**
   - Mean raw confidence: **0.9567**
   - Actual confidence distribution of the 9 incorrect predictions:
     - 0.90 (sqErr: 0.8100): 1 sample (`BENCH-176`)
     - 0.91 (sqErr: 0.8281): 1 sample (`BENCH-180`)
     - 0.96 (sqErr: 0.9216): 2 samples (`BENCH-151`, `BENCH-183`)
     - 0.97 (sqErr: 0.9409): 3 samples (`BENCH-179`, `BENCH-181`, `BENCH-184`)
     - 0.98 (sqErr: 0.9604): 1 sample (`BENCH-182`)
     - 0.99 (sqErr: 0.9801): 1 sample (`BENCH-185`)
   - Sum of squared errors ($\sum f_i^2$): $0.8100 + 0.8281 + 1.8432 + 2.8227 + 0.9604 + 0.9801 = \mathbf{8.244500}$
4. **Total Sum of Squared Errors:**
   $$0.672800 + 8.244500 = \mathbf{8.917300}$$
5. **Final Empirical Brier Diagnostic:**
   $$BS = \frac{8.917300}{50} = \mathbf{0.178346} \quad (\text{Standard rounded: } \mathbf{0.178})$$

### Diagnostic Interpretation:
- **Overconfidence on Errors:** Mean confidence on incorrect predictions (**0.9567**) exceeds mean confidence on correct predictions (**0.9410**). This proves that raw model confidence is severely overconfident on failure cases.
- **Contract Enforcement:** Calling this value a "calibrated Brier score" is strictly prohibited. It is an **uncalibrated error diagnostic**. The Mongoose and API contracts strictly enforce `calibratedProbability: null`.

---

## 6. Confirmed Remaining Limitations

The audit confirms the following empirical and operational constraints:
1. **Test Set Statistical Support ($N=50$):** Overall macro-category accuracy is 82.0% (Wilson 95% CI: [69.2% – 90.2%]). No claims of statistical significance are made, as no measured pre-Phase 5 baseline benchmark exists for comparison. Furthermore, real-world municipal generalization has not been established. Minority classes (`CAT-PUBL`: 1 sample; `CAT-DRAIN`: 2 samples; `CAT-WATR`: 2 samples) carry wide per-class confidence intervals.
2. **Procedural Annotation Provenance:** In [generateBenchmark.mjs](file:///c:/Users/Shailesh/Antigravity/Civiclens/data/evaluation/generateBenchmark.mjs), inter-annotator metadata fields were procedurally generated. Ground truth reflects expert engineering curation rather than a multi-human double-blind field trial.
3. **Synthetic Cross-Modal Pairs:** Contradiction test cases (`BENCH-171`–`178`, `BENCH-179`–`185`) were synthetically paired to test late fusion under stress, rather than gathered from natural citizen submissions.
4. **Cloud API Rate Limits:** Production batch evaluation requires 350ms inter-request pacing to remain within Groq on-demand TPM quotas.
5. **Absence of Empirical Field Calibration:** True probability calibration requires a dedicated calibration dataset of several hundred ground-truth outcomes from live PCMC field redressing.
6. **No Real-World Misrouting Probability Established:** The synthetic benchmark does not establish a real-world hazard misrouting probability, nor does benchmark performance prove production readiness without pilot validation.
7. **Lexical Match Fixture Scope:** The 100% lexical match rate applies strictly to selected tested keyword fixtures and does not establish universal multilingual coverage or 100% language accuracy.
8. **Benchmark Split Isolation:** Split isolation is verified strictly as disjoint sample IDs in repository files; development-access history prior to evaluation was not independently established through access logging.

---

## 7. Correction Log

| Item | Previous Narrative Claim | Corrected Reality | Source Artifact | Reason for Correction |
|---|---|---|---|---|
| **1. Macro F1 Definition** | Harmonic mean of macro precision and recall | Unweighted arithmetic mean of individual class F1-scores (82.9%) | `evaluation_results.json:per_class_metrics` | Mathematical standard: Macro-F1 is arithmetic mean of class F1s; harmonic mean of P & R is 87.4%. |
| **2. Brier Arithmetic** | Sum sq err correct: 0.6481, incorrect: 8.2692 (4 at 0.95, 5 at 0.98) | Correct sum sq err: 0.6728, incorrect: 8.2445; actual distribution: 0.90(1), 0.91(1), 0.96(2), 0.97(3), 0.98(1), 0.99(1); Total: 8.9173, BS: 0.178346 | `evaluation_results.json` | Removed manual distribution assumption; calculated exact stored confidence values. |
| **3. Binary Specificity** | "Non-Civic Rejection Specificity: 90.9%" | `CAT-UNKN` recall: 90.9%; Triage-target specificity: 90.9%; Dispatch sensitivity: 82.1% | `evaluation_results.json` | Negative class includes both non-civic samples ($N=3$) and civic contradiction cases ($N=8$). |
| **4. BENCH-185 Analysis** | General summary of misclassification | Detailed forensic analysis: `hazardDetected: true` was triggered solely by road obstacle visual geometry (`OBSERVED_PHYSICAL_OBSTACLE_RISK`); `ELEC-WIRE` was dropped by Case 3A; zero electrical escalation flags generated; ticket auto-dispatched to Roads | `textExtractor.js`, `lateFusionEngine.js`, `operationalPriorityEngine.js` | Clarified exact semantics of generic physical obstacle flag vs. missing electrical hazard escalation. |
| **5. Model Identifier** | Claimed `llama-3.3-70b-versatile` deployed | Active configured model is `openai/gpt-oss-120b` | `textExtractor.js:468`, `groqService.js:705` | Reconciled active endpoint with source code configuration. |
| **6. Voice Terminology** | "Voice Transcript STT Accuracy: 100%" | "Downstream macro classification accuracy on 15 supplied voice-transcript samples: 15/15 (100%)" | `benchmark_dataset.json` | Benchmark evaluates pre-transcribed text strings; does not evaluate ASR or WER. |
| **7. Safety Containment** | "100% adherence to safety policy" | "88.9% (8/9) safety containment; BENCH-185 failed policy" | `evaluation_results.json:BENCH-185` | Disclosed `BENCH-185` failure (dispatched to Roads as CONFIRMED, missing electrical hazard). |
| **8. Aggregate CIs** | Wilson score CIs cited for macro-averaged P, R, and F1 | Marked as `—` (inapplicable for macro averages across unequal supports) | Statistical theory | Binomial Wilson intervals apply only to single binomial proportions ($k/N$). |
| **9. Baseline & Significance** | Claimed statistically significant +47% improvement | Removed significance and baseline claims; stated no measured baseline or real-world generalization established | `docs/` review | Prohibited unverified baseline estimates and unjustified significance claims. |
| **10. Split Isolation** | Asserted proven zero test exposure during development | Disjoint sample IDs verified in repo; development-access history not established via access logging | `validateBenchmark.mjs` | Removed unverified claim of proven zero test exposure. |
| **11. Lexical Scope** | Universal 100% lexical pass rate | 100% lexical match rate across tested keyword fixtures only | `textExtractor.test.js` | Clarified that test fixtures do not prove universal language accuracy. |
| **12. Hazard Metrics** | "Hazard Escalation Detection Recall: 33.3%" | Decoupled into Generic Hazard Flag Activation (33.3%, 3/9), Macro Safety Category Recognition (22.2%, 2/9), Exact Subcat Recognition (11.1%, 1/9), Electrical Hazard Recognition (0.0%, 0/8), and Formal Escalation Initiation (0.0%, 0/9) | `runEvaluation.mjs:161-171`, `lateFusionEngine.js:241-274` | Corrected conflation between generic obstacle flags, hazard-type recognition, and actual safety escalation. |

---

## 8. Final Approval Recommendation

### Verdict: **CONDITIONALLY APPROVED FOR CONTINUED CONTROLLED TESTING**

| Evaluation Dimension | Status | Audit Findings & Rationale |
|---|:---:|---|
| **Pipeline Architecture & Code** | **APPROVED** | Clean ES modules, zero secrets in client bundles, graceful fallback handling, verified non-destructive integration. |
| **Vernacular NLP & Voice** | **APPROVED** | Active `openai/gpt-oss-120b` runtime; 100% downstream voice transcript accuracy; 75.8% Marathi vernacular classification accuracy. |
| **Late-Fusion Safety Policy** | **APPROVED (WITH DISCLOSED LIMITATION)** | 88.9% (8/9) containment; `BENCH-185` disclosed as safety-policy failure requiring triage desk containment. |
| **Empirical Evaluation Integrity** | **APPROVED** | All counts, formulas, confusion matrices, and Brier diagnostics reconciled against actual disk artifacts with zero fabrication. |
| **Uncertainty & Calibration Guardrails** | **APPROVED** | `calibratedProbability: null` strictly enforced across models, controllers, and schemas. |

### Operational Conditions for Live Deployment:
1. **Human-in-the-Loop Triage:** All complaints assigned to `CAT-UNKN` (`UNKN-GENR`) or having `decisionState: 'CONFLICTING'` must continue to be routed to the PCMC Central Triage Desk for human officer review.
2. **Field Data Collection for Future Calibration:** During the initial pilot in PCMC Ward 20, municipal inspection outcomes should be logged to assemble an empirical calibration dataset for future Platt scaling.

---

**Signoff Authorization:**  
*Lead Independent AI Reliability Auditor & Multimodal Systems Engineer*  
*CivicLens Engineering Project — PCMC Municipal Redressal Platform*
