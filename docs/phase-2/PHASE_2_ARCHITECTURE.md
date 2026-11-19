# CivicLens Phase 2: Core AI Intelligence System Architecture
## End-to-End Technical Architecture & Pipeline Specification

**Version:** 2.0-DRAFT  
**Date:** November 15, 2026  
**Status:** Architectural Blueprint & Assessment (Phase 2A)  
**Target Platform:** CivicLens (PCMC Ward 20 & Urban Local Bodies)  

---

## 1. Executive Overview & Architectural Philosophy

CivicLens is transitioning from an AI-assisted complaint registration tool to an **autonomous, evidence-driven civic intelligence system**. In Phase 1, the platform achieved baseline stability: synthetic calculations were eliminated, persistent background vision inference was established (reducing MobileNetV3 warm latency to ~210 ms), and safety guards were instituted to prevent automatic complaint dropping.

Phase 2 builds upon this stable foundation to address the fundamental challenge of municipal grievance intake: **Citizens report problems in vernacular terms under stress; urban local bodies require structured, jurisdictionally routed, and verified engineering tasks.**

### The Core Architectural Tenets of Phase 2:
1. **Zero Citizen Cognitive Burden:** Citizens must never be required to navigate municipal administrative hierarchies, understand jurisdictional divisions, or guess specialized engineering terms.
2. **Evidence-First Decision Making:** Every category, severity, and routing recommendation must be derived from verifiable multi-source evidence (visual pixels, text semantics, audio phonemes, and geospatial coordinates), never from an unverified user selection.
3. **Calibrated Uncertainty & Human-in-the-Loop:** The system rejects raw, self-reported LLM confidence scores. All outputs are calibrated against empirical validation data. Ambiguous, low-confidence, or contradictory submissions are gracefully flagged for human municipal triage (`Central Triage Desk`).
4. **Decoupling Physical Severity from Operational Priority:** Physical damage to infrastructure is an objective physical assessment ($S_{phys}$); operational dispatch priority ($P_{ops}$) is a dynamic function of location vulnerability, traffic exposure, repeat recurrence, and community impact.
5. **Decoupling Citizen Complaints from Physical Incidents:** Citizens submit individual grievances that represent personal legal standing and tracking rights; physical incidents on the ground represent physical defect clusters managed by municipal contractors. Automatic merging must never strip citizen tracking or cascade unverified mass resolutions.

---

## 2. End-to-End System Pipeline

```mermaid
flowchart TD
    subgraph Intake["Stage 1: Citizen Ingestion Layer"]
        A1["Photo Evidence (JPG/PNG/WebP)"] --> B["Payload Hardening & Quality Validation (Sharp)"]
        A2["Text Description (MR / HI / EN)"] --> B
        A3["Multilingual Voice Audio (ASR)"] --> B
        A4["GPS Geotag (Coordinates & Accuracy)"] --> B
    end

    subgraph Modality["Stage 2: Independent Multimodal Feature Extraction"]
        B --> C1["Visual Extractor (Local MobileNetV3 + Groq Vision)"]
        B --> C2["Text NLP Extractor (Multilingual Semantic Parser)"]
        B --> C3["Geospatial Context Extractor (PCMC GeoJSON & Sensitive Zones)"]
        B --> C4["Historical Recurrence Extractor (Locality Audit Log)"]
    end

    subgraph Fusion["Stage 3: Evidence Fusion & Contradiction Detection"]
        C1 --> D["Multimodal Fusion & Cross-Verification Engine"]
        C2 --> D
        C3 --> D
        C4 --> D
        D --> E{"Evidence Concordance Check"}
        E -->|Concordant| F["Confirmed / Provisional Category"]
        E -->|Contradictory / Ambiguous| G["Conflict State (reviewFlag: true)"]
    end

    subgraph DecisionPriority["Stage 4: Decision & Dual-Score Priority Engine"]
        F --> H1["Physical Severity Scorer (0-100)"]
        G --> H1
        H1 --> H2["Operational Priority Scorer (0-100)"]
        H2 --> H3["Decision State Assigner (CONFIRMED / PROVISIONAL / REVIEW)"]
    end

    subgraph RoutingDuplication["Stage 5: Jurisdiction Routing & Duplicate Clustering"]
        H3 --> I1["Geospatial Administrative Boundary Validator (PCMC Wards)"]
        H3 --> I2["Multi-Factor Duplicate Incident Matcher (Spatial + Semantic + Visual)"]
        I1 --> J1["Target Municipal Department (Deterministic Matrix)"]
        I2 --> J2["Incident Cluster Association (Preserving Individual Complaint ID)"]
    end

    subgraph DispatchAudit["Stage 6: Persistence & Actionable Dispatch"]
        J1 --> K["MongoDB Atlas (Complaint & Incident Records)"]
        J2 --> K
        K --> L1["Citizen Status Feed (/track/:trackingId)"]
        K --> L2["Department Dashboard & Junior Engineer Queue"]
        K --> L3["Central Triage Desk (Supervisor Review Queue)"]
    end
```

---

## 3. Subsystem Breakdown

### 3.1. Stage 1: Ingestion & Input Hardening
- **Location:** `server/src/controllers/complaintController.js` $\rightarrow$ `server/src/services/imagePreprocessingService.js`
- **Functionality:** Validates MIME headers, strips malicious payloads, validates coordinate bounds (restricting to Pune Metropolitan Region: Lat $[18.40, 18.85]$, Lng $[73.65, 74.10]$), and resizes images to a maximum $1024 \times 1024$ bounding box at JPEG 80% using `sharp`.

### 3.2. Stage 2: Independent Multimodal Feature Extraction
- **Visual Branch:**
  - *Tier 1 (Local Warm PyTorch Daemon):* Evaluates user-trained MobileNetV3 (`civiclens_model.pt`) in RAM via `visionWorker.py` for immediate binary verification (`pothole`, `garbage`) with $<250$ ms latency.
  - *Tier 2 (Cloud Multimodal Vision):* Invocations to Groq Vision (`qwen/qwen3.8-27b`) execute neutral prompts that contain zero user category hints, extracting defect taxonomy candidates, visual bounding descriptors, and surface degradation indicators.
- **Text & Vernacular Branch:**
  - Specialized multilingual parsing handles Marathi (`mr`), Hindi (`hi`), and Indian English (`en`).
  - Normalizes colloquial terms (e.g. *खड्डा* / *khadda*, *कचरा कुंडी* / *kachra kundi*, *गटार* / *gatar*, *पाणी गळती* / *paani galati*).
- **Geospatial Branch:**
  - Evaluates coordinate proximity against PCMC Administrative Wards (Wards 1–32) and critical infrastructure corridors (YCM Hospital, Metro corridors, schools, arterial highways).

### 3.3. Stage 3: Evidence Fusion & Contradiction Resolution
- **Location:** `server/src/services/multimodalFusionService.js` (Proposed)
- **Problem Solved:** Prevents situations where citizen text reports "water pipe leaking" while the uploaded photo depicts an overflowing garbage dumpster.
- **Rule:** If visual evidence and text evidence point to disparate macro-categories with high individual confidences, the engine transitions to `CONFLICTING_EVIDENCE`, halts automated department dispatch, and routes the submission to the `Central Triage Desk`.

### 3.4. Stage 4: Decision & Dual-Score Priority Engine
- **Location:** `server/src/services/decisionEngine.js` & `server/src/services/priorityEngine.js` (Proposed)
- Separates physical defect magnitude from administrative scheduling urgency:
  $$\text{Physical Severity } S_{\text{phys}} = f(\text{Defect Depth/Area}, \text{Surface Rupture}, \text{Obstruction Degree}) \in [0, 100] \text{ or null}$$
  $$\text{Operational Priority } P_{\text{ops}} = f(S_{\text{phys}}, L_{\text{risk}}, T_{\text{arterial}}, F_{\text{cluster}}, R_{\text{hist}}) \in [0, 100] \text{ or null}$$
- If $S_{\text{phys}}$ cannot be calculated due to missing or unreadable visual evidence, it is explicitly marked `null`. No synthetic default score is assigned. $P_{\text{ops}}$ also remains `null`, and the complaint enters `MANUAL_REVIEW_REQUIRED` for human priority assessment.

### 3.5. Stage 5: Municipal Routing & Incident Clustering
- **Routing Engine (`server/src/services/routingEngine.js`):**
  - Evaluates geographic point against authoritative GeoJSON ward boundaries.
  - Applies a declarative category-to-department matrix.
  - Unverified boundaries or ambiguous cases route 100% to the **Central Triage Desk**.
- **Incident Clustering (`server/src/services/duplicateIntelligenceService.js`):**
  - Replaces arbitrary 150m linear scans with multi-factor clustering (Hypothesis: $0.40 \cdot \text{GeoDist} + 0.30 \cdot \text{SemanticSim} + 0.20 \cdot \text{VisualSim} + 0.10 \cdot \text{TemporalDecay}$).
  - Operates initially in **recommendation-only mode**, providing suggestions to authority dashboards.
  - Links complaints under parent `Incident` records while preserving distinct citizen tracking IDs and independent dispute windows.

---

## 4. Hardware, Runtime & Cost Budget Bounds

| Resource | Constraint / Limit | Phase 2 Design Adherence |
| :--- | :--- | :--- |
| **Backend Compute** | Render Free / Starter Tier (512 MB - 1 GB RAM) | Persistent Python daemon consumes $\sim 140$ MB RAM. In-process Sharp image resizing bounded to 1 concurrency slot. |
| **Vision Inference Latency** | $< 500$ ms local, $< 4000$ ms cloud | Warm PyTorch MobileNetV3 runs in $\sim 210$ ms. Cloud Groq Vision guarded by a strict 4.5s timeout. |
| **API Costs (Groq Cloud)** | Bounded developer quota | High-confidence local classifications bypass cloud vision; neutral cloud calls invoked only when local model indicates ambiguity or unsupported classes. |
| **Database Capacity** | MongoDB Atlas Free M0 (512 MB storage) | Base64 raw image blobs are stripped from list endpoints via `.select('-imageUrl')`; persistent images stored on CDN or compressed WebP buffers. |

---

## 5. Architectural Quality Attributes & Non-Functional Requirements

1. **Deterministic Traceability:** Every decision outputs a complete `AuditTrail` capturing the exact rule version, model identifiers, input modalities evaluated, and contradiction flags.
2. **Backward Compatibility:** All existing endpoints (`/api/complaints`, `/api/incidents`, `/api/track/:trackingId`) continue returning compatible envelope responses.
3. **Graceful Degradation:** If cloud AI APIs experience outages, the system automatically falls back to local PyTorch vision and the heuristic rule engine without rejecting citizen grievances or throwing HTTP 500 errors.
