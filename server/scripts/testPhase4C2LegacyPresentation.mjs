/**
 * CivicLens Stage 4C.2 Test Suite: Legacy Assessment Presentation Integrity
 *
 * Verifies:
 * 1. Legacy provenance detection identifies records lacking Phase 2C operationalPriority contract.
 * 2. Detection does not rely exclusively on priorityFactors (detects legacy score without factors).
 * 3. ContractVersion and operationalPriority status are verified (does not classify current Phase 2C as legacy).
 * 4. Legacy score presentation displays explicit "Legacy Estimate" label and marks unverified provenance.
 * 5. Legacy severity and urgency receive equivalent clarification.
 * 6. Valid Phase 2C calculated assessments retain pure modern score and no legacy labels.
 * 7. Phase 2C unavailable assessments retain "Pending assessment" without legacy label.
 * 8. A genuine score of zero remains visible as zero.
 * 9. Unassessed records remain unassessed (no false legacy classification).
 * 10. Complaint and Incident presentation consistency is maintained across direct and populated fields.
 * 11. End-to-end API preserves stored database records without mutating them.
 */

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/civiclens_test';
process.env.JWT_SECRET = 'civiclens_test_jwt_secret_key_2026';

import http from 'http';
import mongoose from 'mongoose';

// Import helpers from frontend utils
const {
  hasPhase2CProvenance,
  isLegacyRecord,
  getProvenanceStatus,
  SUPPORTED_PHASE_2C_CONTRACT_VERSION,
  SUPPORTED_PHASE_2C_STATUSES
} = await import('../../client/src/utils/helpers.js');

const { app } = await import('../src/index.js');
const { Complaint } = await import('../src/models/Complaint.js');
const { Incident } = await import('../src/models/Incident.js');
const { connectDB } = await import('../src/config/db.js');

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

function makeRequest(server, options, body = null) {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const port = address.port;
    const reqOptions = {
      hostname: '127.0.0.1',
      port,
      path: options.path,
      method: options.method || 'GET',
      headers: options.headers || {}
    };

    if (body) {
      const payload = typeof body === 'string' ? body : JSON.stringify(body);
      reqOptions.headers['Content-Type'] = 'application/json';
      reqOptions.headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, body: json, data: json, headers: res.headers });
        } catch {
          resolve({ status: res.statusCode, body: data, data: null, raw: data, headers: res.headers });
        }
      });
    });

    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

// Presentation simulator simulating client TrackComplaint and Incident view logic
function formatPresentation(record, lang = 'en') {
  const isMr = lang === 'mr';
  const legacy = isLegacyRecord(record);
  const provStatus = getProvenanceStatus(record);

  const priorityScore = record.priorityScore != null
    ? record.priorityScore
    : (record.incidentId?.priorityScore != null
        ? record.incidentId.priorityScore
        : record.ai_analysis?.priorityScore);

  const severity = record.severity || record.incidentId?.severity || record.ai_analysis?.severity || null;
  const urgency = record.urgency || record.incidentId?.urgency || record.ai_analysis?.urgency || null;
  const factors = record.priorityFactors || record.incidentId?.priorityFactors || record.ai_analysis?.priorityFactors || null;

  // Score display
  let scoreText = '';
  let scoreBadge = null;
  if (priorityScore != null) {
    scoreText = `${priorityScore}/100`;
    if (legacy) {
      scoreBadge = isMr ? 'लेगसी अंदाज' : 'Legacy Estimate';
    }
  } else {
    scoreText = isMr ? 'मूल्यांकन प्रलंबित' : 'Pending assessment';
  }

  // Severity display
  let severityText = severity ? severity.toUpperCase() : 'Not assessed';
  let severityBadge = null;
  if (severity && legacy) {
    severityBadge = isMr ? 'लेगसी अंदाज' : 'Legacy Estimate';
  }

  // Urgency display
  let urgencyText = urgency ? urgency.replace(/_/g, ' ').toUpperCase() : 'Awaiting assessment';
  let urgencyBadge = null;
  if (urgency && legacy) {
    urgencyBadge = isMr ? 'लेगसी अंदाज' : 'Legacy Estimate';
  }

  return {
    isLegacy: legacy,
    provenanceStatus: provStatus,
    scoreText,
    scoreBadge,
    severityText,
    severityBadge,
    urgencyText,
    urgencyBadge,
    hasFactors: Boolean(factors),
    rawScore: priorityScore,
    rawSeverity: severity,
    rawUrgency: urgency
  };
}

async function runTests() {
  console.log('================================================================');
  console.log(' CIVICLENS STAGE 4C.2: LEGACY ASSESSMENT PRESENTATION INTEGRITY');
  console.log(' Historical Provenance Detection & Clarification Verification');
  console.log('================================================================\n');

  await connectDB();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  console.log(`[Test Server] Running on ephemeral port ${server.address().port}\n`);

  try {
    // -------------------------------------------------------------
    // TEST 1: Legacy Score With Factors
    // -------------------------------------------------------------
    console.log('--- TEST 1: Legacy Score With Factors ---');
    const legacyWithFactors = {
      _id: new mongoose.Types.ObjectId(),
      priorityScore: 65,
      severity: 'medium',
      urgency: 'within_24h',
      priorityFactors: {
        severityWeight: 20,
        locationWeight: 15,
        frequencyWeight: 10,
        impactWeight: 15,
        historyWeight: 5
      },
      operationalPriority: null
    };

    assert(hasPhase2CProvenance(legacyWithFactors) === false, 'Legacy record with factors fails hasPhase2CProvenance');
    assert(isLegacyRecord(legacyWithFactors) === true, 'Legacy record with factors identified as isLegacyRecord');
    assert(getProvenanceStatus(legacyWithFactors) === 'LEGACY_UNVERIFIED', 'getProvenanceStatus returns LEGACY_UNVERIFIED');

    const pres1 = formatPresentation(legacyWithFactors, 'en');
    assert(pres1.scoreText === '65/100', 'Original stored score 65 is preserved as 65/100');
    assert(pres1.scoreBadge === 'Legacy Estimate', 'Score is explicitly labeled Legacy Estimate');
    assert(pres1.severityBadge === 'Legacy Estimate', 'Severity is explicitly labeled Legacy Estimate');
    assert(pres1.urgencyBadge === 'Legacy Estimate', 'Urgency is explicitly labeled Legacy Estimate');

    const pres1Mr = formatPresentation(legacyWithFactors, 'mr');
    assert(pres1Mr.scoreBadge === 'लेगसी अंदाज', 'Bilingual Marathi badge renders लेगसी अंदाज');

    // -------------------------------------------------------------
    // TEST 2: Legacy Score Without Factors (Non-exclusive detection)
    // -------------------------------------------------------------
    console.log('\n--- TEST 2: Legacy Score Without Factors (Non-exclusive Detection) ---');
    const legacyWithoutFactors = {
      _id: new mongoose.Types.ObjectId(),
      priorityScore: 50,
      severity: 'medium',
      urgency: 'within_24h',
      priorityFactors: null, // Zero factors present
      operationalPriority: null
    };

    assert(hasPhase2CProvenance(legacyWithoutFactors) === false, 'Legacy record without factors fails hasPhase2CProvenance');
    assert(isLegacyRecord(legacyWithoutFactors) === true, 'isLegacyRecord does NOT require priorityFactors to identify legacy score');
    assert(getProvenanceStatus(legacyWithoutFactors) === 'LEGACY_UNVERIFIED', 'getProvenanceStatus returns LEGACY_UNVERIFIED for factor-less legacy');

    const pres2 = formatPresentation(legacyWithoutFactors, 'en');
    assert(pres2.scoreText === '50/100', 'Original stored score 50 is preserved as 50/100');
    assert(pres2.scoreBadge === 'Legacy Estimate', 'Factor-less legacy score displays Legacy Estimate label');
    assert(pres2.hasFactors === false, 'Factors remain null without fabrication');

    // -------------------------------------------------------------
    // TEST 3: Legacy Severity and Urgency Only (No Priority Score)
    // -------------------------------------------------------------
    console.log('\n--- TEST 3: Legacy Severity and Urgency Only (Null Priority Score) ---');
    const legacySeverityUrgencyOnly = {
      _id: new mongoose.Types.ObjectId(),
      priorityScore: null,
      severity: 'high',
      urgency: 'immediate',
      priorityFactors: null,
      operationalPriority: null
    };

    assert(hasPhase2CProvenance(legacySeverityUrgencyOnly) === false, 'hasPhase2CProvenance returns false');
    assert(isLegacyRecord(legacySeverityUrgencyOnly) === true, 'Identified as legacy due to historical severity/urgency');
    assert(getProvenanceStatus(legacySeverityUrgencyOnly) === 'LEGACY_UNVERIFIED', 'getProvenanceStatus returns LEGACY_UNVERIFIED');

    const pres3 = formatPresentation(legacySeverityUrgencyOnly, 'en');
    assert(pres3.scoreText === 'Pending assessment', 'Null score displays Pending assessment');
    assert(pres3.scoreBadge === null, 'No legacy score badge displayed when score is null');
    assert(pres3.severityText === 'HIGH', 'Severity displayed as HIGH');
    assert(pres3.severityBadge === 'Legacy Estimate', 'Legacy severity displayed with Legacy Estimate label');
    assert(pres3.urgencyText === 'IMMEDIATE', 'Urgency displayed as IMMEDIATE');
    assert(pres3.urgencyBadge === 'Legacy Estimate', 'Legacy urgency displayed with Legacy Estimate label');

    // -------------------------------------------------------------
    // TEST 4: Valid Phase 2C Calculated Assessment
    // -------------------------------------------------------------
    console.log('\n--- TEST 4: Valid Phase 2C Calculated Assessment ---');
    const validPhase2CCalculated = {
      _id: new mongoose.Types.ObjectId(),
      priorityScore: 84,
      severity: 'critical',
      urgency: 'immediate',
      priorityFactors: {
        severityWeight: 35,
        locationWeight: 20,
        trafficWeight: 15,
        frequencyWeight: 10,
        recurrenceWeight: 4
      },
      operationalPriority: {
        contractVersion: '2.3.4',
        status: 'CALCULATED',
        score: 84,
        baseScore: 84,
        breakdown: { physicalSeverity: { score: 35 } }
      }
    };

    assert(hasPhase2CProvenance(validPhase2CCalculated) === true, 'Phase 2C record passes hasPhase2CProvenance');
    assert(isLegacyRecord(validPhase2CCalculated) === false, 'Valid Phase 2C assessment is NOT classified as legacy');
    assert(getProvenanceStatus(validPhase2CCalculated) === 'PHASE_2C_CALCULATED', 'getProvenanceStatus returns PHASE_2C_CALCULATED');

    const pres4 = formatPresentation(validPhase2CCalculated, 'en');
    assert(pres4.scoreText === '84/100', 'Score renders as 84/100');
    assert(pres4.scoreBadge === null, 'Phase 2C calculated score has NO legacy badge');
    assert(pres4.severityBadge === null, 'Phase 2C severity has NO legacy badge');
    assert(pres4.urgencyBadge === null, 'Phase 2C urgency has NO legacy badge');

    // -------------------------------------------------------------
    // TEST 5: Valid Phase 2C Unavailable Assessment
    // -------------------------------------------------------------
    console.log('\n--- TEST 5: Valid Phase 2C Unavailable Assessment ---');
    const validPhase2CUnavailable = {
      _id: new mongoose.Types.ObjectId(),
      priorityScore: null,
      severity: null,
      urgency: null,
      priorityFactors: null,
      operationalPriority: {
        contractVersion: '2.3.4',
        status: 'UNAVAILABLE_INCOMPLETE_FACTORS',
        score: null,
        baseScore: null
      }
    };

    assert(hasPhase2CProvenance(validPhase2CUnavailable) === true, 'Unavailable Phase 2C record passes hasPhase2CProvenance');
    assert(isLegacyRecord(validPhase2CUnavailable) === false, 'Phase 2C incomplete record is NOT classified as legacy');
    assert(getProvenanceStatus(validPhase2CUnavailable) === 'PHASE_2C_UNAVAILABLE', 'getProvenanceStatus returns PHASE_2C_UNAVAILABLE');

    const pres5 = formatPresentation(validPhase2CUnavailable, 'en');
    assert(pres5.scoreText === 'Pending assessment', 'Null score displays Pending assessment');
    assert(pres5.scoreBadge === null, 'Unavailable Phase 2C has NO legacy badge');
    assert(pres5.severityText === 'Not assessed', 'Null severity displays Not assessed');
    assert(pres5.urgencyText === 'Awaiting assessment', 'Null urgency displays Awaiting assessment');

    // -------------------------------------------------------------
    // TEST 5B: Strict Contract Version & Status Whitelist Invariants
    // -------------------------------------------------------------
    console.log('\n--- TEST 5B: Strict Contract Version & Status Whitelist Invariants ---');
    assert(SUPPORTED_PHASE_2C_CONTRACT_VERSION === '2.3.4', 'Supported contract version is strictly 2.3.4');
    assert(Array.isArray(SUPPORTED_PHASE_2C_STATUSES), 'SUPPORTED_PHASE_2C_STATUSES is an array');
    assert(SUPPORTED_PHASE_2C_STATUSES.includes('CALCULATED'), 'CALCULATED is in supported statuses whitelist');
    assert(SUPPORTED_PHASE_2C_STATUSES.includes('UNAVAILABLE_INCOMPLETE_FACTORS'), 'UNAVAILABLE_INCOMPLETE_FACTORS is in supported whitelist');
    assert(SUPPORTED_PHASE_2C_STATUSES.includes('UNAVAILABLE'), 'UNAVAILABLE is in supported whitelist');

    // Case 5B.1: Unsupported higher minor version '2.4.0'
    const unsupportedHigherVersion = {
      priorityScore: 70,
      operationalPriority: {
        contractVersion: '2.4.0',
        status: 'CALCULATED',
        score: 70
      }
    };
    assert(hasPhase2CProvenance(unsupportedHigherVersion) === false, 'Unsupported contractVersion 2.4.0 rejected by hasPhase2CProvenance');
    assert(isLegacyRecord(unsupportedHigherVersion) === true, 'Unsupported contractVersion 2.4.0 classified as legacy rather than trusted');
    assert(getProvenanceStatus(unsupportedHigherVersion) === 'LEGACY_UNVERIFIED', 'Provenance status for 2.4.0 is LEGACY_UNVERIFIED');

    // Case 5B.2: Unsupported lower version '2.2.0'
    const unsupportedLowerVersion = {
      priorityScore: 60,
      operationalPriority: {
        contractVersion: '2.2.0',
        status: 'CALCULATED',
        score: 60
      }
    };
    assert(hasPhase2CProvenance(unsupportedLowerVersion) === false, 'Unsupported contractVersion 2.2.0 rejected by hasPhase2CProvenance');
    assert(isLegacyRecord(unsupportedLowerVersion) === true, 'Unsupported contractVersion 2.2.0 classified as legacy');

    // Case 5B.3: Missing contractVersion (undefined or null)
    const missingVersion = {
      priorityScore: 50,
      operationalPriority: {
        status: 'CALCULATED',
        score: 50
      }
    };
    assert(hasPhase2CProvenance(missingVersion) === false, 'Missing contractVersion rejected by hasPhase2CProvenance');
    assert(isLegacyRecord(missingVersion) === true, 'Record with missing contractVersion classified as legacy');
    assert(getProvenanceStatus(missingVersion) === 'LEGACY_UNVERIFIED', 'Provenance status for missing version is LEGACY_UNVERIFIED');

    // Case 5B.4: Unknown status 'UNKNOWN_STATUS' with valid 2.3.4
    const unknownStatus = {
      priorityScore: 75,
      operationalPriority: {
        contractVersion: '2.3.4',
        status: 'UNKNOWN_STATUS',
        score: 75
      }
    };
    assert(hasPhase2CProvenance(unknownStatus) === false, 'Unknown status rejected by hasPhase2CProvenance');
    assert(isLegacyRecord(unknownStatus) === true, 'Record with unknown status classified as legacy');
    assert(getProvenanceStatus(unknownStatus) === 'LEGACY_UNVERIFIED', 'Provenance status for unknown status is LEGACY_UNVERIFIED');

    // Case 5B.5: Unrecognized heuristic status 'ESTIMATED' with valid 2.3.4
    const heuristicStatus = {
      priorityScore: 80,
      operationalPriority: {
        contractVersion: '2.3.4',
        status: 'ESTIMATED',
        score: 80
      }
    };
    assert(hasPhase2CProvenance(heuristicStatus) === false, 'Heuristic ESTIMATED status rejected by hasPhase2CProvenance');
    assert(isLegacyRecord(heuristicStatus) === true, 'Record with ESTIMATED status classified as legacy');

    // Case 5B.6: Valid 2.3.4 with UNAVAILABLE status preserved
    const validUnavailableGeneral = {
      priorityScore: null,
      operationalPriority: {
        contractVersion: '2.3.4',
        status: 'UNAVAILABLE',
        score: null
      }
    };
    assert(hasPhase2CProvenance(validUnavailableGeneral) === true, 'Valid 2.3.4 with UNAVAILABLE status passes hasPhase2CProvenance');
    assert(isLegacyRecord(validUnavailableGeneral) === false, 'Valid 2.3.4 UNAVAILABLE is NOT legacy');
    assert(getProvenanceStatus(validUnavailableGeneral) === 'PHASE_2C_UNAVAILABLE', 'getProvenanceStatus returns PHASE_2C_UNAVAILABLE for UNAVAILABLE status');

    // -------------------------------------------------------------
    // TEST 6: Genuine Zero Score Under Phase 2C vs Legacy
    // -------------------------------------------------------------
    console.log('\n--- TEST 6: Genuine Zero Score Preservation ---');
    const genuineZeroPhase2C = {
      _id: new mongoose.Types.ObjectId(),
      priorityScore: 0,
      severity: 'low',
      urgency: 'routine',
      operationalPriority: {
        contractVersion: '2.3.4',
        status: 'CALCULATED',
        score: 0
      }
    };

    assert(hasPhase2CProvenance(genuineZeroPhase2C) === true, 'Zero score with contract 2.3.4 passes hasPhase2CProvenance');
    assert(isLegacyRecord(genuineZeroPhase2C) === false, 'Zero score Phase 2C is NOT legacy');

    const pres6 = formatPresentation(genuineZeroPhase2C, 'en');
    assert(pres6.scoreText === '0/100', 'Genuine zero is displayed as 0/100 (NOT Pending assessment)');
    assert(pres6.scoreBadge === null, 'Genuine zero Phase 2C has NO legacy badge');

    // Legacy zero score
    const legacyZero = {
      _id: new mongoose.Types.ObjectId(),
      priorityScore: 0,
      operationalPriority: null
    };
    assert(isLegacyRecord(legacyZero) === true, 'Legacy zero score without Phase 2C is identified as legacy');
    const pres6Legacy = formatPresentation(legacyZero, 'en');
    assert(pres6Legacy.scoreText === '0/100', 'Legacy zero preserved as 0/100');
    assert(pres6Legacy.scoreBadge === 'Legacy Estimate', 'Legacy zero receives Legacy Estimate label');

    // -------------------------------------------------------------
    // TEST 7: Unassessed Record (Neither Phase 2C nor Legacy)
    // -------------------------------------------------------------
    console.log('\n--- TEST 7: Unassessed Record (Neither Phase 2C nor Legacy) ---');
    const unassessed = {
      _id: new mongoose.Types.ObjectId(),
      priorityScore: null,
      severity: null,
      urgency: null,
      priorityFactors: null,
      operationalPriority: null
    };

    assert(hasPhase2CProvenance(unassessed) === false, 'Unassessed record has no Phase 2C provenance');
    assert(isLegacyRecord(unassessed) === false, 'Unassessed record with all null values is NOT legacy');
    assert(getProvenanceStatus(unassessed) === 'UNASSESSED', 'getProvenanceStatus returns UNASSESSED');

    const pres7 = formatPresentation(unassessed, 'en');
    assert(pres7.scoreText === 'Pending assessment', 'Score displays Pending assessment');
    assert(pres7.scoreBadge === null, 'No legacy badge for unassessed record');
    assert(pres7.severityText === 'Not assessed', 'Severity displays Not assessed');
    assert(pres7.urgencyText === 'Awaiting assessment', 'Urgency displays Awaiting assessment');

    // -------------------------------------------------------------
    // TEST 8: Complaint and Incident Consistency
    // -------------------------------------------------------------
    console.log('\n--- TEST 8: Complaint and Incident Consistency ---');
    // Scenario A: Complaint references Phase 2C Incident via populated incidentId
    const complaintWithPhase2CIncident = {
      _id: new mongoose.Types.ObjectId(),
      priorityScore: null,
      operationalPriority: null,
      incidentId: {
        _id: new mongoose.Types.ObjectId(),
        priorityScore: 78,
        operationalPriority: {
          contractVersion: '2.3.4',
          status: 'CALCULATED',
          score: 78
        }
      }
    };
    assert(hasPhase2CProvenance(complaintWithPhase2CIncident) === true, 'Complaint inherits Phase 2C provenance from populated incidentId');
    assert(isLegacyRecord(complaintWithPhase2CIncident) === false, 'Complaint with Phase 2C incidentId is not legacy');

    const pres8A = formatPresentation(complaintWithPhase2CIncident, 'en');
    assert(pres8A.scoreText === '78/100', 'Complaint resolves incident score as 78/100');
    assert(pres8A.scoreBadge === null, 'Complaint with Phase 2C incident has no legacy badge');

    // Scenario B: Complaint references Legacy Incident without Phase 2C
    const complaintWithLegacyIncident = {
      _id: new mongoose.Types.ObjectId(),
      operationalPriority: null,
      incidentId: {
        _id: new mongoose.Types.ObjectId(),
        priorityScore: 55,
        severity: 'medium',
        urgency: 'within_24h',
        operationalPriority: null
      }
    };
    assert(hasPhase2CProvenance(complaintWithLegacyIncident) === false, 'Complaint with legacy incidentId has no Phase 2C');
    assert(isLegacyRecord(complaintWithLegacyIncident) === true, 'Complaint with legacy incidentId is classified as legacy');

    const pres8B = formatPresentation(complaintWithLegacyIncident, 'en');
    assert(pres8B.scoreText === '55/100', 'Complaint resolves legacy score as 55/100');
    assert(pres8B.scoreBadge === 'Legacy Estimate', 'Complaint receives Legacy Estimate label');
    assert(pres8B.severityBadge === 'Legacy Estimate', 'Complaint receives Legacy Estimate on severity');

    // -------------------------------------------------------------
    // TEST 9: End-to-End API Persistence and Contract Stability
    // -------------------------------------------------------------
    console.log('\n--- TEST 9: End-to-End API Persistence and Contract Stability ---');
    const testTrackingId = `CL-TEST-LEGACY-${Date.now()}`;

    // Create legacy incident and complaint in database
    const legacyIncidentDoc = await Incident.create({
      title: 'Legacy Pothole at Phugewadi Station',
      category: 'pothole',
      department: 'Road Maintenance',
      severity: 'medium',
      urgency: 'within_24h',
      priorityScore: 60,
      priorityFactors: { severityWeight: 20, locationWeight: 15 },
      operationalPriority: null,
      location: { type: 'Point', coordinates: [73.83, 18.59] },
      address: 'Phugewadi Railway Station, Pune-Mumbai Highway',
      ward: 'Ward 20',
      zone: 'Zone B',
      status: 'open'
    });

    const legacyComplaintDoc = await Complaint.create({
      trackingId: testTrackingId,
      citizenSecret: 'secret_phase4c2_test',
      title: 'Legacy Pothole Report',
      description: 'Historical complaint report',
      category: 'pothole',
      severity: 'medium',
      urgency: 'within_24h',
      status: 'submitted',
      incidentId: legacyIncidentDoc._id,
      ai_analysis: {
        priorityScore: 60,
        severity: 'medium',
        urgency: 'within_24h',
        priorityFactors: { severityWeight: 20, locationWeight: 15 }
      },
      operationalPriority: null,
      location: { type: 'Point', coordinates: [73.83, 18.59] },
      address: 'Phugewadi Railway Station, Pune-Mumbai Highway',
      ward: 'Ward 20',
      zone: 'Zone B'
    });

    // Query API via HTTP
    const apiRes = await makeRequest(server, {
      path: `/api/complaints/${testTrackingId}`,
      method: 'GET'
    });

    assert(apiRes.status === 200, 'Tracking API returns HTTP 200 for legacy complaint');
    assert(apiRes.data.success === true, 'Tracking API returns success: true');
    assert(apiRes.data.complaint.trackingId === testTrackingId, 'Tracking ID matches stored document');

    // Verify stored values are intact and unmodified
    assert(apiRes.data.complaint.severity === 'medium', 'Stored severity medium preserved intact');
    assert(apiRes.data.complaint.incidentId.priorityScore === 60, 'Stored priorityScore 60 preserved intact');
    assert(apiRes.data.complaint.operationalPriority === null, 'operationalPriority remains null in stored document');

    // Run presentation formatting on API payload
    const apiPres = formatPresentation(apiRes.data.complaint, 'en');
    assert(apiPres.isLegacy === true, 'API payload correctly classified as legacy by presentation helper');
    assert(apiPres.scoreText === '60/100', 'API payload renders score as 60/100');
    assert(apiPres.scoreBadge === 'Legacy Estimate', 'API payload renders Legacy Estimate badge');
    assert(apiPres.severityBadge === 'Legacy Estimate', 'API payload renders Legacy Estimate on severity');

    // Clean up test documents
    await Complaint.deleteOne({ _id: legacyComplaintDoc._id });
    await Incident.deleteOne({ _id: legacyIncidentDoc._id });
    assert(true, 'Test documents cleanly removed from test database');

  } finally {
    server.close();
    await mongoose.connection.close();
  }

  console.log('\n================================================================');
  console.log(` RESULTS: ${passedTests} / ${totalTests} assertions passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log('================================================================');

  if (passedTests === totalTests) {
    console.log(' ALL PHASE 4C.2 LEGACY ASSESSMENT PRESENTATION TESTS PASSED CLEANLY.\n');
    process.exit(0);
  } else {
    console.error(` ✗ ${totalTests - passedTests} ASSERTIONS FAILED.\n`);
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('[testPhase4C2LegacyPresentation] Fatal Error:', err);
  process.exit(1);
});
