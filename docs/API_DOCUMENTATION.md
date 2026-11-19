# CivicLens REST API Documentation

Base URL in Production: `https://<render-backend-domain>/api`  
Base URL in Local Dev: `http://localhost:5000/api`

---

## 1. System & Health Endpoints

### `GET /api/health`
Checks server and database connectivity.
- **Auth:** Public
- **Response:**
  ```json
  {
    "status": "ok",
    "service": "CivicLens API Server",
    "database": "MongoDB Active",
    "timestamp": "2026-11-15T06:00:00.000Z"
  }
  ```

### `GET /api/groq/status`
Reports Groq Cloud API configuration and active model IDs.
- **Auth:** Public
- **Response:**
  ```json
  {
    "success": true,
    "groq": {
      "configured": true,
      "status": "online",
      "visionModel": "qwen/qwen3.8-27b",
      "textModel": "openai/gpt-oss-120b"
    }
  }
  ```

---

## 2. Complaint Endpoints (`/api/complaints`)

### `POST /api/complaints`
Submits a new civic grievance. Triggers local MobileNetV3 and Groq multimodal vision analysis, computes dynamic priority score, and clusters duplicate incidents within 150m.
- **Auth:** Public (Zero-Login)
- **Request Body:**
  ```json
  {
    "description": "Deep jagged cavity on road causing traffic slowdown",
    "imageUrl": "data:image/jpeg;base64,...",
    "category": "pothole",
    "address": "Sant Tukaram Nagar, Pimpri, Pune 411018",
    "ward": "Ward 20 (Sant Tukaram Nagar)",
    "coordinates": [73.8159, 18.6231],
    "landmark": "Near Metro Pillar 42"
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "trackingId": "CL-20261115-A9K2",
    "complaint": { ... }
  }
  ```

### `GET /api/complaints/:trackingId`
Retrieves complaint details and linked incident cluster by tracking ID or MongoDB `_id`.
- **Auth:** Public
- **Query Params:** `_t` (timestamp for cache-busting)
- **Response (200 OK):** `{ "success": true, "complaint": { ... } }`

### `GET /api/complaints`
Retrieves paginated list of complaints with optional status, category, severity, and text search filters.
- **Auth:** Public (Audit Recommended: Restrict to Authority)
- **Query Params:** `status`, `category`, `severity`, `search`, `limit` (default 50), `skip` (default 0)
- **Response (200 OK):** `{ "success": true, "count": 50, "total": 128, "complaints": [ ... ] }`

### `GET /api/complaints/nearby-duplicates`
Pre-submission geospatial duplicate scanner within specified radius.
- **Auth:** Public
- **Query Params:** `lat` (number), `lng` (number), `category` (string), `radius` (number, default 220)
- **Response (200 OK):** `{ "success": true, "duplicates": [ ... ] }`

### `POST /api/complaints/voice-process`
Translates and extracts structured grievance fields from spoken multilingual audio transcripts.
- **Auth:** Public
- **Request Body:** `{ "transcript": "संत तुकाराम नगरजवळ रस्त्यावर मोठा खड्डा पडला आहे" }`
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "translatedEnglish": "Large pothole on the road near Sant Tukaram Nagar",
      "category": "pothole",
      "detectedLanguage": "Marathi",
      "urgency": "within_24h"
    }
  }
  ```

### `POST /api/complaints/:id/reopen`
Invokes the 48-Hour Anti-Fake Resolution Citizen Dispute Window.
- **Auth:** Public (Citizen)
- **Request Body:**
  ```json
  {
    "disputeReason": "Pothole was only covered with loose mud and washed out in rain.",
    "disputeImage": "data:image/jpeg;base64,..."
  }
  ```
- **Response (200 OK):** Status reverted to `in_progress`, priority score boosted +15.

### `POST /api/complaints/:id/verify-resolution`
Citizen satisfaction confirmation and star rating.
- **Auth:** Public (Citizen)
- **Request Body:** `{ "rating": 5, "feedback": "Road resurfacing verified cleanly done." }`
- **Response (200 OK):** `{ "success": true, "complaint": { ... } }`

### `POST /api/complaints/:id/verify-resolution-ai`
Runs computer vision forensic verification between before and after images.
- **Auth:** Public
- **Response (200 OK):** `{ "success": true, "verification": { ... } }`

---

## 3. Incident & Clustering Endpoints (`/api/incidents`)

### `GET /api/incidents`
Retrieves consolidated incident clusters sorted by `priorityScore: -1`.
- **Auth:** Public (Cached 15s via Speed-Tier Cache)
- **Query Params:** `status`, `category`, `severity`, `department`, `limit` (default 50)
- **Response (200 OK):** `{ "success": true, "count": 12, "incidents": [ ... ] }`

### `GET /api/incidents/:id`
Retrieves single incident with all merged child complaints populated.
- **Auth:** Public
- **Response (200 OK):** `{ "success": true, "incident": { ... } }`

### `PUT /api/incidents/:id/status`
Updates incident lifecycle status (`open`, `assigned`, `in_progress`, `resolved`, `closed`). Cascades status updates to all linked complaints in the cluster.
- **Auth:** Recommended: `admin` / `authority` JWT
- **Request Body:** `{ "status": "resolved", "note": "Bituminous patching completed.", "resolutionImage": "..." }`
- **Response (200 OK):** `{ "success": true, "incident": { ... } }`

### `POST /api/incidents/:id/upvote`
Records a citizen "+1 Me Too" upvote on an existing incident, dynamically increasing priority score.
- **Auth:** Public
- **Response (200 OK):** `{ "success": true, "incident": { ... } }`

---

## 4. Dashboard & Analytics Endpoints (`/api/dashboard`)

### `GET /api/dashboard/stats`
Aggregated municipal metrics, category breakdown, 7-day complaint/resolution velocity trend, and department throughput.
- **Auth:** Public (Cached 30s)
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "stats": {
      "totalComplaints": 42,
      "totalIncidents": 18,
      "openIncidents": 6,
      "resolvedComplaints": 36,
      "complaintsByCategory": [ ... ],
      "complaintsTrend": [ ... ],
      "departmentPerformance": [ ... ]
    }
  }
  ```

### `GET /api/dashboard/hotspots`
Spatial cluster radar scanning high defect concentrations within customizable radii (150m–500m).
- **Auth:** Public (Cached 30s)
- **Query Params:** `radius` (number, default 350)
- **Response (200 OK):** `{ "success": true, "count": 6, "radiusMeters": 350, "hotspots": [ ... ] }`

---

## 5. Authentication & Authority Management (`/api/auth`)

### `POST /api/auth/login`
Authenticates system administrator credentials.
- **Auth:** Public
- **Request Body:** `{ "email": "admin@civiclens.in", "password": "..." }`
- **Response (200 OK):** `{ "success": true, "token": "<JWT_STRING>", "user": { ... } }`

### `GET /api/auth/authorities`
Lists registered field authority officers.
- **Auth:** Recommended: `admin` JWT
- **Response (200 OK):** `{ "success": true, "authorities": [ ... ] }`

### `POST /api/auth/authorities`
Registers a new field authority officer in MongoDB.
- **Auth:** Recommended: `admin` JWT
- **Request Body:** `{ "name": "...", "email": "...", "department": "Roads", "zone": "Zone B" }`
- **Response (201 Created):** `{ "success": true, "officer": { ... } }`
