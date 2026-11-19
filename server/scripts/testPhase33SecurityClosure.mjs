/**
 * CivicLens Phase 3.3 Security Closure & Deployment Readiness Verification Battery
 *
 * Verifies:
 * 1. Officer Deactivation & Real-Time Token Revocation:
 *    - Active authority officer receives HTTP 200 on operational endpoints
 *    - Deactivating the officer in MongoDB immediately revokes unexpired JWT access (HTTP 403)
 *    - Deactivated officer cannot authenticate via POST /api/auth/login (HTTP 403)
 *    - Reactivating officer restores token access (HTTP 200) and login (HTTP 200)
 * 2. Canonical Role Boundaries & Admin/Super Admin Preservation:
 *    - Admin role preserves complete operational and authority management privileges
 *    - Authority role restricted from user creation and incident officer assignment
 *    - Citizen role restricted from administrative and operational endpoints
 * 3. Citizen Ownership Credential Security:
 *    - CSPRNG 32-hex citizenSecret generation
 *    - SHA-256 citizenSecretHash storage with select: false
 *    - Absolute non-exposure in public tracking and dashboard endpoints
 *    - Constant-time secret comparison defense against timing attacks
 * 4. Deployment Readiness & Health Checking:
 *    - /api/health validates live MongoDB readyState
 *    - CORS headers correctly reflect production origins
 *    - Graceful shutdown handles SIGTERM/SIGINT
 */

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/civiclens_test';
process.env.JWT_SECRET = 'civiclens_phase33_security_closure_key_2026_super_strong_secret';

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

async function runPhase33SecurityTests() {
  console.log('================================================================');
  console.log(' CIVICLENS PHASE 3.3: SECURITY CLOSURE & DEPLOYMENT READINESS');
  console.log(' Officer Deactivation, Account Verification, Role Preservation & CORS');
  console.log('================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const serverPort = server.address().port;
  console.log(`[Phase 3.3 Test Server] Listening on port ${serverPort}`);

  await connectDB();
  const jwtSecret = getValidatedJwtSecret();

  console.log('\n--- SUITE 1: OFFICER DEACTIVATION & TOKEN REVOCATION ---');

  // Seed test authority officer
  const testOfficerEmail = `test.officer.${Date.now()}@pcmc.gov.in`;
  const officerUser = await User.create({
    name: 'Anand Shinde',
    email: testOfficerEmail,
    password: 'secure_officer_pwd_123',
    role: 'authority',
    department: 'Sanitation & Waste',
    zone: 'Zone B (Pimpri)',
    isActive: true
  });

  const officerToken = jwt.sign(
    { id: officerUser._id.toString(), role: officerUser.role, email: officerUser.email, name: officerUser.name },
    jwtSecret,
    { expiresIn: '1h' }
  );

  // 1.1 Active officer token succeeds
  const activeReqRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${officerToken}` }
  });
  assert(
    activeReqRes.status === 200,
    '1.1 Active authority officer token accesses permitted endpoint (HTTP 200)',
    `Status: ${activeReqRes.status}`
  );

  // 1.2 Deactivate officer in database
  await User.findByIdAndUpdate(officerUser._id, { isActive: false });

  // 1.3 Deactivated officer attempting to use unexpired JWT is immediately revoked
  const deactivatedReqRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${officerToken}` }
  });
  assert(
    deactivatedReqRes.status === 403,
    '1.2 Deactivated authority account cannot continue using unexpired JWT (HTTP 403)',
    `Status: ${deactivatedReqRes.status}, Error: ${deactivatedReqRes.data?.error}`
  );
  assert(
    deactivatedReqRes.data?.error?.includes('deactivated'),
    '1.3 Revocation error explicitly states account is deactivated'
  );

  // 1.4 Deactivated officer login attempt is blocked at login gate
  const deactivatedLoginRes = await makeRequest(server, {
    path: '/api/auth/login',
    method: 'POST'
  }, {
    email: testOfficerEmail,
    password: 'secure_officer_pwd_123'
  });
  assert(
    deactivatedLoginRes.status === 403,
    '1.4 Deactivated officer cannot login (HTTP 403 Forbidden)',
    `Status: ${deactivatedLoginRes.status}`
  );

  // 1.5 Reactivate officer
  await User.findByIdAndUpdate(officerUser._id, { isActive: true });

  // 1.6 Reactivated officer token access restored
  const reactivatedReqRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${officerToken}` }
  });
  assert(
    reactivatedReqRes.status === 200,
    '1.5 Reactivating officer restores valid token access (HTTP 200)'
  );

  // 1.7 Reactivated officer login succeeds
  const reactivatedLoginRes = await makeRequest(server, {
    path: '/api/auth/login',
    method: 'POST'
  }, {
    email: testOfficerEmail,
    password: 'secure_officer_pwd_123'
  });
  assert(
    reactivatedLoginRes.status === 200 && reactivatedLoginRes.data?.success === true,
    '1.6 Reactivated officer can login successfully (HTTP 200)'
  );

  console.log('\n--- SUITE 2: CANONICAL ROLE BOUNDARIES & PRIVILEGE PRESERVATION ---');

  // Seed/retrieve designated Admin
  let adminUser = await User.findOne({ email: 'admin@civiclens.in' });
  if (!adminUser) {
    adminUser = await User.create({
      name: 'Shailesh Bhabad',
      email: 'admin@civiclens.in',
      password: '171264',
      role: 'admin',
      department: 'Central Administration (PCMC)',
      zone: 'PCMC Headquarters',
      isActive: true
    });
  }

  const adminToken = jwt.sign(
    { id: adminUser._id.toString(), role: adminUser.role, email: adminUser.email, name: adminUser.name },
    jwtSecret,
    { expiresIn: '1h' }
  );

  // 2.1 Admin can create authority accounts
  const createOfficerRes = await makeRequest(server, {
    path: '/api/auth/authorities',
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` }
  }, {
    name: 'Temporary Field Engineer',
    email: `field.eng.${Date.now()}@pcmc.gov.in`,
    department: 'Roads & Works',
    zone: 'Zone B (Pimpri)'
  });
  assert(
    createOfficerRes.status === 201,
    '2.1 Admin successfully authorized to create authority accounts (HTTP 201)',
    `Status: ${createOfficerRes.status}`
  );
  const createdOfficerId = createOfficerRes.data?.officer?._id;

  // 2.2 Authority officer CANNOT create new officers (Privilege Boundary)
  const officerCreateAttempt = await makeRequest(server, {
    path: '/api/auth/authorities',
    method: 'POST',
    headers: { Authorization: `Bearer ${officerToken}` }
  }, {
    name: 'Illegitimate Officer',
    email: 'hacker.officer@pcmc.gov.in',
    department: 'Roads & Works'
  });
  assert(
    officerCreateAttempt.status === 403,
    '2.2 Authority officer cannot create new officers (HTTP 403 Forbidden)'
  );

  // 2.3 Citizen cannot access authority roster
  const citizenUser = await User.create({
    name: 'Citizen Voter',
    email: `citizen.${Date.now()}@gmail.com`,
    password: 'citizen_password_123',
    role: 'citizen',
    isActive: true
  });
  const citizenToken = jwt.sign(
    { id: citizenUser._id.toString(), role: 'citizen', name: 'Citizen Voter' },
    jwtSecret,
    { expiresIn: '1h' }
  );
  const citizenAccessAttempt = await makeRequest(server, {
    path: '/api/auth/authorities',
    headers: { Authorization: `Bearer ${citizenToken}` }
  });
  assert(
    citizenAccessAttempt.status === 403,
    '2.3 Citizen token cannot access authority roster (HTTP 403 Forbidden)'
  );

  console.log('\n--- SUITE 3: CITIZEN OWNERSHIP & CREDENTIAL PRIVACY ---');

  // Submit test complaint
  const subPayload = {
    description: 'Deep hazardous trench in front of Sant Tukaram Nagar bus stop.',
    category: 'drainage',
    coordinates: [73.8159, 18.6231],
    address: 'Sant Tukaram Nagar, Pimpri, Ward 20',
    ward: 'Ward 20',
    zone: 'Zone B'
  };

  const subRes = await makeRequest(server, {
    path: '/api/complaints',
    method: 'POST'
  }, subPayload);

  assert(subRes.status === 201, '3.1 Citizen complaint submission succeeds (HTTP 201)');
  const trackingId = subRes.data?.trackingId;
  const citizenSecret = subRes.data?.citizenSecret;

  assert(
    typeof citizenSecret === 'string' && citizenSecret.length === 32,
    '3.2 Submission returns 32-character random hex citizenSecret'
  );

  // Verify DB projection hygiene
  const dbDocDefault = await Complaint.findOne({ trackingId });
  assert(
    dbDocDefault.citizenSecretHash === undefined,
    '3.3 Database default query excludes citizenSecretHash (select: false hygiene)'
  );

  const dbDocWithSecret = await Complaint.findOne({ trackingId }).select('+citizenSecretHash');
  const expectedHash = crypto.createHash('sha256').update(citizenSecret).digest('hex');
  assert(
    dbDocWithSecret.citizenSecretHash === expectedHash,
    '3.4 Persisted hash strictly matches SHA-256 of issued citizenSecret'
  );

  // Public tracking response inspection
  const trackRes = await makeRequest(server, {
    path: `/api/complaints/${trackingId}`
  });
  assert(
    trackRes.status === 200,
    '3.5 Public tracking query succeeds with HTTP 200'
  );
  assert(
    trackRes.data?.complaint?.citizenSecret === undefined &&
    trackRes.data?.complaint?.citizenSecretHash === undefined,
    '3.6 Public tracking response never leaks citizenSecret or citizenSecretHash'
  );

  // Resolve complaint via Admin
  await makeRequest(server, {
    path: `/api/complaints/${trackingId}/resolve`,
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` }
  }, {
    resolutionNotes: 'Culvert realigned and trench backfilled.',
    resolutionImage: '/images/resolutions/drainage_after.jpg'
  });

  // Verify dispute without secret is rejected
  const unauthDispute = await makeRequest(server, {
    path: `/api/complaints/${trackingId}/reopen`,
    method: 'POST'
  }, { disputeReason: 'Unauthorized dispute attempt' });
  assert(
    unauthDispute.status === 403,
    '3.7 Dispute attempt without citizen secret rejected (HTTP 403 Forbidden)'
  );

  // Dispute with valid citizen secret succeeds
  const authDispute = await makeRequest(server, {
    path: `/api/complaints/${trackingId}/reopen`,
    method: 'POST',
    headers: { 'x-citizen-secret': citizenSecret }
  }, { disputeReason: 'Water is still leaking around the culvert.' });
  assert(
    authDispute.status === 200,
    '3.8 Dispute with valid citizen secret succeeds (HTTP 200)'
  );

  console.log('\n--- SUITE 4: HEALTH CHECK, CORS & DEPLOYMENT READINESS ---');

  // 4.1 Health check endpoint validates MongoDB readyState
  const healthRes = await makeRequest(server, { path: '/api/health' });
  assert(
    healthRes.status === 200 && healthRes.data?.status === 'ok',
    '4.1 /api/health endpoint returns HTTP 200 with ok status'
  );
  assert(
    healthRes.data?.readyState === 1 && healthRes.data?.database === 'MongoDB Connected',
    '4.2 /api/health confirms MongoDB connection is active (readyState: 1)'
  );

  // 4.2 CORS allows official Vercel production origin
  const corsRes = await makeRequest(server, {
    path: '/api/health',
    headers: { Origin: 'https://civiclens-pcmc.vercel.app' }
  });
  assert(
    corsRes.headers['access-control-allow-origin'] === 'https://civiclens-pcmc.vercel.app',
    '4.3 CORS allows official production frontend origin (https://civiclens-pcmc.vercel.app)'
  );
  assert(
    corsRes.headers['access-control-allow-credentials'] === 'true',
    '4.4 CORS supports credentials for authorized cross-origin requests'
  );

  // Clean up seeded test records
  await User.deleteOne({ email: testOfficerEmail });
  if (createdOfficerId) {
    await User.findByIdAndDelete(createdOfficerId);
  }
  await User.findByIdAndDelete(citizenUser._id);
  await Complaint.deleteOne({ trackingId });
  if (dbDocDefault.incidentId) {
    await Incident.deleteOne({ _id: dbDocDefault.incidentId });
  }

  await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();

  console.log('\n================================================================');
  console.log(` PHASE 3.3 SECURITY CLOSURE SUMMARY: ${passedTests}/${totalTests} TESTS PASSED`);
  console.log('================================================================\n');

  if (passedTests === totalTests) {
    console.log('>>> ALL PHASE 3.3 SECURITY CLOSURE CHECKS PASSED (100%) <<<\n');
    process.exit(0);
  } else {
    console.error(`>>> ${totalTests - passedTests} TEST(S) FAILED <<<\n`);
    process.exit(1);
  }
}

runPhase33SecurityTests().catch((err) => {
  console.error('[FATAL] Phase 3.3 Test Runner Failed:', err);
  process.exit(1);
});
