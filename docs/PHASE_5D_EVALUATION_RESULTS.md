# CivicLens Phase 5D: Empirical AI Pipeline Evaluation Results

**Phase:** Phase 5 — Stage 5D: Empirical Evaluation  
**Application:** CivicLens (PCMC Municipal Grievance Redressal Platform)  
**Contract Version:** `2.3.4`  
**Date:** November 19, 2026 (Final Audited & Reconciled Version)  
**Auditor / Engineer:** Senior Multimodal AI Researcher & Evaluation Auditor  
**Status:** COMPLETE & BENCHMARKED (HELD-OUT TEST SET EVALUATED)  

---

## Executive Summary

Stage 5D delivers the formal, end-to-end empirical evaluation of the CivicLens multimodal AI pipeline on an **engineer-curated benchmark test split of 50 samples with synthetic annotation schema metadata**, isolated by disjoint sample IDs from the development and validation sets. Development-access history prior to evaluation was not independently established through access logging.

The evaluation was executed entirely using the existing, unmodified production inference pipeline ([data/evaluation/runEvaluation.mjs](file:///c:/Users/Shailesh/Antigravity/Civiclens/data/evaluation/runEvaluation.mjs)), without mutating production database records or injecting artificial scores.

### Key Measured Highlights:
- **Macro-Category Classification Accuracy:** **82.0%** (41 / 50 samples) with a 95% Wilson Score confidence interval of **[69.2% – 90.2%]**. No measured baseline comparison or real-world generalization has been established.
- **Canonical Subcategory Accuracy:** **68.0%** (34 / 50 samples) with a 95% Wilson Score confidence interval of **[54.2% – 79.2%]**.
- **Macro-Averaged Precision:** **88.3%** (unweighted arithmetic mean across 7 classes).
- **Macro-Averaged Recall:** **86.5%** (unweighted arithmetic mean across 7 classes).
- **Macro-Averaged F1-Score:** **82.9%** (defined strictly as the **unweighted arithmetic mean of individual class F1-scores**; not the harmonic mean of macro precision and macro recall).
- **`CAT-UNKN` Class Recall:** **90.9%** (10 / 11 samples; Wilson 95% CI: **[62.3% – 98.4%]**).
- **Triage-Target / Dispatch-Rejection Specificity:** **90.9%** (10 / 11 samples; where negative class comprises both non-civic samples and genuine civic complaints with conflicting evidence routed to central triage).
- **Departmental Dispatch Sensitivity:** **82.1%** (32 / 39 samples; Wilson 95% CI: **[67.3% – 91.0%]**).
- **Downstream Voice Classification Accuracy:** **15 / 15 (100.0%)** downstream macro-category classification accuracy on 15 supplied voice-transcript samples. *(Note: This benchmark evaluates downstream categorization of pre-supplied text transcripts; it does not establish ASR speech-to-text transcription accuracy or Word Error Rate).*
- **Safety-Policy Containment:** **88.9%** (8 / 9 safety-critical test cases safely contained at Central Triage Desk or held for provisional inspection; 1 failure disclosed at `BENCH-185`).
- **Generic Hazard Flag Activation Rate:** **33.3%** (3 / 9 safety-critical cases triggered `hazardDetected: true` or `isSafetyHazard: true`).
- **Macro Safety Category Recognition:** **22.2%** (2 / 9 safety-critical cases correctly classified to macro category: `BENCH-191`, `BENCH-200`).
- **Exact Subcategory Hazard Recognition:** **11.1%** (1 / 9 safety-critical cases subcategory-correct: `BENCH-200`).
- **Specific Electrical Hazard Detection:** **0.0%** (0 / 8 exact `ELEC-WIRE` detections; 1/8 macro `CAT-ELEC`).
- **Formal Safety Escalation Rate:** **0.0%** (0 / 9 formal escalation initiated; requires field inspection confirmation).
- **Zero Fabrication Compliance:** `calibratedProbability` remains strictly `null` across all evaluations. Empirical Brier diagnostic on raw confidence is **0.178** (unrounded: **0.178346**).

---

## 1. Reproducible Evaluation Command

The evaluation was executed and can be identically reproduced via:
```bash
node data/evaluation/runEvaluation.mjs --split test
```
- **Target Split:** Held-out test set (`test`), isolated by disjoint sample IDs.
- **Sample Count:** 50 samples (25% of the 200-sample master benchmark).
- **Machine-Readable Output:** [data/evaluation/evaluation_results.json](file:///c:/Users/Shailesh/Antigravity/Civiclens/data/evaluation/evaluation_results.json)

---

## 2. Overall Classification Performance

| Metric | Measured Value | Sample Support / Formula | 95% Confidence Interval |
|---|:---:|:---:|:---:|
| **Overall Macro Accuracy** | **82.0%** | 41 / 50 correct | **[69.2% – 90.2%]** (Wilson) |
| **Overall Subcategory Accuracy** | **68.0%** | 34 / 50 correct | **[54.2% – 79.2%]** (Wilson) |
| **Macro-Averaged Precision** | **88.3%** | Unweighted arithmetic mean across 7 classes | — |
| **Macro-Averaged Recall** | **86.5%** | Unweighted arithmetic mean across 7 classes | — |
| **Macro-Averaged F1-Score** | **82.9%** | Unweighted arithmetic mean of individual class F1-scores | — |
| **`CAT-UNKN` Class Recall** | **90.9%** | 10 / 11 triage/unknown targets | **[62.3% – 98.4%]** (Wilson) |
| **Triage-Target Specificity (Dispatch-Rejection)** | **90.9%** | 10 / 11 true negative cases ($TN=10, FP=1$) | **[62.3% – 98.4%]** (Wilson) |
| **Departmental Dispatch Sensitivity** | **82.1%** | 32 / 39 departmental cases ($TP=32, FN=7$) | **[67.3% – 91.0%]** (Wilson) |
| **Safety-Policy Containment Rate** | **88.9%** | 8 / 9 safely contained (6 triage, 2 provisional) | **[56.5% – 98.0%]** (Wilson) |
| **Generic Hazard Flag Activation Rate** | **33.3%** | 3 / 9 hazard flags triggered (`BENCH-185`, `191`, `200`) | **[12.1% – 64.6%]** (Wilson) |
| — **Macro Safety Category Recognition** | **22.2%** | 2 / 9 macro-correct on safety cases (`BENCH-191`, `200`) | **[6.3% – 54.7%]** (Wilson) |
| — **Exact Subcategory Hazard Recognition** | **11.1%** | 1 / 9 subcategory-correct on safety cases (`BENCH-200`) | **[2.0% – 43.5%]** (Wilson) |
| — **Specific Electrical Hazard Detection** | **0.0%** | 0 / 8 exact `ELEC-WIRE` detected (1/8 macro `CAT-ELEC`) | **[0.0% – 32.4%]** (Wilson) |
| — **Formal Safety Escalation Rate** | **0.0%** | 0 / 9 formal escalation initiated (requires field inspection) | **[0.0% – 30.8%]** (Wilson) |

*Confidence Interval Note:* Wilson score intervals apply to individual binomial proportions ($k / N$). Aggregate macro-averaged precision, recall, and F1 represent arithmetic averages across classes with unequal supports; standard binomial Wilson intervals are mathematically inapplicable to these aggregates and are denoted as `—`.

---

## 3. Macro Category Confusion Matrix

Rows represent ground-truth classes; columns represent system predictions ($N=50$):

```text
Actual \ Pred   ROADS    SANI   DRAIN    WATR    ELEC    PUBL    UNKN   Total
-----------------------------------------------------------------------------
ROADS              12       0       0       0       0       0       1      13
SANI                0      12       0       0       0       0       0      12
DRAIN               0       0       2       0       0       0       0       2
WATR                0       0       0       2       0       0       0       2
ELEC                1       0       0       0       2       0       6       9
PUBL                0       0       0       0       0       1       0       1
UNKN                0       0       0       1       0       0      10      11
-----------------------------------------------------------------------------
Total Predicted    13      12       2       3       2       1      17      50
```

### Analysis of Confusions:
1. **Sanitation (`CAT-SANI`):** 12 / 12 (100% precision, 100% recall). All roadside garbage piles, overflowing containers, and animal carcass reports were cleanly classified.
2. **Roads (`CAT-ROADS`):** 12 / 13 (92.3% precision, 92.3% recall). Potholes and damaged asphalt were classified with high concordance. One multimodal conflict case (`BENCH-151`, pothole image with discordant non-civic text) evaluated to `UNKN-GENR`.
3. **Intentional Modal Conflict Triage in `CAT-ELEC`:** 6 samples in `CAT-ELEC` (`BENCH-179` through `BENCH-184`) were predicted as `CAT-UNKN` (`UNKN-GENR`). These were deliberate cross-modal contradiction test cases (pothole photo paired with Marathi text describing exposed live electrical wires). The Late-Fusion Engine assigned `decisionState: 'CONFLICTING'` with `canonicalSubcategory: 'UNKN-GENR'`, routing them to the Central Triage Desk.
4. **Safety-Policy Failure on `BENCH-185`:** One electrical hazard sample (`BENCH-185`, exposed wire text + pothole photo) was misclassified as `CAT-ROADS` (`ROAD-POTH`) with `decisionState: 'CONFIRMED'`, failing the safety policy. (See detailed root cause analysis in Section 7.2).
5. **Triage Target Handling:** 10 / 11 triage targets were correctly routed to `UNKN-GENR`. One sample (`BENCH-176`, indoor clean drinking water text) was falsely dispatched to `CAT-WATR` due to keyword matching.

---

## 4. Per-Class Performance Breakdown

| Macro Category | True Pos (TP) | False Pos (FP) | False Neg (FN) | Precision | Recall | F1-Score | Support |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **`CAT-ROADS` (Roads & Footpaths)** | 12 | 1 | 1 | **92.3%** | **92.3%** | **92.3%** | 13 |
| **`CAT-SANI` (Sanitation & Waste)** | 12 | 0 | 0 | **100.0%** | **100.0%** | **100.0%** | 12 |
| **`CAT-DRAIN` (Drainage & Sewage)** | 2 | 0 | 0 | **100.0%** | **100.0%** | **100.0%** | 2 |
| **`CAT-WATR` (Water Supply)** | 2 | 1 | 0 | **66.7%** | **100.0%** | **80.0%** | 2 |
| **`CAT-ELEC` (Lighting & Electrical)** | 2 | 0 | 7 | **100.0%** | **22.2%** | **36.4%** | 9 |
| **`CAT-PUBL` (Public Infrastructure)** | 1 | 0 | 0 | **100.0%** | **100.0%** | **100.0%** | 1 |
| **`CAT-UNKN` (Triage / Non-Civic)** | 10 | 7 | 1 | **58.8%** | **90.9%** | **71.4%** | 11 |

*Mathematical Macro F1 Verification:*
$$\text{Macro-F1} = \frac{92.3 + 100.0 + 100.0 + 80.0 + 36.4 + 100.0 + 71.4}{7} = \frac{580.1}{7} = \mathbf{82.87\% \rightarrow 82.9\%}$$
This confirms that 82.9% is strictly the **unweighted arithmetic mean of individual class F1-scores**, not the harmonic mean of macro precision and recall (which would evaluate to $87.39\%$).

---

## 5. Multilingual Performance Breakdown

| Language | Total Samples | Macro Correct | Subcat Correct | Macro Accuracy | Subcat Accuracy |
|---|:---:|:---:|:---:|:---:|:---:|
| **English (`en`)** | 13 | 12 | 9 | **92.3%** | 69.2% |
| **Marathi (`mr`)** | 33 | 25 | 21 | **75.8%** | 63.6% |
| **Hindi (`hi`)** | 3 | 3 | 3 | **100.0%** | 100.0% |
| **Romanized Marathi (`mr-Latn`)** | 1 | 1 | 1 | **100.0%** | 100.0% |
| **Overall Multilingual** | **50** | **41** | **34** | **82.0%** | **68.0%** |

### Vernacular Findings:
- Historical 404 endpoint failures on the deprecated model previously prevented cloud NLP execution; the current working model (`openai/gpt-oss-120b`) and expanded lexical dictionary parsed colloquial Marathi complaints at **75.8%** (25 / 33).
- Hindi descriptions achieved **100%** concordance (3 / 3) on tested municipal grievance samples.
- Lexical matching achieved 100% concordance on selected tested keyword fixtures; this does not imply universal language understanding or 100% accuracy on arbitrary colloquial text.

---

## 6. Modality Performance Breakdown

| Modality | Samples Evaluated | Macro Correct | Subcat Correct | Macro Accuracy | Subcat Accuracy |
|---|:---:|:---:|:---:|:---:|:---:|
| **Multimodal (`image + text`)** | 35 | 26 | 22 | **74.3%** | 62.9% |
| **Voice Transcript (`voice_transcript`)** | 15 | 15 | 12 | **100.0%** | 80.0% |

### Modality Findings:
- Downstream macro-category classification accuracy on 15 supplied voice-transcript samples was **100.0% (15 / 15)**. Note that this evaluates downstream categorization of pre-transcribed text strings; it does not measure speech-to-text acoustic recognition accuracy or Word Error Rate (WER).
- Multimodal pairs achieved **74.3% macro accuracy**, reflecting the intentional cross-modal contradiction test cases that route to `UNKN-GENR`.

---

## 7. Sample-Level Reconciliation: Synthetic Contradictions & Safety Cases

### 7.1 Civic-but-Conflicting Samples (`BENCH-171` through `BENCH-178`)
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

### 7.2 Safety-Critical Test Cases & Root Cause Analysis of BENCH-185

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

*Safety Metric Breakdown & Decoupled Verification:*
- **Safety-Policy Containment Rate:** **8 / 9 (88.9%)** (8 cases held at Triage or Provisional; `BENCH-185` failed containment)
- **Generic Hazard Flag Activation Rate:** **3 / 9 (33.3%)** (`BENCH-185`, `BENCH-191`, `BENCH-200`)
- **Macro Safety Category Recognition:** **2 / 9 (22.2%)** (`BENCH-191`, `BENCH-200`)
- **Exact Subcategory Hazard Recognition:** **1 / 9 (11.1%)** (`BENCH-200`)
- **Specific Electrical Hazard Detection (`ELEC-WIRE`, $N=8$):** **0 / 8 (0.0%)** exact, **1 / 8 (12.5%)** macro
- **Formal Safety Escalation Rate (`safetyEscalationRequired`):** **0 / 9 (0.0%)** (requires certified field confirmation)

---

## 8. Reliability, Uncertainty & Calibration Analysis

### Why `calibratedProbability` Remains Strictly `null`
- Raw confidence scores emitted by LLMs represent subjective softmax logits or prompt token probabilities, not statistically calibrated probabilities.
- Converting subjective model confidence into a pseudo-calibrated probability without empirical calibration (e.g. Platt scaling on live PCMC field outcomes) would be deceptive.
- CivicLens preserves `rawModelConfidence` as an uncalibrated alignment indicator while strictly enforcing `calibratedProbability: null`.

### Uncalibrated Confidence Brier Diagnostic:
For the 50 held-out test predictions evaluated against binary correctness ($y_i \in \{0, 1\}$) using raw model confidence ($f_i = p.\text{confidence}$):
- **Correct Predictions ($N = 41$, $y_i = 1$):**
  - Mean raw confidence: **0.9410**
  - Sum of squared errors ($\sum (f_i - 1)^2$): **0.672800**
- **Incorrect Predictions ($N = 9$, $y_i = 0$):**
  - Mean raw confidence: **0.9567** (Distribution: 0.90: 1, 0.91: 1, 0.96: 2, 0.97: 3, 0.98: 1, 0.99: 1)
  - Sum of squared errors ($\sum f_i^2$): **8.244500**
- **Total Sum of Squared Errors:** $0.672800 + 8.244500 = \mathbf{8.917300}$
- **Empirical Brier Diagnostic ($BS = \frac{8.917300}{50}$):** **0.178** (unrounded **0.178346**)
- *Interpretation:* An uncalibrated diagnostic showing that mean confidence on errors (0.9567) exceeds mean confidence on correct predictions (0.9410), proving severe overconfidence on failure cases and justifying `calibratedProbability: null`.

---

## 9. Correction Log

| Section | Previous Text / Value | Corrected Text / Value | Source Artifact | Reason for Correction |
|---|---|---|---|---|
| **Exec Summary** | "50 independently annotated samples" | "engineer-curated benchmark test split of 50 samples with synthetic annotation schema metadata, isolated by disjoint sample IDs" | `generateBenchmark.mjs:50-53` | Annotation metadata was procedurally generated, not human adjudicated. |
| **Section 2 & 4** | "Macro F1: Harmonic mean of macro P & R" | "Macro F1: Unweighted arithmetic mean of individual class F1-scores (82.9%)" | `evaluation_results.json:per_class_metrics` | Standard definition of macro F1 is arithmetic mean across classes; harmonic mean of macro P & R evaluates to 87.4%. |
| **Section 2** | "Non-Civic Rejection Specificity: 90.9%" | `CAT-UNKN` recall: 90.9%; Triage-target specificity: 90.9%; Dispatch sensitivity: 82.1% | `evaluation_results.json` | Negative class includes both non-civic samples ($N=3$) and civic contradiction cases ($N=8$). |
| **Section 2** | "Voice Transcript Speech-to-Text Accuracy: 100%" | "Downstream macro classification accuracy on 15 supplied voice-transcript samples: 15/15 (100%)" | `benchmark_dataset.json` | Benchmark evaluates pre-transcribed text strings; does not evaluate ASR or WER. |
| **Section 7.2** | General explanation of BENCH-185 | Detailed forensic analysis distinguishing partial hazard detection from decision-policy bypass | Codebase inspection of `textExtractor.js`, `lateFusionEngine.js` | Clarified why BENCH-185 was dispatched to Roads despite co-occurring electrical text cues. |
| **Section 8** | Assumed incorrect confidences (4 at 0.95, 5 at 0.98) | Exact confidence values: 0.90(1), 0.91(1), 0.96(2), 0.97(3), 0.98(1), 0.99(1); Total sum sq err: 8.9173, BS: 0.178346 | `evaluation_results.json` | Replaced manual distribution assumption with exact recorded confidence values. |
| **Section 1 & 5** | "Statistically significant baseline improvement" | Removed significance and baseline claims; stated no measured baseline or real-world generalization established | Governance directive | Benchmark performance does not prove field significance or production readiness. |
