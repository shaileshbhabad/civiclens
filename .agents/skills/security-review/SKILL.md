---
name: security-review
description: Comprehensive security auditing runbook for CivicLens covering authentication, authorization, rate limiting, payload security, and credential protection.
---

# CivicLens Security Review & Hardening Runbook

Use this skill when auditing application security, input validation, authentication boundaries, and access control in CivicLens.

## Core Principles
- Strictly non-destructive testing: Never execute DoS attacks or penetration payloads against live production.
- Client-side route protection ([ProtectedRoute.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/components/ProtectedRoute.jsx)) must never be considered a security boundary.
- All security boundaries must be enforced on the backend server.

---

## Security Audit Workflows

### 1. Authentication & Authorization Enforcement
1. **Audit Endpoint Protection:**
   Inspect all Express route files:
   - `server/src/routes/authRoutes.js`
   - `server/src/routes/complaintRoutes.js`
   - `server/src/routes/incidentRoutes.js`
2. **Identify Missing Middleware:**
   Confirm whether routes modifying authority users (`POST /api/auth/authorities`), changing complaint status (`PUT /api/complaints/:id/status`), or resolving incidents (`PUT /api/incidents/:id/status`) enforce JWT verification.
3. **Implement JWT Auth Middleware:**
   Ensure `server/src/middleware/auth.js` validates the `Authorization: Bearer <token>` header, verifies the signature against `process.env.JWT_SECRET`, and verifies role permissions (`req.user.role === 'admin'`).

### 2. Administrative Credential Isolation
1. **Inspect Admin Seeding:**
   Review `ensureSingleAdmin()` in [server/src/services/adminService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/adminService.js).
2. **Eliminate Hardcoded Credentials:**
   Ensure administrative passwords and identifiers are read from environment variables (`ADMIN_DEFAULT_PASSWORD`, `ADMIN_EMAIL`) and never committed in plaintext.

### 3. Payload Protection & Rate Limiting
1. **Inspect Body Parsers:**
   In [server/src/index.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/index.js), check `express.json({ limit: '35mb' })`.
2. **Apply Scoped Limits:**
   Reduce the global JSON body limit to `2mb`. Apply higher limits only on dedicated image upload routes.
3. **Configure Rate Limiting:**
   Implement `express-rate-limit` on:
   - Public complaint submission (`/api/complaints`): max 15 requests per 15 minutes per IP.
   - Authentication login (`/api/auth/login`): max 5 attempts per 15 minutes per IP.

### 4. CORS & Content Security Policy (CSP)
1. In `server/src/index.js`, replace `origin: '*'` with an explicit whitelist:
   ```javascript
   const allowedOrigins = [
     'https://civiclens-pcmc.vercel.app',
     'http://localhost:5173',
     'http://localhost:5000'
   ];
   ```
2. Re-enable Helmet Content Security Policy with directives allowing OpenStreetMap tiles and font CDNs.

### 5. Injection & Input Sanitization
1. Audit regex queries in `complaintController.js` and wrap user-supplied search strings with regex escaping:
   ```javascript
   const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
   ```
