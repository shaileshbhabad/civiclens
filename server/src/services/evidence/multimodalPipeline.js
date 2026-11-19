/**
 * CivicLens Multimodal Pipeline Orchestrator (Phase 2B)
 * Executes independent visual and textual feature extraction, constructs structured evidence,
 * and performs deterministic late-fusion classification with backward-compatible adapters.
 */

import { visualExtractor } from './visualExtractor.js';
import { textExtractor } from './textExtractor.js';
import { EvidenceRepresentationBuilder } from './evidenceRepresentation.js';
import { LateFusionEngine } from './lateFusionEngine.js';
import { PhysicalSeverityEngine } from '../physicalSeverityEngine.js';
import { OperationalPriorityEngine } from '../priority/operationalPriorityEngine.js';
import { municipalRoutingService } from '../routing/municipalRoutingService.js';
import {
  mapSubcategoryToLegacyCategory,
  isSafetyCritical
} from '../../taxonomy/canonicalTaxonomy.js';

export class MultimodalPipeline {
  /**
   * Execute the end-to-end multimodal classification pipeline
   * @param {Object} input
   * @param {string} input.description - Citizen textual complaint
   * @param {string} input.imageUrl - Image URL, base64, or local path
   * @param {Array<number>} [input.coordinates] - [longitude, latitude]
   * @returns {Promise<Object>}
   */
  async process({ description = '', imageUrl = '', coordinates = null }) {
    const startTime = Date.now();

    // 1. Independent Feature Extraction (Concurrent execution with isolated error boundaries)
    const [visualResult, textResult] = await Promise.allSettled([
      visualExtractor.extract(imageUrl),
      textExtractor.extract(description)
    ]);

    const visualEvidence = visualResult.status === 'fulfilled'
      ? visualResult.value
      : {
          status: 'FAILED',
          provenance: {
            extractorName: 'CivicLens_VisualExtractor',
            extractorVersion: '2.0.0',
            executionStatus: 'FAILED',
            executionDurationMs: 0,
            errorMessage: visualResult.reason?.message || 'Visual extraction threw unexpected exception'
          },
          imageQuality: null,
          localClassifier: null,
          cloudVLM: null,
          primarySubcategory: 'UNKN-GENR',
          candidateSubcategories: [],
          secondarySubcategories: [],
          rawModelConfidence: null,
          defectDetected: null,
          visualHazardIdentified: null
        };

    const textualEvidence = textResult.status === 'fulfilled'
      ? textResult.value
      : {
          status: 'FAILED',
          provenance: {
            extractorName: 'CivicLens_TextExtractor',
            extractorVersion: '2.0.0',
            executionStatus: 'FAILED',
            executionDurationMs: 0,
            errorMessage: textResult.reason?.message || 'Text extraction threw unexpected exception'
          },
          detectedLanguage: 'unknown',
          isCodeSwitched: false,
          normalizedText: description,
          extractedKeywords: [],
          urgencyCues: [],
          primarySubcategory: 'UNKN-GENR',
          candidateSubcategories: [],
          rawModelConfidence: null,
          civicDefectMentioned: false
        };

    const totalDurationMs = Date.now() - startTime;

    // 2. Structured Evidence Representation Construction
    const evidence = EvidenceRepresentationBuilder.build({
      visualEvidence,
      textualEvidence,
      coordinates,
      totalDurationMs
    });

    // 3. Deterministic Late-Fusion Classification
    const fusion = LateFusionEngine.fuse(evidence);

    // 4. Deterministic Physical Severity Assessment (Phase 2C.1)
    const physicalSeverity = PhysicalSeverityEngine.evaluate({
      canonicalSubcategory: fusion.canonicalSubcategory,
      classification: fusion,
      evidence,
      visualEvidence,
      textualEvidence
    });

    // 5. Municipal Jurisdiction Routing & Automated Dispatch Gate (Phase 2D)
    const legacyCategory = mapSubcategoryToLegacyCategory(fusion.canonicalSubcategory);
    const routing = municipalRoutingService.route({
      subcategoryId: fusion.canonicalSubcategory,
      category: legacyCategory,
      decisionState: fusion.decisionState,
      coordinates,
      isSafetyHazard: fusion.isSafetyHazard,
      hasUnadjudicatedHazard: Boolean(
        fusion.decisionState === 'CONFLICTING' ||
        fusion.secondarySubcategories?.some(s => isSafetyCritical(s))
      )
    });

    // 6. Deterministic Operational Priority Assessment (Phase 2C.2)
    const operationalPriority = OperationalPriorityEngine.evaluate({
      physicalSeverity,
      locality: null, // Official PCMC GIS layer offline (GIS-Unavailable Mode)
      traffic: null,  // Official road centerline layer offline
      frequency: null,
      recurrence: null,
      hazard: {
        detected: fusion.hazardDetected,
        severity: fusion.isSafetyHazard ? 'ACUTE_LETHAL' : 'NEGLIGIBLE',
        evidenceStatus: fusion.decisionState === 'CONFIRMED' ? 'AI_SUPPORTED' : 'PROVISIONAL'
      },
      decisionState: fusion.decisionState,
      jurisdiction: routing.jurisdiction,
      candidateDepartment: routing.candidateDepartment
    });

    // Determine reviewFlag according to Phase 1 & 2 safety standards:
    const reviewFlag = Boolean(
      fusion.decisionState === 'CONFLICTING' ||
      fusion.decisionState === 'MACRO_AGREEMENT_UNRESOLVED' ||
      fusion.decisionState === 'INSUFFICIENT_EVIDENCE' ||
      fusion.decisionState === 'UNSUPPORTED_CATEGORY' ||
      fusion.decisionState === 'MANUAL_REVIEW_REQUIRED' ||
      fusion.canonicalSubcategory === 'UNKN-GENR' ||
      fusion.isSafetyHazard === true ||
      operationalPriority.hazardGovernance?.safetyEscalationRequired === true ||
      visualEvidence.status === 'INSUFFICIENT_EVIDENCE' ||
      visualEvidence.status === 'FAILED'
    );

    const legacyAdaptation = {
      category: legacyCategory,
      subcategoryId: fusion.canonicalSubcategory,
      canonicalMacroCategory: fusion.canonicalMacroCategory,
      decisionState: fusion.decisionState,
      confidence: fusion.rawModelConfidence,
      rawModelConfidence: fusion.rawModelConfidence,
      calibratedProbability: null, // Strictly null: uncalibrated
      candidateDepartment: routing.candidateDepartment,
      assignedDepartment: routing.assignedDepartment,
      routingStatus: routing.routingStatus,
      isJurisdictionVerified: routing.dispatchGatePassed,
      hazardDetected: fusion.hazardDetected,
      hazardType: fusion.hazardType,
      hazardEvidence: fusion.hazardEvidence,
      hazardAssessmentStatus: fusion.hazardAssessmentStatus,
      visualHazardScore: fusion.visualHazardScore,
      legacyScoreExplanation: fusion.legacyScoreExplanation,
      severity: physicalSeverity.derivedLegacySeverity,
      priorityScore: operationalPriority.score,
      urgency: fusion.resolvedUrgency,
      urgencyContext: fusion.urgencyContext,
      reviewFlag,
      reviewReason: fusion.contradictionDetails || (reviewFlag ? `State is ${fusion.decisionState}` : ''),
      defectDetected: visualEvidence.defectDetected !== false && textualEvidence.civicDefectMentioned !== false,
      imageAnalyzed: visualEvidence.status === 'COMPLETED',
      imageValid: visualEvidence.imageQuality?.isUsable !== false,
      analysisStatus: fusion.decisionState === 'INSUFFICIENT_EVIDENCE'
        ? 'INSUFFICIENT_EVIDENCE'
        : (fusion.decisionState === 'CONFLICTING'
            ? 'ANALYSIS_CONFLICT'
            : (fusion.decisionState === 'MACRO_AGREEMENT_UNRESOLVED'
                ? 'ANALYSIS_SUB_UNRESOLVED'
                : (visualEvidence.status === 'COMPLETED' ? 'ANALYSIS_SUCCESS' : 'ANALYSIS_PARTIAL_TEXT_ONLY'))),
      durationMs: totalDurationMs
    };

    return {
      classification: fusion,
      evidence,
      physicalSeverity,
      operationalPriority,
      routing,
      hazardModel: operationalPriority.hazardGovernance,
      legacyAdaptation
    };
  }

  async run(input) {
    return this.process(input);
  }
}

export const multimodalPipeline = new MultimodalPipeline();
