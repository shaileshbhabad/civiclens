# CivicLens Full-Stack System Architecture

## 1. High-Level Architectural Diagram

```mermaid
flowchart TD
    subgraph Presentation ["Presentation Tier (React 19 + Vite 8)"]
        CitizenUI["Citizen Portal\n- Zero-Login ReportForm\n- Bilingual UI (EN/MR)\n- WebRTC Camera\n- Live TrackComplaint"]
        AdminUI["Authority & Admin Portal\n- IncidentHeatmap (Leaflet)\n- HotspotRadar\n- AdminAnalytics (Recharts)\n- Authority Management"]
        ClientState["Client State & Caching\n- AuthContext (JWT)\n- LanguageContext\n- api.js Cache (12s TTL)"]
    end

    subgraph Gateway ["Application Gateway & Backend (Express 4 on Render)"]
        SecurityMW["Security Middleware\n- Helmet (Headers)\n- Compression (Gzip)\n- CORS Whitelist"]
        BodyParser["Body Parsers\n- JSON Parser\n- Scoped Upload Limits"]
        SpeedCache["Speed-Tier Cache (cache.js)\n- In-Memory Route Cache\n- Sub-2ms Hits"]
        APIRoutes["Express API Routes\n- /api/complaints\n- /api/incidents\n- /api/dashboard\n- /api/auth"]
        Controllers["Controllers & Business Logic\n- complaintController\n- incidentController\n- dashboardController\n- authController"]
    end

    subgraph AIServices ["AI & Vision Tier"]
        GroqVision["Groq Cloud SDK\n- Qwen 2.5 27B Vision\n- GPT-OSS 120B Text\n- Voice NLP Dispatch"]
        LocalModel["Local PyTorch Engine\n- MobileNetV3 (civiclens_model.pt)\n- 91.6% Pothole/Garbage Accuracy"]
        Forensics["Resolution Forensics\n- Before/After Defect Verification"]
    end

    subgraph Persistence ["Persistence Tier (MongoDB Atlas M0/Shared AWS Mumbai)"]
        ComplaintsColl[("complaints Collection\n- 2dsphere Geospatial Index\n- Tracking ID Unique Index\n- Status Compound Index")]
        IncidentsColl[("incidents Collection\n- Clustered Complaints Array\n- Dynamic Priority Score Index\n- Department Status Index")]
        UsersColl[("users Collection\n- Admin & Authority Accounts\n- Bcrypt Password Hashing")]
    end

    Presentation -->|REST APIs over HTTPS| Gateway
    Gateway -->|Multimodal API Requests| GroqVision
    Gateway -->|Python Child Process / ONNX| LocalModel
    Gateway -->|Mongoose Wire Protocol| Persistence
```

---

## 2. Component Specifications

### 2.1 Frontend Architecture (`client/`)
- **Technology Stack:** React 19 (`react: ^19.2.8`), Vite 8, React Router v7 (`react-router-dom: ^7.18.4`), Tailwind CSS v4 (`@tailwindcss/vite`).
- **State Management:** React Context API for global session state (`AuthContext`), localization (`LanguageContext`), and institutional theme styling (`ThemeContext`).
- **GIS Mapping:** Leaflet 1.9 (`leaflet`) with OpenStreetMap tiles, custom pulsing HTML markers, and thermal circle overlays.
- **Charts:** Recharts 3.10 for categorical breakdowns, 7-day velocity trends, and department SLA comparisons.
- **Client Cache:** In-memory `Map` inside `api.js` (12-second TTL) providing instant screen navigation for frequent mobile reads.

### 2.2 Backend Architecture (`server/`)
- **Runtime:** Node.js v24 ESM (`"type": "module"`), Express 4.21.2.
- **Controller-Service Pattern:** Route definitions delegate request handling to controller functions, which coordinate between Mongoose models and AI services.
- **Speed-Tier Cache:** In-memory `CacheService` in `server/src/config/cache.js` providing sub-2ms response times for dashboard aggregate metrics and hotspot radar endpoints.

### 2.3 AI & Machine Learning Pipeline
- **Dual-Tier Verification:**
  1. **Local PyTorch MobileNetV3:** User-trained municipal classifier (`civiclens_model.pt`, 6.73 MB, 91.66% validation accuracy) recognizing pothole, non-pothole, garbage, and clean surfaces.
  2. **Groq Cloud LPU Multimodal Vision:** `qwen/qwen3.8-27b` multimodal model for visual hazard scoring (0–100), visual feature extraction, and municipal defect classification.
  3. **Rule-Based Fallback Engine:** Municipal heuristic scoring engine triggered automatically when external AI services are offline or unconfigured.

### 2.4 Persistence Layer (`MongoDB Atlas`)
- Hosted on MongoDB Atlas AWS Mumbai cluster.
- Implements GeoJSON 2dsphere indexing for geospatial proximity searches and compound B-tree indexes for fast dashboard sorting.
