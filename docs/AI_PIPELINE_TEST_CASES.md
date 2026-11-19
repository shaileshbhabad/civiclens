# CivicLens AI Pipeline: End-to-End Test Scenarios & Stress Matrix

**Document ID:** `DOCS-AI-TESTS-006`  
**Test Suite:** End-to-End Multimodal Intelligence Verification  
**Coverage:** Normal, Edge, Adversarial, Fault-Tolerant & Multilingual Scenarios

---

## 1. Test Matrix Summary

```mermaid
graph TD
    Suite["CivicLens AI Test Suite"]
    
    T1["Group 1: Normal Ingestion & Routing (TC-01 to TC-04)"]
    T2["Group 2: Conflicting & Biased Evidence (TC-05 to TC-08)"]
    T3["Group 3: Adversarial & Anti-Fraud (TC-09 to TC-12)"]
    T4["Group 4: Geospatial & Boundary Edge Cases (TC-13 to TC-16)"]
    T5["Group 5: System Failures & Network Resilience (TC-17 to TC-20)"]
    T6["Group 6: Resolution Verification & Disputes (TC-21 to TC-24)"]
    
    Suite --> T1
    Suite --> T2
    Suite --> T3
    Suite --> T4
    Suite --> T5
    Suite --> T6
```

---

## 2. Detailed Test Scenarios

### Group 1: Normal Multimodal Ingestion & Autonomous Routing

#### `TC-01`: Clear Pothole on Major Arterial Road
- **Inputs:**
  - `image`: High-contrast photo of 1.2m asphalt pothole with standing water.
  - `description`: "Deep road crater near Sant Tukaram Nagar metro station."
  - `category`: Unspecified / Default (`pothole`).
  - `coordinates`: `[73.8158, 18.6146]` (Metro Station).
- **Expected Execution Trace:**
  1. Sharp normalizes image to $1024 \times 1024$ JPEG (variance $\sigma^2 > 40$).
  2. Local ONNX outputs `pothole` (confidence 0.94).
  3. Groq Vision outputs `asphalt_pothole_cavity` (visual hazard score 85).
  4. Decision Engine: High agreement ($C_{\text{composite}} = 0.93$) $\rightarrow$ `AUTO_DISPATCH`.
  5. Taxonomy maps to **Roads & Infrastructure (Ward Works)**, SLA: 24h.
  6. Priority calculated: Severity (30) + Proximity (20, Metro) + Frequency (8) + Traffic (15, Arterial) + History (3) = **76**.
- **Database Verification:** `Complaint.status == 'submitted'`, `Complaint.priorityScore == 76`, `Incident.department == 'Roads'`.

#### `TC-02`: Overflowing Community Garbage Bin in Residential Lane
- **Inputs:**
  - `image`: Photo of steel dumper bin overflowing with domestic organic waste.
  - `description`: "कचऱ्याची कुंडी भरून वाहत आहे, दुर्गंधी येत आहे" (Marathi).
  - `coordinates`: `[73.8110, 18.6210]` (Kharalwadi).
- **Expected Execution Trace:**
  1. Voice/Text normalizer detects Marathi, translates to "Garbage bin overflowing, bad odor."
  2. Groq Vision outputs `overflowing_community_bin` (visual hazard score 65).
  3. Taxonomy routes to **Solid Waste Management (Health Dept)**, SLA: 12h.
  4. Priority: Severity (23) + Proximity (12) + Frequency (8) + Traffic (5) + History (3) = **51**.

---

### Group 2: Conflicting & Biased Evidence

#### `TC-05`: Citizen Selects "Pothole", but Uploads Photo of Burst Water Pipeline
- **Inputs:**
  - `image`: Clear photo of ruptured water supply pipeline discharging water on road.
  - `description`: "Water leak here."
  - `category`: `pothole` (Citizen clicked wrong button).
  - `coordinates`: `[73.8190, 18.6185]`.
- **Expected Execution Trace:**
  1. Groq Vision prompt is evaluated with **zero prior category bias**.
  2. Vision model outputs `pipeline_burst_high_pressure` with confidence 0.92.
  3. Conflict Comparator detects discrepancy: $C_{\text{citizen}} \ne C_{\text{ai}}$.
  4. Since $P_{\text{ai}} \ge 0.85$, **Autonomous AI Override** triggers.
  5. Category corrected to `water_leak`, subcategory: `pipeline_burst_high_pressure`.
  6. Routed to **Water Supply & Pumping Dept** (Emergency 4h SLA).

#### `TC-06`: Ambiguous Photo (Dark Street Scene with Distant Illumination)
- **Inputs:**
  - `image`: Extremely dark photo (average brightness $< 12$).
  - `description`: "Lights not working."
  - `coordinates`: `[73.8230, 18.6280]`.
- **Expected Execution Trace:**
  1. Image normalizer flags low brightness.
  2. Vision confidence is low ($P_{\text{ai}} = 0.45$).
  3. Decision Engine: Composite confidence in tier $[0.40, 0.60)$ $\rightarrow$ `PROBABLE_WITH_FLAG`.
  4. Dispatched to **Electrical Engineering Dept** with `supervisorAuditRequired: true`.

---

### Group 3: Adversarial & Anti-Fraud Scenarios

#### `TC-09`: Non-Civic Photograph (Selfie / Living Room Interior)
- **Inputs:**
  - `image`: Indoor photo of a sofa and television.
  - `description`: "Fix this pothole."
  - `coordinates`: `[73.8159, 18.6231]`.
- **Expected Execution Trace:**
  1. Local ONNX model predicts `non_pothole` / `non_garbage` (confidence 0.98).
  2. Groq Vision confirms `defectDetected: false`, `category: 'none'`.
  3. Decision Engine classifies as `NON_CIVIC_SUBMISSION`.
  4. Complaint is set to `status: 'rejected'` with human-readable explanation: *"Visual AI Inspection: No outdoor municipal civic defect detected in the uploaded photograph."*
  5. Ticket is NOT forwarded to municipal departments.

#### `TC-10`: Solid Black Screen / Blank Canvas
- **Inputs:**
  - `image`: Completely black JPG ($0 \times 0 \times 0$ RGB).
- **Expected Execution Trace:**
  1. Client-side canvas check and Sharp server preprocessor detect variance $\sigma^2 = 0$.
  2. Request rejected at input validation stage before calling paid AI APIs: HTTP 400 Bad Request: *"Invalid image payload: image lacks sufficient visual contrast."*

---

### Group 4: Geospatial & Boundary Edge Cases

#### `TC-13`: Two Distinct Potholes Located 90 Meters Apart on Same Street
- **Inputs:**
  - Complaint 1: Pothole at coordinate A `[73.8150, 18.6230]`.
  - Complaint 2: Pothole at coordinate B `[73.8158, 18.6232]` (distance = 88 meters).
- **Expected Execution Trace:**
  1. Complaint 1 creates Incident Root `INC-001`.
  2. Complaint 2 queries MongoDB 2dsphere with safe threshold $\le 80\text{ meters}$.
  3. Distance (88m) exceeds safe 80m threshold.
  4. **System does NOT merge.** Complaint 2 creates distinct Incident Root `INC-002`.
  5. Resolving Incident 1 later leaves Incident 2 untouched and open.

#### `TC-14`: Out-of-Jurisdiction Report (Central Pune / PMC)
- **Inputs:**
  - `coordinates`: `[73.8567, 18.5204]` (Shivajinagar, Pune Municipal Corporation).
- **Expected Execution Trace:**
  1. Geographic boundary validator detects coordinates fall outside PCMC bounding polygon.
  2. System flags: `geographicStatus: 'JURISDICTION_REFERRED_PMC'`.
  3. Status set to `referred_pmc`, citizen displayed jurisdictional guidance.

---

### Group 5: System Failures & Network Resilience

#### `TC-17`: Groq Cloud API Rate Limit (HTTP 429) / Outage
- **Inputs:**
  - Complaint submitted while Groq API is unreachable or timing out.
- **Expected Execution Trace:**
  1. Groq SDK invocation hits 3,500ms timeout guard.
  2. Pipeline catches error gracefully; invokes **Local ONNX runtime in-process**.
  3. Local ONNX verifies pothole defect in $< 25\text{ ms}$.
  4. Rule-based heuristic fills auxiliary features.
  5. Ticket is successfully created as `status: 'submitted'` (Zero dropped citizen reports).

---

### Group 6: Resolution Verification & Disputes

#### `TC-21`: Genuine Pothole Bituminous Resurfacing Proof
- **Inputs:**
  - `beforeImage`: Jagged asphalt cavity.
  - `afterImage`: Fresh, steam-compacted bituminous patch matching roadside kerb and building background.
- **Expected Execution Trace:**
  1. Both images passed to multimodal vision model.
  2. Vision comparator verifies: `landmarkAlignment: 0.94`, `defectEliminated: true`, `repairQuality: 'A+'`.
  3. Resolution score: **95%** $\rightarrow$ `SITE_AND_REPAIR_CONFIRMED`.
  4. Complaint marked `status: 'resolved'`, 48-Hour Citizen Dispute Window opens.

#### `TC-22`: Contractor Submits Reused / Fake Resolution Photo
- **Inputs:**
  - `beforeImage`: Overflowing garbage pile in Ward 20.
  - `afterImage`: Downloaded stock photo of a clean Swiss highway.
- **Expected Execution Trace:**
  1. Dual-image vision comparator detects zero architectural alignment (`landmarkAlignment: 0.12`).
  2. Verification outcome: `SUSPECTED_FRAUDULENT_PROOF`.
  3. System blocks ticket closure, sets `incident.status = 'in_progress'`, and alerts PCMC Ward Vigilance Officer.
