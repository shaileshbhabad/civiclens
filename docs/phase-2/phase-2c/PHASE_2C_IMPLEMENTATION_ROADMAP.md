# CivicLens Phase 2C Implementation Roadmap & Work Breakdown Structure
## Stage-by-Stage Implementation Blueprint, Multi-Tier Verification Gates, and Safe Rollback Procedures (Corrected)

**Document ID:** `CL-PLAN-P2C-007-REV4`  
**Version:** 2.3.3-CONTRACT-PATCH  
**Phase:** Phase 2C-A (Final Priority & Hazard Contract Patch)  
**Status:** Approved Technical Roadmap  
**Author:** Principal Software Architect, AI Safety Auditor  
**Approved Baseline Reference:** [PHASE_2C_ARCHITECTURE.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_ARCHITECTURE.md)  

---

## 1. Implementation Principles & Governance

When Phase 2C implementation is authorized by the user, engineering must adhere to the 10-step lifecycle defined in `AGENTS.md`:
1. **Surgical, Modular File Structure:** Encapsulate new logic in dedicated service files under `server/src/services/severity/`, `server/src/services/priority/`, and `server/src/services/context/`. Do not bloat monolithic controllers.
2. **Three-State Hygiene & Nullable Booleans:** Implement `CALCULATED`, `NOT_APPLICABLE`, and `UNAVAILABLE` states across all factors. Use nullable booleans (`true | false | null`) to separate unknown from false. Unexecuted assessments default to `null`.
3. **Dedicated Safety Indicator & Field-Confirmed Floor:** Enforce separation between canonical category and confirmed lethal hazard. The non-linear priority floor ($85$) requires on-site field confirmation (`hazardEvidenceStatus === 'FIELD_CONFIRMED'`). A dedicated safety-critical indicator exposes acute hazards independently of legacy severity.
4. **Standardized Automated Dispatch Gate:** Functional department dispatch requires all five conditions: `CONFIRMED` decision state, verified PCMC municipality, verified department responsibility, verified ward jurisdiction, and verified destination mapping. Otherwise, retain `Central Triage Desk`.
5. **Independent Emergency Escalation Path:** Safety escalation triggers urgent notifications independently of numerical priority ($P_{\text{ops}} = \text{null}$). Alerts route to a configured emergency recipient, or fall back to the configured Central Triage Desk channel with full delivery audit.
6. **GIS-Unavailable Operating Mode & GPS Accuracy:** Separate numerical decimal precision from device-reported horizontal accuracy in meters. Inadequate accuracy ($> 25\text{ m}$) or missing official GIS layers activates GIS-Unavailable mode ($C_{\text{loc}} = \text{null}, C_{\text{traff}} = \text{null}, P_{\text{ops}} = \text{null}$). Mock GIS polygons must never be described as actual PCMC jurisdiction.
7. **Preserve Phase 2B Baseline:** Retain all Phase 2B test suites (`testPhase2B.mjs`, `testPhase1.mjs`). Any change breaking existing tests triggers safe, non-destructive rollback.

---

## 2. Work Breakdown Structure (WBS) & Implementation Stages

```mermaid
flowchart LR
    STAGE1["Stage 2C.1:\nPhysical Severity Engine\n(3-State Observability)"] --> STAGE2["Stage 2C.2:\nGeospatial Hierarchy &\nContext Services\n(GIS-Unavailable Mode)"]
    STAGE2 --> STAGE3["Stage 2C.3:\nOperational Priority\nEngine\n(Null Propagation & Safety Floor)"]
    STAGE3 --> STAGE4["Stage 2C.4:\nExplainability &\nLegacy Adapters\n(Non-Fabricating Mappings)"]
    STAGE4 --> STAGE5["Stage 2C.5:\nController & Mongoose\nIntegration\n(Complaint & Incident)"]
    STAGE5 --> STAGE6["Stage 2C.6:\nFull Test Suite\n(Multi-Tier STB-2C)"]
    STAGE6 --> STAGE7["Stage 2C.7:\nFrontend Verification\n(Vite Build & UI check)"]
```

---

### Stage 2C.1: Physical Severity Subsystem
- **Target Files:**
  - `server/src/services/severity/contextualScaleEstimator.js`
  - `server/src/services/severity/physicalSeverityEngine.js`
- **Work Items:**
  1. Implement relative visual scale estimation using contextual visual anchors (curbs, tires, lane lines) into ordinal tiers (`MICRO` to `EXTENSIVE`).
  2. Implement bounded additive calculation: $S_{\text{phys}} = \min(100, D_{\text{dim}} + M_{\text{mat}} + H_{\text{haz}} + E_{\text{bio}})$.
  3. Enforce three-state component semantics: `CALCULATED`, `NOT_APPLICABLE`, `UNAVAILABLE`.
  4. Implement strict null propagation: If any applicable component is `UNAVAILABLE`, $S_{\text{phys}} = \text{null}$.
  5. Implement `derivedLegacySeverity` quantization mapping: strictly `null` if $S_{\text{phys}}$ is `null` (NO EXCEPTIONS). Expose field-confirmed acute hazards through dedicated `isSafetyCriticalAcuteHazard` indicator.
- **Verification Gate (Unit & Synthetic Fixture Tests):**
  - Verify $S_{\text{phys}}$ outputs across sample defect scenarios.
  - **Open-Manhole Fixture Clarification:** Do not present $S_{\text{phys}} \ge 80$ as an empirical requirement. Evaluate synthetic fixture hypothesis: $D_{\text{dim}} = 30$, $M_{\text{mat}} = 12$, $H_{\text{haz}} = 25$, $E_{\text{bio}} = 15 \implies S_{\text{phys}} = 82$ (or $E_{\text{bio}} = 0 \implies 67$ for dry storm drain). Label as design hypothesis fixture pending expert-panel validation.
  - Minor crack fixture scores $\le 20$; unusable image yields `null`.

---

### Stage 2C.2: Geospatial Hierarchy & Context Subsystem
- **Target Files:**
  - `server/src/services/context/gisSpatialContextService.js`
  - `server/src/services/context/roadNetworkService.js`
  - `server/src/services/context/clusterDeduplicationService.js`
  - `server/src/services/context/recurrenceHistoryService.js`
- **Work Items:**
  1. Build four-tier geospatial verification hierarchy (`isWithinRegionalBounds`, `isMunicipalityVerified`, `isWardVerified`, `isDepartmentResponsibilityVerified`) using nullable booleans (`true | false | null`).
  2. Ingest `horizontalAccuracyMeters` and coordinate provenance. If accuracy is unmeasured or $> 25\text{ m}$, mark spatial assessment `SPATIAL_UNCERTAIN` / `UNAVAILABLE`.
  3. **Implement GIS-Unavailable Operating Mode:** When official municipal GeoJSON files are absent from the repository, GIS services return `UNAVAILABLE` (`score: null`), locality tier `'UNVERIFIED_GIS'`, and road hierarchy `'UNVERIFIED_ROAD'`. Do not fabricate or assume hospital/school polygons. A mock GIS polygon used in unit testing must never be described as actual PCMC jurisdiction.
  4. Wire verified cluster counting within $150\text{ m}$ radius and $14\text{ days}$, excluding unconfirmed candidate duplicates.
  5. Implement $180\text{ day}$ resolved complaint recurrence lookup within $50\text{ m}$, distinguishing verified absence (`isVerifiedHistoricalAbsence: true`) from unavailable history (`null`).
- **Verification Gate (Mock Integration Tests):** With GIS unavailable, factors return `UNAVAILABLE`; when coordinates tested against test mock layer, text with "hospital" but coordinates outside yields residential points (zero keyword leak).

---

### Stage 2C.3: Operational Priority Subsystem
- **Target Files:**
  - `server/src/services/priority/operationalPriorityEngine.js`
- **Work Items:**
  1. Implement five-factor additive priority calculation ($C_{\text{sev}} + C_{\text{loc}} + C_{\text{traff}} + C_{\text{freq}} + C_{\text{rec}}$).
  2. Implement strict null propagation: If $S_{\text{phys}}$ or any required contextual factor is `UNAVAILABLE`, $P_{\text{ops}} = \text{null}$ with status `UNAVAILABLE_INCOMPLETE_FACTORS`.
  3. Implement **Provisional Operational Priority Governance**:
     - A provisional complaint (`decisionState === 'PROVISIONAL'`) MAY receive a calculated base operational priority ($P_{\text{ops}} = P_{\text{ops, base}}$) if physical severity and every required contextual factor are independently available and valid.
     - Enforce: (a) No field-confirmed safety floor ($85$); (b) No automated functional department dispatch (`dispatchGatePassed = false`); (c) Retained at Central Triage Desk (`PROVISIONAL_INSPECTION_REQUIRED`); (d) Maintained urgent human escalation when an acute hazard is reported; (e) If any factor is unavailable, priority remains strictly `null`.
  4. Implement the **Decoupled Life-Safety Priority Floor Prerequisite & Strict Null Invariant**:
     - Apply $P_{\text{ops}} = \max(P_{\text{ops, base}}, 85)$ **ONLY** when base priority ($P_{\text{ops, base}}$) is already `CALCULATED` AND `hazardEvidenceStatus === 'FIELD_CONFIRMED'` AND `hazardSeverity === 'ACUTE_LETHAL'`.
     - If base priority is `null` (e.g. missing GIS layers), final operational priority **MUST REMAIN STRICTLY `null`**. The floor must never manufacture a numerical score or bypass missing data rules.
  5. Implement the **Independent Emergency Escalation Path & Canonical Field Authority**:
     - Persist `hazardModel.safetyEscalationRequired` as the single canonical source of truth in the database schema.
     - Expose `reviewFlags.safetyEscalationRequired` as a derived, read-only compatibility projection (`reviewFlags.safetyEscalationRequired === hazardModel.safetyEscalationRequired`).
     - When an acute lethal threat is reported provisionally or confirmed, `hazardModel.safetyEscalationRequired = true` fires immediately, initiating notification with `notificationTracking` (`NOT_ATTEMPTED` $\to$ `PENDING` $\to$ `DISPATCHED` / `FAILED`).
     - Notification delivery status has zero impact on hazard evaluation: failure does not downgrade the hazard.
     - Clearly isolate mock recipient IDs as synthetic fixtures with no hardcoded PCMC personnel.
  6. Enforce the **Standardized Complete Automated Dispatch Gate**: Verify all five conditions before dispatching to a functional department; otherwise retain `Central Triage Desk`.
- **Verification Gate (Synthetic Fixture & Mock Tests):**
  - Case 1: Field-confirmed acute hazard + complete factors $\to$ floor enforced ($P_{\text{ops}} = \max(P_{\text{ops, base}}, 85) = 85$, `isSafetyCriticalAcuteHazard = true`).
  - Case 2: Field-confirmed acute hazard + missing GIS $\to$ score remains `null` (`UNAVAILABLE_INCOMPLETE_FACTORS`), safety escalation active (`isSafetyCriticalAcuteHazard = true`, `safetyEscalationRequired = true`, notification tracked, Central Triage Desk hold).
  - Case 3: Provisional acute hazard + complete factors $\to$ no field-confirmed floor ($P_{\text{ops}} = P_{\text{ops, base}}$, `isSafetyCriticalAcuteHazard = null`, urgent escalation active, contractor dispatch blocked).
  - Case 4: Provisional acute hazard + missing GIS $\to$ score remains `null`, urgent escalation active, Central Triage Desk hold.

---

### Stage 2C.4: Explainability & Legacy Adapter Subsystem
- **Target Files:**
  - `server/src/services/explainability/explanationBuilder.js`
  - `server/src/services/explainability/legacyPriorityAdapter.js`
- **Work Items:**
  1. Generate structured bilingual explanations (English and Marathi) breaking down points for every factor.
  2. Implement non-fabricating legacy adapter: If $P_{\text{ops}}$ is `null`, `priorityScore` is `null` (never synthetic 50). If $S_{\text{phys}}$ is `null`, `derivedLegacySeverity` is `null` (never synthetic 'medium' or 'critical').
  3. Implement cryptographic SHA-256 audit signature of formula version + feature inputs for deterministic reproducibility.
- **Verification Gate (Unit Tests):** Verify explanation output against Marathi LanguageContext keys and ensure legacy adapter emits null for uncalculated fields.

---

### Stage 2C.5: Controller & Mongoose Schema Integration
- **Target Files:**
  - `server/src/models/Complaint.js`
  - `server/src/models/Incident.js`
  - `server/src/services/groqService.js`
  - `server/src/controllers/complaintController.js`
  - `server/src/controllers/incidentController.js`
- **Work Items:**
  1. Enhance Mongoose schemas with additive subdocuments (`physicalSeverity`, `operationalPriority`, `hazardModel`, `geospatialVerification`), ensuring boolean fields use `default: null`.
  2. Implement `hazardModel.safetyEscalationRequired` as the single authoritative persisted field, and `reviewFlags.safetyEscalationRequired` as a Mongoose virtual read-only compatibility getter.
  3. Wire `operationalPriorityEngine` into `groqService.analyzeReport` and `complaintController.createComplaint`.
  4. Ensure `newIncident` receives calculated priority score and factors while respecting Phase 2B provisional dispatch holds and automated dispatch gate.
- **Verification Gate (Mock & Real Integration Tests):** Execute sample grievance submission via controller mock and verify database persistence with null defaults and virtual projection consistency.

---

### Stage 2C.6: Full Phase 2C Verification Suite
- **Target Files:**
  - `server/scripts/testPhase2C.mjs`
- **Work Items:**
  1. Author dedicated multi-tier test suite covering:
     - Three-state component scoring and null propagation.
     - GIS-Unavailable Operating Mode.
     - Device horizontal GPS accuracy vs decimal precision.
     - Zero keyword leakage in GIS locality attribution.
     - Decoupled life-safety priority floor enforcement.
     - Independent emergency escalation path with notification tracking.
     - Standardized 5-condition automated dispatch gate.
     - Per-hazard contradiction logic (non-visible properties cannot be dismissed by photos).
     - Non-fabricating legacy API contracts.
     - STB-2C stress battery (blurry photo, adversarial text, historical negation).
  2. Re-run `testPhase2B.mjs` and `testPhase1.mjs` to verify zero regression.
- **Verification Gate:** 100% test pass rate. Test counts must be measured and recorded from actual repository terminal execution, never assumed or fabricated in advance.

---

### Stage 2C.7: Frontend Inspection & Production Build
- **Target Files:**
  - `client/src/pages/admin/AdminIncidentDetail.jsx`
  - `client/src/pages/authority/AuthorityIncidentDetail.jsx`
  - `client/src/pages/citizen/TrackComplaint.jsx`
- **Work Items:**
  1. Verify that existing UI components handle `null` priority and severity cleanly (rendering placeholder labels like `"Pending Inspection"`) without crashing.
  2. Execute `npm --prefix client run build` to confirm Vite production bundle integrity.
- **Verification Gate:** Clean build with 0 errors, empirically measured.

---

## 3. Safe Rollback Procedures & Repository Hygiene

To safeguard repository integrity and prevent accidental data loss:

1. **Working Tree Inspection:** Prior to any rollback action, run `git status` and `git diff` to inspect modifications and ensure uncommitted user work is preserved.
2. **Atomic Stage Commits:** Each Phase 2C implementation stage must be committed as an isolated commit:
   ```bash
   git commit -m "feat(phase-2c): implement physical severity engine stage 2C.1"
   ```
3. **Safe Non-Destructive Reversion:**
   - If a committed stage introduces regressions, revert only the specific commit:
     ```bash
     git revert <commit-hash> --no-edit
     ```
   - If an uncommitted stage fails tests, surgically unstage and remove only the newly created Stage files after verifying diffs:
     ```bash
     git restore --staged <specific-stage-files>
     ```
   - **STRICT PROHIBITION:** Never execute destructive blanket rollback commands (`git checkout HEAD -- .`, `git reset --hard`, or `git clean -fd`).
4. **Post-Rollback Verification:** Execute `node server/scripts/testPhase2B.mjs` and `node server/scripts/testPhase1.mjs` to empirically verify zero regressions from terminal output.
