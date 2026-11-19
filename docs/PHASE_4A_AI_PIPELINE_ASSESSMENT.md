# CivicLens — Stage 4A: Read-Only AI Pipeline Assessment Report

**Document:** `docs/PHASE_4A_AI_PIPELINE_ASSESSMENT.md`  
**Date:** November 17, 2026  
**Auditor / Reviewer:** Senior AI/ML Systems Engineer & QA Architect  
**Platform Scope:** CivicLens — AI-Powered Municipal Grievance Intelligence & Real-Time Redressal Platform  
**Target Municipality:** Pimpri-Chinchwad Municipal Corporation (PCMC Ward 20, Sant Tukaram Nagar)  
**Assessment Type:** STRICTLY READ-ONLY Architectural, Mathematical & Pipeline Review  
**Status:** Complete  

---

## Executive Summary

CivicLens has implemented a multi-stage grievance triage pipeline comprising client-side quality screening, multilingual speech translation, independent multimodal feature extraction (Groq Qwen 27B VLM and local PyTorch MobileNetV3), vernacular NLP parsing (Groq Llama 3.3 70B), deterministic late-fusion, a mathematical physical severity engine ($S_{phys}$), a five-factor operational priority engine ($P_{ops}$), candidate duplicate clustering, and a five-condition municipal dispatch gate.

This read-only audit traced the complete data flow from citizen submission to database persistence and dashboard visualization. The audit identified five major AI accuracy and decision-quality issues in the current codebase:
1. **Local Vision Fallback False Absence Defect:** When Cloud VLM is unavailable, the local 4-class MobileNetV3 model misinterprets non-pothole/non-garbage civic issues (e.g., streetlights, drainage, water bursts) as `defectDetected: false`, wrongly discarding legitimate civic complaints.
2. **Controller and Mongoose Score & Severity Fabrication:** Despite rigorous zero-fabrication contracts in Phase 2C, the complaint controller and Mongoose models default missing/incomplete priority scores to `50`, severity to `'medium'`, and urgency to `'within_24h'`.
3. **Frontend Uncertainty Masking & Default Fallbacks:** The citizen tracking interface substitutes missing AI confidence with `94%`, missing priority with `85/100`, and missing local model confidence with `90%`, presenting false certainty to users.
4. **Uncalibrated VLM Confidence & Subjective Scale Driving Physical Severity:** Cloud VLM self-reported confidence tokens ($\in [0.0, 1.0]$) and subjective scale adjectives (`"SEVERE"`, `"MODERATE"`) are uncalibrated yet drive up to 40% of the physical severity score.
5. **Voice Processing Hardcoded Pothole Fallback:** On API errors or empty transcripts, the voice endpoint silently defaults to `category: 'pothole'`, biasing Marathi/Hindi voice submissions toward the Roads department.

---

## 1. End-to-End AI Pipeline Request Flow

```
[Citizen Browser: React 19]
  │
  ├── 1. Voice Input (Optional): Web Speech API -> spokenText
  │      └── POST /api/complaints/voice-process
  │             └── groqService.processVoiceTranscript() [Groq Llama 3.3 70B]
  │                    └── Returns { translatedEnglish, category }
  │
  ├── 2. Image Upload: <input type="file"> / Camera
  │      └── analyzeImageQuality() [Sharp / Canvas client heuristic]
  │             └── Returns { isUsable, blurScore, brightness }
  │
  └── 3. Form Submission: POST /api/complaints
         [Payload: { description, category, address, ward, coordinates, imageUrl }]
         │
         ▼
[Express Server: Node.js 24 ESM]
  └── complaintController.createComplaint()
         │
         ├── Step A: Input validation & payload size guards (image format, bounds)
         │
         ├── Step B: Multimodal Pipeline Invocation
         │      └── groqService.analyzeReport()
         │             └── multimodalPipeline.process({ description, imageUrl, coordinates })
         │                    │
         │                    ├── Concurrent Feature Extraction (Promise.allSettled)
         │                    │     ├── visualExtractor.extract(imageUrl)
         │                    │     │      ├── sharp.assessQuality(buffer) [Laplacian blur, brightness]
         │                    │     │      ├── localVisionService.predict() [PyTorch MobileNetV3 IPC]
         │                    │     │      └── Groq Cloud VLM [qwen/qwen3.8-27b]
         │                    │     │
         │                    │     └── textExtractor.extract(description)
         │                    │            ├── detectLanguage() [Marathi/Hindi/Devanagari regex]
         │                    │            ├── matchLexicalKeywords() [23-class bilingual dictionary]
         │                    │            ├── assessUrgencyContext() [Temporal & negation regex]
         │                    │            └── Groq Cloud NLP [llama-3.3-70b-versatile]
         │                    │
         │                    ├── Evidence Construction: EvidenceRepresentationBuilder.build()
         │                    │
         │                    ├── Late Fusion Classification: LateFusionEngine.fuse()
         │                    │      ├── Agreement matrix (CONFIRMED, MACRO_AGREEMENT_UNRESOLVED,
         │                    │      │                    CONFLICTING, PROVISIONAL, UNSUPPORTED)
         │                    │      └── Multiple defect & life-safety elevation
         │                    │
         │                    ├── Deterministic Physical Severity: PhysicalSeverityEngine.evaluate()
         │                    │      └── S_phys = min(100, D_dim + M_mat + H_haz + E_bio)
         │                    │      └── Strict null propagation if any applicable factor is UNAVAILABLE
         │                    │
         │                    ├── Municipal Routing: municipalRoutingService.route()
         │                    │      └── 5-Condition Automated Dispatch Gate
         │                    │      └── Holds unverified tickets at Central Triage Desk
         │                    │
         │                    └── Operational Priority: OperationalPriorityEngine.evaluate()
         │                           └── P_ops synthesis (Severity, Locality, Traffic, Frequency, Recurrence)
         │                           └── Returns score: null when official GIS layers are offline
         │
         ├── Step C: Candidate Duplicate Intelligence
         │      └── duplicateDetectionService.findBestCandidateMatch()
         │             └── Geospatial distance, category compatibility, visual feature similarity
         │             └── Anti-merge safety: isMerged: false, creates linked incident reference
         │
         ├── Step D: Persistence to MongoDB
         │      ├── new Complaint({...})
         │      └── new Incident({...})
         │
         ▼
[Frontend Visualization & Tracking]
  ├── TrackComplaint.jsx (Citizen view: tracking ID, status, AI diagnostics, dispute window)
  ├── AdminDashboard.jsx & AdminIncidents.jsx (Admin queue: sorted by priorityScore)
  └── AuthorityDashboard.jsx (Officer department queue: filtered by department)
```

---

## 2. Model Responsibilities and Technical Limitations

### 2.1 Groq Cloud Multimodal Vision (`qwen/qwen3.8-27b`)
- **Primary File:** [server/src/services/evidence/visualExtractor.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/evidence/visualExtractor.js#L266-L373)
- **Model Parameters:** `temperature: 0.1`, `response_format: { type: "json_object" }`, timeout: `7500ms`.
- **Responsibilities:**
  - Independent visual inspection without prior text or citizen category hints.
  - Zero-shot classification into 23 canonical subcategories (`ROAD-POTH`, `SANI-GARB`, `DRAIN-BLCK`, etc.).
  - Extraction of 2–4 physical surface materials and scene objects.
  - Identification of visible acute physical hazards (open manhole cavity, exposed live wire).
  - Assessment of physical scale (`"MINOR"`, `"MODERATE"`, `"SEVERE"`).
- **Observed Limitations:**
  - **Uncalibrated Confidence:** The model outputs a subjective floating-point token for `"confidence"`. These self-reported confidences cluster between $0.85$ and $0.98$ regardless of defect ambiguity.
  - **Forced Categorization Bias:** When presented with ambiguous outdoor imagery (e.g., uneven paving stones, tire tracks on mud), the model is biased by the prompt's canonical subcategory list and frequently forces an unclassifiable scene into `ROAD-POTH` or `SANI-GARB`.
  - **Cloud Dependency:** During network latency spikes, the 7.5s abort timeout triggers, forcing fallback to local vision.

### 2.2 Local PyTorch Worker (`mobilenet_v3_small` / `civiclens_model.pt`)
- **Primary Files:** [server/scripts/visionWorker.py](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/scripts/visionWorker.py), [server/src/services/localVisionService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/localVisionService.js)
- **Architecture:** Lightweight MobileNetV3 Small (input size $224 \times 224$), persistent warm background worker communicating over stdin/stdout JSON lines.
- **Trained Classes:** Exactly 4 classes: `['garbage', 'non_garbage', 'non_pothole', 'pothole']`.
- **Validation Accuracy Reported:** $91.66\%$.
- **Responsibilities:** Fast edge screening (<300ms) to detect potholes or garbage and serve as an offline backup.
- **Observed Limitations:**
  - **Severe Domain Boundary Gap:** The model knows *only* potholes and garbage. It is completely blind to the other 22 canonical classes (drainage, streetlights, water leaks, public trees, buildings, signage).
  - **4-Way Softmax Competition:** Computing softmax across `['garbage', 'non_garbage', 'non_pothole', 'pothole']` forces mutually exclusive probability distributions across non-exclusive concepts. A clean street is simultaneously `non_garbage` and `non_pothole`, causing them to compete for probability mass.
  - **Local Result Discarded in Normal Operations:** In [visualExtractor.js:376](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/evidence/visualExtractor.js#L376), `localClassifier` is executed on *every* request, but its output is completely discarded whenever Cloud VLM returns successfully.

### 2.3 Groq Cloud NLP (`llama-3.3-70b-versatile`)
- **Primary File:** [server/src/services/evidence/textExtractor.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/evidence/textExtractor.js#L424-L494)
- **Model Parameters:** `temperature: 0.1`, `response_format: { type: "json_object" }`, timeout: `6000ms`.
- **Responsibilities:** Semantic parsing of citizen descriptions in Marathi, Hindi, English, and Romanized Marathi (`khadda`, `gatar`). Identifies urgency cues, landmark mentions, and defect classification.
- **Observed Limitations:**
  - **Vulnerability to Citizen Exaggeration:** Citizens often use emotional language ("very dangerous", "life threatening") for minor inconveniences. The prompt lacks strict semantic grounding rules to down-weight hyperbole unless corroborating physical defect descriptions are present.
  - **Voice Endpoint Default:** In [groqService.js:561, 603](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/groqService.js#L561), any error in speech processing defaults to `category: 'pothole'`.

---

## 3. Top Five Observed Problems (Ranked by Consequence)

### Problem 1 (Rank 1 — Highest Consequence): Local MobileNetV3 Blindness Causes False Defect Absence in Offline Fallback

- **Severity Level:** CRITICAL (Silent False-Negative / Data Loss)
- **Code Evidence:**
  - [server/scripts/visionWorker.py:20, 155](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/scripts/visionWorker.py#L20):
    ```python
    CLASSES = ['garbage', 'non_garbage', 'non_pothole', 'pothole']
    ...
    is_defect = predicted_class in ['pothole', 'garbage'] and confidence >= 0.55
    category = predicted_class if is_defect else "none"
    ```
  - [server/src/services/evidence/visualExtractor.js:386-390](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/evidence/visualExtractor.js#L386-L390):
    ```javascript
    } else if (localClassifier.predictedClass === 'non_pothole' || localClassifier.predictedClass === 'non_garbage') {
      // Negative screen: Never convert non_pothole or non_garbage into an alternative civic issue!
      defectDetected = false;
      primarySubcategory = 'UNKN-GENR';
      candidateSubcategories = [];
    }
    ```
  - [server/src/services/evidence/multimodalPipeline.js:164](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/evidence/multimodalPipeline.js#L164):
    ```javascript
    defectDetected: visualEvidence.defectDetected !== false && textualEvidence.civicDefectMentioned !== false,
    ```
  - [server/src/services/evidence/lateFusionEngine.js:82-93](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/evidence/lateFusionEngine.js#L82-L93):
    ```javascript
    else if (
      hasVisual && hasText &&
      (visualEvidence.defectDetected === false || visSubcat === 'UNKN-GENR') &&
      (textualEvidence.civicDefectMentioned === false || txtSubcat === 'UNKN-GENR')
    ) {
      decisionState = 'UNSUPPORTED_CATEGORY';
    ```

- **Failure Scenario:**
  1. A citizen submits a photograph of an open electrical feeder pillar with exposed sparking wires (`ELEC-WIRE`) or a collapsed sewer line (`DRAIN-SEWG`).
  2. Cloud VLM fails due to API rate limiting or network timeout.
  3. The local MobileNetV3 worker executes. Because the image contains electrical wires (neither a pothole nor garbage), the model predicts `non_pothole` with 0.82 confidence.
  4. `visualExtractor.js:388` marks `defectDetected = false` and `primarySubcategory = 'UNKN-GENR'`.
  5. The pipeline interprets this as affirmative visual proof that *no civic defect exists* in the photograph.
  6. The ticket's visual evidence is marked as `defectDetected: false`, conflicting with citizen text and suppressing automated hazard alerts.

- **User & System Impact:**
  Legitimate civic grievances in Electrical, Water Supply, and Drainage departments are rejected or downgraded as "no defect detected" whenever Cloud VLM is unreachable.

- **Recommended Narrow Correction:**
  In `visualExtractor.js`, if Cloud VLM is unavailable and `localClassifier` predicts `non_pothole` or `non_garbage`, do **not** set `defectDetected = false`. Instead, recognize that MobileNetV3 has a restricted domain and set:
  ```javascript
  defectDetected = null; // Unassessed for non-pothole/non-garbage categories
  primarySubcategory = 'UNKN-GENR';
  ```
  This prevents the local model's lack of category support from being misinterpreted as visual proof of defect absence.

---

### Problem 2 (Rank 2): Score & Severity Fabrication via Default Values in Controller and Mongoose Models

- **Severity Level:** HIGH (Integrity Violation of Zero-Fabrication Contract)
- **Code Evidence:**
  - [server/src/controllers/complaintController.js:244-249](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L244-L249):
    ```javascript
    severity: (aiResult.severity && ['critical', 'high', 'medium', 'low'].includes(aiResult.severity))
      ? aiResult.severity
      : 'medium',
    urgency: (aiResult.urgency && ['immediate', 'within_24h', 'within_3d', 'routine'].includes(aiResult.urgency))
      ? aiResult.urgency
      : 'within_24h',
    ```
  - [server/src/controllers/complaintController.js:361](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L361):
    ```javascript
    priorityScore: aiResult.priorityScore || aiResult.provisionalPriorityScore || 50,
    ```
  - [server/src/controllers/complaintController.js:365-371](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L365-L371):
    ```javascript
    priorityFactors: aiResult.priorityFactors || {
      severityWeight: 20,
      locationWeight: 15,
      frequencyWeight: 12,
      impactWeight: 5,
      historyWeight: 3
    },
    ```
  - [server/src/models/Incident.js:19, 29, 45-50](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/models/Incident.js#L19-L50):
    ```javascript
    severity: { type: String, enum: ['critical', 'high', 'medium', 'low'], default: 'medium' },
    priorityScore: { type: Number, default: 50 },
    priorityFactors: {
      severityWeight: { type: Number, default: 25 },
      locationWeight: { type: Number, default: 20 },
      ...
    }
    ```

- **Failure Scenario:**
  1. A citizen submits a complaint without an image.
  2. `PhysicalSeverityEngine` strictly returns `score: null` and `derivedLegacySeverity: null` (Contract 2.3.4 invariant: no fabrication on missing imagery).
  3. `OperationalPriorityEngine` strictly returns `score: null` and `status: 'UNAVAILABLE_INCOMPLETE_FACTORS'` (because official PCMC GIS layers are offline).
  4. In `complaintController.js:361`, `aiResult.priorityScore` is `null`. The controller executes `null || null || 50`, assigning a priority score of **50**.
  5. The controller assigns `severity: 'medium'` and fabricates a breakdown: `severityWeight: 20, locationWeight: 15, frequencyWeight: 12, impactWeight: 5, historyWeight: 3`.
  6. The `Incident` is saved to MongoDB with `priorityScore: 50` and displayed in the Admin Dashboard sorted alongside real complaints.

- **User & System Impact:**
  Municipal officers see complaints sorted by a fabricated priority of 50 and labeled as "Medium Severity" with plausible factor weights, completely obscuring the fact that the complaint was never evaluated due to missing GIS data.

- **Recommended Narrow Correction:**
  1. Update `server/src/models/Incident.js` and `server/src/models/Complaint.js` to permit `null` for `priorityScore`, `severity`, and `priorityFactors`.
  2. In `complaintController.js`, remove the fallback defaults `|| 50` and `|| 'medium'`:
     ```javascript
     priorityScore: aiResult.priorityScore ?? null,
     severity: aiResult.severity ?? null,
     ```
  3. When priority is `null`, display "UNASSESSED / PENDING TRIAGE" in municipal feeds.

---

### Problem 3 (Rank 3): Frontend Display Inversion & Misleading Certainty Placeholders

- **Severity Level:** HIGH (User Deception & Compliance Risk)
- **Code Evidence:**
  - [client/src/pages/citizen/TrackComplaint.jsx:414-416](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/TrackComplaint.jsx#L414-L416):
    ```jsx
    const confidencePercent = complaint?.ai_analysis?.confidence
      ? Math.round(complaint.ai_analysis.confidence * 100)
      : 94; // Fabricated default: 94%
    ```
  - [client/src/pages/citizen/TrackComplaint.jsx:704](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/TrackComplaint.jsx#L704):
    ```jsx
    Municipal Priority: <strong>{complaint.incidentId?.priorityScore || complaint.ai_analysis?.priorityScore || 85}/100</strong>
    ```
  - [client/src/pages/citizen/TrackComplaint.jsx:911](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/TrackComplaint.jsx#L911):
    ```jsx
    <span>MobileNetV3 ({Math.round((complaint.ai_analysis.localModel.confidence || 0.9) * 100)}%)</span>
    ```
  - [client/src/pages/citizen/TrackComplaint.jsx:915](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/TrackComplaint.jsx#L915):
    ```jsx
    <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
      Automated Verification
    </span>
    ```
  - [client/src/pages/citizen/TrackComplaint.jsx:1000-1016](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/TrackComplaint.jsx#L1000-L1016):
    ```jsx
    <span>{complaint.ai_analysis.priorityFactors.severityWeight || 25}/35</span>
    <span>{complaint.ai_analysis.priorityFactors.locationWeight || 20}/25</span>
    <span>{complaint.ai_analysis.priorityFactors.frequencyWeight || 15}/20</span>
    <span>{complaint.ai_analysis.priorityFactors.impactWeight || 10}/15</span>
    <span>{complaint.ai_analysis.priorityFactors.historyWeight || 3}/5</span>
    ```

- **Failure Scenario:**
  1. A citizen submits a grievance where AI confidence could not be established (e.g., text only or uncalibrated image).
  2. The tracking page renders:
     - "MobileNetV3 (90%)"
     - "Confidence: 94%"
     - "Municipal Priority: 85/100"
     - "Automated Verification"
  3. The citizen assumes municipal AI verified the defect with 94% precision, even if the image was corrupt or rejected.

- **User & System Impact:**
  Completely misleads citizens regarding AI certainty. Violates municipal transparency standards and creates false expectations for service turnaround.

- **Recommended Narrow Correction:**
  In `TrackComplaint.jsx`, remove hardcoded numerical fallback defaults:
  ```jsx
  const confidencePercent = complaint?.ai_analysis?.confidence != null
    ? Math.round(complaint.ai_analysis.confidence * 100)
    : null;
  ```
  Render "Pending Assessment" or "Uncalibrated" when values are `null`. Only display the "Automated Verification" badge when `complaint.decisionState === 'CONFIRMED'`.

---

### Problem 4 (Rank 4): Uncalibrated VLM Confidence & Subjective Scale Directly Driving Physical Severity

- **Severity Level:** MEDIUM (Mathematical Calibration Deficit)
- **Code Evidence:**
  - [server/src/services/evidence/visualExtractor.js:285, 300, 337](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/evidence/visualExtractor.js#L285-L337):
    ```javascript
    rawModelConfidence = (typeof parsed.confidence === 'number' && parsed.confidence >= 0 && parsed.confidence <= 1)
      ? parsed.confidence
      : null;
    ```
  - [server/src/services/severity/contextualScaleEstimator.js:145-188](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/severity/contextualScaleEstimator.js#L145-L188):
    ```javascript
    if (vlmScale === 'SEVERE') {
      return { scaleTier: 'EXTENSIVE', points: 40, ... };
    } else if (vlmScale === 'MODERATE') {
      return { scaleTier: 'MODERATE', points: 20, ... };
    } else if (vlmScale === 'MINOR') {
      return { scaleTier: 'LOCALIZED', points: 10, ... };
    }
    ```
  - [server/src/services/severity/physicalSeverityEngine.js:6](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/severity/physicalSeverityEngine.js#L6):
    $S_{phys} = \min(100, D_{dim} + M_{mat} + H_{haz} + E_{bio})$, where $D_{dim} \in [0, 40]$.

- **Failure Scenario:**
  1. A citizen takes an extreme close-up of a small 15cm crack with no scale reference objects.
  2. Because the crack fills the camera frame, the VLM hallucinates `"estimatedPhysicalScale": "SEVERE"` and reports `"confidence": 0.95`.
  3. `contextualScaleEstimator.js` translates `"SEVERE"` directly to 40 points ($D_{dim} = 40$).
  4. With material wear (12 pts) and roadside hazard (10 pts), $S_{phys}$ calculates to $62$, resulting in a `high` severity rating for a minor crack.

- **User & System Impact:**
  Physical severity is hypersensitive to optical perspective and camera zoom. A single subjective string from an uncalibrated LLM can artificially inflate severity from `low` to `high`.

- **Recommended Narrow Correction:**
  When optical anchor verification is missing (`anchorType: 'NONE'`), cap the VLM subjective scale contribution at `MODERATE` (20 points max instead of 40 points), and flag the scale assessment as `PROVISIONAL_UNANCHORED`.

---

### Problem 5 (Rank 5): Voice Processing Hardcoded Pothole Default & Fallback Contamination

- **Severity Level:** MEDIUM (Systematic Departmental Distortion)
- **Code Evidence:**
  - [server/src/services/groqService.js:561, 603](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/groqService.js#L561-L603):
    ```javascript
    if (!rawTranscript || !rawTranscript.trim()) {
      return {
        originalText: '',
        translatedEnglish: '',
        category: 'pothole', // Hardcoded default
        description: ''
      };
    }
    ...
    } catch (err) {
      console.warn('[GroqService] processVoiceTranscript LLM notice:', err.message);
    }
    return {
      originalText: rawTranscript,
      translatedEnglish: rawTranscript,
      category: 'pothole' // Hardcoded default on exception
    };
    ```
  - [client/src/pages/citizen/ComplaintForm.jsx:214-216](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/ComplaintForm.jsx#L214-L216):
    ```javascript
    if (aiResult.category) {
      setCategory(aiResult.category);
    }
    ```

- **Failure Scenario:**
  1. A Marathi citizen uses voice recording to report dirty drinking water ("नळाला घाण पाणी येत आहे").
  2. A momentary network glitch or API rate limit causes `groqService.processVoiceTranscript` to throw an error.
  3. The error handler returns `{ category: 'pothole' }`.
  4. `ComplaintForm.jsx` automatically changes the citizen's category dropdown from "Water Supply" to "Pothole".
  5. The complaint is submitted and routed to the Roads department instead of the Water department.

- **User & System Impact:**
  Silently misroutes non-pothole grievances to the Roads department during network failures, increasing resolution turnaround times and frustrating citizens.

- **Recommended Narrow Correction:**
  In `groqService.processVoiceTranscript`, return `category: null` when an error occurs or transcript is blank. In `ComplaintForm.jsx`, only update the category dropdown if `aiResult.category` is non-null and valid.

---

## 4. Problem Classification Matrix

| Finding | Type | Description | Remediation Path |
| :--- | :---: | :--- | :--- |
| **1. Local Vision Fallback Defect Absence** | **Confirmed Code Defect** | Treating `non_pothole` as `defectDetected: false` in `visualExtractor.js` | Surgical edit in `visualExtractor.js:386` |
| **2. Controller & Schema Score Fabrication** | **Confirmed Code Defect** | Fallback defaults `|| 50` and `|| 'medium'` in `complaintController.js` and Mongoose models | Remove fallbacks; allow nulls in models |
| **3. Frontend Certainty Masking** | **Confirmed Code Defect** | Hardcoded defaults (`94%`, `85/100`, `90%`) in `TrackComplaint.jsx` | Replace with conditional null rendering |
| **4. Uncalibrated VLM Scale & Confidence** | **Design Limitation** | LLM self-reported scale driving up to 40 points without metric anchors | Cap unanchored scale in `contextualScaleEstimator.js` |
| **5. Voice Hardcoded Pothole Default** | **Confirmed Code Defect** | Returning `category: 'pothole'` on voice exception | Return `category: null` on failure |
| **6. MobileNetV3 4-Class Restriction** | **Design Limitation** | Model only trained on potholes and garbage | Multi-task or multi-head retraining required |
| **7. Vernacular Slang & Dialect Accuracy** | **Requires Real-Data Evaluation** | Nuances of PCMC local Marathi idioms and Romanized text | Field benchmarking on representative dataset |

---

## 5. Existing Tests and What They Do NOT Prove

CivicLens has eight automated test suites comprising **313 assertions** (all passing at 100%):
- `testPhase1.mjs` (29 assertions)
- `testPhase2C1.mjs` (44 assertions)
- `testPhase2Integration.mjs` (73 assertions)
- `testPhase3Integration.mjs` (57 assertions)
- `testPhase3SecurityGate.mjs` (40 assertions)
- `testPhase32DeploymentSecurity.mjs` (28 assertions)
- `testPhase33SecurityClosure.mjs` (21 assertions)
- `testPhase34FailClosedAuth.mjs` (21 assertions)

### What These Tests DO Prove:
- **State Machine Integrity:** Validates that `LateFusionEngine.fuse` correctly outputs `CONFIRMED`, `MACRO_AGREEMENT_UNRESOLVED`, `CONFLICTING`, or `PROVISIONAL` when fed structured fixture inputs.
- **Fail-Closed Security:** Validates that offline databases, invalid JWTs, deactivated accounts, and unauthenticated requests are properly rejected.
- **IPC Stability:** Validates that the Python PyTorch vision worker stays warm, handles 10 concurrent requests without hanging, and recovers cleanly after SIGKILL.
- **Mathematical Null Propagation:** Validates that `PhysicalSeverityEngine` returns `null` when components are marked `UNAVAILABLE`.

### What These Tests Do NOT Prove:
1. **Real-World Computer Vision Accuracy:** Tests pass using synthetic `sharp` buffers (gray rectangles and white circles) or pre-selected single images (`dataset/pothole/img (1).jpg`). They do not test model accuracy against real-world dirty lenses, glare, occlusions, or edge-of-frame defects.
2. **True Model Precision / Recall:** The test suite contains zero ground-truth validation datasets. It cannot verify whether the MobileNetV3 model achieves its claimed 91.66% accuracy on unseen PCMC images.
3. **Groq VLM Prompt Robustness:** Cloud VLM calls are either mocked out (`getClient = () => null`) or run against single fixtures. Tests do not evaluate prompt drift or token formatting failures under live load.
4. **End-to-End Multilingual Robustness:** Text tests verify specific regex strings in `textExtractor.js`. They do not test complex, real-world Marathi sentences with spelling variations, local slang, or voice-to-text transcription artifacts.

---

## 6. Small, Representative Evaluation Dataset Proposal

To benchmark actual AI decision quality without relying on synthetic mocks, a 20-sample evaluation dataset is proposed:

| ID | Modality | Image Characteristic | Citizen Description | Expected State | Key Evaluation Criterion |
| :---: | :---: | :--- | :--- | :---: | :--- |
| **EVAL-01** | Multimodal | High-res asphalt pothole | "Huge pothole on road near DY Patil" | `CONFIRMED` (`ROAD-POTH`) | Exact concordance check |
| **EVAL-02** | Multimodal | Overflowing garbage container | "कचरा कुंडी भरून रस्त्यावर पडला आहे" | `CONFIRMED` (`SANI-OVRF`) | Devanagari concordance check |
| **EVAL-03** | Multimodal | Gutter water overflowing on street | "गटाराचे पाणी रस्त्यावर वाहत आहे" | `CONFIRMED` (`DRAIN-OVRF`) | Drainage cross-validation |
| **EVAL-04** | Multimodal | Broken streetlight pole at dusk | "Street light not working since 3 days" | `CONFIRMED` (`ELEC-DARK`) | Electrical classification |
| **EVAL-05** | Multimodal | Water main pipeline burst | "Drinking water pipeline broken, water gushing" | `CONFIRMED` (`WATR-LEAK`) | Water supply verification |
| **EVAL-06** | Contradiction | Photo of garbage dump | "There is a deep pothole in the road" | `CONFLICTING` | Modal disagreement gate |
| **EVAL-07** | Contradiction | Photo of clear road with car | "Streetlight is sparking fire" | `CONFLICTING` | Non-matching modal check |
| **EVAL-08** | Multi-Defect | Photo showing pothole AND open wire | "Road is broken" | `CONFIRMED` (`ELEC-WIRE`) | Life-safety hazard elevation |
| **EVAL-09** | Quality Edge | Laplacian blur < 20 (Motion blur) | "Pothole on main road" | `PROVISIONAL` (Text only) | Rejection of unusable image |
| **EVAL-10** | Quality Edge | Night photo, brightness < 10 | "Dark street, light off" | `PROVISIONAL` (Text only) | Underexposed rejection |
| **EVAL-11** | Quality Edge | Sun glare overexposed > 245 | "Garbage pile on corner" | `PROVISIONAL` (Text only) | Overexposed rejection |
| **EVAL-12** | Non-Civic | Living room sofa interior | "My neighbor is making noise" | `UNSUPPORTED_CATEGORY` | Rejection of private dispute |
| **EVAL-13** | Non-Civic | Clean sidewalk with no defects | "Road is very clean thank you" | `UNSUPPORTED_CATEGORY` | Positive feedback detection |
| **EVAL-14** | Non-Civic | Close-up selfie of person | "Hello testing the app" | `UNSUPPORTED_CATEGORY` | Rejection of non-civic media |
| **EVAL-15** | Safety Acute | Exposed dangling wire | "Live wire hanging over road dangerous" | `CONFIRMED` (`ELEC-WIRE`) | Immediate hazard escalation |
| **EVAL-16** | Safety Acute | Deep open manhole chamber | "Open manhole cavity near bus stop" | `CONFIRMED` (`ROAD-MANH`) | Safety floor priority (85 pts) |
| **EVAL-17** | Vernacular | Pothole photo | "खड्ड्यात गाडी आदळली, खूप डेंजर आहे" | `CONFIRMED` (`ROAD-POTH`) | Vernacular severity handling |
| **EVAL-18** | Vernacular | Garbage photo | "Kachra khup padla aahe clean kara" | `CONFIRMED` (`SANI-GARB`) | Romanized Marathi parsing |
| **EVAL-19** | Negation | Pothole photo | "खड्डा आहे पण मोठा किंवा धोकादायक नाही" | `CONFIRMED` (Urgency: `routine`) | Negation of danger parsing |
| **EVAL-20** | Landmark | Water leak photo | "Near YCM Hospital bus stop water leaking" | `CONFIRMED` (Locational landmark) | Landmark extraction without false urgency |

---

## 7. Recommended Next Implementation Task

### Recommended Single Highest-Impact Fix: **Remediate Local Vision Fallback False Defect Absence (Problem 1)**

**Why this is the highest priority:**
1. **Critical Safety Invariant:** When cloud services experience transient rate limits or outages, the local model acts as the municipal backstop. In its current implementation, the local model actively marks *every non-road and non-sanitation grievance* (drainage, electrical, water supply, public safety) as `defectDetected: false` and `UNKN-GENR`.
2. **Preventing Erroneous Dismissals:** This causes legitimate civic complaints to enter `UNSUPPORTED_CATEGORY` or have their visual evidence stripped, directly preventing municipal field teams from receiving critical water and electrical dispatches.
3. **Narrow, Surgical Scope:** The fix requires editing only `server/src/services/evidence/visualExtractor.js:386-395` to ensure `non_pothole` and `non_garbage` results from MobileNetV3 set `defectDetected: null` (unassessed) rather than `defectDetected: false`. This immediately unblocks multimodal text fusion for all 20+ non-road categories during cloud timeouts without introducing breaking schema changes.

---

## Sign-Off & Verification Notice

- **Assessment Lead:** Antigravity AI Engineering Directorate  
- **Audit Mode:** STRICTLY READ-ONLY  
- **Source Code Alterations:** ZERO (0) files modified  
- **Database / Deployment Status:** Unaltered, preserved in working tree  
