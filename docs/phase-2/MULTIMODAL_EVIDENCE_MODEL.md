# CivicLens Multimodal Evidence Extraction & Fusion Architecture
## Multi-Source Evidence Processing, Vernacular NLP & Contradiction Resolution

**Version:** 2.0.0-PROPOSED  
**Date:** November 15, 2026  
**Status:** Architectural Blueprint (Phase 2A)  

---

## 1. Architectural Philosophy: The Evidence-First Principle

In legacy complaint systems, a citizen selects a category from a dropdown (e.g., "Pothole"), uploads a photo, and types a short remark. In Phase 1 audits of CivicLens, we observed that:
1. **User Misclassification Bias:** Citizens frequently misclassify issues (e.g. labeling a broken stormwater grating as a "Pothole" because it forms a hole in the road).
2. **Monolithic Prompt Fragility:** Prompting an LLM with `"Citizen selected category: Pothole. Does this image have a pothole?"` caused high confirmation bias, leading the vision model to hallucinate potholes in drainage photos.
3. **Modal Contradictions:** Citizens occasionally upload unrelated photos (e.g. photos of a vehicle, a bill, or a selfie) while typing about a civic grievance, or vice versa.

The Phase 2 Multimodal Architecture enforces **Independent Extractor Decoupling**. Each input modality is evaluated by a dedicated, isolated extractor that outputs structured findings **without seeing the citizen's chosen category**. These findings are then combined by a deterministic **Late-Fusion Engine**.

```mermaid
flowchart TD
    subgraph Inputs["Citizen Inputs"]
        I1["Photograph"]
        I2["Text Remark"]
        I3["Voice Note (Audio)"]
        I4["Geotag Coordinates"]
    end

    subgraph Extractors["Independent Extractors (No Cross-Contamination)"]
        I1 --> E1["Visual Evidence Extractor\n(Sharp + Local MobileNetV3 + Neutral Groq Vision)"]
        I2 --> E2["Vernacular Text Extractor\n(Marathi / Hindi / English Semantic Parser)"]
        I3 --> E3["ASR Audio Extractor\n(Groq Whisper-large-v3)"]
        E3 -->|Transcript| E2
        I4 --> E4["Geospatial Context Extractor\n(PCMC Boundary & Sensitive Corridors)"]
    end

    subgraph FusionEngine["Deterministic Fusion & Contradiction Engine"]
        E1 --> F["Evidence Fusion Matrix"]
        E2 --> F
        E4 --> F
        F --> G{"Concordance Analysis"}
        G -->|Concordant| H["Verified Taxonomy Match"]
        G -->|Discordant / Contradictory| I["Conflict State (Central Triage Desk)"]
    end
```

---

## 2. Independent Extractor Specifications

### 2.1. Visual Evidence Extractor
* **Module:** `server/src/services/visualEvidenceExtractor.js` (Proposed)
* **Underlying Engines:**
  1. *Local PyTorch Daemon (`visionWorker.py`):* High-velocity inference ($<250$ ms) on MobileNetV3 for binary validation of `pothole` and `garbage`.
  2. *Neutral Cloud Vision (`qwen/qwen3.8-27b` via Groq):* Invoked with zero category priors. Prompt strictly instructs the model to describe physical infrastructure anomalies observed in the scene.
* **Extracted Visual Attributes:**
  - `visualCategoryCandidates`: Ranked list of taxonomy matches with visual confidence $\in [0.0, 1.0]$.
  - `defectGeometry`: Estimated surface area, depth indicators, and boundary sharpness.
  - `surfaceMaterial`: `asphalt_bitumen`, `concrete_pavement`, `paver_blocks`, `soil_mud`, `metal_grating`.
  - `environmentalContext`: `carriageway_center`, `road_shoulder`, `pedestrian_footpath`, `open_plot`, `residential_alley`.
  - `imageQualityMetrics`: Sharpness score, brightness uniformity, blur detection (via Sharp Laplacian variance).
  - `lifeHazardMarkers`: `exposed_wires`, `open_manhole_cavity`, `submerged_roadway`, `flames_smoke`.

### 2.2. Vernacular Text & Audio Extractor
* **Module:** `server/src/services/textEvidenceExtractor.js` (Proposed)
* **Supported Languages:** Marathi (`mr`), Hindi (`hi`), Indian English (`en`).
* **Processing Steps:**
  1. *Audio Transcription:* When audio is supplied, Groq `whisper-large-v3` transcribes vernacular speech directly to Unicode Marathi/Hindi text with timestamped segments.
  2. *Lexical & Semantic Parsing:* Evaluates civic vocabulary dictionaries across dialects:
     - **Marathi:** खड्डा (pothole), कचरा (garbage), गटार (drain/gutter), पाणी गळती (water leak), पथदिवा (streetlight), घाण (filth), तुंबले (choked), वीज (electricity).
     - **Hindi:** गड्ढा (pothole), कूडा (garbage), नाली (drain), पाइप फूटना (pipe burst), बिजली का खंभा (electric pole).
  3. *Sentiment & Urgency Indicators:* Identifies urgency keywords (धोकादायक / dangerous, अपघात / accident, रुग्णालय / hospital, शाळा / school).
* **Extracted Text Attributes:**
  - `textCategoryCandidates`: Ranked categories inferred purely from language semantics.
  - `extractedLandmarks`: Mentioned locations (e.g. "near YCM hospital gate", "opposite D.Y. Patil").
  - `reportedUrgency`: `immediate`, `within_24h`, `within_3d`, `routine`.

### 2.3. Geospatial & Locality Context Extractor
* **Module:** `server/src/services/geospatialEvidenceExtractor.js` (Proposed)
* **Functionality:**
  - Validates coordinates against Pune Metropolitan Region bounds:
    $$\text{Lat} \in [18.4000, 18.8500], \quad \text{Lng} \in [73.6500, 74.1000]$$
  - Matches point within PCMC Administrative Ward GeoJSON polygons (e.g. Ward 20 Sant Tukaram Nagar).
  - Calculates distance to PCMC Locality Risk Corridors:
    * YCM Hospital & Trauma Corridor ($r = 450$ m)
    * Dr. D. Y. Patil College & Student Transit ($r = 400$ m)
    * Sant Tukaram Nagar Metro Station ($r = 350$ m)
    * Mumbai-Pune Old Highway arterial corridor ($r = 300$ m)
  - Identifies if location is on an arterial thoroughfare vs. an interior lane.

### 2.4. Historical Complaint Context Extractor
* **Module:** `server/src/services/historicalContextExtractor.js` (Proposed)
* **Functionality:**
  - Queries active and resolved complaints within a 100m radius over the trailing 90 days.
  - Identifies **chronic recurrence** (e.g. a pothole at this exact spot that was resolved 3 weeks ago and reopened, indicating contractor paving failure).

---

## 3. Evidence Representation Object (ERO) Schema

Every complaint evaluation produces a standardized, immutable `EvidenceRepresentation` object stored in the database:

```json
{
  "evidenceId": "EV-20261115-A7B2",
  "extractedAt": "2026-11-15T15:30:00.000Z",
  "modalitiesPresent": ["image", "text", "geospatial"],
  "visualEvidence": {
    "extractor": "qwen/qwen3.8-27b + mobilenet_v3",
    "imageQuality": {
      "usable": true,
      "sharpness": 82.4,
      "resolution": "1024x768",
      "flags": []
    },
    "detectedClasses": [
      { "subcategory": "ROAD-MANH", "confidence": 0.91 },
      { "subcategory": "ROAD-POTH", "confidence": 0.12 }
    ],
    "surfaceType": "asphalt_bitumen",
    "context": "carriageway_center",
    "hazardFlags": ["OPEN_CAVITY_HAZARD"]
  },
  "textEvidence": {
    "language": "mr",
    "rawText": "रस्त्याच्या मधोमध मॅनहोलचे झाकण उघडे आहे, रात्री मोठा अपघात होऊ शकतो.",
    "translatedEnglish": "Manhole cover is open in the middle of the road, a major accident can occur at night.",
    "detectedClasses": [
      { "subcategory": "ROAD-MANH", "confidence": 0.95 }
    ],
    "urgencyCues": ["CRITICAL_ACCIDENT_RISK"]
  },
  "geospatialEvidence": {
    "coordinates": [73.8159, 18.6231],
    "insidePcmc": true,
    "matchedWard": "Ward 20 (Sant Tukaram Nagar / Pimpri)",
    "matchedZone": "Zone B (Pimpri Central)",
    "sensitiveProximity": {
      "zoneName": "Dr. D. Y. Patil Campus & School Zone",
      "distanceMeters": 65
    },
    "roadHierarchy": "arterial_bus_route"
  },
  "fusionResult": {
    "concordanceStatus": "CONCORDANT",
    "agreedSubcategory": "ROAD-MANH",
    "calibratedConfidence": 0.93,
    "contradictionDetected": false,
    "contradictionDetails": null
  }
}
```

---

## 4. Multimodal Fusion Engine & Contradiction Resolution

The Fusion Engine combines visual evidence ($E_{\text{vis}}$), textual evidence ($E_{\text{txt}}$), and spatial evidence ($E_{\text{geo}}$) using a **deterministic late-fusion and rule-based evidence aggregation matrix**:

### 4.1. Concordance & Conflict Scenarios

| Scenario | Visual Evidence ($E_{vis}$) | Text Evidence ($E_{txt}$) | Fusion State | Action Taken |
| :--- | :--- | :--- | :--- | :--- |
| **1. Unanimous Concordance** | `ROAD-POTH` (0.92) | `ROAD-POTH` (0.88) | `CONFIRMED` | Work order generated for verified department. |
| **2. Cross-Category Discrepancy** | `SANI-GARB` (0.89) | `WATR-LEAK` (0.84) | `CONFLICTING` | Flagged `reviewFlag: true`, routed to `Central Triage Desk`. Automated dispatch halted. |
| **3. Visual Dominance** | `ROAD-MANH` (0.94) | Ambiguous / generic ("fix this please") | `PROVISIONAL` | Visual evidence takes precedence; classified as `ROAD-MANH` with `PROVISIONAL` inspection flag. |
| **4. Text Dominance (No Image)** | No image provided | `ELEC-DARK` (0.91) | `PROVISIONAL` | Classified as `ELEC-DARK`, flagged for field crew inspection. |
| **5. Multiple Defects in One Photo** | `ROAD-MANH` (0.75) + `SANI-GARB` (0.70) | Mentions both garbage and manhole | `CONFIRMED` / `PROVISIONAL` | Primary subcategory assigned to life-hazard (`ROAD-MANH`); secondary (`SANI-GARB`) recorded in metadata. |

### 4.2. Handling Multiple Defects in a Single Photograph
In dense Indian urban environments, an open garbage pile often surrounds a broken drainage grating or pothole. When multiple distinct defects are detected:
1. **Hazard Hierarchy Rule:** Life-safety defects (exposed wires, open manholes) take absolute precedence over sanitation or aesthetic defects.
2. **Dual-Ticket Generation:** The primary incident is routed to the department owning the hazardous defect; an associated linked sub-task is generated for the secondary department, preventing cross-department finger-pointing.

---

## 5. Architectural Comparison of Model Strategies

| Strategy | Architecture | Latency | Infrastructure Cost | Suitability for CivicLens |
| :--- | :--- | :---: | :---: | :--- |
| **Option A: Pure Cloud Vision (Status Quo)** | Every image sent to Groq `qwen/qwen3.8-27b` | $2500 - 4500$ ms | API rate-limit risk | Fragile during network drops or quota exhaustion. High latency for citizen submissions. |
| **Option B: Pure Local Edge (PyTorch MobileNetV3)** | Local CPU inference only | $\mathbf{150 - 250}$ ms | $\mathbf{\$0}$ | Limited to 4 binary classes (`pothole`, `garbage`). Incapable of 24-subcategory nuanced classification. |
| **Option C: Hybrid Two-Tier Pipeline (Recommended)** | Tier 1: Local MobileNetV3 warm screening $\rightarrow$ Tier 2: Neutral Groq Vision for complex cases | **$210$ ms (local) / $3200$ ms (complex)** | **Minimal API usage** | **Optimal.** High-frequency potholes/garbage handled instantly locally; complex electrical/drainage routed to cloud vision. |

### Recommendation for Phase 2:
Adopt **Option C (Hybrid Two-Tier Pipeline)**. Keep the persistent Python MobileNetV3 daemon warm for immediate screening of the two most common municipal complaints (potholes and garbage, representing $>65\%$ of municipal grievance volume in urban Maharashtra), and selectively dispatch multi-class, ambiguous, or resolution verification payloads to Groq Cloud.
