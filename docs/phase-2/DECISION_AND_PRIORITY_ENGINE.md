# CivicLens Decision, Uncertainty & Priority Architecture (Corrected)
## Calibrated Decision Engine, Multi-Dimensional Separation & Hypothesis Formalization

**Document ID:** `CL-ARCH-P2-004-REV2`  
**Version:** 2.0.0-PROPOSED-CORRECTED  
**Status:** Architectural Blueprint (Phase 2A Gate)  
**Author:** CivicLens AI Systems & Principal Engineering Group  

---

## 1. Separation of Concerns: Multi-Dimensional Evaluation Framework

A critical architectural hazard in civic intelligence systems is conflating orthogonal dimensions of complaint assessment into a single blended score. CivicLens Phase 2 enforces strict mathematical separation across **five distinct assessment dimensions**:

```
[Citizen Submission]
        │
        ├── Modality Quality Analysis ──────────────> Evidence Quality Score (Q_evid in [0, 100] or null)
        │
        ├── Multimodal Classification ──────────────> 1. Raw Model Confidence (c_raw in [0, 1])
        │                                             2. Calibrated Probability (p_cal in [0, 1] or null)
        │
        ├── Physical Defect Analysis ───────────────> Physical Severity (S_phys in [0, 100] or null)
        │
        └── Operational Context & GIS Analysis ─────> Operational Priority (P_ops in [0, 100] or null)
```

### 1.1 Formal Dimension Definitions
1. **Evidence Quality ($Q_{\text{evid}} \in [0, 100]$ or `null`):**
   An objective measurement of input signal fidelity (e.g. image Laplacian sharpness, luminance uniformity, audio signal-to-noise ratio, text word count). If inputs are corrupted, $Q_{\text{evid}}$ flags `INSUFFICIENT_EVIDENCE`.
2. **Raw Model Confidence ($c_{\text{raw}} \in [0, 1]$):**
   The uncalibrated softmax probability or logit emitted by the LLM or vision classifier. **Raw model confidence is NEVER used for automated municipal actions.**
3. **Calibrated Classification Probability ($p_{\text{cal}} \in [0, 1]$ or `null`):**
   Statistically mapped posterior probability derived through empirical Platt scaling or isotonic regression on held-out municipal datasets. If the model is uncalibrated, $p_{\text{cal}}$ is explicitly `null`.
4. **Physical Severity ($S_{\text{phys}} \in [0, 100]$ or `null`):**
   An engineering measurement of the physical defect's structural dimensions, material destruction, and localized danger. **It does not reflect municipal dispatch urgency.**
5. **Operational Priority ($P_{\text{ops}} \in [0, 100]$ or `null`):**
   An administrative score determining queue scheduling, SLA urgency, and contractor dispatch, incorporating physical severity, sensitive zone multipliers, citizen cluster volume, and SLA elapsed time.

---

## 2. Decision State Machine & Uncertainty Protocol

Every submission is deterministically evaluated into exactly one of six formal **Decision States**:

```mermaid
stateDiagram-v2
    [*] --> Ingestion
    Ingestion --> MultimodalEvidenceAnalysis

    MultimodalEvidenceAnalysis --> CONFIRMED: High Agreement & Validated Calibrated Prob (>=0.80)
    MultimodalEvidenceAnalysis --> PROVISIONAL: Single Modality or Moderate Calibrated Prob (0.55-0.79)
    MultimodalEvidenceAnalysis --> CONFLICTING: Visual & Text Models Strongly Disagree
    MultimodalEvidenceAnalysis --> INSUFFICIENT_EVIDENCE: Unusable Quality or Missing Inputs
    MultimodalEvidenceAnalysis --> UNSUPPORTED_CATEGORY: Non-Municipal Purview
    MultimodalEvidenceAnalysis --> MANUAL_REVIEW_REQUIRED: Safety Hazards, Border Cases, Uncalibrated

    CONFIRMED --> TargetDepartment: Verified Rule Dispatch
    PROVISIONAL --> TargetDepartment: Flagged 'Provisional Inspection Required'
    CONFLICTING --> CentralTriageDesk: Human Disambiguation
    INSUFFICIENT_EVIDENCE --> CitizenFeedback: Request Additional Photo
    UNSUPPORTED_CATEGORY --> CentralTriageDesk: Human Jurisdictional Review
    MANUAL_REVIEW_REQUIRED --> CentralTriageDesk: Junior Engineer Queue
```

### State Definitions & Operational Rules:

| Decision State | Criteria | Automated Action Permitted? | Queue Destination |
| :--- | :--- | :---: | :--- |
| **`CONFIRMED`** | Visual and text extractors agree on the same canonical subcategory with empirical calibrated probability $p_{\text{cal}} \ge 0.80$. | **YES** | Target Department (Automated Work Order). |
| **`PROVISIONAL`** | Only one modality available, or calibrated probability $p_{\text{cal}} \in [0.55, 0.79]$. | **YES (With Flag)** | Target Department (Tagged `Provisional Inspection Required`). |
| **`CONFLICTING`** | Visual and text models predict completely different macro-categories with confidence $\ge 0.70$ each. | **NO** | `Central Triage Desk` (Human supervisor resolves conflict). |
| **`INSUFFICIENT_EVIDENCE`** | Image Laplacian variance $<60$ or unreadable, description $<8$ characters. | **NO** | Citizen notification requesting clear evidence. Ticket status stays `submitted`. |
| **`UNSUPPORTED_CATEGORY`** | Private landlord disputes, judicial matters, central military or railway zones. | **NO** | `Central Triage Desk` for manual confirmation and polite citizen advice. |
| **`MANUAL_REVIEW_REQUIRED`** | Safety-critical hazard (`isSafetyHazard: true`), uncalibrated model, or edge cases. | **NO** | `Central Triage Desk` (Immediate alert to Ward Junior Engineer). |

---

## 3. Labelled Data & Calibration Protocol

> [!IMPORTANT]
> **Zero Calibration Fabrication Rule:**
> Model calibration cannot be assumed or hardcoded. Until Platt scaling parameters ($A, B$) are fit on real, annotated municipal data, $p_{\text{cal}}$ MUST remain `null`, and the decision state MUST default to `MANUAL_REVIEW_REQUIRED` or `PROVISIONAL`.

### 3.1 Dataset Requirements for Calibration
To calibrate confidence scores for the 24 canonical subcategories:
1. **Sample Size:** Minimum 1,200 curated, non-redundant municipal complaint submissions (minimum 50 verified instances per subcategory).
2. **Annotation Protocol:** Independent multi-annotator labelling by municipal domain experts (Civil JE, Sanitation Mukadam, Electrical Inspector). Ground truth requires $2/3$ majority consensus.
3. **Evaluation Split:** $60\%$ train, $20\%$ calibration, $20\%$ holdout test. Cross-incident spatial-temporal grouping must be enforced to prevent data leakage.

---

## 4. Proposed Scoring Models (Research Hypotheses)

> [!WARNING]
> **RESEARCH HYPOTHESIS NOTICE:**
> All formulas, weights, thresholds, and point distributions specified below are **unvalidated research hypotheses**. They represent proposed starting models that MUST undergo empirical validation against municipal field redressing datasets prior to being granted authority to automate dispatch or SLA assignment.

### 4.1 Proposed Physical Severity Formulation ($S_{\text{phys}}$) — Hypothesis H1
Physical severity is hypothesized to follow a bounded additive formulation:

$$S_{\text{phys}} = \min\left(100, \, D_{\text{dim}} + M_{\text{mat}} + H_{\text{haz}} + E_{\text{bio}}\right)$$

Where proposed point distributions are:
1. **Defect Dimension Score ($D_{\text{dim}} \in [0, 40]$):**
   - Area $< 0.2\text{ m}^2$ or depth $< 3\text{ cm}$: $10\text{ pts}$ (Hypothesis)
   - Area $0.2 - 1.0\text{ m}^2$ or depth $3 - 8\text{ cm}$: $25\text{ pts}$ (Hypothesis)
   - Area $> 1.0\text{ m}^2$ or depth $> 8\text{ cm}$: $40\text{ pts}$ (Hypothesis)
2. **Material Degradation Score ($M_{\text{mat}} \in [0, 20]$):**
   - Surface wear only: $5\text{ pts}$
   - Sub-base gravel exposed / masonry fractured: $12\text{ pts}$
   - Complete structural collapse / deep void: $20\text{ pts}$
3. **Immediate Physical Hazard Score ($H_{\text{haz}} \in [0, 25]$):**
   - No acute danger: $0\text{ pts}$
   - Trip/skid hazard on pedestrian walkway: $10\text{ pts}$
   - Carriageway traffic hazard: $18\text{ pts}$
   - Exposed live wire or open manhole: $25\text{ pts}$
4. **Biohazard & Health Impact ($E_{\text{bio}} \in [0, 15]$):**
   - Inert debris / dry waste: $0\text{ pts}$
   - Organic rotting household garbage: $8\text{ pts}$
   - Raw sewage leak or decomposing carcass: $15\text{ pts}$

*If visual evidence is unavailable or degraded, $S_{\text{phys}}$ MUST remain `null`. NO DEFAULT VALUE (such as 15 or 50) MAY BE ASSIGNED.*

### 4.2 Proposed Operational Priority Formulation ($P_{\text{ops}}$) — Hypothesis H2
Operational priority balances physical damage against societal exposure:

$$P_{\text{ops}} = \min\left(100, \, w_s \cdot S_{\text{phys}} + w_{\text{loc}} \cdot L_{\text{risk}} + w_{\text{traff}} \cdot T_{\text{arterial}} + w_{\text{freq}} \cdot F_{\text{cluster}} + w_{\text{rec}} \cdot R_{\text{hist}}\right)$$

Proposed Weight Allocations (Hypothesis Subject to Tuning):
- $w_s \cdot S_{\text{phys}}$: max $35\text{ pts}$
- $w_{\text{loc}} \cdot L_{\text{risk}}$: max $25\text{ pts}$ (Hospital corridor $+25$, school corridor $+20$, transit hub $+18$, standard neighborhood $+10$, peripheral land $+5$)
- $w_{\text{traff}} \cdot T_{\text{arterial}}$: max $15\text{ pts}$ (Arterial highway $+15$, bus route $+10$, internal colony lane $+4$)
- $w_{\text{freq}} \cdot F_{\text{cluster}}$: max $15\text{ pts}$ (Isolated report $+4$, clustered 2-3 reports $+8$, heavy cluster 4+ $+15$)
- $w_{\text{rec}} \cdot R_{\text{hist}}$: max $10\text{ pts}$ (First report $+2$, chronic location $+6$, citizen disputed $+10$)

*If $S_{\text{phys}}$ is `null`, $P_{\text{ops}}$ MUST remain `null`. The ticket routes to the `Central Triage Desk` for manual priority assignment.*

---

## 5. Non-Automated Safeguards

1. **No Automatic Complaint Rejection:**
   Under no circumstances may a citizen complaint be rejected based on uncalibrated confidence or hypothesis scoring. All suspected non-municipal or invalid submissions must be reviewed by a human triage officer.
2. **No Automated Contractor Penalties:**
   Field contractors cannot be penalized or work orders rejected based purely on automated severity or verification scores until the scoring system has achieved certified accuracy on production benchmark sets.
