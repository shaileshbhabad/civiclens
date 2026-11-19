/**
 * CivicLens Duplicate Intelligence Service (Phase 2E)
 *
 * Implements multi-factor candidate matching using geographic, semantic,
 * temporal, and visual evidence.
 *
 * CRITICAL SAFETY RULES:
 * 1. Matches are treated as CANDIDATES until confidence & verification requirements are satisfied.
 * 2. NEVER merge unrelated complaints automatically (cross-macro matches are strictly prohibited).
 * 3. Preserve master/linked report relationships and audit history.
 *
 * Contract Version: 2.3.4
 */

export const DUPLICATE_CONTRACT_VERSION = '2.3.4';

/**
 * Calculate distance between two coordinates in meters using the Haversine formula
 * @param {[number, number]} coord1 - [lng, lat]
 * @param {[number, number]} coord2 - [lng, lat]
 * @returns {number} Distance in meters
 */
export function haversineDistanceMeters(coord1, coord2) {
  if (!coord1 || !coord2) return Infinity;
  const [lon1, lat1] = coord1;
  const [lon2, lat2] = coord2;
  if (typeof lon1 !== 'number' || typeof lat1 !== 'number' || typeof lon2 !== 'number' || typeof lat2 !== 'number') {
    return Infinity;
  }
  if (isNaN(lon1) || isNaN(lat1) || isNaN(lon2) || isNaN(lat2)) return Infinity;

  const R = 6371e3; // Earth radius in meters
  const toRad = (deg) => (deg * Math.PI) / 180;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaPhi = toRad(lat2 - lat1);
  const deltaLambda = toRad(lon2 - lon1);

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

export class DuplicateDetectionService {
  /**
   * Evaluate multi-factor candidate duplicate matching between two reports
   *
   * @param {Object} candidate - New incoming complaint submission
   * @param {Object} existing - Existing open complaint or incident
   * @returns {Object} Structured match evaluation envelope
   */
  evaluateCandidatePair(candidate, existing) {
    // 1. Geographic Proximity Factor (S_geo in [0, 1], weight 0.40)
    const candCoords = candidate.coordinates || candidate.location?.coordinates;
    const existCoords = existing.coordinates || existing.location?.coordinates;
    const distanceMeters = haversineDistanceMeters(candCoords, existCoords);

    let sGeo = 0.0;
    let geoRationale = '';
    if (distanceMeters <= 15) {
      sGeo = 1.0;
      geoRationale = `Immediate defect footprint (distance: ${distanceMeters}m <= 15m).`;
    } else if (distanceMeters <= 35) {
      sGeo = 0.85;
      geoRationale = `Immediate asset zone (distance: ${distanceMeters}m <= 35m).`;
    } else if (distanceMeters <= 75) {
      sGeo = 0.60;
      geoRationale = `Street segment proximity (distance: ${distanceMeters}m <= 75m).`;
    } else if (distanceMeters <= 150) {
      sGeo = 0.30;
      geoRationale = `Corridor cluster boundary (distance: ${distanceMeters}m <= 150m).`;
    } else {
      sGeo = 0.0;
      geoRationale = `Geographically separated (distance: ${distanceMeters}m > 150m).`;
    }

    // 2. Semantic & Categorical Concordance Factor (S_sem in [0, 1], weight 0.35)
    const candSubcat = candidate.subcategoryId || candidate.ai_analysis?.subcategoryId || 'UNKN-GENR';
    const existSubcat = existing.subcategoryId || existing.ai_analysis?.subcategoryId || 'UNKN-GENR';

    const candMacro = candidate.canonicalMacroCategory || candidate.ai_analysis?.canonicalMacroCategory || candSubcat.split('-')[0] || 'CAT-UNKN';
    const existMacro = existing.canonicalMacroCategory || existing.ai_analysis?.canonicalMacroCategory || existSubcat.split('-')[0] || 'CAT-UNKN';

    const candLegacyCat = (candidate.category || '').toLowerCase();
    const existLegacyCat = (existing.category || '').toLowerCase();

    let sSem = 0.0;
    let semRationale = '';

    if (candSubcat !== 'UNKN-GENR' && candSubcat === existSubcat) {
      sSem = 1.0;
      semRationale = `Exact canonical subcategory match (${candSubcat}).`;
    } else if (candMacro !== 'CAT-UNKN' && candMacro === existMacro) {
      sSem = 0.70;
      semRationale = `Intra-macro category concordance (${candMacro}). Subcategories differ (${candSubcat} vs ${existSubcat}).`;
    } else if (candLegacyCat && existLegacyCat && candLegacyCat === existLegacyCat && candLegacyCat !== 'other') {
      sSem = 0.65;
      semRationale = `Legacy category concordance (${candLegacyCat}).`;
    } else {
      sSem = 0.0;
      semRationale = `Unrelated categories (${candMacro} vs ${existMacro}). CROSS-CATEGORY MERGES ARE STRICTLY BANNED.`;
    }

    // 3. Temporal Proximity Factor (S_temp in [0, 1], weight 0.15)
    const candTime = candidate.createdAt ? new Date(candidate.createdAt).getTime() : Date.now();
    const existTime = existing.createdAt ? new Date(existing.createdAt).getTime() : Date.now();
    const deltaHours = Math.abs(candTime - existTime) / (1000 * 60 * 60);

    let sTemp = 0.0;
    let tempRationale = '';
    if (deltaHours <= 24) {
      sTemp = 1.0;
      tempRationale = `Submitted within 24 hours (delta: ${deltaHours.toFixed(1)}h).`;
    } else if (deltaHours <= 72) {
      sTemp = 0.80;
      tempRationale = `Submitted within 3 days (delta: ${deltaHours.toFixed(1)}h).`;
    } else if (deltaHours <= 168) { // 7 days
      sTemp = 0.60;
      tempRationale = `Submitted within 7 days (delta: ${deltaHours.toFixed(1)}h).`;
    } else if (deltaHours <= 336) { // 14 days
      sTemp = 0.35;
      tempRationale = `Submitted within 14 days (delta: ${deltaHours.toFixed(1)}h).`;
    } else {
      sTemp = 0.0;
      tempRationale = `Submitted outside 14-day temporal clustering window (delta: ${deltaHours.toFixed(1)}h).`;
    }

    // 4. Visual & Keyword Feature Alignment (S_vis in [0, 1], weight 0.10)
    const candFeatures = candidate.visualFeatures || candidate.ai_analysis?.visualFeatures || [];
    const existFeatures = existing.visualFeatures || existing.ai_analysis?.visualFeatures || [];

    let sVis = 0.50; // Neutral default when visual features unobserved
    let visRationale = 'Visual features unobserved; neutral baseline applied.';

    if (candFeatures.length > 0 && existFeatures.length > 0) {
      const setA = new Set(candFeatures.map((f) => f.toLowerCase().trim()));
      const common = existFeatures.filter((f) => setA.has(f.toLowerCase().trim()));
      if (common.length > 0) {
        sVis = Math.min(1.0, 0.60 + 0.20 * common.length);
        visRationale = `Corroborating visual features detected (${common.join(', ')}).`;
      } else {
        sVis = 0.30;
        visRationale = 'Disparate visual features observed.';
      }
    }

    // 5. Multi-Factor Synthesis & Safety Gating
    let compositeScore = 0.40 * sGeo + 0.35 * sSem + 0.15 * sTemp + 0.10 * sVis;

    // Strict Anti-Merge Rule: If categories are unrelated, composite score cannot exceed 0.20
    if (sSem === 0.0) {
      compositeScore = Math.min(0.20, compositeScore);
    }

    // Strict Geographic Barrier: If distance > 150m, composite score cannot exceed 0.25
    if (distanceMeters > 150) {
      compositeScore = Math.min(0.25, compositeScore);
    }

    compositeScore = Math.round(compositeScore * 1000) / 1000;

    // Match Classification
    let matchStatus = 'DISTINCT_INCIDENT';
    let isCandidateDuplicate = false;
    let autoConsolidationEligible = false;

    if (compositeScore >= 0.85 && distanceMeters <= 35 && sSem === 1.0) {
      matchStatus = 'CONFIRMED_DUPLICATE_CANDIDATE';
      isCandidateDuplicate = true;
      autoConsolidationEligible = true;
    } else if (compositeScore >= 0.60 && distanceMeters <= 150 && sSem >= 0.65) {
      matchStatus = 'CORRIDOR_CLUSTER_NEIGHBOR';
      isCandidateDuplicate = true;
      autoConsolidationEligible = false; // Kept as neighbor candidate for supervisor review
    } else {
      matchStatus = 'DISTINCT_INCIDENT';
      isCandidateDuplicate = false;
      autoConsolidationEligible = false;
    }

    return {
      contractVersion: DUPLICATE_CONTRACT_VERSION,
      matchStatus,
      compositeScore,
      isCandidateDuplicate,
      autoConsolidationEligible,
      distanceMeters,
      deltaHours: Math.round(deltaHours * 10) / 10,
      factors: {
        geographic: { score: sGeo, weight: 0.40, distanceMeters, rationale: geoRationale },
        semantic: { score: sSem, weight: 0.35, candidateSubcat: candSubcat, existingSubcat: existSubcat, rationale: semRationale },
        temporal: { score: sTemp, weight: 0.15, deltaHours: Math.round(deltaHours * 10) / 10, rationale: tempRationale },
        visual: { score: sVis, weight: 0.10, rationale: visRationale }
      },
      audit: {
        evaluatedAt: new Date().toISOString(),
        existingId: existing._id || existing.trackingId || null
      }
    };
  }

  /**
   * Search an array of active complaints/incidents for the best candidate match
   *
   * @param {Object} candidate - Incoming submission
   * @param {Array<Object>} pool - Pool of existing open complaints/incidents
   * @returns {Object} Best candidate match or null
   */
  findBestCandidateMatch(candidate, pool = []) {
    if (!pool || pool.length === 0) {
      return { matchFound: false, bestMatch: null, candidates: [] };
    }

    const matches = [];

    for (const item of pool) {
      const evaluation = this.evaluateCandidatePair(candidate, item);
      if (evaluation.isCandidateDuplicate) {
        matches.push({
          existing: item,
          evaluation
        });
      }
    }

    matches.sort((a, b) => b.evaluation.compositeScore - a.evaluation.compositeScore);

    if (matches.length === 0) {
      return { matchFound: false, bestMatch: null, candidates: [] };
    }

    return {
      matchFound: true,
      bestMatch: matches[0],
      candidates: matches.slice(0, 5)
    };
  }
}

export const duplicateDetectionService = new DuplicateDetectionService();
export default duplicateDetectionService;
