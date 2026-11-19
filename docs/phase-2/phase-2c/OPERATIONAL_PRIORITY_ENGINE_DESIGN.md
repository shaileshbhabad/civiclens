# CivicLens Operational Priority Engine ($P_{\text{ops}}$) Specification
## Five-Factor Synthesis, Decoupled Hazard Governance, and Verified Geospatial Attributions (Corrected)

**Document ID:** `CL-SPEC-P2C-003-REV4`  
**Version:** 2.3.3-CONTRACT-PATCH  
**Phase:** Phase 2C-A (Final Priority & Hazard Contract Patch)  
**Status:** Approved Technical Specification  
**Author:** Principal Software Architect, AI Safety Auditor  
**Approved Baseline Reference:** [PHASE_2C_ARCHITECTURE.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_ARCHITECTURE.md)  

---

## 1. Administrative Objective & Decision Philosophy

While **Physical Severity ($S_{\text{phys}}$)** quantifies intrinsic structural degradation, **Operational Priority ($P_{\text{ops}}$)** determines **when and in what order municipal resources must respond**. 

In municipal administration (specifically for PCMC):
- Operational priority answers *how urgently the municipal corporation must intervene* by synthesizing physical damage with verified societal exposure.
- A medium-severity pothole situated immediately outside the trauma entrance of a major hospital poses severe disruption to emergency ambulances, warranting accelerated response.
- An identical medium-severity pothole on an internal access lane can be safely scheduled for cluster-batch repair.
- Conversely, an acute life-safety emergency (such as a fallen live electrical wire or an open manhole) must **never** be delayed simply because it is located on an internal residential street with low vehicular counts.
- **Safety escalation is independent of priority calculation:** A credible life-safety hazard triggers urgent supervisory notifications immediately, even when priority cannot be calculated due to missing GIS layers.

---

## 2. Three-State Missing Data Semantics & Null Propagation

Every factor of operational priority ($C_{\text{sev}}, C_{\text{loc}}, C_{\text{traff}}, C_{\text{freq}}, C_{\text{rec}}$) strictly implements a **three-state semantic representation**:

```
                       FACTOR STATE REPRESENTATION
                                    │
            ┌───────────────────────┼───────────────────────┐
            ▼                       ▼                       ▼
       CALCULATED            NOT_APPLICABLE            UNAVAILABLE
     Score in [0, Max]          Score = 0             Score = null
     Verified from GIS,       Justified absence     Missing GIS layers,
     road, or image data.     of exposure factor.   unverified GPS, or unrun.
```

1. **`CALCULATED`:** The factor was successfully computed from verified, authoritative sources (e.g. verified PCMC GIS polygon intersection, verified road network segment, verified non-duplicate cluster tally).
2. **`NOT_APPLICABLE`:** The factor is formally irrelevant for the defect's location or context (e.g., Traffic Exposure $C_{\text{traff}} = 0$ is `NOT_APPLICABLE` for a defect located inside an enclosed public municipal park or dedicated pedestrian plaza). **It contributes 0 points to the sum with an explicit status flag.**
3. **`UNAVAILABLE`:** The factor could not be verified due to missing GPS coordinates, unverified municipal polygons, missing road network data, or unqueried history. **It must remain strictly `null`.**

> [!CRITICAL]
> **Zero Default Padding Rule:**
> Default numbers silently pad missing data and deceive administrators into treating an unverified complaint as complete. If data is unavailable, the factor is `null`. The system **bans** injecting synthetic default points for unverified GIS ($10\text{ pts}$), unverified roads ($4\text{ pts}$), or unqueried history ($2\text{ pts}$).

### 2.1 Complete Priority Calculation Rule
A complete scalar Operational Priority score $P_{\text{ops}}$ can be synthesized **ONLY** when:
1. $S_{\text{phys}}$ is `CALCULATED` (not null).
2. All four contextual factors ($C_{\text{loc}}, C_{\text{traff}}, C_{\text{freq}}, C_{\text{rec}}$) are either `CALCULATED` or justified `NOT_APPLICABLE`.

If any applicable factor is `UNAVAILABLE`, **$P_{\text{ops}}$ MUST REMAIN STRICTLY `null`**. The complaint receives status `UNAVAILABLE_INCOMPLETE_FACTORS` and routes to the Central Triage Desk under `MANUAL_PRIORITY_REQUIRED`.

### 2.2 Operational Priority Under Provisional Classification (Single Unified Rule)
A provisional complaint (`decisionState === 'PROVISIONAL'`) **MAY** receive a calculated base operational priority ($P_{\text{ops}} = P_{\text{ops, base}}$) if physical severity $S_{\text{phys}}$ and every required contextual factor ($C_{\text{loc}}, C_{\text{traff}}, C_{\text{freq}}, C_{\text{rec}}$) are independently available and valid (`CALCULATED` or `NOT_APPLICABLE`).

However, municipal safety and administrative governance strictly enforce:
1. **No Field-Confirmed Safety Floor:** The non-linear priority floor ($P_{\text{ops}} \ge 85$) is **NOT** applied, because the hazard has not been confirmed on-site by an authorized inspector or certified telemetry sensor (`hazardEvidenceStatus !== 'FIELD_CONFIRMED'`).
2. **No Automated Functional Department Dispatch:** Automated contractor work orders remain strictly blocked (`dispatchGatePassed = false`). The five-condition automated dispatch gate fails Condition 1 (`decisionState !== 'CONFIRMED'`).
3. **Retain Central Triage Desk Assignment:** The complaint is routed strictly to `assignedDepartment = 'Central Triage Desk'` under `routingStatus = 'PROVISIONAL_INSPECTION_REQUIRED'`.
4. **Maintain Urgent Human Escalation:** If a credible acute hazard is detected or asserted, `hazardModel.safetyEscalationRequired = true` fires immediately, initiating urgent notification tracking to the configured emergency recipient or Central Triage Desk channel.
5. **Strict Null If Incomplete:** If any required physical or contextual factor is unavailable, operational priority MUST remain strictly `null` with status `UNAVAILABLE_INCOMPLETE_FACTORS`.

---

## 3. Mathematical Formulation (Research Hypothesis H2)

Operational priority is modeled as an additive synthesis of five weighted components:

$$P_{\text{ops, base}} = \begin{cases}
\min\left(100, \, C_{\text{sev}} + C_{\text{loc}} + C_{\text{traff}} + C_{\text{freq}} + C_{\text{rec}}\right) & \text{if all factors are } \texttt{CALCULATED} \text{ or } \texttt{NOT\_APPLICABLE} \\
\text{null} & \text{if any factor is } \texttt{UNAVAILABLE}
\end{cases}$$

Where the five constituent research allocations are:
1. **$C_{\text{sev}} = w_s \cdot S_{\text{phys}}$ (Physical Severity Component):** Maximum $35\text{ points}$
2. **$C_{\text{loc}} = w_{\text{loc}} \cdot L_{\text{risk}}$ (Locality Risk Component):** Maximum $25\text{ points}$
3. **$C_{\text{traff}} = w_{\text{traff}} \cdot T_{\text{arterial}}$ (Traffic Exposure Component):** Maximum $15\text{ points}$
4. **$C_{\text{freq}} = w_{\text{freq}} \cdot F_{\text{cluster}}$ (Incident Cluster Frequency):** Maximum $15\text{ points}$
5. **$C_{\text{rec}} = w_{\text{rec}} \cdot R_{\text{hist}}$ (Chronic Recurrence & History):** Maximum $10\text{ points}$

$$\sum \text{Max Allocations} = 35 + 25 + 15 + 15 + 10 = 100\text{ points}$$

---

## 4. Factor 1: Physical Severity Contribution ($C_{\text{sev}} \in [0, 35]$)

- **Input:** Continuous Physical Severity score $S_{\text{phys}} \in [0, 100]$ computed by the Physical Severity Engine.
- **Formula:**
  $$C_{\text{sev}} = \text{round}\left(0.35 \times S_{\text{phys}}\right)$$
- **State Representation:**
  - `CALCULATED`: When $S_{\text{phys}}$ is a valid integer in $[0, 100]$.
  - `UNAVAILABLE`: When $S_{\text{phys}}$ is `null` (due to unusable image or partial assessment). Propagates $P_{\text{ops}} = \text{null}$.

---

## 5. Factor 2: Locality Risk ($C_{\text{loc}} \in [0, 25]$)

### 5.1 Geospatial Attribution Hierarchy & Zero Keyword Leakage
> [!CRITICAL]
> **Zero Text-Keyword Locality Proof Rule:**
> A citizen description containing words like *"near DY Patil Hospital"* or *"opposite school"* **MUST NEVER** be accepted as proof that the defect is located within a sensitive corridor. Textual landmark mentions are frequently used merely as address cues or historical references. Locality risk must derive **EXCLUSIVELY** from verified GIS 2D polygon intersection queries against official municipal spatial layers.

### 5.2 Four-Tier Geospatial Verification Hierarchy & GPS Accuracy Semantics
To prevent jurisdictional misattribution, geospatial evaluation enforces four distinct verification gates using **nullable booleans** (`boolean | null`) to separate unknown from false:

```
[Complaint Coordinates: lng, lat]
                 │
                 ├── 1. Regional Bounds Check: PMR [73.65-74.10, 18.40-18.85] ──► isWithinRegionalBounds (boolean | null)
                 │
                 ├── 2. Municipal Polygon: Official PCMC Boundary GeoJSON ─────────► isMunicipalityVerified (boolean | null)
                 │
                 ├── 3. Ward Polygon: Official PCMC Ward 20 GeoJSON ──────────────► isWardVerified (boolean | null)
                 │
                 └── 4. Asset Responsibility: DP Road / Property Attribution ─────► isDepartmentResponsibilityVerified (boolean | null)
```

1. **Regional Bounds Validation (`isWithinRegionalBounds`):** Checks whether coordinates fall within the broad Pune Metropolitan Region. **A regional bounding box must NEVER be described as verified PCMC jurisdiction.** (`true`: in PMR; `false`: outside; `null`: missing GPS).
2. **Municipal Boundary Verification (`isMunicipalityVerified`):** Evaluates `$geoIntersects` against official PCMC administrative polygon boundaries. (`true`: inside PCMC; `false`: outside PCMC; `null`: unassessed or GIS layer unavailable).
3. **Ward Polygon Verification (`isWardVerified`):** Snaps coordinates to official PCMC electoral ward polygons. (`true`: inside Ward 20; `false`: outside Ward 20; `null`: unassessed or GIS layer unavailable).
4. **Department Asset Responsibility (`isDepartmentResponsibilityVerified`):** Snaps road segments to municipal ownership vs. National Highways (NHAI), state expressways (MSRDC), or private gated community roads. (`true`: municipal responsibility; `false`: external agency; `null`: unassessed).

### 5.3 Physical GPS Accuracy Semantics
- **Precision $\ne$ Accuracy:** High decimal string precision (e.g. 5 or 6 decimal places) only indicates numerical formatting resolution ($1.1\text{ m}$ for 5 decimal places), **NOT** the physical horizontal accuracy of the location fix. A device can output 7 decimal places for a cell-tower triangulation with $1,500\text{ m}$ actual error.
- **Physical Accuracy Metric:** Where available from mobile device telemetry (e.g. HTML5 Geolocation API, Android Location Provider), the engine ingests `horizontalAccuracyMeters`.
- **Operational Tolerance:** If `horizontalAccuracyMeters` is missing, unverified, or exceeds $25\text{ m}$ (inadequate for municipal buffer queries or road snapping), the spatial assessment is marked `UNAVAILABLE` or `SPATIAL_UNCERTAIN`.
- Decimal precision is used strictly as a format validation / warning signal, **never** as proof of ground measurement accuracy.

### 5.4 GIS Implementation Boundaries & GIS-Unavailable Operating Mode
Until official PCMC municipality, ward, and department-responsibility spatial layers are formally acquired, ingested, and validated in the repository:
- All GIS factors must evaluate to `UNAVAILABLE` (`score: null`, tier: `'UNVERIFIED_GIS'`).
- Do not award locality points or traffic points from assumed data or approximate mock coordinates.
- OpenStreetMap and rough bounding boxes must NOT be treated as authoritative PCMC municipal boundaries or ownership.
- Specific named locations (such as YCM Hospital or Pimpri Railway Station) are illustrative operational examples and must NOT be hardcoded as verified polygon data unless an official validated spatial dataset exists in the repository.
- The engine operates in a formal **GIS-Unavailable Operating Mode**, where missing GIS factors remain `null`, preventing synthetic score inflation.

| Locality Tier | Spatial GIS Criteria | $C_{\text{loc}}$ Points | Status |
| :--- | :--- | :---: | :--- |
| **`EMERGENCY_HEALTHCARE`** | Verified GIS intersection with $100\text{ m}$ buffer of registered hospital or trauma center. | **$25\text{ pts}$** | `CALCULATED` |
| **`EDUCATIONAL_CAMPUS`** | Verified GIS intersection with $100\text{ m}$ buffer of primary/secondary school or college. | **$20\text{ pts}$** | `CALCULATED` |
| **`TRANSIT_HUB_METRO`** | Verified GIS intersection with $150\text{ m}$ of verified railway, Metro, or BRTS terminal. | **$18\text{ pts}$** | `CALCULATED` |
| **`COMMERCIAL_MARKET`** | Verified GIS intersection with designated market zones. | **$14\text{ pts}$** | `CALCULATED` |
| **`STANDARD_RESIDENTIAL`** | Point falls within verified PCMC residential ward sector, outside sensitive buffers. | **$10\text{ pts}$** | `CALCULATED` |
| **`PERIPHERAL_UNDEVELOPED`**| Point falls within verified unpopulated sector or vacant municipal land. | **$5\text{ pts}$** | `CALCULATED` |
| **`UNVERIFIED_GIS`** | GPS coordinates missing, imprecise ($> 25\text{ m}$ error), or municipal polygon layers offline. | **`null`** | `UNAVAILABLE` |

---

## 6. Factor 3: Traffic Exposure & Network Vulnerability ($C_{\text{traff}} \in [0, 15]$)

- **Permitted Source:** Official PCMC Development Plan (DP) Road Network GIS layer.
- **Snapping Tolerance:** Nearest road centerline within $15\text{ m}$ (provided horizontal accuracy $\le 15\text{ m}$).
- **Operating Constraint:** In GIS-Unavailable Operating Mode, road hierarchy is `UNVERIFIED_ROAD` ($C_{\text{traff}} = \text{null}$).

| Road Hierarchy | GIS Feature Class / Tag | $C_{\text{traff}}$ Points | Status |
| :--- | :--- | :---: | :--- |
| **`MAJOR_ARTERIAL_HIGHWAY`** | Verified Major Arterial / BRTS Corridors. | **$15\text{ pts}$** | `CALCULATED` |
| **`COLLECTOR_BUS_ROUTE`** | Major ward connecting avenues with PMPML bus routes. | **$10\text{ pts}$** | `CALCULATED` |
| **`INTERNAL_COLONY_LANE`** | Sub-arterial colony lanes, residential access streets ($<9\text{ m}$ width). | **$4\text{ pts}$** | `CALCULATED` |
| **`PEDESTRIAN_PATH_ONLY`** | Dedicated pedestrian plazas, elevated skywalks, non-motorized pathways. | **$0\text{ pts}$** | `NOT_APPLICABLE` |
| **`UNVERIFIED_ROAD`** | Road layer unavailable or coordinate snapping $> 15\text{ m}$ from network. | **`null`** | `UNAVAILABLE` |

---

## 7. Factor 4: Verified Incident Frequency ($C_{\text{freq}} \in [0, 15]$)

### 7.1 Verified Cluster Counting & Anti-Manipulation
- **Clustering Threshold:** Verified reports within $150\text{ m}$ geospatial radius and $14\text{ days}$ temporal window.
- **Candidate Duplicate Exclusion:** Unverified candidate submissions or reports flagged as pending verification do **not** increment the tally.
- **Manipulation Defenses:** Submissions from the same device token or mobile hash within 24 hours are deduplicated to prevent report flooding.

| Cluster Report Volume ($N_{\text{reports}}$) | $C_{\text{freq}}$ Points | Status |
| :--- | :---: | :--- |
| **$N \ge 6\text{ reports}$** (Heavy Public Cluster) | **$15\text{ pts}$** | `CALCULATED` |
| **$N = 4 - 5\text{ reports}$** (Moderate Cluster) | **$12\text{ pts}$** | `CALCULATED` |
| **$N = 2 - 3\text{ reports}$** (Emerging Cluster) | **$8\text{ pts}$** | `CALCULATED` |
| **$N = 1\text{ report}$** (Isolated Report) | **$4\text{ pts}$** | `CALCULATED` |
| **`UNVERIFIED_CLUSTER`** | Cluster query failed or database index timeout. | **`null`** | `UNAVAILABLE` |

---

## 8. Factor 5: Chronic Recurrence & Resolution History ($C_{\text{rec}} \in [0, 10]$)

### 8.1 Historical Absence vs. Unavailable History
> [!CRITICAL]
> **Verified Absence vs. Unavailable History:**
> A count of zero prior complaints in the database is **NOT** automatically proof of a first-time defect. It could reflect an unmonitored zone, an archived legacy table, or database downtime. The engine distinguishes:
> - `VERIFIED_HISTORICAL_ABSENCE`: The coordinate falls in a ward sector with verified complete 180-day logging coverage and zero recorded incidents (`isVerifiedHistoricalAbsence = true`).
> - `UNAVAILABLE_HISTORY`: Historical records are unqueried, coverage is incomplete, or query timed out (`isVerifiedHistoricalAbsence = null`).

| Recurrence Tier | Audit History Criteria | $C_{\text{rec}}$ Points | Status |
| :--- | :--- | :---: | :--- |
| **`CHRONIC_DISPUTED_FAILURE`** | $2+$ resolved complaints at this location in past $180\text{ days}$ with an active citizen dispute. | **$10\text{ pts}$** | `CALCULATED` |
| **`CHRONIC_RECURRENT_LOCATION`**| $2+$ resolved complaints at this location in past $180\text{ days}$ (recurrent reopening). | **$6\text{ pts}$** | `CALCULATED` |
| **`REPEAT_INCIDENT`** | Exactly $1$ prior resolved complaint at this location in past $180\text{ days}$. | **$4\text{ pts}$** | `CALCULATED` |
| **`FIRST_TIME_REPORT`** | Verified 180-day audit coverage confirms zero prior resolved complaints at this location. | **$2\text{ pts}$** | `CALCULATED` |
| **`UNAVAILABLE_HISTORY`** | Historical records unverified or coverage incomplete. | **`null`** | `UNAVAILABLE` |

---

## 9. Decoupled Safety-Critical Hazard Model, Priority Floor & Dispatch Gate

### 9.1 Decoupling Category from Observed Hazard & Canonical Safety-Escalation Authority
In previous drafts, category membership alone (e.g. `ROAD-MANH` or `ELEC-WIRE`) triggered an automatic priority floor of 85. This was flawed: a citizen reporting a slightly loose manhole cover or an abandoned, de-energized telecom cable does not constitute an immediate lethal emergency.

The corrected architecture decouples these concepts into distinct semantic attributes:

```
[Citizen Submission]
        │
        ├── hazardCategory ────────► Canonical subcategory ID (e.g. 'ELEC-WIRE', 'ROAD-MANH')
        │
        ├── hazardDetected ────────► Nullable Boolean (true: detected; false: verified absent; null: unassessed)
        │
        ├── hazardSeverity ────────► Enum: 'ACUTE_LETHAL' | 'CARRIAGEWAY_COLLISION' | 'PEDESTRIAN_TRIP_SKID' | 'NEGLIGIBLE'
        │
        ├── hazardEvidenceStatus ──► Enum: 'FIELD_CONFIRMED' | 'AI_SUPPORTED' | 'CITIZEN_REPORTED' | 'PROVISIONAL' | 'CONFLICTING' | 'UNASSESSED'
        │
        ├── hazardModel.safetyEscalationRequired ──► Nullable Boolean (CANONICAL PERSISTED SOURCE OF TRUTH)
        │   (true: alert supervisor; false: no escalation; null: unassessed)
        │   [Note: reviewFlags.safetyEscalationRequired is a derived, read-only compatibility projection]
        │
        └── isSafetyCriticalAcuteHazard ──► Nullable Boolean (Dedicated indicator: true when FIELD_CONFIRMED + ACUTE_LETHAL)
```

**Single Canonical Source of Truth for Safety Escalation:**
- **Authority:** `hazardModel.safetyEscalationRequired` is the single authoritative persisted field in the database schema (`Complaint.ai_analysis.hazardModel.safetyEscalationRequired`).
- **Read-Only Projection:** `reviewFlags.safetyEscalationRequired` is defined strictly as a derived, read-only compatibility projection (`reviewFlags.safetyEscalationRequired === hazardModel.safetyEscalationRequired`) implemented via Mongoose virtual or serialization getter. It cannot be independently updated or written.
- **Null Semantics:** Takes values `true | false | null` with Mongoose `default: null`. `null` represents unassessed/unverified; `true` represents an active safety escalation; `false` represents an evaluated and verified absence of acute hazard.
- **Consistency Invariant:** Under all circumstances, `reviewFlags.safetyEscalationRequired` must identically mirror `hazardModel.safetyEscalationRequired`. Dual-write divergence is strictly prohibited.

### 9.2 The Corrected Priority Floor Condition & Strict Null Invariant
The non-linear priority floor ($P_{\text{ops}} \ge 85$) is applied **ONLY** when an acute life-safety threat is **empirically certified by field inspection or physical sensor** AND base priority is already calculated:

1. **Base Priority Prerequisite:** Base priority ($P_{\text{ops, base}} = C_{\text{sev}} + C_{\text{loc}} + C_{\text{traff}} + C_{\text{freq}} + C_{\text{rec}}$) is calculated only when physical severity $S_{\text{phys}}$ and all required contextual factors are available (`CALCULATED`) or justified as `NOT_APPLICABLE`.
2. **Floor Application on Calculated Base:** The safety floor applies **ONLY** when base priority is already `CALCULATED`:
   $$\text{If } (P_{\text{ops, base}} \neq \text{null} \;\land\; \texttt{hazardEvidenceStatus} \equiv \text{'FIELD\_CONFIRMED'} \;\land\; \texttt{hazardSeverity} \equiv \text{'ACUTE\_LETHAL'}) \implies P_{\text{ops}} = \max\left(P_{\text{ops, base}}, \, 85\right)$$
3. **Strict Null Invariant (Zero Score Fabrication):** If base priority is `null` or unavailable due to missing physical severity or missing contextual factors (such as unverified GIS layers), final operational priority **MUST REMAIN STRICTLY `null`**, even when a hazard is `FIELD_CONFIRMED` and `ACUTE_LETHAL`:
   $$\text{If } P_{\text{ops, base}} \equiv \text{null} \implies P_{\text{ops}} = \text{null} \quad (\text{status: } \texttt{UNAVAILABLE\_INCOMPLETE\_FACTORS})$$
4. **Preserved Acute Safety Protections:** In that case, the system strictly preserves all emergency safeguards:
   - `hazardModel.isSafetyCriticalAcuteHazard = true`
   - `hazardModel.safetyEscalationRequired = true` (and read-only projection `reviewFlags.safetyEscalationRequired = true`)
   - Urgent human supervisory notification is immediately initiated and its actual delivery status recorded via `notificationTracking`
   - Ticket routing is held at `Central Triage Desk` under `PROVISIONAL_INSPECTION_REQUIRED` or `UNVERIFIED_JURISDICTION_HOLD`
5. **Score Fabrication Ban:** The safety floor **must never manufacture a numerical score or bypass missing-factor rules**. AI modal concordance alone (image and text agreeing) does **not** qualify for the automated floor.

### 9.3 Independent Emergency Escalation Path & Provisional Priority Synthesis
Urgent human safety escalation operates **completely independently** of numerical operational priority score calculation.

**Operational Rule for Provisional Submissions:**
1. **When Contextual Factors are Complete:** A provisional complaint (`decisionState === 'PROVISIONAL'`) receives a calculated base operational priority ($P_{\text{ops}} = P_{\text{ops, base}}$) if physical severity and all contextual factors are independently available. However:
   - The field-confirmed safety floor ($85$) is **NOT** applied (`isSafetyFloorApplied: false`).
   - Automated contractor dispatch remains strictly blocked (`dispatchGatePassed = false`).
   - The complaint is retained at the Central Triage Desk under `PROVISIONAL_INSPECTION_REQUIRED`.
   - Urgent human escalation (`hazardModel.safetyEscalationRequired = true`) is maintained when an acute hazard is reported.
2. **When Contextual Factors are Incomplete ($P_{\text{ops, base}} = \text{null}$):**
   - **Zero Priority Score Fabrication:** `operationalPriority.score = null` with status `UNAVAILABLE_INCOMPLETE_FACTORS`.
   - **Immediate Supervisory Escalation:** If an acute hazard is reported or detected provisionally, `hazardModel.safetyEscalationRequired = true` fires immediately, initiating an urgent high-priority notification to the configured emergency recipient or Central Triage Desk channel.
   - **Explicit Notification Audit:** Recipient provenance, delivery status (`PENDING`, `DISPATCHED`, `FAILED`, `NOT_ATTEMPTED`), timestamp, and failure reason are explicitly recorded. Delivery failure does **not** alter the underlying hazard evaluation.
   - **No Automated Contractor Dispatch:** Automated contractor work orders remain strictly blocked until a human inspector or verified field sensor confirms the site.
   - **Queue Placement:** Held at Central Triage Desk under `PROVISIONAL_INSPECTION_REQUIRED`.

### 9.4 Standardized Complete Automated Dispatch Gate
All automated functional department dispatch decisions are governed by a single standardized gate:

Automated functional department dispatch requires **ALL FIVE CONDITIONS**:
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

### 9.5 Priority Floor & Hazard Escalation Matrix (Concrete Test Cases)

| Test Case | Hazard Status | Hazard Severity | Context Factors (GIS / Road) | Base Priority ($P_{\text{ops, base}}$) | Final Priority ($P_{\text{ops}}$) | Dedicated Hazard Indicator (`isSafetyCriticalAcuteHazard`) | Safety Escalation (`safetyEscalationRequired`) | Notification & Routing Action |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Case 1: Field-Confirmed + Complete Factors** | `FIELD_CONFIRMED` | `ACUTE_LETHAL` | Complete (`CALCULATED`) | 72 | **85** (Floor applied: $\max(72, 85)$) | `true` | `true` | High-priority supervisory alert tracked; eligible for automated dispatch if all 5 gate conditions met. |
| **Case 2: Field-Confirmed + Missing GIS** | `FIELD_CONFIRMED` | `ACUTE_LETHAL` | Missing / Unverified (`UNAVAILABLE`) | `null` | **`null`** (`UNAVAILABLE_INCOMPLETE_FACTORS`) | `true` | `true` | **Zero score fabrication.** High-priority supervisory alert tracked; held at Central Triage Desk. |
| **Case 3: Provisional + Complete Factors** | `PROVISIONAL` | `ACUTE_LETHAL` | Complete (`CALCULATED`) | 65 | **65** (No field floor applied) | `null` | `true` | Urgent supervisory alert tracked; contractor work orders **strictly blocked**; held at Central Triage Desk. |
| **Case 4: Provisional + Missing GIS** | `PROVISIONAL` | `ACUTE_LETHAL` | Missing / Unverified (`UNAVAILABLE`) | `null` | **`null`** (`UNAVAILABLE_INCOMPLETE_FACTORS`) | `null` | `true` | **Zero score fabrication.** Urgent supervisory alert tracked; held at Central Triage Desk under provisional hold. |

---

## 10. Proposed Algorithmic Research Targets (ART) for Response Windows

> [!WARNING]
> **Research Assumption Notice (SLA Governance):**
> The response windows specified below ($4\text{h}, 24\text{h}, 72\text{h}, 168\text{h}$) are **Proposed Algorithmic Research Targets (ART)** for experimental priority queue ranking. They do **NOT** represent official PCMC statutory Service Level Agreements. Official SLAs must derive from the **Maharashtra Right to Public Services Act (RTSA 2015)** and the published **PCMC Citizen's Charter (Nagarik Sanad)**.

| Priority Tier | $P_{\text{ops}}$ Range | Proposed Response Target (ART) | Operational Workflow |
| :--- | :---: | :---: | :--- |
| **`IMMEDIATE_EMERGENCY`** | $85 - 100$ | $4\text{ hours}$ (Proposed) | Immediate field inspection and site barricading. |
| **`HIGH_PRIORITY`** | $65 - 84$ | $24\text{ hours}$ (Proposed) | Accelerated departmental work order issuance. |
| **`MEDIUM_PRIORITY`** | $40 - 64$ | $72\text{ hours}$ (Proposed) | Routine ward maintenance schedule. |
| **`ROUTINE_PLANNED`** | $0 - 39$ | $168\text{ hours}$ ($7\text{ days}$) (Proposed) | Cluster-batch contractor assignment. |
| **`UNAVAILABLE_HOLD`** | `null` | `HOLD` | Held at Central Triage Desk for manual review. |
