/**
 * CivicLens Contextual Scale Estimator (VLM-Assisted Ordinal Scale Estimation)
 * Phase 2C.1 Physical Severity Engine Component (Version 2.3.4 Corrective Patch)
 * 
 * Capability & Terminology Specification:
 * - Performs VLM-assisted ordinal scale estimation with optional external RVAG ratio input.
 * - Explicitly rejects claims of in-process pixel-level geometric measurement until
 *   computer vision segmentation (e.g. Mask R-CNN or OpenCV contour detection) is integrated.
 * - Externally supplied relativeRatio is treated as an input measurement with explicit provenance,
 *   never as an in-process optical measurement computed by this class.
 * - Enforces strict three-state null semantics: unobserved scale evaluates to UNAVAILABLE (score: null).
 * - Distinguishes positive anchor mentions from negated mentions (e.g. "no tire visible").
 * - Handles model-inferred defect absence (defectDetected === false => NOT_APPLICABLE, score: 0, source: MODEL_INFERRED_ABSENCE).
 * 
 * Contract Version: 2.3.4
 */

export const SCALE_TIERS = Object.freeze({
  EXTENSIVE: { tier: 'EXTENSIVE', points: 40, description: 'Spans >1.0x tire width or >30% lane with anchor; massive visual defect extent' },
  MAJOR: { tier: 'MAJOR', points: 30, description: 'Spans 0.5-1.0x tire width or 2x curb height with anchor; substantial visual defect extent' },
  MODERATE: { tier: 'MODERATE', points: 20, description: 'Spans approximate adult footwear length with anchor; moderate visual defect extent' },
  MINOR: { tier: 'MINOR', points: 10, description: 'Small surface spall, hairline fissure, isolated debris' },
  MICRO: { tier: 'MICRO', points: 3, description: 'Negligible cosmetic surface blemish' },
  NONE_DETECTED: { tier: 'NONE_DETECTED', points: 0, description: 'No civic defect detected' },
  UNASSESSED: { tier: 'UNASSESSED', points: null, description: 'Unobserved or imagery unavailable' }
});

export const ANCHOR_TYPES = Object.freeze(['TIRE', 'CURB', 'FOOTWEAR', 'LANE_MARKING', 'NONE']);

export class ContextualScaleEstimator {
  /**
   * Estimate defect dimension points and scale tier from multimodal evidence.
   * 
   * @param {Object} params
   * @param {Object} [params.visualEvidence]
   * @param {Object} [params.textualEvidence]
   * @param {string} [params.subcategory]
   * @param {string} [params.macroCategory]
   * @param {Object} [params.directInput] - Direct synthetic or explicit input { scaleTier, anchorType, relativeRatio, score }
   * @returns {Object} Three-state defectDimensions component contract
   */
  static estimate({
    visualEvidence = null,
    textualEvidence = null,
    subcategory = null,
    macroCategory = null,
    directInput = null
  } = {}) {
    // 1. Direct synthetic / unit test override
    if (directInput && typeof directInput === 'object') {
      return this._handleDirectInput(directInput, macroCategory);
    }

    // 2. Usability check on visual evidence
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
        scaleTier: 'UNASSESSED',
        anchorType: 'NONE',
        relativeRatio: null,
        evidenceSource: 'NONE',
        rationale: 'Photograph missing, corrupt, blurry (Q_vis < 25), or defect occluded. Optical scale cannot be evaluated.',
        limitations: 'Metric scale requires clear visual imagery with observable reference anchors.'
      };
    }

    // 3. Model-Inferred Defect Absence Check (Statistical AI inference, NOT field verification)
    // If visual evidence indicates defectDetected === false, dimensions are NOT_APPLICABLE (0 pts).
    // Note: An unusable/blurry image does NOT reach here; it was marked UNAVAILABLE above.
    if (visualEvidence.defectDetected === false) {
      return {
        status: 'NOT_APPLICABLE',
        score: 0,
        scaleTier: 'NONE_DETECTED',
        anchorType: 'NONE',
        relativeRatio: null,
        evidenceSource: 'MODEL_INFERRED_ABSENCE',
        rationale: 'Automated AI visual model inferred absence of civic defect (defectDetected === false); physical defect dimensions evaluated as NOT_APPLICABLE.',
        limitations: 'Automated model inference from 2D imagery; not an authoritative municipal field verification or physical ground truth.'
      };
    }

    // 4. Inspect visual evidence for direct RVAG or VLM scale observations
    const cloudVLM = visualEvidence.cloudVLM || {};
    const rvagData = visualEvidence.rvag || {};
    const detectedObjects = Array.isArray(cloudVLM.detectedObjects) ? cloudVLM.detectedObjects : [];
    const rawObs = (cloudVLM.rawObservations || '').toLowerCase();
    const surfaceMat = (cloudVLM.surfaceMaterial || '').toLowerCase();

    // Determine Anchor Type with positive vs negated distinction & contradiction detection
    let detectedAnchor = rvagData.anchorType || 'NONE';
    if (detectedAnchor === 'NONE') {
      detectedAnchor = this._detectAnchor({ detectedObjects, rawObs, surfaceMat });
    }

    // Determine Relative Ratio if provided externally
    let relativeRatio = (typeof rvagData.relativeRatio === 'number' && !isNaN(rvagData.relativeRatio))
      ? rvagData.relativeRatio
      : null;

    // Determine Scale Tier
    let scaleTier = 'UNASSESSED';
    let evidenceSource = 'NONE';

    // A. External RVAG ratio input branch
    if (relativeRatio !== null && detectedAnchor !== 'NONE') {
      evidenceSource = 'EXTERNAL_RVAG_RATIO_INPUT';
      if (detectedAnchor === 'TIRE') {
        if (relativeRatio > 1.0) scaleTier = 'EXTENSIVE';
        else if (relativeRatio >= 0.5) scaleTier = 'MAJOR';
        else if (relativeRatio >= 0.25) scaleTier = 'MODERATE';
        else if (relativeRatio > 0.05) scaleTier = 'MINOR';
        else scaleTier = 'MICRO';
      } else if (detectedAnchor === 'CURB') {
        if (relativeRatio >= 2.0) scaleTier = 'MAJOR';
        else if (relativeRatio >= 1.0) scaleTier = 'MODERATE';
        else scaleTier = 'MINOR';
      } else if (detectedAnchor === 'FOOTWEAR') {
        if (relativeRatio > 1.5) scaleTier = 'MAJOR';
        else if (relativeRatio >= 0.8) scaleTier = 'MODERATE';
        else scaleTier = 'MINOR';
      } else if (detectedAnchor === 'LANE_MARKING') {
        if (relativeRatio >= 0.3) scaleTier = 'EXTENSIVE';
        else if (relativeRatio >= 0.15) scaleTier = 'MAJOR';
        else scaleTier = 'MODERATE';
      }
    }

    // B. VLM structured estimatedPhysicalScale token branch
    if (scaleTier === 'UNASSESSED') {
      const vlmScale = (cloudVLM.estimatedPhysicalScale || visualEvidence.estimatedPhysicalScale || '').toUpperCase();
      if (vlmScale === 'SEVERE' || vlmScale === 'EXTENSIVE') {
        scaleTier = 'EXTENSIVE';
      } else if (vlmScale === 'MAJOR') {
        scaleTier = 'MAJOR';
      } else if (vlmScale === 'MODERATE') {
        scaleTier = 'MODERATE';
      } else if (vlmScale === 'MINOR') {
        scaleTier = 'MINOR';
      } else if (vlmScale === 'MICRO') {
        scaleTier = 'MICRO';
      }

      if (scaleTier !== 'UNASSESSED') {
        evidenceSource = detectedAnchor !== 'NONE'
          ? 'VLM_ANCHORED_ORDINAL_ESTIMATE'
          : 'VLM_UNANCHORED_ORDINAL_ESTIMATE';
      }
    }

    // C. Qualitative visual observation branch (derived exclusively from visual rawObservations, NEVER citizen text)
    if (scaleTier === 'UNASSESSED' && rawObs) {
      if (rawObs.includes('massive crater') || rawObs.includes('huge crater') || rawObs.includes('spans entire lane') || rawObs.includes('deep trench') || rawObs.includes('very large pothole')) {
        scaleTier = 'EXTENSIVE';
        evidenceSource = detectedAnchor !== 'NONE' ? 'VLM_ANCHORED_ORDINAL_ESTIMATE' : 'VLM_UNANCHORED_ORDINAL_ESTIMATE';
      } else if (rawObs.includes('large pothole') || rawObs.includes('wide crater') || rawObs.includes('deep pothole') || rawObs.includes('big crater')) {
        scaleTier = 'MAJOR';
        evidenceSource = detectedAnchor !== 'NONE' ? 'VLM_ANCHORED_ORDINAL_ESTIMATE' : 'VLM_UNANCHORED_ORDINAL_ESTIMATE';
      } else if (rawObs.includes('moderate size') || rawObs.includes('regular pothole') || rawObs.includes('footwear size')) {
        scaleTier = 'MODERATE';
        evidenceSource = detectedAnchor !== 'NONE' ? 'VLM_ANCHORED_ORDINAL_ESTIMATE' : 'VLM_UNANCHORED_ORDINAL_ESTIMATE';
      } else if (rawObs.includes('small crack') || rawObs.includes('hairline') || rawObs.includes('minor surface crack') || rawObs.includes('superficial')) {
        scaleTier = 'MINOR';
        evidenceSource = detectedAnchor !== 'NONE' ? 'VLM_ANCHORED_ORDINAL_ESTIMATE' : 'VLM_UNANCHORED_ORDINAL_ESTIMATE';
      }
    }

    // D. Strict Invariant: No Unsupported Default Scale Fallback!
    // If defect is detected but lacks a valid relative ratio, VLM scale tier, or visual scale cues,
    // optical scale cannot be established and MUST remain UNAVAILABLE.
    // Citizen text alone CANNOT manufacture visual scale evidence.
    if (scaleTier === 'UNASSESSED') {
      return {
        status: 'UNAVAILABLE',
        score: null,
        scaleTier: 'UNASSESSED',
        anchorType: detectedAnchor,
        relativeRatio: null,
        evidenceSource: 'INSUFFICIENT_SCALE_EVIDENCE',
        rationale: 'Defect detected in visual scene, but optical perspective lacks measurable scale references or contextual anchor ratios; optical scale cannot be established from available visual evidence.',
        limitations: 'Optical scale determination requires observable physical reference anchors or explicit scale metrics; citizen text cannot manufacture visual scale.'
      };
    }

    let points = SCALE_TIERS[scaleTier]?.points ?? null;

    // Apply category-specific research caps (e.g. CAT-ELEC cap is 30 points)
    if (macroCategory === 'CAT-ELEC' && typeof points === 'number' && points > 30) {
      points = 30;
    }

    let rationale = '';
    let limitations = '';

    if (evidenceSource === 'EXTERNAL_RVAG_RATIO_INPUT') {
      rationale = `Visual scale evaluated as ${scaleTier} (${points} pts) using anchor ${detectedAnchor} (relative ratio: ${relativeRatio}).`;
      limitations = `Estimated relative to visual anchor (${detectedAnchor}); not a calibrated laser or metric ground-truth measurement. Requires field physical verification.`;
    } else if (evidenceSource === 'VLM_ANCHORED_ORDINAL_ESTIMATE') {
      rationale = `Visual scale evaluated as ordinal tier ${scaleTier} (${points} pts) with contextual visual anchor ${detectedAnchor}.`;
      limitations = `Estimated via visual perspective bounding against anchor (${detectedAnchor}); no calibrated laser tape distance or pixel segmentation available.`;
    } else if (evidenceSource === 'VLM_UNANCHORED_ORDINAL_ESTIMATE') {
      rationale = `Visual scale evaluated as ordinal tier ${scaleTier} (${points} pts) based on unanchored VLM visual observation; no physical scale anchor was identified in the scene.`;
      limitations = 'Unanchored qualitative visual estimate only. Without a verified physical scale reference or metric fiducial in the frame, optical dimensions cannot be measured or calibrated to physical units.';
    } else {
      rationale = `Visual scale evaluated as ${scaleTier} (${points} pts) (evidence: ${evidenceSource}).`;
      limitations = 'Estimated via visual perspective bounding; no calibrated laser tape distance available.';
    }

    if (macroCategory === 'CAT-WATR') {
      rationale += ' Evaluating visible surface puddle spread, not fluid flow rate.';
    }

    return {
      status: points !== null ? 'CALCULATED' : 'UNAVAILABLE',
      score: points,
      scaleTier,
      anchorType: detectedAnchor,
      relativeRatio,
      evidenceSource,
      rationale,
      limitations
    };
  }

  /**
   * Detect anchor type by distinguishing positive detections from negated or contradictory mentions.
   * 
   * @param {Object} params
   * @param {string[]} params.detectedObjects
   * @param {string} params.rawObs
   * @param {string} params.surfaceMat
   * @returns {'TIRE'|'CURB'|'FOOTWEAR'|'LANE_MARKING'|'NONE'}
   */
  static _detectAnchor({ detectedObjects = [], rawObs = '', surfaceMat = '' }) {
    const candidateAnchors = new Set();

    // 1. Structured Positive Objects (highest reliability)
    for (const obj of detectedObjects) {
      const lower = obj.toLowerCase();
      if (lower.includes('tire') || lower.includes('tyre') || lower.includes('wheel')) {
        candidateAnchors.add('TIRE');
      }
      if (lower.includes('curb') || lower.includes('kerb') || lower.includes('footpath edge') || lower.includes('curbstone')) {
        candidateAnchors.add('CURB');
      }
      if (lower.includes('shoe') || lower.includes('boot') || lower.includes('footwear') || lower.includes('slipper') || lower.includes('chappal')) {
        candidateAnchors.add('FOOTWEAR');
      }
      if (lower.includes('lane marking') || lower.includes('lane line') || lower.includes('zebra crossing') || lower.includes('road stripe')) {
        candidateAnchors.add('LANE_MARKING');
      }
    }

    // 2. Inspect Free Text Observations only if structured objects yield no candidates
    if (candidateAnchors.size === 0 && rawObs) {
      const anchorMatchers = [
        { type: 'TIRE', regex: /\b(?:tire|tyre|wheel|car wheel|scooter wheel)\b/i },
        { type: 'CURB', regex: /\b(?:curb|kerb|curbstone|footpath edge)\b/i },
        { type: 'FOOTWEAR', regex: /\b(?:shoe|boot|footwear|slipper|chappal|sandals)\b/i },
        { type: 'LANE_MARKING', regex: /\b(?:lane marking|lane line|zebra crossing|road stripe|road line)\b/i }
      ];

      for (const { type, regex } of anchorMatchers) {
        if (this._hasPositiveMention(rawObs, regex)) {
          candidateAnchors.add(type);
        }
      }
    }

    // 3. Contradiction & Ambiguity Check
    // If multiple conflicting anchors are found without clear primary, mark as NONE
    if (candidateAnchors.size > 1) {
      return 'NONE'; // Contradictory anchor observations
    }

    if (candidateAnchors.size === 1) {
      return Array.from(candidateAnchors)[0];
    }

    return 'NONE';
  }

  /**
   * Helper to verify that an anchor mention is positive and NOT preceded by negation tokens.
   */
  static _hasPositiveMention(text, anchorRegex) {
    if (!text || !anchorRegex.test(text)) return false;

    // Negation tokens: no, not, without, zero, neither, lack of, absence of, never
    const clauses = text.split(/[.;,\n]/);
    for (const clause of clauses) {
      const trimmed = clause.trim();
      if (anchorRegex.test(trimmed)) {
        // Check if negation occurs before the anchor within this clause
        const negationMatch = /\b(?:no|not|without|zero|neither|lack of|absence of|never)\s+(?:\w+\s+){0,4}/i.exec(trimmed);
        if (negationMatch) {
          const negationPos = negationMatch.index;
          const anchorMatch = anchorRegex.exec(trimmed);
          if (anchorMatch && anchorMatch.index > negationPos) {
            // Anchor is in negated context
            continue;
          }
        }
        return true; // Found a positive occurrence
      }
    }
    return false;
  }

  /**
   * Handle direct synthetic or explicit input for unit testing and schema adherence.
   */
  static _handleDirectInput(input, macroCategory) {
    if (input.status === 'NOT_APPLICABLE' || input.scaleTier === 'NONE_DETECTED') {
      return {
        status: 'NOT_APPLICABLE',
        score: 0,
        scaleTier: 'NONE_DETECTED',
        anchorType: 'NONE',
        relativeRatio: null,
        evidenceSource: 'DIRECT_INPUT',
        rationale: input.rationale || 'Defect dimensions are NOT_APPLICABLE.',
        limitations: 'Direct synthetic input; modeled defect absence.'
      };
    }

    if (input.status === 'UNAVAILABLE' || input.scaleTier === 'UNASSESSED' || input.score === null) {
      return {
        status: 'UNAVAILABLE',
        score: null,
        scaleTier: 'UNASSESSED',
        anchorType: input.anchorType || 'NONE',
        relativeRatio: null,
        evidenceSource: 'DIRECT_INPUT',
        rationale: input.rationale || 'Scale explicitly unassessed / unavailable.',
        limitations: 'Optical scale unavailable.'
      };
    }

    let tier = input.scaleTier;
    if (!tier && typeof input.score === 'number') {
      if (input.score >= 40) tier = 'EXTENSIVE';
      else if (input.score >= 30) tier = 'MAJOR';
      else if (input.score >= 20) tier = 'MODERATE';
      else if (input.score >= 10) tier = 'MINOR';
      else tier = 'MICRO';
    }

    let points = (typeof input.score === 'number') ? input.score : (SCALE_TIERS[tier]?.points ?? null);

    // Enforce bounds [0, 40]
    if (typeof points === 'number') {
      points = Math.max(0, Math.min(40, points));
    }

    // Category cap for electrical
    if (macroCategory === 'CAT-ELEC' && typeof points === 'number' && points > 30) {
      points = 30;
    }

    const evidenceSource = input.evidenceSource || 'DIRECT_INPUT';
    const limitations = evidenceSource === 'FIELD_VERIFIED'
      ? 'Field-verified physical dimension measurement by municipal inspection.'
      : 'Direct synthetic input; requires field physical verification.';

    return {
      status: points !== null ? 'CALCULATED' : 'UNAVAILABLE',
      score: points,
      scaleTier: tier || 'MODERATE',
      anchorType: input.anchorType || 'NONE',
      relativeRatio: typeof input.relativeRatio === 'number' ? input.relativeRatio : null,
      evidenceSource,
      rationale: input.rationale || `Explicit scale input: ${tier}`,
      limitations: input.limitations || limitations
    };
  }
}
