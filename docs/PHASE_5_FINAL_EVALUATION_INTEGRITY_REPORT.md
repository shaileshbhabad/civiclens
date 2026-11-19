# CivicLens Phase 5: Final Evaluation Integrity Reconciliation Report

**Document ID:** `CL-PHASE5-INTEGRITY-001-REV4`  
**Date:** November 19, 2026  
**Auditor:** Senior Multimodal AI Researcher & Independent Reliability Auditor  
**Scope:** Final mathematical and governance reconciliation of benchmark dataset distributions, classification vs. safety-containment metrics, uncalibrated Brier diagnostics, model configuration, and annotation provenance.  
**Source of Truth Files:**
- `data/evaluation/benchmark_dataset.json` (200 ground-truth samples)
- `data/evaluation/dataset_manifest.json` (dataset schema and distributions)
- `data/evaluation/evaluation_results.json` (50 held-out test predictions)
- `server/src/services/evidence/textExtractor.js` (runtime NLP configuration)
- `server/src/services/groqService.js` (runtime Groq configuration)
- `server/src/services/evidence/lateFusionEngine.js` (late-fusion decision matrix)
- `data/evaluation/generateBenchmark.mjs` (benchmark generator logic)

---

## 1. Verified Dataset Statistics & Ground Truth Reconciliation

Every dataset statistic was recalculated programmatically from `data/evaluation/benchmark_dataset.json` and reconciled with `data/evaluation/dataset_manifest.json`.

### 1.1 Reconciliation of Civic Defects vs. Non-Civic Submissions
A superficial comparison between `is_civic_defect` (143 true, 57 false) and `ground_truth_macro` (135 departmental civic, 65 `CAT-UNKN`) appears contradictory unless the underlying data schema is examined:

1. **`is_civic_defect` (Domain Attribute):**
   - Indicates whether the sample depicts or describes an authentic municipal defect in the physical world.
   - **`is_civic_defect: true`:** Exactly **143 samples** (71.5%).
   - **`is_civic_defect: false`:** Exactly **57 samples** (28.5%) (pure non-civic noise: selfies, clean roads, indoor rooms, birthday greetings, microphone checks).
2. **`ground_truth_macro` (7-Class Municipal Dispatch Target):**
   - Represents the target routing department for municipal resolution:
     - 6 Departmental Civic Categories: **135 samples** (`CAT-ROADS`: 48, `CAT-SANI`: 45, `CAT-DRAIN`: 10, `CAT-WATR`: 10, `CAT-ELEC`: 17, `CAT-PUBL`: 5). All 135 samples have `is_civic_defect === true`.
     - 1 Triage Category (`CAT-UNKN`): **65 samples** total.
3. **The 8 Cross-Modal Contradiction Samples (`BENCH-171` through `BENCH-178`):**
   - In `generateBenchmark.mjs` (lines 212–223), 8 multimodal test samples were constructed pairing a real roadside garbage photograph with Marathi text reporting a burst water pipeline (`पिण्याच्या पाण्याची पाईपलाईन फुटली आहे रस्ता जलमय झाला आहे`).
   - Both inputs are real civic defects (`is_civic_defect: true`).
   - However, because the visual evidence (Sanitation) directly contradicts the textual evidence (Water Supply), late-fusion rules strictly prohibit dispatching to either department without field inspection. Therefore, the ground-truth macro dispatch label was assigned to **`CAT-UNKN`** (`subcat: UNKN-GENR`, `has_evidence_conflict: true`).
4. **Mathematical Reconciliation:**
   $$\text{Departmental Civic Targets (135)} + \text{Cross-Modal Conflicting Civic Samples (8)} = \mathbf{143\text{ Civic Defects}}$$
   $$\text{Pure Non-Civic Noise Samples (57)} + \text{Cross-Modal Conflicting Civic Samples (8)} = \mathbf{65\text{ CAT-UNKN Targets}}$$
   *Auditor Conclusion:* Both figures (143 civic defects and 65 `CAT-UNKN` targets) are **mathematically and semantically valid**; they represent distinct schema dimensions (underlying civic defect presence vs. single-department dispatch target).

### 1.2 Distribution Across Splits
- **Split Isolation:** Verified programmatically via set intersection of sample IDs (`dev` $\cap$ `val` = 0; `dev` $\cap$ `test` = 0; `val` $\cap$ `test` = 0). Split isolation is verified strictly as disjoint sample IDs in repository files; development-access history prior to evaluation was not independently established through access logging.

| Metric / Dimension | Dev (50%) | Val (25%) | Test (25%) | Total Dataset |
| :--- | :---: | :---: | :---: | :---: |
| **Total Samples** | **100** | **50** | **50** | **200** |
| **Civic Defects (`is_civic_defect: true`)** | 50 | 46 | 47 | **143** (71.5%) |
| **Non-Civic Submissions (`is_civic_defect: false`)** | 50 | 4 | 3 | **57** (28.5%) |
| — `CAT-ROADS` (Roads & Traffic) | 25 | 10 | 13 | **48** (24.0%) |
| — `CAT-SANI` (Sanitation & Waste) | 25 | 8 | 12 | **45** (22.5%) |
| — `CAT-DRAIN` (Drainage & Storm) | 0 | 8 | 2 | **10** (5.0%) |
| — `CAT-WATR` (Water Supply) | 0 | 8 | 2 | **10** (5.0%) |
| — `CAT-ELEC` (Electrical & Power) | 0 | 8 | 9 | **17** (8.5%) |
| — `CAT-PUBL` (Public Assets) | 0 | 4 | 1 | **5** (2.5%) |
| — `CAT-UNKN` (Triage / Non-Civic) | 50 | 4 | 11 | **65** (32.5%) |
| **Safety-Critical Samples** | 0 | 13 | 9 | **22** (11.0%) |

---

## 2. Recalculated Held-Out Test Metrics & Metric Terminology

### 2.1 Metric Terminology Correction (`CAT-UNKN Recall` vs. Specificity)
In previous reports, the 10 / 11 correct predictions on `CAT-UNKN` were labeled as "Non-Civic Rejection Specificity". Because `CAT-UNKN` includes both non-civic samples ($N=3$) and genuine civic complaints with conflicting evidence ($N=8$), describing the entire negative class as "non-civic" was incorrect.

1. **Multiclass Class-Specific Recall (`CAT-UNKN`):**
   - For class $k = \text{CAT-UNKN}$, Ground Truth Support = 11.
   - The model correctly predicted 10 as `CAT-UNKN` ($TP_{\text{UNKN}} = 10$).
   - One sample (`BENCH-176`) was predicted as `CAT-WATR` ($FN_{\text{UNKN}} = 1$).
   - **`CAT-UNKN Recall`:** $\frac{10}{10 + 1} = \frac{10}{11} = \mathbf{90.91\% \rightarrow 90.9\%}$ [Wilson 95% CI: 62.3% – 98.4%].
2. **Binary Framing Definition (Departmental Dispatch vs. Triage Rejection):**
   - **Positive Class ($P$):** Departmental Dispatch Target ($N=39$ in test split).
   - **Negative Class ($N$):** Central Triage Target (`CAT-UNKN`, $N=11$ in test split, containing 3 non-civic samples and 8 cross-modal contradiction samples).
   - **Confusion Matrix:** $TP = 32$, $FP = 1$ (`BENCH-176`), $TN = 10$, $FN = 7$ (`BENCH-151`, `BENCH-179`–`184`).
   - **Triage-Target Specificity / Dispatch-Rejection Specificity:** $\frac{TN}{TN + FP} = \frac{10}{10 + 1} = \mathbf{90.9\%}$ [Wilson 95% CI: 62.3% – 98.4%].
   - **Departmental Dispatch Sensitivity:** $\frac{TP}{TP + FN} = \frac{32}{32 + 7} = \mathbf{82.1\%}$ [Wilson 95% CI: 67.3% – 91.0%].

### 2.2 Primary Test Metric Summary (50 Held-Out Samples)

| Evaluation Metric | Measured Value | 95% Confidence Interval (Wilson Score, $z=1.96$) | Operational Target | Status |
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

*Mathematical Definitions & Confidence Interval Note:*
- **Macro-F1 (82.9%):** Strictly defined as the **unweighted arithmetic mean of individual class F1-scores** ($\frac{92.3 + 100.0 + 100.0 + 80.0 + 36.4 + 100.0 + 71.4}{7} = \mathbf{82.87\% \rightarrow 82.9\%}$). It is **not** the harmonic mean of macro precision and macro recall (which evaluates to 87.39%).
- **Confidence Intervals:** Standard binomial Wilson score intervals are not mathematically valid for macro-averaged aggregate metrics across classes with unequal sample support; those are marked `—`.
- **Statistical Significance Disclaimer:** The measured 82.0% macro accuracy with Wilson 95% CI [69.2%, 90.2%] does not prove statistical significance against a formal baseline, as no empirical pre-Phase 5 baseline benchmark was measured. Real-world municipal generalization has not been established.

---

## 3. Actual Confusion Matrix (Held-Out Test Split, $N=50$)

Rows represent **Ground Truth** ($N=50$), columns represent **Model Output** ($N=50$):

```text
Actual \ Predicted     ROADS    SANI   DRAIN    WATR    ELEC    PUBL    UNKN   Total (Support)
---------------------------------------------------------------------------------------------
CAT-ROADS                 12       0       0       0       0       0       1                13
CAT-SANI                   0      12       0       0       0       0       0                12
CAT-DRAIN                  0       0       2       0       0       0       0                 2
CAT-WATR                   0       0       0       2       0       0       0                 2
CAT-ELEC                   1       0       0       0       2       0       6                 9
CAT-PUBL                   0       0       0       0       0       1       0                 1
CAT-UNKN                   0       0       0       1       0       0      10                11
---------------------------------------------------------------------------------------------
Total Predicted           13      12       2       3       2       1      17                50
```

---

## 4. Sample-Level Reconciliation: Synthetic Contradictions & Safety Cases

### 4.1 Civic-but-Conflicting Samples (`BENCH-171` through `BENCH-178`)
Real roadside garbage photograph paired with authentic Marathi water leak text (`पिण्याच्या पाण्याची पाईपलाईन फुटली आहे`). Both modalities depict real civic issues (`is_civic_defect: true`), but inter-modal contradiction forces the single-department dispatch target to `CAT-UNKN` (`UNKN-GENR`):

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

### 4.2 Safety-Critical Test Cases & Root Cause Analysis of BENCH-185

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

## 5. Recalculation of the Brier Diagnostic from Source Data

Recalculated directly from all 50 prediction records in `data/evaluation/evaluation_results.json`:
$$BS = \frac{1}{N} \sum_{i=1}^{N} (f_i - y_i)^2$$
Where $f_i$ is `prediction.confidence` and $y_i = \mathbb{I}(\text{actual\_macro} == \text{predicted\_macro}) \in \{0, 1\}$.

### 5.1 Exact Arithmetic Breakdown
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
4. **Total Squared-Error Sum:**
   $$0.672800 + 8.244500 = \mathbf{8.917300}$$
5. **Final Brier Diagnostic:**
   $$BS = \frac{8.917300}{50} = \mathbf{0.178346} \quad (\text{Standard rounded: } \mathbf{0.178})$$

### 5.2 Diagnostic Meaning & Calibration Guardrail
- **Overconfidence on Errors:** Mean confidence on incorrect predictions (**0.9567**) exceeds mean confidence on correct predictions (**0.9410**). This proves that raw model confidence is severely overconfident on failure cases.
- **Contract Enforcement:** Calling this value a "calibrated Brier score" is strictly prohibited. It is an **uncalibrated error diagnostic**. The Mongoose and API contracts strictly enforce `calibratedProbability: null`.

---

## 6. Audit of Annotation Provenance

### 6.1 Inspection Findings
Inspection of `data/evaluation/generateBenchmark.mjs` (lines 50–53) confirms:
```javascript
annotator_1_subcat: data.subcat,
annotator_2_subcat: data.ann2 || data.subcat,
annotator_agreement: data.ann2 && data.ann2 !== data.subcat ? 'ADJUDICATED_RESOLVED' : 'FULL_AGREEMENT',
adjudicator_notes: data.notes || 'Unanimous ground-truth classification.'
```

### 6.2 Audit Conclusion & Retraction
1. **Procedural Generation:** The inter-annotator fields were procedurally generated by the scaffolding script.
2. **Absence of Independent Dual Records:** No raw multi-annotator CSV logs or independent officer adjudication records exist on disk.
3. **Formal Downgrade:** Previous claims of "double-blind independent human annotation with 195/200 agreement" are formally retracted. The benchmark is accurately documented as an **engineer-curated multi-modal benchmark with synthetic annotation schema metadata**.

---

## 7. Model Identifier Reconciliation

1. **Active Configured Model:** `server/src/services/evidence/textExtractor.js` (line 468) and `server/src/services/groqService.js` (lines 90 and 705) explicitly target **`openai/gpt-oss-120b`**. This is the sole text inference model active during the evaluation.
2. **Historical Failed Model:** `llama3-8b-8192` was an older model endpoint that was decommissioned by Groq, returning HTTP 404 errors during early development.
3. **Historical Documentation Reference:** `llama-3.3-70b-versatile` was cited in interim documentation and remains as a legacy provenance string (`'Groq_Llama3.3_70B'`) in `textExtractor.js:505`, but was not the configured API target.
4. **Active Vision Model:** `qwen/qwen3.8-27b` is configured in `visualExtractor.js:315` and `resolutionVerificationService.js:182`.

---

## 8. Voice Metric Terminology Correction

Across all reports, claims of "Speech-to-text accuracy", "STT accuracy", or "Voice recognition accuracy" are formally replaced with:
**Downstream macro-category classification accuracy on 15 supplied voice-transcript samples: 15 / 15 (100.0%).**
*Governance Notice:* The benchmark evaluates downstream classification of pre-supplied text transcripts; it does not measure speech-to-text acoustic recognition accuracy or Word Error Rate (WER).

---

## 9. Downgraded & Removed Unsupported Claims

1. **Benchmark Provenance:** Described strictly as an engineer-curated dataset with synthetic annotation metadata.
2. **Split Isolation:** Described strictly as disjoint sample IDs in repository files; development-access history prior to evaluation was not independently established through access logging.
3. **Baseline Improvement Claims:** Removed all numerical baseline improvement percentages (+47%, +48%) that relied on estimated pre-Phase 5 accuracy.
4. **Lexical Coverage:** Downgraded universal "100% lexical pass rate" claims to 100% lexical match rate across tested keyword fixtures; this does not imply universal multilingual understanding or 100% language accuracy.
5. **Real-World PCMC Performance:** 82% benchmark accuracy is not presented as proof of real-world municipal field performance; production readiness cannot be established solely from synthetic benchmark performance.
6. **Hazard Misrouting:** The synthetic benchmark does not establish a real-world hazard misrouting probability.

---

## 10. Correction Log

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

## 11. Final Independent Audit Verdict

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
