# CivicLens Phase 2C Evaluation & Benchmarking Framework
## Proposed Target Hypotheses, Statistical Calibration Feasibility, and Multi-Tier Test Taxonomy (Corrected)

**Document ID:** `CL-SPEC-P2C-006-REV4`  
**Version:** 2.3.3-CONTRACT-PATCH  
**Phase:** Phase 2C-A (Final Priority & Hazard Contract Patch)  
**Status:** Approved Technical Specification  
**Author:** Principal Software Architect, AI Safety Auditor  
**Approved Baseline Reference:** [PHASE_2C_ARCHITECTURE.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_ARCHITECTURE.md)  

---

## 1. Evaluation Governance & Multi-Tier Test Classification

An AI decision engine in civic governance must be evaluated with empirical transparency. CivicLens strictly defines a **Five-Tier Verification Taxonomy** to prevent confusing synthetic test passes with field validation:

```
                              FIVE-TIER VERIFICATION TAXONOMY
                                             │
      ┌──────────────────┬───────────────────┼───────────────────┬──────────────────┐
      ▼                  ▼                   ▼                   ▼                  ▼
1. UNIT TESTS      2. SYNTHETIC        3. MOCK             4. REAL             5. FIELD
   Isolated pure      FIXTURES            INTEGRATION         INTEGRATION         VALIDATION
   functions, clamp   Static mock image   Service pipelines   End-to-end with     Empirical test on
   logic, regex       & text test data    with mock GeoJSON   live PyTorch vision real municipal
   parsing.           cases.              polygons.           worker & test DB.   benchmark.
```

1. **Unit Tests:** Isolated unit validation of pure functions (e.g. formula evaluation, coordinate formatting, regex negation matching).
2. **Synthetic Fixture Tests:** Pre-fabricated mock inputs (e.g. synthetic image buffers, hypothetical component scores) used to verify internal branching.
3. **Mock Integration Tests:** Service and controller interactions evaluated against in-memory mock databases or temporary mock GeoJSON polygons. **Strict Rule: A mock GIS polygon is a test harness device and must NEVER be described as evidence of actual PCMC municipal jurisdiction.**
4. **Real Integration Tests:** Multi-service integration evaluated against live local PyTorch MobileNetV3 workers and persistent local test databases.
5. **Field Validation on Verified Municipal Data:** Formal empirical benchmarking on certified municipal datasets (`PCMC-CivicBench-1500`) with ground-truth labels established by authorized municipal inspectors.

> [!CRITICAL]
> **Hypothesis Labeling Directive:**
> All unmeasured performance figures ($\text{MAE} \le 8.0$, $\text{RMSE} \le 11.5$, $\kappa_w \ge 0.78$, $\rho \ge 0.82$, $\text{NDCG}@10 \ge 0.88$) and proposed score thresholds cited in this document are **PROPOSED RESEARCH HYPOTHESES / SYNTHETIC EXPECTATIONS**. They represent target engineering aspirations, **not** empirically measured or proven results.

---

## 2. Statistical Calibration Sample Size Audit & Feasibility Assessment

### 2.1 Sample Size Contradiction in Early Drafts
Early architectural drafts proposed fitting independent Isotonic Regression and Platt scaling models across all 24 canonical subcategories using a planned 1,500-sample dataset:
- **Sample Distribution:** 1,500 samples across 24 subcategories yields an average of $\approx 62$ samples per subcategory.
- **Split Breakdown (60% Train / 20% Cal / 20% Test):**
  - Train: $\approx 37$ samples / subcategory
  - Calibration: $\approx 12$ samples / subcategory
  - Test: $\approx 12$ samples / subcategory
- **Statistical Assessment:** Fitting non-parametric Isotonic Regression curves with only 12 data points is mathematically invalid; it causes severe step-function collapse and extreme variance. Even parametric Platt scaling ($A, B$) is severely underpowered with 12 points, risking unstable sigmoid fits.

### 2.2 Corrected Two-Tier Calibration Strategy & Feasibility Constraints

```
                              CALIBRATION SAMPLE SIZE SPECIFICATION
                                                │
                ┌───────────────────────────────┴───────────────────────────────┐
                ▼                                                               ▼
     TIER 1: MACRO-CATEGORY CALIBRATION                           TIER 2: SUBCATEGORY CALIBRATION
     Dataset: PCMC-CivicBench-1500 (Planned)                      Dataset: PCMC-CivicBench-Extended (Future)
     Model Count: 7 Macro Models                                  Model Count: 24 Subcategory Models
     Samples / Class in Cal Split: 40 - 70                        Minimum Requirement: 150 samples / subcategory
     Method: Parametric Platt Scaling / Vector Scaling            Total Dataset: 3,600+ curated instances
     Status: Target for Phase 2C Research                         Status: Formally Deferred to Phase 2D
```

### 2.3 Tier 1 Macro-Category Feasibility Prerequisites
Having 40–70 samples per macro class in the calibration split is a preliminary feasibility lower bound, **NOT an automatic guarantee of robust calibration**. The calibration pipeline must rigorously satisfy the following five statistical gates:

1. **Minimum Class-Balance Checks:** The calibration split must be audited for positive/negative balance; severe class skews within a macro category (e.g., disproportionate pothole cases vs. broken footpaths) invalidate naive logistic fitting.
2. **Calibration Sample Adequacy Assessment:** Statistical power, parameter convergence, log-loss reduction, and reliability diagram monotonicity must be verified before accepting any fitted calibrator parameters.
3. **Independent Holdout Evaluation:** Calibrators must be fitted on an independent calibration split ($20\%$) and evaluated on an unseen test split ($20\%$), never on the training or calibration data.
4. **Calibration Model Limitations:** Standard Platt scaling assumes a monotonic logistic link function between raw logits and true probabilities. If the underlying multimodal evidence distribution is non-monotonic, Platt scaling will misestimate posterior probabilities.
5. **Multiclass Probability Normalization Considerations:** Binary Platt scalers produce unnormalized scores across classes that do not sum to 1.0. Multi-class calibration (such as vector temperature scaling or Dirichlet calibration) or explicit softmax re-normalization must be applied to prevent probability distortion.
6. **Strict Null Rule:** Until these empirical acceptance criteria ($\text{ECE} < 0.05, \text{Brier} < 0.12$) are verified on holdout data, **`calibratedProbability` MUST REMAIN STRICTLY `null`**.

---

## 3. Physical Severity Engine Proposed Evaluation Metrics

Ground truth physical severity scores ($S_{\text{phys, true}} \in [0, 100]$) must be established by a panel of 3 independent municipal inspectors (Junior Civil Engineer, Sanitary Inspector, Electrical Inspector) achieving majority agreement ($\alpha \ge 0.80$).

### 3.1 Mathematical Metrics & Proposed Engineering Targets

#### Metric 1: Mean Absolute Error (MAE)
$$\text{MAE} = \frac{1}{N} \sum_{i=1}^{N} \left| \hat{S}_i - S_i \right| \quad (\textbf{Proposed Engineering Target: } \text{MAE} \le 8.0\text{ points})$$

#### Metric 2: Root Mean Squared Error (RMSE)
$$\text{RMSE} = \sqrt{\frac{1}{N} \sum_{i=1}^{N} \left( \hat{S}_i - S_i \right)^2} \quad (\textbf{Proposed Engineering Target: } \text{RMSE} \le 11.5\text{ points})$$

#### Metric 3: Weighted Cohen's Kappa ($\kappa_w$) on Quantized Severity
$$\kappa_w = 1 - \frac{\sum_{i=1}^{4} \sum_{j=1}^{4} w_{ij} O_{ij}}{\sum_{i=1}^{4} \sum_{j=1}^{4} w_{ij} E_{ij}} \quad (\textbf{Proposed Engineering Target: } \kappa_w \ge 0.78)$$

#### Metric 4: Safety-Critical Underestimation Rate ($\text{UR}_{\text{safety}}$)
$$\text{UR}_{\text{safety}} = \frac{\sum_{i \in \text{SafetyHazards}} \mathbb{I}(\hat{S}_i < 60)}{N_{\text{SafetyHazards}}} \times 100\% \quad (\textbf{MANDATORY TARGET: } \mathbf{0.0\%})$$
Any underestimation of a verified life-safety hazard constitutes an immediate failure of the engine.

---

## 4. Operational Priority Engine Proposed Evaluation Metrics

Ground truth priority order is determined by weekly operational triage lists compiled by the PCMC Ward 20 Executive Engineer.

#### Metric 1: Spearman's Rank Correlation Coefficient ($\rho$)
$$\rho = 1 - \frac{6 \sum d_i^2}{n(n^2 - 1)} \quad (\textbf{Proposed Engineering Target: } \rho \ge 0.82)$$

#### Metric 2: Kendall's Tau Rank Correlation ($\tau$)
$$\tau = \frac{C - D}{\frac{1}{2} n (n - 1)} \quad (\textbf{Proposed Engineering Target: } \tau \ge 0.68)$$

#### Metric 3: Normalized Discounted Cumulative Gain at $K$ ($\text{NDCG}@K$)
$$\text{NDCG}@10 = \frac{\text{DCG}@10}{\text{IDCG}@10} \quad (\textbf{Proposed Engineering Target: } \text{NDCG}@10 \ge 0.88)$$

---

## 5. Comprehensive Stress-Testing Battery (STB-2C)

Every implementation stage must execute the automated **Stress-Testing Battery (STB-2C)**:

1. **Test 1 — Unusable Imagery Null Verification (Synthetic Fixture):** Photos with Laplacian blur variance $<25$ or brightness $<15$ must yield $S_{\text{phys}} = \text{null}$ and $P_{\text{ops}} = \text{null}$, proving zero score fabrication.
2. **Test 2 — Vernacular Slang & Code-Switching (Unit Test):** Complex Marathi/Hindi code-switching (*"रस्त्याची चाळण झाली आहे, खड्डा खूप मोठा आहे"*) must parse correctly without exceptions.
3. **Test 3 — Zero Keyword GIS Leakage (Mock Integration):** Text saying *"हॉस्पिटल समोर कचरा"* with coordinates $2\text{ km}$ away from mock hospital polygon must award $C_{\text{loc}} = 10$ (residential), **never** $25\text{ pts}$.
4. **Test 4 — Temporal Negation Protection (Unit Test):** Historical phrases (*"मागील महिन्यात अपघात झाला होता"*) or negations (*"धोकादायक नाही"*) must not trigger immediate priority.
5. **Test 5 — Decoupled Life-Safety Priority Floor & Null Invariant (Synthetic Fixtures & Mock Integration):**
   - **Case 5A (Field-Confirmed Acute Hazard + Complete Factors → Floor Applied):**
     Synthetic fixture with `hazardEvidenceStatus === 'FIELD_CONFIRMED'`, `hazardSeverity === 'ACUTE_LETHAL'`, and complete factors ($P_{\text{ops, base}} = 72$).
     *Expected Behavior:* Base priority is CALCULATED; priority floor enforces $P_{\text{ops}} = \max(72, 85) = 85$. Dedicated indicator `isSafetyCriticalAcuteHazard = true`; canonical `hazardModel.safetyEscalationRequired = true` (and read-only projection `reviewFlags.safetyEscalationRequired = true`). Eligible for automated dispatch only if all 5 gate conditions are verified. (Example synthetic fixture: open manhole `ROAD-MANH` with $D_{\text{dim}} = 30$, $M_{\text{mat}} = 12$, $H_{\text{haz}} = 25$, $E_{\text{bio}} = 15 \implies S_{\text{phys}} = 82$, base priority 72 elevated to 85).
   - **Case 5B (Field-Confirmed Acute Hazard + Missing GIS → Score Null, Safety Escalation Active):**
     Synthetic fixture with `hazardEvidenceStatus === 'FIELD_CONFIRMED'`, `hazardSeverity === 'ACUTE_LETHAL'`, but unverified GIS layers ($C_{\text{loc}} = \text{null} \implies P_{\text{ops, base}} = \text{null}$).
     *Expected Behavior:* **Zero score fabrication.** Final score MUST remain strictly `null` (`operationalPriority.score = null`, `status = 'UNAVAILABLE_INCOMPLETE_FACTORS'`). Priority floor is NOT applied numerically. However, emergency escalation remains fully active: `isSafetyCriticalAcuteHazard = true`, `hazardModel.safetyEscalationRequired = true`, high-priority notification queued/tracked, held at Central Triage Desk.
   - **Case 5C (Provisional Acute Hazard + Complete Factors → Base Priority Calculated, No Field Floor, Dispatch Blocked):**
     Synthetic fixture with `decisionState === 'PROVISIONAL'`, `hazardEvidenceStatus === 'PROVISIONAL'`, `hazardSeverity === 'ACUTE_LETHAL'`, and complete factors ($P_{\text{ops, base}} = 65$).
     *Expected Behavior:* Base priority is CALCULATED: $P_{\text{ops}} = P_{\text{ops, base}} = 65$. A provisional complaint MAY receive a calculated base operational priority if physical severity and every required contextual factor are independently available and valid. However: (a) No field-confirmed safety floor is applied ($P_{\text{ops}} = 65$, not $85$); (b) Dedicated indicator `isSafetyCriticalAcuteHazard = null` (unconfirmed on-site); (c) Urgent supervisory alert triggers independently (`hazardModel.safetyEscalationRequired = true`); (d) Automated contractor work orders remain **strictly blocked** (`dispatchGatePassed = false`); and (e) Complaint is retained at Central Triage Desk under `PROVISIONAL_INSPECTION_REQUIRED`.
   - **Case 5D (Provisional Acute Hazard + Missing GIS → Score Null, Urgent Escalation Active):**
     Synthetic fixture with `hazardEvidenceStatus === 'PROVISIONAL'`, `hazardSeverity === 'ACUTE_LETHAL'`, and missing GIS ($C_{\text{loc}} = \text{null}$).
     *Expected Behavior:* **Zero score fabrication.** Final score MUST remain strictly `null` (`UNAVAILABLE_INCOMPLETE_FACTORS`). Urgent supervisory escalation triggers independently (`hazardModel.safetyEscalationRequired = true`, notification queued with `notificationTracking`, routed to Central Triage Desk).
6. **Test 6 — Independent Emergency Escalation & Notification Audit Verification (Mock Integration):**
   - Verify that when an acute hazard is detected provisionally or confirmed, `notificationTracking` correctly initializes in `PENDING` state with synthetic fixture recipient, transitions to `DISPATCHED` upon mock delivery confirmation, or records `failureReason` on simulated gateway timeout (`FAILED`).
   - Verify that a notification status of `FAILED` or `NOT_ATTEMPTED` does **not** alter `hazardDetected`, `hazardSeverity`, or `safetyEscalationRequired`.
   - Verify that mock recipient IDs are clearly isolated as test fixtures, with zero simulated real PCMC personnel.
