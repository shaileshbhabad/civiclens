# CivicLens Phase 2: Evaluation Framework & Benchmark Protocol (Corrected)
## Statistical Metrics, Planned Dataset Specification & Scientific Validation Protocol

**Document ID:** `CL-ARCH-P2-009-REV2`  
**Version:** 2.0.0-PROPOSED-CORRECTED  
**Status:** Architectural Blueprint (Phase 2A Gate)  
**Author:** CivicLens AI Quality & Evaluation Working Group  

---

## 1. Executive Summary & Zero Fabrication Mandate

In municipal governance systems, unverified AI metrics lead directly to real-world failures: misrouted emergency repairs, uncollected hazardous waste, and citizen disenfranchisement.

> [!CAUTION]
> **ZERO FABRICATION & PLANNED DATASET MANDATE:**
> 1. **No Existing Benchmark Claimed:** The `PCMC-CivicBench-1500` dataset described herein is a **planned future benchmark dataset specification**. No empirical benchmark accuracy, latency, or F1 scores are claimed in Phase 2A because the dataset curation has not yet taken place.
> 2. **Proposed Targets vs. Measured Results:** All performance metrics specified below are **proposed engineering targets (hypotheses)** to be evaluated during Phase 2 testing.
> 3. **Statistical Rigor:** All reported evaluation metrics MUST include 95% confidence intervals and per-class breakdowns.

---

## 2. Proposed Metric Targets & Mathematical Formulations

```mermaid
graph LR
    A[Planned Dataset] --> B[Classification: Micro/Macro F1 & Per-Class Recall]
    A --> C[Confidence Calibration: ECE & Brier Score]
    A --> D[Severity & Priority: MAE & Spearman Rank]
    A --> E[Duplicate Intelligence: Precision-Recall & FPR@95% Recall]
    A --> F[Resolution Verification: FAR & FRR with CI]
```

### 2.1 24-Class Taxonomy Classification vs. Unknown/OOD Treatment

#### A. Supported 24 Municipal Subcategories ($K = 24$)
The primary multi-class classification evaluation is computed **strictly over the 24 supported municipal classes**:
$$F_{1,\text{macro}}^{(24)} = \frac{1}{24} \sum_{k=1}^{24} F_{1,k}, \quad F_{1,\text{micro}}^{(24)} = \frac{\sum_{k=1}^{24} \text{TP}_k}{\sum_{k=1}^{24} \left(\text{TP}_k + 0.5(\text{FP}_k + \text{FN}_k)\right)}$$
- **Proposed Target:** $F_{1,\text{macro}}^{(24)} \ge 0.85$ (Proposed Target)
- **Confidence Interval:** Evaluated via $1,000$-sample stratified bootstrap: report $95\%$ CI: $[F_{1,\text{lower}}, F_{1,\text{upper}}]$.

> [!IMPORTANT]
> **Separation of Unknowns from Core 24-Class F1:**
> To prevent non-municipal submissions (e.g. spam, civil disputes) from artificially inflating or masking classification performance, `UNKN-GENR` does NOT participate in $F_{1,\text{macro}}^{(24)}$. 

#### B. Out-of-Distribution & Triage Metrics (Evaluated Separately)
1. **Unsupported / Non-Municipal Detection ($F_{1,\text{unsupported}}$):**
   Evaluates how accurately the system assigns `UNKN-GENR` to out-of-scope submissions (railway land, civil court disputes, private property).
   - **Proposed Target:** $F_{1,\text{unsupported}} \ge 0.80$
2. **Evidence Usability Screening Accuracy ($A_{\text{usability}}$):**
   Evaluates binary identification of `INSUFFICIENT_EVIDENCE` (pitch-black, heavily motion-blurred images, blank text).
   - **Proposed Target:** $A_{\text{usability}} \ge 0.92$
3. **Contradiction Detection Recall ($R_{\text{conflict}}$):**
   Evaluates the system's ability to trigger `CONFLICTING` state when visual and textual evidence point to conflicting macro-categories.
   - **Proposed Target:** $R_{\text{conflict}} \ge 0.88$

---

### 2.2 Canonical Safety-Critical Class Recall Registry

The safety-critical evaluation is derived directly from the canonical taxonomy registry's `Safety Critical?` field. Exactly **nine (9)** subcategories represent immediate threats to human life, public health, or structural integrity:

$$\mathcal{S}_{\text{safety}} = \{ \text{ROAD-MANH}, \, \text{SANI-DEAD}, \, \text{DRAIN-SEWG}, \, \text{WATR-CONT}, \, \text{ELEC-WIRE}, \, \text{ELEC-POLE}, \, \text{ELEC-SPRK}, \, \text{PUBL-TREE}, \, \text{PUBL-STRU} \}$$

#### Class-Wise and Aggregated Safety Recall Evaluation:
1. **Per-Class Recall Floor ($R_k$):**
   For every safety-critical class $k \in \mathcal{S}_{\text{safety}}$, recall is evaluated independently with Wilson score $95\%$ confidence intervals:
   $$R_k = \frac{\text{TP}_k}{\text{TP}_k + \text{FN}_k} \ge 0.90 \quad \text{for every } k \in \mathcal{S}_{\text{safety}} \quad \text{(Mandatory Floor Target)}$$
2. **Aggregated Safety-Critical Macro Recall ($R_{\text{safety,macro}}$):**
   The unweighted macro-average across all 9 safety-critical classes:
   $$R_{\text{safety,macro}} = \frac{1}{9} \sum_{k \in \mathcal{S}_{\text{safety}}} R_k \ge 0.95 \quad \text{(Proposed Target)}$$
   *Any model release failing either the individual $0.90$ floor on any of the 9 classes or the aggregated $0.95$ macro target is automatically blocked.*

---

### 2.3 Confidence Calibration
Evaluates whether model-reported probabilities correspond to empirical accuracy:
- **Expected Calibration Error (ECE):**
  $$\text{ECE} = \sum_{m=1}^M \frac{|B_m|}{N} \left| \text{acc}(B_m) - \text{conf}(B_m) \right|$$
  - **Proposed Target:** $\text{ECE} \le 0.05$ across $M=10$ bins.
- **Brier Score:**
  $$\text{Brier} = \frac{1}{N} \sum_{i=1}^N \sum_{k=1}^K (p_{ik} - y_{ik})^2$$

### 2.3 Physical Severity & Operational Priority
- **Mean Absolute Error (MAE):**
  $$\text{MAE} = \frac{1}{N} \sum_{i=1}^N \left| S_{\text{pred}, i} - S_{\text{ground\_truth}, i} \right|$$
  - **Proposed Target:** $\text{MAE} \le 7.0\text{ points}$ on $[0, 100]$ scale.
- **Spearman's Rank Correlation ($\rho$):**
  $$\rho = 1 - \frac{6 \sum d_i^2}{n(n^2 - 1)}$$
  - **Proposed Target:** $\rho \ge 0.85$ against municipal expert consensus.

### 2.4 Duplicate Intelligence (Pairwise Classification)
- **False Positive Rate at 95% Recall ($\text{FPR}_{95}$):**
  To prevent erroneously merging distinct defects across parallel lanes:
  $$\text{FPR}_{95} = \left. \frac{\text{FP}}{\text{FP} + \text{TN}} \right|_{\text{Recall}=0.95}$$
  - **Proposed Target:** $\text{FPR}_{95} \le 0.03$ (Proposed Target).

### 2.5 Resolution Verification
- **False Acceptance Rate (FAR - Erroneously certifying fake/incomplete repair):**
  $$\text{FAR} = \frac{\text{False Positive Verifications}}{\text{Total Incomplete Repairs}}$$
  - **Proposed Target:** $\text{FAR} \le 2.0\%$ (Wilson $95\%$ Score Interval: $[\text{FAR}_{\text{lower}}, \text{FAR}_{\text{upper}}]$).
- **False Rejection Rate (FRR - Erroneously rejecting genuine repair):**
  $$\text{FRR} = \frac{\text{False Rejection Verifications}}{\text{Total Truly Remediated Repairs}}$$
  - **Proposed Target:** $\text{FRR} \le 5.0\%$.

---

## 3. Planned Benchmark Dataset Specification (`PCMC-CivicBench-1500`)

### 3.1 Planned Dataset Composition
- **Target Size:** 1,500 curated municipal civic reports from the PCMC/PMC urban context.
- **Planned Subcategory Coverage:** Minimum 50 samples per canonical subcategory across all 24 classes.
- **Multilingual Stratification:**
  - Marathi (`mr`): $40\%$ ($600$ planned samples)
  - Hindi (`hi`): $30\%$ ($450$ planned samples)
  - English (`en`): $30\%$ ($450$ planned samples)
  - Code-Switching (Marathi-English / Hindi-English): Minimum $25\%$ of textual samples.

### 3.2 Data Leakage Prevention Protocol
To prevent data leakage between training, calibration, and test sets:
1. **Incident-Level Group Splitting:**
   Photos taken of the same physical defect from different angles or by different citizens MUST be assigned to the SAME split.
2. **Spatial-Temporal Bounding Split:**
   Split assignments are clustered by municipal ward and date range:
   - Train ($60\%$): Wards 1 to 20 (Dates: Q1–Q2)
   - Calibration ($20\%$): Wards 21 to 26 (Dates: Q3)
   - Holdout Test ($20\%$): Wards 27 to 32 (Dates: Q4)
   *This ensures the test set evaluates generalization to unseen geographical sectors and weather seasons.*

### 3.3 Multi-Annotator Protocol & Disagreement Adjudication
1. **Annotator Panel:**
   Each candidate sample is independently evaluated by three municipal domain specialists:
   - Civil Junior Engineer (Roads & Infrastructure)
   - Health Inspector / Sanitation Mukadam
   - Municipal Grievance Redressal Coordinator
2. **Inter-Annotator Agreement Target:**
   Evaluated using Fleiss' Kappa:
   $$\kappa = \frac{\bar{P} - \bar{P}_e}{1 - \bar{P}_e} \ge 0.70 \quad \text{(Target Inter-Annotator Reliability)}$$
3. **Adjudication:**
   - 3-way agreement: Ground truth confirmed.
   - 2-to-1 majority: Majority label accepted; minority noted in uncertainty metadata.
   - 3-way split: Adjudicated by a Senior Executive Engineer or discarded from the benchmark.

---

## 4. Automated CI Regression Gates (Planned Execution)

When the benchmark dataset is collected, automated evaluation will execute in CI (`.github/workflows/ci.yml`):
- PR builds will be blocked if:
  1. Aggregated safety-critical recall $R_{\text{safety,macro}} < 0.95$ across the 9 safety classes.
  2. Any individual safety-critical subcategory recall $R_k < 0.90$ ($k \in \mathcal{S}_{\text{safety}}$).
  3. Core 24-class macro F1 drops: $\Delta F_{1,\text{macro}}^{(24)} < -0.01$ relative to baseline.
  4. False Acceptance Rate ($\text{FAR}$) on resolution verification exceeds $0.02$ ($2.0\%$).
