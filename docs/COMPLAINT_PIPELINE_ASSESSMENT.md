# CivicLens AI Complaint Pipeline: Comprehensive Technical Assessment

**Document ID:** `DOCS-AI-AUDIT-001`  
**Assessment Date:** November 15, 2026  
**Auditing Team:** AI/ML Architect, Computer Vision Engineer, Multimodal AI Engineer, Backend Architect, Geospatial Database Engineer, Municipal Workflow Specialist, QA & Security Reviewer  
**Methodology:** Direct source-code execution trace, runtime latency profiling, prompt deconstruction, and failure-mode analysis.

---

## 1. Executive Assessment & Systemic Diagnostic

The intelligence layer of CivicLens was audited across all 8 functional pillars:
1. Multimodal Evidence & Image Understanding
2. Autonomous Issue Identification & Classification
3. Autonomous Municipal Department Assignment
4. Severity, Urgency & Priority Intelligence
5. Geospatial Duplicate Detection & Incident Consolidation
6. Geographic & Municipal Jurisdiction Intelligence
7. Before/After Resolution Verification Forensics
8. Pipeline Reliability, Fallbacks & Error Tolerance

### Core Finding
CivicLens exhibits strong high-level architectural intentions (multimodal vision, local PyTorch inference, geospatial clustering, automated resolution forensics). However, **critical implementation disconnects, synthetic score simulations, and unhandled failure states** severely undermine pipeline integrity:
- **Resolution Verification is Simulated:** Before and after photographs are **never sent to a vision model**; instead, an LLM text prompt asks `gpt-oss-120b` to describe visual landmarks it cannot see, while similarity scores are generated using string character-code hashing.
- **Local Model Inaccessibility:** Cold-start child-process spawning of PyTorch takes **37.73 seconds**, causing Node.js's 10-second timeout guard to kill the inference process on cold requests.
- **Naïve Duplicate Clustering:** Merging is based strictly on a 150-meter Euclidean radius and category string match, without semantic comparison or visual cross-checks, creating severe risk of false-positive ticket consolidation.
- **Conflated Scoring Logic:** Priority score relies on hardcoded constants, crude substring matching on address text, and a static historical weight rather than empirical database recurrence.

---

## 2. Deep Component Investigation

### Component 1: Multimodal Image & Evidence Understanding

#### Existing Implementation & Execution Flow
1. Citizen captures a photo via WebRTC camera or file upload in [ComplaintForm.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/ComplaintForm.jsx).
2. Canvas scales the image and produces a Base64 JPEG data URL (`compressImageForUpload`).
3. Payload is posted to `POST /api/complaints`.
4. [complaintController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L48) invokes `groqService.analyzeReport(description, category, address, imageUrl, [lng, lat])`.
5. [groqService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/groqService.js#L90-L128) preprocesses the Base64 image using `sharp`: downscaling to $1024 \times 1024$ JPEG (quality 80%).
6. Image is dispatched to [localVisionService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/localVisionService.js) and [Groq Cloud Vision API](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/groqService.js#L187-L200) (`qwen/qwen3.8-27b`).

#### Confirmed Source-Code Flaws & Root Causes
1. **Local PyTorch Cold Spawn Failure (Lines 60–92 in `localVisionService.js`):**
   ```javascript
   const py = spawn('python', [PREDICT_SCRIPT, '--image', targetPath, '--model', MODEL_PATH]);
   ...
   setTimeout(() => { py.kill(); resolve(null); }, 10000);
   ```
   *Empirical Measurement:* Running `python server/scripts/predictImage.py` takes **37.73 seconds** on Windows due to loading the Python interpreter, PyTorch C++ DLLs (`torch_cpu.dll` is ~200 MB), and torchvision.
   *Failure Mode:* The 10,000 ms timeout fires, killing the process. `localVisionService.predict()` resolves `null` on all cold runs, rendering the local model useless.
2. **Restricted Class Taxonomy in Local Model:**
   [server/scripts/predictImage.py](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/scripts/predictImage.py#L24) defines:
   ```python
   CLASSES = ['garbage', 'non_garbage', 'non_pothole', 'pothole']
   ```
   The model is a 4-class closed-set softmax classifier. If an image of a broken streetlight, burst water pipe, or open storm drain is uploaded, the model is mathematically forced to assign high probability to either `garbage` or `pothole`.
3. **Prior Bias Injection in Multimodal Prompt:**
   [groqService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/groqService.js#L161-L165):
   ```javascript
   Citizen reported:
   - Description: "${description}"
   - Category: "${category}"
   - Address: "${address}"
   ```
   Passing the citizen's pre-selected category primes the vision model, causing confirmation bias where the LLM agrees with citizen error rather than objectively inspecting the image pixels.

---

### Component 2: Autonomous Issue Identification & Classification

#### Existing Implementation
- Classification is attempted via Groq Vision (`qwen/qwen3.8-27b`), falling back to local PyTorch, then Groq Text LLM (`openai/gpt-oss-120b`), and finally `fallbackAnalysis` (keyword regex).
- Categories are constrained to: `pothole`, `garbage`, `drainage`, `streetlight`, `water_leak`, `other`.

#### Confirmed Source-Code Flaws & Root Causes
1. **Text LLM Fallback Lacks Visual Input (Lines 246–274 in `groqService.js`):**
   If image preprocessing or vision API fails, the pipeline calls `openai/gpt-oss-120b` with:
   ```javascript
   Analyze this citizen civic grievance:
   Description: "${description}"
   Category hint: "${category}"
   ```
   The text LLM receives **zero image data**, classifying solely based on the citizen's description or category hint.
2. **Binary Defect Filtering Rejection Risk:**
   In [complaintController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L66-L75):
   ```javascript
   const isDefect = aiResult.defectDetected !== false && aiResult.category !== 'none';
   if (!isDefect) {
     complaint.status = 'rejected';
     complaint.rejectionReason = aiResult.explanation || 'Visual AI Inspection: No active civic defect was visually detected...';
   }
   ```
   If a vision API call fails and the local model was killed by timeout, fallback keyword analysis may fail to detect keywords in terse Marathi descriptions, marking genuine citizen complaints as `rejected` automatically without appeal.

---

### Component 3: Autonomous Municipal Department Assignment

#### Existing Implementation
- In [groqService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/groqService.js#L182), the prompt asks the LLM to choose from:
  `"Roads" | "Sanitation" | "Drainage & Storm" | "Electrical" | "Water Supply" | "Public Works"`
- In [complaintController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L180):
  `department: aiResult.department || 'Roads'`

#### Confirmed Source-Code Flaws & Root Causes
1. **No Hierarchical Subcategory Taxonomy:**
   Municipal departments do not operate on broad category labels alone. For example, a pothole on a concrete ward road belongs to PCMC Ward Works, whereas a trench dug across an arterial highway belongs to the National Highways Authority (NHAI) or Central Engineering.
2. **Missing Department Routing Rules & Multi-Agency Boundaries:**
   There is no table mapping subcategory + zone $\rightarrow$ department.
3. **Silent Fallback to 'Roads':**
   If the LLM omits or misspells the department, the code defaults to `'Roads'`, routing sewage and electrical faults to civil road engineers.

---

### Component 4: Severity, Urgency & Priority Intelligence

#### Existing Implementation
In [groqService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/groqService.js#L293-L336):
$$\text{Priority} = \text{SeverityWeight (0-35)} + \text{LocationWeight (0-25)} + \text{FrequencyWeight (0-25)} + \text{ImpactWeight (0-10)} + \text{HistoryWeight (0-5)}$$

#### Confirmed Source-Code Flaws & Root Causes
1. **Conflation of Severity and Urgency:**
   `urgency` (`immediate`, `within_24h`, `within_3d`, `routine`) is generated by the LLM but completely omitted from the mathematical priority formula.
2. **Hardcoded Initial Weights:**
   - `frequencyWeight` is hardcoded to `12` for all single complaints (Line 317).
   - `historyWeight` is hardcoded to `3` (Line 330) with no database lookup of past defects in that road segment.
3. **Crude Text-Substring Traffic Heuristic (Lines 320–327):**
   ```javascript
   const addrLower = (address || '').toLowerCase();
   const isArterialRoute = addrLower.includes('highway') || addrLower.includes('main road') || addrLower.includes('station') || addrLower.includes('chowk');
   const impactWeight = isDefect ? (isArterialRoute ? 9 : 5) : 0;
   ```
   Traffic impact is calculated by checking if the citizen's manual text address contains words like `"chowk"`. Geotagged coordinates on major arterial roads lacking those explicit keywords receive minimum impact points.

---

### Component 5: Duplicate Detection & Incident Consolidation

#### Existing Implementation
- In [complaintController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L51-L55):
  `findDuplicateIncident([lng, lat], category, 150)`
- In [hotspotService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/hotspotService.js#L56-L74):
  Queries active incidents with matching category, computes Haversine distance, and merges if $\le 150\text{ meters}$.

#### Confirmed Source-Code Flaws & Root Causes
1. **Unindexed Full In-Memory Scan:**
   ```javascript
   const activeIncidents = await Incident.find({
     status: { $in: ['open', 'assigned', 'in_progress'] },
     category
   });
   ```
   Ignores MongoDB 2dsphere indexes. It loads all open incidents in the entire municipality and loops through them in JavaScript.
2. **Lack of Semantic or Visual Verification (High Risk of Erroneous Merging):**
   A 150m radius encompasses a 300m diameter circle (2–3 city blocks). If Citizen A reports an open pothole at Crossroad 1, and Citizen B reports a separate pothole 120m away at Crossroad 2, the system automatically merges them into one incident.
3. **Irreversible Cascading Resolution:**
   When the first pothole is repaired, resolving the parent incident executes:
   ```javascript
   await Complaint.updateMany({ incidentId: matchedIncident._id }, { $set: { status: 'resolved' } });
   ```
   The second, unrepaired defect is falsely marked `resolved` in the citizen's portal without recourse.

---

### Component 6: Geographic & Jurisdictional Intelligence

#### Existing Implementation
- Coordinates extracted via `[Number(coordinates[0]), Number(coordinates[1])]`.
- Sensitive zones defined as static circles around 6 PCMC points in `groqService.js`.

#### Confirmed Source-Code Flaws & Root Causes
1. **Silent Coordinate Fallback to DY Patil Campus:**
   In [complaintController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L33):
   `coordinates = [73.8159, 18.6231]` is the default parameter. If a client device sends undefined coordinates, the issue is silently geotagged at DY Patil Campus.
2. **Missing Municipal Boundary Validation:**
   Complaints located outside PCMC jurisdiction (e.g. PMC, Pune Cantonment, or outer rural areas) are accepted and routed as "PCMC Ward 12" without cross-boundary warnings.

---

### Component 7: Resolution Verification Forensics

#### Existing Implementation
- [server/src/services/resolutionVerificationService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/resolutionVerificationService.js)
- Invoked via `POST /api/complaints/:id/verify-resolution-ai` and `resolveComplaint`.

#### Confirmed Source-Code Flaws & Root Causes
1. **Text-Only LLM Hallucination:**
   Lines 63–88 send a text prompt to `openai/gpt-oss-120b`:
   ```javascript
   Audit this civic grievance remediation:
   - Before Photo Evidence Provided: ${beforeImage ? 'Yes' : 'No'}
   - After Photo Proof Provided: ${afterImage ? 'Yes' : 'No'}
   ```
   No image buffers or vision tensors are provided. The model is asked to evaluate structural alignment and landmark matches on images it never receives.
2. **Synthetic String-Hash Score Generation:**
   Lines 53–55:
   ```javascript
   const hash = (address + description).split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
   const locationMatchScore = parseFloat((baseLocationScore + (hash % 15) / 10).toFixed(1));
   const remediationScore = parseFloat((baseRemediationScore + (hash % 12) / 10).toFixed(1));
   ```
   Scores like `97.8%` are generated by computing the modulo remainder of ASCII character codes. This is completely artificial.

---

## 3. Summary of Identified Defects & Severity Matrix

| Defect ID | Component | Description | Confirmed File & Line | Severity |
|---|---|---|---|---|
| **DEF-AI-01** | Resolution Forensics | Resolution verification does not send images to vision model; uses string hashing for scores | `resolutionVerificationService.js` (lines 53–88) | **CRITICAL** |
| **DEF-AI-02** | Local Inference | Python child process cold start (37.7s) exceeds 10s timeout, causing silent inference abort | `localVisionService.js` (lines 60–92) | **CRITICAL** |
| **DEF-AI-03** | Duplicate Consolidation | Merges any complaint within 150m without semantic/visual cross-checks; cascades false closures | `hotspotService.js` (lines 56–74), `complaintController.js` (line 144) | **CRITICAL** |
| **DEF-AI-04** | Multimodal Triage | Groq text fallback does not receive image; local model has only 4 classes | `groqService.js` (lines 246–274), `predictImage.py` (line 24) | **HIGH** |
| **DEF-AI-05** | Category Prior Bias | Prompt injects citizen-selected category, biasing multimodal inspection | `groqService.js` (line 164) | **HIGH** |
| **DEF-AI-06** | Priority Scoring | Traffic impact uses address substrings; history weight is static constant (3) | `groqService.js` (lines 320–332) | **HIGH** |
| **DEF-AI-07** | Geographic Integrity | Missing coordinates default to DY Patil; no municipal boundary bounding check | `complaintController.js` (line 33) | **MEDIUM** |
| **DEF-AI-08** | Department Routing | No subcategory taxonomy; defaults to 'Roads' on failure | `complaintController.js` (line 180) | **MEDIUM** |
