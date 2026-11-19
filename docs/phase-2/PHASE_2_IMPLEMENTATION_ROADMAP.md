# CivicLens Phase 2: Implementation Roadmap & Execution Plan (Corrected)
## Staged Engineering Roadmap, Sequential Dependencies & Mandatory Approval Gates

**Document ID:** `CL-ARCH-P2-010-REV2`  
**Version:** 2.0.0-PROPOSED-CORRECTED  
**Status:** Architectural Blueprint (Phase 2A Gate)  
**Author:** CivicLens Lead Software Architect & Technical Program Lead  

---

## 1. Executive Summary & Sequential Architecture

Phase 2 implementation transforms CivicLens into a resilient, multi-tiered civic intelligence platform. To ensure zero-downtime operations, prevent cascading failures, and guarantee backward compatibility, Phase 2 is partitioned into **five strictly sequential sub-phases (2B through 2F)**.

> [!IMPORTANT]
> **MANDATORY APPROVAL GATE DIRECTIVE:**
> Each sub-phase concludes with a formal, non-negotiable **Approval Gate**.
> **No subsequent sub-phase may begin until the preceding sub-phase passes its approval criteria.** Later stages are strictly forbidden from depending on unvalidated outputs from earlier stages. If a capability in an earlier stage is uncalibrated or unverified, downstream modules MUST fall back to safe human-review defaults (`Central Triage Desk`, `MANUAL_REVIEW_REQUIRED`, or `isRecommendationOnly: true`).

```
[Phase 1 Baseline (Stabilized)]
              │
              ▼
[Phase 2B: Classification & Evidence Integration]
  └── APPROVAL GATE 2B: Canonical Taxonomy & Multimodal Extraction Passed
              │
              ▼
[Phase 2C: Decision & Priority Engine]
  └── APPROVAL GATE 2C: Decoupled Scoring, Platt Calibration & Zero-Fabrication Passed
              │
              ▼
[Phase 2D: Verified Municipal Routing Engine]
  └── APPROVAL GATE 2D: GIS Boundaries Verified & Central Triage Fallback Tested
              │
              ▼
[Phase 2E: Duplicate Intelligence & Incident Consolidation]
  └── APPROVAL GATE 2E: Multi-Factor Recommendation Mode & Dispute Safeguards Passed
              │
              ▼
[Phase 2F: Forensic Resolution Verification & Benchmark]
  └── APPROVAL GATE 2F: Multi-Signal Resolution, Dispute Window & CI Harness Passed
```

---

## 2. Phase 2B: Classification & Multimodal Evidence Integration

### 2.1 Objectives
1. Implement the 24-class canonical municipal taxonomy defined in `CIVIC_ISSUE_TAXONOMY.md` plus `UNKN-GENR`.
2. Extract multimodal features independently across vision, vernacular Marathi/Hindi/English text, Whisper ASR audio, and GIS spatial tags without cross-modal contamination.

### 2.2 Files to Create / Modify
- **Modify:** `server/src/models/Complaint.js` (Add `subcategoryId` enum, `evidenceMetadata`).
- **Create:** `server/src/services/evidence/visualExtractor.js` (Image quality, MobileNetV3 embeddings, Cloud VLM).
- **Create:** `server/src/services/evidence/textExtractor.js` (Multilingual normalization, keyword extraction).
- **Create:** `server/src/services/evidence/spatialExtractor.js` (Zonal intersection, sensitive zone detection).
- **Modify:** `server/src/services/groqService.js` (Adopt `EvidenceExtractionResult` contract).
- **Create:** `server/tests/unit/evidenceExtractor.test.js`.

### 2.3 Mandatory Approval Gate 2B Criteria
- [ ] All 24 canonical subcategory IDs plus `UNKN-GENR` strictly match across Mongoose schema, TypeScript interfaces, and prompt schemas.
- [ ] Multimodal extractors execute concurrently with isolated error boundaries. Absence of photo does not fail text/spatial extraction.
- [ ] Unsupported classes from local MobileNetV3 (which has only 4 classes) are safely mapped and never misclassified into unsupported subcategories.
- [ ] All unavailable scores explicitly return `null` (zero synthetic default scores).
- [ ] Legacy complaint records continue to query and serialize without errors.

---

## 3. Phase 2C: Decision & Priority Engine

### 3.1 Objectives
1. Formally decouple physical defect severity ($S_{\text{phys}}$) from operational dispatch priority ($P_{\text{ops}}$).
2. Implement the 6 standardized decision states (`CONFIRMED`, `PROVISIONAL`, `CONFLICTING`, `INSUFFICIENT_EVIDENCE`, `UNSUPPORTED_CATEGORY`, `MANUAL_REVIEW_REQUIRED`).
3. Enforce statistical confidence calibration (Platt scaling) before allowing automated dispatch.

### 3.2 Files to Create / Modify
- **Create:** `server/src/services/decisionEngine.js` (Late fusion logic, contradiction handling, uncalibrated fallback).
- **Modify:** `server/src/models/Complaint.js` (Add `physicalSeverityScore`, `operationalPriorityScore`, `decisionState`).
- **Modify:** `server/src/controllers/complaintController.js` (Integrate decision engine).
- **Create:** `server/tests/unit/decisionEngine.test.js`.

### 3.3 Mandatory Approval Gate 2C Criteria
- [ ] Physical severity is derived exclusively from physical defect evidence; returns `null` if visual data is unavailable (NO default 15 or 50).
- [ ] Operational priority incorporates physical severity, spatial vulnerability, and cluster size; returns `null` if components are missing.
- [ ] Uncalibrated models set `calibratedProbability: null` and force decision state to `MANUAL_REVIEW_REQUIRED` or `PROVISIONAL`.
- [ ] Conflicting vision vs text evidence deterministically routes to `Central Triage Desk`.
- [ ] No complaint is automatically rejected based on uncalibrated confidence.

---

## 4. Phase 2D: Verified Municipal Routing Engine

### 4.1 Objectives
1. Ingest officially verified GIS GeoJSON boundary polygons for PCMC (Zones A to H, Wards 1 to 32).
2. Implement declarative routing rules and special boundary defenses (PWD, NHAI, MIDC, Cantonment).
3. Enforce mandatory fallback to `Central Triage Desk` for any unverified boundary or jurisdiction.

### 4.2 Files to Create / Modify
- **Create:** `server/src/models/AdministrativeBoundary.js` (GeoJSON boundary schemas with 2dsphere indexing).
- **Create:** `server/src/models/RoutingRule.js` (Versioned declarative routing rules).
- **Create:** `server/src/services/routingEngine.js` (Point-in-polygon resolution, rule precedence matching, fallback to Central Triage Desk).
- **Create:** `server/src/data/boundaries/pcmc_zones.geojson`, `pcmc_wards.geojson`.
- **Modify:** `server/src/controllers/complaintController.js` (Adopt routing engine output).
- **Create:** `server/tests/unit/routingEngine.test.js`.

### 4.3 Mandatory Approval Gate 2D Criteria
- [ ] Boundary GeoJSON layers are signed off by municipal GIS authorities or explicitly tagged `UNVERIFIED_DEFAULT`.
- [ ] Unverified boundaries and out-of-bounds coordinates route 100% to `Central Triage Desk`.
- [ ] No SLA clock is assigned to a complaint unless an authoritative municipal routing rule specifies it.
- [ ] Special highway and industrial corridors correctly trigger external jurisdiction tags without deadlocking.

---

## 5. Phase 2E: Duplicate Intelligence & Incident Consolidation

### 5.1 Objectives
1. Decouple citizen `Complaint` from on-ground municipal `Incident`.
2. Implement the 4-factor duplicate similarity formula with category-adaptive search radii (25m, 75m, 150m).
3. Deploy initially in **recommendation-only mode** (`isRecommendationOnly: true`).
4. Safeguard citizen tracking links, timestamps, and 48-hour dispute rights.

### 5.2 Files to Create / Modify
- **Modify:** `server/src/models/Incident.js` (Add bounding radius, canonical subcategory, complaint cluster array).
- **Modify:** `server/src/services/hotspotService.js` (Replace in-memory linear loops with MongoDB `$geoNear` aggregation pipeline).
- **Create:** `server/src/services/duplicateEngine.js` (Multi-factor scoring, recommendation generation).
- **Modify:** `server/src/controllers/incidentController.js` (Provisional cluster resolution; remove cascading unilateral closures).
- **Create:** `server/tests/unit/duplicateEngine.test.js`.

### 5.3 Mandatory Approval Gate 2E Criteria
- [ ] Duplicate engine operates in recommendation-only mode (no automated cluster merging without human JE confirmation).
- [ ] Point defects $>25\text{m}$ apart are never suggested as duplicates.
- [ ] Query latency for duplicate candidate searches remains $<10\text{ms}$ via indexed `$geoNear`.
- [ ] Resolving an incident cluster places linked complaints into `PROVISIONALLY_RESOLVED` and activates independent 48-hour dispute windows.
- [ ] Citizen dispute immediately detaches complaint into an independent ticket with a Priority Surge (+15 pts).

---

## 6. Phase 2F: Forensic Resolution Verification & Continuous Evaluation

### 6.1 Objectives
1. Implement the multi-signal resolution verification pipeline (Usability check $\rightarrow$ Landmark alignment $\rightarrow$ Remediation vision $\rightarrow$ Anti-fraud checks).
2. Enforce advisory-only recommendations; automated contractor penalization is prohibited.
3. Formalize the 48-hour citizen dispute window and lifecycle separation (`PROVISIONALLY_RESOLVED` vs `FINALLY_RESOLVED`).
4. Curate the `PCMC-CivicBench-1500` benchmark dataset and deploy automated CI regression gates.

### 6.2 Files to Create / Modify
- **Create:** `server/src/services/verificationEngine.js` (Multi-signal comparison, blur filter, ORB/SIFT landmark matching, fraud hash lookup).
- **Modify:** `server/src/controllers/complaintController.js` (Citizen dispute endpoint, priority surge handling).
- **Create:** `scripts/evaluateBenchmark.js` (Automated evaluation script for `PCMC-CivicBench-1500`).
- **Modify:** `.github/workflows/ci.yml` (Add automated AI evaluation regression gates).
- **Create:** `server/tests/integration/resolutionVerification.test.js`.

### 6.3 Mandatory Approval Gate 2F Criteria
- [ ] Multi-signal resolution emits advisory recommendations (`RECOMMEND_VERIFIED`, `RECOMMEND_REJECTED`, `MANUAL_INSPECTION_REQUIRED`); contractor penalties require human JE confirmation.
- [ ] Provisional resolution and final resolution are strictly decoupled by the 48-hour citizen dispute window.
- [ ] Benchmark dataset curation adheres to the 3-annotator consensus protocol and spatial-temporal incident leakage prevention.
- [ ] CI evaluation harness passes and verifies safety-critical recall $\ge 0.95$ and $\text{FAR} \le 0.02$.
