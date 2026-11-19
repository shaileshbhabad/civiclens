/**
 * CivicLens Operational Priority Engine (Phase 2C.2)
 *
 * Implements deterministic five-factor operational priority synthesis (P_ops),
 * strict three-state factor semantics (CALCULATED, NOT_APPLICABLE, UNAVAILABLE),
 * zero score fabrication on missing GIS/road data, decoupled life-safety hazard governance,
 * and standardized 5-condition automated municipal dispatch gating.
 *
 * Contract Version: 2.3.4
 * Specification: OPERATIONAL_PRIORITY_ENGINE_DESIGN.md (Rev 4)
 */

export const PRIORITY_CONTRACT_VERSION = '2.3.4';

export const LOCALITY_TIERS = {
  EMERGENCY_HEALTHCARE: { points: 25, status: 'CALCULATED', label: '100m Hospital / Trauma Corridor' },
  EDUCATIONAL_CAMPUS: { points: 20, status: 'CALCULATED', label: '100m Primary/Secondary School or College' },
  TRANSIT_HUB_METRO: { points: 18, status: 'CALCULATED', label: '150m Railway / Metro / BRTS Terminal' },
  COMMERCIAL_MARKET: { points: 14, status: 'CALCULATED', label: 'Designated Commercial Market Zone' },
  STANDARD_RESIDENTIAL: { points: 10, status: 'CALCULATED', label: 'Standard PCMC Residential Ward Sector' },
  PERIPHERAL_UNDEVELOPED: { points: 5, status: 'CALCULATED', label: 'Peripheral / Vacant Municipal Land' },
  UNVERIFIED_GIS: { points: null, status: 'UNAVAILABLE', label: 'GIS Layer Unavailable or Unverified GPS' }
};

export const TRAFFIC_TIERS = {
  MAJOR_ARTERIAL_HIGHWAY: { points: 15, status: 'CALCULATED', label: 'Major Arterial / BRTS Highway Corridor' },
  COLLECTOR_BUS_ROUTE: { points: 10, status: 'CALCULATED', label: 'Collector Road with PMPML Bus Route' },
  INTERNAL_COLONY_LANE: { points: 4, status: 'CALCULATED', label: 'Sub-arterial Colony / Residential Access Lane (<9m)' },
  PEDESTRIAN_PATH_ONLY: { points: 0, status: 'NOT_APPLICABLE', label: 'Dedicated Pedestrian Plaza / Non-Motorized Path' },
  UNVERIFIED_ROAD: { points: null, status: 'UNAVAILABLE', label: 'Road Layer Unavailable or Snapping > 15m' }
};

export const RECURRENCE_TIERS = {
  CHRONIC_DISPUTED_FAILURE: { points: 10, status: 'CALCULATED', label: '2+ Resolved Complaints with Active Citizen Dispute (180d)' },
  CHRONIC_RECURRENT_LOCATION: { points: 6, status: 'CALCULATED', label: '2+ Resolved Complaints at Location (180d)' },
  REPEAT_INCIDENT: { points: 4, status: 'CALCULATED', label: '1 Prior Resolved Complaint at Location (180d)' },
  FIRST_TIME_REPORT: { points: 2, status: 'CALCULATED', label: 'Verified 180-Day Audit Confirms Zero Prior Reports' },
  UNAVAILABLE_HISTORY: { points: null, status: 'UNAVAILABLE', label: 'Historical Records Unqueried or Incomplete' }
};

export const ART_RESPONSE_TARGETS = {
  IMMEDIATE_EMERGENCY: { range: [85, 100], hours: 4, label: '4 hours (Proposed Research Target)' },
  HIGH_PRIORITY: { range: [65, 84], hours: 24, label: '24 hours (Proposed Research Target)' },
  MEDIUM_PRIORITY: { range: [40, 64], hours: 72, label: '72 hours (Proposed Research Target)' },
  ROUTINE_PLANNED: { range: [0, 39], hours: 168, label: '168 hours / 7 days (Proposed Research Target)' },
  UNAVAILABLE_HOLD: { range: null, hours: null, label: 'HOLD (Manual Triage Required)' }
};

export class OperationalPriorityEngine {
  /**
   * Evaluates operational priority score and governance envelope.
   *
   * @param {Object} params
   * @param {Object|number|null} params.physicalSeverity - Output from PhysicalSeverityEngine or numeric score
   * @param {Object} [params.locality] - GIS locality data or direct tier
   * @param {Object} [params.traffic] - Road hierarchy data or direct tier
   * @param {Object|number} [params.frequency] - Cluster volume (count of reports)
   * @param {Object|string} [params.recurrence] - Historical resolution & dispute record
   * @param {Object} [params.hazard] - Acute hazard parameters { detected, severity, evidenceStatus }
   * @param {string} [params.decisionState] - Phase 2B classification state ('CONFIRMED', 'PROVISIONAL', etc.)
   * @param {Object} [params.jurisdiction] - Verification flags { isWithinRegionalBounds, isMunicipalityVerified, isWardVerified, isDepartmentResponsibilityVerified }
   * @param {string} [params.candidateDepartment] - Candidate department from taxonomy mapping
   * @returns {Object} Complete OperationalPriorityAssessment envelope
   */
  static evaluate(params = {}) {
    let {
      physicalSeverity = null,
      locality = null,
      traffic = null,
      frequency = null,
      recurrence = null,
      hazard = null,
      decisionState = 'PROVISIONAL',
      jurisdiction = null,
      candidateDepartment = 'Central Triage Desk'
    } = params;

    // Parameter Aliases
    if (!locality && params.locationContext) locality = params.locationContext;
    if (!traffic && params.trafficImpact) traffic = params.trafficImpact;
    if (!frequency && params.frequencyScore) frequency = params.frequencyScore;
    if (!recurrence && params.recurrenceScore) recurrence = params.recurrenceScore;

    if (!hazard && (params.hazardCategory || params.hazardEvidenceStatus || params.isAcuteLethalThreat !== undefined)) {
      hazard = {
        category: params.hazardCategory,
        evidenceStatus: params.hazardEvidenceStatus,
        severity: params.isAcuteLethalThreat ? 'ACUTE_LETHAL' : (params.hazardSeverity || 'NEGLIGIBLE'),
        detected: true
      };
    }

    const missingFactors = [];

    // 1. Evaluate Factor 1: Physical Severity Contribution (C_sev in [0, 35])
    const cSevResult = this._evaluateSeverityFactor(physicalSeverity);
    if (cSevResult.status === 'UNAVAILABLE') {
      missingFactors.push('severityFactor');
    }

    // 2. Evaluate Factor 2: Locality Risk (C_loc in [0, 25])
    const cLocResult = this._evaluateLocalityFactor(locality);
    if (cLocResult.status === 'UNAVAILABLE') {
      missingFactors.push('localityFactor');
    }

    // 3. Evaluate Factor 3: Traffic Exposure (C_traff in [0, 15])
    const cTraffResult = this._evaluateTrafficFactor(traffic);
    if (cTraffResult.status === 'UNAVAILABLE') {
      missingFactors.push('trafficFactor');
    }

    // 4. Evaluate Factor 4: Incident Cluster Frequency (C_freq in [0, 15])
    const cFreqResult = this._evaluateFrequencyFactor(frequency);
    if (cFreqResult.status === 'UNAVAILABLE') {
      missingFactors.push('frequencyFactor');
    }

    // 5. Evaluate Factor 5: Chronic Recurrence History (C_rec in [0, 10])
    const cRecResult = this._evaluateRecurrenceFactor(recurrence);
    if (cRecResult.status === 'UNAVAILABLE') {
      missingFactors.push('recurrenceFactor');
    }

    // 6. Base Operational Priority Synthesis
    const allFactorsCalculatedOrNA =
      cSevResult.score !== null &&
      cLocResult.score !== null &&
      cTraffResult.score !== null &&
      cFreqResult.score !== null &&
      cRecResult.score !== null;

    let basePriority = null;
    let baseStatus = 'UNAVAILABLE_INCOMPLETE_FACTORS';

    if (allFactorsCalculatedOrNA) {
      const rawSum = cSevResult.score + cLocResult.score + cTraffResult.score + cFreqResult.score + cRecResult.score;
      basePriority = Math.min(100, Math.max(0, Math.round(rawSum)));
      baseStatus = 'CALCULATED';
    }

    // 7. Decoupled Life-Safety Hazard Governance
    const hazardEval = this._evaluateHazardGovernance({
      hazard,
      basePriority,
      decisionState
    });

    // Final Priority determination:
    // If basePriority is null -> final priority MUST REMAIN null (Strict Null Invariant / Zero Score Fabrication)
    // If basePriority is valid and safety floor applied -> max(basePriority, 85)
    let finalScore = null;
    let priorityStatus = baseStatus;

    if (basePriority !== null) {
      if (hazardEval.isSafetyFloorApplied) {
        finalScore = Math.max(basePriority, 85);
      } else {
        finalScore = basePriority;
      }
      priorityStatus = 'CALCULATED';
    }

    // Proposed Algorithmic Research Target (ART)
    const proposedART = this._mapProposedART(finalScore);

    // 8. Standardized Automated Dispatch Gate (5 Conditions)
    const dispatchGate = this._evaluateDispatchGate({
      decisionState,
      jurisdiction,
      candidateDepartment
    });

    return {
      contractVersion: PRIORITY_CONTRACT_VERSION,
      status: priorityStatus,
      score: finalScore,
      baseScore: basePriority,
      breakdown: {
        physicalSeverity: cSevResult,
        localityRisk: cLocResult,
        trafficExposure: cTraffResult,
        incidentFrequency: cFreqResult,
        chronicRecurrence: cRecResult
      },
      hazardGovernance: {
        hazardCategory: hazard?.category || null,
        hazardDetected: hazardEval.hazardDetected,
        hazardSeverity: hazardEval.hazardSeverity,
        hazardEvidenceStatus: hazardEval.hazardEvidenceStatus,
        isSafetyCriticalAcuteHazard: hazardEval.isSafetyCriticalAcuteHazard,
        safetyEscalationRequired: hazardEval.safetyEscalationRequired,
        isSafetyFloorApplied: hazardEval.isSafetyFloorApplied,
        rationale: hazardEval.rationale
      },
      dispatchGating: {
        decisionState,
        dispatchGatePassed: dispatchGate.dispatchGatePassed,
        canAutoDispatch: dispatchGate.dispatchGatePassed,
        assignedDepartment: dispatchGate.assignedDepartment,
        candidateDepartment: dispatchGate.candidateDepartment,
        routingStatus: dispatchGate.routingStatus,
        failedConditions: dispatchGate.failedConditions,
        jurisdiction: dispatchGate.jurisdiction
      },
      responseTarget: proposedART,
      provenance: {
        engineVersion: PRIORITY_CONTRACT_VERSION,
        evaluatedAt: new Date().toISOString(),
        missingFactors,
        isGISAvailable: cLocResult.status === 'CALCULATED',
        isRoadNetworkAvailable: cTraffResult.status === 'CALCULATED'
      }
    };
  }

  // -------------------------------------------------------------
  // Internal Factor Calculators
  // -------------------------------------------------------------

  static _evaluateSeverityFactor(physicalSeverity) {
    let sPhys = null;
    if (typeof physicalSeverity === 'number') {
      sPhys = physicalSeverity;
    } else if (physicalSeverity && typeof physicalSeverity === 'object') {
      sPhys = typeof physicalSeverity.score === 'number' ? physicalSeverity.score : null;
    }

    if (sPhys === null || isNaN(sPhys)) {
      return {
        status: 'UNAVAILABLE',
        score: null,
        sPhysInput: null,
        rationale: 'Physical severity score unavailable or partial; cannot compute severity contribution.',
        limitation: 'Requires verified PhysicalSeverityEngine evaluation.'
      };
    }

    const clampedPhys = Math.max(0, Math.min(100, sPhys));
    const points = Math.round(0.35 * clampedPhys);

    return {
      status: 'CALCULATED',
      score: points,
      sPhysInput: clampedPhys,
      rationale: `Computed C_sev = round(0.35 * ${clampedPhys}) = ${points} points (max 35).`
    };
  }

  static _evaluateLocalityFactor(locality) {
    if (!locality) {
      return {
        status: 'UNAVAILABLE',
        score: null,
        tier: 'UNVERIFIED_GIS',
        evidenceSource: 'NONE',
        rationale: 'Official PCMC GIS polygon layers offline / unavailable. GIS-Unavailable operating mode engaged.',
        limitation: 'Locality points strictly withheld to prevent synthetic GIS score inflation.'
      };
    }

    // Direct tier override
    let tier = locality.tier || locality;
    if (typeof tier === 'string' && LOCALITY_TIERS[tier]) {
      const cfg = LOCALITY_TIERS[tier];
      return {
        status: cfg.status,
        score: cfg.points,
        tier,
        evidenceSource: locality.evidenceSource || 'DIRECT_INPUT',
        rationale: locality.rationale || `Locality tier: ${cfg.label} (${cfg.points} pts).`,
        limitation: cfg.status === 'UNAVAILABLE' ? 'GIS layer unavailable.' : undefined
      };
    }

    // Numerical direct score override (e.g. for testing)
    if (typeof locality.score === 'number') {
      const pts = Math.max(0, Math.min(25, Math.round(locality.score)));
      return {
        status: 'CALCULATED',
        score: pts,
        tier: locality.tier || 'DIRECT_SCORE',
        evidenceSource: locality.evidenceSource || 'DIRECT_INPUT',
        rationale: `Direct validated locality score: ${pts} pts.`
      };
    }

    return {
      status: 'UNAVAILABLE',
      score: null,
      tier: 'UNVERIFIED_GIS',
      evidenceSource: 'NONE',
      rationale: 'Locality data could not be verified against official spatial boundaries.',
      limitation: 'Citizen text keywords (e.g. hospital/school mentions) cannot establish GIS locality proof.'
    };
  }

  static _evaluateTrafficFactor(traffic) {
    if (!traffic) {
      return {
        status: 'UNAVAILABLE',
        score: null,
        tier: 'UNVERIFIED_ROAD',
        evidenceSource: 'NONE',
        rationale: 'Official PCMC DP road network layer unavailable. Road snapping offline.',
        limitation: 'Traffic exposure points strictly withheld without verified road network centerline.'
      };
    }

    let tier = traffic.tier || traffic;
    if (typeof tier === 'string' && TRAFFIC_TIERS[tier]) {
      const cfg = TRAFFIC_TIERS[tier];
      return {
        status: cfg.status,
        score: cfg.points,
        tier,
        evidenceSource: traffic.evidenceSource || 'DIRECT_INPUT',
        rationale: traffic.rationale || `Road hierarchy: ${cfg.label} (${cfg.points} pts).`
      };
    }

    if (typeof traffic.score === 'number') {
      const pts = Math.max(0, Math.min(15, Math.round(traffic.score)));
      return {
        status: pts === 0 ? 'NOT_APPLICABLE' : 'CALCULATED',
        score: pts,
        tier: traffic.tier || 'DIRECT_SCORE',
        evidenceSource: traffic.evidenceSource || 'DIRECT_INPUT',
        rationale: `Direct validated traffic exposure score: ${pts} pts.`
      };
    }

    return {
      status: 'UNAVAILABLE',
      score: null,
      tier: 'UNVERIFIED_ROAD',
      evidenceSource: 'NONE',
      rationale: 'Coordinate snapping to road network unavailable or exceeded 15m tolerance.'
    };
  }

  static _evaluateFrequencyFactor(frequency) {
    if (frequency === null || frequency === undefined) {
      return {
        status: 'UNAVAILABLE',
        score: null,
        reportCount: null,
        rationale: 'Incident cluster volume unqueried or spatial index unavailable.',
        limitation: 'Cluster frequency requires geospatial index query within 150m, 14 days.'
      };
    }

    let count = typeof frequency === 'number' ? frequency : (frequency.reportCount ?? frequency.count);
    if (typeof count !== 'number' || isNaN(count)) {
      if (typeof frequency.score === 'number') {
        const pts = Math.max(0, Math.min(15, Math.round(frequency.score)));
        return {
          status: 'CALCULATED',
          score: pts,
          reportCount: null,
          rationale: `Direct cluster score: ${pts} pts.`
        };
      }
      return {
        status: 'UNAVAILABLE',
        score: null,
        reportCount: null,
        rationale: 'Invalid cluster count format.'
      };
    }

    const n = Math.max(1, Math.round(count));
    let points = 4;
    let label = 'Isolated Report (N=1)';

    if (n >= 6) {
      points = 15;
      label = `Heavy Public Cluster (N=${n} >= 6)`;
    } else if (n >= 4) {
      points = 12;
      label = `Moderate Cluster (N=${n} in [4, 5])`;
    } else if (n >= 2) {
      points = 8;
      label = `Emerging Cluster (N=${n} in [2, 3])`;
    }

    return {
      status: 'CALCULATED',
      score: points,
      reportCount: n,
      rationale: `${label}: ${points} points (150m radius, 14-day temporal window).`
    };
  }

  static _evaluateRecurrenceFactor(recurrence) {
    if (!recurrence) {
      return {
        status: 'UNAVAILABLE',
        score: null,
        tier: 'UNAVAILABLE_HISTORY',
        rationale: 'Historical resolution and dispute records unqueried or logging coverage incomplete.',
        limitation: 'Requires verified 180-day audit trail to establish historical repeat/recurrence.'
      };
    }

    let tier = recurrence.tier || recurrence;
    if (typeof tier === 'string' && RECURRENCE_TIERS[tier]) {
      const cfg = RECURRENCE_TIERS[tier];
      return {
        status: cfg.status,
        score: cfg.points,
        tier,
        rationale: recurrence.rationale || `Recurrence history: ${cfg.label} (${cfg.points} pts).`
      };
    }

    if (typeof recurrence.score === 'number') {
      const pts = Math.max(0, Math.min(10, Math.round(recurrence.score)));
      return {
        status: 'CALCULATED',
        score: pts,
        tier: recurrence.tier || 'DIRECT_SCORE',
        rationale: `Direct recurrence score: ${pts} pts.`
      };
    }

    return {
      status: 'UNAVAILABLE',
      score: null,
      tier: 'UNAVAILABLE_HISTORY',
      rationale: 'Historical resolution history unavailable.'
    };
  }

  // -------------------------------------------------------------
  // Decoupled Hazard Governance & Priority Floor
  // -------------------------------------------------------------

  static _evaluateHazardGovernance({ hazard, basePriority, decisionState }) {
    if (!hazard) {
      return {
        hazardDetected: false,
        hazardSeverity: 'NEGLIGIBLE',
        hazardEvidenceStatus: 'UNASSESSED',
        isSafetyCriticalAcuteHazard: false,
        safetyEscalationRequired: false,
        isSafetyFloorApplied: false,
        rationale: 'No acute hazard observed or reported.'
      };
    }

    const detected = hazard.detected ?? (hazard.hazardDetected !== false);
    const severity = hazard.severity || hazard.hazardSeverity || 'NEGLIGIBLE';
    const evidenceStatus = hazard.evidenceStatus || hazard.hazardEvidenceStatus || 'UNASSESSED';

    const isAcuteLethal = severity === 'ACUTE_LETHAL';
    const isFieldConfirmed = evidenceStatus === 'FIELD_CONFIRMED';
    const isAiSupported = evidenceStatus === 'AI_SUPPORTED';
    const isCitizenReported = evidenceStatus === 'CITIZEN_REPORTED';
    const isProvisional = evidenceStatus === 'PROVISIONAL';

    // Dedicated Hazard Indicator: true ONLY when certified FIELD_CONFIRMED + ACUTE_LETHAL
    const isSafetyCriticalAcuteHazard = isAcuteLethal && isFieldConfirmed ? true : (isAcuteLethal ? null : false);

    // Canonical Safety Escalation Trigger:
    // Fires on ANY credible acute hazard (field-confirmed, AI-supported, citizen-reported, or provisional)
    const safetyEscalationRequired = Boolean(
      detected && isAcuteLethal && (isFieldConfirmed || isAiSupported || isCitizenReported || isProvisional)
    );

    // Life-Safety Floor (P_ops >= 85):
    // Requires: basePriority !== null AND isFieldConfirmed === true AND isAcuteLethal === true
    let isSafetyFloorApplied = false;
    let rationale = '';

    if (isAcuteLethal && isFieldConfirmed) {
      if (basePriority !== null) {
        isSafetyFloorApplied = true;
        rationale = 'Life-Safety Floor applied (85 pts): Certified FIELD_CONFIRMED acute lethal hazard with complete base priority factors.';
      } else {
        isSafetyFloorApplied = false;
        rationale = 'Zero Score Fabrication Invariant: Acute lethal hazard is FIELD_CONFIRMED, but contextual factors are UNAVAILABLE. Priority remains null; safety escalation engaged.';
      }
    } else if (isAcuteLethal && !isFieldConfirmed) {
      isSafetyFloorApplied = false;
      rationale = `Provisional/Unverified Acute Hazard (${evidenceStatus}): Safety floor blocked without field inspection. Urgent human safety escalation initiated.`;
    } else {
      isSafetyFloorApplied = false;
      rationale = 'Routine or non-lethal hazard; standard multi-factor priority applies without safety floor.';
    }

    return {
      hazardDetected: Boolean(detected),
      hazardSeverity: severity,
      hazardEvidenceStatus: evidenceStatus,
      isSafetyCriticalAcuteHazard,
      safetyEscalationRequired,
      isSafetyFloorApplied,
      rationale
    };
  }

  // -------------------------------------------------------------
  // Standardized 5-Condition Automated Dispatch Gate
  // -------------------------------------------------------------

  static _evaluateDispatchGate({ decisionState, jurisdiction, candidateDepartment }) {
    const j = jurisdiction || {};
    const isWithinPMR = j.isWithinRegionalBounds ?? null;
    const isMuniVerified = j.isMunicipalityVerified ?? null;
    const isWardVerified = j.isWardVerified ?? null;
    const isDeptResponsibilityVerified = j.isDepartmentResponsibilityVerified ?? null;

    const failedConditions = [];

    // Condition 1: Classification Concordance
    if (decisionState !== 'CONFIRMED') {
      failedConditions.push(`Classification decisionState is '${decisionState}' (requires 'CONFIRMED')`);
    }

    // Condition 2: Municipal Boundary Verification
    if (isMuniVerified !== true) {
      failedConditions.push(`Municipal boundary verification is ${isMuniVerified} (requires true)`);
    }

    // Condition 3: Department Asset Responsibility
    if (isDeptResponsibilityVerified !== true) {
      failedConditions.push(`Department asset responsibility is ${isDeptResponsibilityVerified} (requires true)`);
    }

    // Condition 4: Ward Jurisdiction (if required)
    if (isWardVerified !== true && isWardVerified !== null) {
      failedConditions.push(`Ward verification failed (isWardVerified: ${isWardVerified})`);
    }

    // Condition 5: Verified Department Mapping
    const candidate = candidateDepartment && candidateDepartment !== 'Central Triage Desk'
      ? candidateDepartment
      : null;
    if (!candidate) {
      failedConditions.push('No functional candidate department resolved from taxonomy');
    }

    const dispatchGatePassed = failedConditions.length === 0;

    let assignedDepartment = 'Central Triage Desk';
    let routingStatus = 'UNVERIFIED_DEFAULT';

    if (dispatchGatePassed) {
      assignedDepartment = candidate;
      routingStatus = 'VERIFIED_MUNICIPAL_DISPATCH';
    } else if (decisionState === 'PROVISIONAL') {
      routingStatus = 'PROVISIONAL_INSPECTION_REQUIRED';
    } else if (isMuniVerified === false || isWithinPMR === false) {
      routingStatus = 'NON_MUNICIPAL_JURISDICTION_HOLD';
    } else if (isDeptResponsibilityVerified === false) {
      routingStatus = 'EXTERNAL_AGENCY_HOLD';
    } else if (!isMuniVerified || !isDeptResponsibilityVerified) {
      routingStatus = 'UNVERIFIED_JURISDICTION_HOLD';
    } else {
      routingStatus = 'CENTRAL_TRIAGE_HOLD';
    }

    return {
      dispatchGatePassed,
      assignedDepartment,
      candidateDepartment: candidateDepartment || 'Central Triage Desk',
      routingStatus,
      failedConditions,
      jurisdiction: {
        isWithinRegionalBounds: isWithinPMR,
        isMunicipalityVerified: isMuniVerified,
        isWardVerified,
        isDepartmentResponsibilityVerified: isDeptResponsibilityVerified
      }
    };
  }

  static _mapProposedART(score) {
    if (score === null || typeof score !== 'number') {
      return {
        tier: 'UNAVAILABLE_HOLD',
        hours: null,
        label: ART_RESPONSE_TARGETS.UNAVAILABLE_HOLD.label,
        isStatutorySLA: false,
        disclaimer: 'Proposed Algorithmic Research Target (ART); not statutory RTSA/PCMC citizen charter SLA.'
      };
    }

    if (score >= 85) {
      return {
        tier: 'IMMEDIATE_EMERGENCY',
        hours: 4,
        label: ART_RESPONSE_TARGETS.IMMEDIATE_EMERGENCY.label,
        isStatutorySLA: false,
        disclaimer: 'Proposed Algorithmic Research Target (ART); not statutory RTSA/PCMC citizen charter SLA.'
      };
    }
    if (score >= 65) {
      return {
        tier: 'HIGH_PRIORITY',
        hours: 24,
        label: ART_RESPONSE_TARGETS.HIGH_PRIORITY.label,
        isStatutorySLA: false,
        disclaimer: 'Proposed Algorithmic Research Target (ART); not statutory RTSA/PCMC citizen charter SLA.'
      };
    }
    if (score >= 40) {
      return {
        tier: 'MEDIUM_PRIORITY',
        hours: 72,
        label: ART_RESPONSE_TARGETS.MEDIUM_PRIORITY.label,
        isStatutorySLA: false,
        disclaimer: 'Proposed Algorithmic Research Target (ART); not statutory RTSA/PCMC citizen charter SLA.'
      };
    }
    return {
      tier: 'ROUTINE_PLANNED',
      hours: 168,
      label: ART_RESPONSE_TARGETS.ROUTINE_PLANNED.label,
      isStatutorySLA: false,
      disclaimer: 'Proposed Algorithmic Research Target (ART); not statutory RTSA/PCMC citizen charter SLA.'
    };
  }

  evaluate(params) {
    return OperationalPriorityEngine.evaluate(params);
  }

  evaluatePriority(params) {
    return OperationalPriorityEngine.evaluate(params);
  }
}

export const operationalPriorityEngine = new OperationalPriorityEngine();
export default OperationalPriorityEngine;
