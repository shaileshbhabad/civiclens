/**
 * CivicLens Structured Evidence Representation Builder (Phase 2B)
 * Assembles independent extractor findings into a standardized EvidenceRepresentation object.
 */

import { TAXONOMY_VERSION } from '../../taxonomy/canonicalTaxonomy.js';

export class EvidenceRepresentationBuilder {
  /**
   * Build an immutable EvidenceRepresentation object
   * @param {Object} params
   * @param {Object} params.visualEvidence
   * @param {Object} params.textualEvidence
   * @param {Array<number>|null} params.coordinates
   * @param {number} params.totalDurationMs
   * @returns {Object}
   */
  static build({
    visualEvidence,
    textualEvidence,
    coordinates = null,
    totalDurationMs = 0
  }) {
    const timestamp = new Date().toISOString();

    const modalitiesProcessed = [];
    if (visualEvidence?.status === 'COMPLETED') modalitiesProcessed.push('VISUAL');
    if (textualEvidence?.status === 'COMPLETED') modalitiesProcessed.push('VERNACULAR_TEXT');
    if (coordinates && Array.isArray(coordinates) && coordinates.length === 2 && !isNaN(coordinates[0]) && !isNaN(coordinates[1])) {
      modalitiesProcessed.push('GEOSPATIAL');
    }

    // Spatial evidence evaluation
    let spatialEvidence = {
      status: 'NOT_APPLICABLE',
      coordinates: null,
      isJurisdictionVerified: false,
      isInsidePMR: false,
      zoneCode: null,
      wardCode: null,
      specialJurisdiction: null,
      isWithinSensitiveZone: null,
      sensitiveZoneType: 'UNASSESSED'
    };

    if (coordinates && Array.isArray(coordinates) && coordinates.length === 2 && !isNaN(coordinates[0]) && !isNaN(coordinates[1])) {
      const lng = Number(coordinates[0]);
      const lat = Number(coordinates[1]);

      // Pune Metropolitan Region rough bounding box check [73.65 to 74.10, 18.40 to 18.85]
      const isInsidePMR = lng >= 73.65 && lng <= 74.10 && lat >= 18.40 && lat <= 18.85;

      spatialEvidence = {
        status: 'COMPLETED',
        coordinates: [lng, lat],
        isJurisdictionVerified: isInsidePMR,
        isInsidePMR,
        zoneCode: null, // Marked unverified pending authoritative GIS ingestion
        wardCode: null, // Marked unverified pending authoritative GIS ingestion
        specialJurisdiction: null,
        isWithinSensitiveZone: null, // Null until verified spatial lookup
        sensitiveZoneType: isInsidePMR ? 'NONE' : 'UNASSESSED'
      };
    }

    return {
      contractVersion: '2.0.0',
      taxonomyVersion: TAXONOMY_VERSION,
      extractionTimestamp: timestamp,
      modalitiesProcessed,
      totalExecutionDurationMs: totalDurationMs,
      visualEvidence: visualEvidence || {
        status: 'NOT_APPLICABLE',
        provenance: {
          extractorName: 'CivicLens_VisualExtractor',
          extractorVersion: '2.0.0',
          executionStatus: 'NOT_APPLICABLE',
          executionDurationMs: 0
        },
        imageQuality: null,
        localClassifier: null,
        cloudVLM: null,
        primarySubcategory: null,
        candidateSubcategories: [],
        secondarySubcategories: [],
        rawModelConfidence: null,
        defectDetected: null,
        visualHazardIdentified: null
      },
      textualEvidence: textualEvidence || {
        status: 'NOT_APPLICABLE',
        provenance: {
          extractorName: 'CivicLens_TextExtractor',
          extractorVersion: '2.0.0',
          executionStatus: 'NOT_APPLICABLE',
          executionDurationMs: 0
        },
        detectedLanguage: 'unknown',
        isCodeSwitched: false,
        normalizedText: '',
        extractedKeywords: [],
        urgencyCues: [],
        primarySubcategory: null,
        candidateSubcategories: [],
        rawModelConfidence: null,
        civicDefectMentioned: false
      },
      spatialEvidence
    };
  }
}
