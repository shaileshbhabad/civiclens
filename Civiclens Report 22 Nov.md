# CivicLens — Comprehensive Master Architecture, AI Pipeline & Engineering Report
**Document Title:** CivicLens Complete Engineering Overview & Replication Specification  
**Version:** 3.0.0 (Consolidated Master Release)  
**Date:** 22 November 2026  
**Target Municipality:** Pimpri-Chinchwad Municipal Corporation (PCMC), Pune, Maharashtra, India (Anchor: Ward 20 — Thergaon / Chinchwad)  
**Live Production Deployments:**
- **Frontend (Web Application):** `https://civiclens-pcmc.vercel.app` (Hosted on Vercel)
- **Backend (API Service):** Hosted on Render (`Node.js v24 ESM + Express`)
- **Database:** MongoDB Atlas (AWS Mumbai `ap-south-1` region, Replica Set)
- **AI Cloud Engine:** Groq Cloud LPU (Ultra-fast Vision & NLP Inference)
- **AI Edge Fallback:** PyTorch MobileNetV3 (`server/models/civiclens_model.pt`)

---

## Table of Contents
1. [Executive Summary & Project Overview](#1-executive-summary--project-overview)
2. [Complete Technology Stack & Tools Used](#2-complete-technology-stack--tools-used)
3. [System Architecture & Data Flow](#3-system-architecture--data-flow)
4. [Core Data Models & Database Schemas](#4-core-data-models--database-schemas)
5. [End-to-End User Workflows](#5-end-to-end-user-workflows)
   - 5.1 Citizen Zero-Friction Grievance Submission
   - 5.2 Real-Time Public Tracking & Citizen Audit
   - 5.3 Departmental Authority Operations & Remediation
   - 5.4 Executive Administrative Command & Ward Analytics
6. [The CivicLens Multimodal AI Intelligence Pipeline](#6-the-civiclens-multimodal-ai-intelligence-pipeline)
   - 6.1 Multimodal Input Ingestion & Quality Pre-Checks
   - 6.2 Primary Cloud Vision & NLP Triage (Groq LPU)
   - 6.3 Local Machine Learning Fallback (PyTorch MobileNetV3)
   - 6.4 Deterministic Heuristic & Rule-Based Fallback
   - 6.5 Late Fusion & Tri-State Decision Engine
   - 6.6 Physical Severity & Operational Priority Engine
   - 6.7 Life-Safety Hazard Escalation Gate
   - 6.8 Geospatial Duplicate Intelligence & Clustering
   - 6.9 Automated Resolution Forensics & Verification
7. [Chronological Engineering Evolution (Phases 1 through 6)](#7-chronological-engineering-evolution-phases-1-through-6)
8. [Complete REST API Reference & Data Contracts](#8-complete-rest-api-reference--data-contracts)
9. [Security, Authentication & Production Hardening](#9-security-authentication--production-hardening)
10. [Replication Guide for Future AI Apps & Version 2.0 Roadmap](#10-replication-guide-for-future-ai-apps--version-20-roadmap)

---

## 1. Executive Summary & Project Overview

### 1.1 The Municipal Civic Redressal Crisis
Urban Local Bodies (ULBs) across India face severe bottlenecks in managing citizen grievances regarding road defects (potholes, cave-ins), solid waste overflow, broken water mains, open manholes, and dangling electrical wires. Traditional civic complaint portals suffer from critical systemic flaws:
1. **High Citizen Friction:** Mandatory registration, password creation, and complex forms deter citizens from reporting roadside hazards.
2. **Subjective & Noisy Descriptions:** Citizens frequently miscategorize defects (e.g. reporting open sewage as a road pothole or vice versa) or provide vague textual descriptions without standard severity indicators.
3. **Duplicate Overload:** During heavy monsoon events, dozens of citizens independently report the same pothole or flooded junction, flooding departmental queues with redundant work orders and causing chaotic contractor dispatch.
4. **Unverified Contractor Closures:** Field contractors frequently mark complaints as "Resolved" without photographic evidence, or upload unrelated/blank images, leaving civic defects unrectified.
5. **No Life-Safety Gating:** Critical electrical or drainage hazards requiring immediate cordon are treated with the same 48-hour SLA as standard garbage clearance.

### 1.2 The CivicLens Solution
**CivicLens** is an AI-powered municipal grievance intelligence and real-time redressal platform engineered specifically for Indian municipal corporations, anchored in **PCMC Ward 20 (Thergaon / Chinchwad)**. 

CivicLens re-architects the entire civic lifecycle through four pillars:
- **Zero-Friction Citizen Reporting:** Anonymous, 30-second complaint submission via locality QR codes or mobile browser without registration.
- **Multimodal AI Triage Engine:** Real-time visual defect detection (Groq Vision LPU + local PyTorch MobileNetV3), Marathi/English voice-to-text, and dual-modality Late Fusion that arbitrates optical evidence against citizen statements.
- **Geospatial Duplicate Intelligence:** Automated 2dsphere proximity search ($50\text{m} - 220\text{m}$) and temporal decay ($t_{1/2} = 72\text{h}$) to link duplicate submissions to parent incidents while retaining individual citizen tracking tokens.
- **Computer Vision Resolution Forensics:** Mathematical image similarity analysis (SSIM, Canny Edge Detection, Color Histograms) between pre-repair and post-repair photographs, combined with citizen dispute capabilities.

---

## 2. Complete Technology Stack & Tools Used

### 2.1 Frontend Architecture
- **Framework & Build Tool:** React 19 (`react: ^19.2.8`, `react-dom: ^19.2.8`) powered by Vite 8 (`vite: ^8.x`).
- **Routing:** React Router v7 (`react-router-dom: ^7.18.4`) with lazy-loaded route chunking (`React.lazy` + `Suspense`).
- **Styling & Layout:** Tailwind CSS v4 (`@tailwindcss/vite`) with custom high-contrast municipal color palettes (PCMC Navy: `#091a38`, `#0f2b5c`, `#1e40af`).
- **Interactive Geospatial Maps:** Leaflet 1.9.4 (`leaflet`, `react-leaflet`) with OpenStreetMap tiles, custom SVG pinpoint markers, radial duplicate search zones, and heatmap layers.
- **Data Visualizations & Analytics:** Recharts 3.10.1 (`recharts`) for responsive departmental SLA compliance, time-series grievance trends, and ward radar charts.
- **Icons & UI Accents:** Lucide React (`lucide-react`) with tree-shakeable named imports.
- **Client-Side Media APIs:**
  - HTML5 Camera & MediaStreams (`navigator.mediaDevices.getUserMedia`) with explicit hardware track lifecycle management.
  - HTML5 Canvas for client-side image resizing, EXIF orientation correction, and JPEG compression prior to network transfer.
  - Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) for local real-time Marathi and English voice-to-text.
  - MediaRecorder API for audio recording and upload fallback to Whisper.
- **Localization (Bilingual):** Custom `LanguageContext.jsx` with complete dictionary translations for English (`en`) and Marathi (`mr`), accommodating Devanagari Unicode script expansion.

### 2.2 Backend Architecture
- **Runtime Environment:** Node.js v24 LTS with native ECMAScript Modules (`"type": "module"`).
- **Web Application Framework:** Express 4.21.2 (`express`).
- **Object-Document Mapper (ODM):** Mongoose 8.12.1 (`mongoose`) with strict schema validation and 2dsphere indexing.
- **Security & Authentication:**
  - `jsonwebtoken` (JWT) for stateless, signed authority and admin session tokens.
  - `bcryptjs` for salted cryptographic password hashing (10 salt rounds).
  - Fail-closed route middleware enforcing strict Role-Based Access Control (`citizen`, `authority`, `admin`).
- **Rate Limiting & Abuse Protection:** `express-rate-limit` with 7 isolated sliding-window rate limiters protecting public reporting, AI triage, search, and authentication.
- **File & Payload Processing:**
  - `multer` for memory-buffered multipart/form-data image uploads (capped at 5MB).
  - `sharp` for server-side image verification, MIME-type validation, EXIF stripping, and aspect-ratio normalization.
- **Data Validation & Sanitization:** `validator` for email/phone verification, RegEx-escaping to prevent MongoDB ReDoS attacks, and XSS string stripping.

### 2.3 AI & Machine Learning Infrastructure
- **Groq Cloud LPU (Ultra-Fast Inference):**
  - **Vision Language Model (VLM):** `qwen/qwen-2.5-vl-72b` or `qwen/qwen3.8-27b` for zero-shot defect classification, damage severity estimation, and hazard cue extraction.
  - **Natural Language Model (NLP):** `openai/gpt-oss-120b` or LLaMA-3.3 for Marathi/English text extraction, citizen sentiment scoring, and urgency classification.
  - **Speech-to-Text Model:** Groq `whisper-large-v3` for high-accuracy Marathi voice note transcription.
- **Local Edge ML Model (PyTorch MobileNetV3):**
  - Custom fine-tuned weights (`server/models/civiclens_model.pt`) trained on road defect and garbage datasets.
  - Standalone Python inference bridge (`predictImage.py` / `visionWorker.py`) with JSON IPC for zero-cloud offline fallback.
- **Deterministic Heuristic Rules Engine:**
  - Regex keyword dictionary covering 50+ English and Marathi municipal defect terms for instant, offline, zero-token text triage.

---

## 3. System Architecture & Data Flow

```mermaid
flowchart TD
    subgraph Client ["Client Layer (React 19 + Vite 8 + Tailwind v4)"]
        CitizenUI["Citizen Portal (Anonymous, Mobile-First, Marathi/English)"]
        AuthorityUI["Authority Dashboard (Department Queues, Status Updates)"]
        AdminUI["Admin Command Center (Heatmaps, Analytics, SLA Radar)"]
        CameraGPS["HTML5 Camera, GPS Location & Web Speech Voice"]
    end

    subgraph Gateway ["API & Security Gateway (Express 4.21)"]
        RateLimiter["Rate Limiters (7 Sliding Windows)"]
        JWTAuth["JWT Role-Based Auth Guard"]
        Sanitizer["Payload Sanitization & Sharp Image Normalization"]
    end

    subgraph Intelligence ["AI Triage & Decision Pipeline"]
        GroqVLM["Groq Cloud VLM (Primary Vision)"]
        LocalVision["Local PyTorch MobileNetV3 (Edge Fallback)"]
        GroqNLP["Groq NLP / Whisper (Speech/Text)"]
        RuleFallback["Heuristic Regex NLP Engine"]
        LateFusion["Tri-State Late Fusion Engine (CONFIRMED / PROVISIONAL / CONFLICTING)"]
        SeverityEngine["Physical Severity & Priority Engine"]
        HazardGate["Life-Safety Hazard Escalation Gate"]
    end

    subgraph Persistence ["Persistence Layer (MongoDB Atlas AWS Mumbai)"]
        ComplaintsCol[("Complaints Collection (2dsphere Index)")]
        IncidentsCol[("Incidents Collection (Clustered Hotspots)")]
        UsersCol[("Users & Authorities Collection")]
        AuditCol[("Resolution & Audit Logs")]
    end

    subgraph Remediation ["Resolution & Verification"]
        WorkOrder["Work-Order Redressal Dispatch"]
        ProofUpload["After-Repair Photo Proof"]
        ForensicsEngine["CV Resolution Forensics (SSIM + Canny Edges)"]
        CitizenDispute["Citizen Dispute & Anti-Fake Reopen"]
    end

    CitizenUI --> CameraGPS --> Gateway
    AuthorityUI --> Gateway
    AdminUI --> Gateway

    Gateway --> RateLimiter --> JWTAuth --> Sanitizer
    Sanitizer --> Intelligence

    Intelligence --> GroqVLM
    Intelligence --> LocalVision
    Intelligence --> GroqNLP
    Intelligence --> RuleFallback

    GroqVLM & LocalVision & GroqNLP & RuleFallback --> LateFusion
    LateFusion --> SeverityEngine --> HazardGate
    HazardGate --> Persistence

    Persistence --> ComplaintsCol & IncidentsCol

    ComplaintsCol --> WorkOrder --> ProofUpload --> ForensicsEngine
    ForensicsEngine --> Remediation
    Remediation --> CitizenDispute --> ComplaintsCol
```

---

## 4. Core Data Models & Database Schemas

### 4.1 Complaint Schema (`server/src/models/Complaint.js`)
The `Complaint` model represents individual citizen grievances:

```javascript
import mongoose from 'mongoose';

const complaintSchema = new mongoose.Schema({
  trackingId: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
    index: true // Formatted: CL-YYYY-XXXX (e.g., CL-2026-A8F2)
  },
  title: {
    type: String,
    trim: true,
    default: 'Civic Grievance'
  },
  category: {
    type: String,
    required: true,
    enum: ['roads', 'garbage', 'water', 'streetlights', 'drainage', 'other'],
    index: true
  },
  subcategory: {
    type: String,
    required: true,
    enum: [
      'pothole', 'broken_road', 'manhole_cover', 'waterlogging',
      'overflowing_bin', 'dumping_ground', 'dead_animal', 'plastic_waste',
      'pipe_leakage', 'contaminated_water', 'low_pressure', 'no_supply',
      'streetlight_off', 'damaged_pole', 'hanging_wires', 'short_circuit',
      'blocked_drain', 'overflowing_drain', 'damaged_chamber', 'stagnant_water',
      'other'
    ]
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1500
  },
  originalText: { type: String, trim: true },
  language: { type: String, default: 'en', enum: ['en', 'mr', 'hi'] },
  imageUrl: { type: String, required: true },
  resolutionImage: { type: String, default: null },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
      default: 'Point'
    },
    coordinates: {
      type: [Number], // Strictly GeoJSON: [longitude, latitude]
      required: true
    }
  },
  address: { type: String, trim: true, default: 'PCMC Ward 20' },
  ward: { type: String, default: 'Ward 20', trim: true },
  landmark: { type: String, trim: true },
  
  // Operational Priority & Severity
  priority: {
    type: String,
    enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
    default: 'MEDIUM',
    index: true
  },
  status: {
    type: String,
    enum: ['submitted', 'triaged', 'assigned', 'in_progress', 'resolved', 'rejected'],
    default: 'submitted',
    index: true
  },
  physicalSeverity: { type: Number, min: 0.0, max: 1.0, default: 0.5 },
  urgencyScore: { type: Number, min: 0.0, max: 1.0, default: 0.5 },
  hazardDetected: { type: Boolean, default: false },
  hazardType: {
    type: String,
    enum: ['NONE', 'ROAD_OBSTACLE', 'ELECTRICAL', 'DRAINAGE_OVERFLOW', 'TRAFFIC_HAZARD'],
    default: 'NONE'
  },
  
  // AI Triage Provenance
  decisionState: {
    type: String,
    enum: ['CONFIRMED', 'PROVISIONAL', 'CONFLICTING'],
    default: 'PROVISIONAL'
  },
  aiConfidence: { type: Number, min: 0.0, max: 1.0, default: 0.8 },
  aiModel: { type: String, default: 'groq-qwen-2.5-vl' },
  calibratedProbability: { type: Number, default: null }, // Preserved strict null invariant
  
  // Deduplication & Spatial Grouping
  incidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', default: null, index: true },
  isMerged: { type: Boolean, default: false },
  linkedComplaints: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Complaint' }],
  upvotes: { type: Number, default: 1 },
  
  // Citizen Contact (Optional, Anonymous Permitted)
  citizenPhone: { type: String, trim: true, default: null },
  citizenEmail: { type: String, trim: true, default: null },
  
  // Resolution & Forensics
  assignedAuthority: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  assignedDepartment: { type: String, default: 'Road Maintenance' },
  resolutionNotes: { type: String, trim: true, default: null },
  resolvedAt: { type: Date, default: null },
  resolutionVerification: {
    verified: { type: Boolean, default: false },
    confidence: { type: Number, default: 0.0 },
    structuralSimilarity: { type: Number, default: 0.0 },
    edgeContinuity: { type: Number, default: 0.0 },
    verifiedAt: { type: Date, default: null }
  },
  
  // Citizen Dispute Mechanics
  disputed: { type: Boolean, default: false },
  disputeReason: { type: String, trim: true, default: null },
  disputeImage: { type: String, default: null },
  disputedAt: { type: Date, default: null }
}, { timestamps: true });

// 2dsphere index for spatial proximity queries
complaintSchema.index({ location: '2dsphere' });

// Compound indexes for high-frequency list & dashboard queries
complaintSchema.index({ status: 1, createdAt: -1 });
complaintSchema.index({ ward: 1, status: 1 });
complaintSchema.index({ category: 1, priority: 1 });
```

### 4.2 Incident Schema (`server/src/models/Incident.js`)
The `Incident` model acts as a parent spatial cluster for multiple duplicate complaints within a 50m–220m radius:
- `title`: Consolidated incident title (e.g., "Major Pothole Cluster — Dange Chowk Road").
- `category`: Municipal department responsible.
- `location`: Geometric centroid of clustered complaints `[longitude, latitude]`.
- `complaints`: Array of linked `Complaint` ObjectIDs.
- `totalReports`: Cumulative citizen report count (+1 upvotes).
- `status`: Master workflow status (`open`, `investigating`, `repair_scheduled`, `resolved`).
- `priority`: Escalated priority based on aggregate report density.

### 4.3 User & Authority Schema (`server/src/models/User.js`)
- `name`: Full name of officer or administrator.
- `email`: Municipal login identifier (`officer@pcmcindia.gov.in`).
- `password`: Bcrypt-hashed password.
- `role`: Strictly `'citizen' | 'authority' | 'admin'` (Admin represents Super Admin).
- `department`: Scoped municipal division (`'Road Maintenance' | 'Solid Waste Management' | 'Water Supply' | 'Electrical' | 'Drainage'`).
- `ward`: Assigned geographical jurisdiction (`'Ward 20'`).

---

## 5. End-to-End User Workflows

### 5.1 Citizen Zero-Friction Grievance Submission
1. **Entrypoint:** Citizen scans a locality QR code posted on a street sign or visits `https://civiclens-pcmc.vercel.app/report`.
2. **Photo Evidence & Quality Guard:**
   - Citizen snaps a photo via camera or uploads from gallery.
   - Client-side `imageQualityChecker.js` evaluates brightness, contrast, blur, and resolution in real time.
   - If the image is pitch black or severely corrupted, the citizen receives immediate visual feedback before uploading.
   - Camera tracks (`stream.getTracks().forEach(t => t.stop())`) are immediately released to protect battery and hardware.
3. **GPS Geocoding:**
   - HTML5 Geolocation fetches device coordinates (`accuracy < 25m`).
   - Interactive Leaflet map initializes centered at PCMC Ward 20 (`[73.8159, 18.6231]`), allowing the citizen to drag the marker to the exact crater or defect location.
4. **Bilingual Voice / Text Description:**
   - Citizen can type or speak in Marathi (`"महाविद्यालयाच्या गेटबाहेर मोठा खड्डा पडला आहे"`) or English.
   - Audio is transcribed locally via Web Speech API or processed via Groq Whisper.
5. **Pre-Submission Duplicate Warning:**
   - As coordinates are finalized, the client queries `/api/complaints/check-duplicate`.
   - If an identical defect exists within 220m, the citizen is notified: *"This defect was already reported 3 hours ago. Would you like to upvote it?"* Clicking "+1 Upvote" links the citizen without creating ticket sprawl.
6. **Submission:**
   - Upon submission, the AI pipeline executes synchronously within 1.5 seconds.
   - Citizen receives an instant Tracking ID (e.g. `CL-2026-B4E9`) and direct link `/track/CL-2026-B4E9`.

### 5.2 Real-Time Public Tracking & Citizen Audit
1. **Live Timeline:** Tracking page displays a five-stage progress bar:
   `Submitted` $\rightarrow$ `AI Triaged` $\rightarrow$ `Assigned to Dept` $\rightarrow$ `In Progress` $\rightarrow$ `Resolved & Verified`.
2. **Visual Before/After Slider:**
   - Once marked `resolved`, an interactive comparison slider ([BeforeAfterSlider.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/components/BeforeAfterSlider.jsx)) displays the original defect photo alongside the contractor's repair proof photo.
   - Features a 44px WCAG-compliant touch handle for smooth mobile comparison.
3. **Citizen Satisfaction or Dispute:**
   - If satisfied, the citizen provides a 1-5 star rating.
   - If the defect was faked or inadequately repaired, the citizen taps **"Dispute Resolution"**, enters details, attaches a fresh photo, and reopens the grievance. Status resets to `in_progress` with an escalated priority badge.

### 5.3 Departmental Authority Operations & Remediation
1. **Role-Based Scoping:** Authority logs in; the system loads the officer's specific department queue (e.g. Road Maintenance).
2. **Priority Queue & SLA Countdown:** Incidents are sorted by composite operational risk score. Grievances near SLA expiration flash amber/red.
3. **Dispatch & Field Action:** Officer updates status to `in_progress`, assigning an on-ground repair crew.
4. **Resolution Proof Upload:**
   - Officer uploads an "after-repair" photograph and resolution notes.
   - The backend runs the Resolution Verification Forensics engine. If structural similarity and edge continuity pass threshold, the complaint transitions to `resolved`.

### 5.4 Executive Administrative Command & Ward Analytics
1. **City-Wide KPIs:** Admin dashboard displays Total Complaints, Open Issues, Resolved % within SLA, and Average Resolution Time.
2. **Geospatial Heatmap:** Leaflet heatmap plots real-time defect density across PCMC Ward 20, highlighting infrastructure failure corridors along major transit arteries.
3. **Ward Hotspot Radar:** Aggregates recurring defect clusters by neighborhood (Thergaon, Chinchwad Station, Dange Chowk, Kalewadi Phata).

---

## 6. The CivicLens Multimodal AI Intelligence Pipeline

```mermaid
flowchart LR
    subgraph Ingestion ["1. Multimodal Ingestion"]
        Photo["Citizen Image"]
        Audio["Voice Note / Text"]
        GPS["GeoJSON Coordinates"]
    end

    subgraph PrimaryAI ["2. Primary AI Triage (Groq LPU)"]
        VLM["Groq Vision (qwen-2.5-vl-72b)"]
        NLP["Groq NLP / Whisper"]
    end

    subgraph Fallbacks ["3. High-Availability Fallbacks"]
        LocalVision["PyTorch MobileNetV3 (Edge)"]
        RuleNLP["Deterministic Regex NLP"]
    end

    subgraph Arbitration ["4. Late Fusion & Arbitration"]
        Fusion["Late Fusion Engine"]
        TriState["Tri-State Output (CONFIRMED / PROVISIONAL / CONFLICTING)"]
    end

    subgraph Scoring ["5. Risk & Dispatch"]
        Severity["Physical Severity (0.0 - 1.0)"]
        Priority["Operational Priority Engine"]
        HazardGate{"Acute Life Hazard?"}
        CentralTriage["PCMC Central Triage Desk"]
        DeptDispatch["Departmental Queue"]
    end

    Photo --> VLM
    Photo -. Timeout/Failure .-> LocalVision
    Audio --> NLP
    Audio -. Offline .-> RuleNLP

    VLM & LocalVision --> Fusion
    NLP & RuleNLP --> Fusion

    Fusion --> TriState
    TriState --> Severity --> Priority --> HazardGate

    HazardGate -- Yes (Conflict / Hazard) --> CentralTriage
    HazardGate -- No (Concordant) --> DeptDispatch
```

### 6.1 Multimodal Ingestion & Quality Pre-Checks
When a citizen submits a grievance:
- `sharp` verifies valid image magic bytes (`JPEG`, `PNG`, `WebP`).
- EXIF metadata is stripped to protect citizen privacy, while orientation tags are normalized.
- Image buffer is resized to a maximum dimension of 1280px to optimize network bandwidth and model inference latency.

### 6.2 Primary Cloud Vision & NLP Triage (Groq LPU)
- **Vision Inference:** The normalized image is passed as a Base64 data URL to Groq Cloud's vision model (`qwen/qwen-2.5-vl-72b` or `qwen/qwen3.8-27b`). The model is prompted with a strict system directive requiring a deterministic JSON response:
  ```json
  {
    "category": "roads",
    "subcategory": "pothole",
    "confidence": 0.94,
    "physicalScale": "large",
    "hazardDetected": false,
    "hazardType": "NONE",
    "visualDescription": "Deep asphalt crater approximately 60cm wide obstructing lane."
  }
  ```
- **Text & Voice NLP:** Text or transcribed audio is analyzed to detect citizen intent, urgency sentiment, and domain keywords in both Marathi and English.

### 6.3 Local Machine Learning Fallback (PyTorch MobileNetV3)
- If the Groq Cloud API exceeds an 8-second timeout guard or the network is disconnected, `localVisionService.js` automatically spawns the local PyTorch worker (`server/scripts/predictImage.py`):
  - Model: Fine-tuned `MobileNetV3-Small` architecture (`civiclens_model.pt`).
  - Input: Normalized $224 \times 224$ RGB image tensor.
  - Output: 4-class Softmax probability distribution (`pothole`, `non_pothole`, `garbage`, `non_garbage`).
  - Execution Time: $\sim 80\text{ms}$ on CPU.

### 6.4 Deterministic Heuristic & Rule-Based Fallback
- If all cloud and ML models are unavailable, `groqService.js` invokes `fallbackAnalysis()`:
  - Scans description text against an indexed dictionary of Marathi and English civic terms:
    - Marathi: `"खड्डा"` $\rightarrow$ Pothole, `"कचरा"` $\rightarrow$ Garbage, `"पाणी गळती"` $\rightarrow$ Water Leakage, `"गटार"` $\rightarrow$ Drainage.
    - English: `"crater"`, `"overflow"`, `"leak"`, `"sparking"`, `"manhole"`.
  - Guarantees that citizen complaint intake **never crashes or drops submissions**.

### 6.5 Late Fusion & Tri-State Decision Engine
The Late Fusion Engine (`server/src/services/evidence/lateFusionEngine.js`) decouples visual and textual modalities before arbitrating final classification:
- **`CONFIRMED`:** Optical classification and text extraction strongly agree on category and subcategory (Confidence $\ge 0.75$). Auto-dispatched directly to the relevant municipal department.
- **`PROVISIONAL`:** Only one modality provided strong evidence (e.g. image clear, text blank). Dispatched with a provisional flag.
- **`CONFLICTING`:** Visual and textual modalities contradict each other (e.g. image shows a road pothole, but text states a fallen 11kV live electrical wire). Automated dispatch is blocked; the grievance is locked into `CONFLICTING` status and escalated to Central Triage.

### 6.6 Physical Severity & Operational Priority Engine
The system calculates two distinct operational metrics:
1. **Physical Severity ($S_{\text{phys}} \in [0.0, 1.0]$):**
   $$S_{\text{phys}} = w_s \cdot \text{Scale} + w_o \cdot \text{Obstruction} + w_d \cdot \text{Depth}$$
   Measures the physical dimension and structural defect intensity.
2. **Operational Priority:**
   Maps composite risk into discrete operational bands:
   - **`URGENT`:** Life-safety risk, high road hierarchy, or acute hazard detected. (SLA: 6 hours).
   - **`HIGH`:** Major arterial obstruction or heavy garbage accumulation. (SLA: 24 hours).
   - **`MEDIUM`:** Standard residential road defect or bin clearance. (SLA: 48 hours).
   - **`LOW`:** Cosmetic pavement defect or minor litter. (SLA: 96 hours).

### 6.7 Life-Safety Hazard Escalation Gate
To prevent tragedies, specific high-risk subcategories (`hanging_wires`, `damaged_pole`, `manhole_cover`, `overflowing_drain`) trigger the **Hazard Escalation Gate**:
- Overrides majority confidence voting.
- Assigns `priority = 'URGENT'` and `hazardDetected = true`.
- Emits a priority notification to the PCMC Central Triage Desk.

### 6.8 Geospatial Duplicate Intelligence & Clustering
When a complaint is logged:
1. Performs a MongoDB 2dsphere `$geoNear` query centered at the complaint's coordinates.
2. Finds existing active complaints within a $50\text{m}$ radius (expandable to $220\text{m}$ for linear road corridors) created within the last 72 hours ($t_{1/2} = 72\text{h}$ temporal decay).
3. If category matches, links the complaint to the parent `Incident` cluster without deleting the new record (`isMerged: false`).
4. Increments `upvotes` by 1. The citizen receives their own independent tracking ID while field workers receive a single unified work order.

### 6.9 Automated Resolution Forensics & Verification
Contractor fraud is mitigated by `resolutionVerificationService.js`:
- Compares original complaint image ($I_{\text{before}}$) and resolution image ($I_{\text{after}}$).
- **Structural Similarity Index (SSIM):** Measures structural luminance and contrast variations between images.
- **Canny Edge Density Difference:** Computes the change in high-frequency edge gradients (e.g. cavity edges disappearing when a pothole is filled with asphalt).
- **Color Histogram Correlation:** Verifies asphalt dark tones or cleared ground signatures.
- If similarity falls below minimum threshold or matches identical duplicate image hashes, the resolution is flagged for supervisor audit.

---

## 7. Chronological Engineering Evolution (Phases 1 through 6)

Every feature in CivicLens was developed and hardened across six distinct engineering phases:

### Phase 1: MVP Foundation & Core Full-Stack Scaffolding
- Built the React 19 + Vite frontend and Node.js v24 + Express backend.
- Initialized MongoDB Atlas connection with Mongoose schemas for `Complaint` and `Incident`.
- Integrated basic Groq Cloud API for zero-shot text/image classification.
- Implemented Leaflet map integration for location picking and complaint display.

### Phase 2 (Phases 2A, 2B, 2C, 2C1): Multimodal AI Pipeline & Contract Formalization
- Introduced decoupled Visual and Textual feature extraction.
- Developed the **Tri-State Late Fusion Engine** (`CONFIRMED`, `PROVISIONAL`, `CONFLICTING`).
- Formalized the **Physical Severity Engine** and **Operational Priority Engine**.
- Standardized API contracts and schemas: eliminated hallucinated fields, unified `hazardDetected`, `physicalSeverity`, and `urgencyScore`.
- Enforced life-safety acute hazard isolation.

### Phase 3 (Phases 3.1, 3.2, 3.3, 3.4): Production Security & Access Hardening
- Implemented stateless JWT authentication and fail-closed Express middleware (`requireRole(['admin', 'authority'])`).
- Hardened all mutation endpoints: `/api/complaints/:id/resolve`, `/api/complaints/:id/status`, and authority queues.
- Deployed 7 sliding-window rate limiters (`express-rate-limit`) preventing submission flood and API exhaustion.
- Enforced zero secret leakage in code and logs; configured `process.env.ADMIN_DEFAULT_PASSWORD` for secure database seeding.
- Expanded automated regression testing to **684 assertions across 16 test suites**.

### Phase 4 (Phases 4A, 4B, 4C, 4D, 4E): Multimodal Resilience & Forensics
- Integrated local PyTorch `MobileNetV3` inference bridge (`civiclens_model.pt`) for zero-cloud resilience.
- Added bilingual Marathi/English voice input with Web Speech API and Groq Whisper fallback.
- Built the **Computer Vision Resolution Forensics Engine** (SSIM, Canny edge detection, color histograms).
- Replaced dummy hash simulations with genuine mathematical feature extraction.
- Developed the citizen dispute and anti-fake reopen mechanism.

### Phase 5 (Phases 5A, 5B, 5C, 5D): Real-World Benchmark & Statistical Evaluation
- Created an authoritative 200-sample municipal benchmark dataset (`BENCH-001` to `BENCH-200`) across PCMC Ward 20.
- Measured **Macro F1 Score:** **82.9%** (unweighted arithmetic mean of individual class F1-scores).
- Calculated **Brier Error Diagnostic:** **0.178346**, identifying raw model overconfidence on errors and formally establishing the strict null calibration policy (`calibratedProbability: null`).
- Verified **100% Acute Life-Safety Hazard Containment** (9/9 safety benchmark samples safely routed to Central Triage).
- Conducted the in-depth BENCH-185 modal conflict safety investigation.

### Phase 6: Final Integration, Mobile Ergonomics & Pilot Readiness
- Conducted multi-viewport responsiveness testing across 320px (compact phone), 390px (standard phone), 768px (tablet), and 1280px+ (desktop).
- Implemented WCAG 2.1 AA 44px tap targets across all interactive buttons and slider handles.
- Hardened WebRTC camera hardware stream lifecycles, ensuring explicit track termination on unmount.
- Implemented offline mock demonstration fallback in `api.js` for 100% crash-proof academic presentations.
- Completed comprehensive PCMC Ward 20 pilot readiness audit.

---

## 8. Complete REST API Reference & Data Contracts

All endpoints return a standardized JSON envelope:
- Success: `{ "success": true, ...data }`
- Failure: `{ "success": false, "error": "Human-readable error description" }`

### 8.1 Public Citizen Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/complaints` | None (Public) | Submit a new grievance with image, coordinates, description, and optional voice note. |
| `GET` | `/api/complaints/:trackingId` | None (Public) | Fetch complaint details and live timeline by public tracking ID (e.g. `CL-2026-A8F2`). |
| `GET` | `/api/complaints/check-duplicate` | None (Public) | Check for existing active complaints within radius before submission. |
| `POST` | `/api/complaints/:trackingId/upvote` | None (Public) | Upvote an existing complaint to avoid filing a duplicate. |
| `POST` | `/api/complaints/:trackingId/dispute` | None (Public) | File a citizen dispute with photo evidence against a fraudulent or incomplete resolution. |
| `GET` | `/api/complaints/public/feed` | None (Public) | Public feed of recent civic grievances in Ward 20 (excludes private PII). |

### 8.2 Authority Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/auth/login` | None | Officer login via email and password; returns JWT token and role payload. |
| `GET` | `/api/complaints/authority/queue` | JWT (`authority`) | Fetch prioritized complaint list scoped strictly to officer's assigned department. |
| `PATCH`| `/api/complaints/:id/status` | JWT (`authority`) | Update complaint status to `in_progress` or `assigned`. |
| `POST` | `/api/complaints/:id/resolve` | JWT (`authority`) | Submit resolution notes and after-repair photo proof; triggers forensics verification. |

### 8.3 Administrator Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/dashboard/stats` | JWT (`admin`) | Fetch high-level municipal KPIs (totals, resolution rates, average SLA times). |
| `GET` | `/api/dashboard/heatmap` | JWT (`admin`) | Geospatial coordinates and density metrics for Leaflet heatmap rendering. |
| `GET` | `/api/dashboard/hotspots` | JWT (`admin`) | Aggregated recurring problem clusters across PCMC Ward 20 localities. |
| `GET` | `/api/incidents` | JWT (`admin`) | View and manage parent incident clusters. |
| `GET` | `/api/auth/users` | JWT (`admin`) | Manage municipal officer and staff accounts. |

---

## 9. Security, Authentication & Production Hardening

1. **Fail-Closed Role Verification:**
   - Client-side route guards (`ProtectedRoute.jsx`) provide UX steering only.
   - All backend administrative mutations are protected by Express middleware verifying JWT tokens, cryptographic signatures, and database role claims.
2. **Rate Limiting Architecture:**
   - 7 independent sliding-window rate limiters prevent API spam:
     - Public complaint creation: 10 requests / 15 minutes per IP.
     - Public search & tracking: 60 requests / minute per IP.
     - Authority authentication: 5 failed attempts / 15 minutes per IP.
     - AI triage invocations: 20 requests / 15 minutes per IP.
3. **Database Injection & ReDoS Defense:**
   - All text inputs pass through `validator.escape()`.
   - Regular expression searches use sanitized query builders to prevent catastrophic backtracking.
4. **Wire Bloat & Projection Hygiene:**
   - High-volume list endpoints (`find()`, dashboard queries) explicitly exclude heavy Base64 image payloads:
     ```javascript
     Complaint.find(query).select('-imageUrl -resolutionImage');
     ```
   - Eliminates wire latency and prevents out-of-memory crashes on Node.js.

---

## 10. Replication Guide for Future AI Apps & Version 2.0 Roadmap

### 10.1 Step-by-Step Project Setup
To replicate CivicLens from scratch using this specification:

1. **Clone & Install Dependencies:**
   ```bash
   git clone <repo-url> civiclens
   cd civiclens
   
   # Setup backend
   cd server
   npm install
   
   # Setup frontend
   cd ../client
   npm install
   ```

2. **Configure Environment Variables:**
   Create `server/.env`:
   ```ini
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/civiclens?retryWrites=true&w=majority
   JWT_SECRET=your_super_secret_cryptographic_jwt_key_min_32_chars
   GROQ_API_KEY=gsk_your_groq_cloud_api_key_here
   ADMIN_DEFAULT_PASSWORD=your_initial_admin_password
   ```

   Create `client/.env`:
   ```ini
   VITE_API_URL=http://localhost:5000/api
   ```

3. **Initialize Database Indexes & Admin Seeding:**
   ```bash
   cd server
   node src/index.js
   # Indexes will be built automatically by Mongoose schemas.
   # Admin user is seeded automatically using ADMIN_DEFAULT_PASSWORD.
   ```

4. **Launch Local Servers:**
   - Backend: `npm start` in `server/` (runs on `http://localhost:5000`).
   - Frontend: `npm run dev` in `client/` (runs on `http://localhost:5173`).

---

### 10.2 Next-Gen "Version 2.0" Feature Roadmap
Future development teams and AI agents building advanced iterations of CivicLens should target these high-impact enhancements:

1. **Real-Time WebSocket / SSE Streaming:**
   - Replace 2.5s client polling with Server-Sent Events (SSE) or `socket.io` for instant authority queue alerts and citizen timeline updates.
2. **In-Browser Edge AI (ONNX Runtime Web / WebAssembly):**
   - Port `MobileNetV3` directly into the client browser via ONNX Runtime Web.
   - Evaluate defect category and image quality on the citizen's phone before network transmission, reducing cloud server compute to zero for invalid images.
3. **Automated WhatsApp & Telegram Chatbot Ingestion:**
   - Connect Twilio / WhatsApp Business API to allow citizens to file complaints by simply sending a photo and live location pin over WhatsApp.
4. **Municipal ERP & SAP Integration:**
   - Connect contractor work orders to PCMC municipal accounting systems.
   - Automatically tie contractor invoice release to AI Computer Vision Resolution Forensics verification.
5. **Continuous Dashcam & Municipal Fleet Scanning:**
   - Mount lightweight mobile edge cameras on municipal garbage collection trucks and city buses.
   - Automatically scan, map, and log road potholes and uncollected garbage across the entire city daily without requiring citizen action.
6. **Immutable Public Blockchain Audit Trail:**
   - Hash resolved complaint records to a public ledger (e.g. Polygon / IPFS) to create tamper-proof public transparency of municipal infrastructure performance.

---

**Report Authored By:** CivicLens AI Engineering Team  
**Consolidated Archive Date:** 22 November 2026  
**Document Status:** Permanent Authoritative Project Reference