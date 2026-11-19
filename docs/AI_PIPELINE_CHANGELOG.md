# CivicLens AI Pipeline Changelog

All notable changes to the CivicLens AI pipeline and decision engine are documented in this file.
This changelog follows the [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) standard and adheres to [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).

---

## [Phase 1: Corrective Patch & Hardening] - 2026-11-15

### Added
- **Diagnostic Metadata Preservation (`server/src/services/groqService.js`):**
  - Added `diagnostic.rawAiOutput` preserving the exact raw completion from LLM/vision models alongside `validationIssues` array for administrative audit.
- **Worker Crash Recovery & Lifecycle API (`server/src/services/localVisionService.js`):**
  - Added `restartWorker(waitTimeoutMs)` helper method enabling automated recovery and controlled test execution.
  - Added `py.stdin.on('error')` stream safety handler to capture `EPIPE` and `EOF` errors if child processes terminate during write.
  - Added `autoRestartEnabled` flag allowing tests and graceful shutdowns to prevent unintended restart loops.
- **Multimodal Payload Interception (`server/src/services/resolutionVerificationService.js`):**
  - Added support for `customClient` parameter in `verifyResolution` allowing mock-based payload interception and custom vision gateways without live API costs.
- **Comprehensive Corrective Patch Test Suite (`server/scripts/testPhase1.mjs`):**
  - Expanded test suite from 16 to 29 automated tests verifying zero-fabrication normalizer behavior, multimodal image buffer interception, worker concurrency (10 concurrent calls), worker crash/restart recovery, latency percentiles (P50/P95/P99), complaint auto-rejection disablement, and department safety.

### Changed
- **Strict Output Normalization (`server/src/services/groqService.js`):**
  - **Eliminated Category Fabrication:** Invalid or unrecognized model categories become an explicit `unknown` state. They are never coerced into `pothole` or citizen hints.
  - **Eliminated Severity & Urgency Fabrication:** Invalid or missing severities and urgencies are represented honestly as `null` (never coerced to `medium` or `within_24h`).
  - **Eliminated Numerical Fabrication:** Out-of-bounds or non-numeric hazard scores and confidence scores are set to `null` (never coerced to `55` or `0.85`).
  - **Department Routing:** Unrecognized or unsupported categories strictly route to `Central Triage Desk` (never to `Roads`).
- **Priority Engine Safety (`server/src/services/groqService.js`):**
  - If `severity` or `visualHazardScore` is unavailable, `priorityScore` and `severityWeight` are marked `null`, setting `reviewFlag = true`.
- **Complaint Rejection Safety (`server/src/controllers/complaintController.js`):**
  - **Disabled Automatic Rejection:** Disabled setting `status = 'rejected'` based on LLM confidence scores.
  - Suspected non-civic submissions (`defectDetected: false` or `category: 'none'`) are accepted with `status: 'submitted'` and flagged for human review (`reviewFlag: true`, `reviewReason: 'SUSPECTED_NON_CIVIC_SUBMISSION'`).
- **Resolution Verification Response Guard (`server/src/services/resolutionVerificationService.js`):**
  - Malformed model responses missing required forensic fields (`locationParity`, `remediationStatus`) are rejected and return `MANUAL_REVIEW_REQUIRED` with `locationMatchScore: null`, `remediationScore: null`.
  - Removed all remaining synthetic scores (e.g. `confidence * 40`, `35`). If location or remediation is unconfirmed, scores are strictly `null`.
- **Incident Department Default (`server/src/controllers/incidentController.js`):**
  - Replaced `department: incident.department || 'Roads'` with `department: incident.department || 'Central Triage Desk'` on line 101.

### Fixed
- Fixed unhandled Node.js EventEmitter `write EOF` / `EPIPE` crash on `childProcess.stdin` during worker crash recovery.
- Fixed potential silent routing of unknown civic issues to `Roads`.

---

## [Phase 1: Stabilization & Defect Remediation] - 2026-11-15

### Added
- **Persistent PyTorch Vision Worker (`server/scripts/visionWorker.py`):**
  - Dedicated long-running Python process loading `civiclens_model.pt` (MobileNetV3) once into CPU RAM.
  - JSON-line IPC over `stdin`/`stdout` with in-memory image buffer decoding via Pillow.
  - Strict 4-class boundary enforcement (`pothole`, `garbage`, `non_pothole`, `non_garbage`) with explicit `supportedCategories` metadata.
- **Output Normalizer & Schema Guard (`server/src/services/groqService.js`):**
  - `CATEGORY_DEPARTMENT_MAP` deterministic matrix mapping civic defect categories to municipal departments.
- **Transparent AI Execution Tracking:**
  - `analysisStatus` (`ANALYSIS_SUCCESS`, `ANALYSIS_LOCAL_VISION`, `ANALYSIS_PARTIAL_TEXT_ONLY`, `ANALYSIS_HEURISTIC_FALLBACK`).
  - `imageAnalyzed` boolean tracking whether visual evidence was decoded and evaluated.
  - `reviewFlag` on `Complaint.ai_analysis` marking submissions requiring municipal field inspection.

### Changed
- **Resolution Verification (`server/src/services/resolutionVerificationService.js`):**
  - Completely removed ASCII character code string hashing (`(address + description).charCodeAt(i) % 15`).
  - Completely removed synthetic base scores (`96.4`, `97.8`).
  - Added strict image pair validation returning honest `INSUFFICIENT_EVIDENCE` status and `null` scores if either photo is missing or corrupted.
  - Implemented authentic dual-image multimodal inspection sending both `beforePayload` and `afterPayload` to `qwen/qwen3.8-27b`.
  - Added safe honest fallback to `MANUAL_REVIEW_REQUIRED` (verified: false, null scores) when vision APIs are unavailable.
- **Local Vision Service (`server/src/services/localVisionService.js`):**
  - Refactored from per-request `spawn('python', ['predict.py'])` to persistent daemon management.
  - Reduced warm inference latency from **37,730 ms** to **308.49 ms** (122x speedup).
- **Groq Vision Service (`server/src/services/groqService.js`):**
  - Removed citizen category prior bias from visual inspection prompt.

---

## [Phase 0: Architecture & Technical Audit] - 2026-11-15
- Established `AGENTS.md` and engineering directives.
- Conducted full architectural audit across frontend, backend, database, AI pipeline, security, and deployments.
- Authored assessment and roadmap reports in `docs/`.
