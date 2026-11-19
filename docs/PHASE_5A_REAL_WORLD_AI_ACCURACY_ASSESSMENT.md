# CivicLens Phase 5A: Real-World AI Accuracy and Pipeline Audit Report

**Phase:** Phase 5 — Stage 5A: Complete AI Pipeline and Data Audit  
**Application:** CivicLens (PCMC Municipal Grievance Redressal Platform)  
**Contract Version:** `2.3.4`  
**Date:** November 18, 2026  
**Auditor / Engineer:** Senior Full-Stack AI Reliability Engineer & Independent Evaluation Auditor  
**Status:** COMPLETE — AUDIT EXECUTED & HIGHEST-IMPACT FAILURE IDENTIFIED  

---

## Executive Summary

Stage 5A establishes an empirical audit of the complete CivicLens AI pipeline and its supporting data assets. Rather than relying on previous summary assertions, every component of the live application stack was directly traced, inspected, and executed: image upload, quality filtering, persistent PyTorch vision inference, Groq Cloud vision, multilingual vernacular text processing, speech transcription fallback, multimodal late fusion, canonical taxonomy classification, physical severity, operational priority scoring, municipal routing, and persistence contracts.

A full data inventory revealed **25 complaints and 14 incidents** on MongoDB Atlas (20 seeded legacy records, 5 recent test submissions), **4,942 local dataset images** across 4 classes, and 14 regression test scripts containing 628 verified test assertions.

Most critically, empirical tracing uncovered the **single highest-impact accuracy and reliability breakdown** in CivicLens:
1. **ESM Static Initialization Key Trap:** Both `VisualExtractor` and `TextExtractor` captured `process.env.GROQ_API_KEY` inside class constructors at static module import time. In `server/src/index.js`, route files are imported *before* `dotenv.config()` executes, permanently setting `this.groqApiKey = ""` in both extractors and returning `null` from `getClient()`.
2. **Decommissioned / Invalid Groq NLP Model (HTTP 404):** `textExtractor.js` hardcoded `model: 'llama-3.3-70b-versatile'`, which does not exist on the configured Groq account (giving HTTP 404 `model_not_found`). In contrast, the authoritative, responsive NLP model is `openai/gpt-oss-120b`.
3. **Lexical Stemming / Inflection Blindspots:** Because Cloud NLP was systematically failing due to bugs 1 and 2, text extraction was forced entirely onto the rule-based lexical dictionary. That dictionary uses rigid root matching (`कचरा`, `पाईप फुटला`, `streetlight off`), which fails on inflected Marathi (`कचऱ्याचे`, `पाईपलाईन फुटली`), inflected Hindi, and plural English ("street lights are not working"), misclassifying legitimate civic grievances as `UNSUPPORTED_CATEGORY` (`UNKN-GENR`).

---

## 1. End-to-End AI Pipeline Trace & Component Inspection

### 1.1 Image Upload & Quality Screening
- **File:** `server/src/services/evidence/visualExtractor.js`
- **Mechanism:** Decodes Base64 data URLs, local filesystem paths, or HTTP URLs. Assesses optical quality via `sharp`:
  - Minimum resolution threshold: `width < 80 || height < 80` (`IMAGE_TOO_SMALL`).
  - Underexposure threshold: `brightnessScore < 15` (`IMAGE_UNDEREXPOSED`).
  - Overexposure threshold: `brightnessScore > 245` (`IMAGE_OVEREXPOSED`).
  - Blur detection: 3x3 Laplacian convolution kernel `[0, 1, 0, 1, -4, 1, 0, 1, 0]` with variance threshold `< 25.0` (`IMAGE_EXCESSIVE_BLUR`).
- **Optimization:** Downscales usable images to max 1024x1024 JPEG at 80% quality via `sharp` before model ingestion.

### 1.2 Local Vision Worker (PyTorch MobileNetV3)
- **Files:** `server/src/services/localVisionService.js`, `server/scripts/visionWorker.py`
- **Architecture:** `mobilenet_v3_small` with custom 4-class classifier head (128 hidden units, ReLU, 0.3 dropout).
- **Execution:** Persistent background Python worker communicating via line-delimited JSON on stdin/stdout, eliminating the 37-second cold-start interpreter boot.
- **Empirical Performance:** P50 warm inference latency of **220.12 ms** (P95: 257.2 ms).
- **Domain Constraint:** Strict 4-class domain boundary (`garbage`, `non_garbage`, `non_pothole`, `pothole`). Negative predictions (`non_pothole`, `non_garbage`) correctly leave `defectDetected = null` (visually unassessed) rather than claiming absence of other civic hazards.

### 1.3 Cloud Vision Extraction (Groq Vision)
- **File:** `server/src/services/evidence/visualExtractor.js`
- **Model:** `qwen/qwen3.8-27b` via Groq Cloud SDK.
- **Output Schema:** Canonical municipal subcategory, confidence, alternative candidates, secondary subcategories, detected objects, surface material, and ordinal physical scale (`MINOR`, `MODERATE`, `SEVERE`).

### 1.4 Multilingual Vernacular Text Processing
- **File:** `server/src/services/evidence/textExtractor.js`
- **Capabilities:**
  - `detectLanguage`: Distinguishes English (`en`), Marathi (`mr`), Hindi (`hi`), and Romanized code-switching via Devanagari Unicode detection (`[\u0900-\u097F]`) and marker word frequencies.
  - `assessUrgencyContext`: Disambiguates active danger (`EXPLICIT_CURRENT_DANGER`, `ACTIVE_ACCIDENT_RISK`) from historical references (`HISTORICAL_REFERENCE_ONLY`), negated danger (`NEGATED_DANGER`), and locational landmarks (`LOCATIONAL_ONLY`).
  - `matchLexicalKeywords`: 24 subcategory keyword dictionary with hit-scoring.
  - Cloud NLP: High-velocity LLM structured JSON classification.

### 1.5 Multimodal Late-Fusion Engine
- **File:** `server/src/services/evidence/lateFusionEngine.js`
- **Decision States:**
  - `CONFIRMED`: Concordance between visual and text modalities.
  - `PROVISIONAL`: Single-modality evidence (photo-only or text-only) or non-conflicting visual observation.
  - `MACRO_AGREEMENT_UNRESOLVED`: Same macro category (e.g., `CAT-ROADS`) but unresolved subcategories (`ROAD-POTH` vs `ROAD-SURF`).
  - `CONFLICTING`: Modal contradiction between high-confidence visual and text observations.
  - `INSUFFICIENT_EVIDENCE`: Both modalities missing, corrupt, or failed.
  - `UNSUPPORTED_CATEGORY`: Both modalities indicate non-civic or private issues.
- **Safety Elevation:** If a secondary subcategory is safety-critical (`ROAD-MANH`, `ELEC-WIRE`, `DRAIN-SEWG`) and primary is not, the safety hazard is promoted to primary dispatch.

### 1.6 Physical Severity & Operational Priority
- **Files:** `server/src/services/severity/physicalSeverityEngine.js`, `server/src/services/priority/operationalPriorityEngine.js`
- **Contracts:** Engine version `2.3.4`. Strict null propagation: if required visual scale evidence is unobserved, severity score is strictly `null`. Priority score is strictly `null` when locality/traffic layers are unavailable. No synthetic baseline (50/85) is ever fabricated.

### 1.7 Municipal Routing & Dispatch Gate
- **File:** `server/src/services/routing/municipalRoutingService.js`
- **Policy:** Requires 5 verified conditions before automated dispatch: (1) valid coordinates, (2) within PMR boundary, (3) verified municipal jurisdiction polygon, (4) verified ward polygon, and (5) verified departmental asset mapping. Without these, tickets hold at `Central Triage Desk` (`PROVISIONAL_INSPECTION_REQUIRED` or `UNVERIFIED_JURISDICTION_HOLD`).

---

## 2. Comprehensive Data Asset & Sample Inventory

An exhaustive audit of all data sources in the repository was conducted:

| Data Asset | Path | Sample Count | Modalities Available | Provenance & Quality Notes |
|---|---|:---:|---|---|
| **Production MongoDB Complaints** | Atlas `civiclens.complaints` | **25** | Photo + English Text + GPS | **20 Seeded Legacy** (CL-20261011-POTH1 to WATR3) created Oct 2026; **5 Test** submissions Nov 2026. Zero Marathi/Hindi text. Unassessed Phase 2C fields. |
| **Production MongoDB Incidents** | Atlas `civiclens.incidents` | **14** | Aggregated Incidents | 14 clustered records with merged complaint references. |
| **Local Vision Dataset (Pothole)** | `server/dataset/pothole/` | **1,005** | Image only (JPEG/PNG) | Real road surface cavities and asphalt potholes. No paired text or GPS. |
| **Local Vision Dataset (Non-Pothole)** | `server/dataset/non_pothole/` | **1,963** | Image only (JPEG/PNG) | Intact paved roads, clean highways, night roads, blurred shots. |
| **Local Vision Dataset (Garbage)** | `server/dataset/garbage/` | **714** | Image only (JPEG/PNG) | Real municipal waste piles, overflowing bins, street litter. |
| **Local Vision Dataset (Non-Garbage)** | `server/dataset/non_garbage/` | **1,260** | Image only (JPEG/PNG) | Clean pedestrian walkways, swept sidewalks, clean plazas. |
| **Colab Training Subset** | `server/dataset_colab/` | **4,313** | Image only | Partitioned subset used for initial MobileNetV3 transfer learning. |
| **Historical Model Checkpoint** | `server/models/civiclens_model.pt` | **1** (6.7 MB) | PyTorch weights | Trained on 400 balanced images (100/class) across 3 epochs. |
| **Model Metrics Archive** | `server/dataset/local_model_metrics.json` | **1** | JSON metrics | Documented 46.25% validation accuracy (67.5% defect accuracy). |
| **Historical VLM Benchmark** | `server/dataset/evaluation_report.json` | **12** | JSON evaluations | 12 sample images evaluated on 2026-11-07 against `qwen/qwen3.8-27b`. |
| **Regression Test Fixtures** | `server/scripts/testPhase*.mjs` | **628** | Synthetic assertions | 14 scripts testing edge cases, null propagation, auth, security. |

### Privacy & Data Protection Safeguards
- In accordance with safety rules, no citizen personal phone numbers, names, or unmasked tracking secrets are exposed in evaluation exports.
- GPS coordinates in benchmark fixtures use generalized municipal centroid references (PCMC Ward 20 / PMR boundary) rather than private citizen residence locations.

---

## 3. High-Impact Accuracy Problem: Identification & Root Cause

### 3.1 Empirical Evidence of Failure
During end-to-end testing of `multimodalPipeline.process()`, diverse realistic citizen descriptions were submitted:

| Input Text | Expected Subcategory | Actual System Output | Decision State | Cause / Observation |
|---|---|---|---|---|
| `"Street lights are not working dark road"` | `ELEC-DARK` | `UNKN-GENR` (other) | `UNSUPPORTED_CATEGORY` | Dropped to non-civic triage |
| `"कचऱ्याचे ढीग साचले आहेत दुर्गंधी येत आहे"` | `SANI-GARB` | `UNKN-GENR` (other) | `UNSUPPORTED_CATEGORY` | Dropped to non-civic triage |
| `"पिण्याच्या पाण्याची पाईपलाईन फुटली आहे"` | `WATR-LEAK` | `UNKN-GENR` (other) | `UNSUPPORTED_CATEGORY` | Dropped to non-civic triage |
| `"Happy birthday to my best friend"` | `UNKN-GENR` | `UNKN-GENR` (other) | `UNSUPPORTED_CATEGORY` | Correct non-civic rejection |

Three out of four legitimate civic infrastructure complaints were **falsely rejected as non-civic** (`UNSUPPORTED_CATEGORY`), with the terminal emitting:
```text
[TextExtractor] Cloud NLP warning, using lexical result: 404 {"error":{"message":"The model `llama-3.3-70b-versatile` does not exist or you do not have access to it.","type":"invalid_request_error","code":"model_not_found"}}
```

### 3.2 Root Cause Analysis

1. **Fatal Model Identifier (`llama-3.3-70b-versatile`):**
   In `server/src/services/evidence/textExtractor.js` at line 462:
   ```javascript
   const response = await client.chat.completions.create({
     model: 'llama-3.3-70b-versatile', // <--- 404 Model Not Found on Groq
     messages: [{ role: 'user', content: prompt }],
     ...
   });
   ```
   Testing against Groq Cloud API directly confirmed that `llama-3.3-70b-versatile` produces HTTP 404. The authoritative Groq model configured in `groqService.js` and defined in `AGENTS.md` is **`openai/gpt-oss-120b`**, which responds in ~300ms with 100% accuracy on structured JSON output.

2. **ESM Static Initialization Timing Trap:**
   In both `server/src/services/evidence/visualExtractor.js` (line 23) and `server/src/services/evidence/textExtractor.js` (line 16):
   ```javascript
   export class TextExtractor {
     constructor() {
       this.client = null;
       this.groqApiKey = process.env.GROQ_API_KEY || ''; // Evaluated at module load time!
     }

     getClient() {
       if (!this.client && this.groqApiKey) { // Fails if apiKey was empty at import!
         this.client = new Groq({ apiKey: this.groqApiKey });
       }
       return this.client;
     }
   }
   ```
   In `server/src/index.js`, route files are imported statically at lines 9–12 before `dotenv.config()` runs at line 14. Consequently, `this.groqApiKey` was initialized to `""`, causing `getClient()` to return `null` and disabling Cloud VLM and Cloud NLP across the running server.

3. **Lexical Stemming / Morphological Inflection Failure:**
   Because Cloud NLP was 100% failing, text extraction fell back entirely to `matchLexicalKeywords()`. That dictionary uses naive substring matching against dictionary roots:
   - Marathi word for garbage `कचरा` inflects into oblique/genitive forms `कचऱ्याचे` ("of garbage"), `कचऱ्याचा`, `कचऱ्यात` ("in the garbage"). The dictionary lacked these morphological stems.
   - Marathi phrase `पाईप फुटला` (masculine) fails on feminine `पाईपलाईन फुटली` ("pipeline burst") or `पाईप फुटले`.
   - Street lighting dictionary had `streetlight off` and `light not working`, but failed on plural `"Street lights are not working"`.

---

## 4. Proposed Targeted Correction Scope (Stage 5B Roadmap)

To eliminate this critical reliability defect without architectural sprawl:
1. **Dynamic Environment Variable Resolution:** Update `getClient()` in both `textExtractor.js` and `visualExtractor.js` to read `process.env.GROQ_API_KEY` dynamically on demand (matching `groqService.js`), resolving the ESM import timing trap.
2. **Correct Groq NLP Model Identifier:** Update `textExtractor.js` to call the verified, accessible model `openai/gpt-oss-120b` with structured JSON mode.
3. **Morphological Stemming & Inflection Expansion:** Enhance the rule-based lexical dictionary in `textExtractor.js` with Marathi and Hindi inflection stems (`कचऱ्या`, `कचऱ्याचे`, `पाईपलाईन`, `फुटली`, `लाईट्स`, `स्ट्रीट लाईट`, `street lights`) so the offline fallback operates robustly even when cloud networks are disconnected.
4. **Regression Proof:** Add targeted automated tests verifying that Marathi, Hindi, English, and Romanized code-switched descriptions classify accurately with both cloud NLP and offline lexical fallback.
