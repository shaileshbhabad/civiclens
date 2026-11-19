/**
 * CivicLens Phase 4E: Visual Severity Estimation Integrity Tests
 * 
 * Verifies that VLM-assisted visual estimates are represented honestly
 * as uncertain, ordinal AI observations—not measured physical dimensions,
 * verified physical severity, or calibrated probabilities.
 * 
 * Test Scenarios:
 * 1. No usable visual scale reference -> UNAVAILABLE, null score.
 * 2. Missing or contradictory visual anchors -> resolves to anchor: NONE without fabricating reference.
 * 3. VLM estimate without pixel-level measurement -> evaluates ordinal tier with unanchored disclaimer.
 * 4. Citizen text cannot manufacture visual evidence (scale, material, hazard).
 * 5. Unsupported physical dimension claims remain unavailable.
 * 6. Genuine zero (NOT_APPLICABLE) and null (UNAVAILABLE) remain distinct.
 * 7. Field-verified evidence remains distinguishable from AI-supported evidence.
 * 8. Category labels alone cannot establish acute lethal risk or physical severity scores.
 * 9. Strict null propagation and non-fabrication throughout severity pipeline.
 */

import assert from 'assert';
import { PhysicalSeverityEngine } from '../src/services/physicalSeverityEngine.js';
import { ContextualScaleEstimator } from '../src/services/severity/contextualScaleEstimator.js';
import { visualExtractor } from '../src/services/evidence/visualExtractor.js';
import { getAssessmentType, getAssessmentTypeLabel } from '../../client/src/utils/helpers.js';

let passed = 0;
let total = 0;

function test(description, fn) {
  total++;
  try {
    fn();
    console.log(`  [PASS] ${description}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${description}:`, err.message);
  }
}

console.log('================================================================');
console.log('CivicLens Phase 4E: Visual Severity Estimation Integrity Tests');
console.log('================================================================\n');

// -------------------------------------------------------------
// Suite 1: No Usable Visual Scale Reference
// -------------------------------------------------------------
console.log('Suite 1: No Usable Visual Scale Reference');

test('1.1: Missing photograph returns UNAVAILABLE with null score and anchor NONE', () => {
  const res = ContextualScaleEstimator.estimate({
    visualEvidence: null
  });
  assert.strictEqual(res.status, 'UNAVAILABLE');
  assert.strictEqual(res.score, null);
  assert.strictEqual(res.scaleTier, 'UNASSESSED');
  assert.strictEqual(res.anchorType, 'NONE');
  assert.strictEqual(res.relativeRatio, null);
  assert.strictEqual(res.evidenceSource, 'NONE');
  assert(res.limitations.includes('observable reference anchors'));
});

test('1.2: Blurry image (isUsable: false) returns UNAVAILABLE without default scale', () => {
  const res = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'INSUFFICIENT_EVIDENCE',
      imageQuality: { isUsable: false, flags: ['IMAGE_BLURRY'] }
    }
  });
  assert.strictEqual(res.status, 'UNAVAILABLE');
  assert.strictEqual(res.score, null);
  assert.strictEqual(res.scaleTier, 'UNASSESSED');
});

test('1.3: Usable image with defect detected but NO anchor and NO scale token returns UNAVAILABLE (never defaults to MODERATE)', () => {
  const res = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'Pothole visible on road surface',
        detectedObjects: ['asphalt', 'hole'],
        estimatedPhysicalScale: null
      }
    }
  });
  assert.strictEqual(res.status, 'UNAVAILABLE');
  assert.strictEqual(res.score, null);
  assert.strictEqual(res.scaleTier, 'UNASSESSED');
  assert.strictEqual(res.anchorType, 'NONE');
  assert.notStrictEqual(res.score, 20); // Zero fabrication: never default 20 pts
});

// -------------------------------------------------------------
// Suite 2: Missing or Contradictory Visual Anchors
// -------------------------------------------------------------
console.log('\nSuite 2: Missing or Contradictory Visual Anchors');

test('2.1: Contradictory anchors (tire + curbstone) resolve to anchor NONE without fabricating a primary anchor', () => {
  const res = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'Pothole cavity with conflicting reference markers',
        detectedObjects: ['tire', 'curbstone'],
        estimatedPhysicalScale: 'MODERATE'
      }
    }
  });
  assert.strictEqual(res.anchorType, 'NONE');
  assert.strictEqual(res.scaleTier, 'MODERATE');
  assert.strictEqual(res.score, 20);
  assert.strictEqual(res.evidenceSource, 'VLM_UNANCHORED_ORDINAL_ESTIMATE');
  assert(res.limitations.includes('Unanchored qualitative visual estimate only'));
});

test('2.2: Negated anchor in observation ("no tire visible") resolves to anchor NONE', () => {
  const res = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'Pavement crack with no vehicle tire visible in the camera frame',
        detectedObjects: ['asphalt'],
        estimatedPhysicalScale: 'MINOR'
      }
    }
  });
  assert.strictEqual(res.anchorType, 'NONE');
  assert.strictEqual(res.scaleTier, 'MINOR');
  assert.strictEqual(res.score, 10);
  assert.strictEqual(res.evidenceSource, 'VLM_UNANCHORED_ORDINAL_ESTIMATE');
});

// -------------------------------------------------------------
// Suite 3: VLM Estimate Without Pixel-Level Measurement
// -------------------------------------------------------------
console.log('\nSuite 3: VLM Estimate Without Pixel-Level Measurement');

test('3.1: VLM scale token without anchor is flagged as VLM_UNANCHORED_ORDINAL_ESTIMATE with unanchored limitation', () => {
  const res = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'Isolated pothole cavity on roadway',
        detectedObjects: ['pothole'],
        estimatedPhysicalScale: 'MAJOR'
      }
    }
  });
  assert.strictEqual(res.status, 'CALCULATED');
  assert.strictEqual(res.score, 30);
  assert.strictEqual(res.scaleTier, 'MAJOR');
  assert.strictEqual(res.anchorType, 'NONE');
  assert.strictEqual(res.evidenceSource, 'VLM_UNANCHORED_ORDINAL_ESTIMATE');
  assert(res.limitations.includes('Unanchored qualitative visual estimate only'));
  assert(res.limitations.includes('optical dimensions cannot be measured or calibrated to physical units'));
});

test('3.2: External RVAG ratio with valid tire anchor provides anchored perspective bounding', () => {
  const res = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'Pothole right beside front tire',
        detectedObjects: ['car wheel', 'asphalt']
      },
      rvag: { anchorType: 'TIRE', relativeRatio: 1.2 }
    }
  });
  assert.strictEqual(res.status, 'CALCULATED');
  assert.strictEqual(res.score, 40);
  assert.strictEqual(res.scaleTier, 'EXTENSIVE');
  assert.strictEqual(res.anchorType, 'TIRE');
  assert.strictEqual(res.relativeRatio, 1.2);
  assert.strictEqual(res.evidenceSource, 'EXTERNAL_RVAG_RATIO_INPUT');
  assert(res.limitations.includes('not a calibrated laser or metric ground-truth measurement'));
});

// -------------------------------------------------------------
// Suite 4: Citizen Text Cannot Manufacture Visual Evidence
// -------------------------------------------------------------
console.log('\nSuite 4: Citizen Text Cannot Manufacture Visual Evidence');

test('4.1: Citizen text describing "massive crater" does NOT manufacture visual defect dimensions (D_dim remains UNAVAILABLE)', () => {
  const res = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'Small surface irregularity on asphalt',
        detectedObjects: ['asphalt'],
        estimatedPhysicalScale: null
      }
    },
    textualEvidence: {
      normalizedText: 'Massive huge crater spanning the entire lane, very dangerous pothole'
    }
  });
  assert.strictEqual(res.status, 'UNAVAILABLE');
  assert.strictEqual(res.score, null);
  assert.strictEqual(res.scaleTier, 'UNASSESSED');
  assert.notStrictEqual(res.score, 40); // Citizen text CANNOT award 40 pts
});

test('4.2: Citizen text reporting "live wire" without visual observation does NOT manufacture visual acute hazard', () => {
  const res = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ELEC-WIRE',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'Street scene with utility pole in background',
        detectedObjects: ['pole', 'sky'],
        visualHazardIdentified: false
      }
    },
    textualEvidence: {
      normalizedText: 'Live wire sparking on the street, high voltage electric shock risk'
    }
  });
  assert.strictEqual(res.breakdown.immediateHazard.status, 'UNAVAILABLE');
  assert.strictEqual(res.breakdown.immediateHazard.score, null);
  assert.strictEqual(res.breakdown.immediateHazard.hazardLevel, 'UNASSESSED');
  assert.strictEqual(res.breakdown.immediateHazard.evidenceSource, 'CITIZEN_REPORTED_TEXT');
  assert(res.breakdown.immediateHazard.rationale.includes('Citizen text reports acute hazard'));
  assert(res.breakdown.immediateHazard.limitation.includes('triggers human inspection triage'));
});

test('4.3: Citizen text reporting "collapse" without visual observation does NOT manufacture structural collapse', () => {
  const res = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'PUBL-STRU',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'Intact concrete boundary wall',
        detectedObjects: ['wall', 'concrete'],
        surfaceMaterial: 'smooth concrete'
      }
    },
    textualEvidence: {
      normalizedText: 'Complete structural collapse, the wall has fallen down'
    }
  });
  assert.strictEqual(res.breakdown.materialDegradation.score, 0);
  assert.strictEqual(res.breakdown.materialDegradation.degradationLevel, 'NONE_INTACT');
  assert.notStrictEqual(res.breakdown.materialDegradation.score, 20); // Does NOT manufacture 20 pts
});

// -------------------------------------------------------------
// Suite 5: Category Labels Alone Cannot Establish Severity or Hazards
// -------------------------------------------------------------
console.log('\nSuite 5: Category Labels Alone Cannot Establish Severity or Hazards');

test('5.1: Subcategory ELEC-WIRE with clean/benign imagery does NOT automatically award ACUTE_LETHAL_RISK', () => {
  const res = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ELEC-WIRE',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: false,
      cloudVLM: {
        rawObservations: 'Clean street with overhead insulated cable properly bundled',
        detectedObjects: ['bundled cable'],
        visualHazardIdentified: false
      }
    }
  });
  assert.strictEqual(res.breakdown.immediateHazard.score, 0);
  assert.strictEqual(res.breakdown.immediateHazard.hazardLevel, 'NEGLIGIBLE_HAZARD');
  assert.notStrictEqual(res.breakdown.immediateHazard.score, 25);
});

test('5.2: Subcategory ROAD-POTH with benign footpath imagery does NOT automatically award CARRIAGEWAY_COLLISION', () => {
  const res = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'Small depression on pedestrian sidewalk footpath paved area',
        detectedObjects: ['footpath', 'paver block']
      }
    }
  });
  assert.strictEqual(res.breakdown.immediateHazard.hazardLevel, 'PEDESTRIAN_TRIP_SKID');
  assert.strictEqual(res.breakdown.immediateHazard.score, 10);
  assert.notStrictEqual(res.breakdown.immediateHazard.score, 18); // NOT carriageway collision
});

// -------------------------------------------------------------
// Suite 6: Genuine Zero and Null Remain Distinct
// -------------------------------------------------------------
console.log('\nSuite 6: Genuine Zero and Null Remain Distinct');

test('6.1: defectDetected === false evaluates to NOT_APPLICABLE (score 0), NOT UNAVAILABLE (null)', () => {
  const res = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: false,
      cloudVLM: { rawObservations: 'Clean paved street' }
    }
  });
  assert.strictEqual(res.status, 'NOT_APPLICABLE');
  assert.strictEqual(res.score, 0);
  assert.strictEqual(res.scaleTier, 'NONE_DETECTED');
  assert.strictEqual(res.evidenceSource, 'MODEL_INFERRED_ABSENCE');
});

test('6.2: Unobserved defect scale evaluates to UNAVAILABLE (score null), NEVER fabricated zero', () => {
  const res = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: { rawObservations: 'Pothole on street', estimatedPhysicalScale: null }
    }
  });
  assert.strictEqual(res.status, 'UNAVAILABLE');
  assert.strictEqual(res.score, null);
  assert.notStrictEqual(res.score, 0); // Never fabricated 0
});

// -------------------------------------------------------------
// Suite 7: Subjective VLM Confidence vs Calibrated Probability
// -------------------------------------------------------------
console.log('\nSuite 7: Subjective VLM Confidence vs Calibrated Probability');

test('7.1: visualExtractor explicitly sets calibratedProbability: null', async () => {
  const dummyRes = await visualExtractor.extract('');
  assert.strictEqual(dummyRes.calibratedProbability, null);
});

test('7.2: PhysicalSeverityEngine provenance sets calibratedProbability: null and documents ordinal nature', () => {
  const res = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    defectDimensions: { scaleTier: 'MODERATE', score: 20 },
    materialDegradation: { degradationLevel: 'FRACTURED_SUBBASE', score: 12 },
    immediateHazard: { hazardLevel: 'CARRIAGEWAY_COLLISION', score: 18 }
  });
  assert.strictEqual(res.provenance.calibratedProbability, null);
  assert.strictEqual(res.provenance.assessmentType, 'AI_SUPPORTED_ESTIMATE');
  assert(res.provenance.ordinalNatureNotice.includes('uncertain, ordinal AI observations'));
});

// -------------------------------------------------------------
// Suite 8: Field-Verified Evidence Distinction & Frontend Presentation
// -------------------------------------------------------------
console.log('\nSuite 8: Field-Verified Evidence Distinction & Frontend Presentation');

test('8.1: Input with FIELD_VERIFIED evidence source sets provenance assessmentType to FIELD_VERIFIED', () => {
  const res = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    isFieldVerified: true,
    defectDimensions: { scaleTier: 'EXTENSIVE', score: 40, evidenceSource: 'FIELD_VERIFIED' },
    materialDegradation: { degradationLevel: 'FRACTURED_SUBBASE', score: 12, evidenceSource: 'FIELD_VERIFIED' },
    immediateHazard: { hazardLevel: 'CARRIAGEWAY_COLLISION', score: 18, evidenceSource: 'FIELD_VERIFIED' }
  });
  assert.strictEqual(res.provenance.assessmentType, 'FIELD_VERIFIED');
});

test('8.2: status: "verified" alone does NOT produce FIELD_VERIFIED', () => {
  const legacyVerified = { status: 'verified', severity: 'high' };
  assert.notStrictEqual(getAssessmentType(legacyVerified), 'FIELD_VERIFIED');
  assert.strictEqual(getAssessmentType(legacyVerified), 'LEGACY_ESTIMATE');

  const modernVerified = {
    status: 'verified',
    severity: 'high',
    operationalPriority: { contractVersion: '2.3.4', status: 'CALCULATED', score: 65 }
  };
  assert.notStrictEqual(getAssessmentType(modernVerified), 'FIELD_VERIFIED');
  assert.strictEqual(getAssessmentType(modernVerified), 'AI_SUPPORTED_ESTIMATE');
});

test('8.3: citizenVerified: true alone does NOT produce FIELD_VERIFIED', () => {
  const legacyCitizenVerified = { citizenVerified: true, citizenRating: 5, severity: 'medium' };
  assert.notStrictEqual(getAssessmentType(legacyCitizenVerified), 'FIELD_VERIFIED');
  assert.strictEqual(getAssessmentType(legacyCitizenVerified), 'LEGACY_ESTIMATE');

  const modernCitizenVerified = {
    citizenVerified: true,
    citizenRating: 5,
    severity: 'medium',
    operationalPriority: { contractVersion: '2.3.4', status: 'CALCULATED', score: 50 }
  };
  assert.notStrictEqual(getAssessmentType(modernCitizenVerified), 'FIELD_VERIFIED');
  assert.strictEqual(getAssessmentType(modernCitizenVerified), 'AI_SUPPORTED_ESTIMATE');
});

test('8.4: AI agreement does NOT produce FIELD_VERIFIED', () => {
  const modernAiAgreement = {
    decisionState: 'CONFIRMED',
    isJurisdictionVerified: true,
    severity: 'high',
    operationalPriority: { contractVersion: '2.3.4', status: 'CALCULATED', score: 60 },
    ai_analysis: { isJurisdictionVerified: true, decisionState: 'CONFIRMED', severity: 'high' }
  };
  assert.notStrictEqual(getAssessmentType(modernAiAgreement), 'FIELD_VERIFIED');
  assert.strictEqual(getAssessmentType(modernAiAgreement), 'AI_SUPPORTED_ESTIMATE');
});

test('8.5: Automated dual-image resolution verification does NOT produce FIELD_VERIFIED', () => {
  const modernAutoResolution = {
    status: 'resolved',
    severity: 'medium',
    operationalPriority: { contractVersion: '2.3.4', status: 'CALCULATED', score: 50 },
    resolutionAudit: {
      verificationResult: {
        status: 'VERIFIED',
        remediationStatus: 'VERIFIED_REMEDIATED',
        verified: true
      }
    }
  };
  assert.notStrictEqual(getAssessmentType(modernAutoResolution), 'FIELD_VERIFIED');
  assert.strictEqual(getAssessmentType(modernAutoResolution), 'AI_SUPPORTED_ESTIMATE');
});

test('8.6: Officer resolution submission without inspection audit does NOT produce FIELD_VERIFIED', () => {
  const modernOfficerResolution = {
    status: 'resolved',
    resolvedBy: { name: 'Field Engineer', role: 'authority', department: 'Roads' },
    resolutionNotes: 'Patched defect on site',
    severity: 'high',
    operationalPriority: { contractVersion: '2.3.4', status: 'CALCULATED', score: 65 }
  };
  assert.notStrictEqual(getAssessmentType(modernOfficerResolution), 'FIELD_VERIFIED');
  assert.strictEqual(getAssessmentType(modernOfficerResolution), 'AI_SUPPORTED_ESTIMATE');
});

test('8.7: A bare assessmentType: "FIELD_VERIFIED" string label fails closed and does NOT produce FIELD_VERIFIED', () => {
  const bareAssessmentRecord = {
    severity: 'high',
    physicalSeverity: {
      provenance: {
        assessmentType: 'FIELD_VERIFIED',
        isFieldVerified: true,
        inspector: 'Ward 20 Junior Engineer'
      }
    },
    operationalPriority: { contractVersion: '2.3.4', status: 'CALCULATED', score: 70 }
  };
  assert.notStrictEqual(getAssessmentType(bareAssessmentRecord), 'FIELD_VERIFIED');
  assert.strictEqual(getAssessmentType(bareAssessmentRecord), 'AI_SUPPORTED_ESTIMATE');

  // Populated incidentId with bare string label also fails closed
  const populatedRecord = {
    severity: 'high',
    incidentId: {
      physicalSeverity: {
        provenance: {
          assessmentType: 'FIELD_VERIFIED'
        }
      }
    },
    operationalPriority: { contractVersion: '2.3.4', status: 'CALCULATED', score: 70 }
  };
  assert.notStrictEqual(getAssessmentType(populatedRecord), 'FIELD_VERIFIED');
  assert.strictEqual(getAssessmentType(populatedRecord), 'AI_SUPPORTED_ESTIMATE');

  // Label dictionary helper still preserves correct label translations
  assert.strictEqual(getAssessmentTypeLabel('FIELD_VERIFIED', 'en'), 'Field-Verified');
  assert.strictEqual(getAssessmentTypeLabel('FIELD_VERIFIED', 'mr'), 'फील्ड पडताळणी');
});

test('8.8: FIELD_CONFIRMED hazard evidence alone does NOT automatically verify the entire assessment', () => {
  const fieldHazardOnlyRecord = {
    severity: 'critical',
    operationalPriority: {
      contractVersion: '2.3.4',
      status: 'CALCULATED',
      hazardGovernance: {
        hazardSeverity: 'ACUTE_LETHAL',
        hazardEvidenceStatus: 'FIELD_CONFIRMED',
        isSafetyCriticalAcuteHazard: true
      }
    },
    physicalSeverity: {
      score: 75,
      provenance: {
        assessmentType: 'AI_SUPPORTED_ESTIMATE'
      }
    }
  };
  assert.notStrictEqual(getAssessmentType(fieldHazardOnlyRecord), 'FIELD_VERIFIED');
  assert.strictEqual(getAssessmentType(fieldHazardOnlyRecord), 'AI_SUPPORTED_ESTIMATE');
});

test('8.9: Legacy and unassessed records retain accurate presentation', () => {
  const legacyRecord = { severity: 'high', priorityScore: 65, operationalPriority: null };
  assert.strictEqual(getAssessmentType(legacyRecord), 'LEGACY_ESTIMATE');
  assert.strictEqual(getAssessmentTypeLabel('LEGACY_ESTIMATE', 'en'), 'Legacy Estimate');
  assert.strictEqual(getAssessmentTypeLabel('LEGACY_ESTIMATE', 'mr'), 'लेगसी अंदाज');

  const modernAIRecord = {
    severity: 'medium',
    operationalPriority: { contractVersion: '2.3.4', status: 'CALCULATED', score: 55 }
  };
  assert.strictEqual(getAssessmentType(modernAIRecord), 'AI_SUPPORTED_ESTIMATE');
  assert.strictEqual(getAssessmentTypeLabel('AI_SUPPORTED_ESTIMATE', 'en'), 'AI Estimate');
  assert.strictEqual(getAssessmentTypeLabel('AI_SUPPORTED_ESTIMATE', 'mr'), 'एआय अंदाज');

  const emptyRecord = { severity: null, priorityScore: null };
  assert.strictEqual(getAssessmentType(emptyRecord), 'UNASSESSED');
  assert.strictEqual(getAssessmentTypeLabel('UNASSESSED', 'en'), 'Unassessed');
  assert.strictEqual(getAssessmentTypeLabel('UNASSESSED', 'mr'), 'मूल्यांकन नाही');
});

// -------------------------------------------------------------
// Suite 9: Partial Assessment Strict Null Propagation
// -------------------------------------------------------------
console.log('\nSuite 9: Partial Assessment Strict Null Propagation');

test('9.1: When defectDimensions is UNAVAILABLE, overall physicalSeverity score is strictly null', () => {
  const res = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    defectDimensions: { status: 'UNAVAILABLE', score: null },
    materialDegradation: { degradationLevel: 'FRACTURED_SUBBASE', score: 12 },
    immediateHazard: { hazardLevel: 'CARRIAGEWAY_COLLISION', score: 18 }
  });
  assert.strictEqual(res.status, 'PARTIAL_ASSESSMENT');
  assert.strictEqual(res.score, null);
  assert.strictEqual(res.derivedLegacySeverity, null);
  assert(res.estimatedInterval !== null);
  assert.strictEqual(res.estimatedInterval.min, 30);
  assert.strictEqual(res.estimatedInterval.max, 70); // 30 + 40 (max dim)
});

console.log('\n================================================================');
console.log(`Phase 4E Test Summary: ${passed} / ${total} assertions passed (${Math.round((passed / total) * 100)}%)`);
console.log('================================================================');

if (passed !== total) {
  process.exit(1);
}
process.exit(0);
