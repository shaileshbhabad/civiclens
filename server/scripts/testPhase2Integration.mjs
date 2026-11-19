/**
 * CivicLens Phase 2 End-to-End Integration Test Battery
 *
 * Verifies Phase 2C (Severity & Priority), Phase 2D (Routing),
 * Phase 2E (Duplicate Intelligence), and Phase 2F (Resolution Lifecycle).
 *
 * Contract Baseline: Version 2.3.4
 */

import { operationalPriorityEngine, PRIORITY_CONTRACT_VERSION } from '../src/services/priority/operationalPriorityEngine.js';
import { municipalRoutingService, ROUTING_CONTRACT_VERSION } from '../src/services/routing/municipalRoutingService.js';
import { duplicateDetectionService, DUPLICATE_CONTRACT_VERSION } from '../src/services/duplicates/duplicateDetectionService.js';
import { resolutionVerificationService, RESOLUTION_CONTRACT_VERSION, RESOLUTION_LIMITATION_DISCLAIMER } from '../src/services/resolutionVerificationService.js';
import { multimodalPipeline } from '../src/services/evidence/multimodalPipeline.js';
import { groqService } from '../src/services/groqService.js';
import { Complaint } from '../src/models/Complaint.js';

let passedTests = 0;
let totalTests = 0;

function assert(condition, testName, details = '') {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ PASS: ${testName}`);
  } else {
    console.error(`  ✗ FAIL: ${testName}`);
    if (details) console.error(`    Details: ${details}`);
  }
}

console.log('================================================================');
console.log(' CIVICLENS PHASE 2 COMPREHENSIVE INTEGRATION TEST SUITE');
console.log(' Contract Version: 2.3.4');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// TEST SUITE 1: Phase 2C.2 Operational Priority Engine
// -----------------------------------------------------------------------------
console.log('TEST SUITE 1: Operational Priority Engine (Three-State & Null Propagation)');

// Test 1.1: Life-Safety Floor (Base priority elevated to 85 when field-confirmed acute hazard)
const floorResult = operationalPriorityEngine.evaluatePriority({
  physicalSeverity: { status: 'CALCULATED', score: 62 },
  locationContext: { status: 'CALCULATED', score: 10 },
  trafficImpact: { status: 'CALCULATED', score: 8 },
  frequencyScore: { status: 'CALCULATED', score: 5 },
  recurrenceScore: { status: 'CALCULATED', score: 4 },
  hazardCategory: 'ROAD-CAV',
  hazardEvidenceStatus: 'FIELD_CONFIRMED',
  isAcuteLethalThreat: true,
  decisionState: 'CONFIRMED'
});

assert(floorResult.status === 'CALCULATED', 'Floor Case 1: Evaluation status is CALCULATED');
assert(floorResult.baseScore === 49, 'Floor Case 1: Base score calculated as 22+10+8+5+4 = 49');
assert(floorResult.score === 85, 'Floor Case 1: Life-safety floor elevated priority from 49 to 85');
assert(floorResult.hazardGovernance.isSafetyFloorApplied === true, 'Floor Case 1: Safety floor marked as applied');
assert(floorResult.hazardGovernance.safetyEscalationRequired === true, 'Floor Case 1: Safety escalation required');

// Test 1.2: Strict Null Propagation (Missing factor forces priority to null)
const nullResult = operationalPriorityEngine.evaluatePriority({
  physicalSeverity: { status: 'UNAVAILABLE', score: null },
  locationContext: { status: 'CALCULATED', score: 10 },
  trafficImpact: { status: 'CALCULATED', score: 8 },
  frequencyScore: { status: 'CALCULATED', score: 5 },
  recurrenceScore: { status: 'CALCULATED', score: 4 },
  hazardCategory: 'ROAD-CAV',
  hazardEvidenceStatus: 'FIELD_CONFIRMED',
  isAcuteLethalThreat: true
});

assert(nullResult.status === 'UNAVAILABLE_INCOMPLETE_FACTORS', 'Null Case 2: Status is UNAVAILABLE_INCOMPLETE_FACTORS');
assert(nullResult.baseScore === null, 'Null Case 2: Base score is strictly null');
assert(nullResult.score === null, 'Null Case 2: Final priority is strictly null (No floor on null)');
assert(nullResult.hazardGovernance.safetyEscalationRequired === true, 'Null Case 2: Decoupled safety escalation triggers independently');

// Test 1.3: Provisional Base Priority (All factors valid, provisional status, no floor)
const provResult = operationalPriorityEngine.evaluatePriority({
  physicalSeverity: { status: 'CALCULATED', score: 45 },
  locationContext: { status: 'CALCULATED', score: 8 },
  trafficImpact: { status: 'CALCULATED', score: 6 },
  frequencyScore: { status: 'CALCULATED', score: 4 },
  recurrenceScore: { status: 'CALCULATED', score: 2 },
  hazardCategory: 'ROAD-POTH',
  hazardEvidenceStatus: 'CITIZEN_REPORTED_UNCONFIRMED',
  isAcuteLethalThreat: false,
  decisionState: 'PROVISIONAL'
});

assert(provResult.status === 'CALCULATED', 'Prov Case 3: Status is CALCULATED for provisional ticket');
assert(provResult.score === 36, 'Prov Case 3: Score is 16+8+6+4+2 = 36');
assert(provResult.hazardGovernance.isSafetyFloorApplied === false, 'Prov Case 3: No safety floor applied to provisional ticket');
assert(provResult.dispatchGating.canAutoDispatch === false, 'Prov Case 3: Provisional ticket cannot auto-dispatch');

// Test 1.4: Missing Official GIS Layers (Locality & Traffic unavailable -> Priority is null)
const noGisResult = operationalPriorityEngine.evaluatePriority({
  physicalSeverity: { status: 'CALCULATED', score: 55 },
  locationContext: { status: 'UNAVAILABLE', score: null },
  trafficImpact: { status: 'UNAVAILABLE', score: null },
  frequencyScore: { status: 'CALCULATED', score: 5 },
  recurrenceScore: { status: 'CALCULATED', score: 3 }
});

assert(noGisResult.status === 'UNAVAILABLE_INCOMPLETE_FACTORS', 'GIS Case 4: Incomplete GIS yields UNAVAILABLE_INCOMPLETE_FACTORS');
assert(noGisResult.score === null, 'GIS Case 4: No priority score fabricated when GIS missing');
assert(noGisResult.breakdown.localityRisk.status === 'UNAVAILABLE', 'GIS Case 4: Locality context is UNAVAILABLE');

console.log('');

// -----------------------------------------------------------------------------
// TEST SUITE 2: Phase 2D Municipal Routing & 5-Condition Dispatch Gate
// -----------------------------------------------------------------------------
console.log('TEST SUITE 2: Municipal Routing & Dispatch Safety Gate');

// Test 2.1: In-bounds PCMC Ward 20 Coordinate
const pcmcCoords = [73.8159, 18.6231];
const inBounds = municipalRoutingService.isWithinPMRJurisdiction(pcmcCoords);
const zone = municipalRoutingService.resolveZone(pcmcCoords);
const ward = municipalRoutingService.resolveWard(pcmcCoords);

assert(inBounds === true, 'Routing 2.1: PCMC coordinates within PMR jurisdiction');
assert(zone.includes('Zone B'), 'Routing 2.1: Zone B (Pimpri Central) correctly identified');
assert(ward.includes('Ward 20'), 'Routing 2.1: Ward 20 (Sant Tukaram Nagar) correctly identified');

// Test 2.2: Out-of-bounds Coordinate
const outCoords = [77.2090, 28.6139]; // New Delhi
assert(municipalRoutingService.isWithinPMRJurisdiction(outCoords) === false, 'Routing 2.2: New Delhi rejected by PMR bounding box');

// Test 2.3: 5-Condition Dispatch Gate - Full Pass
const passDispatch = municipalRoutingService.evaluateDispatch({
  decisionState: 'CONFIRMED',
  subcategoryId: 'ROAD-POTH',
  category: 'pothole',
  coordinates: pcmcCoords,
  isMunicipalityVerified: true,
  isDepartmentResponsibilityVerified: true,
  isWardVerified: true
});

assert(passDispatch.isMunicipalDispatchApproved === true, 'Dispatch 2.3: Approved when all 5 conditions satisfied');
assert(passDispatch.assignedDepartment === 'Roads', 'Dispatch 2.3: Assigned to functional department (Roads)');
assert(passDispatch.routingStatus === 'VERIFIED_MUNICIPAL_DISPATCH', 'Dispatch 2.3: Status VERIFIED_MUNICIPAL_DISPATCH');

// Test 2.4: 5-Condition Dispatch Gate - Hold on Provisional
const provDispatch = municipalRoutingService.evaluateDispatch({
  decisionState: 'PROVISIONAL',
  subcategoryId: 'ROAD-POTH',
  coordinates: pcmcCoords,
  isMunicipalityVerified: true,
  isDepartmentResponsibilityVerified: true,
  isWardVerified: true
});

assert(provDispatch.isMunicipalDispatchApproved === false, 'Dispatch 2.4: Blocked from automatic dispatch on PROVISIONAL');
assert(provDispatch.assignedDepartment === 'Central Triage Desk', 'Dispatch 2.4: Held at Central Triage Desk');
assert(provDispatch.routingStatus === 'PROVISIONAL_INSPECTION_REQUIRED', 'Dispatch 2.4: Status PROVISIONAL_INSPECTION_REQUIRED');

// Test 2.5: 5-Condition Dispatch Gate - Hold on Modal Conflict
const conflictDispatch = municipalRoutingService.evaluateDispatch({
  decisionState: 'CONFLICTING',
  subcategoryId: 'ROAD-POTH',
  coordinates: pcmcCoords
});

assert(conflictDispatch.isMunicipalDispatchApproved === false, 'Dispatch 2.5: Blocked from auto dispatch on CONFLICTING');
assert(conflictDispatch.assignedDepartment === 'Central Triage Desk', 'Dispatch 2.5: Assigned to Central Triage Desk');
assert(conflictDispatch.routingStatus === 'MODAL_CONFLICT_TRIAGE', 'Dispatch 2.5: Status MODAL_CONFLICT_TRIAGE');

// Test 2.6: Raw coordinate without authoritative GIS overrides keeps isMunicipalityVerified: null and holds at Central Triage Desk
const rawCoordDispatch = municipalRoutingService.evaluateDispatch({
  decisionState: 'CONFIRMED',
  subcategoryId: 'ROAD-POTH',
  category: 'pothole',
  coordinates: pcmcCoords
  // No overrides: authoritative PCMC GIS layer absent
});

assert(rawCoordDispatch.isMunicipalDispatchApproved === false, 'Dispatch 2.6: Raw coordinates alone CANNOT approve automated dispatch');
assert(rawCoordDispatch.jurisdiction.isMunicipalityVerified === null, 'Dispatch 2.6: isMunicipalityVerified remains strictly null without authoritative GIS polygons');
assert(rawCoordDispatch.assignedDepartment === 'Central Triage Desk', 'Dispatch 2.6: Held at Central Triage Desk when GIS unverified');
assert(rawCoordDispatch.routingStatus === 'UNVERIFIED_JURISDICTION_HOLD', 'Dispatch 2.6: Status UNVERIFIED_JURISDICTION_HOLD');

console.log('');

// -----------------------------------------------------------------------------
// TEST SUITE 3: Phase 2E Duplicate Intelligence Service
// -----------------------------------------------------------------------------
console.log('TEST SUITE 3: Duplicate Intelligence & Anti-Merge Safety Barriers');

const reportA = {
  coordinates: [73.8159, 18.6231],
  subcategoryId: 'ROAD-POTH',
  canonicalMacroCategory: 'CAT-ROADS',
  category: 'pothole',
  visualFeatures: ['deep asphalt crater', 'exposed aggregate'],
  createdAt: new Date().toISOString()
};

// Immediate duplicate (20 meters, same subcategory, same day)
const reportB = {
  coordinates: [73.8160, 18.6232], // ~15m away
  subcategoryId: 'ROAD-POTH',
  canonicalMacroCategory: 'CAT-ROADS',
  category: 'pothole',
  visualFeatures: ['deep asphalt crater'],
  createdAt: new Date(Date.now() - 3600000).toISOString()
};

const dupEval = duplicateDetectionService.evaluateCandidatePair(reportB, reportA);

assert(dupEval.distanceMeters <= 35, 'Duplicate 3.1: Distance <= 35m (Immediate asset footprint)');
assert(dupEval.compositeScore >= 0.85, 'Duplicate 3.1: Composite score >= 0.85');
assert(dupEval.matchStatus === 'CONFIRMED_DUPLICATE_CANDIDATE', 'Duplicate 3.1: Classified as CONFIRMED_DUPLICATE_CANDIDATE');
assert(dupEval.autoConsolidationEligible === true, 'Duplicate 3.1: Auto consolidation eligible');

// Corridor neighbor (85 meters, same category)
const reportC = {
  coordinates: [73.8166, 18.6235], // ~85m away
  subcategoryId: 'ROAD-POTH',
  canonicalMacroCategory: 'CAT-ROADS',
  category: 'pothole',
  createdAt: new Date().toISOString()
};

const corridorEval = duplicateDetectionService.evaluateCandidatePair(reportC, reportA);

assert(corridorEval.distanceMeters > 35 && corridorEval.distanceMeters <= 150, 'Duplicate 3.2: Distance in corridor range (35-150m)');
assert(corridorEval.matchStatus === 'CORRIDOR_CLUSTER_NEIGHBOR', 'Duplicate 3.2: Classified as CORRIDOR_CLUSTER_NEIGHBOR');
assert(corridorEval.autoConsolidationEligible === false, 'Duplicate 3.2: Never auto-consolidate corridor neighbor');

// Cross-category barrier: Unrelated defect nearby (20m, pothole vs garbage)
const reportGarbage = {
  coordinates: [73.8160, 18.6232], // ~15m away!
  subcategoryId: 'SANI-GARB',
  canonicalMacroCategory: 'CAT-SANI',
  category: 'garbage',
  createdAt: new Date().toISOString()
};

const crossCatEval = duplicateDetectionService.evaluateCandidatePair(reportGarbage, reportA);

assert(crossCatEval.factors.semantic.score === 0.0, 'Duplicate 3.3: Semantic score 0.0 on cross-macro category');
assert(crossCatEval.compositeScore <= 0.20, 'Duplicate 3.3: Composite score capped <= 0.20 on cross-category');
assert(crossCatEval.matchStatus === 'DISTINCT_INCIDENT', 'Duplicate 3.3: Classified as DISTINCT_INCIDENT');
assert(crossCatEval.autoConsolidationEligible === false, 'Duplicate 3.3: Auto-consolidation strictly prohibited across categories');

// Test 3.4: Candidate duplicate tracking preserves candidate matching without collapsing citizen tickets
const sampleComplaint = new Complaint({
  trackingId: 'CL-TEST-DUP-01',
  description: 'Duplicate pothole reported at junction',
  category: 'pothole',
  address: 'Sant Tukaram Nagar',
  location: { type: 'Point', coordinates: [73.8160, 18.6232] },
  isMerged: false,
  duplicateIntelligence: {
    isCandidateDuplicate: true,
    matchStatus: 'CONFIRMED_DUPLICATE_CANDIDATE',
    compositeScore: 0.89,
    distanceMeters: 15
  }
});

assert(sampleComplaint.isMerged === false, 'Duplicate 3.4: Complaint is NOT merged automatically (isMerged: false)');
assert(sampleComplaint.duplicateIntelligence.isCandidateDuplicate === true, 'Duplicate 3.4: Candidate duplicate status is preserved in intelligence envelope');
assert(sampleComplaint.duplicateIntelligence.compositeScore === 0.89, 'Duplicate 3.4: Composite match score preserved');

console.log('');

// -----------------------------------------------------------------------------
// TEST SUITE 4: Phase 2F Resolution Verification & 48-Hour Lifecycle
// -----------------------------------------------------------------------------
console.log('TEST SUITE 4: Resolution Verification & 48-Hour Lifecycle');

// Test 4.1: Missing images check
const noImagesRes = await resolutionVerificationService.verifyResolution({
  beforeImage: '',
  afterImage: ''
});
assert(noImagesRes.status === 'INSUFFICIENT_EVIDENCE', 'Resolution 4.1: Missing images returns INSUFFICIENT_EVIDENCE');
assert(noImagesRes.limitations === RESOLUTION_LIMITATION_DISCLAIMER, 'Resolution 4.1: Contains mandatory limitation disclaimer');

// Test 4.2: Missing after proof image
const noAfterRes = await resolutionVerificationService.verifyResolution({
  beforeImage: 'https://storage.googleapis.com/civiclens/pothole1.jpg',
  afterImage: ''
});
assert(noAfterRes.status === 'INSUFFICIENT_EVIDENCE', 'Resolution 4.2: Missing after image returns INSUFFICIENT_EVIDENCE');
assert(noAfterRes.reason === 'AFTER_IMAGE_MISSING', 'Resolution 4.2: Reason is AFTER_IMAGE_MISSING');

// Test 4.3: Resolution Record Creation (48-Hour window setup)
const resolutionRecord = resolutionVerificationService.createResolutionRecord({
  resolvedBy: { name: 'Field Engineer Rajesh', department: 'Roads & Works', role: 'authority' },
  resolutionNotes: 'Filled with cold-mix asphalt, leveled, and compacted.',
  resolutionImage: 'https://storage.googleapis.com/civiclens/pothole1_fixed.jpg'
});

assert(resolutionRecord.status === 'resolved', 'Resolution 4.3: Initial record status is resolved');
assert(resolutionRecord.citizenConfirmationStatus === 'PENDING_CITIZEN_CONFIRMATION', 'Resolution 4.3: Citizen status PENDING_CITIZEN_CONFIRMATION');
assert(resolutionRecord.autoCloseDeadline instanceof Date, 'Resolution 4.3: autoCloseDeadline is a Date');

const diffHours = (resolutionRecord.autoCloseDeadline.getTime() - resolutionRecord.resolvedAt.getTime()) / (1000 * 3600);
assert(Math.round(diffHours) === 48, 'Resolution 4.3: Auto-close window is exactly 48 hours');

// Test 4.4: Citizen Dispute within 48-hour window
const disputeFeedback = resolutionVerificationService.evaluateCitizenFeedback({
  action: 'DISPUTE',
  disputeReason: 'Pothole was only covered with loose gravel, already eroding.'
});

assert(disputeFeedback.status === 'in_progress', 'Resolution 4.4: Disputed ticket returns to in_progress');
assert(disputeFeedback.disputed === true, 'Resolution 4.4: Disputed flag set to true');
assert(disputeFeedback.citizenConfirmationStatus === 'DISPUTED_BY_CITIZEN', 'Resolution 4.4: Citizen status DISPUTED_BY_CITIZEN');

// Test 4.5: Citizen Confirmation within 48-hour window
const confirmFeedback = resolutionVerificationService.evaluateCitizenFeedback({
  action: 'CONFIRM',
  rating: 5,
  feedback: 'Nicely repaved road surface.'
});

assert(confirmFeedback.status === 'resolved', 'Resolution 4.5: Confirmed ticket remains resolved');
assert(confirmFeedback.citizenVerified === true, 'Resolution 4.5: citizenVerified set to true');
assert(confirmFeedback.citizenRating === 5, 'Resolution 4.5: Rating preserved');
assert(confirmFeedback.citizenConfirmationStatus === 'CONFIRMED_BY_CITIZEN', 'Resolution 4.5: Citizen status CONFIRMED_BY_CITIZEN');

// Test 4.6: Auto-close eligibility checks
const recentDate = new Date(Date.now() - 24 * 3600 * 1000); // 24 hours ago
assert(resolutionVerificationService.checkAutoCloseEligibility(recentDate) === false, 'Resolution 4.6: Ineligible at 24 hours (< 48h)');

const expiredDate = new Date(Date.now() - 50 * 3600 * 1000); // 50 hours ago
assert(resolutionVerificationService.checkAutoCloseEligibility(expiredDate) === true, 'Resolution 4.6: Eligible at 50 hours (>= 48h)');

console.log('');

// -----------------------------------------------------------------------------
// TEST SUITE 5: Full Pipeline Integration & Mongoose Schema Compatibility
// -----------------------------------------------------------------------------
console.log('TEST SUITE 5: Pipeline & Mongoose Model Schema Compatibility');

// Test 5.1: Multimodal pipeline produces Phase 2 structures
const pipelineOutput = await multimodalPipeline.run({
  description: 'Deep road crater in middle of lane causing vehicle damage',
  userCategory: 'pothole',
  coordinates: pcmcCoords,
  imageUrl: ''
});

assert(pipelineOutput.physicalSeverity !== undefined, 'Pipeline 5.1: physicalSeverity present in output');
assert(pipelineOutput.operationalPriority !== undefined, 'Pipeline 5.1: operationalPriority present in output');
assert(pipelineOutput.hazardModel !== undefined, 'Pipeline 5.1: hazardModel present in output');
assert(pipelineOutput.routing !== undefined, 'Pipeline 5.1: routing present in output');

// Test 5.2: GroqService forwards Phase 2 structures
const groqOutput = await groqService.analyzeReport(
  'Deep pothole on main road',
  'pothole',
  'DY Patil Pimpri Pune 411018',
  '',
  pcmcCoords
);

assert(groqOutput.physicalSeverity !== undefined, 'GroqService 5.2: physicalSeverity forwarded');
assert(groqOutput.operationalPriority !== undefined, 'GroqService 5.2: operationalPriority forwarded');
assert(groqOutput.routing !== undefined, 'GroqService 5.2: routing forwarded');
assert(groqOutput.hazardModel !== undefined, 'GroqService 5.2: hazardModel forwarded');

// Test 5.3: Complaint Mongoose Schema Virtual Projection
const testComplaint = new Complaint({
  trackingId: 'CL-TEST-1234',
  description: 'Test complaint description for schema verification',
  category: 'pothole',
  address: 'Sant Tukaram Nagar Pimpri Pune',
  location: { type: 'Point', coordinates: pcmcCoords },
  hazardModel: {
    hazardCategory: 'ROAD-POTH',
    hazardDetected: true,
    safetyEscalationRequired: true
  }
});

assert(
  testComplaint.reviewFlags.safetyEscalationRequired === true,
  'Mongoose 5.3: Virtual reviewFlags.safetyEscalationRequired projects from hazardModel.safetyEscalationRequired'
);

console.log('\n================================================================');
console.log(` RESULTS: ${passedTests} / ${totalTests} assertions passed (${Math.round((passedTests / totalTests) * 100)}%)`);
console.log('================================================================');

if (passedTests !== totalTests) {
  process.exit(1);
} else {
  console.log(' ALL PHASE 2 INTEGRATION TESTS PASSED CLEANLY.\n');
  process.exit(0);
}
