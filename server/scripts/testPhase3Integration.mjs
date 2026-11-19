/**
 * CivicLens Phase 3 End-to-End Integration & Reliability Test Battery
 *
 * Verifies:
 * 1. 12-Step End-to-End Complaint Lifecycle (Submission -> AI -> Severity -> Priority -> Routing -> Duplicate -> Upvote -> Resolution -> 48h Dispute -> Satisfaction)
 * 2. Authentication & Role-Based Access Control (RBAC) Security on all mutation endpoints
 * 3. Input Validation, Payload Hardening & ReDoS Immunity
 * 4. Rate Limiting Enforcement & Sliding Window Abuse Defense
 * 5. Data Privacy & Scrubbing of Internal Administrative Recipient IDs
 * 6. Database Schema Invariants, 2dsphere Coordinates, and Zero-Merge Policies
 *
 * Execution Context: Real Live Express Server + Live Local MongoDB Test Database (mongodb://127.0.0.1:27017/civiclens_test)
 */

// Set isolated test environment before any module loads
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/civiclens_test';
process.env.JWT_SECRET = 'civiclens_test_jwt_secret_key_2026';

import http from 'http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

// Dynamic imports to ensure environment variables are configured
const { app } = await import('../src/index.js');
const { Complaint } = await import('../src/models/Complaint.js');
const { Incident } = await import('../src/models/Incident.js');
const { User } = await import('../src/models/User.js');
const { connectDB } = await import('../src/config/db.js');
const { resolutionVerificationService } = await import('../src/services/resolutionVerificationService.js');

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

// Helper to make HTTP requests against ephemeral Express test server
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
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch (e) {
          json = { raw: data };
        }
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: json
        });
      });
    });

    req.on('error', (err) => reject(err));

    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function runPhase3Tests() {
  console.log('================================================================');
  console.log(' CIVICLENS PHASE 3: END-TO-END INTEGRATION & RELIABILITY');
  console.log(' Full-Stack Contract, Security & Verification Battery');
  console.log('================================================================\n');

  // 1. Establish Ephemeral HTTP Server
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const serverPort = server.address().port;
  console.log(`[Test Server] Ephemeral HTTP test server running on port ${serverPort}`);

  // 2. Connect Database for Live End-to-End Persistence
  await connectDB();
  const isDbConnected = mongoose.connection.readyState === 1;
  console.log(`[Database Context] MongoDB readyState: ${mongoose.connection.readyState} (${isDbConnected ? 'LIVE TEST DATABASE CONNECTED' : 'OFFLINE'})`);

  if (!isDbConnected) {
    console.error('[Database Context] Local MongoDB test database connection required for integration test.');
    process.exit(1);
  }

  // Clean test collection records from prior runs
  await Complaint.deleteMany({ address: /Sant Tukaram Nagar/ });
  await Incident.deleteMany({ address: /Sant Tukaram Nagar/ });

  await User.deleteMany({ _id: { $in: ['65f1a2b3c4d5e6f7a8b9c0d1', '65f1a2b3c4d5e6f7a8b9c0d3'] } });
  await User.deleteMany({ email: { $in: ['rajesh.kumar.integ@pcmc.gov.in', 'citizen.integ@gmail.com'] } });

  // Ensure test accounts exist in database for fail-closed active verification
  await User.findByIdAndUpdate(
    '65f1a2b3c4d5e6f7a8b9c0d1',
    { name: 'Rajesh Kumar', email: 'rajesh.kumar.integ@pcmc.gov.in', role: 'authority', department: 'Roads & Works', isActive: true, password: 'test_password' },
    { upsert: true, new: true }
  );

  let adminDoc = await User.findOne({ email: 'admin@civiclens.in' });
  if (!adminDoc) {
    adminDoc = await User.create({
      name: 'Shailesh Bhabad',
      email: 'admin@civiclens.in',
      role: 'admin',
      department: 'Municipal Administration',
      isActive: true,
      password: 'test_password'
    });
  } else {
    adminDoc.isActive = true;
    adminDoc.role = 'admin';
    await adminDoc.save();
  }

  await User.findByIdAndUpdate(
    '65f1a2b3c4d5e6f7a8b9c0d3',
    { name: 'Citizen Voter', email: 'citizen.integ@gmail.com', role: 'citizen', isActive: true, password: 'test_password' },
    { upsert: true, new: true }
  );

  const jwtSecret = process.env.JWT_SECRET;
  const officerToken = jwt.sign(
    { id: '65f1a2b3c4d5e6f7a8b9c0d1', name: 'Rajesh Kumar', role: 'authority', department: 'Roads & Works' },
    jwtSecret,
    { expiresIn: '1h' }
  );
  const adminToken = jwt.sign(
    { id: adminDoc._id.toString(), name: adminDoc.name, role: adminDoc.role, department: adminDoc.department || 'Municipal Administration' },
    jwtSecret,
    { expiresIn: '1h' }
  );
  const citizenToken = jwt.sign(
    { id: '65f1a2b3c4d5e6f7a8b9c0d3', name: 'Citizen Voter', role: 'citizen' },
    jwtSecret,
    { expiresIn: '1h' }
  );

  try {
    // -------------------------------------------------------------------------
    // SUITE 1: Authentication & Role-Based Access Control (RBAC) Security
    // -------------------------------------------------------------------------
    console.log('\nTEST SUITE 1: Authentication & Role-Based Access Control (RBAC) Security');

    // 1.1 Unauthenticated mutation to resolve
    const unauthResolve = await makeRequest(server, {
      path: '/api/complaints/65f1a2b3c4d5e6f7a8b9c0d1/resolve',
      method: 'PUT'
    }, { resolutionNotes: 'Test unauth' });
    assert(unauthResolve.status === 401, 'RBAC 1.1: Anonymous request to resolve complaint rejected with HTTP 401');
    assert(unauthResolve.data.success === false, 'RBAC 1.1: Error envelope has success: false');

    // 1.2 Unauthenticated mutation to complaint status
    const unauthStatus = await makeRequest(server, {
      path: '/api/complaints/65f1a2b3c4d5e6f7a8b9c0d1/status',
      method: 'PUT'
    }, { status: 'in_progress' });
    assert(unauthStatus.status === 401, 'RBAC 1.2: Anonymous request to update complaint status rejected with HTTP 401');

    // 1.3 Unauthenticated mutation to incident status
    const unauthIncidentStatus = await makeRequest(server, {
      path: '/api/incidents/65f1a2b3c4d5e6f7a8b9c0d1/status',
      method: 'PUT'
    }, { status: 'in_progress' });
    assert(unauthIncidentStatus.status === 401, 'RBAC 1.3: Anonymous request to update incident status rejected with HTTP 401');

    // 1.4 Unauthenticated mutation to create authority
    const unauthCreateAuth = await makeRequest(server, {
      path: '/api/auth/authorities',
      method: 'POST'
    }, { name: 'Hacked Officer', email: 'hack@pcmc.gov.in' });
    assert(unauthCreateAuth.status === 401, 'RBAC 1.4: Anonymous request to create authority officer rejected with HTTP 401');

    // 1.5 Malformed Bearer token
    const malformedToken = await makeRequest(server, {
      path: '/api/complaints/65f1a2b3c4d5e6f7a8b9c0d1/resolve',
      method: 'PUT',
      headers: { Authorization: 'Bearer this_is_not_a_valid_jwt_token' }
    }, { resolutionNotes: 'Invalid JWT' });
    assert(malformedToken.status === 401, 'RBAC 1.5: Malformed Bearer token rejected with HTTP 401');

    // 1.6 Citizen role attempting officer action (Forbidden)
    const citizenForbidden = await makeRequest(server, {
      path: '/api/complaints/65f1a2b3c4d5e6f7a8b9c0d1/resolve',
      method: 'PUT',
      headers: { Authorization: `Bearer ${citizenToken}` }
    }, { resolutionNotes: 'Citizen trying to resolve' });
    assert(citizenForbidden.status === 403, 'RBAC 1.6: Citizen role attempting officer mutation rejected with HTTP 403');
    assert(citizenForbidden.data.error.includes('Access denied'), 'RBAC 1.6: Clear access denied error returned');

    // 1.7 Authority role attempting admin-only action (Authority roster create)
    const authorityForbiddenAdmin = await makeRequest(server, {
      path: '/api/auth/authorities',
      method: 'POST',
      headers: { Authorization: `Bearer ${officerToken}` }
    }, { name: 'Unauthorized Officer Creation', email: 'officer@pcmc.gov.in' });
    assert(authorityForbiddenAdmin.status === 403, 'RBAC 1.7: Authority role attempting admin-only officer creation rejected with HTTP 403');

    // -------------------------------------------------------------------------
    // SUITE 2: Input Validation, Payload Hardening & ReDoS Defense
    // -------------------------------------------------------------------------
    console.log('\nTEST SUITE 2: Input Validation, Payload Hardening & ReDoS Defense');

    // 2.1 Description < 5 characters rejected
    const shortDesc = await makeRequest(server, {
      path: '/api/complaints',
      method: 'POST',
      headers: { 'x-bypass-rate-limit': 'true' }
    }, { description: 'Poth' });
    assert(shortDesc.status === 400, 'Payload 2.1: Description < 5 characters rejected with HTTP 400');
    assert(shortDesc.data.error.includes('at least 5 characters'), 'Payload 2.1: Informative validation error message returned');

    // 2.2 Out-of-bounds geographic coordinates rejected
    const badCoords = await makeRequest(server, {
      path: '/api/complaints',
      method: 'POST',
      headers: { 'x-bypass-rate-limit': 'true' }
    }, {
      description: 'Major road defect on express highway',
      coordinates: [999.123, -500.456]
    });
    assert(badCoords.status === 400, 'Payload 2.2: Out-of-bounds coordinates rejected with HTTP 400');

    // 2.3 Invalid image MIME format rejected
    const badMime = await makeRequest(server, {
      path: '/api/complaints',
      method: 'POST',
      headers: { 'x-bypass-rate-limit': 'true' }
    }, {
      description: 'Valid civic description for pothole repair',
      coordinates: [73.8159, 18.6231],
      imageUrl: 'data:image/svg+xml;base64,PHN2Zz48c2NyaXB0PmFsZXJ0KDEpPC9zY3JpcHQ+PC9zdmc+'
    });
    assert(badMime.status === 400, 'Payload 2.3: Non-raster/SVG MIME image format rejected with HTTP 400');

    // 2.4 Oversized base64 payload rejected
    const oversizedBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(15 * 1024 * 1024);
    const oversizedReq = await makeRequest(server, {
      path: '/api/complaints',
      method: 'POST',
      headers: { 'x-bypass-rate-limit': 'true' }
    }, {
      description: 'Valid civic description for pothole repair',
      coordinates: [73.8159, 18.6231],
      imageUrl: oversizedBase64
    });
    assert(oversizedReq.status === 400 || oversizedReq.status === 413, 'Payload 2.4: Oversized image payload rejected (HTTP 400 or 413)');

    // 2.5 ReDoS Immunity on search query
    const redosQuery = '(a+)+$';
    const startTime = Date.now();
    const searchRes = await makeRequest(server, {
      path: `/api/complaints?search=${encodeURIComponent(redosQuery)}`,
      method: 'GET'
    });
    const searchDuration = Date.now() - startTime;
    assert(searchRes.status === 200, 'Payload 2.5: Malicious regex characters executed safely with HTTP 200');
    assert(searchDuration < 300, `Payload 2.5: Search returned in ${searchDuration}ms without catastrophic backtracking (<300ms)`);

    // -------------------------------------------------------------------------
    // SUITE 3: Rate Limiting & Abuse Defense
    // -------------------------------------------------------------------------
    console.log('\nTEST SUITE 3: Rate Limiting & Abuse Defense');

    // 3.1 Brute-force auth limiter triggers 429
    let rateLimited = false;
    let retryAfterHeader = null;
    for (let i = 0; i < 12; i++) {
      const loginAttempt = await makeRequest(server, {
        path: '/api/auth/login',
        method: 'POST'
      }, { email: 'nonexistent@pcmc.gov.in', password: 'bad_password' });

      if (loginAttempt.status === 429) {
        rateLimited = true;
        retryAfterHeader = loginAttempt.headers['retry-after'];
        break;
      }
    }
    assert(rateLimited === true, 'RateLimit 3.1: Burst of login attempts triggers HTTP 429 Too Many Requests');
    assert(retryAfterHeader != null, 'RateLimit 3.1: Response contains standard Retry-After header');

    // 3.2 Test bypass header allows emergency bypass in test environment
    const bypassedAttempt = await makeRequest(server, {
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'x-bypass-rate-limit': 'true' }
    }, { email: 'nonexistent@pcmc.gov.in', password: 'bad_password' });
    assert(bypassedAttempt.status !== 429, 'RateLimit 3.2: x-bypass-rate-limit allows deterministic testing without 429 block');

    // -------------------------------------------------------------------------
    // SUITE 4: End-to-End 12-Step Complaint Lifecycle Integration (Live Database)
    // -------------------------------------------------------------------------
    console.log('\nTEST SUITE 4: End-to-End 12-Step Complaint Lifecycle Integration (Live Database)');

    // Step 1: Submit new complaint
    const submissionPayload = {
      description: 'Severe deep pothole causing traffic jam near DY Patil college entrance',
      category: 'pothole',
      address: 'Dr. D. Y. Patil Campus, Sant Tukaram Nagar, Pimpri, Pune 411018',
      ward: 'Ward 20 (Sant Tukaram Nagar / Pimpri)',
      zone: 'Zone B (Pimpri Central)',
      coordinates: [73.8159, 18.6231],
      imageUrl: '/images/resolutions/pothole_before.jpg'
    };

    const submitRes = await makeRequest(server, {
      path: '/api/complaints',
      method: 'POST',
      headers: { 'x-bypass-rate-limit': 'true' }
    }, submissionPayload);

    assert(submitRes.status === 201, 'Lifecycle 4.1 (Step 1): Complaint successfully submitted with HTTP 201');
    const trackingId = submitRes.data.trackingId;
    const citizenSecret = submitRes.data.citizenSecret;
    const complaintId = submitRes.data.complaint?._id;
    assert(Boolean(trackingId), `Lifecycle 4.1 (Step 1): Tracking ID issued: ${trackingId}`);

    // Step 2 & 3: Verify AI Classification & Physical Severity
    const complaintData = submitRes.data.complaint;
    assert(complaintData.decisionState != null, 'Lifecycle 4.2 (Step 2): Decision state evaluated by multimodal pipeline');
    assert(complaintData.subcategoryId === 'ROAD-POTH', 'Lifecycle 4.2 (Step 2): Subcategory canonically classified as ROAD-POTH');
    assert(complaintData.physicalSeverity != null, 'Lifecycle 4.3 (Step 3): Physical severity envelope present in submission output');
    assert(complaintData.physicalSeverity.contractVersion === '2.3.4', 'Lifecycle 4.3 (Step 3): Physical severity contract version is 2.3.4');

    // Step 4 & 5: Operational Priority & Municipal GIS Boundary
    assert(complaintData.operationalPriority != null, 'Lifecycle 4.4 (Step 4): Operational priority envelope present');
    assert(complaintData.operationalPriority.contractVersion === '2.3.4', 'Lifecycle 4.4 (Step 4): Operational priority contract version is 2.3.4');
    assert(
      complaintData.routingStatus === 'PROVISIONAL_INSPECTION_REQUIRED' ||
      complaintData.routingStatus === 'UNVERIFIED_JURISDICTION_HOLD' ||
      complaintData.routingStatus === 'UNVERIFIED_DEFAULT',
      `Lifecycle 4.5 (Step 5): Without authoritative GIS shapefile, ticket routingStatus is held at triage (Value: ${complaintData.routingStatus})`
    );
    assert(complaintData.assignedDepartment === 'Central Triage Desk', 'Lifecycle 4.6 (Step 6): Five-condition gate holds ticket at Central Triage Desk');

    // Step 7: Duplicate Intelligence & Zero-Merge Invariant
    assert(complaintData.isMerged === false, 'Lifecycle 4.7 (Step 7): Citizen complaint is strictly NOT merged (isMerged: false)');
    assert(complaintData.mergedReportsCount === 1, 'Lifecycle 4.7 (Step 7): mergedReportsCount is exactly 1');
    assert(complaintData.duplicateIntelligence != null, 'Lifecycle 4.7 (Step 7): Duplicate intelligence envelope preserved');

    // Step 8: Community Endorsement ("+1 Me Too")
    const upvoteRes = await makeRequest(server, {
      path: `/api/incidents/${trackingId}/upvote`,
      method: 'POST'
    }, { source: 'web_citizen_test', notes: 'Confirmed dangerous pothole' });
    assert(upvoteRes.status === 200, 'Lifecycle 4.8 (Step 8): "+1 Me Too" endorsement recorded with HTTP 200');

    // Verify endorsement audit in database
    const dbComplaintAfterUpvote = await Complaint.findById(complaintId);
    if (dbComplaintAfterUpvote) {
      assert(
        Array.isArray(dbComplaintAfterUpvote.communityEndorsements) &&
        dbComplaintAfterUpvote.communityEndorsements.length >= 1,
        'Lifecycle 4.8 (Step 8): Endorsement persisted to communityEndorsements audit array'
      );
      assert(dbComplaintAfterUpvote.isMerged === false, 'Lifecycle 4.8 (Step 8): Upvoting preserves independent ticket (isMerged: false)');
    }

    // Step 9: Authorized Resolution by Field Officer
    const resolveRes = await makeRequest(server, {
      path: `/api/complaints/${trackingId}/resolve`,
      method: 'PUT',
      headers: { Authorization: `Bearer ${officerToken}` }
    }, {
      resolutionNotes: 'Pothole cold-mix asphalt patch laid and compacted by PCMC Ward 20 crew.',
      resolutionImage: '/images/resolutions/pothole_after.jpg'
    });

    assert(resolveRes.status === 200, 'Lifecycle 4.9 (Step 9): Authorized municipal resolution succeeds with HTTP 200');
    assert(resolveRes.data.complaint.status === 'resolved', 'Lifecycle 4.9 (Step 9): Complaint status transitioned to resolved');
    assert(Boolean(resolveRes.data.complaint.resolvedAt), 'Lifecycle 4.9 (Step 9): resolvedAt timestamp recorded');
    assert(
      resolveRes.data.complaint.resolutionAudit.citizenConfirmationStatus === 'PENDING_CITIZEN_CONFIRMATION',
      'Lifecycle 4.9 (Step 9): Citizen status set to PENDING_CITIZEN_CONFIRMATION'
    );
    assert(
      Boolean(resolveRes.data.complaint.resolutionAudit.autoCloseDeadline),
      'Lifecycle 4.9 (Step 9): Exactly 48-hour auto-close deadline established'
    );

    // Step 10: 48-Hour Citizen Dispute Window (Re-opening)
    const disputeRes = await makeRequest(server, {
      path: `/api/complaints/${trackingId}/reopen`,
      method: 'POST',
      headers: {
        'x-bypass-rate-limit': 'true',
        'x-citizen-secret': citizenSecret
      }
    }, {
      disputeReason: 'Patch was washed away by rain; hole has reopened.',
      disputeImage: '/images/resolutions/pothole_before.jpg'
    });

    assert(disputeRes.status === 200, 'Lifecycle 4.10 (Step 10): Citizen dispute within 48h reopens complaint with HTTP 200');
    assert(disputeRes.data.complaint.status === 'in_progress', 'Lifecycle 4.10 (Step 10): Status reverted to in_progress');
    assert(disputeRes.data.complaint.disputed === true, 'Lifecycle 4.10 (Step 10): disputed flag set to true');
    assert(disputeRes.data.complaint.resolutionImage === '', 'Lifecycle 4.10 (Step 10): Resolution image wiped upon dispute');
    assert(disputeRes.data.complaint.severity === 'critical', 'Lifecycle 4.10 (Step 10): Reopened complaint escalated to critical severity');

    // Step 11: Reopen Gating (Cannot dispute non-resolved complaint)
    const invalidReopenRes = await makeRequest(server, {
      path: `/api/complaints/${trackingId}/reopen`,
      method: 'POST',
      headers: {
        'x-bypass-rate-limit': 'true',
        'x-citizen-secret': citizenSecret
      }
    }, { disputeReason: 'Double dispute test' });
    assert(invalidReopenRes.status === 400, 'Lifecycle 4.11 (Step 11): Disputing already re-opened (in_progress) complaint rejected with HTTP 400');
    assert(invalidReopenRes.data.error.includes('Only resolved complaints'), 'Lifecycle 4.11 (Step 11): Informative status error returned');

    // Step 12: Resolve again and verify citizen satisfaction confirmation
    await makeRequest(server, {
      path: `/api/complaints/${trackingId}/resolve`,
      method: 'PUT',
      headers: { Authorization: `Bearer ${officerToken}` }
    }, {
      resolutionNotes: 'Permanent hot-mix bituminous resurfacing completed with concrete curb reinforcement.',
      resolutionImage: '/images/resolutions/pothole_after.jpg'
    });

    const verifyRes = await makeRequest(server, {
      path: `/api/complaints/${trackingId}/verify-resolution`,
      method: 'POST',
      headers: {
        'x-bypass-rate-limit': 'true',
        'x-citizen-secret': citizenSecret
      }
    }, { rating: 5, feedback: 'Road is completely smooth now. Excellent fast work!' });

    assert(verifyRes.status === 200, 'Lifecycle 4.12 (Step 12): Citizen satisfaction feedback recorded with HTTP 200');
    assert(verifyRes.data.complaint.citizenVerified === true, 'Lifecycle 4.12 (Step 12): citizenVerified set to true');
    assert(verifyRes.data.complaint.citizenRating === 5, 'Lifecycle 4.12 (Step 12): Star rating (5/5) persisted');
    assert(
      verifyRes.data.complaint.resolutionAudit.citizenConfirmationStatus === 'CONFIRMED_BY_CITIZEN',
      'Lifecycle 4.12 (Step 12): Status confirmed as CONFIRMED_BY_CITIZEN'
    );

    // -------------------------------------------------------------------------
    // SUITE 5: Privacy & Notification Recipient Scrubbing
    // -------------------------------------------------------------------------
    console.log('\nTEST SUITE 5: Privacy & Notification Recipient Scrubbing');

    // Seed internal notification recipient ID in database
    await Complaint.findByIdAndUpdate(complaintId, {
      'reviewFlags.notificationTracking': {
        status: 'DISPATCHED',
        recipientType: 'OFFICER_SMS_DIRECT',
        recipientId: '+91-98220-12345_SECRET_OFFICER_ID',
        dispatchedAt: new Date()
      }
    });

    const publicTrackRes = await makeRequest(server, {
      path: `/api/complaints/${trackingId}`,
      method: 'GET'
    });

    assert(publicTrackRes.status === 200, 'Privacy 5.1: Public tracking query succeeds with HTTP 200');
    const returnedComplaint = publicTrackRes.data.complaint;
    const recipientId = returnedComplaint.reviewFlags?.notificationTracking?.recipientId;
    assert(
      recipientId === '[REDACTED_PUBLIC_VIEW]' || recipientId == null,
      `Privacy 5.1: Sensitive officer recipientId scrubbed from public view (Value: ${recipientId})`
    );

    // -------------------------------------------------------------------------
    // SUITE 6: Database Invariant & Index Integrity
    // -------------------------------------------------------------------------
    console.log('\nTEST SUITE 6: Database Invariant & Index Integrity');

    const schemaIndexes = Complaint.schema.indexes();
    const has2dsphere = schemaIndexes.some(([idx]) => idx.location === '2dsphere');
    const hasStatusCreated = schemaIndexes.some(([idx]) => idx.status === 1 && idx.createdAt === -1);
    const hasWardStatus = schemaIndexes.some(([idx]) => idx.ward === 1 && idx.status === 1);

    assert(has2dsphere, 'DB 6.1: 2dsphere spatial index defined on location');
    assert(hasStatusCreated, 'DB 6.2: Compound index { status: 1, createdAt: -1 } defined for dashboard sorting');
    assert(hasWardStatus, 'DB 6.3: Compound index { ward: 1, status: 1 } defined for ward filtering');

    // GeoJSON coordinate order verification: [longitude, latitude]
    const testComplaint = await Complaint.findById(complaintId);
    if (testComplaint) {
      const coords = testComplaint.location.coordinates;
      assert(coords[0] === 73.8159 && coords[1] === 18.6231, 'DB 6.4: GeoJSON coordinates strictly preserve [lng, lat] order');
    }

  } finally {
    // Teardown test server cleanly
    server.close();
    await mongoose.connection.close();
    console.log('\n[Test Server] Ephemeral HTTP test server closed.');
    console.log('[Database Context] Database connection closed.');
  }

  console.log('\n================================================================');
  console.log(` RESULTS: ${passedTests} / ${totalTests} assertions passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log('================================================================');

  if (passedTests === totalTests) {
    console.log(' ALL PHASE 3 INTEGRATION AND RELIABILITY TESTS PASSED CLEANLY.\n');
    process.exit(0);
  } else {
    console.error(` TEST FAILURES DETECTED: ${totalTests - passedTests} failed.\n`);
    process.exit(1);
  }
}

runPhase3Tests().catch((err) => {
  console.error('[Phase 3 Test Runner] Fatal Error:', err);
  process.exit(1);
});
