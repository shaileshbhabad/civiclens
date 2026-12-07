---
description: Backend engineering rules, Express API contracts, middleware, and request handling for CivicLens
trigger: glob
globs: "**/server/**"
---

# CivicLens Backend Engineering Rules

## 1. Stack & Architecture
- **Runtime:** Node.js v24 ESM (`"type": "module"`), Express 4.21.2, Mongoose 8.12.1.
- **Entrypoint:** [server/src/index.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/index.js).
- **Directory Structure:** Preserve routes (`src/routes`), controllers (`src/controllers`), services (`src/services`), models (`src/models`), and config (`src/config`).

## 2. API Contract & Response Formatting
- **Standard Envelope:** Always return consistent JSON envelopes:
  - Success: `{ success: true, ...data }`
  - Error: `{ success: false, error: "Descriptive message" }` with appropriate HTTP status code (400, 401, 403, 404, 429, 500).
- **Contract Stability:** Do not alter existing endpoint URLs, request body fields, or tracking ID formats without explicit migration plans.

## 3. Middleware & Security Implementation
- **Authentication:** All mutation endpoints (`/api/auth/authorities/*`, `/api/incidents/:id/*`, `/api/complaints/:id/resolve`, `/api/complaints/:id/status`) must pass through JWT verification middleware.
- **Payload Limits:** Configure route-scoped payload limits. Global JSON parsing must not exceed 2 MB. Handle large image payloads via dedicated multipart routes or compressed Base64 handlers.
- **Rate Limiting:** Protect `/api/complaints` and `/api/auth/login` with `express-rate-limit` to prevent DoS attacks and credential brute-forcing.
- **Centralized Error Handling:** All async controller errors must be forwarded to Express next error handler: `(err, req, res, next)`.

## 4. Performance & Concurrency
- **Non-Blocking I/O:** Never execute synchronous disk operations (`fs.writeFileSync`, `fs.readFileSync`) inside route handlers.
- **Projections:** Always project out large Base64 fields (`.select('-imageUrl -resolutionImage')`) in list and analytics queries.
- **Targeted Cache Invalidation:** In [cache.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/config/cache.js), invalidate cache by prefix (`dashboard:`, `incidents:`) rather than clearing the entire cache on every complaint mutation.
