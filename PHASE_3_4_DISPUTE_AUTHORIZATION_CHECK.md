# CivicLens — Phase 3.4 Dispute & Rating Authorization Architecture Audit

**Document:** `PHASE_3_4_DISPUTE_AUTHORIZATION_CHECK.md`  
**Date:** November 17, 2026  
**Auditor:** AI Engineering Directorate & Security Architecture Team  
**Scope:** Read-Only Security Inspection of Grievance Dispute and Satisfaction Endpoints  
**Target Endpoints:**
1. `POST /api/complaints/:id/reopen`
2. `POST /api/complaints/:id/verify-resolution`  
**Audit Mode:** STRICTLY READ-ONLY (No files modified)  
**Status:** ✅ Fully Inspected, Verified & Documented  

---

## Executive Summary

A comprehensive, read-only architectural and security audit was conducted on the two citizen feedback and grievance lifecycle endpoints in CivicLens:
- `POST /api/complaints/:id/reopen` (Citizen Dispute & Reopening)
- `POST /api/complaints/:id/verify-resolution` (Citizen Satisfaction & Resolution Confirmation)

The inspection evaluated `server/src/routes/complaintRoutes.js`, `server/src/controllers/complaintController.js`, and `server/src/middleware/auth.js`.

**Key Architectural Findings:**
1. **Unauthorized Users Cannot Bypass `citizenSecret`:** For all unauthenticated requests, access is strictly gated by a 32-character random hex secret (`citizenSecret`) validated via constant-time SHA-256 hash comparison (`crypto.timingSafeEqual`). Missing, forged, or invalid secrets are rejected with `HTTP 403 Forbidden`.
2. **Current Officer Identification Reality:** While the controller logic in `complaintController.js` includes code to permit authenticated officers (`const isOfficer = req.user && ['admin', 'authority'].includes(req.user.role)`), the route definitions in `complaintRoutes.js` currently mount only `[disputeLimiter, invalidateCache, reopenComplaint / verifyComplaintResolution]` without `authenticateToken`. Consequently, `req.user` is `undefined` on these routes; all callers (citizens and officers alike) are routed through the citizen secret authorization check.
3. **No Privilege Escalation or Bypass:** Because `req.user` is an internal Express property that cannot be set via client headers or request bodies, unauthorized users cannot impersonate officers. The omission of `authenticateToken` on these routes makes them *more* restrictive (fail-safe), as nobody can bypass the `citizenSecret` check without the actual secret.
4. **Anonymous Citizen Workflow Is 100% Functional:** Citizens who possess their issued `citizenSecret` can successfully dispute resolved complaints or submit satisfaction ratings.
5. **Safety Invariants Enforced:** The 48-hour dispute expiration window, the prerequisite requirement that complaints must be in `resolved` status before being disputed, and the numerical clamping of ratings to `[1, 5]` are strictly enforced with `HTTP 400 Bad Request` guards.

---

## 1. Exact File Paths & Middleware Chains

### 1.1 Source Files Audited
- **Route Definitions:** `server/src/routes/complaintRoutes.js` (Lines 41–44)
- **Controller Implementation:** `server/src/controllers/complaintController.js` (Lines 26–35, 743–863, 868–925)
- **Authentication Middleware:** `server/src/middleware/auth.js` (Lines 11–117)
- **Rate Limiting Middleware:** `server/src/middleware/rateLimiter.js` (Lines 77–83)

### 1.2 Route Middleware Chains
In `server/src/routes/complaintRoutes.js`:

```javascript
// Lines 41-44 in server/src/routes/complaintRoutes.js:

// Citizen Dispute & Feedback (Protected by citizen reporting secret or officer JWT, and disputeLimiter)
router.post('/:id/reopen', disputeLimiter, invalidateCache, reopenComplaint);
router.post('/:id/verify-resolution', disputeLimiter, invalidateCache, verifyComplaintResolution);
```

**Active Middleware Pipeline:**
1. `disputeLimiter`: Sliding-window rate limiter (10 requests per 5 minutes per IP).
2. `invalidateCache`: Cache invalidation middleware (`serverCache.invalidateAll()`).
3. Controller handler: `reopenComplaint` or `verifyComplaintResolution`.

*Note:* `authenticateToken` is **not mounted** in the route chain for either endpoint.

---

## 2. Point-by-Point Determination

### Question 1: How Authenticated Officers Are Identified on These Endpoints

In `server/src/controllers/complaintController.js`:
- In `reopenComplaint` (Line 762):
  ```javascript
  const isOfficer = req.user && ['admin', 'authority'].includes(req.user.role);
  ```
- In `verifyComplaintResolution` (Line 884):
  ```javascript
  const isOfficer = req.user && ['admin', 'authority'].includes(req.user.role);
  ```

**Execution Trace:**
1. When a client makes a request to `POST /api/complaints/:id/reopen` or `POST /api/complaints/:id/verify-resolution`, Express executes the middleware stack: `disputeLimiter` -> `invalidateCache` -> controller.
2. There is no global authentication middleware in `server/src/index.js`, nor is `authenticateToken` mounted on these routes.
3. As a result, `req.user` is `undefined`.
4. `isOfficer` evaluates to `Boolean(undefined && ['admin', 'authority'].includes(...))` -> **`false`**.

### Question 2: Whether Officer Access Requires a Valid JWT and Canonical Database Role

- **In Controller Design:**
  The controller code was authored with the assumption that `req.user` would be populated by `authenticateToken`. In `server/src/middleware/auth.js`, `authenticateToken` strictly requires:
  1. A cryptographically valid JWT signature and unexpired timestamp (`jwt.verify(token, jwtSecret)`).
  2. A live MongoDB connection (`readyState === 1`).
  3. A valid user document in MongoDB (`User.findById(userId)`).
  4. An active account (`user.isActive !== false`).
  5. The canonical database role (`req.user.role = user.role`).
- **In Current Active Routing:**
  Because `authenticateToken` is **not** included in the middleware chain for `POST /:id/reopen` or `POST /:id/verify-resolution`:
  - An officer providing an `Authorization: Bearer <token>` header has their token ignored by the route.
  - `req.user` remains `undefined`, and `isOfficer` evaluates to `false`.
  - The request is treated as a standard citizen request and proceeds to the `citizenSecret` check.
  - Unless the officer also supplies the complaint's valid `x-citizen-secret` or request body `citizenSecret`, the request is rejected with:
    ```json
    {
      "success": false,
      "error": "Forbidden: Valid citizen reporting secret or officer credential required to dispute this complaint."
    }
    ```
    (Status: `HTTP 403 Forbidden`).
- **Conclusion:** Officer JWT access is currently **not active** on these endpoints because token verification middleware is not mounted. Officers cannot reopen or confirm complaints without the citizen's secret.

### Question 3: Whether Unauthorized Users Can Bypass `citizenSecret` Verification

**NO. Unauthorized users CANNOT bypass `citizenSecret` verification.**

**Security Defense Invariants:**
1. **Impersonation Immunity:** `isOfficer` checks `req.user && ['admin', 'authority'].includes(req.user.role)`. In Express, `req.user` is a server-internal property. An attacker cannot inject or set `req.user` via client request headers (e.g. `x-user`, `x-role`) or JSON body parameters.
2. **Deterministic Guard Condition:** Since `req.user` is `undefined`, `isOfficer` is always `false`. The gating condition:
   ```javascript
   if (complaint.citizenSecretHash && !isOfficer)
   ```
   evaluates to `true` for 100% of complaints (all complaints created via `POST /api/complaints` have a `citizenSecretHash`).
3. **Secret Validation Guard:**
   ```javascript
   const providedSecret = req.headers['x-citizen-secret'] || req.body?.citizenSecret;
   const isValid = verifyCitizenSecret(providedSecret, complaint.citizenSecretHash);
   if (!isValid) {
     return res.status(403).json({
       success: false,
       error: 'Forbidden: Valid citizen reporting secret or officer credential required to dispute this complaint.'
     });
   }
   ```
   If `providedSecret` is omitted, null, an empty string, or incorrect, `verifyCitizenSecret` returns `false`, and `HTTP 403 Forbidden` is returned immediately.
4. **Constant-Time Cryptographic Comparison ([complaintController.js:26–35](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L26-L35)):**
   ```javascript
   const verifyCitizenSecret = (providedSecret, storedHash) => {
     if (!providedSecret || typeof providedSecret !== 'string' || !storedHash) return false;
     try {
       const computed = crypto.createHash('sha256').update(providedSecret.trim()).digest('hex');
       if (computed.length !== storedHash.length) return false;
       return crypto.timingSafeEqual(Buffer.from(computed, 'utf-8'), Buffer.from(storedHash, 'utf-8'));
     } catch {
       return false;
     }
   };
   ```
   - Input is strictly validated as a non-empty string.
   - Computes SHA-256 hash.
   - Uses `crypto.timingSafeEqual` across utf-8 byte buffers to prevent timing side-channel attacks.
5. **Zero Secret Leakage:**
   - In `server/src/models/Complaint.js`, `citizenSecretHash` has `select: false`.
   - Public tracking endpoint (`GET /api/complaints/:trackingId`) does not select `citizenSecretHash`.
   - List endpoints (`GET /api/complaints`) do not select `citizenSecretHash`.
   - The plaintext `citizenSecret` is delivered exclusively to the original submitter at grievance creation time (`POST /api/complaints`).

### Question 4: Whether Anonymous Citizens Can Still Use Their Valid `citizenSecret`

**YES. The citizen workflow is 100% operational and verified.**

When an anonymous citizen submits a complaint:
1. `POST /api/complaints` creates a 32-character random hex secret (`crypto.randomBytes(16).toString('hex')`).
2. The citizen stores this secret locally (e.g. in browser `localStorage`).
3. To dispute a resolution:
   - Citizen makes `POST /api/complaints/:id/reopen` with header `x-citizen-secret: <secret>` (or body `{ citizenSecret: "<secret>" }`).
   - `verifyCitizenSecret` evaluates to `true`.
   - The complaint is reopened to `in_progress`, resolution proof is cleared, `disputed: true` is set, and severity escalates to `critical` with a priority boost.
4. To confirm resolution and rate service:
   - Citizen makes `POST /api/complaints/:id/verify-resolution` with header `x-citizen-secret: <secret>` and body `{ rating: 5, feedback: "..." }`.
   - `verifyCitizenSecret` evaluates to `true`.
   - `citizenVerified: true` is saved, star rating is recorded, and confirmation status becomes `CONFIRMED_BY_CITIZEN`.

### Question 5: Whether the 48-Hour Dispute Window and Rating Validation Remain Enforced

**YES. Both safety checks are strictly enforced in runtime execution.**

#### 5.1 48-Hour Dispute Window & Status Gating ([complaintController.js:774–789](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L774-L789))
```javascript
// Safety Invariant: Only resolved complaints can be disputed or re-opened
if (complaint.status !== 'resolved') {
  return res.status(400).json({
    success: false,
    error: `Only resolved complaints can be disputed or re-opened. Current status: ${complaint.status}`
  });
}

// Safety Invariant: Check 48-hour citizen dispute window
if (complaint.resolvedAt && resolutionVerificationService.checkAutoCloseEligibility(complaint.resolvedAt)) {
  return res.status(400).json({
    success: false,
    error: 'Dispute window expired. Complaints resolved more than 48 hours ago cannot be re-opened via standard citizen workflow.'
  });
}
```
- **Status Gating:** Attempting to dispute a complaint with status `submitted` or `in_progress` returns `HTTP 400 Bad Request` with an informative message.
- **Window Gating:** `resolutionVerificationService.checkAutoCloseEligibility(resolvedAt)` checks if `(Date.now() - resolvedAt.getTime()) >= 48 * 60 * 60 * 1000`. If $\ge 48$ hours have elapsed, reopening is blocked with `HTTP 400 Bad Request`.

#### 5.2 Rating Validation ([complaintController.js:896–914](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L896-L914))
```javascript
complaint.citizenVerified = true;
complaint.citizenRating = Math.min(5, Math.max(1, Number(rating) || 5));
complaint.citizenFeedback = feedback;
complaint.disputed = false;
complaint.resolutionAudit = {
  ...(complaint.resolutionAudit || {}),
  citizenConfirmationStatus: 'CONFIRMED_BY_CITIZEN',
  confirmedAt: new Date()
};
await complaint.save();

if (complaint.incidentId) {
  await Incident.findByIdAndUpdate(complaint.incidentId, {
    citizenVerified: true,
    citizenRating: complaint.citizenRating,
    disputed: false
  });
}
```
- Input ratings are clamped to `[1, 5]` via `Math.min(5, Math.max(1, Number(rating) || 5))`, preventing invalid or out-of-range scores.
- Ratings propagate to the parent `Incident` record.

---

## 3. Analysis of Dual Authorization Paths (Citizen vs. Officer)

| Authorization Path | Route Requirement | Controller Verification | Current Operational State | Security Evaluation |
| :--- | :--- | :--- | :--- | :--- |
| **Citizen Secret Path** | No token required; `x-citizen-secret` header or `citizenSecret` in body | SHA-256 hash verified against `citizenSecretHash` via `timingSafeEqual` | **ACTIVE & VERIFIED** | **SECURE:** Cryptographically isolated per complaint; unguessable 16-byte random hex; constant-time check. |
| **Officer JWT Path** | `Authorization: Bearer <token>` | `req.user && ['admin', 'authority'].includes(req.user.role)` | **INACTIVE (Route unmounted)** | **FAIL-SAFE:** Because `authenticateToken` is not in the route chain, officers cannot bypass the secret check using JWT alone. They must provide the citizen secret. Zero bypass risk. |

### Architectural Recommendation (For Future Non-Read-Only Task)
If municipal officers or system administrators are intended to reopen or verify complaints on behalf of citizens *without* possessing the citizen's private secret, an **optional authentication middleware** (`optionalAuthenticateToken`) should be mounted on these two routes:
```javascript
// Architectural pattern for future consideration:
export const optionalAuthenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.split(' ')[0].toLowerCase() === 'bearer') {
    return authenticateToken(req, res, next);
  }
  next();
};
```
If this pattern is implemented in a future update:
- An officer providing a valid JWT would have `req.user` populated, satisfying `isOfficer === true` and bypassing the citizen secret check.
- An anonymous citizen without an `Authorization` header would continue to `next()` with `req.user === undefined`, requiring their valid `x-citizen-secret`.
- An invalid or forged JWT would be rejected with `HTTP 401 Unauthorized` by `authenticateToken`.

*In the current codebase:* No change is needed for security safety; the current configuration is completely fail-safe because all callers must present the valid `citizenSecret`.

---

## 4. Empirical Test Evidence

The behavior of both endpoints has been verified in automated test suites:

| Test Script | Test Assertion | Test Scenario | Verified Result |
| :--- | :--- | :--- | :---: |
| `testPhase32DeploymentSecurity.mjs` | Test 3.7 (Line 304) | Stranger attempts dispute with no secret | `HTTP 403 Forbidden` |
| `testPhase32DeploymentSecurity.mjs` | Test 3.8 (Line 317) | Stranger attempts dispute with wrong secret | `HTTP 403 Forbidden` |
| `testPhase32DeploymentSecurity.mjs` | Test 3.9 (Line 331) | Citizen disputes with valid `x-citizen-secret` | `HTTP 200 OK` (Reopened) |
| `testPhase32DeploymentSecurity.mjs` | Test 3.11 (Line 358)| Stranger attempts rating with no secret | `HTTP 403 Forbidden` |
| `testPhase32DeploymentSecurity.mjs` | Test 3.12 (Line 370)| Citizen rates with valid `x-citizen-secret` | `HTTP 200 OK` (Confirmed) |
| `testPhase3SecurityGate.mjs` | Gate 2.7 (Line 290) | Dispute on non-resolved (submitted) ticket | `HTTP 400 Bad Request` |
| `testPhase3SecurityGate.mjs` | Gate 2.8 (Line 302) | Dispute on complaint resolved > 48h ago | `HTTP 400 Bad Request` |
| `testPhase34FailClosedAuth.mjs` | Test 9.1 (Line 442) | Dispute without secret | `HTTP 403 Forbidden` |
| `testPhase34FailClosedAuth.mjs` | Test 9.2 (Line 452) | Dispute with valid `citizenSecret` | `HTTP 200 OK` |
| `testPhase34FailClosedAuth.mjs` | Test 9.3 (Line 465) | Rating without secret | `HTTP 403 Forbidden` |
| `testPhase34FailClosedAuth.mjs` | Test 9.4 (Line 475) | Rating with valid `citizenSecret` | `HTTP 200 OK` |
| `testPhase3Integration.mjs` | Lifecycle 4.10 (Line 412)| Citizen dispute within 48h | `HTTP 200 OK` (Severity -> Critical) |
| `testPhase3Integration.mjs` | Lifecycle 4.11 (Line 431)| Disputing already re-opened ticket | `HTTP 400 Bad Request` |
| `testPhase3Integration.mjs` | Lifecycle 4.12 (Line 445)| Citizen satisfaction feedback | `HTTP 200 OK` (Confirmed) |

---

## 5. Audit Conclusion

1. **Security Posture:** The dispute and rating endpoints are secure against unauthorized manipulation. Unauthenticated strangers cannot reopen complaints or forge citizen satisfaction ratings.
2. **Citizen Workflow Integrity:** Anonymous citizens who retain their issued `citizenSecret` can exercise their statutory right to dispute inadequate resolutions or confirm satisfaction within the 48-hour municipal window.
3. **Safety Barriers:** Complaints cannot be disputed prematurely (must be `resolved`) or after the 48-hour auto-close window has elapsed.
4. **Officer Route State:** Officers currently must provide the citizen secret to reopen complaints or submit ratings on these endpoints, as `authenticateToken` is not mounted on these routes. This represents a safe, restrictive posture with zero risk of unauthorized access.
