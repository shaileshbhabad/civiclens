# CivicLens Phase 2C Data Contracts & Schema Specification
## Canonical Assessment Schemas, Three-State Semantics, and Non-Fabricating Legacy Adapters (Corrected)

**Document ID:** `CL-SPEC-P2C-005-REV4`  
**Version:** 2.3.3-CONTRACT-PATCH  
**Phase:** Phase 2C-A (Final Priority & Hazard Contract Patch)  
**Status:** Approved Technical Specification  
**Author:** Principal Software Architect, AI Safety Auditor  
**Approved Baseline Reference:** [PHASE_2C_ARCHITECTURE.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/phase-2c/PHASE_2C_ARCHITECTURE.md)  

---

## 1. Schema Versioning & Non-Fabrication Principles

### 1.1 Component-Level Semantic Versioning Policy
Phase 2C adheres to **Component-Level Semantic Versioning**:
- **Implemented Physical Severity Engine & Assessment (Phase 2C.1):** Version **`2.3.4`** (`contractVersion: '2.3.4'`). Incorporates strict three-state null semantics, removal of the unsupported 20-point `MODERATE` fallback, model-inferred defect absence provenance (`MODEL_INFERRED_ABSENCE`), and biological contamination safety gating for unclassified categories (`CAT-UNKN`).
- **Unimplemented Operational Priority Engine (Phase 2C.2) & Unified Decision Envelope (Phase 2C.3):** Retain baseline specification **`2.3.3`** (`contractVersion: '2.3.3'`) until implementation and audit clearance.
- **Rule of Non-Disruption:** Unimplemented design baselines are not indiscriminately modified; each component advances its version string upon formal implementation and audit approval.

### 1.2 Core Contract Invariants
The core contract principles are:
1. **Three-State Component Hygiene:** Every assessment component strictly implements three states: `CALCULATED`, `NOT_APPLICABLE`, or `UNAVAILABLE`.
2. **Operational Nullable Booleans (Unknown vs. False):** Verification, detection, and operational flags strictly distinguish three states:
   - `true`: Evaluated and confirmed true.
   - `false`: Evaluated and confirmed false (explicit absence confirmed).
   - `null`: Not evaluated, unknown, unassessed, or data source unavailable.
   **Mongoose defaults must NEVER convert unexecuted assessments into `false`. An unexecuted assessment must default to `null`.**
3. **Single Canonical Authority for Safety Escalation:** `hazardModel.safetyEscalationRequired` is the single authoritative persisted field in the database schema. `reviewFlags.safetyEscalationRequired` is explicitly defined as a derived, read-only compatibility projection (`reviewFlags.safetyEscalationRequired === hazardModel.safetyEscalationRequired`) that cannot be independently updated.
4. **Priority Floor Base Prerequisite & Strict Null Invariant:** The life-safety priority floor ($P_{\text{ops}} \ge 85$) applies **ONLY** when base priority ($P_{\text{ops, base}}$) is already `CALCULATED` on complete factors AND hazard is certified as `FIELD_CONFIRMED` + `ACUTE_LETHAL`. If base priority is `null` (e.g. missing GIS layers), final operational priority **MUST REMAIN STRICTLY `null`**. The safety floor never manufactures scores or bypasses missing data rules. Acute hazard and safety escalation indicators remain active.
5. **Dedicated Safety-Critical Indicator:** Field-confirmed acute hazards are exposed via a dedicated safety-critical indicator (`isSafetyCriticalAcuteHazard`), which is completely decoupled from `derivedLegacySeverity` and numerical priority $P_{\text{ops}}$. If $S_{\text{phys}}$ is `null`, `derivedLegacySeverity` is strictly `null` without exception.
6. **Standardized Automated Dispatch Gate:** Automated functional department dispatch requires ALL five conditions:
   - `decisionState === 'CONFIRMED'`
   - `isMunicipalityVerified === true`
   - `isDepartmentResponsibilityVerified === true`
   - `isWardVerified === true` wherever Ward 20 jurisdiction is required
   - Verified department mapping and configured destination
   If any condition is `false`, `null`, or unverified, retain `Central Triage Desk`.
7. **Configurable Emergency Notification Tracking:** Alerts route to a configured emergency recipient when available, or fall back to the configured Central Triage Desk channel. The system explicitly tracks recipient provenance, delivery status (`PENDING`, `DISPATCHED`, `FAILED`, `NOT_ATTEMPTED`), timestamp, and failure reason. Delivery failure does not alter hazard assessment.
8. **Horizontal GPS Accuracy Provenance:** Separates numerical decimal precision from device-reported physical horizontal accuracy in meters (`horizontalAccuracyMeters`). Inadequate accuracy ($> 25\text{ m}$) marks spatial operations `UNAVAILABLE` or `SPATIAL_UNCERTAIN`.

---

## 2. Canonical TypeScript Interfaces

### 2.1 Physical Severity Assessment Contract (`PhysicalSeverityAssessment`)

```typescript
export interface PhysicalSeverityAssessment {
  contractVersion: '2.3.4';
  status: 'CALCULATED' | 'PARTIAL_ASSESSMENT' | 'UNAVAILABLE';
  
  // Continuous Severity Score: min(100, D_dim + M_mat + H_haz + E_bio)
  // Strictly null if any applicable component is UNAVAILABLE
  score: number | null; // [0, 100] or null
  
  // Constituent Three-State Component Breakdown
  breakdown: {
    defectDimensions: {
      status: 'CALCULATED' | 'NOT_APPLICABLE' | 'UNAVAILABLE';
      score: number | null; // [0, 40] or null
      scaleTier: 'MICRO' | 'MINOR' | 'MODERATE' | 'MAJOR' | 'EXTENSIVE' | 'NONE_DETECTED' | 'UNASSESSED';
      anchorType: 'TIRE' | 'CURB' | 'FOOTWEAR' | 'LANE_MARKING' | 'NONE';
      relativeRatio: number | null;
      rationale?: string;
      provenance?: string;
    };
    materialDegradation: {
      status: 'CALCULATED' | 'NOT_APPLICABLE' | 'UNAVAILABLE';
      score: number | null; // [0, 20] or null
      degradationLevel: 'NONE_INTACT' | 'SURFACE_WEAR' | 'FRACTURED_SUBBASE' | 'STRUCTURAL_COLLAPSE' | 'UNASSESSED';
      rationale?: string;
    };
    immediateHazard: {
      status: 'CALCULATED' | 'NOT_APPLICABLE' | 'UNAVAILABLE';
      score: number | null; // [0, 25] or null
      hazardLevel: 'NEGLIGIBLE_HAZARD' | 'PEDESTRIAN_TRIP_SKID' | 'CARRIAGEWAY_COLLISION' | 'ACUTE_LETHAL_RISK' | 'UNASSESSED';
      rationale?: string;
      limitation?: string;
    };
    biologicalContamination: {
      status: 'CALCULATED' | 'NOT_APPLICABLE' | 'UNAVAILABLE';
      score: number | null; // [0, 15] or null
      biohazardLevel: 'INERT_NON_BIOLOGICAL' | 'ORGANIC_DECAY_VECTOR' | 'TOXIC_EFFLUENT_VECTOR' | 'UNASSESSED';
      rationale?: string;
      limitation?: string;
    };
  };

  // Quantized Legacy String: STRICTLY null if overall score is null (NO EXCEPTIONS)
  derivedLegacySeverity: 'critical' | 'high' | 'medium' | 'low' | null;
  
  // Provenance & Observability Tracking
  provenance: {
    engineVersion: '2.3.4';
    formulaApplied: 'S_phys = min(100, D_dim + M_mat + H_haz + E_bio)';
    evaluatedAt: string; // ISO 8601
    missingComponents: string[];
    isMetricLabRequired: boolean;
  };
}
```

#### Canonical JSON Serialization Example (`PhysicalSeverityAssessment` v2.3.4):
```json
{
  "contractVersion": "2.3.4",
  "status": "CALCULATED",
  "score": 70,
  "breakdown": {
    "defectDimensions": {
      "status": "CALCULATED",
      "score": 40,
      "scaleTier": "EXTENSIVE",
      "anchorType": "TIRE",
      "relativeRatio": 1.25,
      "evidenceSource": "EXTERNAL_RVAG_RATIO_INPUT",
      "rationale": "Visual scale evaluated as EXTENSIVE (40 pts) using anchor TIRE (evidence: EXTERNAL_RVAG_RATIO_INPUT).",
      "limitations": "Estimated via visual perspective bounding; no calibrated laser tape distance available."
    },
    "materialDegradation": {
      "status": "CALCULATED",
      "score": 12,
      "degradationLevel": "FRACTURED_SUBBASE",
      "rationale": "Asphalt wearing course severed with exposed coarse crushed aggregate subbase."
    },
    "immediateHazard": {
      "status": "CALCULATED",
      "score": 18,
      "hazardLevel": "CARRIAGEWAY_COLLISION",
      "rationale": "Defect lip located in active carriageway vehicle lane presenting collision or vehicular damage risk.",
      "limitation": "AI-supported visual observation of obstacle in vehicle lane; requires field confirmation of traffic impact and speed limits."
    },
    "biologicalContamination": {
      "status": "NOT_APPLICABLE",
      "score": 0,
      "biohazardLevel": "INERT_NON_BIOLOGICAL",
      "evidenceSource": "CATEGORY_APPLICABILITY_RULE",
      "rationale": "Biological contamination component is excluded under current category-based scoring taxonomy for CAT-ROADS.",
      "limitation": "NOT_APPLICABLE indicates the biological component is excluded under the current category-based scoring taxonomy; it does not establish biological safety or absence of contamination."
    }
  },
  "derivedLegacySeverity": "high",
  "estimatedInterval": null,
  "provenance": {
    "engineVersion": "2.3.4",
    "formulaApplied": "S_phys = min(100, D_dim + M_mat + H_haz + E_bio)",
    "evaluatedAt": "2026-11-16T14:30:00.000Z",
    "missingComponents": [],
    "isMetricLabRequired": false
  }
}
```

---

### 2.2 Operational Priority Assessment Contract (`OperationalPriorityAssessment`)

```typescript
export interface OperationalPriorityAssessment {
  contractVersion: '2.3.3';
  status: 'CALCULATED' | 'UNAVAILABLE_INCOMPLETE_FACTORS' | 'HOLD_UNVERIFIED_JURISDICTION';
  
  // Operational Priority Score: min(100, C_sev + C_loc + C_traff + C_freq + C_rec)
  // Strictly null if S_phys or any required factor is UNAVAILABLE
  // Note: A provisional complaint (decisionState: 'PROVISIONAL') MAY receive a calculated base
  // operational priority if all factors are valid, but without safety floor and with automated dispatch blocked.
  score: number | null; // [0, 100] or null
  
  // Safety Floor Governance (Decoupled from Category)
  // Applied ONLY when base priority is already CALCULATED.
  // If base priority is null or incomplete, score remains null; floor is NOT applied numerically.
  safetyFloor: {
    isSafetyFloorApplied: boolean | null; // true: applied; false: evaluated and not applied; null: unassessed or base priority null
    rawPreFloorScore: number | null;
    safetyFloorReason: string | null;
  };

  // Five Three-State Constituent Factors
  factors: {
    severityContribution: {
      status: 'CALCULATED' | 'UNAVAILABLE';
      score: number | null; // [0, 35] or null
      weight: 0.35;
    };
    localityRisk: {
      status: 'CALCULATED' | 'NOT_APPLICABLE' | 'UNAVAILABLE';
      score: number | null; // [0, 25] or null
      tier: 'EMERGENCY_HEALTHCARE' | 'EDUCATIONAL_CAMPUS' | 'TRANSIT_HUB_METRO' | 'COMMERCIAL_MARKET' | 'STANDARD_RESIDENTIAL' | 'PERIPHERAL_UNDEVELOPED' | 'UNVERIFIED_GIS';
      matchedPolygonLayer: string | null;
    };
    trafficExposure: {
      status: 'CALCULATED' | 'NOT_APPLICABLE' | 'UNAVAILABLE';
      score: number | null; // [0, 15] or null
      roadHierarchy: 'MAJOR_ARTERIAL_HIGHWAY' | 'COLLECTOR_BUS_ROUTE' | 'INTERNAL_COLONY_LANE' | 'PEDESTRIAN_PATH_ONLY' | 'UNVERIFIED_ROAD';
    };
    incidentFrequency: {
      status: 'CALCULATED' | 'UNAVAILABLE';
      score: number | null; // [0, 15] or null
      verifiedClusterCount: number;
    };
    recurrenceHistory: {
      status: 'CALCULATED' | 'NOT_APPLICABLE' | 'UNAVAILABLE';
      score: number | null; // [0, 10] or null
      recurrenceTier: 'CHRONIC_DISPUTED_FAILURE' | 'CHRONIC_RECURRENT_LOCATION' | 'REPEAT_INCIDENT' | 'FIRST_TIME_REPORT' | 'UNAVAILABLE_HISTORY';
      isVerifiedHistoricalAbsence: boolean | null; // true: verified 180d clean audit; false: prior record exists; null: unassessed/incomplete
    };
  };

  // Proposed Algorithmic Research Targets (ART) - NOT Statutory PCMC SLAs
  proposedResponseTarget: {
    targetHours: number | null; // 4, 24, 72, 168, or null
    targetTier: 'IMMEDIATE_EMERGENCY' | 'HIGH_PRIORITY' | 'MEDIUM_PRIORITY' | 'ROUTINE_PLANNED' | 'HOLD';
    isOfficialMunicipalSLA: false;
  };

  // Provenance
  provenance: {
    engineVersion: '2.3.3';
    evaluatedAt: string; // ISO 8601
    missingFactors: string[];
    operatingMode: 'FULL_GIS_ENABLED' | 'GIS_UNAVAILABLE_FALLBACK';
  };
}
```

---

### 2.3 Decision and Uncertainty Envelope (`DecisionAndUncertaintyEnvelope`)

```typescript
export interface DecisionAndUncertaintyEnvelope {
  contractVersion: '2.3.3';
  decisionState: 'CONFIRMED' | 'PROVISIONAL' | 'MACRO_AGREEMENT_UNRESOLVED' | 'CONFLICTING' | 'INSUFFICIENT_EVIDENCE' | 'UNSUPPORTED_CATEGORY' | 'MANUAL_REVIEW_REQUIRED';
  
  // Decoupled Safety-Critical Hazard Model
  hazardModel: {
    hazardCategory: string; // e.g. 'ELEC-WIRE', 'ROAD-MANH'
    hazardDetected: boolean | null; // true: detected; false: verified absent; null: unassessed
    hazardSeverity: 'ACUTE_LETHAL' | 'CARRIAGEWAY_COLLISION' | 'PEDESTRIAN_TRIP_SKID' | 'NEGLIGIBLE' | 'UNASSESSED';
    hazardEvidenceStatus: 'FIELD_CONFIRMED' | 'AI_SUPPORTED' | 'CITIZEN_REPORTED' | 'PROVISIONAL' | 'CONFLICTING' | 'UNASSESSED';
    
    // Canonical persisted source of truth in database schema
    safetyEscalationRequired: boolean | null; // true: alert supervisor; false: no escalation; null: unassessed
    
    // Dedicated Safety-Critical Indicator (Independent of legacy severity and priority score)
    isSafetyCriticalAcuteHazard: boolean | null; // true when FIELD_CONFIRMED + ACUTE_LETHAL; false when evaluated otherwise; null when unassessed
  };

  // Four-Tier Geospatial Hierarchy & Provenance
  geospatialVerification: {
    isWithinRegionalBounds: boolean | null; // true: in PMR; false: outside; null: missing GPS
    isMunicipalityVerified: boolean | null; // true: inside PCMC; false: outside PCMC; null: unassessed/GIS layer unavailable
    isWardVerified: boolean | null;         // true: inside Ward 20; false: outside; null: unassessed/GIS layer unavailable
    isDepartmentResponsibilityVerified: boolean | null; // true: municipal asset; false: external agency (NHAI/MSRDC/private); null: unassessed
    
    // Physical Accuracy & Provenance
    horizontalAccuracyMeters: number | null; // Measured device error (e.g., +/- 8m)
    coordinateProvenance: 'GPS_HARDWARE' | 'NETWORK_CELL_WIFI' | 'MANUAL_MAP_PIN' | 'UNAVAILABLE';
    accuracyAdequateForSpatialOps: boolean | null; // true if accuracy <= 25m; false if > 25m; null if unmeasured
  };

  // Standardized Two-Tier Municipal Dispatch Routing
  routing: {
    candidateDepartment: string;
    assignedDepartment: string;
    routingStatus: 'VERIFIED_MUNICIPAL_DISPATCH' | 'PROVISIONAL_INSPECTION_REQUIRED' | 'SUB_UNRESOLVED_TRIAGE' | 'MODAL_CONFLICT_TRIAGE' | 'INSUFFICIENT_EVIDENCE_HOLD' | 'NON_MUNICIPAL_TRIAGE' | 'UNVERIFIED_JURISDICTION_HOLD';
    dispatchGatePassed: boolean | null; // true ONLY when all 5 automated dispatch conditions are satisfied
  };

  // Cross-Cutting Review & Configured Notification Tracking
  reviewFlags: {
    requiresHumanReview: boolean | null; // true: review required; false: evaluated clean; null: unassessed
    reviewReason: string;
    
    // Derived Read-Only Compatibility Projection:
    // Identical to hazardModel.safetyEscalationRequired; non-writable getter
    readonly safetyEscalationRequired: boolean | null;
    
    // Explicit Notification Audit Object
    notificationTracking: {
      status: 'PENDING' | 'DISPATCHED' | 'FAILED' | 'NOT_ATTEMPTED';
      recipientType: 'VERIFIED_EMERGENCY_RECIPIENT' | 'CENTRAL_TRIAGE_CHANNEL' | 'UNCONFIGURED';
      recipientId: string | null;
      dispatchedAt: string | null; // ISO 8601
      failureReason: string | null;
    };
  };
}
```

---

## 3. Mongoose Schema Enhancements (`Complaint.js` & `Incident.js`)

To prevent state corruption, unexecuted assessments must default strictly to `null`, **never** to `false`:

```javascript
// Addition to ai_analysis in Complaint.js:
ai_analysis: {
  // Existing Phase 1 & 2B fields...
  category: String,
  subcategoryId: String,
  canonicalMacroCategory: String,
  decisionState: String,
  candidateDepartment: { type: String, default: 'Central Triage Desk' },
  assignedDepartment: { type: String, default: 'Central Triage Desk' },
  routingStatus: { type: String, default: 'UNVERIFIED_DEFAULT' },
  dispatchGatePassed: { type: Boolean, default: null },

  // Phase 2C Geospatial Hierarchy & Accuracy (Strictly Nullable Booleans)
  geospatialVerification: {
    isWithinRegionalBounds: { type: Boolean, default: null },
    isMunicipalityVerified: { type: Boolean, default: null },
    isWardVerified: { type: Boolean, default: null },
    isDepartmentResponsibilityVerified: { type: Boolean, default: null },
    horizontalAccuracyMeters: { type: Number, default: null },
    coordinateProvenance: { type: String, default: 'UNAVAILABLE' },
    accuracyAdequateForSpatialOps: { type: Boolean, default: null }
  },

  // Phase 2C Decoupled Hazard Model & Dedicated Safety Indicator
  hazardModel: {
    hazardCategory: { type: String, default: 'UNKN-GENR' },
    hazardDetected: { type: Boolean, default: null },
    hazardSeverity: { type: String, default: 'UNASSESSED' },
    hazardEvidenceStatus: { type: String, default: 'UNASSESSED' },
    safetyEscalationRequired: { type: Boolean, default: null },
    isSafetyCriticalAcuteHazard: { type: Boolean, default: null }
  },

  // Phase 2C Physical Severity (Strictly null when unassessed)
  physicalSeverity: {
    contractVersion: { type: String, default: '2.3.4' },
    score: { type: Number, default: null },
    status: { type: String, default: 'UNAVAILABLE' }, // 'CALCULATED' | 'PARTIAL_ASSESSMENT' | 'UNAVAILABLE'
    derivedLegacySeverity: { type: String, default: null }, // Strictly null if score is null
    estimatedInterval: {
      min: { type: Number, default: null },
      max: { type: Number, default: null }
    },
    breakdown: {
      defectDimensions: {
        status: { type: String, default: 'UNAVAILABLE' },
        score: { type: Number, default: null },
        scaleTier: { type: String, default: 'UNASSESSED' },
        anchorType: { type: String, default: 'NONE' },
        relativeRatio: { type: Number, default: null },
        evidenceSource: { type: String, default: 'NONE' },
        rationale: { type: String, default: null },
        limitations: { type: String, default: null }
      },
      materialDegradation: {
        status: { type: String, default: 'UNAVAILABLE' },
        score: { type: Number, default: null },
        degradationLevel: { type: String, default: 'UNASSESSED' },
        rationale: { type: String, default: null }
      },
      immediateHazard: {
        status: { type: String, default: 'UNAVAILABLE' },
        score: { type: Number, default: null },
        hazardLevel: { type: String, default: 'UNASSESSED' },
        rationale: { type: String, default: null },
        limitation: { type: String, default: null }
      },
      biologicalContamination: {
        status: { type: String, default: 'UNAVAILABLE' },
        score: { type: Number, default: null },
        biohazardLevel: { type: String, default: 'UNASSESSED' },
        evidenceSource: { type: String, default: 'NONE' },
        rationale: { type: String, default: null },
        limitation: { type: String, default: null }
      }
    },
    provenance: {
      engineVersion: { type: String, default: '2.3.4' },
      formulaApplied: { type: String, default: 'S_phys = min(100, D_dim + M_mat + H_haz + E_bio)' },
      evaluatedAt: { type: Date, default: null },
      missingComponents: { type: [String], default: [] },
      isMetricLabRequired: { type: Boolean, default: false }
    }
  },

  // Phase 2C Operational Priority (Strictly null when factors incomplete)
  operationalPriority: {
    score: { type: Number, default: null },
    status: { type: String, default: 'UNAVAILABLE_INCOMPLETE_FACTORS' },
    safetyFloor: { 
      isSafetyFloorApplied: { type: Boolean, default: null }, 
      rawPreFloorScore: Number, 
      safetyFloorReason: String 
    },
    factors: {
      severityContribution: { status: String, score: Number },
      localityRisk: { status: String, score: Number, tier: String },
      trafficExposure: { status: String, score: Number, roadHierarchy: String },
      incidentFrequency: { status: String, score: Number, verifiedClusterCount: Number },
      recurrenceHistory: { 
        status: String, 
        score: Number, 
        recurrenceTier: String,
        isVerifiedHistoricalAbsence: { type: Boolean, default: null }
      }
    },
    proposedResponseTarget: { targetHours: Number, targetTier: String, isOfficialMunicipalSLA: { type: Boolean, default: false } }
  },

  // Cross-Cutting Review & Configured Notification Tracking
  reviewFlags: {
    requiresHumanReview: { type: Boolean, default: null },
    reviewReason: { type: String, default: '' },
    // Canonical persistence resides in hazardModel.safetyEscalationRequired.
    // reviewFlags.safetyEscalationRequired is implemented as a Mongoose virtual read-only compatibility getter:
    // reviewFlagsSchema.virtual('safetyEscalationRequired').get(function() { return this.parent().hazardModel?.safetyEscalationRequired ?? null; });
    notificationTracking: {
      status: { type: String, default: 'NOT_ATTEMPTED' }, // 'PENDING' | 'DISPATCHED' | 'FAILED' | 'NOT_ATTEMPTED'
      recipientType: { type: String, default: 'UNCONFIGURED' }, // 'VERIFIED_EMERGENCY_RECIPIENT' | 'CENTRAL_TRIAGE_CHANNEL' | 'UNCONFIGURED'
      recipientId: { type: String, default: null },
      dispatchedAt: { type: Date, default: null },
      failureReason: { type: String, default: null }
    }
  }
}
```

### 3.1 Pipeline Data Flow & Verified Implementation Gap (Stage 2C.3 Requirement)

> [!WARNING]
> **Verified Implementation Finding:**  
> In the current codebase, `multimodalPipeline.process()` computes and returns `physicalSeverity`, but `groqService.analyzeReport()` extracts only `{ classification, evidence, legacyAdaptation }` and **drops `physicalSeverity`**, falling back to a legacy ad-hoc severity heuristic.  
> As a result, `complaintController.js` and `incidentController.js` do not currently receive `physicalSeverity`, and it is not persisted in MongoDB Atlas or serialized in `/api/complaints` responses.

**Mandatory Phase 2C.3 Forwarding Pipeline:**  
When database persistence and API exposure are implemented in Phase 2C.3, `physicalSeverity` must be forwarded through the complete lifecycle without dropping disclaimers or provenance:
$$\text{PhysicalSeverityEngine} \longrightarrow \text{MultimodalPipeline} \longrightarrow \text{GroqService} \longrightarrow \text{Controller} \longrightarrow \text{Mongoose Schemas} \longrightarrow \text{API Serializer}$$
- All `rationale` and `limitation` / `limitations` strings must be explicitly defined in both `Complaint.js` and `Incident.js` Mongoose schemas as specified in Section 3, ensuring Mongoose strict mode does not strip safety disclaimers.

---

## 4. Independent Emergency Escalation Scenario & Notification Tracking

In municipal decision intelligence, safety escalation is **architecturally independent** of numerical priority calculation.

> [!IMPORTANT]
> **Synthetic Mock Fixture Data Notice:**  
> All recipient identifiers (e.g. `mock-emergency-officer-fixture-01`), channel names, and timestamps in the illustrative payloads below are **synthetic test fixtures**. They do **NOT** imply that an active PCMC emergency officer is hardcoded or currently configured. In production, unconfigured emergency recipients automatically route to the configured `CENTRAL_TRIAGE_CHANNEL`. Furthermore, notifications are **never represented as `DISPATCHED`** unless an actual delivery confirmation (HTTP 200 / gateway message ID) is returned by the dispatch gateway.

### Scenario: Credible Provisional Hazard with Missing Context (Initial Queued State)
A citizen reports a fallen sparking wire on a footpath, but GPS coordinates are absent or GIS layers are unverified ($P_{\text{ops}} = \text{null}$):

```json
{
  "operationalPriority": {
    "score": null,
    "status": "UNAVAILABLE_INCOMPLETE_FACTORS",
    "safetyFloor": {
      "isSafetyFloorApplied": null,
      "rawPreFloorScore": null,
      "safetyFloorReason": "BASE_PRIORITY_UNAVAILABLE_FLOOR_INAPPLICABLE"
    }
  },
  "hazardModel": {
    "hazardCategory": "ELEC-WIRE",
    "hazardDetected": true,
    "hazardSeverity": "ACUTE_LETHAL",
    "hazardEvidenceStatus": "PROVISIONAL",
    "safetyEscalationRequired": true,
    "isSafetyCriticalAcuteHazard": null
  },
  "reviewFlags": {
    "requiresHumanReview": true,
    "reviewReason": "PROVISIONAL_LIFE_THREAT_DETECTED",
    "safetyEscalationRequired": true,
    "notificationTracking": {
      "status": "PENDING",
      "recipientType": "CENTRAL_TRIAGE_CHANNEL",
      "recipientId": "synthetic-mock-triage-channel-fixture-01",
      "dispatchedAt": null,
      "failureReason": null
    }
  },
  "routing": {
    "candidateDepartment": "Electricity Department",
    "assignedDepartment": "Central Triage Desk",
    "routingStatus": "PROVISIONAL_INSPECTION_REQUIRED",
    "dispatchGatePassed": false
  }
}
```

**Lifecycle of Notification Tracking States:**
- **`NOT_ATTEMPTED`:** Initial default before evaluation.
- **`PENDING`:** Safety escalation triggered (`hazardModel.safetyEscalationRequired = true`); alert payload queued for delivery. (Illustrated above).
- **`DISPATCHED`:** Gateway returns verified positive delivery acknowledgment (e.g. HTTP 200 with gateway message ID). Updated with `dispatchedAt: "<timestamp>"`.
- **`FAILED`:** Gateway returns an error or timeout. Updated with `failureReason: "<gateway error message>"`.
- **Decoupled Hazard Invariant:** A delivery status of `FAILED` or `NOT_ATTEMPTED` **NEVER** alters, suppresses, or downgrades the underlying hazard evaluation (`hazardDetected`, `hazardSeverity`, or `safetyEscalationRequired`).

**Guaranteed Operational Behaviors (Scenario 4.1):**
1. `operationalPriority.score = null` (Zero score fabrication; priority floor is inapplicable when base priority is null).
2. `hazardModel.safetyEscalationRequired = true` (and read-only projection `reviewFlags.safetyEscalationRequired = true`).
3. If primary emergency recipient is unconfigured or unreachable, alert dispatches to Central Triage Desk channel with explicit delivery status tracking (`PENDING` $\to$ `DISPATCHED` or `FAILED`). Notification failure does **not** alter the underlying hazard evaluation.
4. Human field inspection required prior to repair action.
5. **NO automated contractor work orders issued.**
6. Ticket is queued at Central Triage Desk under `PROVISIONAL_INSPECTION_REQUIRED`.

### Scenario 4.2: Credible Provisional Hazard with Complete Factors (Base Priority Calculated, Dispatch Blocked)
A citizen reports a fallen wire with clear photo and verified GPS coordinates where all contextual layers are present ($S_{\text{phys}} = 80$, $C_{\text{sev}} = 28$, $C_{\text{loc}} = 15$, $C_{\text{traff}} = 10$, $C_{\text{freq}} = 7$, $C_{\text{rec}} = 5 \implies P_{\text{ops, base}} = 65$), but evidence is single-modality (`decisionState: 'PROVISIONAL'`):

```json
{
  "contractVersion": "2.3.3",
  "decisionState": "PROVISIONAL",
  "operationalPriority": {
    "score": 65,
    "status": "CALCULATED",
    "safetyFloor": {
      "isSafetyFloorApplied": false,
      "rawPreFloorScore": 65,
      "safetyFloorReason": "PROVISIONAL_CLASSIFICATION_FLOOR_INAPPLICABLE"
    },
    "factors": {
      "severityContribution": { "status": "CALCULATED", "score": 28 },
      "localityRisk": { "status": "CALCULATED", "score": 15, "tier": "COMMERCIAL_MARKET" },
      "trafficExposure": { "status": "CALCULATED", "score": 10, "roadHierarchy": "COLLECTOR_BUS_ROUTE" },
      "incidentFrequency": { "status": "CALCULATED", "score": 7, "verifiedClusterCount": 2 },
      "recurrenceHistory": { "status": "CALCULATED", "score": 5, "recurrenceTier": "REPEAT_INCIDENT", "isVerifiedHistoricalAbsence": false }
    }
  },
  "hazardModel": {
    "hazardCategory": "ELEC-WIRE",
    "hazardDetected": true,
    "hazardSeverity": "ACUTE_LETHAL",
    "hazardEvidenceStatus": "PROVISIONAL",
    "safetyEscalationRequired": true,
    "isSafetyCriticalAcuteHazard": null
  },
  "reviewFlags": {
    "requiresHumanReview": true,
    "reviewReason": "PROVISIONAL_CLASSIFICATION_INSPECTION_REQUIRED",
    "safetyEscalationRequired": true,
    "notificationTracking": {
      "status": "PENDING",
      "recipientType": "CENTRAL_TRIAGE_CHANNEL",
      "recipientId": "synthetic-mock-triage-channel-fixture-01",
      "dispatchedAt": null,
      "failureReason": null
    }
  },
  "routing": {
    "candidateDepartment": "Electricity Department",
    "assignedDepartment": "Central Triage Desk",
    "routingStatus": "PROVISIONAL_INSPECTION_REQUIRED",
    "dispatchGatePassed": false
  }
}
```

**Guaranteed Operational Behaviors (Scenario 4.2):**
1. `operationalPriority.score = 65` (Calculated base priority synthesized from complete, valid factors).
2. `safetyFloor.isSafetyFloorApplied = false` (No field-confirmed safety floor applied; requires on-site inspector certification).
3. `hazardModel.safetyEscalationRequired = true` (Urgent human safety escalation maintained).
4. `routing.assignedDepartment = 'Central Triage Desk'` and `dispatchGatePassed = false` (Automated contractor work orders remain **strictly blocked**).
5. If any factor were missing, priority would remain strictly `null` (`UNAVAILABLE_INCOMPLETE_FACTORS`).

---

## 5. Non-Fabricating Legacy API Transformation Rules

To protect client dashboards without injecting false data:

| Endpoint Request Field | If Phase 2C Score is `CALCULATED` | If Phase 2C Score is `UNAVAILABLE` or `null` |
| :--- | :--- | :--- |
| `complaint.severity` | `physicalSeverity.derivedLegacySeverity` (`'critical'`, `'high'`, `'medium'`, `'low'`) | `null` (NEVER synthetic `'medium'` or `'critical'`) |
| `incident.severity` | `physicalSeverity.derivedLegacySeverity` | `null` (UI renders placeholder `"—"`) |
| `complaint.ai_analysis.priorityScore` | `operationalPriority.score` (Integer $0-100$) | `null` (NEVER synthetic $50$) |
| `incident.priorityScore` | `operationalPriority.score` (Integer $0-100$) | `null` (UI renders `"Pending Triage"`) |
| `priorityFactors.severityWeight` | $C_{\text{sev}} \in [0, 35]$ | `null` |
| `priorityFactors.locationWeight` | $C_{\text{loc}} \in [0, 25]$ | `null` |
| `priorityFactors.impactWeight` | $C_{\text{traff}} \in [0, 15]$ | `null` |
| `priorityFactors.frequencyWeight`| $C_{\text{freq}} \in [0, 15]$ | `null` |
| `priorityFactors.historyWeight` | $C_{\text{rec}} \in [0, 10]$ | `null` |
| `incident.department` | `routing.assignedDepartment` | `'Central Triage Desk'` |

### Display vs. Persistence Rule
A frontend component may render a visual fallback (e.g. gray bar with label `"Awaiting Inspection"`), but the backend API adapter must **never** write display fallbacks into persistent database fields or calculation inputs.
