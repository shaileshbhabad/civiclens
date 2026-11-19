/**
 * CivicLens Deterministic Late-Fusion Engine (Phase 2B)
 * Combines independent visual and textual evidence streams using deterministic rule matrices.
 * Evaluates concordance, detects modal contradictions, handles multiple defects, and guarantees zero fabrication.
 */

import {
  CANONICAL_SUBCATEGORIES,
  getMacroCategoryForSubcategory,
  isSafetyCritical,
  isValidSubcategory
} from '../../taxonomy/canonicalTaxonomy.js';

export class LateFusionEngine {
  /**
   * Fuse multimodal evidence into a canonical classification result
   * @param {Object} evidenceRepresentation
   * @returns {Object}
   */
  static fuse(evidenceRepresentation) {
    const { visualEvidence, textualEvidence, spatialEvidence } = evidenceRepresentation;

    const hasVisual = visualEvidence && visualEvidence.status === 'COMPLETED';
    const hasText = textualEvidence && textualEvidence.status === 'COMPLETED';

    const visSubcat = (hasVisual && isValidSubcategory(visualEvidence.primarySubcategory))
      ? visualEvidence.primarySubcategory
      : null;
    const txtSubcat = (hasText && isValidSubcategory(textualEvidence.primarySubcategory))
      ? textualEvidence.primarySubcategory
      : null;

    const visConf = (hasVisual && typeof visualEvidence.rawModelConfidence === 'number')
      ? visualEvidence.rawModelConfidence
      : 0.5;
    const txtConf = (hasText && typeof textualEvidence.rawModelConfidence === 'number')
      ? textualEvidence.rawModelConfidence
      : 0.5;

    let decisionState = 'MANUAL_REVIEW_REQUIRED';
    let canonicalSubcategory = 'UNKN-GENR';
    let rawModelConfidence = null;
    let isAmbiguous = false;
    let contradictionDetected = false;
    let contradictionDetails = null;
    let candidateSubcategories = [];
    let secondarySubcategories = [];

    // Combine candidate lists
    const candidateMap = new Map();
    if (hasVisual && Array.isArray(visualEvidence.candidateSubcategories)) {
      visualEvidence.candidateSubcategories.forEach(c => {
        if (isValidSubcategory(c.subcategoryId)) {
          candidateMap.set(c.subcategoryId, c.confidence);
        }
      });
    }
    if (hasText && Array.isArray(textualEvidence.candidateSubcategories)) {
      textualEvidence.candidateSubcategories.forEach(c => {
        if (isValidSubcategory(c.subcategoryId)) {
          const current = candidateMap.get(c.subcategoryId) || 0;
          candidateMap.set(c.subcategoryId, Math.max(current, c.confidence));
        }
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 1: INSUFFICIENT EVIDENCE (Both modalities missing/failed)
    // -------------------------------------------------------------
    if (!hasVisual && !hasText) {
      decisionState = 'INSUFFICIENT_EVIDENCE';
      canonicalSubcategory = 'UNKN-GENR';
      rawModelConfidence = null;
      isAmbiguous = true;
      contradictionDetected = false;
      contradictionDetails = 'Neither photograph nor description provided sufficient civic evidence.';
    }

    // -------------------------------------------------------------
    // SCENARIO 2: UNSUPPORTED / NON-CIVIC DETECTED
    // -------------------------------------------------------------
    else if (
      hasVisual && hasText &&
      (visualEvidence.defectDetected === false || visSubcat === 'UNKN-GENR') &&
      (textualEvidence.civicDefectMentioned === false || txtSubcat === 'UNKN-GENR')
    ) {
      decisionState = 'UNSUPPORTED_CATEGORY';
      canonicalSubcategory = 'UNKN-GENR';
      rawModelConfidence = Math.max(visConf, txtConf);
      isAmbiguous = false;
      contradictionDetected = false;
      contradictionDetails = 'Both visual and textual evidence indicate non-municipal or unsupported content.';
    }

    // -------------------------------------------------------------
    // SCENARIO 3: BOTH MODALITIES PRESENT & COMPLETED
    // -------------------------------------------------------------
    else if (hasVisual && hasText && visSubcat && txtSubcat) {
      const visMacro = getMacroCategoryForSubcategory(visSubcat);
      const txtMacro = getMacroCategoryForSubcategory(txtSubcat);

      // Case 3A: Exact Subcategory Concordance
      if (visSubcat === txtSubcat && visSubcat !== 'UNKN-GENR') {
        const hasUnadjudicatedSafetyCandidate = (
          (textualEvidence?.candidateSubcategories?.some(c => isSafetyCritical(c.subcategoryId)) && !isSafetyCritical(visSubcat)) ||
          (textualEvidence?.urgencyContext?.evidenceType === 'EXPLICIT_CURRENT_DANGER' && !isSafetyCritical(visSubcat))
        );

        if (hasUnadjudicatedSafetyCandidate) {
          decisionState = 'CONFLICTING';
          canonicalSubcategory = visSubcat;
          rawModelConfidence = Math.round(((visConf + txtConf) / 2) * 100) / 100;
          isAmbiguous = true;
          contradictionDetected = true;
          contradictionDetails = `Subcategory concordant on ${visSubcat}, but textual evidence contains an unadjudicated acute safety hazard. Automated dispatch blocked for human supervisor triage.`;
          if (!secondarySubcategories.includes(visSubcat)) secondarySubcategories.push(visSubcat);
          if (textualEvidence?.candidateSubcategories) {
            textualEvidence.candidateSubcategories.forEach(c => {
              if (isSafetyCritical(c.subcategoryId) && !secondarySubcategories.includes(c.subcategoryId)) {
                secondarySubcategories.push(c.subcategoryId);
              }
            });
          }
        } else {
          decisionState = 'CONFIRMED';
          canonicalSubcategory = visSubcat;
          // Zero-fabrication: preserve actual raw model confidence (never artificially add +0.05)
          rawModelConfidence = Math.round(Math.max(visConf, txtConf) * 100) / 100;
        }
      }
      // Case 3B: Same Macro Category Agreement, but UNRESOLVED Subcategories (e.g. ROAD-POTH vs ROAD-SURF)
      // Must NOT be classified as CONFIRMED: subcategory predictions differ!
      else if (visMacro === txtMacro && visMacro !== 'CAT-UNKN') {
        decisionState = 'MACRO_AGREEMENT_UNRESOLVED';
        // Visual pixel observation provides candidate primary subcategory, but subcategory remains unresolved
        canonicalSubcategory = visSubcat;
        rawModelConfidence = Math.round(Math.max(visConf, txtConf) * 100) / 100;
        isAmbiguous = true;
        contradictionDetected = false;
        contradictionDetails = `Macro-category agreement on ${visMacro}, but subcategory is unresolved between visual (${visSubcat}: ${CANONICAL_SUBCATEGORIES[visSubcat]?.nameEn}) and textual (${txtSubcat}: ${CANONICAL_SUBCATEGORIES[txtSubcat]?.nameEn}). Requires human supervisor adjudication.`;
        if (visSubcat !== txtSubcat) {
          secondarySubcategories.push(txtSubcat);
        }
      }
      // Case 3C: Cross-Category Contradiction (e.g. photo shows Garbage, text describes Water Leak)
      else if (visMacro !== txtMacro && visSubcat !== 'UNKN-GENR' && txtSubcat !== 'UNKN-GENR') {
        const hasSafetyConflict = isSafetyCritical(visSubcat) || isSafetyCritical(txtSubcat) ||
          textualEvidence?.urgencyContext?.evidenceType === 'EXPLICIT_CURRENT_DANGER';

        // If either modality is safety critical or both extractors report high confidence:
        if (hasSafetyConflict || (visConf >= 0.65 && txtConf >= 0.60)) {
          decisionState = 'CONFLICTING';
          // Elevate safety-critical modality to canonicalSubcategory so life-safety hazard is visible,
          // but strictly retain decisionState = 'CONFLICTING' to block automated dispatch!
          if (isSafetyCritical(txtSubcat) && !isSafetyCritical(visSubcat)) {
            canonicalSubcategory = txtSubcat;
          } else if (isSafetyCritical(visSubcat) && !isSafetyCritical(txtSubcat)) {
            canonicalSubcategory = visSubcat;
          } else {
            canonicalSubcategory = 'UNKN-GENR';
          }
          rawModelConfidence = Math.round(((visConf + txtConf) / 2) * 100) / 100;
          contradictionDetected = true;
          contradictionDetails = `Modal discrepancy: Visual extractor observed ${visSubcat} (${CANONICAL_SUBCATEGORIES[visSubcat]?.nameEn}), but text extractor parsed ${txtSubcat} (${CANONICAL_SUBCATEGORIES[txtSubcat]?.nameEn}). Requires human supervisor adjudication.`;
          isAmbiguous = true;
          if (!secondarySubcategories.includes(visSubcat)) secondarySubcategories.push(visSubcat);
          if (!secondarySubcategories.includes(txtSubcat)) secondarySubcategories.push(txtSubcat);
        } else {
          // If one is weak, stronger modality takes provisional precedence
          if (visConf > txtConf) {
            decisionState = 'PROVISIONAL';
            canonicalSubcategory = visSubcat;
            rawModelConfidence = visConf;
            secondarySubcategories.push(txtSubcat);
          } else {
            decisionState = 'PROVISIONAL';
            canonicalSubcategory = txtSubcat;
            rawModelConfidence = txtConf;
            secondarySubcategories.push(visSubcat);
          }
        }
      }
      // Case 3D: One modality is UNKN-GENR while other detected a civic defect
      else {
        if (visSubcat !== 'UNKN-GENR') {
          decisionState = 'PROVISIONAL';
          canonicalSubcategory = visSubcat;
          rawModelConfidence = visConf;
        } else if (txtSubcat !== 'UNKN-GENR') {
          decisionState = 'PROVISIONAL';
          canonicalSubcategory = txtSubcat;
          rawModelConfidence = txtConf;
        } else {
          decisionState = 'UNSUPPORTED_CATEGORY';
          canonicalSubcategory = 'UNKN-GENR';
          rawModelConfidence = 0.5;
        }
      }
    }
    // -------------------------------------------------------------
    // SCENARIO 4: VISUAL-ONLY EVIDENCE (Text missing, short, or failed)
    // -------------------------------------------------------------
    else if (hasVisual && visSubcat) {
      if (visSubcat === 'UNKN-GENR' || visualEvidence.defectDetected === false) {
        decisionState = 'UNSUPPORTED_CATEGORY';
        canonicalSubcategory = 'UNKN-GENR';
        rawModelConfidence = visConf;
      } else {
        decisionState = 'PROVISIONAL';
        canonicalSubcategory = visSubcat;
        rawModelConfidence = visConf;
      }
    }
    // -------------------------------------------------------------
    // SCENARIO 5: TEXT-ONLY EVIDENCE (Photo missing, corrupt, or failed)
    // -------------------------------------------------------------
    else if (hasText && txtSubcat) {
      if (txtSubcat === 'UNKN-GENR' || textualEvidence.civicDefectMentioned === false) {
        decisionState = 'UNSUPPORTED_CATEGORY';
        canonicalSubcategory = 'UNKN-GENR';
        rawModelConfidence = txtConf;
      } else {
        decisionState = 'PROVISIONAL';
        canonicalSubcategory = txtSubcat;
        rawModelConfidence = txtConf;
      }
    }

    // -------------------------------------------------------------
    // MULTIPLE DEFECT & SAFETY-CRITICAL ELEVATION
    // -------------------------------------------------------------
    if (hasVisual && Array.isArray(visualEvidence.secondarySubcategories)) {
      visualEvidence.secondarySubcategories.forEach(s => {
        if (isValidSubcategory(s) && !secondarySubcategories.includes(s) && s !== canonicalSubcategory) {
          secondarySubcategories.push(s);
        }
      });
    }
    if (hasVisual && Array.isArray(visualEvidence.candidateSubcategories)) {
      visualEvidence.candidateSubcategories.forEach(c => {
        const s = c.subcategoryId;
        if (isValidSubcategory(s) && !secondarySubcategories.includes(s) && s !== canonicalSubcategory) {
          secondarySubcategories.push(s);
        }
      });
    }
    if (hasText && Array.isArray(textualEvidence.candidateSubcategories)) {
      textualEvidence.candidateSubcategories.forEach(c => {
        const s = c.subcategoryId;
        const conf = typeof c.confidence === 'number' ? c.confidence : 0.5;
        if (isValidSubcategory(s) && conf >= 0.40 && !secondarySubcategories.includes(s) && s !== canonicalSubcategory) {
          secondarySubcategories.push(s);
        }
      });
    }

    const urgencyCtx = textualEvidence?.urgencyContext;
    const isHistoricalOrNegated = urgencyCtx?.evidenceType === 'HISTORICAL_REFERENCE_ONLY' || urgencyCtx?.evidenceType === 'NEGATED_DANGER';

    // If secondary subcategory is safety-critical and primary is not, elevate safety hazard (unless explicitly historical or negated)
    if (!isHistoricalOrNegated && !isSafetyCritical(canonicalSubcategory)) {
      const safetySecondary = secondarySubcategories.find(s => isSafetyCritical(s));
      if (safetySecondary) {
        // Swap primary and secondary so life-safety hazard takes primary dispatch
        secondarySubcategories = secondarySubcategories.filter(s => s !== safetySecondary);
        if (canonicalSubcategory !== 'UNKN-GENR') {
          secondarySubcategories.unshift(canonicalSubcategory);
        }
        canonicalSubcategory = safetySecondary;
        // Strict invariant: An elevated unadjudicated secondary safety defect MUST NOT be auto-confirmed!
        if (decisionState === 'CONFIRMED') {
          decisionState = 'CONFLICTING';
          contradictionDetected = true;
          isAmbiguous = true;
          contradictionDetails = `Life-safety hazard (${safetySecondary}) elevated from secondary evidence against non-hazard primary (${canonicalSubcategory}). Automated dispatch blocked for human supervisor triage.`;
        }
      }
    }

    // If safety critical is detected, ensure manual review flag is preserved
    if (isSafetyCritical(canonicalSubcategory) && decisionState === 'CONFIRMED') {
      // Confirmed safety hazards are flagged for priority attention
      isAmbiguous = false;
    }

    const visualRawConfidence = (hasVisual && typeof visualEvidence.rawModelConfidence === 'number')
      ? visualEvidence.rawModelConfidence
      : null;
    const textualRawConfidence = (hasText && typeof textualEvidence.rawModelConfidence === 'number')
      ? textualEvidence.rawModelConfidence
      : null;

    let uncalibratedFusionScore = null;
    if (visualRawConfidence !== null && textualRawConfidence !== null) {
      uncalibratedFusionScore = Math.round(((visualRawConfidence + textualRawConfidence) / 2) * 100) / 100;
    } else if (rawModelConfidence !== null) {
      uncalibratedFusionScore = rawModelConfidence;
    }

    // -------------------------------------------------------------
    // STRUCTURED HAZARD SEMANTICS (Safety Gate Requirement 2)
    // -------------------------------------------------------------
    const activeSafetySubcat = (!isHistoricalOrNegated)
      ? (isSafetyCritical(canonicalSubcategory) ? canonicalSubcategory : secondarySubcategories.find(s => isSafetyCritical(s)))
      : null;
    const isSafetyCriticalClass = Boolean(activeSafetySubcat);
    const visualHazardObserved = Boolean(visualEvidence?.cloudVLM?.visualHazardIdentified || visualEvidence?.visualHazardIdentified);
    const textHazardObserved = Boolean(!isHistoricalOrNegated && textualEvidence?.urgencyContext?.evidenceType === 'EXPLICIT_CURRENT_DANGER');

    let hazardDetected = false;
    let hazardType = null;
    let hazardAssessmentStatus = 'NO_HAZARD_DETECTED';
    const hazardEvidence = [];

    const HAZARD_TYPE_MAP = {
      'ROAD-MANH': 'FALL_INTO_OPEN_CAVITY_RISK',
      'SANI-DEAD': 'BIOLOGICAL_CONTAMINATION_RISK',
      'DRAIN-SEWG': 'TOXIC_EFFLUENT_BIOHAZARD',
      'WATR-CONT': 'POTABLE_WATER_CONTAMINATION_RISK',
      'ELEC-WIRE': 'ELECTROCUTION_LIVE_WIRE_RISK',
      'ELEC-POLE': 'STRUCTURAL_COLLAPSE_ELECTRICAL_RISK',
      'ELEC-SPRK': 'ELECTRICAL_FIRE_EXPLOSION_RISK',
      'PUBL-TREE': 'FALLING_TREE_CRUSH_HAZARD',
      'PUBL-STRU': 'STRUCTURAL_COLLAPSE_COLLAPSE_RISK'
    };

    if (isHistoricalOrNegated) {
      hazardDetected = false;
      hazardType = null;
      hazardAssessmentStatus = 'NO_HAZARD_DETECTED';
    } else if (isSafetyCriticalClass) {
      hazardDetected = true;
      hazardType = HAZARD_TYPE_MAP[activeSafetySubcat] || 'SAFETY_CRITICAL_CIVIC_HAZARD';
      hazardAssessmentStatus = isSafetyCritical(canonicalSubcategory)
        ? 'CONFIRMED_HAZARD'
        : 'SUSPECTED_HAZARD';
      hazardEvidence.push(`Authoritative safety-critical canonical taxonomy class: ${activeSafetySubcat}`);
      if (visualHazardObserved) {
        hazardEvidence.push('Direct visual confirmation of physical hazard geometry');
      }
      if (textHazardObserved) {
        hazardEvidence.push(`Citizen reported acute danger: ${textualEvidence?.urgencyContext?.urgencyReason || 'Acute physical threat'}`);
      }
    } else if (visualHazardObserved) {
      hazardDetected = true;
      hazardType = 'OBSERVED_PHYSICAL_OBSTACLE_RISK';
      hazardAssessmentStatus = 'SUSPECTED_HAZARD';
      hazardEvidence.push('Visual model observed hazardous physical features in scene');
    } else if (textHazardObserved) {
      hazardDetected = true;
      hazardType = 'REPORTED_ACUTE_THREAT';
      hazardAssessmentStatus = 'SUSPECTED_HAZARD';
      hazardEvidence.push(`Citizen reported acute danger: ${textualEvidence?.urgencyContext?.urgencyReason || 'Acute physical threat'}`);
    } else if (visualEvidence?.status === 'INSUFFICIENT_EVIDENCE' && textualEvidence?.status === 'INSUFFICIENT_EVIDENCE') {
      hazardDetected = null;
      hazardType = null;
      hazardAssessmentStatus = 'UNASSESSED';
    }

    let visualHazardScore = null;
    if (hazardAssessmentStatus === 'CONFIRMED_HAZARD') {
      visualHazardScore = 90; // Legacy rule-based compatibility tier
    } else if (hazardAssessmentStatus === 'SUSPECTED_HAZARD') {
      visualHazardScore = 75; // Legacy rule-based compatibility tier
    }

    // -------------------------------------------------------------
    // CONTEXT-AWARE URGENCY RESOLUTION (Safety Gate Requirement 3)
    // -------------------------------------------------------------
    let resolvedUrgency = null;
    if (urgencyCtx?.evidenceType === 'NEGATED_DANGER') {
      resolvedUrgency = 'routine';
    } else if (urgencyCtx?.evidenceType === 'HISTORICAL_REFERENCE_ONLY') {
      resolvedUrgency = 'within_3d';
    } else if (isSafetyCriticalClass || urgencyCtx?.evidenceType === 'EXPLICIT_CURRENT_DANGER' || urgencyCtx?.evidenceType === 'ACTIVE_ACCIDENT_RISK') {
      resolvedUrgency = 'immediate';
    } else if (urgencyCtx?.evidenceType === 'LOCATIONAL_ONLY' || urgencyCtx?.evidenceType === 'AMBIGUOUS') {
      resolvedUrgency = 'within_24h';
    } else if (urgencyCtx?.urgencyLevel) {
      resolvedUrgency = urgencyCtx.urgencyLevel;
    }

    // -------------------------------------------------------------
    // DISPATCH & JURISDICTION POLICY (Safety Gate Requirement 1)
    // -------------------------------------------------------------
    const subcatInfo = CANONICAL_SUBCATEGORIES[canonicalSubcategory] || CANONICAL_SUBCATEGORIES['UNKN-GENR'];
    const candidateDepartment = subcatInfo.candidateDepartment || 'Central Triage Desk';

    const isJurisdictionVerified = Boolean(spatialEvidence && spatialEvidence.isJurisdictionVerified);

    let assignedDepartment = 'Central Triage Desk';
    let routingStatus = 'UNVERIFIED_DEFAULT';

    if (decisionState === 'CONFIRMED') {
      if (isJurisdictionVerified) {
        assignedDepartment = candidateDepartment;
        routingStatus = 'VERIFIED_MUNICIPAL_DISPATCH';
      } else {
        assignedDepartment = 'Central Triage Desk';
        routingStatus = 'UNVERIFIED_JURISDICTION_HOLD';
      }
    } else if (decisionState === 'PROVISIONAL') {
      // Strict Policy: Provisional classification CANNOT trigger automatic functional dispatch!
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'PROVISIONAL_INSPECTION_REQUIRED';
    } else if (decisionState === 'MACRO_AGREEMENT_UNRESOLVED') {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'SUB_UNRESOLVED_TRIAGE';
    } else if (decisionState === 'CONFLICTING') {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'MODAL_CONFLICT_TRIAGE';
    } else if (decisionState === 'INSUFFICIENT_EVIDENCE') {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'INSUFFICIENT_EVIDENCE_HOLD';
    } else if (decisionState === 'UNSUPPORTED_CATEGORY') {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'NON_MUNICIPAL_TRIAGE';
    }

    candidateSubcategories = Array.from(candidateMap.entries())
      .map(([id, conf]) => ({ subcategoryId: id, confidence: conf }))
      .sort((a, b) => b.confidence - a.confidence);

    return LateFusionEngine._buildOutput({
      decisionState,
      canonicalSubcategory,
      rawModelConfidence,
      visualRawConfidence,
      textualRawConfidence,
      uncalibratedFusionScore,
      candidateDepartment,
      assignedDepartment,
      routingStatus,
      isJurisdictionVerified,
      hazardDetected,
      hazardType,
      hazardEvidence,
      hazardAssessmentStatus,
      isSafetyCriticalClass,
      visualHazardScore,
      resolvedUrgency,
      urgencyCtx,
      isAmbiguous,
      contradictionDetected,
      contradictionDetails,
      candidateSubcategories,
      secondarySubcategories
    });
  }

  /**
   * Internal helper to build structured fusion result
   * @private
   */
  static _buildOutput({
    decisionState,
    canonicalSubcategory,
    rawModelConfidence,
    visualRawConfidence = null,
    textualRawConfidence = null,
    uncalibratedFusionScore = null,
    candidateDepartment,
    assignedDepartment,
    routingStatus,
    isJurisdictionVerified = false,
    hazardDetected = false,
    hazardType = null,
    hazardEvidence = [],
    hazardAssessmentStatus = 'NO_HAZARD_DETECTED',
    isSafetyCriticalClass = false,
    visualHazardScore = null,
    resolvedUrgency = null,
    urgencyCtx = null,
    isAmbiguous,
    contradictionDetected,
    contradictionDetails,
    candidateSubcategories,
    secondarySubcategories
  }) {
    const macroId = getMacroCategoryForSubcategory(canonicalSubcategory);
    const subcatInfo = CANONICAL_SUBCATEGORIES[canonicalSubcategory] || CANONICAL_SUBCATEGORIES['UNKN-GENR'];

    return {
      contractVersion: '2.0.0',
      decisionState,
      canonicalSubcategory,
      canonicalMacroCategory: macroId,
      subcategoryId: canonicalSubcategory, // Convenient alias
      subcategoryNameEn: subcatInfo.nameEn,
      subcategoryNameMr: subcatInfo.nameMr,
      isSafetyHazard: isSafetyCriticalClass,
      candidateDepartment,
      assignedDepartment,
      routingStatus,
      isJurisdictionVerified,
      legacyCategory: subcatInfo.legacyCategory,

      // Statistical confidence separation (Zero fabrication rule)
      rawModelConfidence,
      visualRawConfidence,
      textualRawConfidence,
      uncalibratedFusionScore,
      calibratedProbability: null, // Strictly null: uncalibrated in Phase 2B

      // Structured Hazard Semantics (Requirement 2)
      hazardDetected,
      hazardType,
      hazardEvidence,
      hazardAssessmentStatus,
      visualHazardScore,
      legacyScoreExplanation: visualHazardScore !== null
        ? 'Rule-based compatibility tier (90=Confirmed Safety Class, 75=Visual Cue); NOT a calibrated probability.'
        : null,

      // Context-Aware Urgency (Requirement 3)
      resolvedUrgency,
      urgencyContext: urgencyCtx || null,

      isAmbiguous,
      contradictionDetected,
      contradictionDetails,
      candidateSubcategories,
      secondarySubcategories: [...new Set(secondarySubcategories)]
    };
  }
}
