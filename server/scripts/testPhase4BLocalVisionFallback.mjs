/**
 * CivicLens Phase 4B Test Suite: Local Vision Fallback Semantics Correction
 * Validates MobileNetV3 4-class fallback behavior, three-state null semantics,
 * and downstream late fusion / routing invariants.
 */

import sharp from 'sharp';
import { VisualExtractor, visualExtractor } from '../src/services/evidence/visualExtractor.js';
import { multimodalPipeline } from '../src/services/evidence/multimodalPipeline.js';
import { LateFusionEngine } from '../src/services/evidence/lateFusionEngine.js';
import { EvidenceRepresentationBuilder } from '../src/services/evidence/evidenceRepresentation.js';
import { ContextualScaleEstimator } from '../src/services/severity/contextualScaleEstimator.js';
import { localVisionService } from '../src/services/localVisionService.js';

let passed = 0;
let failed = 0;

function assert(description, condition, details = '') {
  if (condition) {
    console.log(`  ✓ PASS: ${description}${details ? ` (${details})` : ''}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${description}${details ? ` (${details})` : ''}`);
    failed++;
  }
}

async function runTests() {
  console.log('================================================================');
  console.log(' CIVICLENS PHASE 4B: LOCAL VISION FALLBACK SEMANTICS TEST SUITE');
  console.log(' MobileNetV3 Fallback, Three-State Semantics & Fusion Invariants');
  console.log('================================================================\n');

  // Create a high-contrast sharp image with strong edges to pass Laplacian blur test
  const validSharpBuffer = await sharp({
    create: { width: 400, height: 400, channels: 3, background: { r: 120, g: 120, b: 120 } }
  }).composite([
    { input: Buffer.from('<svg><rect x="50" y="50" width="300" height="300" fill="#000" /><circle cx="200" cy="200" r="80" fill="#fff" /></svg>'), top: 0, left: 0 }
  ]).jpeg().toBuffer();

  const originalPredict = localVisionService.predict;
  const originalGetClient = visualExtractor.getClient;
  const originalClient = visualExtractor.client;

  try {
    // -------------------------------------------------------------
    // TEST 1: Cloud vision unavailable + non_pothole + electrical complaint text
    // -------------------------------------------------------------
    console.log('--- TEST 1: Cloud Vision Unavailable + non_pothole + Electrical Complaint Text ---');
    visualExtractor.getClient = () => null; // Simulate Cloud VLM offline
    visualExtractor.client = null;
    localVisionService.predict = async () => ({
      predictedClass: 'non_pothole',
      confidence: 0.88,
      defectDetected: false
    });

    const electricalResult = await multimodalPipeline.process({
      description: 'Street light pole is broken and electric wires are sparking near market',
      imageUrl: 'data:image/jpeg;base64,' + validSharpBuffer.toString('base64')
    });

    assert('1.1 Visual evidence status is COMPLETED',
      electricalResult.evidence.visualEvidence.status === 'COMPLETED');
    assert('1.2 Visual defectDetected is strictly null (visually unassessed, NOT false)',
      electricalResult.evidence.visualEvidence.defectDetected === null);
    assert('1.3 Visual primarySubcategory is UNKN-GENR',
      electricalResult.evidence.visualEvidence.primarySubcategory === 'UNKN-GENR');
    assert('1.4 Visual candidateSubcategories is empty',
      electricalResult.evidence.visualEvidence.candidateSubcategories.length === 0);
    assert('1.5 Local classifier prediction preserved in localClassifier',
      electricalResult.evidence.visualEvidence.localClassifier?.predictedClass === 'non_pothole');
    assert('1.6 Provenance indicates local fallback used',
      electricalResult.evidence.visualEvidence.provenance.fallbackToLocalUsed === true);
    assert('1.7 Classification canonicalSubcategory is an electrical subcategory',
      ['ELEC-WIRE', 'ELEC-POLE', 'ELEC-SPRK', 'ELEC-DARK'].includes(electricalResult.classification.canonicalSubcategory),
      `subcat=${electricalResult.classification.canonicalSubcategory}`);
    assert('1.8 Classification decisionState is PROVISIONAL (never CONFIRMED without visual match)',
      electricalResult.classification.decisionState === 'PROVISIONAL');
    assert('1.9 Assigned department is Central Triage Desk (no auto-dispatch)',
      electricalResult.classification.assignedDepartment === 'Central Triage Desk');
    assert('1.10 Routing status is PROVISIONAL_INSPECTION_REQUIRED',
      electricalResult.classification.routingStatus === 'PROVISIONAL_INSPECTION_REQUIRED');
    assert('1.11 Legacy adaptation defectDetected is true (not falsely rejected as non-civic)',
      electricalResult.legacyAdaptation.defectDetected === true);

    // -------------------------------------------------------------
    // TEST 2: Cloud vision unavailable + non_garbage + drainage complaint text
    // -------------------------------------------------------------
    console.log('\n--- TEST 2: Cloud Vision Unavailable + non_garbage + Drainage Complaint Text ---');
    localVisionService.predict = async () => ({
      predictedClass: 'non_garbage',
      confidence: 0.86,
      defectDetected: false
    });

    const drainageResult = await multimodalPipeline.process({
      description: 'Choked drain and overflowing drain with raw sewage on main road',
      imageUrl: 'data:image/jpeg;base64,' + validSharpBuffer.toString('base64')
    });

    assert('2.1 Visual defectDetected is strictly null (visually unassessed)',
      drainageResult.evidence.visualEvidence.defectDetected === null);
    assert('2.2 Visual primarySubcategory is UNKN-GENR',
      drainageResult.evidence.visualEvidence.primarySubcategory === 'UNKN-GENR');
    assert('2.3 Classification canonicalSubcategory is a drainage subcategory',
      ['DRAIN-BLCK', 'DRAIN-SEWG', 'DRAIN-ODOR', 'DRAIN-OPEN', 'DRAIN-OVRF'].includes(drainageResult.classification.canonicalSubcategory),
      `subcat=${drainageResult.classification.canonicalSubcategory}`);
    assert('2.4 DecisionState is PROVISIONAL',
      drainageResult.classification.decisionState === 'PROVISIONAL');
    assert('2.5 Routing holds at Central Triage Desk with PROVISIONAL_INSPECTION_REQUIRED',
      drainageResult.classification.assignedDepartment === 'Central Triage Desk' &&
      drainageResult.classification.routingStatus === 'PROVISIONAL_INSPECTION_REQUIRED');
    assert('2.6 Legacy adaptation defectDetected is true',
      drainageResult.legacyAdaptation.defectDetected === true);

    // -------------------------------------------------------------
    // TEST 3: Cloud vision unavailable + local pothole prediction
    // -------------------------------------------------------------
    console.log('\n--- TEST 3: Cloud Vision Unavailable + Local Pothole Prediction ---');
    localVisionService.predict = async () => ({
      predictedClass: 'pothole',
      confidence: 0.94,
      defectDetected: true
    });

    const potholeResult = await multimodalPipeline.process({
      description: 'Large deep pothole on the asphalt road near the junction',
      imageUrl: 'data:image/jpeg;base64,' + validSharpBuffer.toString('base64')
    });

    assert('3.1 Visual defectDetected is true for local pothole detection',
      potholeResult.evidence.visualEvidence.defectDetected === true);
    assert('3.2 Visual primarySubcategory is ROAD-POTH',
      potholeResult.evidence.visualEvidence.primarySubcategory === 'ROAD-POTH');
    assert('3.3 Visual candidateSubcategories contains ROAD-POTH',
      potholeResult.evidence.visualEvidence.candidateSubcategories[0]?.subcategoryId === 'ROAD-POTH');
    assert('3.4 DecisionState is CONFIRMED (visual + text concordance)',
      potholeResult.classification.decisionState === 'CONFIRMED');
    assert('3.5 Canonical subcategory is ROAD-POTH',
      potholeResult.classification.canonicalSubcategory === 'ROAD-POTH');

    // -------------------------------------------------------------
    // TEST 4: Cloud vision unavailable + local garbage prediction
    // -------------------------------------------------------------
    console.log('\n--- TEST 4: Cloud Vision Unavailable + Local Garbage Prediction ---');
    localVisionService.predict = async () => ({
      predictedClass: 'garbage',
      confidence: 0.92,
      defectDetected: true
    });

    const garbageResult = await multimodalPipeline.process({
      description: 'Huge garbage heap dumped by the side of the road decomposing waste',
      imageUrl: 'data:image/jpeg;base64,' + validSharpBuffer.toString('base64')
    });

    assert('4.1 Visual defectDetected is true for local garbage detection',
      garbageResult.evidence.visualEvidence.defectDetected === true);
    assert('4.2 Visual primarySubcategory is SANI-GARB',
      garbageResult.evidence.visualEvidence.primarySubcategory === 'SANI-GARB');
    assert('4.3 Visual candidateSubcategories contains SANI-GARB',
      garbageResult.evidence.visualEvidence.candidateSubcategories[0]?.subcategoryId === 'SANI-GARB');
    assert('4.4 DecisionState is CONFIRMED (visual + text concordance)',
      garbageResult.classification.decisionState === 'CONFIRMED');
    assert('4.5 Canonical subcategory is SANI-GARB',
      garbageResult.classification.canonicalSubcategory === 'SANI-GARB');

    // -------------------------------------------------------------
    // TEST 5: Cloud vision unavailable + unrelated / non-civic text
    // -------------------------------------------------------------
    console.log('\n--- TEST 5: Cloud Vision Unavailable + Unrelated/Non-Civic Text ---');
    localVisionService.predict = async () => ({
      predictedClass: 'non_pothole',
      confidence: 0.91,
      defectDetected: false
    });

    const nonCivicResult = await multimodalPipeline.process({
      description: 'I love playing football with my friends at the beach every evening',
      imageUrl: 'data:image/jpeg;base64,' + validSharpBuffer.toString('base64')
    });

    assert('5.1 Visual defectDetected is null',
      nonCivicResult.evidence.visualEvidence.defectDetected === null);
    assert('5.2 Visual primarySubcategory is UNKN-GENR',
      nonCivicResult.evidence.visualEvidence.primarySubcategory === 'UNKN-GENR');
    assert('5.3 Text extractor civicDefectMentioned is false',
      nonCivicResult.evidence.textualEvidence.civicDefectMentioned === false);
    assert('5.4 DecisionState is UNSUPPORTED_CATEGORY',
      nonCivicResult.classification.decisionState === 'UNSUPPORTED_CATEGORY');
    assert('5.5 Canonical subcategory is UNKN-GENR',
      nonCivicResult.classification.canonicalSubcategory === 'UNKN-GENR');
    assert('5.6 Legacy adaptation defectDetected is false',
      nonCivicResult.legacyAdaptation.defectDetected === false);

    // -------------------------------------------------------------
    // TEST 6: Cloud vision available + existing visual classification
    // -------------------------------------------------------------
    console.log('\n--- TEST 6: Cloud Vision Available + Existing Visual Classification ---');
    const mockCloudClient = {
      chat: {
        completions: {
          create: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  defectDetected: true,
                  visualHazardDetected: true,
                  primarySubcategory: 'ELEC-WIRE',
                  confidence: 0.95,
                  alternativeCandidates: [{ subcategoryId: 'ELEC-POLE', confidence: 0.60 }],
                  surfaceMaterial: 'ASPHALT',
                  estimatedPhysicalScale: 'SEVERE',
                  rawObservations: 'Exposed live wire hanging near pedestrian footpath'
                })
              }
            }]
          })
        }
      }
    };

    visualExtractor.getClient = () => mockCloudClient;
    visualExtractor.client = mockCloudClient;
    const cloudExtractorResult = await visualExtractor.extract('data:image/jpeg;base64,' + validSharpBuffer.toString('base64'));

    assert('6.1 Cloud VLM defectDetected is preserved (true)',
      cloudExtractorResult.defectDetected === true);
    assert('6.2 Cloud VLM primarySubcategory is ELEC-WIRE',
      cloudExtractorResult.primarySubcategory === 'ELEC-WIRE');
    assert('6.3 Cloud VLM candidateSubcategories are preserved',
      cloudExtractorResult.candidateSubcategories.some(c => c.subcategoryId === 'ELEC-POLE'));
    assert('6.4 Provenance indicates Groq_Qwen_Vision_27B and fallbackToLocalUsed: false',
      cloudExtractorResult.provenance.extractorName === 'Groq_Qwen_Vision_27B' &&
      cloudExtractorResult.provenance.fallbackToLocalUsed === false);

    // Restore offline cloud mock for remaining checks
    visualExtractor.getClient = () => null;
    visualExtractor.client = null;

    // -------------------------------------------------------------
    // TEST 7: Null visual evidence remains distinct from confirmed absence throughout late fusion
    // -------------------------------------------------------------
    console.log('\n--- TEST 7: Null Visual Evidence Distinct From Confirmed Absence ---');

    // Case 7A: Confirmed absence (Cloud VLM inspected and explicitly confirmed NO defect)
    const confirmedAbsenceEv = EvidenceRepresentationBuilder.build({
      visualEvidence: {
        status: 'COMPLETED',
        primarySubcategory: 'UNKN-GENR',
        rawModelConfidence: 0.95,
        defectDetected: false // Affirmative proof of no defect
      },
      textualEvidence: {
        status: 'COMPLETED',
        primarySubcategory: 'ROAD-POTH',
        rawModelConfidence: 0.85,
        civicDefectMentioned: true
      }
    });

    // Case 7B: Visually unassessed (Local model out-of-vocabulary, defectDetected: null)
    const unassessedEv = EvidenceRepresentationBuilder.build({
      visualEvidence: {
        status: 'COMPLETED',
        primarySubcategory: 'UNKN-GENR',
        rawModelConfidence: 0.88,
        defectDetected: null // Visually unassessed
      },
      textualEvidence: {
        status: 'COMPLETED',
        primarySubcategory: 'ROAD-POTH',
        rawModelConfidence: 0.85,
        civicDefectMentioned: true
      }
    });

    // ContextualScaleEstimator assessment difference:
    const scaleConfirmedAbsence = ContextualScaleEstimator.estimate({
      visualEvidence: {
        status: 'COMPLETED',
        imageQuality: { isUsable: true, flags: [] },
        defectDetected: false,
        cloudVLM: { rawObservations: 'Clean street with no damage', detectedObjects: [] }
      }
    });

    const scaleUnassessed = ContextualScaleEstimator.estimate({
      visualEvidence: {
        status: 'COMPLETED',
        imageQuality: { isUsable: true, flags: [] },
        defectDetected: null,
        cloudVLM: { rawObservations: 'Street scene', detectedObjects: [] }
      }
    });

    assert('7.1 Confirmed absence sets D_dim to NOT_APPLICABLE with 0 points (MODEL_INFERRED_ABSENCE)',
      scaleConfirmedAbsence.status === 'NOT_APPLICABLE' &&
      scaleConfirmedAbsence.score === 0 &&
      scaleConfirmedAbsence.evidenceSource === 'MODEL_INFERRED_ABSENCE');

    assert('7.2 Visually unassessed sets D_dim to UNAVAILABLE with null score (does NOT infer absence)',
      scaleUnassessed.status === 'UNAVAILABLE' &&
      scaleUnassessed.score === null &&
      scaleUnassessed.scaleTier === 'UNASSESSED');

    // Pipeline legacy adaptation difference:
    const pipeDefectAbsence = (confirmedAbsenceEv.visualEvidence.defectDetected !== false && confirmedAbsenceEv.textualEvidence.civicDefectMentioned !== false);
    const pipeDefectUnassessed = (unassessedEv.visualEvidence.defectDetected !== false && unassessedEv.textualEvidence.civicDefectMentioned !== false);

    assert('7.3 Confirmed absence sets legacy defectDetected to false',
      pipeDefectAbsence === false);
    assert('7.4 Visually unassessed preserves legacy defectDetected as true for civic text',
      pipeDefectUnassessed === true);

    // -------------------------------------------------------------
    // TEST 8: No unsupported category is invented
    // -------------------------------------------------------------
    console.log('\n--- TEST 8: No Unsupported Category is Invented ---');
    localVisionService.predict = async () => ({
      predictedClass: 'non_pothole',
      confidence: 0.90,
      defectDetected: false
    });

    const customExtractor = new VisualExtractor();
    customExtractor.resolveImageBuffer = async () => validSharpBuffer;
    customExtractor.getClient = () => null;
    customExtractor.client = null;

    const noInventResult = await customExtractor.extract('dummy_image.jpg');
    assert('8.1 Primary subcategory is strictly UNKN-GENR (never fabricated road or other subcategory)',
      noInventResult.primarySubcategory === 'UNKN-GENR');
    assert('8.2 Candidate subcategories array is strictly empty',
      Array.isArray(noInventResult.candidateSubcategories) && noInventResult.candidateSubcategories.length === 0);
    assert('8.3 Secondary subcategories array is strictly empty',
      Array.isArray(noInventResult.secondarySubcategories) && noInventResult.secondarySubcategories.length === 0);

    // -------------------------------------------------------------
    // TEST 9: No visual confirmation is fabricated from text alone
    // -------------------------------------------------------------
    console.log('\n--- TEST 9: No Visual Confirmation Fabricated From Text Alone ---');
    const textFusion = LateFusionEngine.fuse(unassessedEv);
    assert('9.1 Late fusion decisionState is PROVISIONAL (never CONFIRMED)',
      textFusion.decisionState === 'PROVISIONAL');
    assert('9.2 Assigned department is Central Triage Desk',
      textFusion.assignedDepartment === 'Central Triage Desk');
    assert('9.3 Routing status is PROVISIONAL_INSPECTION_REQUIRED',
      textFusion.routingStatus === 'PROVISIONAL_INSPECTION_REQUIRED');
    assert('9.4 Candidate department (Roads) is distinct from assigned department (Central Triage Desk)',
      textFusion.candidateDepartment === 'Roads' && textFusion.assignedDepartment === 'Central Triage Desk');

    // -------------------------------------------------------------
    // TEST 10: Intact Phase 1, 2B, 2C and Phase 3 Contracts
    // -------------------------------------------------------------
    console.log('\n--- TEST 10: Existing Pipeline Contracts and Safety Invariants ---');
    assert('10.1 Local model 4-class domain boundary respected in localClassifier',
      ['pothole', 'non_pothole', 'garbage', 'non_garbage'].includes(noInventResult.localClassifier?.predictedClass));
    assert('10.2 Local model logit score preserved intact',
      typeof noInventResult.rawModelConfidence === 'number' && noInventResult.rawModelConfidence === 0.90);
    assert('10.3 Extractor overall status is COMPLETED when local model succeeds',
      noInventResult.status === 'COMPLETED');
    assert('10.4 Extractor overall status is INSUFFICIENT_EVIDENCE when both models fail',
      (await (async () => {
        localVisionService.predict = async () => ({ error: 'Worker unavailable' });
        const res = await customExtractor.extract('dummy_image.jpg');
        return res.status === 'INSUFFICIENT_EVIDENCE' && res.provenance.executionStatus === 'FAILED';
      })()));

  } finally {
    // Restore original services and terminate background worker
    localVisionService.predict = originalPredict;
    visualExtractor.getClient = originalGetClient;
    visualExtractor.client = originalClient;
    localVisionService.terminateWorker();
  }

  console.log('\n================================================================');
  console.log(` RESULTS: ${passed} / ${passed + failed} assertions passed (${Math.round((passed / (passed + failed)) * 100)}%)`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Test execution failed with error:', err);
  process.exit(1);
});
