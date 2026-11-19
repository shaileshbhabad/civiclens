/**
 * CivicLens Deterministic Physical Severity Engine
 * Phase 2C.1 Implementation
 * 
 * Mathematical Formulation:
 *   S_phys = min(100, D_dim + M_mat + H_haz + E_bio)
 * 
 * Invariants:
 * 1. Strict Three-State Null Propagation:
 *    If any applicable component is UNAVAILABLE, S_phys = null, status = 'PARTIAL_ASSESSMENT'
 *    (or 'UNAVAILABLE' if all unassessed), derivedLegacySeverity = null.
 * 2. Non-Fabrication:
 *    Never substitute zero for unassessed/unavailable evidence.
 * 3. Dedicated Physical Limits:
 *    A photograph CANNOT establish electrical voltage, live current, or internal structural stability.
 *    AI agreement NEVER becomes FIELD_CONFIRMED.
 *    Microbial pathogens and chemical toxicity require laboratory-only verification.
 * 
 * Contract Version: 2.3.4
 */

import {
  isValidSubcategory,
  getMacroCategoryForSubcategory,
  getSubcategory
} from '../../taxonomy/canonicalTaxonomy.js';
import { ContextualScaleEstimator } from './contextualScaleEstimator.js';

export const ENGINE_VERSION = '2.3.4';
export const CONTRACT_VERSION = '2.3.4';
export const FORMULA_APPLIED = 'S_phys = min(100, D_dim + M_mat + H_haz + E_bio)';

// Degradation Tiers & Point Values (M_mat in [0, 20])
export const MATERIAL_DEGRADATION_TIERS = Object.freeze({
  STRUCTURAL_COLLAPSE: { level: 'STRUCTURAL_COLLAPSE', points: 20, description: 'Collapsed slab, complete breakthrough, fallen wall/pole' },
  FRACTURED_SUBBASE: { level: 'FRACTURED_SUBBASE', points: 12, description: 'Severed wearing course, exposed coarse aggregate, cracked joint' },
  SURFACE_WEAR: { level: 'SURFACE_WEAR', points: 5, description: 'Surface abrasion, hairline cracks, shallow wear, surface rust' },
  NONE_INTACT: { level: 'NONE_INTACT', points: 0, description: 'Asset material continuous and structurally undamaged' },
  UNASSESSED: { level: 'UNASSESSED', points: null, description: 'Obscured or imagery unavailable' }
});

// Hazard Tiers & Point Values (H_haz in [0, 25])
export const IMMEDIATE_HAZARD_TIERS = Object.freeze({
  ACUTE_LETHAL_RISK: { level: 'ACUTE_LETHAL_RISK', points: 25, description: 'Open cavity, exposed wire on street, active sparking, unstable pole' },
  CARRIAGEWAY_COLLISION: { level: 'CARRIAGEWAY_COLLISION', points: 18, description: 'Pothole lip in vehicle lane, fallen tree in lane, blocked sign' },
  PEDESTRIAN_TRIP_SKID: { level: 'PEDESTRIAN_TRIP_SKID', points: 10, description: 'Displaced paver block, missing gully grating on footpath, unlit dark stairs' },
  NEGLIGIBLE_HAZARD: { level: 'NEGLIGIBLE_HAZARD', points: 0, description: 'Nuisance defect with zero acute collision or kinetic injury risk' },
  UNASSESSED: { level: 'UNASSESSED', points: null, description: 'Modality failed or ambiguous geometry' }
});

// Biohazard Tiers & Point Values (E_bio in [0, 15])
export const BIOHAZARD_TIERS = Object.freeze({
  TOXIC_EFFLUENT_VECTOR: { level: 'TOXIC_EFFLUENT_VECTOR', points: 15, description: 'Surface sewage overflow, dead carcass, tap water sludge' },
  ORGANIC_DECAY_VECTOR: { level: 'ORGANIC_DECAY_VECTOR', points: 8, description: 'Rotting wet waste, stagnant standing greywater with insect swarms' },
  INERT_NON_BIOLOGICAL: { level: 'INERT_NON_BIOLOGICAL', points: 0, description: 'Inert debris, dry plastic, pothole cavity, clean water burst' },
  UNASSESSED: { level: 'UNASSESSED', points: null, description: 'Potential contamination issue with unobservable liquid conditions' }
});

export class PhysicalSeverityEngine {
  /**
   * Evaluate deterministic physical severity from structured evidence or explicit fixtures.
   * 
   * @param {Object} input
   * @param {string} [input.canonicalSubcategory]
   * @param {Object} [input.evidence] - Full EvidenceRepresentation from Phase 2B
   * @param {Object} [input.visualEvidence]
   * @param {Object} [input.textualEvidence]
   * @param {Object} [input.classification]
   * @param {Object} [input.defectDimensions] - Explicit override or fixture
   * @param {Object} [input.materialDegradation] - Explicit override or fixture
   * @param {Object} [input.immediateHazard] - Explicit override or fixture
   * @param {Object} [input.biologicalContamination] - Explicit override or fixture
   * @param {boolean} [input.hasPhysicalContainer] - Relevant for CAT-SANI
   * @returns {Object} Complete PhysicalSeverityAssessment (Contract 2.3.4)
   */
  static evaluate(input = {}) {
    // 1. Resolve Canonical Subcategory & Macro Category
    let subcategoryId = input.canonicalSubcategory ||
      input.classification?.canonicalSubcategory ||
      input.evidence?.visualEvidence?.primarySubcategory ||
      input.evidence?.textualEvidence?.primarySubcategory ||
      'UNKN-GENR';

    if (!isValidSubcategory(subcategoryId)) {
      subcategoryId = 'UNKN-GENR';
    }

    const macroCategoryId = getMacroCategoryForSubcategory(subcategoryId);

    // Extract modalities
    const visualEvidence = input.visualEvidence || input.evidence?.visualEvidence || null;
    const textualEvidence = input.textualEvidence || input.evidence?.textualEvidence || null;

    // 2. Component 1: Defect Dimensions (D_dim in [0, 40])
    const d_dim = this._evaluateDimensions({
      directInput: input.defectDimensions,
      visualEvidence,
      textualEvidence,
      subcategoryId,
      macroCategoryId
    });

    // 3. Component 2: Material Degradation (M_mat in [0, 20])
    const m_mat = this._evaluateMaterial({
      directInput: input.materialDegradation,
      visualEvidence,
      textualEvidence,
      subcategoryId,
      macroCategoryId,
      hasPhysicalContainer: input.hasPhysicalContainer
    });

    // 4. Component 3: Immediate Physical Hazard (H_haz in [0, 25])
    const h_haz = this._evaluateHazard({
      directInput: input.immediateHazard,
      visualEvidence,
      textualEvidence,
      classification: input.classification,
      subcategoryId,
      macroCategoryId
    });

    // 5. Component 4: Biological Contamination (E_bio in [0, 15])
    const e_bio = this._evaluateBiohazard({
      directInput: input.biologicalContamination,
      visualEvidence,
      textualEvidence,
      subcategoryId,
      macroCategoryId
    });

    // 6. Three-State Component Hygiene & Strict Null Propagation
    const componentEntries = [
      { key: 'defectDimensions', comp: d_dim },
      { key: 'materialDegradation', comp: m_mat },
      { key: 'immediateHazard', comp: h_haz },
      { key: 'biologicalContamination', comp: e_bio }
    ];

    const missingComponents = [];
    let calculatedCount = 0;

    for (const { key, comp } of componentEntries) {
      if (comp.status === 'UNAVAILABLE') {
        missingComponents.push(key);
      } else if (comp.status === 'CALCULATED') {
        calculatedCount++;
      }
    }

    let finalScore = null;
    let overallStatus = 'UNAVAILABLE';
    let derivedLegacySeverity = null;
    let estimatedInterval = null;

    if (missingComponents.length === 0) {
      // ALL applicable components are CALCULATED or NOT_APPLICABLE
      const rawSum = (d_dim.score || 0) + (m_mat.score || 0) + (h_haz.score || 0) + (e_bio.score || 0);
      finalScore = Math.min(100, Math.max(0, rawSum));
      overallStatus = 'CALCULATED';

      // Quantized Legacy Severity Mapping
      if (finalScore >= 80) {
        derivedLegacySeverity = 'critical';
      } else if (finalScore >= 60) {
        derivedLegacySeverity = 'high';
      } else if (finalScore >= 35) {
        derivedLegacySeverity = 'medium';
      } else {
        derivedLegacySeverity = 'low';
      }
    } else {
      // At least one applicable component is UNAVAILABLE
      overallStatus = calculatedCount > 0 ? 'PARTIAL_ASSESSMENT' : 'UNAVAILABLE';
      finalScore = null; // STRICT INVARIANT: Never calculate partial scalar score
      derivedLegacySeverity = null; // STRICT INVARIANT: Never synthesize legacy string when score is null

      // Emitted bounded interval [S_phys,min, S_phys,max] for human supervisor guidance only
      let minSum = 0;
      let maxSum = 0;

      for (const { key, comp } of componentEntries) {
        if (comp.status === 'CALCULATED') {
          minSum += (comp.score || 0);
          maxSum += (comp.score || 0);
        } else if (comp.status === 'NOT_APPLICABLE') {
          // Contributes 0 to both
        } else {
          // UNAVAILABLE component adds max theoretical points to upper bound
          if (key === 'defectDimensions') maxSum += (macroCategoryId === 'CAT-ELEC' ? 30 : 40);
          else if (key === 'materialDegradation') maxSum += 20;
          else if (key === 'immediateHazard') maxSum += 25;
          else if (key === 'biologicalContamination') maxSum += 15;
        }
      }

      estimatedInterval = {
        min: Math.min(100, Math.max(0, minSum)),
        max: Math.min(100, Math.max(0, maxSum))
      };
    }

    // Provenance & Metric Lab Requirement
    const isMetricLabRequired = Boolean(
      e_bio.biohazardLevel === 'TOXIC_EFFLUENT_VECTOR' ||
      h_haz.hazardLevel === 'ACUTE_LETHAL_RISK' ||
      m_mat.degradationLevel === 'STRUCTURAL_COLLAPSE'
    );

    return {
      contractVersion: CONTRACT_VERSION,
      status: overallStatus,
      score: finalScore,
      breakdown: {
        defectDimensions: {
          status: d_dim.status,
          score: d_dim.score,
          scaleTier: d_dim.scaleTier,
          anchorType: d_dim.anchorType,
          relativeRatio: d_dim.relativeRatio,
          evidenceSource: d_dim.evidenceSource || 'NONE',
          rationale: d_dim.rationale || null,
          limitations: d_dim.limitations || null
        },
        materialDegradation: {
          status: m_mat.status,
          score: m_mat.score,
          degradationLevel: m_mat.degradationLevel,
          evidenceSource: m_mat.evidenceSource || 'NONE',
          rationale: m_mat.rationale || null,
          limitations: m_mat.limitations || null
        },
        immediateHazard: {
          status: h_haz.status,
          score: h_haz.score,
          hazardLevel: h_haz.hazardLevel,
          evidenceSource: h_haz.evidenceSource || 'NONE',
          rationale: h_haz.rationale || null,
          limitation: h_haz.limitation || null
        },
        biologicalContamination: {
          status: e_bio.status,
          score: e_bio.score,
          biohazardLevel: e_bio.biohazardLevel,
          evidenceSource: e_bio.evidenceSource || 'NONE',
          rationale: e_bio.rationale || null,
          limitation: e_bio.limitation || null
        }
      },
      derivedLegacySeverity,
      estimatedInterval, // Bounded interval emitted for human guidance during partial assessment
      provenance: {
        engineVersion: ENGINE_VERSION,
        formulaApplied: FORMULA_APPLIED,
        evaluatedAt: new Date().toISOString(),
        missingComponents,
        isMetricLabRequired,
        assessmentType: (input.isFieldVerified || input.evidenceSource === 'FIELD_VERIFIED') ? 'FIELD_VERIFIED' : 'AI_SUPPORTED_ESTIMATE',
        calibratedProbability: null,
        ordinalNatureNotice: 'Visual severity scores represent uncertain, ordinal AI observations—not calibrated probabilities, physical metric measurements, or field-verified findings.'
      }
    };
  }

  /**
   * Helper to evaluate from a raw Phase 2B multimodalPipeline output envelope.
   */
  static evaluateFromPhase2B(pipelineOutput) {
    if (!pipelineOutput) {
      return this.evaluate({});
    }

    return this.evaluate({
      canonicalSubcategory: pipelineOutput.classification?.canonicalSubcategory,
      classification: pipelineOutput.classification,
      evidence: pipelineOutput.evidence,
      visualEvidence: pipelineOutput.evidence?.visualEvidence,
      textualEvidence: pipelineOutput.evidence?.textualEvidence
    });
  }

  // ==========================================
  // INTERNAL COMPONENT ESTIMATORS
  // ==========================================

  static _evaluateDimensions({ directInput, visualEvidence, textualEvidence, subcategoryId, macroCategoryId }) {
    return ContextualScaleEstimator.estimate({
      visualEvidence,
      textualEvidence,
      subcategory: subcategoryId,
      macroCategory: macroCategoryId,
      directInput
    });
  }

  static _evaluateMaterial({ directInput, visualEvidence, textualEvidence, subcategoryId, macroCategoryId, hasPhysicalContainer }) {
    // 1. Direct synthetic / unit test override
    if (directInput && typeof directInput === 'object') {
      const evidenceSource = directInput.evidenceSource || 'DIRECT_INPUT';
      const limitations = evidenceSource === 'FIELD_VERIFIED'
        ? 'Field-verified material degradation by municipal inspector.'
        : 'Direct synthetic input; requires field physical verification.';

      if (directInput.status === 'NOT_APPLICABLE') {
        return {
          status: 'NOT_APPLICABLE',
          score: 0,
          degradationLevel: directInput.degradationLevel || 'NONE_INTACT',
          evidenceSource,
          rationale: directInput.rationale || 'Material degradation is NOT_APPLICABLE for this asset configuration.',
          limitations
        };
      }
      if (directInput.status === 'UNAVAILABLE' || directInput.degradationLevel === 'UNASSESSED' || directInput.score === null) {
        return {
          status: 'UNAVAILABLE',
          score: null,
          degradationLevel: 'UNASSESSED',
          evidenceSource,
          rationale: directInput.rationale || 'Material degradation unobservable / unavailable.',
          limitations
        };
      }

      let level = directInput.degradationLevel;
      if (!level && typeof directInput.score === 'number') {
        if (directInput.score >= 20) level = 'STRUCTURAL_COLLAPSE';
        else if (directInput.score >= 12) level = 'FRACTURED_SUBBASE';
        else if (directInput.score >= 5) level = 'SURFACE_WEAR';
        else level = 'NONE_INTACT';
      }

      let points = (typeof directInput.score === 'number')
        ? Math.max(0, Math.min(20, directInput.score))
        : (MATERIAL_DEGRADATION_TIERS[level]?.points ?? null);

      return {
        status: points !== null ? 'CALCULATED' : 'UNAVAILABLE',
        score: points,
        degradationLevel: level || 'NONE_INTACT',
        evidenceSource,
        rationale: directInput.rationale || `Explicit material degradation: ${level}`,
        limitations: directInput.limitations || limitations
      };
    }

    // 2. Category Rule: Sanitation & Solid Waste (CAT-SANI)
    // Material degradation evaluates container asset integrity (dumper bin, waste receptacle).
    // If loose waste on open street without container, Material Degradation is NOT_APPLICABLE (0 pts).
    if (macroCategoryId === 'CAT-SANI') {
      const isContainerInvolved = hasPhysicalContainer === true ||
        subcategoryId === 'SANI-OVRF' ||
        Boolean(visualEvidence?.cloudVLM?.rawObservations?.toLowerCase().includes('bin') ||
                visualEvidence?.cloudVLM?.rawObservations?.toLowerCase().includes('container'));

      if (!isContainerInvolved) {
        return {
          status: 'NOT_APPLICABLE',
          score: 0,
          degradationLevel: 'NONE_INTACT',
          evidenceSource: 'CATEGORY_CONTAINER_RULE',
          rationale: 'Loose waste accumulation on ground; physical container asset degradation is NOT_APPLICABLE.',
          limitations: 'Sanitation container integrity rule.'
        };
      }
    }

    // 3. Usability check
    const isImageUsable = Boolean(
      visualEvidence &&
      visualEvidence.status !== 'NOT_APPLICABLE' &&
      visualEvidence.status !== 'INSUFFICIENT_EVIDENCE' &&
      visualEvidence.status !== 'FAILED' &&
      visualEvidence.imageQuality?.isUsable !== false &&
      !visualEvidence.imageQuality?.flags?.includes('IMAGE_BLURRY') &&
      !visualEvidence.imageQuality?.flags?.includes('IMAGE_PITCH_BLACK') &&
      !visualEvidence.imageQuality?.flags?.includes('IMAGE_CORRUPT')
    );

    if (!isImageUsable) {
      return {
        status: 'UNAVAILABLE',
        score: null,
        degradationLevel: 'UNASSESSED',
        evidenceSource: 'NONE',
        rationale: 'Imagery unavailable, blurry, or defect surface obscured; material degradation cannot be observed.',
        limitations: 'Material degradation requires clear visual inspection or physical testing.'
      };
    }

    // 4. Inspect visual evidence tokens and observations exclusively (Never citizen text)
    const cloudVLM = visualEvidence.cloudVLM || {};
    const visObs = `${cloudVLM.rawObservations || ''} ${cloudVLM.surfaceMaterial || ''} ${(cloudVLM.detectedObjects || []).join(' ')}`.toLowerCase();

    // Structural Collapse keywords
    if (visObs.includes('collapse') || visObs.includes('cave-in') || visObs.includes('breakthrough') || visObs.includes('fallen wall') || visObs.includes('severed pole') || visObs.includes('caved in') || visObs.includes('structural collapse')) {
      return {
        status: 'CALCULATED',
        score: 20,
        degradationLevel: 'STRUCTURAL_COLLAPSE',
        evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
        rationale: 'Observed complete structural failure or breakthrough of infrastructure element in visual imagery.',
        limitations: 'AI visual observation only; structural load capacity requires engineering field testing.'
      };
    }

    // Fractured Subbase keywords (Observed wearing course fracture or exposed subbase)
    if (visObs.includes('fractured') || visObs.includes('coarse aggregate') || visObs.includes('subbase') || visObs.includes('broken slab') || visObs.includes('deep pothole') || visObs.includes('asphalt severed') || visObs.includes('cracked joint') || visObs.includes('burst pipe') || visObs.includes('pothole cavity') || visObs.includes('crater')) {
      return {
        status: 'CALCULATED',
        score: 12,
        degradationLevel: 'FRACTURED_SUBBASE',
        evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
        rationale: 'Wearing course fractured with exposed subbase, coarse aggregate, or cavity observed in visual imagery.',
        limitations: 'AI visual observation only; subgrade compaction requires destructive core testing.'
      };
    }

    // Surface Wear keywords
    if (visObs.includes('alligator') || visObs.includes('hairline') || visObs.includes('surface crack') || visObs.includes('abrasion') || visObs.includes('weathered') || visObs.includes('shallow') || visObs.includes('rust')) {
      return {
        status: 'CALCULATED',
        score: 5,
        degradationLevel: 'SURFACE_WEAR',
        evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
        rationale: 'Superficial wearing course abrasion, surface rust, or fine hairline cracking observed in visual imagery.',
        limitations: 'AI visual observation only.'
      };
    }

    return {
      status: 'CALCULATED',
      score: 0,
      degradationLevel: 'NONE_INTACT',
      evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
      rationale: 'No observable material degradation; underlying asset appears structurally undamaged in imagery.',
      limitations: 'Visual surface inspection confirms absence of overt structural failure.'
    };
  }

  static _evaluateHazard({ directInput, visualEvidence, textualEvidence, classification, subcategoryId, macroCategoryId }) {
    // 1. Direct synthetic / unit test override
    if (directInput && typeof directInput === 'object') {
      const evidenceSource = directInput.evidenceSource || 'DIRECT_INPUT';
      const defaultLimitation = evidenceSource === 'FIELD_VERIFIED'
        ? 'Field-verified kinetic hazard inspection by municipal authority.'
        : 'Direct synthetic input; requires field physical verification.';

      if (directInput.status === 'NOT_APPLICABLE') {
        return {
          status: 'NOT_APPLICABLE',
          score: 0,
          hazardLevel: directInput.hazardLevel || 'NEGLIGIBLE_HAZARD',
          evidenceSource,
          rationale: directInput.rationale || 'Immediate kinetic hazard is NOT_APPLICABLE.',
          limitation: directInput.limitation || 'No kinetic hazard mechanism applies to this civic condition.'
        };
      }
      if (directInput.status === 'UNAVAILABLE' || directInput.hazardLevel === 'UNASSESSED' || directInput.score === null) {
        return {
          status: 'UNAVAILABLE',
          score: null,
          hazardLevel: 'UNASSESSED',
          evidenceSource,
          rationale: directInput.rationale || 'Immediate hazard unassessed / unavailable.',
          limitation: directInput.limitation || 'Kinetic threat geometry cannot be evaluated without clear imagery or field inspection.'
        };
      }

      let level = directInput.hazardLevel;
      if (!level && typeof directInput.score === 'number') {
        if (directInput.score >= 25) level = 'ACUTE_LETHAL_RISK';
        else if (directInput.score >= 18) level = 'CARRIAGEWAY_COLLISION';
        else if (directInput.score >= 10) level = 'PEDESTRIAN_TRIP_SKID';
        else level = 'NEGLIGIBLE_HAZARD';
      }

      let points = (typeof directInput.score === 'number')
        ? Math.max(0, Math.min(25, directInput.score))
        : (IMMEDIATE_HAZARD_TIERS[level]?.points ?? null);

      return {
        status: points !== null ? (points === 0 ? 'NOT_APPLICABLE' : 'CALCULATED') : 'UNAVAILABLE',
        score: points,
        hazardLevel: level || 'NEGLIGIBLE_HAZARD',
        evidenceSource,
        rationale: directInput.rationale || `Explicit hazard input: ${level}`,
        limitation: directInput.limitation || (level === 'ACUTE_LETHAL_RISK'
          ? 'AI-supported visual geometry only. A photograph CANNOT establish electrical voltage, live current, or internal structural stability. AI agreement never becomes FIELD_CONFIRMED.'
          : defaultLimitation)
      };
    }

    // 2. Usability check for visual geometry
    const isImageUsable = Boolean(
      visualEvidence &&
      visualEvidence.status !== 'NOT_APPLICABLE' &&
      visualEvidence.status !== 'INSUFFICIENT_EVIDENCE' &&
      visualEvidence.status !== 'FAILED' &&
      visualEvidence.imageQuality?.isUsable !== false &&
      !visualEvidence.imageQuality?.flags?.includes('IMAGE_BLURRY') &&
      !visualEvidence.imageQuality?.flags?.includes('IMAGE_PITCH_BLACK') &&
      !visualEvidence.imageQuality?.flags?.includes('IMAGE_CORRUPT')
    );

    const citizenText = (textualEvidence?.normalizedText || '').toLowerCase();
    const hasCitizenAcuteHazard = citizenText.includes('open manhole') ||
      citizenText.includes('live wire') ||
      citizenText.includes('sparking') ||
      citizenText.includes('exposed wire') ||
      citizenText.includes('electric shock');

    // If image is missing/unusable, we cannot evaluate visual geometry of kinetic threat
    if (!isImageUsable) {
      if (hasCitizenAcuteHazard) {
        return {
          status: 'UNAVAILABLE',
          score: null,
          hazardLevel: 'UNASSESSED',
          evidenceSource: 'CITIZEN_REPORTED_TEXT',
          rationale: 'Citizen text reports acute hazard condition, but visual imagery is unavailable to corroborate physical threat geometry. Preserved as UNAVAILABLE pending field inspection.',
          limitation: 'Citizen-reported text triggers human inspection triage, but cannot independently establish verified physical hazard geometry.'
        };
      }

      // Check if the issue is inherently non-hazardous
      if (subcategoryId === 'SANI-GARB' || subcategoryId === 'PUBL-PROP' || subcategoryId === 'WATR-PTAP') {
        return {
          status: 'NOT_APPLICABLE',
          score: 0,
          hazardLevel: 'NEGLIGIBLE_HAZARD',
          evidenceSource: 'CATEGORY_APPLICABILITY_RULE',
          rationale: 'Non-hazardous issue type presents negligible kinetic collision or fall threat.',
          limitation: 'Issue type confirmed non-hazardous; no kinetic threat geometry.'
        };
      }

      return {
        status: 'UNAVAILABLE',
        score: null,
        hazardLevel: 'UNASSESSED',
        evidenceSource: 'NONE',
        rationale: 'Imagery unavailable; physical kinetic hazard geometry cannot be visually verified.',
        limitation: 'Kinetic threat geometry cannot be evaluated without clear imagery or field inspection.'
      };
    }

    // 3. Inspect visual evidence tokens exclusively (Never citizen text or category labels alone)
    const cloudVLM = visualEvidence.cloudVLM || {};
    const visObs = `${cloudVLM.rawObservations || ''} ${(cloudVLM.detectedObjects || []).join(' ')}`.toLowerCase();
    const visHazardFlag = Boolean(cloudVLM.visualHazardIdentified || visualEvidence.visualHazardIdentified);

    // 3A. Acute Lethal Risk Triggers (MUST be observed in visual imagery)
    const hasVisualAcuteHazard = (
      visObs.includes('open manhole') ||
      visObs.includes('live wire') ||
      visObs.includes('sparking') ||
      visObs.includes('exposed wire') ||
      visObs.includes('exposed cable') ||
      visObs.includes('electric shock') ||
      visObs.includes('unbarricaded opening') ||
      visObs.includes('unstable pole') ||
      visObs.includes('severed pole') ||
      visObs.includes('structural collapse') ||
      visObs.includes('cavity opening') ||
      (visHazardFlag && (visObs.includes('wire') || visObs.includes('electric') || visObs.includes('pole') || visObs.includes('manhole')))
    );

    if (hasVisualAcuteHazard) {
      return {
        status: 'CALCULATED',
        score: 25,
        hazardLevel: 'ACUTE_LETHAL_RISK',
        evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
        rationale: 'Observable threat geometry in visual imagery indicates acute lethal or severe trauma hazard (unbarricaded opening, electrical conductor, or unstable structure).',
        limitation: 'AI-supported visual geometry only. A photograph CANNOT establish electrical voltage, live current, or internal structural stability. AI agreement never becomes FIELD_CONFIRMED.'
      };
    }

    // 3B. Carriageway Collision Triggers (MUST be observed in visual imagery)
    const hasVisualCarriagewayHazard = (
      visObs.includes('traffic lane') ||
      visObs.includes('carriageway') ||
      visObs.includes('active lane') ||
      visObs.includes('fallen tree') ||
      visObs.includes('vehicle damage') ||
      visObs.includes('crater in lane') ||
      visObs.includes('road obstacle')
    );

    if (hasVisualCarriagewayHazard) {
      return {
        status: 'CALCULATED',
        score: 18,
        hazardLevel: 'CARRIAGEWAY_COLLISION',
        evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
        rationale: 'Defect lip or obstacle observed in active carriageway vehicle lane presenting collision or vehicular damage risk.',
        limitation: 'AI-supported visual observation of obstacle in vehicle lane; requires field confirmation of traffic impact and speed limits.'
      };
    }

    // 3C. Pedestrian Trip / Skid Triggers (MUST be observed in visual imagery)
    const hasVisualPedestrianHazard = (
      visObs.includes('footpath') ||
      visObs.includes('walkway') ||
      visObs.includes('sidewalk') ||
      visObs.includes('paver block') ||
      visObs.includes('pedestrian') ||
      visObs.includes('missing grating') ||
      visObs.includes('dark street') ||
      visObs.includes('unlit')
    );

    if (hasVisualPedestrianHazard) {
      return {
        status: 'CALCULATED',
        score: 10,
        hazardLevel: 'PEDESTRIAN_TRIP_SKID',
        evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
        rationale: 'Walkway or pedestrian zone irregularity observed in imagery presenting trip, fall, or slip hazard.',
        limitation: 'AI-supported visual observation of walkway defect; surface friction and structural stability unmeasured.'
      };
    }

    // 3D. Citizen Text Reports Acute Hazard, but Visual Evidence Does NOT Corroborate
    if (hasCitizenAcuteHazard) {
      return {
        status: 'UNAVAILABLE',
        score: null,
        hazardLevel: 'UNASSESSED',
        evidenceSource: 'CITIZEN_REPORTED_TEXT',
        rationale: 'Citizen text reports acute hazard condition, but visual imagery does not independently corroborate observable hazard geometry. Preserved as UNAVAILABLE pending field inspection.',
        limitation: 'Citizen-reported text triggers human inspection triage, but cannot independently establish verified physical hazard geometry.'
      };
    }

    // 3E. Negligible kinetic hazard
    return {
      status: 'NOT_APPLICABLE',
      score: 0,
      hazardLevel: 'NEGLIGIBLE_HAZARD',
      evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
      rationale: 'Nuisance civic defect with negligible kinetic collision or acute trauma threat.',
      limitation: 'Visual geometry indicates absence of kinetic vehicular collision or acute pedestrian fall threat.'
    };
  }

  static _evaluateBiohazard({ directInput, visualEvidence, textualEvidence, subcategoryId, macroCategoryId }) {
    // 1. Direct synthetic / unit test override
    if (directInput && typeof directInput === 'object') {
      if (directInput.status === 'NOT_APPLICABLE') {
        return {
          status: 'NOT_APPLICABLE',
          score: 0,
          biohazardLevel: directInput.biohazardLevel || 'INERT_NON_BIOLOGICAL',
          evidenceSource: directInput.evidenceSource || 'DIRECT_INPUT',
          rationale: directInput.rationale || 'Biohazard risk is NOT_APPLICABLE.',
          limitation: directInput.limitation || 'Physical category confirms absence of biological vectors.'
        };
      }
      if (directInput.status === 'UNAVAILABLE' || directInput.biohazardLevel === 'UNASSESSED' || directInput.score === null) {
        return {
          status: 'UNAVAILABLE',
          score: null,
          biohazardLevel: 'UNASSESSED',
          evidenceSource: directInput.evidenceSource || 'DIRECT_INPUT',
          rationale: directInput.rationale || 'Biohazard risk unassessed / unavailable.',
          limitation: directInput.limitation || 'Biological pathogen status cannot be determined without usable imagery or laboratory culture testing.'
        };
      }

      let level = directInput.biohazardLevel;
      if (!level && typeof directInput.score === 'number') {
        if (directInput.score >= 15) level = 'TOXIC_EFFLUENT_VECTOR';
        else if (directInput.score >= 8) level = 'ORGANIC_DECAY_VECTOR';
        else level = 'INERT_NON_BIOLOGICAL';
      }

      let points = (typeof directInput.score === 'number')
        ? Math.max(0, Math.min(15, directInput.score))
        : (BIOHAZARD_TIERS[level]?.points ?? null);

      return {
        status: points !== null ? (points === 0 ? 'NOT_APPLICABLE' : 'CALCULATED') : 'UNAVAILABLE',
        score: points,
        biohazardLevel: level || 'INERT_NON_BIOLOGICAL',
        evidenceSource: directInput.evidenceSource || 'DIRECT_INPUT',
        rationale: directInput.rationale || `Explicit biohazard input: ${level}`,
        limitation: directInput.limitation || (level === 'TOXIC_EFFLUENT_VECTOR'
          ? 'Visual observation only. Chemical toxicity and microbial pathogen testing (e.g. coliform/E. coli counts) require laboratory-only verification.'
          : (level === 'ORGANIC_DECAY_VECTOR'
              ? 'Visual observation of decomposition vectors only. Pathogen concentrations require laboratory testing.'
              : (level === 'INERT_NON_BIOLOGICAL'
                  ? 'Physical material verified as non-biological; absence of biological contamination vectors confirmed.'
                  : 'Direct synthetic input; requires field physical verification.')))
      };
    }

    // 2. Strict Category Applicability Rule for verified non-biological categories:
    // CAT-ROADS, CAT-ELEC, and CAT-PUBL are physical infrastructure; biohazard is strictly NOT_APPLICABLE.
    if (macroCategoryId === 'CAT-ROADS' || macroCategoryId === 'CAT-ELEC' || macroCategoryId === 'CAT-PUBL') {
      return {
        status: 'NOT_APPLICABLE',
        score: 0,
        biohazardLevel: 'INERT_NON_BIOLOGICAL',
        evidenceSource: 'CATEGORY_APPLICABILITY_RULE',
        rationale: `Macro category ${macroCategoryId} is non-biological physical infrastructure; biohazard is NOT_APPLICABLE.`,
        limitation: 'Physical infrastructure category confirms complete absence of biological contamination vectors.'
      };
    }

    // Usability check on visual evidence
    const isImageUsable = Boolean(
      visualEvidence &&
      visualEvidence.status !== 'NOT_APPLICABLE' &&
      visualEvidence.status !== 'INSUFFICIENT_EVIDENCE' &&
      visualEvidence.status !== 'FAILED' &&
      visualEvidence.imageQuality?.isUsable !== false &&
      !visualEvidence.imageQuality?.flags?.includes('IMAGE_BLURRY') &&
      !visualEvidence.imageQuality?.flags?.includes('IMAGE_PITCH_BLACK') &&
      !visualEvidence.imageQuality?.flags?.includes('IMAGE_CORRUPT')
    );

    const cloudVLM = visualEvidence?.cloudVLM || {};
    const visObs = `${cloudVLM.rawObservations || ''} ${(cloudVLM.detectedObjects || []).join(' ')}`.toLowerCase();
    const citizenText = (textualEvidence?.normalizedText || '').toLowerCase();

    // 3. SAFETY GATE: Handle Unknown / Unclassified Category (CAT-UNKN / UNKN-GENR) FIRST!
    // Strict Invariants:
    // - Applied strictly before any keyword-based non-applicability checks.
    // - Citizen-provided text must NEVER independently establish biological safety.
    // - Words like "clean water", "rubble", "dry plastic", "inert", "dry debris" MUST NOT produce NOT_APPLICABLE.
    // - AI visual evidence may support an observable contamination-risk hypothesis (visible sewage or carcass).
    // - Missing or uncorroborated evidence preserves UNAVAILABLE with a null score.
    if (macroCategoryId === 'CAT-UNKN' || subcategoryId === 'UNKN-GENR') {
      // 3A. AI visual evidence may support an observable contamination-risk hypothesis (visible sewage or carcass)
      if (isImageUsable && (
        visObs.includes('sewage') || visObs.includes('blackwater') || visObs.includes('foul odor') ||
        visObs.includes('carcass') || visObs.includes('dead animal') || visObs.includes('dead dog') || visObs.includes('sludge')
      )) {
        return {
          status: 'CALCULATED',
          score: 15,
          biohazardLevel: 'TOXIC_EFFLUENT_VECTOR',
          evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
          rationale: 'AI visual analysis observed visible surface sewage effluent overflow or animal carcass in imagery.',
          limitation: 'AI-supported visual observation only. Chemical toxicity and microbial pathogen testing (e.g. coliform/E. coli counts) require laboratory-only verification.'
        };
      }

      // 3B. AI visual evidence may support organic decay / wet waste
      if (isImageUsable && (
        visObs.includes('wet waste') || visObs.includes('rotting') || visObs.includes('organic waste') ||
        visObs.includes('stagnant') || visObs.includes('flies')
      )) {
        return {
          status: 'CALCULATED',
          score: 8,
          biohazardLevel: 'ORGANIC_DECAY_VECTOR',
          evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
          rationale: 'AI visual analysis observed decomposing organic waste or stagnant standing liquid presenting vector breeding risk.',
          limitation: 'Visual observation only. Pathogen concentrations require laboratory testing.'
        };
      }

      // 3C. Citizen text reports sewage/carcass, but visual evidence does not corroborate (or image is missing/clean)
      if (citizenText.includes('sewage') || citizenText.includes('blackwater') || citizenText.includes('foul odor') ||
          citizenText.includes('carcass') || citizenText.includes('dead animal') || citizenText.includes('dead dog') || citizenText.includes('sludge')) {
        return {
          status: 'UNAVAILABLE',
          score: null,
          biohazardLevel: 'UNASSESSED',
          evidenceSource: 'CITIZEN_REPORTED_TEXT',
          rationale: 'Citizen text reports biological contamination or sewage, but visual imagery does not independently substantiate effluent vectors. Preserved as UNAVAILABLE pending field inspection.',
          limitation: 'Citizen-reported text triggers human inspection triage, but cannot independently establish physical or laboratory contamination.'
        };
      }

      // 3D. All other CAT-UNKN cases:
      // Even if citizen text contains "clean water", "rubble", "dry plastic", "inert", or "dry debris",
      // citizen text alone CANNOT establish biological safety or produce NOT_APPLICABLE (0 pts).
      return {
        status: 'UNAVAILABLE',
        score: null,
        biohazardLevel: 'UNASSESSED',
        evidenceSource: citizenText ? 'CITIZEN_REPORTED_TEXT' : 'NONE',
        rationale: 'Category is unclassified (CAT-UNKN). Citizen description or keyword mentions ("clean water", "rubble", "dry plastic", "inert") cannot independently establish biological safety without verified classification or inspection.',
        limitation: 'Biological safety cannot be inferred from citizen-provided text. Physical pathogen and chemical status remain unassessed.'
      };
    }

    // 4. For Verified Biological Categories (CAT-DRAIN, CAT-SANI, CAT-WATR)
    // 4A. If image is missing or unusable, optical evaluation is impossible
    if (!isImageUsable) {
      return {
        status: 'UNAVAILABLE',
        score: null,
        biohazardLevel: 'UNASSESSED',
        evidenceSource: 'NONE',
        rationale: 'Liquid contamination conditions cannot be visually verified without clear imagery.',
        limitation: 'Biological pathogen status cannot be determined without usable imagery or laboratory culture testing.'
      };
    }

    // 4B. Toxic Effluent / Carcass (DRAIN-SEWG, SANI-DEAD, WATR-CONT, or explicit visual observations)
    if (subcategoryId === 'DRAIN-SEWG' || subcategoryId === 'SANI-DEAD' || subcategoryId === 'WATR-CONT' ||
        visObs.includes('sewage') || visObs.includes('blackwater') || visObs.includes('foul odor') ||
        visObs.includes('carcass') || visObs.includes('dead dog') || visObs.includes('dead animal') || visObs.includes('sludge')) {
      return {
        status: 'CALCULATED',
        score: 15,
        biohazardLevel: 'TOXIC_EFFLUENT_VECTOR',
        evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
        rationale: 'Visible raw sewage effluent overflow, decomposing animal carcass, or severe water contamination vector in imagery.',
        limitation: 'Visual observation only. Chemical toxicity and microbial pathogen testing (e.g. coliform/E. coli counts) require laboratory-only verification.'
      };
    }

    // 4C. Organic Decay / Wet Waste (SANI-OVRF, DRAIN-OVRF, SANI-DUMP, SANI-GARB, or explicit visual observations)
    if (subcategoryId === 'SANI-OVRF' || subcategoryId === 'DRAIN-OVRF' || subcategoryId === 'SANI-DUMP' || subcategoryId === 'SANI-GARB' ||
        visObs.includes('wet waste') || visObs.includes('rotting') || visObs.includes('organic') || visObs.includes('stagnant') || visObs.includes('flies')) {
      return {
        status: 'CALCULATED',
        score: 8,
        biohazardLevel: 'ORGANIC_DECAY_VECTOR',
        evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
        rationale: 'Observable rotting municipal organic waste or stagnant standing liquid presenting vector breeding risk in imagery.',
        limitation: 'Visual observation only. Pathogen concentrations require laboratory testing.'
      };
    }

    // 4D. Dry Construction Debris / Inert Waste (SANI-C&D or visually verified inert material)
    if (subcategoryId === 'SANI-C&D' || visObs.includes('construction debris') || visObs.includes('rubble') || visObs.includes('dry plastic')) {
      return {
        status: 'NOT_APPLICABLE',
        score: 0,
        biohazardLevel: 'INERT_NON_BIOLOGICAL',
        evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
        rationale: 'Physical material in visual scene verified as dry inert debris without organic contamination vectors.',
        limitation: 'Visual observation confirms absence of organic vectors; physical material verified as non-biological.'
      };
    }

    // 4E. Routine municipal asset in biological category with verified clean visual inspection
    return {
      status: 'NOT_APPLICABLE',
      score: 0,
      biohazardLevel: 'INERT_NON_BIOLOGICAL',
      evidenceSource: 'AI_SUPPORTED_VISUAL_OBSERVATION',
      rationale: 'No organic decomposition or sewage effluent vectors detected in visual inspection.',
      limitation: 'Visual inspection confirms absence of overt organic waste or sewage overflow.'
    };
  }
}
