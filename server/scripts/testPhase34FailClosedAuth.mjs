/**
 * CivicLens Phase 3.4 Authentication Fail-Closed Verification Battery
 *
 * Verifies:
 * 1. Active admin with valid JWT
 * 2. Active authority with valid JWT
 * 3. Deactivated authority with previously issued JWT
 * 4. Deleted authority account with previously issued JWT
 * 5. Database lookup failure (fail-closed behavior)
 * 6. Stale JWT role after database role change
 * 7. Invalid and expired JWT
 * 8. Anonymous complaint submission
 * 9. Citizen-secret dispute and satisfaction workflows
 *
 * Ensures database failure never grants privileged access.
 */

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/civiclens_test';
process.env.JWT_SECRET = 'civiclens_phase34_fail_closed_secret_key_2026_xyz123';

import http from 'http';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

const { app } = await import('../src/index.js');
const { Complaint } = await import('../src/models/Complaint.js');
const { Incident } = await import('../src/models/Incident.js');
const { User } = await import('../src/models/User.js');
const { connectDB } = await import('../src/config/db.js');
const { getValidatedJwtSecret } = await import('../src/config/jwt.js');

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

async function runPhase34Tests() {
  console.log('================================================================');
  console.log(' CIVICLENS PHASE 3.4: AUTHENTICATION FAIL-CLOSED VERIFICATION');
  console.log(' Database Fail-Closed Defense, Account Lifecycle & Role Sync');
  console.log('================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const serverPort = server.address().port;
  console.log(`[Phase 3.4 Test Server] Listening on port ${serverPort}`);

  await connectDB();
  const jwtSecret = getValidatedJwtSecret();

  // -------------------------------------------------------------------------
  // TEST 1: Active Admin with Valid JWT
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 1: Active Admin with Valid JWT ---');
  let admin = await User.findOne({ email: 'admin@civiclens.in' });
  if (!admin) {
    admin = await User.create({
      name: 'Shailesh Bhabad',
      email: 'admin@civiclens.in',
      password: 'test_admin_pwd',
      role: 'admin',
      department: 'Central Administration (PCMC)',
      zone: 'PCMC Headquarters',
      isActive: true
    });
  } else {
    admin.isActive = true;
    admin.role = 'admin';
    await admin.save();
  }

  const validAdminToken = jwt.sign(
    { id: admin._id.toString(), role: 'admin', email: admin.email, name: admin.name },
    jwtSecret,
    { expiresIn: '1h' }
  );

  const adminAuthRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${validAdminToken}` }
  });
  assert(
    adminAuthRes.status === 200,
    '1.1 Active admin accesses authority roster (HTTP 200)',
    `Status: ${adminAuthRes.status}`
  );

  const adminCreateRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    method: 'POST',
    headers: { Authorization: `Bearer ${validAdminToken}` }
  }, {
    name: 'Ward 20 Roads Inspector',
    email: `roads.inspector.${Date.now()}@pcmc.gov.in`,
    department: 'Roads & Works',
    zone: 'Zone B (Pimpri)'
  });
  assert(
    adminCreateRes.status === 201,
    '1.2 Active admin can perform administrative mutations (HTTP 201)',
    `Status: ${adminCreateRes.status}`
  );
  const createdInspectorId = adminCreateRes.data?.officer?._id;

  // -------------------------------------------------------------------------
  // TEST 2: Active Authority with Valid JWT
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 2: Active Authority with Valid JWT ---');
  const officerUser = await User.create({
    name: 'Sanjay Deshmukh',
    email: `sanjay.deshmukh.${Date.now()}@pcmc.gov.in`,
    password: 'officer_password_123',
    role: 'authority',
    department: 'Water Supply',
    zone: 'Zone B (Pimpri)',
    isActive: true
  });

  const validOfficerToken = jwt.sign(
    { id: officerUser._id.toString(), role: 'authority', email: officerUser.email, name: officerUser.name },
    jwtSecret,
    { expiresIn: '1h' }
  );

  const officerAuthRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${validOfficerToken}` }
  });
  assert(
    officerAuthRes.status === 200,
    '2.1 Active authority officer accesses permitted roster endpoint (HTTP 200)'
  );

  const officerPrivilegeRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    method: 'POST',
    headers: { Authorization: `Bearer ${validOfficerToken}` }
  }, {
    name: 'Unauthorized Officer',
    email: 'unauth@pcmc.gov.in',
    department: 'Water Supply'
  });
  assert(
    officerPrivilegeRes.status === 403,
    '2.2 Authority officer cannot perform admin-only mutations (HTTP 403 Forbidden)'
  );

  // -------------------------------------------------------------------------
  // TEST 3: Deactivated Authority with Previously Issued JWT
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 3: Deactivated Authority with Previously Issued JWT ---');
  await User.findByIdAndUpdate(officerUser._id, { isActive: false });

  const deactivatedRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${validOfficerToken}` }
  });
  assert(
    deactivatedRes.status === 403,
    '3.1 Deactivated officer using unexpired JWT is rejected (HTTP 403 Forbidden)',
    `Status: ${deactivatedRes.status}`
  );
  assert(
    deactivatedRes.data?.error?.includes('deactivated'),
    '3.2 Error message explicitly identifies account deactivation'
  );

  // Re-activate officer for subsequent tests
  await User.findByIdAndUpdate(officerUser._id, { isActive: true });

  // -------------------------------------------------------------------------
  // TEST 4: Deleted Authority Account with Previously Issued JWT
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 4: Deleted Authority Account with Previously Issued JWT ---');
  const doomedOfficer = await User.create({
    name: 'Temporary Officer',
    email: `doomed.${Date.now()}@pcmc.gov.in`,
    password: 'temp_password',
    role: 'authority',
    department: 'Drainage',
    zone: 'Zone B',
    isActive: true
  });

  const doomedToken = jwt.sign(
    { id: doomedOfficer._id.toString(), role: 'authority', email: doomedOfficer.email, name: doomedOfficer.name },
    jwtSecret,
    { expiresIn: '1h' }
  );

  // Verify access works while account exists
  const preDeleteRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${doomedToken}` }
  });
  assert(preDeleteRes.status === 200, '4.1 Account accesses endpoint before deletion (HTTP 200)');

  // Hard delete account from MongoDB
  await User.findByIdAndDelete(doomedOfficer._id);

  // Attempt using the same unexpired JWT
  const postDeleteRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${doomedToken}` }
  });
  assert(
    postDeleteRes.status === 401,
    '4.2 Deleted account using unexpired JWT is rejected fail-closed (HTTP 401 Unauthorized)',
    `Status: ${postDeleteRes.status}`
  );
  assert(
    postDeleteRes.data?.error?.includes('Account not found'),
    '4.3 Error message explicitly identifies missing account'
  );

  // -------------------------------------------------------------------------
  // TEST 5: Database Lookup Failure (Fail-Closed Enforcement)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 5: Database Lookup Failure (Fail-Closed) ---');
  // 5.1 Test when readyState is not 1 (simulate disconnected state)
  const originalReadyState = mongoose.connection.readyState;
  Object.defineProperty(mongoose.connection, 'readyState', { value: 0, writable: true, configurable: true });

  const dbOfflineRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${validOfficerToken}` }
  });
  assert(
    dbOfflineRes.status === 503,
    '5.1 Offline database returns HTTP 503 Service Unavailable (Fail-Closed)',
    `Status: ${dbOfflineRes.status}`
  );

  // Restore readyState
  Object.defineProperty(mongoose.connection, 'readyState', { value: originalReadyState, writable: true, configurable: true });

  // 5.2 Test query exception fail-closed behavior
  const originalFindById = User.findById;
  User.findById = function () {
    return {
      select: () => Promise.reject(new Error('Simulated Atlas MongoTimeoutError'))
    };
  };

  const dbErrorRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${validOfficerToken}` }
  });
  assert(
    dbErrorRes.status === 503,
    '5.2 Database query exception returns HTTP 503 Service Unavailable (Never fail-open)',
    `Status: ${dbErrorRes.status}`
  );

  // Restore findById
  User.findById = originalFindById;

  // -------------------------------------------------------------------------
  // TEST 6: Stale JWT Role after Database Role Change
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 6: Stale JWT Role Synchronization ---');
  const demotedUser = await User.create({
    name: 'Former Admin',
    email: `former.admin.${Date.now()}@pcmc.gov.in`,
    password: 'admin_password',
    role: 'admin',
    department: 'Administration',
    zone: 'Zone B',
    isActive: true
  });

  // Token minted when user had 'admin' role in JWT payload
  const staleAdminToken = jwt.sign(
    { id: demotedUser._id.toString(), role: 'admin', email: demotedUser.email, name: demotedUser.name },
    jwtSecret,
    { expiresIn: '1h' }
  );

  // Now demote user in database to 'authority'
  await User.findByIdAndUpdate(demotedUser._id, { role: 'authority' });

  // Stale admin token sent to admin-only endpoint
  const staleRoleRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    method: 'POST',
    headers: { Authorization: `Bearer ${staleAdminToken}` }
  }, {
    name: 'Illegal User Creation Attempt',
    email: 'illegal@pcmc.gov.in',
    department: 'Roads'
  });
  assert(
    staleRoleRes.status === 403,
    '6.1 Stale admin JWT is rejected from admin operations after database role demotion (HTTP 403)',
    `Status: ${staleRoleRes.status}`
  );

  // Clean up demoted user
  await User.findByIdAndDelete(demotedUser._id);

  // -------------------------------------------------------------------------
  // TEST 7: Invalid and Expired JWT
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 7: Invalid and Expired JWT ---');
  const tamperedToken = validOfficerToken.slice(0, -6) + 'xxxxxx';
  const tamperedRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${tamperedToken}` }
  });
  assert(
    tamperedRes.status === 401,
    '7.1 Tampered JWT signature rejected with HTTP 401 Unauthorized',
    `Status: ${tamperedRes.status}`
  );

  const expiredToken = jwt.sign(
    { id: officerUser._id.toString(), role: 'authority', email: officerUser.email },
    jwtSecret,
    { expiresIn: '-1s' }
  );
  const expiredRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${expiredToken}` }
  });
  assert(
    expiredRes.status === 401,
    '7.2 Expired JWT rejected with HTTP 401 Unauthorized',
    `Status: ${expiredRes.status}`
  );

  const malformedRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: 'Basic dXNlcjpwYXNz' }
  });
  assert(
    malformedRes.status === 401,
    '7.3 Malformed authorization header rejected with HTTP 401'
  );

  // -------------------------------------------------------------------------
  // TEST 8: Anonymous Complaint Submission
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 8: Anonymous Complaint Submission ---');
  const anonSubmission = {
    description: 'Broken culvert cover causing pedestrian hazard on main road.',
    category: 'drainage',
    coordinates: [73.8159, 18.6231],
    address: 'Sant Tukaram Nagar, Pimpri, Ward 20',
    ward: 'Ward 20',
    zone: 'Zone B'
  };

  const anonSubRes = await makeRequest(server, {
    path: '/api/complaints',
    method: 'POST'
  }, anonSubmission);

  assert(
    anonSubRes.status === 201 && anonSubRes.data?.success === true,
    '8.1 Anonymous citizen submission succeeds without authentication (HTTP 201)'
  );
  const trackingId = anonSubRes.data?.trackingId;
  const citizenSecret = anonSubRes.data?.citizenSecret;

  assert(
    Boolean(trackingId) && Boolean(citizenSecret) && citizenSecret.length === 32,
    '8.2 Submission issues valid trackingId and 32-character citizenSecret'
  );

  // -------------------------------------------------------------------------
  // TEST 9: Citizen-Secret Dispute and Satisfaction Workflows
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 9: Citizen-Secret Dispute and Satisfaction Workflows ---');
  // Resolve complaint via Officer
  await makeRequest(server, {
    path: `/api/complaints/${trackingId}/resolve`,
    method: 'PUT',
    headers: { Authorization: `Bearer ${validOfficerToken}` }
  }, {
    resolutionNotes: 'Culvert cover aligned and seated.',
    resolutionImage: '/images/resolutions/drainage_after.jpg'
  });

  // Dispute without secret -> 403
  const noSecretDispute = await makeRequest(server, {
    path: `/api/complaints/${trackingId}/reopen`,
    method: 'POST'
  }, { disputeReason: 'Citizen dispute without secret' });
  assert(
    noSecretDispute.status === 403,
    '9.1 Citizen dispute without secret rejected (HTTP 403 Forbidden)'
  );

  // Dispute with valid citizen secret -> 200
  const validSecretDispute = await makeRequest(server, {
    path: `/api/complaints/${trackingId}/reopen`,
    method: 'POST',
    headers: { 'x-citizen-secret': citizenSecret }
  }, { disputeReason: 'Culvert cover is still loose and rattles.' });
  assert(
    validSecretDispute.status === 200 && validSecretDispute.data?.success === true,
    '9.2 Citizen dispute with valid citizenSecret succeeds (HTTP 200)'
  );

  // Re-resolve
  await makeRequest(server, {
    path: `/api/complaints/${trackingId}/resolve`,
    method: 'PUT',
    headers: { Authorization: `Bearer ${validOfficerToken}` }
  }, {
    resolutionNotes: 'Mortar seal applied around culvert cover.',
    resolutionImage: '/images/resolutions/drainage_after.jpg'
  });

  // Rating without secret -> 403
  const noSecretRating = await makeRequest(server, {
    path: `/api/complaints/${trackingId}/verify-resolution`,
    method: 'POST'
  }, { rating: 5, feedback: 'Rating without secret' });
  assert(
    noSecretRating.status === 403,
    '9.3 Citizen satisfaction rating without secret rejected (HTTP 403 Forbidden)'
  );

  // Rating with valid citizen secret -> 200
  const validSecretRating = await makeRequest(server, {
    path: `/api/complaints/${trackingId}/verify-resolution`,
    method: 'POST',
    headers: { 'x-citizen-secret': citizenSecret }
  }, { rating: 5, feedback: 'Great resolution! Firmly seated now.' });
  assert(
    validSecretRating.status === 200 && validSecretRating.data?.success === true,
    '9.4 Citizen satisfaction rating with valid citizenSecret succeeds (HTTP 200)'
  );

  // Cleanup test records
  await User.findByIdAndDelete(officerUser._id);
  if (createdInspectorId) {
    await User.findByIdAndDelete(createdInspectorId);
  }
  const compDoc = await Complaint.findOne({ trackingId });
  if (compDoc) {
    if (compDoc.incidentId) {
      await Incident.findByIdAndDelete(compDoc.incidentId);
    }
    await Complaint.findByIdAndDelete(compDoc._id);
  }

  await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();

  console.log('\n================================================================');
  console.log(` PHASE 3.4 VERIFICATION SUMMARY: ${passedTests}/${totalTests} TESTS PASSED`);
  console.log('================================================================\n');

  if (passedTests === totalTests) {
    console.log('>>> ALL PHASE 3.4 FAIL-CLOSED SECURITY CHECKS PASSED (100%) <<<\n');
    process.exit(0);
  } else {
    console.error(`>>> ${totalTests - passedTests} TEST(S) FAILED <<<\n`);
    process.exit(1);
  }
}

runPhase34Tests().catch((err) => {
  console.error('[FATAL] Phase 3.4 Test Runner Failed:', err);
  process.exit(1);
});
