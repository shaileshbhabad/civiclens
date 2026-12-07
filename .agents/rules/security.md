---
description: Application security, credential protection, input sanitization, and access control rules for CivicLens
trigger: glob
globs: "**/server/**, **/client/**"
---

# CivicLens Security & Hardening Rules

## 1. Credential & Secret Hygiene
- **Zero Secrets in Code:** Never hardcode credentials, passwords, JWT secrets, or API keys in source code.
- **Admin Seeding:** In [adminService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/adminService.js), load default administrative passwords from `process.env.ADMIN_DEFAULT_PASSWORD`. Never hardcode plaintext passwords.
- **Environment Variables:** Inspect variable names only. Never print or log values of `JWT_SECRET`, `GROQ_API_KEY`, or `MONGODB_URI`.

## 2. Authentication & Authorization Boundaries
- **Server-Side Enforcement:** Frontend guards ([ProtectedRoute.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/components/ProtectedRoute.jsx)) provide visual UX routing only. All security boundaries must be enforced on Express routes via JWT verification middleware.
- **Role Verification:** Verify that `req.user.role === 'admin'` before allowing access to user management or critical status updates.

## 3. Input Validation & Injection Defense
- **Regex Sanitization:** Sanitize and escape all user input passed into `$regex` in MongoDB queries ([complaintController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js)) to prevent ReDoS attacks.
- **XSS Defense:** Sanitize citizen text inputs (`description`, `address`, `landmark`) before rendering or storing.
- **Strict CORS:** Avoid `origin: '*'` when `credentials: true` is enabled. Explicitly restrict allowed origins to trusted domains (`civiclens-pcmc.vercel.app` and local dev hosts).

## 4. File Upload Security
- **MIME & Header Verification:** Validate uploaded image MIME types (`image/jpeg`, `image/png`, `image/webp`) and verify image integrity with `sharp` before processing or storing.
- **Payload Limits:** Restrict file uploads to reasonable limits (max 5 MB per image) and enforce rate limiting on upload routes.
