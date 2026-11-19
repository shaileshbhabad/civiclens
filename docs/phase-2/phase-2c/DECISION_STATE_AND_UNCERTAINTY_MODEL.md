# CivicLens Decision State Machine & Uncertainty Protocol
## Seven-State Topology, Dual-Layer Review Governance, and Empirical Calibration Protocol (Corrected)

**Document ID:** `CL-SPEC-P2C-004-REV4`  
**Version:** 2.3.3-CONTRACT-PATCH  
**Phase:** Phase 2C-A (Final Priority & Hazard Contract Patch)  
**Status:** Approved Technical Specification  
**Author:** Principal Software Architect, AI Safety Auditor  
**Approved Baseline Reference:** [PHASE_2C_ARCHITECTURE.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_ARCHITECTURE.md)  

---

## 1. Executive Summary & Dual-Layer State Model

The CivicLens decision layer deterministically maps multimodal evidence into an authoritative, discrete **Decision State** accompanied by an orthogonal **Review & Escalation Overlay**. 

### 1.1 Architectural Resolution of `MANUAL_REVIEW_REQUIRED`
External review noted ambiguity regarding whether `MANUAL_REVIEW_REQUIRED` is a mutually exclusive state or an escalation flag. The corrected architecture formalizes a **Two-Layer Decision Topology**:

```
[Citizen Submission]
         │
         ├── LAYER 1: The Seven Authoritative Primary Decision States (Mutually Exclusive)
         │   1. CONFIRMED
         │   2. PROVISIONAL
         │   3. MACRO_AGREEMENT_UNRESOLVED
         │   4. CONFLICTING
         │   5. INSUFFICIENT_EVIDENCE
         │   6. UNSUPPORTED_CATEGORY
         │   7. MANUAL_REVIEW_REQUIRED  <-- (Terminal state for unclassified boundary/uncalibrated edge cases)
         │
         └── LAYER 2: The Review & Escalation Overlay (Cross-Cutting Attributes - Operational Nullable Booleans)
             - reviewFlags.requiresHumanReview: boolean | null (true: required; false: evaluated clean; null: unassessed)
             - reviewFlags.reviewReason: string
             - reviewFlags.safetyEscalationRequired: boolean | null (Derived read-only compatibility projection of hazardModel.safetyEscalationRequired)
             - reviewFlags.hazardEvidenceStatus: 'FIELD_CONFIRMED' | 'AI_SUPPORTED' | 'CITIZEN_REPORTED' | 'PROVISIONAL' | 'CONFLICTING' | 'UNASSESSED'
             - reviewFlags.notificationTracking: { status, recipientType, recipientId, dispatchedAt, failureReason }
```

- **Layer 1 (Primary Decision State):** Categorizes classification concordance and evidence completeness.
- **Layer 2 (Review Overlay):** Can be attached to **any** primary state. For example, a complaint can be `decisionState: 'CONFIRMED'` on category `ROAD-POTH`, but have `reviewFlags.requiresHumanReview: true` if located near an unverified municipal boundary.

---

## 2. State Transition Triggers & Criteria Matrix

```mermaid
stateDiagram-v2
    [*] --> EvidenceIngestion

    EvidenceIngestion --> INSUFFICIENT_EVIDENCE: Q_evid < 30 OR Missing Usable Modalities
    EvidenceIngestion --> EvaluatePurview: Q_evid >= 30

    EvaluatePurview --> UNSUPPORTED_CATEGORY: Non-Municipal Purview (Private/Military/Judicial)
    EvaluatePurview --> EvaluateModalityCount: Municipal Purview Valid

    EvaluateModalityCount --> PROVISIONAL: Single Modality Available (Text-Only or Photo-Only)
    EvaluateModalityCount --> CompareSubcategories: Both Modalities Available

    CompareSubcategories --> CONFIRMED: Exact Subcategory Concordance (Vis == Txt)
    CompareSubcategories --> MACRO_AGREEMENT_UNRESOLVED: Same Macro Category, Divergent Subcategories
    CompareSubcategories --> CONFLICTING: Cross-Macro Contradiction (Macro_Vis != Macro_Txt)
    CompareSubcategories --> MANUAL_REVIEW_REQUIRED: Uncalibrated Boundary / Confidence Parity Tie

    CONFIRMED --> ReviewOverlayCheck: Attach Review & Escalation Flags
    PROVISIONAL --> CentralTriageDesk: Hold: Provisional Inspection Queue
    MACRO_AGREEMENT_UNRESOLVED --> CentralTriageDesk: Hold: Subcategory Adjudication Queue
    CONFLICTING --> CentralTriageDesk: Hold: Multimodal Conflict Queue
    INSUFFICIENT_EVIDENCE --> CitizenFeedback: Request Additional Evidence
    UNSUPPORTED_CATEGORY --> CitizenAdvisory: Non-Municipal Advisory Queue
    MANUAL_REVIEW_REQUIRED --> CentralTriageDesk: Central Triage Adjudication Queue
```

### Comprehensive Decision State Criteria Matrix:

| Decision State | Input Quality Criteria | Modality Concordance Criteria | Automated Department Dispatch? | Routing Status Tag | Target Queue Destination |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **`CONFIRMED`** | Both modalities usable ($Q_{\text{vis}} \ge 25, Q_{\text{txt}} \ge 30$). | $\text{Subcat}_{\text{vis}} \equiv \text{Subcat}_{\text{txt}}$ AND all 5 Automated Dispatch Gate conditions met. | **YES (Only if all 5 conditions true)** | `VERIFIED_MUNICIPAL_DISPATCH` | Functional Municipal Department (Roads, Sanitation, etc.) |
| **`PROVISIONAL`** | Only one modality available (text-only or photo-only). | Single-modality classification or uncalibrated confidence. | **NO (STRICT)** | `PROVISIONAL_INSPECTION_REQUIRED` | Central Triage Desk (Provisional Field Inspection Queue) |
| **`MACRO_AGREEMENT_UNRESOLVED`** | Both modalities usable. | $\text{Macro}_{\text{vis}} \equiv \text{Macro}_{\text{txt}}$ BUT $\text{Subcat}_{\text{vis}} \ne \text{Subcat}_{\text{txt}}$. | **NO** | `SUB_UNRESOLVED_TRIAGE` | Central Triage Desk (Subcategory Adjudication Desk) |
| **`CONFLICTING`** | Both modalities usable. | $\text{Macro}_{\text{vis}} \ne \text{Macro}_{\text{txt}}$ with confident divergent predictions. | **NO** | `MODAL_CONFLICT_TRIAGE` | Central Triage Desk (Multimodal Contradiction Desk) |
| **`INSUFFICIENT_EVIDENCE`** | $Q_{\text{evid}} < 30$, photo blurry (Laplacian $<25$), text $<5$ characters. | Quality failure prevents classification. | **NO** | `INSUFFICIENT_EVIDENCE_HOLD` | Citizen Clarification Loop (Ticket remains `submitted`) |
| **`UNSUPPORTED_CATEGORY`** | Valid submission. | Predicted class is `UNKN-GENR` or non-municipal issue. | **NO** | `NON_MUNICIPAL_TRIAGE` | Central Triage Desk (Citizen Advisory & Redirection) |
| **`MANUAL_REVIEW_REQUIRED`** | Valid submission. | Unclassifiable boundary tie or epistemic uncertainty. | **NO** | `MANUAL_TRIAGE_REQUIRED` | Central Triage Desk (Administrative Review Desk) |

---

## 3. Strict Non-Negotiable Governance Rules

### Rule 1: Modal Concordance $\ne$ Ground Truth
> [!CRITICAL]
> Matching visual and textual predictions must **NEVER** be treated as infallible proof of ground truth. An image of a wet road surface and a citizen text saying *"water on road"* may both agree on `DRAIN-OVRF`, yet on-site inspection may reveal a burst potable water main (`WATR-LEAK`). `CONFIRMED` signifies **high algorithmic agreement**, not certified ground truth.
> 
> Furthermore, photographs do **NOT** establish electrical voltage ($V$), bacterial pathogens, chemical toxicity, or sub-surface structural cavities. Automated dispatch is authorized only for verified municipal categories satisfying all five dispatch conditions, but work orders remain subject to field verification.

### Rule 2: Absolute Provisional Dispatch Block
Under no circumstances may a complaint in the `PROVISIONAL` state be automatically dispatched to a functional department. Single-modality submissions cannot prove ground truth. They must route to the **Central Triage Desk** under the tag `PROVISIONAL_INSPECTION_REQUIRED`.

### Rule 3: Standardized Complete Automated Dispatch Gate
`candidateDepartment` is diagnostic metadata derived from the canonical taxonomy subcategory. It must **never** be silently assigned to the complaint or incident record as `assignedDepartment` unless **ALL FIVE CONDITIONS** are satisfied:

1. `decisionState === 'CONFIRMED'`
2. `isMunicipalityVerified === true`
3. `isDepartmentResponsibilityVerified === true`
4. `isWardVerified === true` wherever Ward 20 jurisdiction is required
5. Verified department mapping and configured destination

**If ANY required condition is false, null, unavailable, or unverified:**
- Retain `assignedDepartment = 'Central Triage Desk'`.
- Set `dispatchGatePassed = false`.
- Set `routingStatus` to the appropriate hold state (e.g. `UNVERIFIED_JURISDICTION_HOLD`, `PROVISIONAL_INSPECTION_REQUIRED`).
- **Classification agreement alone must NEVER authorize contractor work-order dispatch.**

---

## 4. Safety-Critical Hazard Evidence Governance & Escalation

The architecture strictly decouples category classification from observed hazard evidence:

```
[Submission Analyzed]
         │
         ├── hazardCategory: string (e.g. 'ELEC-WIRE')
         ├── hazardDetected: boolean | null (true: detected; false: verified absent; null: unassessed)
         ├── hazardSeverity: 'ACUTE_LETHAL' | 'CARRIAGEWAY_COLLISION' | 'PEDESTRIAN_TRIP_SKID' | 'NEGLIGIBLE' | 'UNASSESSED'
         ├── hazardEvidenceStatus: 'FIELD_CONFIRMED' | 'AI_SUPPORTED' | 'CITIZEN_REPORTED' | 'PROVISIONAL' | 'CONFLICTING' | 'UNASSESSED'
         ├── hazardModel.safetyEscalationRequired: boolean | null (CANONICAL PERSISTED FIELD: true: alert supervisor; false: no alert; null: unassessed)
         │   [Note: reviewFlags.safetyEscalationRequired is a derived, read-only compatibility projection]
         └── isSafetyCriticalAcuteHazard: boolean | null (Dedicated indicator: true when FIELD_CONFIRMED + ACUTE_LETHAL)
```

### 4.1 Hazard Evidence Status Definitions & Priority Floor Eligibility
1. **`FIELD_CONFIRMED` Hazard:** Certified on-site by an authorized municipal inspector or calibrated telemetry sensor. Sets dedicated indicator `isSafetyCriticalAcuteHazard = true`.
   - **Priority Floor Prerequisite Rule:** The priority floor ($P_{\text{ops}} \ge 85$) applies **ONLY** when base priority ($P_{\text{ops, base}}$) is already `CALCULATED`. If base priority is `null` (e.g. missing GIS layers), $P_{\text{ops}}$ **MUST REMAIN STRICTLY `null`** (`UNAVAILABLE_INCOMPLETE_FACTORS`). The safety floor never manufactures a numerical score or bypasses missing-factor rules.
2. **`AI_SUPPORTED` Hazard:** Visual model inference or text extraction identifies threat geometry (e.g. cavity shape or exposed cable) with confidence $\ge 0.70$. Represents an unverified algorithmic cue.
3. **`CITIZEN_REPORTED` Hazard:** Citizen text or voice note asserts an acute threat without visual confirmation.
4. **`PROVISIONAL` Hazard:** Credible citizen text or AI-supported visual cue indicates an acute lethal hazard, but on-site inspection has not occurred.
   - **Operational Action:** Sets canonical `hazardModel.safetyEscalationRequired: true`. Immediately initiates an urgent push notification to the configured emergency recipient for the sector; if unconfigured, it routes to the configured Central Triage Desk channel.
   - **Provisional Priority Synthesis:** A provisional complaint (`decisionState === 'PROVISIONAL'`) MAY receive a calculated base operational priority ($P_{\text{ops}} = P_{\text{ops, base}}$) if physical severity and every required contextual factor are independently available and valid.
   - **Governance Constraints:**
     1. No field-confirmed safety floor is applied ($P_{\text{ops}}$ does not elevate to 85).
     2. Automated functional department dispatch is strictly blocked (`dispatchGatePassed = false`).
     3. The ticket is retained at the Central Triage Desk under `PROVISIONAL_INSPECTION_REQUIRED`.
     4. Urgent human safety escalation is maintained when a credible acute hazard is reported.
     5. If any required factor is unavailable, operational priority remains strictly `null` (`UNAVAILABLE_INCOMPLETE_FACTORS`).
5. **`CONFLICTING` Hazard (Per-Hazard Contradiction Rules):**
   - *Non-Visible Properties (Voltage, Pathogens, Toxicity, Voids):* Photographs cannot disprove voltage or contamination. A visual classification of "inert" **MUST NOT suppress a credible citizen life-safety report**. Human verification MUST be retained (`hazardModel.safetyEscalationRequired = true`).
   - *Observable Geometry (Open Holes, Overturned Poles):* A visual contradiction genuinely invalidates an escalation **ONLY** when clear, high-resolution, un-occluded photo evidence definitively captures the asset and demonstrates **geometric impossibility** (e.g. continuous asphalt where a deep open cavity is claimed). Otherwise, human verification is preserved.
6. **`UNASSESSED` Hazard:** Modality quality failed; threat cannot be determined.

### 4.2 Canonical Safety-Escalation Authority & Independent Notification Audit
Emergency escalation operates **completely independently** of numerical operational priority:
- **Canonical Field Authority:** `hazardModel.safetyEscalationRequired` is the single authoritative persisted source of truth in the database schema. `reviewFlags.safetyEscalationRequired` is a derived, read-only compatibility projection (`reviewFlags.safetyEscalationRequired === hazardModel.safetyEscalationRequired`) that cannot be independently updated.
- **Strict Null Invariant:** If a credible provisional or confirmed lethal hazard is detected, but GIS or physical severity factors are unavailable ($P_{\text{ops, base}} = \text{null}$), final operational priority **MUST REMAIN STRICTLY `null`** with status `UNAVAILABLE_INCOMPLETE_FACTORS`. The safety floor never manufactures a score.
- **Preserved Safety Protections:** In that case, `hazardModel.safetyEscalationRequired = true` and `isSafetyCriticalAcuteHazard = true` (if field-confirmed) fire immediately, prompting an urgent supervisory notification to the configured emergency recipient, or falling back to the Central Triage Desk channel.
- **Synthetic Mock Fixture Data Notice:** All recipient IDs (e.g. `mock-emergency-officer-fixture-01`) and timestamps in examples are synthetic test fixtures. No real PCMC recipient is configured in static contracts.
- **Delivery Audit & Status Semantics:** The system tracks `status` (`NOT_ATTEMPTED` $\to$ `PENDING` $\to$ `DISPATCHED` or `FAILED`). A notification is **never represented as `DISPATCHED`** unless verified positive acknowledgment is returned by the delivery provider. Delivery failure does **not** alter or downgrade the hazard evaluation.
- **Hold Placement:** Ticket is placed on Central Triage Desk hold (`routingStatus = 'PROVISIONAL_INSPECTION_REQUIRED'`). Zero priority points or contractor work orders are fabricated.

### 4.3 Concrete Priority Floor & Hazard Escalation Invariant Test Cases

| Case | Hazard Status | Hazard Severity | Base Priority Factors | Base Priority | Final $P_{\text{ops}}$ | Dedicated Acute Indicator | Safety Escalation | Routing & Triage Action |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Case 1** | `FIELD_CONFIRMED` | `ACUTE_LETHAL` | Complete (`CALCULATED`) | 72 | **85** (Floor applied) | `true` | `true` | Supervisory notification tracked; eligible for dispatch if all 5 gate conditions pass. |
| **Case 2** | `FIELD_CONFIRMED` | `ACUTE_LETHAL` | Missing GIS (`UNAVAILABLE`) | `null` | **`null`** (`UNAVAILABLE...`) | `true` | `true` | **Zero score fabrication.** Supervisory notification tracked; held at Central Triage Desk. |
| **Case 3** | `PROVISIONAL` | `ACUTE_LETHAL` | Complete (`CALCULATED`) | 65 | **65** (No field floor) | `null` | `true` | Urgent supervisory alert tracked; contractor dispatch **blocked**; Central Triage Desk hold. |
| **Case 4** | `PROVISIONAL` | `ACUTE_LETHAL` | Missing GIS (`UNAVAILABLE`) | `null` | **`null`** (`UNAVAILABLE...`) | `null` | `true` | **Zero score fabrication.** Urgent alert tracked; held at Central Triage Desk under provisional hold. |

---

## 5. Statistical Model Calibration Protocol ($p_{\text{cal}}$)

### 5.1 The Calibration Reality
Modern deep neural networks and multimodal vision-language models frequently output overconfident probabilities. **Raw model confidence ($c_{\text{raw}}$) must NEVER be treated as a calibrated probability.**

**Zero Calibration Fabrication Rule:** Until genuine empirical calibration is executed on a verified municipal benchmark, **$p_{\text{cal}}$ MUST REMAIN STRICTLY `null`**.

### 5.2 Calibration Sample Size Analysis & Feasibility Constraints
In early drafts, independent Isotonic Regression was proposed for all 24 canonical subcategories on a planned 1,500-sample dataset:
- **Sample Size Contradiction:** 1,500 samples across 24 classes yields $\approx 62$ samples per class. On a 60/20/20 split, the calibration split contains only $20\% \times 62 \approx 12$ samples per subcategory.
- **Statistical Fact:** 12 samples is completely insufficient to fit a non-parametric Isotonic Regression curve without severe overfitting and step distortion.

### 5.3 Macro-Category Platt Scaling Governance (Tier 1)
Platt scaling across 7 macro categories (`CAT-ROADS` through `CAT-PUBL`) on $40 - 70$ samples per class is a preliminary feasibility bound, **NOT an automatic guarantee of calibration robustness**. Engineering must adhere to the following strict statistical protocols:

1. **Minimum Class-Balance Checks:** The calibration split must be audited for positive/negative balance; severe class skews within a macro category invalidate naive logistic fitting.
2. **Calibration Sample Adequacy Assessment:** Goodness-of-fit, parameter convergence, and reliability diagram monotonicity must be verified prior to accepting any fitted sigmoid parameters ($A_m, B_m$).
3. **Independent Holdout Evaluation:** Calibrators must be fitted on an independent calibration split and evaluated on a separate, unseen test split (never on the training or calibration data).
4. **Calibration Model Limitations:** Standard Platt scaling assumes a monotonic logistic link function between raw logits and true probabilities. If the underlying multimodal evidence distribution is non-monotonic, Platt scaling will misestimate posterior probabilities.
5. **Multiclass Normalization Considerations:** Binary Platt scalers produce unnormalized scores across classes that do not sum to 1.0. Multi-class calibration (vector temperature scaling) or explicit softmax re-normalization must be applied.
6. **Strict Empirical Acceptance Gate:** $p_{\text{cal}}$ remains strictly `null` until the holdout evaluation achieves Expected Calibration Error $\text{ECE} < 0.05$ and Brier Score $< 0.12$.

### 5.4 Subcategory Calibration Prerequisite (Tier 2)
Subcategory-level calibration for all 24 subcategories is formally deferred until a minimum of $150$ verified instances per subcategory ($3,600+$ total dataset) is gathered and annotated.
