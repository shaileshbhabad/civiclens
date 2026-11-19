/**
 * CivicLens Municipal Routing Service (Phase 2D)
 *
 * Implements configurable municipality, zone, ward, and department routing.
 * Strictly separates candidate department from verified assigned department.
 * Enforces Central Triage Desk hold whenever jurisdiction or responsibility is unverified.
 *
 * Contract Version: 2.3.4
 */

export const ROUTING_CONTRACT_VERSION = '2.3.4';

// Configurable Regional Bounding Box: Pune Metropolitan Region (PMR)
export const DEFAULT_REGIONAL_BOUNDS = {
  minLng: 73.65,
  maxLng: 74.10,
  minLat: 18.40,
  maxLat: 18.85,
  name: 'Pune Metropolitan Region (PMR)'
};

// Canonical Subcategory to Functional Candidate Department Mapping
export const CANONICAL_DEPARTMENT_MAP = {
  // CAT-ROADS
  'ROAD-POTH': 'Roads',
  'ROAD-SURF': 'Roads',
  'ROAD-FOOT': 'Roads',
  'ROAD-MANH': 'Roads',

  // CAT-SANI
  'SANI-GARB': 'Sanitation',
  'SANI-OVRF': 'Sanitation',
  'SANI-DUMP': 'Sanitation',
  'SANI-DEAD': 'Sanitation',

  // CAT-DRAIN
  'DRAIN-BLCK': 'Drainage & Storm',
  'DRAIN-OVRF': 'Drainage & Storm',
  'DRAIN-SEWG': 'Drainage & Storm',
  'DRAIN-COVR': 'Drainage & Storm',

  // CAT-WATR
  'WATR-LEAK': 'Water Supply',
  'WATR-SCAR': 'Water Supply',
  'WATR-CONT': 'Water Supply',
  'WATR-PTAP': 'Water Supply',

  // CAT-ELEC
  'ELEC-DARK': 'Electrical',
  'ELEC-WIRE': 'Electrical',
  'ELEC-POLE': 'Electrical',
  'ELEC-SPRK': 'Electrical',

  // CAT-PUBL
  'PUBL-PROP': 'Public Works',
  'PUBL-TREE': 'Public Works',
  'PUBL-STRU': 'Public Works',
  'PUBL-SIGN': 'Public Works',

  // UNKN-GENR
  'UNKN-GENR': 'Central Triage Desk'
};

export const LEGACY_CATEGORY_DEPARTMENT_MAP = {
  pothole: 'Roads',
  garbage: 'Sanitation',
  drainage: 'Drainage & Storm',
  water_leak: 'Water Supply',
  streetlight: 'Electrical',
  other: 'Central Triage Desk'
};

export class MunicipalRoutingService {
  constructor(config = {}) {
    this.municipalityName = config.municipalityName || 'Pimpri-Chinchwad Municipal Corporation (PCMC)';
    this.regionalBounds = config.regionalBounds || DEFAULT_REGIONAL_BOUNDS;
    this.configuredWards = config.configuredWards || ['Ward 20', 'Ward 12', 'Ward 19', 'Ward 21', 'Ward 22'];
    this.configuredZones = config.configuredZones || ['Zone A', 'Zone B', 'Zone C', 'Zone D'];
    this.gisLayersAvailable = Boolean(config.gisLayersAvailable || false);
  }

  /**
   * Resolve candidate functional department from taxonomy
   * @param {string} subcategoryId - Canonical subcategory ID
   * @param {string} [legacyCategory] - Fallback legacy category
   * @returns {string} Candidate functional department
   */
  resolveCandidateDepartment(subcategoryId, legacyCategory = 'other') {
    if (subcategoryId && CANONICAL_DEPARTMENT_MAP[subcategoryId]) {
      return CANONICAL_DEPARTMENT_MAP[subcategoryId];
    }
    const legacyKey = (legacyCategory || '').toLowerCase();
    return LEGACY_CATEGORY_DEPARTMENT_MAP[legacyKey] || 'Central Triage Desk';
  }

  /**
   * Verify whether coordinates fall within the broad regional bounding box
   * @param {[number, number]|null} coordinates - [lng, lat]
   * @returns {boolean|null} true: inside, false: outside, null: missing coordinates
   */
  checkRegionalBounds(coordinates) {
    if (!coordinates || !Array.isArray(coordinates) || coordinates.length < 2) {
      return null;
    }
    const [lng, lat] = coordinates;
    if (typeof lng !== 'number' || typeof lat !== 'number' || isNaN(lng) || isNaN(lat)) {
      return null;
    }
    const b = this.regionalBounds;
    return lng >= b.minLng && lng <= b.maxLng && lat >= b.minLat && lat <= b.maxLat;
  }

  /**
   * Helper alias for checking regional boundary
   */
  isWithinPMRJurisdiction(coordinates) {
    return Boolean(this.checkRegionalBounds(coordinates));
  }

  /**
   * Resolve zone label from coordinates (Descriptive pilot anchor label; does NOT establish GIS verification)
   */
  resolveZone(coordinates) {
    if (!this.checkRegionalBounds(coordinates)) return 'Out of Jurisdiction';
    return 'Zone B (Pimpri Central)';
  }

  /**
   * Resolve ward label from coordinates (Descriptive pilot anchor label; does NOT establish GIS verification)
   */
  resolveWard(coordinates) {
    if (!this.checkRegionalBounds(coordinates)) return 'Unassigned';
    return 'Ward 20 (Sant Tukaram Nagar / Pimpri)';
  }

  /**
   * Evaluate automated dispatch eligibility under the 5-condition gate
   */
  evaluateDispatch(params = {}) {
    const routeRes = this.route({
      subcategoryId: params.subcategoryId,
      category: params.category,
      decisionState: params.decisionState,
      coordinates: params.coordinates,
      jurisdictionOverrides: {
        isWithinRegionalBounds: params.isWithinRegionalBounds,
        isMunicipalityVerified: params.isMunicipalityVerified,
        isDepartmentResponsibilityVerified: params.isDepartmentResponsibilityVerified,
        isWardVerified: params.isWardVerified
      },
      isSuspectedNonCivic: params.isSuspectedNonCivic
    });

    return {
      isMunicipalDispatchApproved: routeRes.dispatchGatePassed,
      ...routeRes
    };
  }

  /**
   * Route complaint through the 5-condition automated municipal dispatch gate
   *
   * @param {Object} params
   * @param {string} params.subcategoryId
   * @param {string} [params.category]
   * @param {string} params.decisionState - 'CONFIRMED', 'PROVISIONAL', etc.
   * @param {[number, number]|null} params.coordinates - [lng, lat]
   * @param {Object} [params.jurisdictionOverrides] - External or verified spatial gate inputs
   * @param {boolean} [params.isSuspectedNonCivic] - Flag for suspected non-civic submission
   * @returns {Object} Complete routing decision envelope
   */
  route({
    subcategoryId = 'UNKN-GENR',
    category = 'other',
    decisionState = 'PROVISIONAL',
    coordinates = null,
    jurisdictionOverrides = {},
    isSuspectedNonCivic = false,
    isSafetyHazard = false,
    hasUnadjudicatedHazard = false,
    reviewFlag = false
  } = {}) {
    const candidateDepartment = this.resolveCandidateDepartment(subcategoryId, category);

    // 1. Regional Bounds Check
    const isWithinRegionalBounds =
      jurisdictionOverrides.isWithinRegionalBounds !== undefined
        ? jurisdictionOverrides.isWithinRegionalBounds
        : this.checkRegionalBounds(coordinates);

    // 2. Municipal Boundary Verification (nullable boolean)
    // CRITICAL SAFETY INVARIANT: PMR regional bounding-box or approximate coordinates
    // must NEVER establish official PCMC municipal boundary membership.
    // Without authoritative PCMC GIS polygon layers, this remains strictly UNAVAILABLE (null)
    // or false (if coordinates are outside PMR regional bounds).
    const isMunicipalityVerified =
      jurisdictionOverrides.isMunicipalityVerified !== undefined
        ? jurisdictionOverrides.isMunicipalityVerified
        : (isWithinRegionalBounds === false ? false : null);

    // 3. Ward Verification (nullable boolean)
    // CRITICAL SAFETY INVARIANT: Authoritative PCMC ward boundary polygons required.
    // Without official ward polygon data, ward membership cannot be verified.
    const isWardVerified =
      jurisdictionOverrides.isWardVerified !== undefined
        ? jurisdictionOverrides.isWardVerified
        : (isMunicipalityVerified === false ? false : null);

    // 4. Department Asset Responsibility (nullable boolean)
    // CRITICAL SAFETY INVARIANT: Authoritative asset registry verification required.
    // In its absence, department responsibility cannot be automatically established.
    const isDepartmentResponsibilityVerified =
      jurisdictionOverrides.isDepartmentResponsibilityVerified !== undefined
        ? jurisdictionOverrides.isDepartmentResponsibilityVerified
        : (isMunicipalityVerified === false ? false : null);

    // Evaluate 5 Automated Dispatch Gate Conditions:
    const failedConditions = [];

    if (decisionState !== 'CONFIRMED') {
      failedConditions.push(`Classification decisionState is '${decisionState}' (requires 'CONFIRMED')`);
    }

    if (isMunicipalityVerified !== true) {
      failedConditions.push(
        isMunicipalityVerified === false
          ? 'Coordinates verified outside municipal jurisdiction'
          : 'Official municipal boundary GIS layer unverified or unavailable'
      );
    }

    if (isDepartmentResponsibilityVerified !== true) {
      failedConditions.push(
        isDepartmentResponsibilityVerified === false
          ? 'Asset belongs to external agency (e.g. NHAI / MSRDC / Cantonment)'
          : 'Department asset responsibility unverified'
      );
    }

    if (isWardVerified !== true && isWardVerified !== null) {
      failedConditions.push('Ward jurisdiction check failed');
    }

    if (!candidateDepartment || candidateDepartment === 'Central Triage Desk') {
      failedConditions.push('No functional candidate department resolved from taxonomy');
    }

    if (hasUnadjudicatedHazard) {
      failedConditions.push('Unadjudicated acute life-safety hazard requires human triage adjudication');
    }

    const dispatchGatePassed = failedConditions.length === 0 && !isSuspectedNonCivic;

    let assignedDepartment = 'Central Triage Desk';
    let routingStatus = 'UNVERIFIED_DEFAULT';

    if (isSuspectedNonCivic) {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'NON_MUNICIPAL_TRIAGE';
    } else if (dispatchGatePassed) {
      assignedDepartment = candidateDepartment;
      routingStatus = 'VERIFIED_MUNICIPAL_DISPATCH';
    } else if (isWithinRegionalBounds === false || isMunicipalityVerified === false) {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'NON_MUNICIPAL_JURISDICTION_HOLD';
    } else if (isDepartmentResponsibilityVerified === false) {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'EXTERNAL_AGENCY_HOLD';
    } else if (decisionState === 'PROVISIONAL') {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'PROVISIONAL_INSPECTION_REQUIRED';
    } else if (decisionState === 'MACRO_AGREEMENT_UNRESOLVED') {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'SUB_UNRESOLVED_TRIAGE';
    } else if (decisionState === 'CONFLICTING' || hasUnadjudicatedHazard) {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'MODAL_CONFLICT_TRIAGE';
    } else if (decisionState === 'INSUFFICIENT_EVIDENCE') {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'INSUFFICIENT_EVIDENCE_HOLD';
    } else if (decisionState === 'UNSUPPORTED_CATEGORY') {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'NON_MUNICIPAL_TRIAGE';
    } else if (decisionState === 'CONFIRMED' && !isMunicipalityVerified) {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'UNVERIFIED_JURISDICTION_HOLD';
    } else {
      assignedDepartment = 'Central Triage Desk';
      routingStatus = 'CENTRAL_TRIAGE_HOLD';
    }

    return {
      contractVersion: ROUTING_CONTRACT_VERSION,
      municipality: this.municipalityName,
      dispatchGatePassed,
      candidateDepartment,
      assignedDepartment,
      routingStatus,
      failedConditions,
      jurisdiction: {
        isWithinRegionalBounds,
        isMunicipalityVerified,
        isWardVerified,
        isDepartmentResponsibilityVerified
      },
      provenance: {
        engine: 'MunicipalRoutingService',
        evaluatedAt: new Date().toISOString(),
        gisLayersAvailable: this.gisLayersAvailable
      }
    };
  }
}

export const municipalRoutingService = new MunicipalRoutingService();
export default municipalRoutingService;
