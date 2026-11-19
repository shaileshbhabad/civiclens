# CivicLens Physical Severity Engine ($S_{\text{phys}}$) Specification
## Mathematical Formulation, Observability Matrix, and Three-State Missing Data Semantics (Corrected)

**Document ID:** `CL-SPEC-P2C-002-REV4`  
**Version:** 2.3.3-CONTRACT-PATCH  
**Phase:** Phase 2C-A (Final Priority & Hazard Contract Patch)  
**Status:** Approved Technical Specification  
**Author:** Principal Software Architect, AI Safety Auditor  
**Approved Baseline Reference:** [PHASE_2C_ARCHITECTURE.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_ARCHITECTURE.md)  

---

## 1. Engineering Rationale & Observability Philosophy

In municipal civil engineering, **Physical Severity ($S_{\text{phys}}$)** quantifies the objective physical and material degradation of a civic defect. It is strictly an intrinsic property of the physical world, unpolluted by location, vehicular traffic, or administrative deadlines.

### 1.1 The Physical Observability Boundary
A core defect in ungrounded AI architectures is claiming that an ordinary smartphone photograph can measure microscopic, chemical, or sub-surface physical properties. CivicLens establishes strict boundaries between four distinct evidence tiers:

```
[Evidence Sourcing Hierarchy]
       │
       ├── 1. DIRECTLY VISUALLY OBSERVABLE (AI-Supported Visual Evidence)
       │      Surface Geometry, Apparent Texture, Cracks, Visible Debris, Relative Scale Ratios.
       │      Statistical model inference only — NOT ground truth.
       │
       ├── 2. CITIZEN-REPORTED EVIDENCE (Subjective Testimony)
       │      Perceived Odor, Reported Duration, Subjective Shock, Sound of Rattling, Near Misses.
       │      Unverified citizen assertion.
       │
       ├── 3. FIELD-INSPECTOR-VERIFIED EVIDENCE (On-Site Municipal Verification)
       │      Calibrated Dipstick Depth, Rebar Integrity, Physical Coring, Official Inspection Signoff.
       │      Certified physical ground truth.
       │
       └── 4. SENSOR & LABORATORY-VERIFIED EVIDENCE (Scientific Instrumentation)
              Live Multimeter Voltage (V), Bacterial Culture (CFU/mL), Chemical Toxicity Assays, GPR.
              Certified physical measurement.
```

### 1.2 Non-Negotiable Physical Observability Limits
1. **Photographs cannot verify electrical voltage:** An image of a black cable on the ground shows visual geometry and position. It does **not** prove whether the cable carries electric current, high voltage, or is a harmless, de-energized telecom cable.
2. **Photographs cannot verify pathogens or water chemical toxicity:** An image of dark brownish water shows visual turbidity and surface coloration. It does **not** prove the presence of *Escherichia coli*, cholera, or toxic industrial effluents. Pathogen detection is strictly **LABORATORY-ONLY**.
3. **Photographs cannot measure metric depth/area without calibration:** A monocular 2D image has scale-depth ambiguity. Millimeter and centimeter metrics from arbitrary camera angles are ill-posed.
4. **Photographs cannot evaluate sub-surface structural voids:** An asphalt surface with hairline cracks may conceal a massive subsurface cavity, or it may be structurally sound. Underground voids require ground-penetrating radar or physical coring.

### 1.3 Evidence Governance Definitions
To prevent model overreach, CivicLens strictly defines what evidence qualifies for each operational stage:
- **AI-Supported Hazard Detection:** Computer vision model inference or text extraction identifying acute hazard patterns (e.g. cavity geometry matching an open manhole, fallen pole, exposed wire on street) with confidence $\ge 0.70$. Emits `hazardDetected: true` (or `null` if unobserved), representing an algorithmic cue.
- **Provisional Hazard Escalation & Canonical Persistence:** When AI-supported hazard detection OR citizen text reports an acute lethal risk (`ACUTE_LETHAL`), but on-site inspection has not occurred. Sets canonical `hazardModel.safetyEscalationRequired = true` (with derived read-only projection `reviewFlags.safetyEscalationRequired = true`), raising an immediate supervisory alert for urgent human verification. A provisional complaint MAY receive a calculated base operational priority ($P_{\text{ops}} = P_{\text{ops, base}}$) if physical severity and all contextual factors are independently available and valid, but without the field-confirmed priority floor ($85$), with automated contractor dispatch blocked, and retained at the Central Triage Desk under `PROVISIONAL_INSPECTION_REQUIRED`.
- **Field-Confirmed Hazard:** An acute hazard certified on-site by an authorized municipal inspector or calibrated telemetry sensor. Emits `hazardEvidenceStatus = 'FIELD_CONFIRMED'` and sets dedicated indicator `isSafetyCriticalAcuteHazard = true`.
- **Priority Floor Prerequisite & Strict Null Invariant:** Applied **ONLY** when base priority ($P_{\text{ops, base}}$) is already `CALCULATED` AND an acute lethal hazard is certified as `FIELD_CONFIRMED` (`hazardEvidenceStatus === 'FIELD_CONFIRMED'` AND `hazardSeverity === 'ACUTE_LETHAL'`). If base priority is `null` (e.g. missing GIS layers), final operational priority **must remain strictly `null`**; the safety floor never manufactures scores. Concordance between image and text models alone is algorithmic agreement, **never** certified physical ground truth, and does **not** qualify for the automated floor.

### 1.4 Hazard Contradiction & Escalation Logic (Per-Hazard Rules)
In real-world municipal reporting, visual predictions and citizen text frequently diverge. Contradictions must be governed by the physical observability boundary of each specific hazard type:

1. **Non-Visible Physical Properties (Voltage, Toxicity, Biological Pathogens, Subsurface Voids):**
   - *Optical Constraint:* A 2D photograph **cannot** disprove electrical voltage in a wire, cannot disprove cholera/coliform in water, and cannot disprove voids beneath pavement.
   - *Safety Rule:* A contradictory visual classification (e.g. vision model predicting `"inert wire"` or `"clean water"`) **MUST NOT automatically suppress a credible citizen life-safety report**.
   - *Operational Action:* If a citizen report indicates an acute threat (e.g. sparking, electrocution, sewer backflow into drinking tap) and the threat cannot be definitively disproved by the image, the system **MUST RETAIN urgent human verification** (`safetyEscalationRequired = true`, notification dispatched to configured emergency recipient or Central Triage Desk channel).
2. **Directly Observable Physical Geometry (Open Holes, Overturned Poles, Collapsed Structures):**
   - *Validation Standard:* A visual contradiction can genuinely invalidate an escalation **ONLY** when a clear, high-resolution, un-occluded photo definitively captures the exact physical asset and demonstrates **geometric impossibility** (e.g. citizen claims an open manhole, but a clear timestamped photo shows a completely intact, flush, securely bolted iron cover).
   - *Evidence Requirement:* If there is any shadow, obstruction, distance, darkness, blur ($Q_{\text{vis}} < 25$), or viewpoint ambiguity, the visual contradiction **cannot** dismiss the claim; human verification must be retained.

---

## 2. Three-State Missing Data Semantics

Every assessment factor ($D_{\text{dim}}, M_{\text{mat}}, H_{\text{haz}}, E_{\text{bio}}$) and the composite score $S_{\text{phys}}$ strictly implement a **three-state semantic representation**:

```
                       COMPONENT STATE MODEL
                                 │
         ┌───────────────────────┼───────────────────────┐
         ▼                       ▼                       ▼
    CALCULATED            NOT_APPLICABLE            UNAVAILABLE
  Score in [0, Max]          Score = 0             Score = null
  Derived from valid       Justified by canonical   Input sensor missing,
  empirical evidence.      defect physics.          degraded, or unobserved.
```

1. **`CALCULATED`:** The factor was successfully evaluated from verified visual or sensor evidence, contributing its computed point value to the sum.
2. **`NOT_APPLICABLE`:** The factor is formally irrelevant based on the physical nature of the canonical subcategory (e.g. biological risk $E_{\text{bio}}$ is inherently $0$ for an inert electrical cable or dry pothole). **It contributes 0 points to the sum with an explicit status tag.**
3. **`UNAVAILABLE`:** The factor is physically applicable to the issue type, but could not be evaluated due to missing imagery, extreme blur, occlusion, or unobserved conditions. **It must remain strictly `null`.**

> [!CRITICAL]
> **Zero vs. Unknown Distinguishment:**
> A score of $0$ means *"this risk is verified not to exist"*. A score of `null` means *"this factor is unknown or unassessed"*. The system must **never** treat an `UNAVAILABLE` factor as $0$ points.

---

## 3. Mathematical Formulation (Research Hypothesis H1)

Physical severity is modeled as an additive, bounded formulation:

$$S_{\text{phys}} = \begin{cases}
\min\left(100, \, D_{\text{dim}} + M_{\text{mat}} + H_{\text{haz}} + E_{\text{bio}}\right) & \text{if all applicable components are } \texttt{CALCULATED} \text{ or } \texttt{NOT\_APPLICABLE} \\
\text{null} & \text{if any applicable component is } \texttt{UNAVAILABLE}
\end{cases}$$

Where the maximum research point allocations are:
- **$D_{\text{dim}} \in [0, 40]$:** Defect Physical Dimensions & Scale (Relative Visual Anchor Tiers)
- **$M_{\text{mat}} \in [0, 20]$:** Material Degradation & Observable Surface Fracture
- **$H_{\text{haz}} \in [0, 25]$:** Immediate Physical Kinetic Hazard Geometry
- **$E_{\text{bio}} \in [0, 15]$:** Biological Contamination & Waste Vector Risk

---

## 4. Component Observability & Evidence Attribution Matrix

For every physical severity component, the table below documents the exact evidence sourcing boundary:

| Component | Max Pts | Directly Visually Observable (AI-Supported) | Citizen-Reported (Text/Voice) | Field-Inspection-Only (JE / Inspector) | Laboratory-Only Verification |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **$D_{\text{dim}}$ (Scale)** | 40 | Relative visual anchor ratio (tire, curb, footwear). Bounded ordinal tiers (`MICRO` to `EXTENSIVE`). | Qualitative citizen comparison ("smaller than a bucket", "wheel-sized"). | Calibrated laser tape area ($m^2$), calibrated dipstick depth ($cm$). | Not applicable. |
| **$M_{\text{mat}}$ (Material)** | 20 | Surface wearing course wear, exposed aggregate stone, cracked slab edges, displaced masonry. | Sound of rattling cover, duration of worsening crack. | Sub-base soil compaction, asphalt core sample thickness, tensile rebar rust. | Metallurgy / concrete compression testing. |
| **$H_{\text{haz}}$ (Hazard)** | 25 | Open cavity hole, fallen tree limb blocking lane, exposed wire resting on street, active sparking. | Citizen reported electric shock, near-miss vehicle skid, pedestrian fall. | Structural tilt angle ($^\circ$), electrical line voltage ($V$) measurement with multimeter. | Forensic failure analysis. |
| **$E_{\text{bio}}$ (Biohazard)**| 15 | Decomposing organic solid waste, pooled dark liquid, visible dead animal carcass. | Pungent putrid odor, foul taste in tap water, visible worms/maggots reported. | Effluent source tracing, dye testing in drainage lines. | Microbial culture (coliform/E. coli counts), chemical turbidity, toxicity assays. |

---

## 5. Component 1: Defect Dimensions ($D_{\text{dim}} \in [0, 40]$) & Relative Visual Anchor Geometry (RVAG)

### 5.1 Relative Visual Anchor Geometry (RVAG) & VLM Scale Estimation
CivicLens rejects hallucinated metric millimeter claims. In Phase 2C.1, scale estimation is conducted via **VLM-assisted ordinal scale estimation with optional external RVAG ratio input** (in-process pixel-level computer vision segmentation is not implemented in Phase 2C.1; any metric pixel calculations require external preprocessing):

$$R_{\text{anchor}} = \frac{\text{Area}(\text{Defect Segment Px})}{\text{Area}(\text{Detected Contextual Anchor Px})}$$

Contextual anchors include standard street elements: vehicle tires ($\approx 60\text{ cm}$ diameter), standard curb stones ($\approx 15\text{ cm}$ height), paver blocks ($\approx 20\text{ cm} \times 10\text{ cm}$), and adult footwear ($\approx 28\text{ cm}$). Anchor detection inspects positive text mentions while explicitly rejecting negated mentions (e.g., "no tire visible" $\to$ `NONE`) and resolving contradictory multi-anchor mentions to `NONE`.

#### Ordinal Scale Tiers & Observability Status:
| Scale Tier | Relative Visual Ratio Criteria | $D_{\text{dim}}$ Pts | Observability Status | Evidence Description |
| :--- | :--- | :---: | :--- | :--- |
| **`EXTENSIVE`** | Defect exceeds $1.0\times$ vehicle tire width or spans $>30\%$ of carriageway lane. | **$40\text{ pts}$** | `CALCULATED` | Wide-angle shot showing massive crater or multi-meter spillage. |
| **`MAJOR`** | Defect spans $0.5 - 1.0\times$ vehicle tire width or $2\times$ curb height. | **$30\text{ pts}$** | `CALCULATED` | Distinct boundary exceeding standard footwear length. |
| **`MODERATE`** | Defect spans approximate footwear length ($25-30\text{ cm}$). | **$20\text{ pts}$** | `CALCULATED` | Localized depression or localized waste pile with valid scale evidence. |
| **`MINOR`** | Small surface spall, hairline fissure, or isolated small debris. | **$10\text{ pts}$** | `CALCULATED` | Superficial surface blemish. |
| **`MICRO`** | Negligible cosmetic blemish. | **$3\text{ pts}$** | `CALCULATED` | Barely visible surface wear. |
| **`NONE_DETECTED`** | Defect explicitly absent (`defectDetected === false`). | **$0\text{ pts}$** | `NOT_APPLICABLE` | Image verified to contain no physical defect. |
| **`UNASSESSED`** | Image missing, pitch dark, blurry ($Q_{\text{vis}} < 25$), defect occluded, or defect detected without valid scale evidence. | **`null`** | `UNAVAILABLE` | Optical scale cannot be evaluated. Never defaults to MODERATE. |

---

## 6. Component 2: Material Degradation ($M_{\text{mat}} \in [0, 20]$)

| Degradation Tier | Observable Physical Failure State | Point Value | Observability Classification |
| :--- | :--- | :---: | :--- |
| **`STRUCTURAL_COLLAPSE`**| Visibly collapsed concrete slab, complete pavement breakthrough, fallen masonry wall, severed utility pole. | **$20\text{ pts}$** | Visually Observable (Discontinuity & Void). |
| **`FRACTURED_SUBBASE`** | Asphalt wearing course severed, exposed coarse crushed stone aggregate, cracked drain masonry joint. | **$12\text{ pts}$** | Visually Observable (Texture & Jagged Fracture). |
| **`SURFACE_WEAR`** | Surface abrasion, shallow alligator cracking without loss of aggregate, weathered paint, surface rust. | **$5\text{ pts}$** | Visually Observable (Coloration & Fine Micro-texture). |
| **`NONE_INTACT`** | Asset material continuous and structurally undamaged (e.g. solid waste dumped on clean asphalt). | **$0\text{ pts}$** | `NOT_APPLICABLE` (Material intact). |
| **`UNASSESSED`** | Obscured by water, darkness, or missing imagery. | **`null`** | `UNAVAILABLE`. |

---

## 7. Component 3: Immediate Physical Hazard ($H_{\text{haz}} \in [0, 25]$)

Immediate physical hazard evaluates observable threat geometry:

| Hazard Tier | Threat Vector & Observable Geometry | Point Value | Canonical Trigger Subcategories | Observability Classification |
| :--- | :--- | :---: | :--- | :--- |
| **`ACUTE_LETHAL_RISK`** | Open unbarricaded cavity on street/footpath, exposed electrical wire on ground, sparking equipment, leaning unstable pole. | **$25\text{ pts}$** | `ROAD-MANH`, `ELEC-WIRE`, `ELEC-POLE`, `PUBL-STRU`. | AI-Supported visual geometry; requires field verification for voltage/stability. |
| **`CARRIAGEWAY_COLLISION`**| Sharp pothole lip on vehicle lane, fallen tree limb in traffic lane, obstructed stop sign. | **$18\text{ pts}$** | Deep `ROAD-POTH`, `PUBL-TREE`, `PUBL-SIGN`. | Visually observable in carriageway. |
| **`PEDESTRIAN_TRIP_SKID`** | Displaced paver block, missing gully grating on footpath, unlit dark pedestrian stairs. | **$10\text{ pts}$** | `ROAD-FOOT`, `DRAIN-COVR`, `ELEC-DARK`. | Visually observable on walkway. |
| **`NEGLIGIBLE_HAZARD`** | Nuisance defect with zero acute collision or injury potential. | **$0\text{ pts}$** | `SANI-GARB`, `PUBL-PROP`, `WATR-PTAP`. | `NOT_APPLICABLE` (No kinetic threat). |
| **`UNASSESSED`** | Modality failed or ambiguous geometry. | **`null`** | Any unobserved issue. | `UNAVAILABLE`. |

---

## 8. Component 4: Biological Contamination & Public Health Risk ($E_{\text{bio}} \in [0, 15]$)

| Biohazard Tier | Observable Environmental Feature | Point Value | Applicability Rule | Observability Limit |
| :--- | :--- | :---: | :--- | :--- |
| **`TOXIC_EFFLUENT_VECTOR`** | Surface overflow of dark blackwater sewage, decomposing animal carcass in public view, tap water with brown sludge. | **$15\text{ pts}$** | Applicable to `DRAIN-SEWG`, `SANI-DEAD`, `WATR-CONT`. | Visual confirmation of effluent pooling or carcass. Biological pathogen testing is **LABORATORY-ONLY**. |
| **`ORGANIC_DECAY_VECTOR`** | Rotting household municipal wet waste, stagnant standing greywater with visible insect swarms. | **$8\text{ pts}$** | Applicable to `SANI-OVRF`, `DRAIN-OVRF`, `SANI-DUMP`. | Visually observable organic decay and liquid stagnation. |
| **`INERT_NON_BIOLOGICAL`** | Inert construction debris, dry plastic litter, pothole cavity, clean potable water burst, dry electrical wire. | **$0\text{ pts}$** | Applicable to `CAT-ROADS`, `CAT-ELEC`, dry `CAT-SANI`. | `NOT_APPLICABLE` (Component excluded under current category-based scoring taxonomy; does not establish biological safety or absence of contamination). |
| **`UNASSESSED`** | Potential contamination issue with unobservable liquid conditions. | **`null`** | `WATR-CONT` or `DRAIN-SEWG` without image. | `UNAVAILABLE`. |

---

## 9. Category-Specific Observability & Applicability Rules

```
+---------------------------------------------------------------------------------------------------+
|                                 CATEGORY APPLICABILITY & THREE-STATE MATRIX                       |
+---------------+---------------------+--------------------+--------------------+-------------------+
| Macro Category| D_dim (Scale)       | M_mat (Material)   | H_haz (Hazard)     | E_bio (Biohazard) |
+---------------+---------------------+--------------------+--------------------+-------------------+
| CAT-ROADS     | Applicable (0-40)   | Applicable (0-20)  | Applicable (0-25)  | NOT_APPLICABLE (0)|
| CAT-SANI      | Applicable (0-40)   | Applicable (0-20)* | Applicable (0-18)  | Applicable (0-15) |
| CAT-DRAIN     | Applicable (0-40)   | Applicable (0-20)  | Applicable (0-25)  | Applicable (0-15) |
| CAT-WATR      | Applicable (0-40)** | Applicable (0-20)  | Applicable (0-18)  | Applicable (0-15) |
| CAT-ELEC      | Applicable (0-30)   | Applicable (0-20)  | Applicable (0-25)  | NOT_APPLICABLE (0)|
| CAT-PUBL      | Applicable (0-40)   | Applicable (0-20)  | Applicable (0-25)  | NOT_APPLICABLE (0)|
| CAT-UNKN      | Applicable (0-40)   | Applicable (0-20)  | Applicable (0-25)  | Conditional / UNAVAILABLE (null)***|
+---------------+---------------------+--------------------+--------------------+-------------------+
* CAT-SANI M_mat evaluates physical container asset failure (cracked dumper bin). If no container involved, NOT_APPLICABLE (0).
** CAT-WATR D_dim evaluates visible surface puddle spread, NOT optical fluid dynamics flow rate.
*** CAT-UNKN E_bio is NOT automatically NOT_APPLICABLE. If sewage or organic waste is evidenced, scores 15 or 8 pts; if dry inert, 0 pts (NOT_APPLICABLE); if applicability cannot be established, returns UNAVAILABLE (null).
**** NOT_APPLICABLE (0) for CAT-ROADS, CAT-ELEC, and CAT-PUBL indicates the biological component is excluded under the current category-based scoring taxonomy; it does not establish biological safety or absence of contamination.
```

---

## 10. Synthetic Test Fixture Clarification: Open Manhole Calculation

To prevent misinterpreting test fixtures as empirical benchmarks:
- The fixture of an open manhole scoring $S_{\text{phys}} \ge 80$ is a **synthetic design hypothesis**, not an empirically measured standard.
- **Expected Synthetic Component Breakdown (Hypothesis Fixture):**
  - $D_{\text{dim}} = 30$ (`MAJOR`, diameter comparable to curb height or adult footwear)
  - $M_{\text{mat}} = 12$ (`FRACTURED_SUBBASE`, cracked concrete frame / dislodged masonry)
  - $H_{\text{haz}} = 25$ (`ACUTE_LETHAL_RISK`, open cavity directly in carriageway or walkway)
  - $E_{\text{bio}} = 15$ (`TOXIC_EFFLUENT_VECTOR`, visible blackwater sewage in drain)
  $$\text{Expected Fixture } S_{\text{phys}} = \min(100, 30 + 12 + 25 + 15) = 82\text{ points}$$
  *(Note: For a dry, clean storm drain without sewage, $E_{\text{bio}} = 0 \implies S_{\text{phys}} = 67$, correctly reflecting that the absence of toxic effluent lowers physical degradation while retaining the full $25\text{ pt}$ kinetic hazard.)*
- This fixture is subject to future expert-panel validation and is not an empirical requirement for all real-world open manholes.

---

## 11. Partial Assessment Policy & Operational Priority Impact

> [!IMPORTANT]
> **Can a Partial Physical Severity Assessment Calculate Operational Priority?**
> **STRICT ARCHITECTURAL POLICY: NO.**
> If any applicable component of physical severity is `UNAVAILABLE`, $S_{\text{phys}}$ is marked `PARTIAL_ASSESSMENT` with score `null`.
> An incomplete physical severity assessment **cannot** be used to synthesize a single scalar operational priority score ($P_{\text{ops}} = \text{null}$).
> 
> The system emits a bounded interval $[S_{\text{phys, min}}, S_{\text{phys, max}}]$ for human supervisor guidance, but preserves $S_{\text{phys}} = \text{null}$ and $P_{\text{ops}} = \text{null}$, holding the complaint at the Central Triage Desk under `MANUAL_PRIORITY_REQUIRED`.

---

## 12. Quantized Legacy Severity Mapping & Dedicated Safety Indicator

The legacy string field (`complaint.severity`, `incident.severity`) is derived via strict mathematical quantization:

$$\text{DerivedSeverity}(S_{\text{phys}}) = \begin{cases} 
\text{'critical'} & \text{if } S_{\text{phys}} \ge 80 \\
\text{'high'} & \text{if } 60 \le S_{\text{phys}} < 80 \\
\text{'medium'} & \text{if } 35 \le S_{\text{phys}} < 60 \\
\text{'low'} & \text{if } 0 \le S_{\text{phys}} < 35 \\
\text{null} & \text{if } S_{\text{phys}} \text{ is null (Unassessed / Incomplete)}
\end{cases}$$

### Zero Synthesis & Contradiction Resolution Rule
1. **Strict Null Mapping:** If $S_{\text{phys}}$ is `null`, `derivedLegacySeverity` is **strictly `null` without exception**. The backend must **never** synthesize `'medium'` or `'critical'` as a default for unassessed submissions.
2. **Dedicated Safety Indicator:** Field-confirmed acute life-safety hazards are exposed through a separate dedicated indicator:
   `hazardModel.isSafetyCriticalAcuteHazard = true` (when `hazardEvidenceStatus === 'FIELD_CONFIRMED'` AND `hazardSeverity === 'ACUTE_LETHAL'`).
   This safety indicator operates **completely independently** of legacy severity and numerical priority score, ensuring that an unassessed defect with a confirmed acute threat alerts supervisors without corrupting the mathematical definition of physical severity.
