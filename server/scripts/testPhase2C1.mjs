/**
 * CivicLens Phase 2C.1 Verification & Test Suite
 * Deterministic Physical Severity Engine & Three-State Semantics
 * Version: 2.3.4 (Post-Audit Corrective Patch)
 * 
 * Verifies all 20 original specifications + 11 post-audit corrective invariants:
 * - Pure deterministic calculation independent of external LLMs or databases
 * - VLM-assisted ordinal scale estimation without metric millimeter hallucination
 * - Removal of unsupported MODERATE default scale fallback
 * - Explicit defect absence handling (defectDetected === false => NOT_APPLICABLE, score 0)
 * - Missing defect status distinction (uncertain defectDetected does not infer absence)
 * - Positive vs negated anchor detection (e.g. "no tire visible" => NONE)
 * - Contradictory anchor observation resolution
 * - Unknown category biological risk safety (CAT-UNKN with unestablished biohazard => UNAVAILABLE)
 * - Preservation of hazard and biohazard limitation & rationale strings in breakdown
 * - Strict three-state component hygiene (CALCULATED, NOT_APPLICABLE, UNAVAILABLE)
 * - Strict null propagation (score null when any applicable component is UNAVAILABLE)
 * - Zero score fabrication (never convert UNAVAILABLE into 0)
 * - End-to-end raw VLM token extraction verification
 */

import { PhysicalSeverityEngine } from '../src/services/physicalSeverityEngine.js';
import { ContextualScaleEstimator, SCALE_TIERS } from '../src/services/severity/contextualScaleEstimator.js';
import { multimodalPipeline } from '../src/services/evidence/multimodalPipeline.js';
import { CANONICAL_SUBCATEGORIES } from '../src/taxonomy/canonicalTaxonomy.js';

const results = {
  passed: 0,
  failed: 0,
  total: 0,
  suites: []
};

function recordTest(suiteName, testName, passed, details = '') {
  results.total++;
  if (passed) {
    results.passed++;
    console.log(`  [PASS] ${testName} ${details ? `(${details})` : ''}`);
  } else {
    results.failed++;
    console.error(`  [FAIL] ${testName} - ${details}`);
  }
}

async function runTestSuite() {
  console.log('\n===============================================================');
  console.log(' CIVICLENS PHASE 2C.1 TEST SUITE (v2.3.4 CORRECTIVE PATCH)');
  console.log(' Deterministic Physical Severity Engine & Three-State Semantics');
  console.log(' Contract Version: 2.3.4');
  console.log('===============================================================\n');

  // =============================================================
  // SUITE 1: Standard Observable Defect Scenarios (Tests 1 - 3)
  // =============================================================
  console.log('--- SUITE 1: Standard Observable Defect Scenarios ---');

  // Test 1: Extensive Pothole with valid observable evidence
  // D=40 (EXTENSIVE), M=12 (FRACTURED_SUBBASE), H=18 (CARRIAGEWAY_COLLISION), E=0 (NOT_APPLICABLE) => 70 (high)
  const t1 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    defectDimensions: { scaleTier: 'EXTENSIVE', anchorType: 'TIRE', relativeRatio: 1.2 },
    materialDegradation: { degradationLevel: 'FRACTURED_SUBBASE' },
    immediateHazard: { hazardLevel: 'CARRIAGEWAY_COLLISION' }
    // E_bio is auto NOT_APPLICABLE for CAT-ROADS
  });
  recordTest('Standard Observable', 'Test 1: Extensive pothole computes S_phys = 70 with derivedLegacySeverity = "high"',
    t1.status === 'CALCULATED' &&
    t1.score === 70 &&
    t1.derivedLegacySeverity === 'high' &&
    t1.breakdown.defectDimensions.score === 40 &&
    t1.breakdown.materialDegradation.score === 12 &&
    t1.breakdown.immediateHazard.score === 18 &&
    t1.breakdown.biologicalContamination.status === 'NOT_APPLICABLE' &&
    t1.breakdown.biologicalContamination.score === 0,
    `score=${t1.score}, legacy=${t1.derivedLegacySeverity}, status=${t1.status}`);

  // Test 2: Minor Surface Crack
  // D=10 (MINOR), M=5 (SURFACE_WEAR), H=0 (NEGLIGIBLE_HAZARD), E=0 (NOT_APPLICABLE) => 15 (low)
  const t2 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-SURF',
    defectDimensions: { scaleTier: 'MINOR', anchorType: 'CURB', relativeRatio: 0.2 },
    materialDegradation: { degradationLevel: 'SURFACE_WEAR' },
    immediateHazard: { hazardLevel: 'NEGLIGIBLE_HAZARD' }
  });
  recordTest('Standard Observable', 'Test 2: Minor surface crack computes S_phys = 15 with derivedLegacySeverity = "low"',
    t2.status === 'CALCULATED' &&
    t2.score === 15 &&
    t2.derivedLegacySeverity === 'low' &&
    t2.breakdown.defectDimensions.score === 10 &&
    t2.breakdown.materialDegradation.score === 5 &&
    t2.breakdown.immediateHazard.score === 0,
    `score=${t2.score}, legacy=${t2.derivedLegacySeverity}`);

  // Test 3: Structural Collapse
  // D=40 (EXTENSIVE), M=20 (STRUCTURAL_COLLAPSE), H=25 (ACUTE_LETHAL_RISK), E=0 (NOT_APPLICABLE) => 85 (critical)
  const t3 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'PUBL-STRU',
    defectDimensions: { scaleTier: 'EXTENSIVE' },
    materialDegradation: { degradationLevel: 'STRUCTURAL_COLLAPSE' },
    immediateHazard: { hazardLevel: 'ACUTE_LETHAL_RISK' }
  });
  recordTest('Standard Observable', 'Test 3: Structural collapse computes S_phys = 85 with derivedLegacySeverity = "critical"',
    t3.status === 'CALCULATED' &&
    t3.score === 85 &&
    t3.derivedLegacySeverity === 'critical' &&
    t3.provenance.isMetricLabRequired === true,
    `score=${t3.score}, legacy=${t3.derivedLegacySeverity}, isMetricLabRequired=${t3.provenance.isMetricLabRequired}`);

  // =============================================================
  // SUITE 2: Physical Limits & Evidence Boundaries (Tests 4 - 6)
  // =============================================================
  console.log('\n--- SUITE 2: Physical Limits & Evidence Boundaries ---');

  // Test 4: Exposed Cable with unknown voltage (Photo cannot prove voltage)
  const t4 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ELEC-WIRE',
    defectDimensions: { scaleTier: 'MODERATE' }, // Capped at 30 for CAT-ELEC
    materialDegradation: { degradationLevel: 'NONE_INTACT' },
    immediateHazard: { hazardLevel: 'ACUTE_LETHAL_RISK' }
  });
  recordTest('Physical Limits', 'Test 4: Exposed cable assigns H=25, marks isMetricLabRequired, and documents photo cannot prove voltage',
    t4.breakdown.immediateHazard.score === 25 &&
    t4.provenance.isMetricLabRequired === true &&
    t4.breakdown.immediateHazard.hazardLevel === 'ACUTE_LETHAL_RISK' &&
    typeof t4.breakdown.immediateHazard.limitation === 'string' &&
    t4.breakdown.immediateHazard.limitation.includes('CANNOT establish electrical voltage'),
    `hazardScore=${t4.breakdown.immediateHazard.score}, isMetricLabRequired=${t4.provenance.isMetricLabRequired}`);

  // Test 5: Visible Organic Waste (Photo cannot prove pathogens/bacteria)
  const t5 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'SANI-GARB',
    defectDimensions: { scaleTier: 'MODERATE' },
    materialDegradation: { status: 'NOT_APPLICABLE', score: 0 },
    immediateHazard: { hazardLevel: 'NEGLIGIBLE_HAZARD' },
    biologicalContamination: { biohazardLevel: 'ORGANIC_DECAY_VECTOR' }
  });
  recordTest('Physical Limits', 'Test 5: Visible organic waste scores E=8 with explicit limitation that pathogen counts require lab testing',
    t5.breakdown.biologicalContamination.score === 8 &&
    t5.breakdown.biologicalContamination.biohazardLevel === 'ORGANIC_DECAY_VECTOR' &&
    t5.status === 'CALCULATED' &&
    typeof t5.breakdown.biologicalContamination.limitation === 'string' &&
    t5.breakdown.biologicalContamination.limitation.includes('Pathogen concentrations require laboratory testing'),
    `bioScore=${t5.breakdown.biologicalContamination.score}, total=${t5.score}`);

  // Test 6: Dry Inert Construction Debris (E_bio is NOT_APPLICABLE)
  const t6 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'SANI-C&D',
    defectDimensions: { scaleTier: 'MODERATE' },
    materialDegradation: { status: 'NOT_APPLICABLE', score: 0 },
    immediateHazard: { hazardLevel: 'NEGLIGIBLE_HAZARD' },
    biologicalContamination: { biohazardLevel: 'INERT_NON_BIOLOGICAL' }
  });
  recordTest('Physical Limits', 'Test 6: Dry inert construction debris sets E_bio to NOT_APPLICABLE with 0 points',
    t6.breakdown.biologicalContamination.status === 'NOT_APPLICABLE' &&
    t6.breakdown.biologicalContamination.score === 0,
    `bioStatus=${t6.breakdown.biologicalContamination.status}, bioScore=${t6.breakdown.biologicalContamination.score}`);

  // =============================================================
  // SUITE 3: Missing, Blurry & Occluded Imagery (Tests 7 - 11)
  // =============================================================
  console.log('\n--- SUITE 3: Missing, Blurry & Occluded Imagery ---');

  // Test 7: Missing Photograph (D_dim=null, M_mat=null => S_phys=null)
  const t7 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    visualEvidence: null,
    textualEvidence: { normalizedText: 'खड्डा पडला आहे' }
  });
  recordTest('Missing Imagery', 'Test 7: Missing photograph propagates score: null and derivedLegacySeverity: null',
    t7.score === null &&
    t7.status === 'UNAVAILABLE' &&
    t7.derivedLegacySeverity === null &&
    t7.breakdown.defectDimensions.status === 'UNAVAILABLE' &&
    t7.breakdown.materialDegradation.status === 'UNAVAILABLE',
    `score=${t7.score}, status=${t7.status}, missing=${t7.provenance.missingComponents.join(',')}`);

  // Test 8: Blurry Photograph (Q_vis < 25)
  const t8 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    visualEvidence: {
      status: 'INSUFFICIENT_EVIDENCE',
      imageQuality: { isUsable: false, blurScore: 12, flags: ['IMAGE_BLURRY'] }
    }
  });
  recordTest('Missing Imagery', 'Test 8: Blurry photograph rejects optical scaling and marks S_phys as UNAVAILABLE',
    t8.score === null &&
    t8.breakdown.defectDimensions.status === 'UNAVAILABLE' &&
    t8.derivedLegacySeverity === null,
    `score=${t8.score}, status=${t8.status}`);

  // Test 9: Occluded Defect
  const t9 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    defectDimensions: { status: 'UNAVAILABLE', score: null, scaleTier: 'UNASSESSED' },
    materialDegradation: { degradationLevel: 'FRACTURED_SUBBASE' },
    immediateHazard: { hazardLevel: 'CARRIAGEWAY_COLLISION' }
  });
  recordTest('Missing Imagery', 'Test 9: Occluded defect marks D_dim as UNAVAILABLE and propagates S_phys: null',
    t9.score === null &&
    t9.status === 'PARTIAL_ASSESSMENT' &&
    t9.provenance.missingComponents.includes('defectDimensions') &&
    t9.derivedLegacySeverity === null,
    `score=${t9.score}, status=${t9.status}, interval=[${t9.estimatedInterval?.min}, ${t9.estimatedInterval?.max}]`);

  // Test 10: Unobservable Material Degradation (e.g. submerged in water)
  const t10 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    defectDimensions: { scaleTier: 'MAJOR' },
    materialDegradation: { status: 'UNAVAILABLE', score: null, degradationLevel: 'UNASSESSED' },
    immediateHazard: { hazardLevel: 'CARRIAGEWAY_COLLISION' }
  });
  recordTest('Missing Imagery', 'Test 10: Unobservable material degradation yields PARTIAL_ASSESSMENT with S_phys: null',
    t10.score === null &&
    t10.status === 'PARTIAL_ASSESSMENT' &&
    t10.provenance.missingComponents.includes('materialDegradation') &&
    t10.derivedLegacySeverity === null,
    `score=${t10.score}, status=${t10.status}`);

  // Test 11: Unavailable biological evidence in drain
  const t11 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'DRAIN-SEWG',
    defectDimensions: { scaleTier: 'MODERATE' },
    materialDegradation: { degradationLevel: 'SURFACE_WEAR' },
    immediateHazard: { hazardLevel: 'PEDESTRIAN_TRIP_SKID' },
    biologicalContamination: { status: 'UNAVAILABLE', score: null, biohazardLevel: 'UNASSESSED' }
  });
  recordTest('Missing Imagery', 'Test 11: Unavailable biological evidence in DRAIN-SEWG propagates S_phys: null',
    t11.score === null &&
    t11.status === 'PARTIAL_ASSESSMENT' &&
    t11.provenance.missingComponents.includes('biologicalContamination') &&
    t11.derivedLegacySeverity === null,
    `score=${t11.score}, status=${t11.status}`);

  // =============================================================
  // SUITE 4: Category Applicability & Zero-Fabrication (Tests 12 - 16)
  // =============================================================
  console.log('\n--- SUITE 4: Category Applicability & Zero-Fabrication ---');

  // Test 12: Correct NOT_APPLICABLE handling (CAT-ROADS biohazard excluded under scoring taxonomy, contributes 0 pts)
  const t12 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    defectDimensions: { scaleTier: 'MODERATE' },
    materialDegradation: { degradationLevel: 'FRACTURED_SUBBASE' },
    immediateHazard: { hazardLevel: 'CARRIAGEWAY_COLLISION' }
  });
  recordTest('Category Applicability', 'Test 12: CAT-ROADS sets biohazard NOT_APPLICABLE (0 pts) under scoring taxonomy (does not establish biological safety)',
    t12.breakdown.biologicalContamination.status === 'NOT_APPLICABLE' &&
    t12.breakdown.biologicalContamination.score === 0 &&
    t12.status === 'CALCULATED' &&
    t12.score === 50,
    `bioStatus=${t12.breakdown.biologicalContamination.status}, totalScore=${t12.score}`);

  // Test 13: Strict Rejection of Converting UNAVAILABLE into 0
  const t13 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    defectDimensions: { status: 'UNAVAILABLE', score: null },
    materialDegradation: { degradationLevel: 'FRACTURED_SUBBASE' },
    immediateHazard: { hazardLevel: 'CARRIAGEWAY_COLLISION' }
  });
  recordTest('Zero Fabrication', 'Test 13: UNAVAILABLE component is NEVER converted into 0 points to fabricate a score',
    t13.score === null &&
    t13.breakdown.defectDimensions.score === null &&
    t13.status === 'PARTIAL_ASSESSMENT',
    `d_dim_score=${t13.breakdown.defectDimensions.score}, overallScore=${t13.score}`);

  // Test 14: Composite Score Upper Bound Clamped at 100
  const t14 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'DRAIN-SEWG',
    defectDimensions: { scaleTier: 'EXTENSIVE', score: 40 },
    materialDegradation: { degradationLevel: 'STRUCTURAL_COLLAPSE', score: 20 },
    immediateHazard: { hazardLevel: 'ACUTE_LETHAL_RISK', score: 25 },
    biologicalContamination: { biohazardLevel: 'TOXIC_EFFLUENT_VECTOR', score: 15 }
  });
  const t14_over = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'DRAIN-SEWG',
    defectDimensions: { score: 40 },
    materialDegradation: { score: 25 },
    immediateHazard: { score: 30 },
    biologicalContamination: { score: 20 }
  });
  recordTest('Boundary & Clamping', 'Test 14: Composite score strictly clamped at max 100 points',
    t14.score === 100 &&
    t14_over.score === 100 &&
    t14.derivedLegacySeverity === 'critical',
    `exactSumScore=${t14.score}, overshotScore=${t14_over.score}`);

  // Test 15: Composite Score Null Propagation
  const t15 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    defectDimensions: { scaleTier: 'MODERATE' },
    materialDegradation: { degradationLevel: 'SURFACE_WEAR' },
    immediateHazard: { status: 'UNAVAILABLE', score: null }
  });
  recordTest('Null Propagation', 'Test 15: If any applicable component is UNAVAILABLE, S_phys is strictly null',
    t15.score === null &&
    t15.status === 'PARTIAL_ASSESSMENT',
    `score=${t15.score}, status=${t15.status}`);

  // Test 16: Legacy Severity Null Propagation
  const t16 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    defectDimensions: { status: 'UNAVAILABLE', score: null },
    materialDegradation: { status: 'UNAVAILABLE', score: null },
    immediateHazard: { status: 'UNAVAILABLE', score: null }
  });
  recordTest('Null Propagation', 'Test 16: derivedLegacySeverity is strictly null when S_phys is null (No default "medium")',
    t16.derivedLegacySeverity === null &&
    t16.score === null &&
    t16.derivedLegacySeverity !== 'medium' &&
    t16.derivedLegacySeverity !== 'critical',
    `derivedLegacySeverity=${t16.derivedLegacySeverity}`);

  // =============================================================
  // SUITE 5: Provenance, Boundaries & Pipeline (Tests 17 - 20)
  // =============================================================
  console.log('\n--- SUITE 5: Provenance, Boundaries & Pipeline ---');

  // Test 17: Evidence Provenance Preservation
  const t17 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    defectDimensions: { scaleTier: 'MODERATE' },
    materialDegradation: { degradationLevel: 'FRACTURED_SUBBASE' },
    immediateHazard: { hazardLevel: 'CARRIAGEWAY_COLLISION' }
  });
  recordTest('Provenance Preservation', 'Test 17: Provenance preserves engineVersion (2.3.4), formulaApplied, timestamp, and missing list',
    t17.contractVersion === '2.3.4' &&
    t17.provenance.engineVersion === '2.3.4' &&
    t17.provenance.formulaApplied === 'S_phys = min(100, D_dim + M_mat + H_haz + E_bio)' &&
    typeof t17.provenance.evaluatedAt === 'string' &&
    Array.isArray(t17.provenance.missingComponents) &&
    t17.provenance.missingComponents.length === 0,
    `version=${t17.provenance.engineVersion}, formula=${t17.provenance.formulaApplied}`);

  // Test 18: Invalid Component Score Rejection / Boundary Sanitation
  const t18 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    defectDimensions: { score: -50 },
    materialDegradation: { score: 999 },
    immediateHazard: { score: -10 }
  });
  recordTest('Boundary Validation', 'Test 18: Handles out-of-bounds component numbers safely via strict boundary clamping',
    t18.breakdown.defectDimensions.score === 0 &&
    t18.breakdown.materialDegradation.score === 20 &&
    t18.breakdown.immediateHazard.score === 0 &&
    t18.score === 20,
    `d_dim=${t18.breakdown.defectDimensions.score}, m_mat=${t18.breakdown.materialDegradation.score}, total=${t18.score}`);

  // Test 19: Invalid Taxonomy Handling with Unestablished Biological Risk
  const t19 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'INVALID-XYZ',
    defectDimensions: { scaleTier: 'MINOR' },
    materialDegradation: { degradationLevel: 'SURFACE_WEAR' },
    immediateHazard: { hazardLevel: 'NEGLIGIBLE_HAZARD' }
  });
  recordTest('Taxonomy Fallback', 'Test 19: Unrecognized subcategory falls back to CAT-UNKN; without bio evidence, biohazard is UNAVAILABLE and S_phys is null',
    t19.score === null &&
    t19.status === 'PARTIAL_ASSESSMENT' &&
    t19.breakdown.biologicalContamination.status === 'UNAVAILABLE' &&
    t19.breakdown.biologicalContamination.score === null,
    `score=${t19.score}, status=${t19.status}, bioStatus=${t19.breakdown.biologicalContamination.status}`);

  // Test 20: Existing Phase 2B Multimodal Pipeline Compatibility
  const pipeRes = await multimodalPipeline.process({
    description: 'रस्त्यावर मोठा खड्डा पडला आहे, अपघात होण्याची भीती आहे.',
    imageUrl: '', // Text-only single modality
    coordinates: [73.8159, 18.6231]
  });
  const t20 = PhysicalSeverityEngine.evaluateFromPhase2B(pipeRes);
  recordTest('Phase 2B Pipeline Integration', 'Test 20: Feeds raw Phase 2B multimodalPipeline output directly into PhysicalSeverityEngine',
    t20 !== null &&
    t20.contractVersion === '2.3.4' &&
    t20.score === null &&
    t20.status === 'UNAVAILABLE' &&
    t20.derivedLegacySeverity === null &&
    pipeRes.physicalSeverity !== undefined,
    `contractVersion=${t20.contractVersion}, status=${t20.status}, score=${t20.score}`);

  // =============================================================
  // SUITE 6: Domain Specific Invariants & RVAG Anchors (Tests 21 - 25)
  // =============================================================
  console.log('\n--- SUITE 6: Domain Specific Invariants & RVAG Anchors ---');

  // Test 21: Synthetic Fixture - Open Manhole Hypothesis
  const t21 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-MANH',
    defectDimensions: { scaleTier: 'MAJOR', score: 30 },
    materialDegradation: { degradationLevel: 'FRACTURED_SUBBASE', score: 12 },
    immediateHazard: { hazardLevel: 'ACUTE_LETHAL_RISK', score: 25 },
    biologicalContamination: { biohazardLevel: 'TOXIC_EFFLUENT_VECTOR', score: 15 }
  });
  recordTest('Synthetic Fixture', 'Test 21: Open manhole synthetic design hypothesis scores 82 points with critical severity',
    t21.score === 82 &&
    t21.derivedLegacySeverity === 'critical' &&
    t21.provenance.isMetricLabRequired === true,
    `score=${t21.score}, legacy=${t21.derivedLegacySeverity}`);

  // Test 22: RVAG Bounding Ratio with Tire Anchor
  const t22 = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      cloudVLM: {
        detectedObjects: ['tire', 'asphalt'],
        rawObservations: 'Pothole next to front vehicle tire'
      },
      rvag: { anchorType: 'TIRE', relativeRatio: 1.1 }
    }
  });
  recordTest('RVAG Estimation', 'Test 22: RVAG ratio > 1.0 against vehicle tire correctly estimates EXTENSIVE (40 pts)',
    t22.scaleTier === 'EXTENSIVE' &&
    t22.score === 40 &&
    t22.anchorType === 'TIRE' &&
    t22.relativeRatio === 1.1 &&
    t22.evidenceSource === 'EXTERNAL_RVAG_RATIO_INPUT',
    `scaleTier=${t22.scaleTier}, score=${t22.score}, anchor=${t22.anchorType}, source=${t22.evidenceSource}`);

  // Test 23: Sanitation Loose Waste (Container NOT_APPLICABLE)
  const t23 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'SANI-GARB',
    hasPhysicalContainer: false,
    defectDimensions: { scaleTier: 'MODERATE' },
    immediateHazard: { hazardLevel: 'NEGLIGIBLE_HAZARD' },
    biologicalContamination: { biohazardLevel: 'ORGANIC_DECAY_VECTOR' }
  });
  recordTest('Sanitation Rules', 'Test 23: Loose sanitation garbage on open ground sets M_mat to NOT_APPLICABLE (0 pts)',
    t23.breakdown.materialDegradation.status === 'NOT_APPLICABLE' &&
    t23.breakdown.materialDegradation.score === 0 &&
    t23.score === 28,
    `m_mat_status=${t23.breakdown.materialDegradation.status}, total=${t23.score}`);

  // Test 24: Sanitation Overflow with Broken Container
  const t24 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'SANI-OVRF',
    hasPhysicalContainer: true,
    defectDimensions: { scaleTier: 'MODERATE' },
    materialDegradation: { degradationLevel: 'FRACTURED_SUBBASE' },
    immediateHazard: { hazardLevel: 'NEGLIGIBLE_HAZARD' },
    biologicalContamination: { biohazardLevel: 'ORGANIC_DECAY_VECTOR' }
  });
  recordTest('Sanitation Rules', 'Test 24: Overflowing container with fractured bin evaluates M_mat = 12 pts',
    t24.breakdown.materialDegradation.status === 'CALCULATED' &&
    t24.breakdown.materialDegradation.score === 12 &&
    t24.score === 40,
    `m_mat_score=${t24.breakdown.materialDegradation.score}, total=${t24.score}`);

  // Test 25: Electrical Category Dimension Cap (Capped at 30 pts)
  const t25 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ELEC-WIRE',
    defectDimensions: { scaleTier: 'EXTENSIVE', score: 40 },
    materialDegradation: { degradationLevel: 'NONE_INTACT', score: 0 },
    immediateHazard: { hazardLevel: 'ACUTE_LETHAL_RISK', score: 25 }
  });
  recordTest('Category Caps', 'Test 25: CAT-ELEC enforces max research cap of 30 pts on D_dim',
    t25.breakdown.defectDimensions.score === 30 &&
    t25.score === 55,
    `d_dim_score=${t25.breakdown.defectDimensions.score}, total=${t25.score}`);

  // =============================================================
  // SUITE 7: Post-Audit Corrective Invariants (Tests 26 - 36)
  // =============================================================
  console.log('\n--- SUITE 7: Post-Audit Corrective Invariants (v2.3.4 Patch) ---');

  // Test 26: Explicit Defect Absence Handling
  // If visualEvidence.defectDetected === false, dimension is NOT_APPLICABLE (0 pts)
  // Test 26: Model-Inferred Defect Absence (defectDetected === false)
  const t26 = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: false,
      cloudVLM: { rawObservations: 'Clean smooth asphalt street with no visible damage', detectedObjects: [] }
    }
  });
  recordTest('Post-Audit Invariants', 'Test 26: Model-inferred defect absence (defectDetected === false) sets D_dim to NOT_APPLICABLE with 0 pts and MODEL_INFERRED_ABSENCE source',
    t26.status === 'NOT_APPLICABLE' &&
    t26.score === 0 &&
    t26.scaleTier === 'NONE_DETECTED' &&
    t26.evidenceSource === 'MODEL_INFERRED_ABSENCE' &&
    t26.limitations.includes('Automated model inference') &&
    !t26.limitations.includes('Verified defect absence'),
    `status=${t26.status}, score=${t26.score}, tier=${t26.scaleTier}, source=${t26.evidenceSource}`);

  // Test 27: Missing Defect Status (defectDetected: null) Does NOT Infer Absence
  const t27 = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: null, // Uncertain status
      cloudVLM: { rawObservations: 'Street scene', detectedObjects: [] }
    }
  });
  recordTest('Post-Audit Invariants', 'Test 27: Missing defect status does not infer absence; without scale cues evaluates to UNAVAILABLE (null score)',
    t27.status === 'UNAVAILABLE' &&
    t27.score === null &&
    t27.scaleTier === 'UNASSESSED',
    `status=${t27.status}, score=${t27.score}`);

  // Test 28: Defect Detected but NO Scale Evidence (Zero Fabrication Rule)
  // When defect is detected but no ratio, no VLM tier, and no keywords exist, MUST NOT default to MODERATE (20 pts)
  const t28 = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'A pothole is visible on the street surface.',
        detectedObjects: ['asphalt', 'hole'],
        estimatedPhysicalScale: null
      }
    }
  });
  recordTest('Post-Audit Invariants', 'Test 28: Defect detected without scale evidence returns UNAVAILABLE (Never defaults to MODERATE / 20 pts)',
    t28.status === 'UNAVAILABLE' &&
    t28.score === null &&
    t28.scaleTier === 'UNASSESSED' &&
    t28.score !== 20,
    `status=${t28.status}, score=${t28.score}, tier=${t28.scaleTier}`);

  // Test 29: Positive Anchor Mention
  const t29 = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'A deep pothole is visible right next to the front car wheel tire.',
        detectedObjects: ['car wheel'],
        estimatedPhysicalScale: 'MAJOR'
      }
    }
  });
  recordTest('Post-Audit Invariants', 'Test 29: Positive anchor mention ("front car wheel tire") correctly detects TIRE anchor',
    t29.anchorType === 'TIRE' &&
    t29.scaleTier === 'MAJOR' &&
    t29.score === 30,
    `anchor=${t29.anchorType}, tier=${t29.scaleTier}, score=${t29.score}`);

  // Test 30: Negated Anchor Mention ("no tire visible")
  const t30 = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'There is no tire or wheel visible near the pavement crack.',
        detectedObjects: ['asphalt crack'],
        estimatedPhysicalScale: 'MINOR'
      }
    }
  });
  recordTest('Post-Audit Invariants', 'Test 30: Negated anchor mention ("no tire or wheel visible") rejects TIRE detection (yields anchorType: NONE)',
    t30.anchorType === 'NONE' &&
    t30.scaleTier === 'MINOR' &&
    t30.score === 10,
    `anchor=${t30.anchorType}, tier=${t30.scaleTier}`);

  // Test 31: Contradictory Anchor Observations
  const t31 = ContextualScaleEstimator.estimate({
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'Pothole visible with conflicting reference markers.',
        detectedObjects: ['tire', 'curbstone'], // Multiple contradictory anchors
        estimatedPhysicalScale: 'MODERATE'
      }
    }
  });
  recordTest('Post-Audit Invariants', 'Test 31: Contradictory anchor observations resolve to anchorType: NONE without fabricating primary reference',
    t31.anchorType === 'NONE' &&
    t31.scaleTier === 'MODERATE' &&
    t31.score === 20,
    `anchor=${t31.anchorType}, score=${t31.score}`);

  // Test 32: Unknown Category (CAT-UNKN) with Plausible Biological Evidence
  const t32 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'UNKN-GENR',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      cloudVLM: {
        rawObservations: 'Severe blackwater sewage overflowing onto road with foul odor',
        detectedObjects: ['blackwater effluent'],
        estimatedPhysicalScale: 'MAJOR'
      }
    },
    textualEvidence: { normalizedText: 'गटाराचे घाण पाणी रस्त्यावर वाहत आहे' },
    immediateHazard: { hazardLevel: 'NEGLIGIBLE_HAZARD' },
    materialDegradation: { degradationLevel: 'NONE_INTACT' }
  });
  recordTest('Post-Audit Invariants', 'Test 32: Unknown category (CAT-UNKN) with sewage evidence evaluates biohazard to TOXIC_EFFLUENT_VECTOR (15 pts)',
    t32.breakdown.biologicalContamination.status === 'CALCULATED' &&
    t32.breakdown.biologicalContamination.score === 15 &&
    t32.breakdown.biologicalContamination.biohazardLevel === 'TOXIC_EFFLUENT_VECTOR',
    `bioStatus=${t32.breakdown.biologicalContamination.status}, bioScore=${t32.breakdown.biologicalContamination.score}`);

  // Test 33: Unknown Category (CAT-UNKN) with Insufficient Biological Evidence
  const t33 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'UNKN-GENR',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      cloudVLM: {
        rawObservations: 'Unidentified metal object resting on public street',
        detectedObjects: ['metal scrap'],
        estimatedPhysicalScale: 'MINOR'
      }
    },
    textualEvidence: { normalizedText: 'रस्त्यावर काहीतरी पडले आहे' },
    immediateHazard: { hazardLevel: 'NEGLIGIBLE_HAZARD' },
    materialDegradation: { degradationLevel: 'NONE_INTACT' }
  });
  recordTest('Post-Audit Invariants', 'Test 33: Unknown category (CAT-UNKN) without bio cues marks biohazard UNAVAILABLE and propagates S_phys: null',
    t33.score === null &&
    t33.status === 'PARTIAL_ASSESSMENT' &&
    t33.breakdown.biologicalContamination.status === 'UNAVAILABLE' &&
    t33.breakdown.biologicalContamination.score === null &&
    t33.derivedLegacySeverity === null,
    `score=${t33.score}, bioStatus=${t33.breakdown.biologicalContamination.status}`);

  // Test 34: Preservation of Hazard and Biohazard Limitation & Rationale Strings in Output
  const t34 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ELEC-WIRE',
    defectDimensions: { scaleTier: 'EXTENSIVE', score: 30 },
    materialDegradation: { degradationLevel: 'NONE_INTACT', score: 0 },
    immediateHazard: { hazardLevel: 'ACUTE_LETHAL_RISK' }
  });
  recordTest('Post-Audit Invariants', 'Test 34: Hazard rationale and explicit voltage disclaimer are preserved in output breakdown',
    typeof t34.breakdown.immediateHazard.rationale === 'string' &&
    typeof t34.breakdown.immediateHazard.limitation === 'string' &&
    t34.breakdown.immediateHazard.limitation.includes('CANNOT establish electrical voltage') &&
    typeof t34.breakdown.biologicalContamination.limitation === 'string',
    `hasLimitation=${Boolean(t34.breakdown.immediateHazard.limitation)}`);

  // Test 35: Strict Null Propagation Through Complete Multimodal Pipeline
  const pipeResTextOnly = await multimodalPipeline.process({
    description: 'रस्त्यावर खड्डा पडला आहे पण फोटो नाही',
    imageUrl: '', // No photo
    coordinates: [73.8159, 18.6231]
  });
  recordTest('Post-Audit Invariants', 'Test 35: Text-only pipeline submission propagates physicalSeverity: null and derivedLegacySeverity: null',
    pipeResTextOnly.physicalSeverity !== undefined &&
    pipeResTextOnly.physicalSeverity.score === null &&
    pipeResTextOnly.physicalSeverity.status === 'UNAVAILABLE' &&
    pipeResTextOnly.physicalSeverity.derivedLegacySeverity === null,
    `pipeStatus=${pipeResTextOnly.physicalSeverity?.status}, pipeScore=${pipeResTextOnly.physicalSeverity?.score}`);

  // Test 36: Raw VLM Token Extraction Path (Non-Synthetic Overrides)
  const t36 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      defectDetected: true,
      cloudVLM: {
        rawObservations: 'A large deep crater with coarse fractured subbase aggregate is located in the active traffic lane next to a curb.',
        detectedObjects: ['curbstone', 'fractured asphalt'],
        surfaceMaterial: 'fractured bitumen',
        estimatedPhysicalScale: 'MAJOR'
      }
    },
    textualEvidence: { normalizedText: 'मोठा खड्डा' }
  });
  recordTest('Post-Audit Invariants', 'Test 36: Raw VLM tokens successfully exercise end-to-end extraction (D=30, M=12, H=18 => S_phys=60, high)',
    t36.status === 'CALCULATED' &&
    t36.breakdown.defectDimensions.scaleTier === 'MAJOR' &&
    t36.breakdown.defectDimensions.score === 30 &&
    t36.breakdown.materialDegradation.score === 12 &&
    t36.breakdown.immediateHazard.score === 18 &&
    t36.score === 60 &&
    t36.derivedLegacySeverity === 'high',
    `score=${t36.score}, legacy=${t36.derivedLegacySeverity}, d_score=${t36.breakdown.defectDimensions.score}, m_score=${t36.breakdown.materialDegradation.score}`);

  // --- SUITE 8: Biological Contamination Provenance & Category Safety Gate (v2.3.5) ---
  console.log('\n--- SUITE 8: Biological Contamination Provenance & Category Safety Gate (v2.3.5) ---');

  // Test 37: Unknown Category + "clean water" in Citizen Text (Safety Gate: NEVER NOT_APPLICABLE / 0 pts)
  const t37 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'UNKN-GENR',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      cloudVLM: { rawObservations: 'Unknown object in street scene', detectedObjects: [] }
    },
    textualEvidence: { normalizedText: 'रस्त्यावर clean water आणि स्वच्छ पाणी साचले आहे' }
  });
  recordTest('Biohazard Safety Gate', 'Test 37: Unknown category + "clean water" in citizen text preserves UNAVAILABLE (Never NOT_APPLICABLE/0)',
    t37.breakdown.biologicalContamination.status === 'UNAVAILABLE' &&
    t37.breakdown.biologicalContamination.score === null &&
    t37.breakdown.biologicalContamination.biohazardLevel === 'UNASSESSED' &&
    t37.breakdown.biologicalContamination.evidenceSource === 'CITIZEN_REPORTED_TEXT',
    `status=${t37.breakdown.biologicalContamination.status}, score=${t37.breakdown.biologicalContamination.score}, source=${t37.breakdown.biologicalContamination.evidenceSource}`);

  // Test 38: Unknown Category + "rubble" in Citizen Text (Safety Gate: NEVER NOT_APPLICABLE / 0 pts)
  const t38 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'UNKN-GENR',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      cloudVLM: { rawObservations: 'Unidentified roadside feature', detectedObjects: [] }
    },
    textualEvidence: { normalizedText: 'रस्त्यावर rubble आणि दगड पडले आहेत' }
  });
  recordTest('Biohazard Safety Gate', 'Test 38: Unknown category + "rubble" in citizen text preserves UNAVAILABLE (Never NOT_APPLICABLE/0)',
    t38.breakdown.biologicalContamination.status === 'UNAVAILABLE' &&
    t38.breakdown.biologicalContamination.score === null &&
    t38.breakdown.biologicalContamination.biohazardLevel === 'UNASSESSED',
    `status=${t38.breakdown.biologicalContamination.status}, score=${t38.breakdown.biologicalContamination.score}`);

  // Test 39: Unknown Category + "dry plastic" / "inert" in Citizen Text (Safety Gate: NEVER NOT_APPLICABLE / 0 pts)
  const t39 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'UNKN-GENR',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      cloudVLM: { rawObservations: 'Unidentified scattered items', detectedObjects: [] }
    },
    textualEvidence: { normalizedText: 'फक्त dry plastic आणि dry debris आहे, काही धोका नाही' }
  });
  recordTest('Biohazard Safety Gate', 'Test 39: Unknown category + "dry plastic" / "inert" in citizen text preserves UNAVAILABLE (Never NOT_APPLICABLE/0)',
    t39.breakdown.biologicalContamination.status === 'UNAVAILABLE' &&
    t39.breakdown.biologicalContamination.score === null &&
    t39.breakdown.biologicalContamination.biohazardLevel === 'UNASSESSED',
    `status=${t39.breakdown.biologicalContamination.status}, score=${t39.breakdown.biologicalContamination.score}`);

  // Test 40: Unknown Category + Sewage Reported ONLY by Citizen (Visual Does NOT Substantiate)
  const t40 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'UNKN-GENR',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      cloudVLM: { rawObservations: 'Clean dry asphalt pavement with no liquid pooling', detectedObjects: [] }
    },
    textualEvidence: { normalizedText: 'गटाराचे घाण पाणी रस्त्यावर सांडले आहे sewage overflow' }
  });
  recordTest('Biohazard Safety Gate', 'Test 40: Unknown category + sewage reported ONLY by citizen returns UNAVAILABLE with CITIZEN_REPORTED_TEXT source',
    t40.breakdown.biologicalContamination.status === 'UNAVAILABLE' &&
    t40.breakdown.biologicalContamination.score === null &&
    t40.breakdown.biologicalContamination.evidenceSource === 'CITIZEN_REPORTED_TEXT' &&
    t40.breakdown.biologicalContamination.rationale.includes('Citizen text reports biological contamination') &&
    t40.breakdown.biologicalContamination.limitation.includes('triggers human inspection triage'),
    `status=${t40.breakdown.biologicalContamination.status}, source=${t40.breakdown.biologicalContamination.evidenceSource}`);

  // Test 41: Unknown Category + Visually Supported Sewage Pooling
  const t41 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'UNKN-GENR',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      cloudVLM: { rawObservations: 'Dark sewage overflow pooling across pedestrian walkway with foul odor', detectedObjects: ['sewage pool'] }
    },
    textualEvidence: { normalizedText: 'रस्त्यावर काहीतरी साचले आहे' }
  });
  recordTest('Biohazard Safety Gate', 'Test 41: Unknown category + visually supported sewage pooling evaluates to CALCULATED (15 pts) with AI_SUPPORTED_VISUAL_OBSERVATION',
    t41.breakdown.biologicalContamination.status === 'CALCULATED' &&
    t41.breakdown.biologicalContamination.score === 15 &&
    t41.breakdown.biologicalContamination.biohazardLevel === 'TOXIC_EFFLUENT_VECTOR' &&
    t41.breakdown.biologicalContamination.evidenceSource === 'AI_SUPPORTED_VISUAL_OBSERVATION' &&
    t41.breakdown.biologicalContamination.limitation.includes('laboratory-only verification'),
    `score=${t41.breakdown.biologicalContamination.score}, source=${t41.breakdown.biologicalContamination.evidenceSource}`);

  // Test 42: Unknown Category + Visually Supported Carcass
  const t42 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'UNKN-GENR',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      cloudVLM: { rawObservations: 'Decomposing animal carcass on street shoulder', detectedObjects: ['dead animal'] }
    },
    textualEvidence: { normalizedText: 'रस्त्यावर काहीतरी पडले आहे' }
  });
  recordTest('Biohazard Safety Gate', 'Test 42: Unknown category + visually supported carcass evaluates to CALCULATED (15 pts) with AI_SUPPORTED_VISUAL_OBSERVATION',
    t42.breakdown.biologicalContamination.status === 'CALCULATED' &&
    t42.breakdown.biologicalContamination.score === 15 &&
    t42.breakdown.biologicalContamination.biohazardLevel === 'TOXIC_EFFLUENT_VECTOR' &&
    t42.breakdown.biologicalContamination.evidenceSource === 'AI_SUPPORTED_VISUAL_OBSERVATION',
    `score=${t42.breakdown.biologicalContamination.score}, source=${t42.breakdown.biologicalContamination.evidenceSource}`);

  // Test 43: Physical Infrastructure Category-Based Exclusion (CAT-ROADS, CAT-ELEC, CAT-PUBL)
  const t43 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'ROAD-POTH',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      cloudVLM: { rawObservations: 'Pothole on asphalt carriageway', detectedObjects: ['pothole'] }
    },
    textualEvidence: { normalizedText: 'खड्डा पडला आहे' }
  });
  recordTest('Biohazard Safety Gate', 'Test 43: Physical infrastructure category sets biohazard NOT_APPLICABLE (0 pts) under scoring taxonomy (does not establish biological safety)',
    t43.breakdown.biologicalContamination.status === 'NOT_APPLICABLE' &&
    t43.breakdown.biologicalContamination.score === 0 &&
    t43.breakdown.biologicalContamination.biohazardLevel === 'INERT_NON_BIOLOGICAL' &&
    t43.breakdown.biologicalContamination.evidenceSource === 'CATEGORY_APPLICABILITY_RULE',
    `status=${t43.breakdown.biologicalContamination.status}, source=${t43.breakdown.biologicalContamination.evidenceSource}`);

  // Test 44: Contradictory Evidence (Citizen text claims clean water, but visual analysis observes raw sewage overflow)
  const t44 = PhysicalSeverityEngine.evaluate({
    canonicalSubcategory: 'UNKN-GENR',
    visualEvidence: {
      status: 'COMPLETED',
      imageQuality: { isUsable: true, flags: [] },
      cloudVLM: { rawObservations: 'Severe blackwater sewage effluent overflowing road', detectedObjects: ['sewage pool'] }
    },
    textualEvidence: { normalizedText: 'काही विशेष नाही, फक्त clean water आहे' } // Citizen mistakenly claims clean water
  });
  recordTest('Biohazard Safety Gate', 'Test 44: Contradictory evidence (citizen says clean water, visual observes sewage): visual sewage takes precedence (15 pts)',
    t44.breakdown.biologicalContamination.status === 'CALCULATED' &&
    t44.breakdown.biologicalContamination.score === 15 &&
    t44.breakdown.biologicalContamination.biohazardLevel === 'TOXIC_EFFLUENT_VECTOR' &&
    t44.breakdown.biologicalContamination.evidenceSource === 'AI_SUPPORTED_VISUAL_OBSERVATION',
    `score=${t44.breakdown.biologicalContamination.score}, source=${t44.breakdown.biologicalContamination.evidenceSource}`);

  console.log('\n===============================================================');
  console.log(` SUMMARY: ${results.passed} PASSED / ${results.failed} FAILED (${results.total} total)`);
  console.log('===============================================================\n');

  if (results.failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

runTestSuite().catch(err => {
  console.error('[TestRunner] Unhandled failure:', err);
  process.exit(1);
});
