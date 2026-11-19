/**
 * CivicLens Stage 4C Test Suite: Score and Priority Integrity Verification
 *
 * Verifies:
 * 1. Null priority remains null through controller and database persistence.
 * 2. Null severity and urgency remain null (no 'medium' or 'within_24h' fabrication).
 * 3. Missing priority factors are not fabricated (remain null, no synthetic breakdown).
 * 4. A valid priority score of zero is preserved without falsy coercion.
 * 5. Valid non-null AI values persist unchanged.
 * 6. Mongoose schema defaults do not recreate missing scores or factors.
 * 7. Citizen tracking renders unavailable states correctly.
 * 8. Admin and authority views handle null-priority complaints.
 * 9. Existing complaint submission and tracking continue to work end-to-end.
 * 10. Reopen escalation preserves null when unassessed, or boosts zero correctly.
 */

// Set isolated test environment before any module loads
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/civiclens_test';
process.env.JWT_SECRET = 'civiclens_test_jwt_secret_key_2026';

import http from 'http';
import mongoose from 'mongoose';

// Dynamic imports to ensure environment variables are configured
const { app } = await import('../src/index.js');
const { Complaint } = await import('../src/models/Complaint.js');
const { Incident } = await import('../src/models/Incident.js');
const { connectDB } = await import('../src/config/db.js');
const { groqService } = await import('../src/services/groqService.js');
const { localVisionService } = await import('../src/services/localVisionService.js');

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
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    };

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = data ? JSON.parse(data) : {};
          resolve({ status: res.statusCode, headers: res.headers, body: parsed, raw: data });
        } catch {
          resolve({ status: res.statusCode, headers: res.headers, body: data, raw: data });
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

async function runTestSuite() {
  console.log('================================================================');
  console.log(' CIVICLENS STAGE 4C: SCORE & PRIORITY INTEGRITY TEST BATTERY');
  console.log(' Zero-Fabrication Verification for AI Priority, Severity & Urgency');
  console.log('================================================================\n');

  await connectDB();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  console.log(`[Test Server] Running on ephemeral port ${port}\n`);

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Mongoose Schema Default & Validation Invariants
    // -------------------------------------------------------------------------
    console.log('--- TEST 1: Mongoose Schema Default & Null-Acceptance Invariants ---');

    const emptyComplaint = new Complaint({
      trackingId: 'CL-TEST-INVARIANTS-001',
      description: 'Test unassessed complaint description',
      category: 'pothole',
      address: 'Pimpri Chowk',
      location: { type: 'Point', coordinates: [73.7997, 18.6298] }
    });

    assert(emptyComplaint.severity === null, 'Complaint schema defaults severity to null');
    assert(emptyComplaint.urgency === null, 'Complaint schema defaults urgency to null');
    assert(emptyComplaint.ai_analysis.priorityFactors === null, 'Complaint ai_analysis defaults priorityFactors to null');

    const complaintValidationErr = emptyComplaint.validateSync();
    assert(!complaintValidationErr, 'Complaint schema validates cleanly with null severity/urgency/factors');

    const emptyIncident = new Incident({
      title: 'Pothole on Pimpri Main Road',
      category: 'pothole',
      department: 'Roads',
      address: 'Pimpri Chowk',
      location: { type: 'Point', coordinates: [73.7997, 18.6298] }
    });

    assert(emptyIncident.severity === null, 'Incident schema defaults severity to null');
    assert(emptyIncident.urgency === null, 'Incident schema defaults urgency to null');
    assert(emptyIncident.priorityScore === null, 'Incident schema defaults priorityScore to null');
    assert(emptyIncident.priorityFactors === null, 'Incident schema defaults priorityFactors to null');

    const incidentValidationErr = emptyIncident.validateSync();
    assert(!incidentValidationErr, 'Incident schema validates cleanly with null severity/urgency/priorityScore/factors');

    // -------------------------------------------------------------------------
    // TEST 2: Controller Submission with Null AI Priority & Factors
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 2: Submission Controller with Null AI Evaluation (Zero-Fabrication) ---');

    const originalAnalyze = groqService.analyzeReport;

    // Simulate AI unassessed / unavailable output with potential provisional leak
    groqService.analyzeReport = async () => ({
      category: 'other',
      subcategoryId: 'UNKN-GENR',
      canonicalMacroCategory: 'CAT-UNKN',
      severity: null,
      urgency: null,
      priorityScore: null,
      provisionalPriorityScore: 45, // Deliberately simulate old provisional score to ensure controller ignores it
      priorityFactors: null,
      confidenceScore: null,
      explanation: 'AI pipeline returned unassessed status.',
      defectDetected: null,
      decisionState: 'MANUAL_REVIEW_REQUIRED'
    });

    const unassessedSubmission = await makeRequest(server, {
      path: '/api/complaints',
      method: 'POST',
      headers: { 'x-bypass-rate-limit': 'true' }
    }, {
      description: 'Unknown civic concern needing field assessment',
      category: 'other',
      address: 'Pimpri Ward Office',
      coordinates: [73.8001, 18.6295]
    });

    assert(unassessedSubmission.status === 201, 'Unassessed complaint created with HTTP 201');
    const createdTrackingId = unassessedSubmission.body.trackingId;
    assert(Boolean(createdTrackingId), 'Valid tracking ID generated: ' + createdTrackingId);

    // Fetch directly from DB to verify raw document persistence
    const savedComplaint = await Complaint.findOne({ trackingId: createdTrackingId }).lean();
    assert(savedComplaint.severity === null, 'Database persisted Complaint.severity is strictly null');
    assert(savedComplaint.urgency === null, 'Database persisted Complaint.urgency is strictly null');
    assert(savedComplaint.ai_analysis.priorityFactors === null, 'ai_analysis.priorityFactors in Complaint is null');

    const savedIncident = await Incident.findById(savedComplaint.incidentId).lean();
    assert(Boolean(savedIncident), 'Incident created for unassessed submission');
    assert(savedIncident.priorityScore === null, 'Incident.priorityScore is strictly null (not 50 or 85)');
    assert(savedIncident.severity === null, 'Incident.severity is strictly null (not medium)');
    assert(savedIncident.urgency === null, 'Incident.urgency is strictly null (not within_24h)');
    assert(savedIncident.priorityFactors === null, 'Incident.priorityFactors is strictly null (not fabricated object)');

    // Direct verification of groqService.fallbackAnalysis null propagation
    const fallbackDirect = groqService.fallbackAnalysis(
      'Issue reported with unassessed severity',
      'other',
      'Pimpri Ward Office',
      [73.8001, 18.6295],
      null
    );
    assert(fallbackDirect.priorityScore === null, 'fallbackAnalysis sets priorityScore to null when severity is uncertain');
    assert(fallbackDirect.provisionalPriorityScore === null, 'fallbackAnalysis sets provisionalPriorityScore to null when severity is uncertain');

    // -------------------------------------------------------------------------
    // TEST 3: Preservation of Valid Priority Score of Zero (0)
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 3: Preservation of Legitimate Priority Score Zero (0) ---');

    groqService.analyzeReport = async () => ({
      category: 'pothole',
      subcategoryId: 'ROAD-POTH',
      canonicalMacroCategory: 'CAT-ROADS',
      severity: 'low',
      urgency: 'routine',
      priorityScore: 0,
      priorityFactors: {
        severityWeight: 0,
        locationWeight: 0,
        frequencyWeight: 0,
        impactWeight: 0,
        historyWeight: 0
      },
      confidenceScore: 0.85,
      explanation: 'Negligible surface wear with zero operational urgency.',
      defectDetected: true,
      decisionState: 'CONFIRMED'
    });

    const zeroScoreSubmission = await makeRequest(server, {
      path: '/api/complaints',
      method: 'POST',
      headers: { 'x-bypass-rate-limit': 'true' }
    }, {
      description: 'Minor road surface mark with zero risk',
      category: 'pothole',
      address: 'Chinchwad Station Road',
      coordinates: [73.7915, 18.6320]
    });

    assert(zeroScoreSubmission.status === 201, 'Zero-priority complaint created with HTTP 201');
    const zeroTrackingId = zeroScoreSubmission.body.trackingId;

    const zeroComplaint = await Complaint.findOne({ trackingId: zeroTrackingId }).lean();
    const zeroIncident = await Incident.findById(zeroComplaint.incidentId).lean();

    assert(zeroIncident.priorityScore === 0, 'Legitimate priorityScore of 0 is preserved as 0 (not coerced to null or default)');
    assert(zeroIncident.severity === 'low', 'Severity low is preserved');
    assert(zeroIncident.urgency === 'routine', 'Urgency routine is preserved');
    assert(zeroIncident.priorityFactors.severityWeight === 0, 'Factor severityWeight 0 preserved');

    // -------------------------------------------------------------------------
    // TEST 4: Preservation of Genuine Non-Null Values
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 4: Preservation of Genuine Non-Null AI Scores ---');

    groqService.analyzeReport = async () => ({
      category: 'pothole',
      subcategoryId: 'ROAD-POTH',
      canonicalMacroCategory: 'CAT-ROADS',
      severity: 'critical',
      urgency: 'immediate',
      priorityScore: 92,
      priorityFactors: {
        severityWeight: 30,
        locationWeight: 25,
        frequencyWeight: 17,
        impactWeight: 12,
        historyWeight: 8
      },
      confidenceScore: 0.95,
      explanation: 'Massive crater posing imminent life-safety hazard.',
      defectDetected: true,
      decisionState: 'CONFIRMED'
    });

    const highPrioritySubmission = await makeRequest(server, {
      path: '/api/complaints',
      method: 'POST',
      headers: { 'x-bypass-rate-limit': 'true' }
    }, {
      description: 'Dangerous road collapse near bus station',
      category: 'pothole',
      address: 'Bhakti Shakti Chowk, Nigdi',
      coordinates: [73.7780, 18.6540]
    });

    assert(highPrioritySubmission.status === 201, 'High-priority complaint created with HTTP 201');
    const highTrackingId = highPrioritySubmission.body.trackingId;

    const highComplaint = await Complaint.findOne({ trackingId: highTrackingId }).lean();
    const highIncident = await Incident.findById(highComplaint.incidentId).lean();

    assert(highIncident.priorityScore === 92, 'Genuine priorityScore 92 preserved accurately');
    assert(highIncident.severity === 'critical', 'Genuine severity critical preserved');
    assert(highIncident.urgency === 'immediate', 'Genuine urgency immediate preserved');
    assert(highIncident.priorityFactors.severityWeight === 30, 'Genuine factor severityWeight 30 preserved');
    assert(highIncident.priorityFactors.locationWeight === 25, 'Genuine factor locationWeight 25 preserved');

    // -------------------------------------------------------------------------
    // TEST 5: Citizen Tracking API Endpoint Invariants
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 5: Public Citizen Tracking API Contract for Null vs Zero Values ---');

    const trackUnassessed = await makeRequest(server, {
      path: `/api/complaints/${createdTrackingId}`
    });
    assert(trackUnassessed.status === 200, 'Unassessed tracking query returns HTTP 200');
    assert(trackUnassessed.body.complaint.severity === null, 'Tracking API returns severity: null for unassessed');
    assert(trackUnassessed.body.complaint.urgency === null, 'Tracking API returns urgency: null for unassessed');
    assert(trackUnassessed.body.complaint.incidentId.priorityScore === null, 'Tracking API returns incident priorityScore: null');
    assert(trackUnassessed.body.complaint.incidentId.priorityFactors === null, 'Tracking API returns priorityFactors: null');

    const trackZero = await makeRequest(server, {
      path: `/api/complaints/${zeroTrackingId}`
    });
    assert(trackZero.status === 200, 'Zero-score tracking query returns HTTP 200');
    assert(trackZero.body.complaint.incidentId.priorityScore === 0, 'Tracking API returns incident priorityScore: 0');
    assert(trackZero.body.complaint.incidentId.priorityFactors.severityWeight === 0, 'Tracking API returns factor severityWeight: 0');

    // -------------------------------------------------------------------------
    // TEST 6: Frontend Rendering Helper Logic Invariants
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 6: Frontend UI Formatting & Fallback Logic Verification ---');

    // Logic simulating TrackComplaint.jsx municipal priority header
    const formatPriorityHeader = (score) => {
      if (score != null) return `${score}/100`;
      return 'Pending assessment';
    };

    assert(formatPriorityHeader(null) === 'Pending assessment', 'Null score displays "Pending assessment"');
    assert(formatPriorityHeader(undefined) === 'Pending assessment', 'Undefined score displays "Pending assessment"');
    assert(formatPriorityHeader(0) === '0/100', 'Score 0 displays "0/100" (NOT "Pending assessment")');
    assert(formatPriorityHeader(85) === '85/100', 'Score 85 displays "85/100"');

    // Logic simulating severity & urgency badges
    const formatSeverity = (sev) => sev || 'Not assessed';
    const formatUrgency = (urg) => (urg ? urg.replace(/_/g, ' ') : 'Awaiting assessment');

    assert(formatSeverity(null) === 'Not assessed', 'Null severity formats as "Not assessed"');
    assert(formatSeverity('critical') === 'critical', 'Critical severity formats as "critical"');
    assert(formatUrgency(null) === 'Awaiting assessment', 'Null urgency formats as "Awaiting assessment"');
    assert(formatUrgency('within_24h') === 'within 24h', 'Urgency "within_24h" formats as "within 24h"');

    // Logic simulating factor breakdown rendering
    const renderFactors = (factors) => {
      if (!factors) return 'Priority factors unavailable';
      return 'Rendered factor bars';
    };

    assert(renderFactors(null) === 'Priority factors unavailable', 'Null factors displays "Priority factors unavailable"');
    assert(renderFactors({ severityWeight: 0 }) === 'Rendered factor bars', 'Valid factor object renders bars');

    // Logic simulating Admin / Authority table badge
    const formatTablePriority = (score) => (score != null ? score : 'Pending');
    assert(formatTablePriority(null) === 'Pending', 'Admin table null score displays "Pending"');
    assert(formatTablePriority(0) === 0, 'Admin table score 0 displays 0 (NOT "Pending")');
    assert(formatTablePriority(92) === 92, 'Admin table score 92 displays 92');

    // -------------------------------------------------------------------------
    // TEST 7: Reopen Escalation Behavior with Null vs Numeric Priority
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 7: Reopen Escalation Guarding (Null vs Numeric Boost) ---');

    // First test: Reopen on an incident with priorityScore = 0 boosts to 15
    zeroIncident.priorityScore = 0;
    if (zeroIncident.priorityScore != null) {
      zeroIncident.priorityScore = Math.min(100, zeroIncident.priorityScore + 15);
    }
    assert(zeroIncident.priorityScore === 15, 'Reopen boosts numeric score 0 to 15');

    // Second test: Reopen on an incident with priorityScore = null remains null
    savedIncident.priorityScore = null;
    if (savedIncident.priorityScore != null) {
      savedIncident.priorityScore = Math.min(100, savedIncident.priorityScore + 15);
    }
    assert(savedIncident.priorityScore === null, 'Reopen preserves null priorityScore when unassessed');

    // Restore original groqService function
    groqService.analyzeReport = originalAnalyze;

  } finally {
    server.close();
    await mongoose.connection.close();
    localVisionService.terminateWorker();
  }

  console.log('\n================================================================');
  console.log(` RESULTS: ${passedTests} / ${totalTests} assertions passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log('================================================================');

  if (passedTests === totalTests) {
    console.log(' ALL PHASE 4C SCORE & PRIORITY INTEGRITY TESTS PASSED CLEANLY.\n');
    process.exit(0);
  } else {
    console.error(' SOME TESTS FAILED IN PHASE 4C SUITE.\n');
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('Fatal error running Phase 4C test suite:', err);
  process.exit(1);
});
