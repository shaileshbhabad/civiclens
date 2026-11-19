# CivicLens Security & Compliance Guidelines

This document outlines the security architecture, threat model, input validation, authentication enforcement, and credential management standards for CivicLens.

---

## 1. Threat Model & Key Attack Vectors

| Attack Vector | Current Vulnerability / Finding | Mitigation Standard |
|---|---|---|
| **Unauthorized Administrative Actions** | Missing JWT middleware on `/api/auth/authorities/*`, `/api/incidents/:id/status`, and `/api/complaints/:id/resolve` | Enforce server-side JWT verification middleware on all mutation endpoints |
| **Denial of Service (Memory Exhaustion)** | Global JSON body parser allows up to `35mb` with zero rate limiting | Reduce global JSON parser limit to `2mb`; implement `express-rate-limit` on all public routes |
| **Source Code Credential Exposure** | Admin password `'171264'` hardcoded in `server/src/services/adminService.js` | Load initial admin credentials from environment variables (`ADMIN_DEFAULT_PASSWORD`) |
| **ReDoS (Regular Expression DoS)** | Unsanitized search queries passed directly into `$regex` in `complaintController.js` | Sanitize and escape all regex inputs before querying MongoDB |
| **Permissive Cross-Origin Access** | `cors({ origin: '*', credentials: true })` | Restrict allowed origins to trusted production and local development origins |
| **Cross-Site Scripting (XSS)** | Helmet CSP disabled (`contentSecurityPolicy: false`) | Re-enable Helmet CSP with explicit whitelist for OpenStreetMap tiles and font CDNs |

---

## 2. Server-Side Authentication & Authorization Architecture

### 2.1 JWT Verification Middleware
All protected Express routes must utilize `server/src/middleware/auth.js`:
- Extract `Authorization: Bearer <token>` from HTTP headers.
- Verify token signature using `process.env.JWT_SECRET`.
- Reject expired, forged, or missing tokens with `401 Unauthorized`.
- Attach authenticated user object to `req.user`.

### 2.2 Role-Based Access Control (RBAC)
- **Roles:** `citizen` (public), `authority` (field officer), `admin` (municipal supervisor).
- Administrative actions (creating authority accounts, deleting officers, configuring sensitive thresholds) must explicitly verify:
  ```javascript
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied: Admin privileges required.' });
  }
  ```

---

## 3. Input Sanitization & Anti-Fraud Standards

### 3.1 Regular Expression Escaping
Always escape special regex characters prior to constructing MongoDB queries:
```javascript
export function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
```

### 3.2 File Upload Validation
- Verify image MIME types (`image/jpeg`, `image/png`, `image/webp`).
- Validate image headers and strip malicious EXIF payloads using `sharp` before saving or passing to AI pipelines.
- Limit uploaded image dimensions to 4096×4096 px.

---

## 4. Secret & Credential Management

- **Zero Hardcoded Secrets:** Never hardcode passwords, API keys, or connection strings in code or documentation.
- **Git Protection:** Ensure `.env` and `*.pt` (model weights) are excluded in `.gitignore`.
- **Environment Isolation:** Use separate JWT secrets and database credentials across Local, Preview/Staging, and Production environments.
