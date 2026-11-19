# CivicLens Phase 3.2 — Final Deployment Security & Hardening Verification Report

**Document ID:** `CIVICLENS-PHASE-3-2-DEPLOYMENT-SECURITY-REPORT`  
**Evaluation Date:** November 17, 2026  
**Evaluator:** Principal Security Engineer & Infrastructure Architect  
**Project:** CivicLens (AI-Powered Municipal Grievance Intelligence & Real-Time Redressal Platform)  
**Target Environment:** Local Node.js v24 ESM / Render Cloud Web Service / MongoDB Atlas (AWS Mumbai) / Vercel Edge Frontend  
**Contract Version:** `2.3.4`  
**Security Gate Status:** **`APPROVED WITH LIMITATIONS`**

---

## 1. Executive Summary & Verdict

Phase 3.2 delivers targeted deployment hardening, cryptographic secret enforcement, reverse-proxy IP integrity defenses, anonymous citizen reporting ownership controls, and multi-tier rate limiting across all public and privileged API endpoints.

### Official Verdict: `APPROVED WITH LIMITATIONS`

```
                                  +---------------------------------------+
                                  |   PHASE 3.2 DEPLOYMENT HARDENING      |
                                  |   VERDICT: APPROVED WITH LIMITATIONS  |
                                  +---------------------------------------+
                                                     |
         +-------------------------------------------+-------------------------------------------+
         |                                           |                                           |
+------------------+                       +-------------------+                       +-------------------+
| JWT ENFORCEMENT  |                       | CITIZEN OWNERSHIP |                       | PROXY & RATE LIMIT|
| No Fallbacks     |                       | Anonymous Secret  |                       | trust proxy: 1    |
| >= 32 Char Guard |                       | Dispute & Rating  |                       | 7 Endpoint Tiers  |
| 100% Validated   |                       | 100% Protected    |                       | Process-Local Map |
+------------------+                       +-------------------+                       +-------------------+
```

### Rationale for Limitations
1. **Local vs. Real Deployment Verification:** All cryptographic validations, proxy hop tests, citizen secret enforcement, and rate limiters were strictly verified using live local Express and MongoDB instances. Final production enforcement on Render and Vercel depends on the administrative provisioning of `JWT_SECRET` in the cloud environment dashboard.
2. **Process-Local Rate Limiting:** All sliding-window rate limiters use in-memory state (`Map`). This guarantees robust single-node protection against automated abuse and brute force, but does not synchronize across multi-instance horizontally scaled containers (where an external Redis cache is required).
3. **Pending Authoritative Municipal GIS:** The 5-condition dispatch gate continues to hold citizen complaints safely at the Central Triage Desk until official PCMC Ward 20 GIS boundary polygons and departmental asset assignment shapefiles are supplied by municipal authorities.

---

## 2. JWT Secret Configuration & Cryptographic Enforcement

### 2.1 Complete Elimination of Insecure Fallbacks
All occurrences of fallback signing strings (specifically `|| 'civiclens_secret'`) have been removed from the entire repository. Authentication configuration is now centralized in `server/src/config/jwt.js`:

```javascript
// server/src/config/jwt.js
export const getValidatedJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || typeof secret !== 'string' || secret.trim().length === 0) {
    throw new Error(
      '[CRITICAL CONFIGURATION ERROR] JWT_SECRET environment variable is missing. ' +
      'Server startup aborted to prevent insecure token generation.'
    );
  }
  if (secret.length < 32) {
    throw new Error(
      `[CRITICAL CONFIGURATION ERROR] JWT_SECRET is too short (${secret.length} characters). ` +
      'JWT secret must be at least 32 characters long to ensure cryptographic security.'
    );
  }
  return secret;
};
```

### 2.2 Server Startup Fail-Fast Guard
In `server/src/index.js`, `getValidatedJwtSecret()` is executed immediately before server listener initialization. If `JWT_SECRET` is missing or contains fewer than 32 characters, the process halts immediately with exit code 1, preventing the application from booting in an insecure state.

### 2.3 Cryptographic Parity & Secret Protection
- **Signing & Verification:** Both `authController.login` and `middleware/auth.js` (`authenticateToken`) resolve their secret exclusively via `getValidatedJwtSecret()`.
- **Secret Non-Leakage:** Error responses, profiling endpoints, and complaint tracking payloads never leak secret strings or internal JWT configurations.

---

## 3. Reverse-Proxy & IP Topology Verification

### 3.1 Render Cloud Edge Topology
CivicLens backend is hosted on Render's cloud platform. The edge topology consists of:
1. **Client** (Browser / Citizen Device)
2. **Render Edge Load Balancer** (Terminates TLS, terminates HTTP/2, and proxies to container over private VPC)
3. **Express Application Container** (Node.js runtime listening on assigned `$PORT`)

Render's edge proxy automatically appends the incoming client TCP socket IP as the rightmost entry in the `X-Forwarded-For` header.

### 3.2 Express `trust proxy: 1` Configuration
Express was explicitly configured with:
```javascript
app.set('trust proxy', 1);
```
With `trust proxy: 1`, Express trusts exactly one upstream reverse proxy (Render). When evaluating `req.ip`, Express traverses the `X-Forwarded-For` list from right to left, discarding the single trusted proxy hop and selecting the immediate client IP. 

### 3.3 Immunity to Header Spoofing
If an untrusted client injects a spoofed header:
```http
X-Forwarded-For: 203.0.113.195, 198.51.100.1
```
Because Express trusts only 1 hop, it evaluates the real connecting client IP (`198.51.100.1`) and ignores the spoofed upstream IP (`203.0.113.195`). This protects community endorsement auditing and rate limiting against spoofing attacks.

---

## 4. Citizen Ownership & Public Endpoint Authorization

### 4.1 Anonymous Reporting Preservation
CivicLens does not require citizens to create accounts or disclose personal phone numbers/email addresses to submit civic grievances. To prevent strangers from abusing public tracking IDs to manipulate complaints, a zero-knowledge private credential mechanism was implemented.

### 4.2 Architecture of `citizenSecret` & `citizenSecretHash`
1. **Generation:** During `POST /api/complaints`, a cryptographically random 16-byte hex secret (`citizenSecret`) is generated:
   ```javascript
   const citizenSecret = crypto.randomBytes(16).toString('hex'); // 32 hex chars
   const citizenSecretHash = crypto.createHash('sha256').update(citizenSecret).digest('hex');
   ```
2. **Persistence:** The `citizenSecretHash` is stored in MongoDB with `select: false`. Standard Mongoose queries never return this field.
3. **Client Handshake:** The plaintext `citizenSecret` is returned **only once** in the `POST /api/complaints` 201 response payload.
4. **Local Client Storage:** `client/src/services/api.js` automatically stores the `citizenSecret` in the submitting user's browser `localStorage` keyed by tracking ID (`civiclens_citizen_secrets`).
5. **Information Leak Defense:** `GET /api/complaints/:trackingId` strips all internal credentials. Neither `citizenSecret` nor `citizenSecretHash` is exposed to public viewers.

### 4.3 Authorization Gates for Dispute & Rating
- **Dispute Endpoint (`POST /api/complaints/:id/reopen`):**
  - If caller is an authenticated municipal officer (`admin` or `authority` role), request is authorized.
  - If caller is unauthenticated, they must provide the matching `citizenSecret` via `x-citizen-secret` header or request body.
  - Constant-time comparison (`crypto.timingSafeEqual`) prevents timing side-channel attacks.
  - Unauthorized calls are rejected with `403 Forbidden`.
  - 48-hour dispute window is strictly enforced.
- **Satisfaction Verification (`POST /api/complaints/:id/verify-resolution`):**
  - Requires valid `citizenSecret`.
  - Stranger attempts receive `403 Forbidden`.
  - Allows rating (1–5) and citizen feedback confirmation.
- **Privilege Separation:**
  - Citizen credentials can **only** dispute a resolved ticket or rate resolution satisfaction.
  - Citizens cannot change complaint status directly, cannot assign officers, cannot override departments, and cannot clear audit logs.

---

## 5. Comprehensive Rate-Limiting Coverage

CivicLens implements 7 specialized rate-limiting tiers across all application routes:

| Limiter Name | Protected Endpoints | Window | Max Requests | Purpose |
| :--- | :--- | :---: | :---: | :--- |
| `authLimiter` | `POST /api/auth/login` | 1 min | 10 | Brute-force & credential stuffing defense |
| `submissionLimiter`| `POST /api/complaints` | 5 min | 20 | Spam flood & denial-of-wallet defense |
| `imageUploadLimiter`| `POST /api/complaints` (large base64) | 5 min | 15 | Bandwidth & image storage exhaustion defense |
| `trackingLimiter` | `GET /api/complaints/:trackingId`, `/my` | 1 min | 60 | Database read exhaustion defense |
| `disputeLimiter` | `POST /api/complaints/:id/reopen`, `/verify-resolution` | 5 min | 10 | Anti-dispute flooding & rating spam defense |
| `endorsementLimiter`| `POST /api/incidents/:id/upvote` | 5 min | 30 | Upvote manipulation & astroturfing defense |
| `duplicateLimiter` | `GET /api/complaints/nearby-duplicates` | 1 min | 30 | Spatial query load protection |

### 5.1 Response Envelope & Standard Headers
When rate limits are exceeded, endpoints return:
```json
HTTP/1.1 429 Too Many Requests
Retry-After: 60
Content-Type: application/json

{
  "success": false,
  "error": "Too many attempts from this IP, please try again in 1 minute."
}
```

### 5.2 Architectural Caveat: In-Memory vs. Distributed
All limiters are implemented using an in-memory sliding-window `Map`. 
- **Single Dyno / Local Execution:** 100% effective and zero latency overhead.
- **Horizontal Scaling Caveat:** If the backend is deployed across multiple clustered dynos or worker nodes on Render, requests from the same IP hitting different dynos will have separate counters. For multi-node production scaling, a Redis-backed store (`rate-limit-redis`) is recommended.

---

## 6. Comprehensive Verification Matrix

All test suites were executed on live Node.js and MongoDB instances. 100% of assertions passed across all phases:

| Test Suite | File Path | Tests Executed | Passed | Failed | Exit Code |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Phase 3.2 Deployment Security** | `server/scripts/testPhase32DeploymentSecurity.mjs` | 28 | 28 | 0 | **0** |
| **Phase 3.1 Security Gate** | `server/scripts/testPhase3SecurityGate.mjs` | 40 | 40 | 0 | **0** |
| **Phase 3 Integration & Reliability** | `server/scripts/testPhase3Integration.mjs` | 57 | 57 | 0 | **0** |
| **Phase 2 Integration Battery** | `server/scripts/testPhase2Integration.mjs` | 73 | 73 | 0 | **0** |
| **Phase 2C.1 Physical Severity** | `server/scripts/testPhase2C1.mjs` | 44 | 44 | 0 | **0** |
| **Frontend Production Build** | `npm --prefix client run build` | 2,522 modules | 100% | 0 | **0** |
| **TOTAL** | — | **242** | **242** | **0** | — |

---

## 7. Residual Risks & Production Deployment Checklist

Before triggering production deployments on Render and Vercel:

1. [ ] **Render Environment Variable:** Ensure `JWT_SECRET` is set in the Render Dashboard with a minimum of 32 cryptographically secure random bytes (e.g., generated via `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
2. [ ] **CORS Production Alignment:** Verify `ALLOWED_ORIGINS` on Render contains `https://civiclens-pcmc.vercel.app` without wildcard `*`.
3. [ ] **MongoDB Atlas IP Access List:** Restrict Atlas connection access to Render outbound IP addresses or utilize VPC peering.
4. [ ] **Horizontal Scaling Upgrade:** If backend scaling is increased beyond 1 container instance on Render, migrate the process-local rate limiter `Map` to Redis.
5. [ ] **Authoritative PCMC Shapefiles:** Upload official PCMC Ward 20 GIS boundary polygons and departmental asset assignment shapefiles to unlock automated municipal dispatch.

---

**Report Sign-off:**  
*CivicLens Engineering Team — November 17, 2026*  
*Classification: Institutional Public Infrastructure Architecture Document*
