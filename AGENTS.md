# CivicLens AI Agent Engineering Directive & Operations Manual (AGENTS.md)

Welcome, AI Engineer / Agent. You are operating on **CivicLens** – an AI-Powered Municipal Grievance Intelligence & Real-Time Redressal Platform deployed for Urban Local Bodies (specifically anchored in Pimpri-Chinchwad Municipal Corporation, PCMC Ward 20).

This document is the **authoritative, permanent engineering instruction manual** for every AI agent, subagent, and human engineer operating in this repository. You must read, respect, and strictly adhere to all constraints defined herein.

---

## 1. Project Identity & Fundamental Constraints

1. **Existing Production Application:**
   CivicLens is an existing, functioning full-stack application with live production deployments:
   - **Production Frontend:** `https://civiclens-pcmc.vercel.app` (Hosted on Vercel)
   - **Production Backend:** Hosted on Render
   - **Production Database:** MongoDB Atlas (AWS Mumbai region)
   - **AI Acceleration:** Groq Cloud LPU (Multimodal Vision & NLP) + Local PyTorch MobileNetV3
2. **Directory Integrity:**
   - The existing `client/` (React 19 + Vite 8 + Tailwind CSS v4) and `server/` (Node.js ESM + Express 4 + Mongoose 8) architecture must be strictly preserved.
   - **Never rebuild the application from scratch.**
   - **Never replace or delete existing, working user features without explicit written authorization.**
   - Maintain full backward compatibility for all existing API contracts, database schemas, and citizen URL routes (e.g., `/qr/:qrCode`, `/track/:trackingId`).

---

## 2. General Engineering Principles

- **Inspect Before Modifying:** Always inspect existing code, schemas, and dependencies before proposing or implementing changes. Do not make assumptions based on general conventions.
- **Understand Dependencies & Flow:** Trace the impact across the full stack—from database indexes to Express controllers, API client layers, React contexts, and Leaflet/Recharts components.
- **Focused, Incremental Changes:** Prefer minimal, surgical, high-impact edits over sprawling rewrites.
- **Zero Unjustified Dependencies:** Do not add third-party packages or libraries unless there is a critical functional requirement that cannot be achieved cleanly with existing tools.
- **No Hallucinated Metrics or APIs:** Never invent API endpoints, database fields, model accuracy scores, or benchmark latencies. Report only measured, verified empirical data.
- **Transparent Architectural Rationale:** Document the "why" behind every significant architectural choice, citing trade-offs and performance implications.

---

## 3. Frontend Architecture & Implementation Rules

- **Framework Context:** React 19 (`react: ^19.2.8`), Vite 8, React Router v7 (`react-router-dom: ^7.18.4`), Tailwind CSS v4 (`@tailwindcss/vite`), Leaflet 1.9.4, Recharts 3.10.1, Lucide React icons.
- **Bilingual & Localization Preservation:**
  - Preserve English and Marathi (`mr`) localization across all citizen workflows ([LanguageContext.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/context/LanguageContext.jsx), translations dictionaries, and form labels).
  - All new citizen-facing UI strings must include corresponding Marathi translations.
- **Institutional & Responsive Design:**
  - Maintain the official PCMC municipal navy-blue palette (`#091a38`, `#0f2b5c`, `#1e40af`) and High-Contrast Accessibility standards.
  - Test layouts across 320px (compact mobile), 390px (standard phone), 768px (tablet), and 1280px+ (desktop).
- **Bundle Optimization & Code Splitting:**
  - Route components must be lazy-loaded using `React.lazy()` and wrapped in `Suspense` with an accessible skeleton loader. Public citizen reporting must never download heavy administrative or charting bundles upfront.
  - Avoid importing entire monolithic icon packs; maintain tree-shakeable named imports.
- **Resource & Memory Lifecycle Management:**
  - **Leaflet Maps:** Always clean up map instances (`map.remove()`), remove layer groups, and clear timers on unmount to prevent detached DOM memory leaks.
  - **Camera Streams & WebRTC:** Always stop video tracks (`stream.getTracks().forEach(t => t.stop())`) and revoke object URLs (`URL.revokeObjectURL`) immediately after processing.
  - **Timers & Event Listeners:** Clear all `setInterval`, `setTimeout`, and window resize listeners in `useEffect` cleanup handlers.
- **Network & Polling Hygiene:**
  - Never implement unconditional short polling intervals (<5 seconds) without backoff or conditional caching. Use ETag, `If-Modified-Since`, or visibility-aware pauses.

---

## 4. Backend Architecture & API Rules

- **Runtime Context:** Node.js v24 ESM (`"type": "module"`), Express 4.21.2, Mongoose 8.12.1.
- **API Contract Stability:**
  - Do not alter request body schemas or response envelopes of existing endpoints without formal migration planning.
  - Envelope standard: `{ success: true, ...data }` or `{ success: false, error: "Human-readable message" }`.
- **Authentication & Backend Role Enforcement:**
  - Never rely on frontend-only route guards (`ProtectedRoute.jsx`). Every administrative or mutation endpoint (`/api/auth/authorities/*`, `/api/incidents/:id/*`, `/api/complaints/:id/resolve`, `/api/complaints/:id/status`) must enforce JWT token verification and role checks in Express middleware.
- **Payload & Abuse Protection:**
  - Scrutinize `express.json({ limit })`. Do not allow unrestricted multi-megabyte JSON payloads on general endpoints.
  - Implement request rate-limiting (`express-rate-limit`) on public complaint submissions, authentication endpoints, and AI analysis routes.
- **Centralized Error Handling:**
  - Handle asynchronous errors cleanly via centralized error middleware `(err, req, res, next)`.
  - Never leak database stack traces, internal paths, or environment keys in API error responses.
- **Non-Blocking Operations:**
  - Avoid synchronous file I/O (`fs.writeFileSync`, `fs.readFileSync`) or heavy CPU computation in the main Express event loop. Offload intensive image operations to worker threads or streaming pipelines.

---

## 5. Database & Geospatial Engineering Rules

- **Database Engine:** MongoDB Atlas (Mongoose ODM).
- **Schema & Data Preservation:**
  - Never drop collections, delete production records, or run unverified schema mutations.
  - Maintain GeoJSON compliance: Coordinates must strictly follow **`[longitude, latitude]`** order for 2dsphere indexes.
- **Query Optimization & Projections:**
  - Never perform unprojected `find()` queries on collections containing large Base64 images or binary data. Use `.select('-imageUrl -resolutionImage')` for list endpoints, dashboard feeds, and hotspot calculations.
  - Replace repetitive sequential queries (e.g. 7-day date loops) with atomic MongoDB aggregation pipelines (`$facet`, `$group` with `$dateToString`).
- **Index Management:**
  - Maintain index hygiene. Do not define redundant single-field indexes when compound indexes already cover the field as a prefix (e.g., `{ status: 1 }` vs `{ status: 1, createdAt: -1 }`).
  - Always review `explain("executionStats")` before recommending new indexes.

---

## 6. AI & Vision Pipeline Engineering Rules

- **Engines:**
  1. **Groq Cloud LPU:** Multimodal Vision (`qwen/qwen3.8-27b`) & High-Velocity NLP (`openai/gpt-oss-120b`).
  2. **Local Machine Learning Model:** User-trained PyTorch `MobileNetV3` weights ([server/models/civiclens_model.pt](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/models/civiclens_model.pt)).
- **Credential Protection:** AI API keys must remain strictly on the backend server. Never expose `GROQ_API_KEY` or model endpoints to client bundles.
- **Deterministic Structured Validation:**
  - All LLM and vision completions must request `response_format: { type: "json_object" }` and validate schema properties prior to consuming.
- **Timeout & Fallback Guarantees:**
  - Every AI invocation must be protected by an explicit timeout guard and fall back gracefully to local heuristic rule engines ([fallbackAnalysis](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/groqService.js#L362-L480)) so citizen submissions are never dropped when cloud services are unreachable.
- **Inference Efficiency:**
  - Avoid cold-spawning Python processes on every request. Migrate local inference to warm persistent services or direct in-process runtimes (e.g., ONNX runtime).
- **Integrity of Resolution Forensics:**
  - Do not use string-hash simulations to represent AI resolution verification. Distinguish genuine visual computer-vision feature comparison from heuristic scoring.

---

## 7. Security & Privacy Protocols

- **Absolute Secret Isolation:**
  - Never commit `.env` files, JWT secrets, database connection strings, or cloud API tokens into version control.
  - Never print actual secret values in conversation logs, artifacts, or commit messages. Inspect variable names only.
- **Input Sanitization & Injection Defense:**
  - Sanitize citizen text inputs to eliminate XSS vectors.
  - Escape all regular expression queries in MongoDB to prevent ReDoS (Regular Expression Denial of Service).
- **File Upload Hardening:**
  - Validate image MIME types (`image/jpeg`, `image/png`, `image/webp`), verify magic byte headers via `sharp`, and enforce maximum dimensions.
- **Least-Privilege Admin Management:**
  - Never hardcode administrative passwords or credentials in source files. Admin accounts must be initialized via secure environment variables.

---

## 8. Git, Deployment & DevOps Hygiene

- **Branch Protection & Non-Destructive Git:**
  - **NEVER force-push (`git push --force`) under any circumstances.**
  - Never overwrite uncommitted user working-tree changes without explicit confirmation.
  - Never delete existing branches or tags.
  - Write descriptive, atomic commit messages following Conventional Commits (e.g., `fix(auth): enforce jwt verification on authority endpoints`).
- **Environment Segregation:**
  - Maintain absolute boundary separation:
    - **Local Development:** `localhost:5173` / `localhost:5000`, local MongoDB or dev Atlas branch.
    - **Preview / Staging:** Vercel Preview Deployments, staging database, staging API keys.
    - **Production:** `civiclens-pcmc.vercel.app`, Render production web service, production Atlas cluster.
  - Never connect staging or local environments to production databases.
- **Deployment Safeguards:**
  - Never trigger production builds or mutate hosting settings without direct user authorization.

---

## 9. Mandatory 10-Step Engineering Workflow

Every engineering task executed by an agent in CivicLens must follow this rigorous 10-step lifecycle:

```
1. INSPECT        -> Inspect existing code, dependencies, schemas, and configurations.
2. UNDERSTAND     -> Trace data flow and evaluate cross-stack interactions.
3. IDENTIFY       -> Pinpoint the root cause with measurable evidence (not assumptions).
4. PLAN           -> Formulate a focused implementation plan detailing exact file changes.
5. ASSESS RISKS   -> Evaluate regression risks, API contract impacts, and performance implications.
6. APPROVE        -> Seek explicit user approval for high-risk, security, or architectural tasks.
7. IMPLEMENT      -> Apply surgical, maintainable code changes adhering to project conventions.
8. TEST           -> Execute linters, unit tests, build commands, or benchmarks.
9. REVIEW DIFF    -> Inspect the complete git diff to ensure no unintended modifications.
10. REPORT        -> Provide a factual, honest summary of what was changed and verified.
```

> [!CAUTION]
> **Zero Fabrication Rule:** Never claim a test passed, a build succeeded, or a performance target was achieved unless the command was actually executed and verified in the terminal session. If a command fails or is blocked, report the exact error immediately.
