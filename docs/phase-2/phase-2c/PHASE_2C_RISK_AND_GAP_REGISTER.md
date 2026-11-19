# CivicLens Phase 2C Technical Risk, Assumption & Architectural Gap Register
## Deep Investigation of Ten Core Architectural Risks, Research Hypotheses Ledger, and Mitigation Protocols (Corrected)

**Document ID:** `CL-RISK-P2C-008-REV4`  
**Version:** 2.3.3-CONTRACT-PATCH  
**Phase:** Phase 2C-A (Final Priority & Hazard Contract Patch)  
**Status:** Approved Technical Register  
**Author:** Principal Software Architect, AI Safety Auditor  
**Approved Baseline Reference:** [PHASE_2C_ARCHITECTURE.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_ARCHITECTURE.md)  

---

## 1. Executive Summary & Purpose

A mathematical model deployed in municipal operations creates severe operational risks if edge cases, data degradation, and incentive gaming are not rigorously analyzed. This register provides an exhaustive, code-level investigation of the **ten primary architectural risks** identified for Phase 2C, detailing exact failure modes, engineered mitigations, and verification protocols updated following external safety review.

In accordance with rigorous engineering practice, this register explicitly distinguishes:
- **Mathematical properties** (formal deductive truths of the equations)
- **Synthetic test results** (outcomes measured in isolated test scripts)
- **Mock integration results** (service tests against mock data; a mock GIS polygon is a test harness and never represents real PCMC jurisdiction)
- **Engineering assumptions** (design hypotheses awaiting empirical validation)
- **Empirical validations** (benchmarked measurements on verified ground-truth municipal data)

No claims of "Zero Residual Risk" or unverified statistical standard error are permitted without supporting empirical evidence.

---

## 2. In-Depth Analysis of the Ten Architectural Risks

### Risk 1: Conflict Between Phase 2B Severity/Urgency Fields and New Assessment Dimensions
- **Vulnerability:** In Phase 2B, `severity` was a 4-value categorical string (`'critical'`, `'high'`, `'medium'`, `'low'`) derived from visual scales, and `urgency` was a string (`'immediate'`, `'within_24h'`, `'within_3d'`, `'routine'`). Introducing continuous $S_{\text{phys}} \in [0, 100]$ and $P_{\text{ops}} \in [0, 100]$ creates semantic collision if downstream consumers conflate the categorical string with the continuous score.
- **Engineered Mitigation:**
  1. Strict mathematical encapsulation: $S_{\text{phys}}$ is stored under `ai_analysis.physicalSeverity.score`, and $P_{\text{ops}}$ under `ai_analysis.operationalPriority.score`.
  2. The legacy `severity` string is explicitly defined as a **downstream quantized projection** of $S_{\text{phys}}$:
     $$\ge 80 \to \text{'critical'}, \quad [60, 79] \to \text{'high'}, \quad [35, 59] \to \text{'medium'}, \quad < 35 \to \text{'low'}, \quad \text{null} \to \text{null}$$
  3. **Strict Null Mapping & No Exceptions:** If $S_{\text{phys}}$ is `null`, `derivedLegacySeverity` is strictly `null` (NO EXCEPTIONS). The backend never synthesizes `'medium'` or `'critical'` for unassessed submissions.
  4. Field-confirmed acute hazards are exposed through a dedicated indicator (`isSafetyCriticalAcuteHazard`), which operates completely independently of legacy severity and numerical priority.
  5. `urgency` is explicitly decoupled from physical damage and reserved strictly for administrative guidance (`proposedResponseTarget`).
- **Residual Risk:** Low. Structural adapter pattern verified in test scripts; requires verification against live API consumers.

---

### Risk 2: Legacy Frontend & API Backward Compatibility Preservation
- **Vulnerability:** The React 19 frontend (`AdminIncidentDetail.jsx`, `AuthorityIncidentDetail.jsx`, `TrackComplaint.jsx`, `IncidentHeatmap.jsx`) directly reads legacy keys (`priorityScore`, `severity`, factor breakdown). If Phase 2C removes these keys, dashboards crash or render empty progress bars.
- **Engineered Mitigation:**
  1. The `LegacyPriorityAdapter` guarantees that all legacy top-level keys in `Complaint` and `Incident` schemas remain populated or explicitly null.
  2. Phase 2C factors map directly into legacy keys:
     - `severityWeight` $\leftarrow C_{\text{sev}}$ (max 35)
     - `locationWeight` $\leftarrow C_{\text{loc}}$ (max 25)
     - `impactWeight` $\leftarrow C_{\text{traff}}$ (max 15)
     - `frequencyWeight` $\leftarrow C_{\text{freq}}$ (max 15)
     - `historyWeight` $\leftarrow C_{\text{rec}}$ (max 10)
  3. **Non-Fabrication Rule:** If $P_{\text{ops}}$ is `null`, `priorityScore` is emitted as `null`, allowing frontend UI components to render clear visual placeholders (e.g. `"Pending Inspection"`), rather than persisting synthetic scores of $50$.
- **Residual Risk:** Low. Adapter contract verified via unit tests and client build checks; production verification required during staging.

---

### Risk 3: Prevention of Double-Counting Between Hazard, Physical Severity, and Locality Risk
- **Vulnerability:** If an open manhole on a school street awards points for being a hazard in $H_{\text{haz}}$ (within $S_{\text{phys}}$), points for high physical severity in $C_{\text{sev}}$, points for school proximity in $C_{\text{loc}}$, and then triggers a manual emergency tag, the system "double counts" the same underlying physical risk multiple times, artificially saturating all scores to 100 and destroying ranking granularity.
- **Mathematical Decoupling:**
  1. **$H_{\text{haz}}$ (in $S_{\text{phys}}$):** Measures **only the kinetic/physical threat geometry** (e.g. sharp jagged edges, open cavity depth). Max $25\text{ pts}$.
  2. **$C_{\text{loc}}$ (in $P_{\text{ops}}$):** Measures **only the external geographic exposure** (spatial intersection with school polygon). Max $25\text{ pts}$. It does **not** re-evaluate defect geometry.
  3. **$C_{\text{sev}}$ (in $P_{\text{ops}}$):** Multiplies $S_{\text{phys}}$ by a single scalar ($0.35$).
  4. Bounded normalization: Even if all individual factors reach maximum, the sum is mathematically bounded by $\min(100, \sum C_i)$.
- **Residual Risk:** Low. Factor orthogonality verified in synthetic unit tests; empirical validation required on field data.

---

### Risk 4: Life-Safety Inversion, Per-Hazard Contradictions & Decoupled Hazard Governance
- **Vulnerability:** Under a linear additive model, a cosmetic garbage complaint in a busy market with 6 reports on an arterial road could outscore an isolated live wire in a quiet lane. Conversely, treating *category membership alone* as an automatic lethal hazard causes premature contractor dispatch for harmless defects. Furthermore, applying an automatic safety floor when base priority factors are missing risks fabricating numerical scores without GIS grounding.
- **Engineered Mitigation:**
  1. **Decoupled Hazard Model:** Categorization as `ELEC-WIRE` or `ROAD-MANH` does **not** automatically trigger the priority floor. The system checks:
     `hazardEvidenceStatus === 'FIELD_CONFIRMED' && hazardSeverity === 'ACUTE_LETHAL'`.
  2. **The Field-Confirmed Safety-Critical Priority Floor Prerequisite:**
     The floor applies **ONLY** when base priority ($P_{\text{ops, base}}$) is already `CALCULATED`:
     $$\text{If } (P_{\text{ops, base}} \neq \text{null} \;\land\; \texttt{hazardEvidenceStatus} \equiv \text{'FIELD\_CONFIRMED'} \;\land\; \texttt{hazardSeverity} \equiv \text{'ACUTE\_LETHAL'}) \implies P_{\text{ops}} = \max\left(P_{\text{ops, base}}, \, 85\right)$$
  3. **Strict Null Invariant (Zero Score Fabrication):** If base priority is `null` or unavailable (e.g. missing GIS layers), final operational priority **must remain strictly `null`** (`UNAVAILABLE_INCOMPLETE_FACTORS`), even when a hazard is `FIELD_CONFIRMED` and `ACUTE_LETHAL`. The safety floor never manufactures scores.
  4. **Single Canonical Authority for Safety Escalation:** `hazardModel.safetyEscalationRequired` is the canonical persisted field in the database schema. `reviewFlags.safetyEscalationRequired` is a derived, read-only compatibility projection (`reviewFlags.safetyEscalationRequired === hazardModel.safetyEscalationRequired`).
  5. **Independent Emergency Escalation Path & Notification Tracking:** When an acute hazard is reported provisionally or confirmed, `hazardModel.safetyEscalationRequired = true` fires immediately, alerting the configured emergency recipient or Central Triage Desk channel with full delivery tracking (`NOT_ATTEMPTED` $\to$ `PENDING` $\to$ `DISPATCHED` / `FAILED`), even if $P_{\text{ops}} = \text{null}$. Notification failure does not alter hazard evaluation. Mock recipient IDs are synthetic test fixtures.
  6. **Per-Hazard Contradiction Rules:** Photographs cannot establish voltage, pathogens, or toxicity. A contradictory visual classification must **never** automatically suppress a credible life-safety report for non-visible properties.
  7. **Four Invariant Test Cases & Provisional Priority Governance:**
     - Field-confirmed + complete factors $\to$ floor enforced ($P_{\text{ops}} = 85$).
     - Field-confirmed + missing GIS $\to$ score remains `null`, safety escalation active.
     - Provisional + complete factors $\to$ base priority calculated ($P_{\text{ops}} = P_{\text{ops, base}}$), no field-confirmed floor, automated dispatch blocked, Central Triage Desk hold.
     - Provisional + missing GIS $\to$ score remains `null`, urgent escalation active, Central Triage Desk hold.
- **Residual Risk:** Low. Mathematical boundary condition prevents model inversion under confirmed conditions; missing-factor rules strictly prevent numerical score fabrication.

---

### Risk 5: Missing or Inaccurate GPS Coordinates & Physical Accuracy Provenance
- **Vulnerability:** Citizen complaints often lack GPS metadata or provide coarse coordinates ($>500\text{ m}$ error), causing incorrect spatial joins. High decimal coordinate precision is frequently mistaken for physical ground accuracy.
- **Engineered Mitigation:**
  1. Physical Accuracy Separation: High decimal formatting precision does not prove ground accuracy. Where available, the engine ingests `horizontalAccuracyMeters`. If accuracy is missing or $> 25\text{ m}$, the spatial assessment is marked `SPATIAL_UNCERTAIN` or `UNAVAILABLE`.
  2. Four-Tier Geospatial Hierarchy (Nullable Booleans):
     - `isWithinRegionalBounds`: Checks regional PMR bounding box.
     - `isMunicipalityVerified`: Evaluates official PCMC polygon boundary.
     - `isWardVerified`: Snaps to Ward 20 polygon.
     - `isDepartmentResponsibilityVerified`: Verifies municipal road ownership.
  3. **GIS-Unavailable Operating Mode:** When official GIS polygon layers are absent from the repository, all verification booleans evaluate to `null`, $C_{\text{loc}}$ and $C_{\text{traff}}$ evaluate to `UNAVAILABLE` (`null`), and $P_{\text{ops}}$ evaluates to `null`. Mock GIS polygons in test suites are never described as actual PCMC jurisdiction.
- **Residual Risk:** Low. Fallback to Central Triage Desk prevents incorrect spatial assignments.

---

### Risk 6: Standardized Complete Automated Dispatch Gate & Boundary Governance
- **Vulnerability:** Boundary disputes between PCMC, Pune Municipal Corporation (PMC), and Pune Cantonment Board (PCB). If a defect falls on a boundary road, automated work orders risk jurisdictional rejection.
- **Engineered Mitigation:**
  1. **Standardized Automated Dispatch Gate:** Functional department dispatch requires ALL FIVE conditions:
     - `decisionState === 'CONFIRMED'`
     - `isMunicipalityVerified === true`
     - `isDepartmentResponsibilityVerified === true`
     - `isWardVerified === true` wherever Ward 20 jurisdiction is required
     - Verified department mapping and configured destination
  2. If any condition is false, null, unavailable, or unverified, retain `Central Triage Desk` assignment.
  3. Boundary Buffer Zone: Any coordinate within $50\text{ m}$ of an external municipal boundary triggers `BOUNDARY_BUFFER_HOLD`.
- **Residual Risk:** Low. Mitigated by explicit triage queueing.

---

### Risk 7: Unverified Candidate Duplicates Inflating Priority
- **Vulnerability:** A malicious citizen or automated script submits multiple identical reports in rapid succession to game the $C_{\text{freq}}$ frequency factor and artificially boost priority.
- **Engineered Mitigation:**
  1. **Strict Deduplication Window:** Only distinct citizen device tokens / verified mobile hashes within a $150\text{ m}$ radius and $14\text{ days}$ are counted.
  2. **Candidate Exclusion:** Unverified candidate submissions do **not** increment the cluster count until verified by the clustering engine.
  3. **Logarithmic Saturation:** Frequency points saturate at $15\text{ pts}$ ($N \ge 6$), capping the maximum possible inflation from report flooding.
- **Residual Risk:** Low. Sybil-style attacks using multiple distinct SIM cards require secondary device-fingerprint monitoring.

---

### Risk 8: Historical or Negated Urgency Statements Causing False Emergency Escalation
- **Vulnerability:** A citizen stating *"An accident happened here last month, but now it is not dangerous"* contains words like *"accident"* and *"dangerous"*. A naive NLP model would classify this as an acute emergency.
- **Engineered Mitigation:**
  - Preserved Phase 2B Safety Gate Parser (`assessUrgencyContext`):
    - Negation detection (`"धोकादायक नाही"`, `"not dangerous"`) overrides urgency to `'routine'`.
    - Historical detection (`"मागील महिन्यात"`, `"happened last month"`) sets `evidenceType: 'HISTORICAL_REFERENCE_ONLY'`, mapping to historical factor $C_{\text{rec}}$, **never** to immediate priority.
- **Residual Risk:** Low. Deterministic regex parser prevents known vernacular negation patterns; novel or unmodeled colloquial phrasings remain an operational risk.

---

### Risk 9: Avoidance of False Precision in Numerical Scores
- **Vulnerability:** Presenting a score as $P_{\text{ops}} = 74.8392$ or $S_{\text{phys}} = 63.42$ creates the illusion of laboratory-grade measurement precision, deceiving municipal administrators.
- **Engineered Mitigation:**
  1. All final scores are rounded to integer values in $[0, 100]$.
  2. Administrative decisions rely on quantile tiers (`IMMEDIATE_EMERGENCY: 85-100`, `HIGH: 65-84`, `MEDIUM: 40-64`, `ROUTINE: 0-39`), not fine decimal gradations.
  3. Indicative integer bands are documented in the explanation object. Empirical standard error will be published only after evaluation on the holdout benchmark.
- **Residual Risk:** Low. Integer rounding eliminates deceptive decimal precision.

---

### Risk 10: Versioning, Determinism, and Audit Reproducibility
- **Vulnerability:** If scoring weights or formulas are modified in a future patch, historical work orders and priority decisions can no longer be explained or defended in court or municipal audits.
- **Engineered Mitigation:**
  1. Every calculation embeds `contractVersion: '2.3.2'`.
  2. Every scoring event generates an immutable cryptographic SHA-256 signature combining input feature vectors and the formula version.
  3. Historical database records are **never overwritten**; priority adjustments create append-only audit log entries in `Incident.history`.
- **Residual Risk:** Low. Cryptographic hashing ensures mathematical determinism; long-term audit integrity depends on database retention policies.

---

## 3. Research Hypotheses vs. Verified Facts Ledger

| ID | Proposition | Status | Verification Prerequisite |
| :--- | :--- | :---: | :--- |
| **H1** | Physical severity follows additive model: $S_{\text{phys}} = \min(100, D_{\text{dim}} + M_{\text{mat}} + H_{\text{haz}} + E_{\text{bio}})$. | **RESEARCH HYPOTHESIS** | Requires validation against annotated expert panel on representative benchmark. |
| **H2** | Operational priority weights: $35\text{ sev} + 25\text{ loc} + 15\text{ traff} + 15\text{ freq} + 10\text{ rec}$. | **RESEARCH HYPOTHESIS** | Requires correlation testing with PCMC triage lists. |
| **H3** | Field-Confirmed Safety-Critical Priority Floor ($P_{\text{ops}} \ge 85$) eliminates life-safety scheduling inversions. | **VALIDATED DESIGN PRINCIPLE** | Mathematical boundary property verified in synthetic test battery; empirical efficacy depends on field inspection integrity. |
| **H4** | Monocular smartphone photos cannot measure metric millimeters without fiducials. | **EMPIRICAL OPTICAL FACT** | Governed by perspective projection scale-depth ambiguity. |
| **H5** | Text keywords (e.g. "hospital") are unreliable for GIS spatial hazard attribution. | **OBSERVED DOMAIN FACT** | Verified through vernacular landmark address usage in local test cases. |
| **H6** | Open manhole synthetic fixture scores $S_{\text{phys}} \ge 80$. | **SYNTHETIC FIXTURE HYPOTHESIS** | Evaluates $D=30, M=12, H=25, E=15 \implies 82$; subject to expert-panel validation. |
| **H7** | Response windows (4h, 24h, 72h, 168h) are official municipal SLAs. | **REJECTED HYPOTHESIS** | Reclassified as Proposed Algorithmic Research Targets (ART). Statutory SLAs derive from RTSA 2015. |
| **H8** | Regional PMR bounding box guarantees PCMC municipal jurisdiction. | **REJECTED HYPOTHESIS** | PMR includes PMC, PCB, Khadki. Official PCMC polygon boundary layer required. |

---

## 4. Technical Debt & Outstanding Gaps Matrix

| Identified Gap | Impact Level | Phase Addressed | Planned Resolution |
| :--- | :---: | :---: | :--- |
| **Absence of Calibrated Dataset** | HIGH | Phase 2C/2D | Tier 1: Macro-category Platt scaling on 1,500 samples (subject to class-balance and holdout checks). Tier 2: Subcategory calibration on 3,600+ samples. |
| **Official PCMC GIS Polygon Ingestion** | HIGH | Phase 2C Implementation | Support GIS-Unavailable Operating Mode until official GeoJSON boundary layers are obtained and verified. |
| **Statutory SLA Harmonization** | MEDIUM | Phase 2C/2D | Align Proposed Algorithmic Research Targets with Maharashtra Right to Public Services Act (RTSA 2015). |
| **Monocular Depth Ambiguity** | LOW | Phase 2C | Maintain RVAG (Relative Visual Anchor Geometry); qualitative scale clarification for ambiguous edge cases. |
