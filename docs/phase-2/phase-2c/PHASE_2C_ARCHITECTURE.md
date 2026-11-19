# CivicLens Phase 2C Architecture: Intelligent Severity & Operational Priority Engine
## Comprehensive Multi-Dimensional Architecture Blueprint & System Specification (Corrected)

**Document ID:** `CL-ARCH-P2C-001-REV4`  
**Version:** 2.3.3-CONTRACT-PATCH  
**Phase:** Phase 2C-A (Final Priority & Hazard Contract Patch)  
**Status:** Approved Architecture Blueprint  
**Authors:** Principal Software Architect, AI Safety Auditor  
**Approved Baseline Reference:** [PHASE_2B_FINAL_SAFETY_GATE_REPORT.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/PHASE_2B_FINAL_SAFETY_GATE_REPORT.md)  
**Execution Scope:** Architecture and Documentation Specification Only (Zero application code or schema mutation)  

---

## 1. Executive Summary & Purpose

Phase 2B established an independent, un-primed multimodal evidence extraction pipeline, canonical taxonomy classification across 24 municipal subcategories, deterministic late-fusion, and a strict two-tier dispatch and jurisdiction gate. In Phase 2B, operational priority was intentionally uncalculated (`priorityScore: null`), and physical severity was approximated through discrete visual scale categories (`critical`, `high`, `medium`, `low`).

The primary objective of **Phase 2C** is to design and architect the **Intelligent Severity & Operational Priority Engine** for CivicLens. This corrected architecture (v2.3.3) incorporates final safety audit directives:

### Key Architectural Mandates & Corrections
1. **Multi-Dimensional Orthogonal Separation:** Enforce strict mathematical separation across five independent assessment dimensions: Evidence Quality ($Q_{\text{evid}}$), Raw Model Confidence ($c_{\text{raw}}$), Calibrated Classification Probability ($p_{\text{cal}}$), Physical Severity ($S_{\text{phys}}$), and Operational Priority ($P_{\text{ops}}$).
2. **Consistent Three-State Component Representation & Nullable Booleans:** Every constituent assessment factor across all engines strictly implements three semantic states: `CALCULATED`, `NOT_APPLICABLE`, or `UNAVAILABLE`. Verification and detection booleans use nullable values (`true | false | null`) to separate unknown from false. Mongoose defaults must **never** convert unexecuted assessments into `false`. Silent substitution of default points is banned.
3. **Dedicated Safety Indicator & Priority Floor Base Prerequisite:** Field-confirmed acute life-safety hazards are exposed through a dedicated indicator (`isSafetyCriticalAcuteHazard`), which is completely decoupled from `derivedLegacySeverity` and numerical priority $P_{\text{ops}}$. If $S_{\text{phys}}$ is `null`, `derivedLegacySeverity` is strictly `null` (NO EXCEPTIONS). The non-linear priority floor ($P_{\text{ops}} \ge 85$) is applied **only when base priority is already CALCULATED** AND hazard evidence is certified by field inspection (`FIELD_CONFIRMED`). If base priority is `null` (e.g. missing GIS layers), final operational priority **must remain strictly `null`**; the safety floor never manufactures scores.
4. **Single Canonical Authority for Safety Escalation:** `hazardModel.safetyEscalationRequired` is the single authoritative persisted field in the database schema. `reviewFlags.safetyEscalationRequired` is a derived, read-only compatibility projection (`reviewFlags.safetyEscalationRequired === hazardModel.safetyEscalationRequired`) that cannot be independently updated.
5. **Standardized Complete Automated Dispatch Gate:** Automated functional department dispatch requires ALL FIVE conditions:
   - `decisionState === 'CONFIRMED'`
   - `isMunicipalityVerified === true`
   - `isDepartmentResponsibilityVerified === true`
   - `isWardVerified === true` wherever Ward 20 jurisdiction is required
   - Verified department mapping and configured destination
   If any condition is false, null, unavailable, or unverified, retain `Central Triage Desk`. Classification agreement alone must never authorize contractor dispatch.
6. **Independent Emergency Escalation & Configured Notifications:** When an acute hazard is reported or detected provisionally, `hazardModel.safetyEscalationRequired = true` fires immediately, alerting the configured emergency recipient or falling back to the Central Triage Desk channel with full delivery tracking (`PENDING`, `DISPATCHED`, `FAILED`, `NOT_ATTEMPTED`), even if $P_{\text{ops}} = \text{null}$. Notification failure does not alter hazard evaluation. All mock recipient IDs are clearly isolated synthetic test fixtures.
7. **Physical GPS Accuracy Semantics & GIS-Unavailable Mode:** Separate numerical decimal formatting precision from device-reported physical horizontal accuracy in meters (`horizontalAccuracyMeters`). When accuracy is $> 25\text{ m}$ or official GIS layers are absent, the system operates in GIS-Unavailable Operating Mode ($C_{\text{loc}} = \text{null}$, $C_{\text{traff}} = \text{null}$, $P_{\text{ops}} = \text{null}$), routing cases to Central Triage Desk. Mock GIS polygons in test suites are never described as actual PCMC jurisdiction.
8. **Per-Hazard Contradiction Governance:** A 2D photograph cannot establish electrical voltage, pathogen presence, chemical toxicity, or subsurface voids. A contradictory visual classification must **never** automatically suppress a credible life-safety report for non-visible properties.

---

## 2. Baseline Architecture & Phase 2B Working Code Realities

### 2.1 Actual Implemented State vs. Design Specifications
Inspection of the working codebase (`server/src/`, `server/scripts/testPhase2B.mjs`) established the exact foundation for Phase 2C:

| Architectural Component | Initial Draft Specification | Current Working Codebase (Phase 2B Final Safety Gate) | Corrected Phase 2C Architecture Directive |
| :--- | :--- | :--- | :--- |
| **Decision States** | 6 states proposed in early drafts. | **7 states implemented:** Added `MACRO_AGREEMENT_UNRESOLVED` to handle intra-macro agreement with divergent subcategories. | **PRESERVE ALL 7 STATES.** Retain `MACRO_AGREEMENT_UNRESOLVED`. Clarify that `MANUAL_REVIEW_REQUIRED` is both a terminal state and an escalation overlay. |
| **Provisional Dispatch & Priority** | Allowed provisional tickets to dispatch to functional departments with a tag; priority undefined. | **STRICTLY BLOCKED:** `PROVISIONAL` routes strictly to Central Triage Desk (`PROVISIONAL_INSPECTION_REQUIRED`). | **MAINTAIN DISPATCH BLOCK & CONDITIONAL BASE PRIORITY:** Provisional classifications cannot trigger automated departmental work orders (retained at Central Triage Desk). However, a provisional complaint MAY receive a calculated base operational priority ($P_{\text{ops}} = P_{\text{ops, base}}$) if physical severity and all required contextual factors are independently available and valid. No field-confirmed safety floor is applied. If any factor is unavailable, priority remains strictly `null`. |
| **Automated Dispatch Gate** | Variable 2 or 3 conditions in different sections. | Ad-hoc checks in controllers. | **STANDARDIZE 5-CONDITION GATE:** `CONFIRMED` + verified PCMC + verified department responsibility + verified ward (where required) + verified mapping. All 5 required. |
| **Geospatial Scope** | Regional bounding box described as verified PCMC jurisdiction. | Bounding box [73.65-74.10, 18.40-18.85] used as PMR boundary check. | **SEPARATE JURISDICTION HIERARCHY:** Regional bounds $\ne$ PCMC municipality. Ingest physical horizontal accuracy; support GIS-Unavailable Mode. |
| **Hazard Representation** | Integer `visualHazardScore` without probability disclaimers. | **STRUCTURED HAZARD SEMANTICS:** `visualHazardScore` null when unobserved; rule-based disclaimer; structured fields. | **EVIDENCE-DECOUPLED HAZARD:** Decouple taxonomy class from observed lethal hazard. Enforce field confirmation before floor application. Independent emergency escalation path. |
| **Operational Priority** | Hardcoded legacy defaults in controllers. | Strictly `priorityScore: null` across all Phase 2B outputs. | **CALCULATE P_OPS WITH STRICT NULL PROPAGATION:** No priority calculation from incomplete/unavailable factors. |

---

## 3. The Five Independent Assessment Dimensions

CivicLens Phase 2C strictly isolates assessment signals into five mathematical dimensions to eliminate conflation between image quality, classification certainty, physical damage, and administrative urgency:

```
                                      [CITIZEN GRIEVANCE SUBMISSION]
                                                     │
        ┌───────────────────────────┬────────────────┴──────────────────────────┬───────────────────────────┐
        ▼                           ▼                                           ▼                           ▼
[Modality Signals]       [Classifier Logits]                         [Physical Evidence]         [GIS & Context Data]
        │                           │                                           │                           │
        ▼                           ▼                                           ▼                           ▼
1. EVIDENCE QUALITY     2. RAW MODEL CONFIDENCE                     4. PHYSICAL SEVERITY        5. OPERATIONAL PRIORITY
   (Q_evid in [0,100])      (c_raw in [0.0, 1.0])                       (S_phys in [0,100])         (P_ops in [0,100])
   Three-State Status:      Direct classifier output                    Observable structural       Administrative municipal
   CALCULATED | UNAVAILABLE without calibration.                        damage & failure modes.     scheduling urgency.
        │                           │                                           ▲                           ▲
        │                           ▼                                           │                           │
        │               3. CALIBRATED PROBABILITY                               │                           │
        │                  (p_cal in [0.0, 1.0] or null) ───────────────────────┴───────────────────────────┘
        │                  Strictly null until Platt scaling / Isotonic regression
        │                  is fitted on representative empirical benchmark dataset.
        │
        └───────────────────────────► Governs Decision State Machine & Missing Component Policies
```

### 3.1 Formal Definition of Dimensions

#### Dimension 1: Evidence Quality ($Q_{\text{evid}} \in [0, 100]$ or `null`)
- **Definition:** An objective composite measurement of input signal usability, clarity, completeness, and provenance across visual, textual, and spatial modalities.
- **Three-State Representation:** `CALCULATED` (when input sensors are evaluated), `NOT_APPLICABLE` (for omitted secondary modalities, e.g. audio STT when no voice note submitted), or `UNAVAILABLE` (when image file is corrupt or unreadable).
- **Operational Rule:** If $Q_{\text{evid}} < 30.0$, the complaint enters `INSUFFICIENT_EVIDENCE`. Neither $S_{\text{phys}}$ nor $P_{\text{ops}}$ may be calculated.

#### Dimension 2: Raw Model Confidence ($c_{\text{raw}} \in [0.0, 1.0]$)
- **Definition:** The uncalibrated heuristic confidence or softmax activation emitted by the visual extractor, local MobileNetV3 classifier, or text extractor.
- **Operational Rule:** $c_{\text{raw}}$ reflects internal model activation only. **Raw model confidence must NEVER be treated as a probability and must NEVER authorize automated municipal dispatch.**

#### Dimension 3: Calibrated Classification Probability ($p_{\text{cal}} \in [0.0, 1.0]$ or `null`)
- **Definition:** A statistically calibrated posterior probability $P(Y = k \mid X)$ derived via macro-category Platt scaling or vector scaling on verified ground truth.
- **Current Operational Rule:** Until empirical calibration is executed on the planned representative dataset satisfying class balance, adequacy, and holdout ECE criteria, **$p_{\text{cal}}$ MUST REMAIN STRICTLY `null`**. No hardcoded or fabricated calibration parameters are permitted.

#### Dimension 4: Physical Severity ($S_{\text{phys}} \in [0, 100]$ or `null`)
- **Definition:** An objective engineering quantification of the physical defect’s structural magnitude, material degradation, immediate physical geometry hazard, and biological contamination risk.
- **Operational Rule:** $S_{\text{phys}}$ measures *what exists in the physical world*. If any applicable observable component is `UNAVAILABLE`, $S_{\text{phys}}$ must be `null` with status `UNAVAILABLE` or `PARTIAL_ASSESSMENT`. A partial physical severity assessment forces $P_{\text{ops}} = \text{null}$. If $S_{\text{phys}}$ is `null`, `derivedLegacySeverity` is strictly `null` (NO EXCEPTIONS).

#### Dimension 5: Operational Priority ($P_{\text{ops}} \in [0, 100]$ or `null`)
- **Definition:** A composite municipal scheduling index determining dispatch order, contractor routing, and SLA enforcement.
- **Operational Rule:** $P_{\text{ops}}$ answers *how urgently the municipal corporation must intervene*. It synthesizes physical severity, verified GIS locality vulnerability, verified road network traffic exposure, verified duplicate cluster density, and chronic recurrence history.
- **Provisional Classification Governance:** A provisional complaint (`decisionState: 'PROVISIONAL'`) MAY receive a calculated base operational priority ($P_{\text{ops}} = P_{\text{ops, base}}$) if physical severity $S_{\text{phys}}$ and every required contextual factor ($C_{\text{loc}}, C_{\text{traff}}, C_{\text{freq}}, C_{\text{rec}}$) are independently available and valid. However:
  1. No field-confirmed safety floor is applied.
  2. Automated functional department dispatch is strictly blocked.
  3. The complaint is retained at the Central Triage Desk under `PROVISIONAL_INSPECTION_REQUIRED`.
  4. Urgent human escalation is maintained when a credible acute hazard is reported.
  5. If any required factor is unavailable, priority remains strictly `null`.
- **Strict Null Propagation:** If any required factor is `UNAVAILABLE`, $P_{\text{ops}}$ cannot be computed as a single complete scalar; it remains `null` with status `UNAVAILABLE_INCOMPLETE_FACTORS`, routing to the Central Triage Desk.

---

## 4. End-to-End System Topology & Data Flow

```mermaid
flowchart TD
    subgraph INGESTION["1. Ingestion & Quality Layer"]
        sub1["Citizen Report: Photo, Text, GPS"] --> VQ["Visual Quality Check\n(Laplacian Blur, Luminance)"]
        sub1 --> TQ["Text Completeness Check\n(Length, Vernacular Coherence)"]
        sub1 --> SQ["Geospatial Hierarchy Check\n(Regional Bounds vs PCMC Polygon)"]
        VQ & TQ & SQ --> Q_EVID["Compute Q_evid\n(Three-State Status)"]
    end

    subgraph CLASSIFICATION["2. Classification & Late-Fusion Layer (Phase 2B)"]
        Q_EVID -->|Q_evid >= 30| VIS_EXT["Visual Extractor\n(Observable Surface Features)"]
        Q_EVID -->|Q_evid >= 30| TXT_EXT["Text Extractor\n(Vernacular NLP + Urgency Context)"]
        VIS_EXT & TXT_EXT --> LATE_FUSION["LateFusionEngine\n(Contract v2.0.0)"]
        LATE_FUSION --> DECISION_STATE{"Evaluate Decision State\n(7 States + Review Overlay)"}
    end

    subgraph SEVERITY_ENGINE["3. Physical Severity Engine (Phase 2C Corrected)"]
        DECISION_STATE -->|Valid Modalities| DIM_EXT["Defect Dimension Estimator (D_dim, max 40)\n(Relative Contextual RVAG Tiers)"]
        DECISION_STATE -->|Valid Modalities| MAT_EXT["Material Degradation (M_mat, max 20)\n(Observable Surface Failure)"]
        DECISION_STATE -->|Valid Modalities| HAZ_EXT["Immediate Hazard (H_haz, max 25)\n(Geometry Threat Evaluation)"]
        DECISION_STATE -->|Valid Modalities| BIO_EXT["Biohazard Impact (E_bio, max 15)\n(Observable Effluent/Waste Vector)"]
        DIM_EXT & MAT_EXT & HAZ_EXT & BIO_EXT --> S_CHECK{"All Components\nCALCULATED or\nNOT_APPLICABLE?"}
        S_CHECK -->|YES| S_PHYS["S_phys = min(100, D+M+H+E)\nStatus: CALCULATED"]
        S_CHECK -->|NO: Missing Data| S_NULL["S_phys = null\nStatus: UNAVAILABLE"]
    end

    subgraph CONTEXT_GIS["4. Geospatial & Historical Intelligence"]
        sub1 --> GIS_LOC["GIS Spatial Join\n(Verified PCMC Layers Only)"]
        sub1 --> GIS_ROAD["Road Hierarchy Service\n(Official DP Road Layers Only)"]
        sub1 --> CLUSTER["Locality Clustering Engine\n(Verified Non-Duplicate Reports)"]
        sub1 --> HIST["Chronic Recurrence Engine\n(Verified 180-day Resolved History)"]
    end

    subgraph PRIORITY_ENGINE["5. Operational Priority Engine (Phase 2C Corrected)"]
        S_PHYS --> P_CHECK{"S_phys Valid AND\nAll GIS/Road/History\nFactors Available?"}
        GIS_LOC & GIS_ROAD & CLUSTER & HIST --> P_CHECK
        P_CHECK -->|NO: Missing Factor| P_NULL["P_ops = null\nStatus: UNAVAILABLE\nQueue: Central Triage Desk"]
        P_CHECK -->|YES| WEIGHTED_SUM["Priority Synthesis (Hypothesis H2):\nws*S_phys + wloc*L_risk + wtraff*T_art +\nwfreq*F_cluster + wrec*R_hist"]
        WEIGHTED_SUM --> SAFETY_CHECK{"Field-Confirmed Acute Hazard?\n(hazardEvidenceStatus == 'FIELD_CONFIRMED' AND\nhazardSeverity == 'ACUTE_LETHAL')"}
        SAFETY_CHECK -->|YES: Enforce Floor| P_FLOOR["P_ops = max(Calculated, 85)\nisSafetyFloorApplied: true"]
        SAFETY_CHECK -->|NO| P_STD["P_ops = min(100, Calculated)\nisSafetyFloorApplied: false"]
    end

    subgraph OUTPUT_ADAPTER["6. Persistence, Audit & Legacy Adaptation Layer"]
        P_FLOOR & P_STD & P_NULL & S_NULL --> EXPLAIN["Explanation & Audit Builder\n(Lineage, Factor Weights, Rationale)"]
        EXPLAIN --> LEGACY["Legacy API Adapter\n(severity: string/null,\npriorityScore: integer/null,\npriorityFactors: breakdown/null)"]
        LEGACY --> MONGO[("MongoDB Atlas\nComplaint & Incident Collections")]
    end

    DECISION_STATE -->|INSUFFICIENT_EVIDENCE| HOLD_EVID["Queue: Citizen Clarification Hold\n(S_phys: null, P_ops: null)"]
    DECISION_STATE -->|CONFLICTING| HOLD_CONF["Queue: Central Triage Desk\n(S_phys: null, P_ops: null)"]
    DECISION_STATE -->|PROVISIONAL| PROV_HOLD["Queue: Central Triage Desk\n(PROVISIONAL_INSPECTION_REQUIRED)\nP_ops: Base calculated if factors valid, else null\nDispatch: Strictly Blocked (No Automated Work Order)"]
```

---

## 5. Non-Automated Safeguards and Administrative Gates

1. **Zero Automated Rejection:** Low evidence quality, uncalibrated confidence, or missing data must **never** trigger automatic ticket closure or rejection. Submissions enter citizen feedback loops or human triage queues.
2. **Standardized Complete Automated Dispatch Gate:** Automated contractor dispatches and penalties may only be authorized when **ALL FIVE CONDITIONS** are met:
   - `decisionState === 'CONFIRMED'`
   - `isMunicipalityVerified === true`
   - `isDepartmentResponsibilityVerified === true`
   - `isWardVerified === true` wherever Ward 20 jurisdiction is required
   - Verified department mapping and configured destination
   If any condition is false, null, unavailable, or unverified, retain `Central Triage Desk` assignment. Classification agreement alone must never authorize contractor dispatch.
3. **No Prioritization from Incomplete Factors:** If physical severity $S_{\text{phys}}$ or any required operational context factor is `UNAVAILABLE`, operational priority $P_{\text{ops}}$ must remain `null`. The ticket is held for manual prioritization at the Central Triage Desk.
4. **Provisional Priority Governance, Safety-Critical Ground Truth Rule & Independent Emergency Escalation:**
   - **Provisional Base Priority Rule:** A provisional complaint (`decisionState === 'PROVISIONAL'`) MAY receive a calculated base operational priority ($P_{\text{ops}} = P_{\text{ops, base}}$) if physical severity and all required contextual factors are independently available and valid.
   - **No Automated Dispatch & Central Triage Hold:** Automated contractor work orders are strictly blocked (`dispatchGatePassed = false`); the complaint is retained at the Central Triage Desk under `PROVISIONAL_INSPECTION_REQUIRED`.
   - **No Field-Confirmed Floor:** The safety floor of 85 is NOT applied to provisional classifications; it requires on-site field certification (`FIELD_CONFIRMED`).
   - **Maintained Acute Escalation:** When a credible acute hazard is reported or detected provisionally, `hazardModel.safetyEscalationRequired = true` fires immediately, initiating urgent notification tracking (`NOT_ATTEMPTED` $\to$ `PENDING` $\to$ `DISPATCHED` / `FAILED`) to the configured emergency recipient or Central Triage Desk channel.
   - **Strict Null on Incomplete Factors:** If any required factor is unavailable ($P_{\text{ops, base}} = \text{null}$), operational priority remains strictly `null` (`UNAVAILABLE_INCOMPLETE_FACTORS`).
5. **GIS-Unavailable Operating Mode:** When official municipal GIS polygon layers are not present in the repository, GIS factors evaluate to `UNAVAILABLE` (`null`), preventing synthetic score inflation and leaving $P_{\text{ops}} = \text{null}$.
6. **No Evidence Overwrite:** Every execution of Phase 2C generates a versioned assessment snapshot (`contractVersion: '2.3.3'`). Original citizen inputs and intermediate evidence representations remain permanently immutable.

---

## 6. Architectural Traceability Matrix

| Architectural Principle | Target Document Section | Governing Specification |
| :--- | :--- | :--- |
| Three-State Missing Data Semantics & Nullable Booleans | Section 3.1 | [PHASE_2C_DATA_CONTRACTS.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_DATA_CONTRACTS.md) |
| Observable Physical Severity ($S_{\text{phys}}$) | Section 4 | [PHYSICAL_SEVERITY_ENGINE_DESIGN.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHYSICAL_SEVERITY_ENGINE_DESIGN.md) |
| Operational Priority Synthesis ($P_{\text{ops}}$) | Section 4 | [OPERATIONAL_PRIORITY_ENGINE_DESIGN.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/OPERATIONAL_PRIORITY_ENGINE_DESIGN.md) |
| Decoupled Hazard Model & Decision States | Section 2, 4 | [DECISION_STATE_AND_UNCERTAINTY_MODEL.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/DECISION_STATE_AND_UNCERTAINTY_MODEL.md) |
| Empirical Benchmarks & Dataset Plan | Section 1, 3.1 | [PHASE_2C_EVALUATION_FRAMEWORK.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_EVALUATION_FRAMEWORK.md) |
| Geospatial & Historical Safeguards | Section 4, 5 | [PHASE_2C_RISK_AND_GAP_REGISTER.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_RISK_AND_GAP_REGISTER.md) |
| Phased Implementation Plan & Safe Rollback | Section 4 | [PHASE_2C_IMPLEMENTATION_ROADMAP.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_IMPLEMENTATION_ROADMAP.md) |
