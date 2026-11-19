# CivicLens Phase 3: Comprehensive API Contract Report

**Contract Baseline:** Version 2.3.4 / 3.0.0  
**Runtime:** Node.js v24 ESM / Express 4.21.2 / Mongoose 8.12.1  
**Target Environment:** Local (`localhost:5000`), Staging (Vercel Preview / Render Dev), Production (`civiclens-pcmc.vercel.app` / Render Production)

---

## 1. Global Standard Conventions

### 1.1 Response Envelope Standards
Every endpoint in CivicLens adheres to deterministic JSON envelopes:

- **Success Envelope:**
  ```json
  {
    "success": true,
    "message": "Human-readable confirmation message",
    ...data
  }
  ```
- **Error Envelope:**
  ```json
  {
    "success": false,
    "error": "Human-readable description of error or failure reason",
    "details": "Optional diagnostic details (suppressed in production)"
  }
  ```

### 1.2 Authentication & Authorization Headers
Protected endpoints require an `Authorization` header containing an issued JSON Web Token:
```http
Authorization: Bearer <jwt_token>
```
Tokens are signed with `JWT_SECRET` (HS256) and carry payload:
```json
{
  "id": "65f1a2b3c4d5e6f7a8b9c0d1",
  "name": "Rajesh Kumar",
  "role": "authority",
  "department": "Roads & Works"
}
```

### 1.3 HTTP Status Code Standards
- `200 OK`: Successful read or update.
- `201 Created`: Successful resource creation (complaint, officer).
- `400 Bad Request`: Input validation failure, malformed payload, or out-of-bounds parameters.
- `401 Unauthorized`: Missing, invalid, or expired JWT bearer token.
- `403 Forbidden`: Authenticated user lacks required role (e.g., citizen calling officer mutation).
- `404 Not Found`: Resource ID or tracking ID does not exist.
- `413 Payload Too Large`: Upload payload exceeds 15MB express limit or 10MB image limit.
- `429 Too Many Requests`: Sliding-window rate limit threshold exceeded.
- `500 Internal Server Error`: Unhandled server exception (stack trace sanitized).

---

## 2. Complaint Endpoints (`/api/complaints`)

### 2.1 Submit New Complaint (`POST /api/complaints`)
Public citizen submission endpoint protected by sliding-window rate limiter.

- **Access:** Public (Citizen)
- **Rate Limit:** 20 requests per 5 minutes per IP (`Retry-After: 300`)
- **Headers:** `Content-Type: application/json`
- **Request Body:**
  ```json
  {
    "description": "Severe deep pothole causing traffic jam near DY Patil college entrance",
    "category": "pothole",
    "address": "Dr. D. Y. Patil Campus, Sant Tukaram Nagar, Pimpri, Pune 411018",
    "ward": "Ward 20 (Sant Tukaram Nagar / Pimpri)",
    "zone": "Zone B (Pimpri Central)",
    "coordinates": [73.8159, 18.6231],
    "imageUrl": "data:image/jpeg;base64,...",
    "landmark": "Sant Tukaram Nagar Metro Station",
    "source": "community_qr"
  }
  ```
- **Validation Rules:**
  - `description`: String, required, minimum 5 characters.
  - `coordinates`: Array `[longitude, latitude]`, numbers, required. Longitude $\in [-180, 180]$, Latitude $\in [-90, 90]$.
  - `imageUrl`: Optional string. If data URI, must match `/^data:image\/(jpeg|jpg|png|webp);base64,/i` and maximum length $\le 14\text{ MB}$.
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "trackingId": "CL-20261117-ASGH",
    "complaint": {
      "_id": "673998b4c53c070f80bc2e30",
      "trackingId": "CL-20261117-ASGH",
      "status": "submitted",
      "category": "pothole",
      "subcategoryId": "ROAD-POTH",
      "decisionState": "CONFIRMED",
      "assignedDepartment": "Central Triage Desk",
      "routingStatus": "UNVERIFIED_JURISDICTION_HOLD",
      "isMerged": false,
      "mergedReportsCount": 1,
      "physicalSeverity": {
        "contractVersion": "2.3.4",
        "status": "CALCULATED",
        "score": 70,
        "derivedLegacySeverity": "high"
      },
      "operationalPriority": {
        "contractVersion": "2.3.4",
        "status": "UNAVAILABLE_INCOMPLETE_FACTORS",
        "score": null
      },
      "duplicateIntelligence": {
        "isCandidateDuplicate": false,
        "matchStatus": "DISTINCT_INCIDENT"
      },
      "createdAt": "2026-11-17T09:45:12.000Z"
    }
  }
  ```

---

### 2.2 Public Grievance Tracking (`GET /api/complaints/:trackingId`)
Public tracking endpoint with PII sanitization.

- **Access:** Public (Citizen)
- **Path Parameter:** `trackingId` (e.g. `CL-20261117-ASGH` or 24-hex MongoDB ObjectId).
- **Privacy Rule:** Administrative notification recipient ID is sanitized to `[REDACTED_PUBLIC_VIEW]`.
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "complaint": {
      "trackingId": "CL-20261117-ASGH",
      "status": "resolved",
      "category": "pothole",
      "subcategoryId": "ROAD-POTH",
      "resolutionNotes": "Pothole cold-mix asphalt patch laid and compacted by PCMC Ward 20 crew.",
      "resolutionImage": "/images/resolutions/pothole_after.jpg",
      "resolvedAt": "2026-11-17T10:15:00.000Z",
      "resolvedBy": {
        "name": "Rajesh Kumar",
        "department": "Roads & Works"
      },
      "resolutionAudit": {
        "autoCloseDeadline": "2026-11-19T10:15:00.000Z",
        "citizenConfirmationStatus": "PENDING_CITIZEN_CONFIRMATION"
      },
      "reviewFlags": {
        "notificationTracking": {
          "status": "DISPATCHED",
          "recipientType": "OFFICER_SMS_DIRECT",
          "recipientId": "[REDACTED_PUBLIC_VIEW]"
        }
      }
    }
  }
  ```

---

### 2.3 Filtered Complaints Feed (`GET /api/complaints`)
Query complaints feed with filtering, pagination, and ReDoS protection.

- **Access:** Public & Officer
- **Query Parameters:**
  - `status`: Optional string (`all`, `submitted`, `in_progress`, `resolved`, `rejected`).
  - `category`: Optional string (`all`, `pothole`, `garbage`, `drainage`, `streetlight`, `water_leak`, `other`).
  - `severity`: Optional string (`all`, `critical`, `high`, `medium`, `low`).
  - `search`: Optional string. Special regex characters are escaped on backend to prevent ReDoS.
  - `limit`: Integer, default 50.
  - `skip`: Integer, default 0.
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "count": 25,
    "total": 142,
    "complaints": [ ... ]
  }
  ```

---

### 2.4 Resolve Complaint (`PUT /api/complaints/:id/resolve`)
Authorized municipal resolution recording officer action, after-photo proof, and initiating 48-hour dispute window.

- **Access:** Protected (`authority`, `admin` roles required)
- **Headers:** `Authorization: Bearer <jwt_token>`
- **Request Body:**
  ```json
  {
    "resolutionNotes": "Asphalt bituminous overlay applied and roller compacted.",
    "resolutionImage": "/images/resolutions/pothole_after.jpg",
    "resolvedBy": {
      "name": "Rajesh Kumar",
      "department": "Roads & Infrastructure",
      "role": "authority"
    }
  }
  ```
- **Lifecycle Semantics:**
  - Resolving complaint automatically sets `resolvedAt: new Date()`.
  - Sets `resolutionAudit.autoCloseDeadline: new Date(Date.now() + 48 * 3600 * 1000)` (exactly 48 hours).
  - Sets `resolutionAudit.citizenConfirmationStatus: 'PENDING_CITIZEN_CONFIRMATION'`.
  - Cascades resolution to parent Incident and linked cluster reports.
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Complaint and all 1 merged cluster reports marked as resolved.",
    "adjustedCount": 1,
    "complaint": { ... }
  }
  ```

---

### 2.5 Citizen Dispute & Re-open Issue (`POST /api/complaints/:id/reopen`)
Anti-fake resolution citizen protection window.

- **Access:** Public (with tracking ID or complaint ID)
- **Request Body:**
  ```json
  {
    "disputeReason": "Pothole patch has sunken; road surface remains uneven and dangerous.",
    "disputeImage": "data:image/jpeg;base64,..."
  }
  ```
- **Safety Preconditions:**
  - `complaint.status` MUST be `resolved`. Attempting to dispute `submitted`, `in_progress`, or `rejected` tickets returns HTTP 400.
  - `complaint.resolvedAt` MUST be $\le 48\text{ hours}$ ago. Reopening after auto-close deadline returns HTTP 400.
- **State Changes Upon Dispute:**
  - `status`: Reverted to `in_progress`.
  - `disputed`: Set to `true`.
  - `disputeReason`: Persisted.
  - `reopenedCount`: Incremented by +1.
  - `resolutionImage`: Wiped (cleared to `''`).
  - `severity`: Escalated to `critical`.
  - `urgency`: Escalated to `immediate`.
  - `priorityScore`: Boosted by +15 points.
  - `resolutionAudit.citizenConfirmationStatus`: Set to `'DISPUTED_BY_CITIZEN'`.
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Complaint re-opened and escalated with +15 Priority Score boost.",
    "complaint": { ... }
  }
  ```

---

### 2.6 Citizen Satisfaction & Rating (`POST /api/complaints/:id/verify-resolution`)
Citizen feedback verification on resolved grievances.

- **Access:** Public
- **Request Body:**
  ```json
  {
    "rating": 5,
    "feedback": "Work was completed promptly. Road is completely smooth."
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Resolution verified by citizen.",
    "complaint": {
      "citizenVerified": true,
      "citizenRating": 5,
      "citizenFeedback": "Work was completed promptly. Road is completely smooth.",
      "resolutionAudit": {
        "citizenConfirmationStatus": "CONFIRMED_BY_CITIZEN",
        "confirmedAt": "2026-11-17T10:30:00.000Z"
      }
    }
  }
  ```

---

## 3. Incident & Endorsement Endpoints (`/api/incidents`)

### 3.1 Citizen Endorsement ("+1 Me Too") (`POST /api/incidents/:id/upvote`)
Community confirmation of existing issues without ticket collapsing.

- **Access:** Public (Citizen)
- **Path Parameter:** `id` (Incident ObjectId, Complaint ObjectId, or Complaint Tracking ID).
- **Request Body:**
  ```json
  {
    "source": "web_citizen",
    "notes": "Experienced severe waterlogging at same location."
  }
  ```
- **Audit & Anti-Merge Semantics:**
  - Increments `incident.reportCount`.
  - Re-evaluates frequency factor weight (12 to 25 pts).
  - Appends audit entry into `incident.communityEndorsements` and linked complaints:
    ```json
    {
      "endorsedAt": "2026-11-17T10:45:00.000Z",
      "source": "web_citizen",
      "clientIpHash": "a1b2c3d4e5f60718",
      "trackingId": "CL-20261117-ASGH",
      "notes": "Experienced severe waterlogging at same location."
    }
    ```
  - **Zero-Merge Invariant:** Does NOT merge or collapse complaints. `complaint.isMerged` remains strictly `false`.
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Upvote recorded (+1 Me Too). Priority score increased.",
    "incident": { ... }
  }
  ```

---

### 3.2 Update Incident Status (`PUT /api/incidents/:id/status`)
Municipal dispatch and operational workflow updates.

- **Access:** Protected (`authority`, `admin` roles required)
- **Headers:** `Authorization: Bearer <jwt_token>`
- **Request Body:**
  ```json
  {
    "status": "in_progress",
    "note": "Field inspection team dispatched to site."
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Incident status updated to in_progress.",
    "incident": { ... }
  }
  ```

---

## 4. Authentication Endpoints (`/api/auth`)

### 4.1 Administrator & Officer Login (`POST /api/auth/login`)
Brute-force protected authentication endpoint issuing JWT tokens.

- **Access:** Public
- **Rate Limit:** 10 requests per 1 minute per IP (`Retry-After: 60`)
- **Request Body:**
  ```json
  {
    "email": "admin@civiclens.in",
    "password": "<admin_password>"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "673998b4c53c070f80bc2e22",
      "name": "Shailesh Bhabad",
      "email": "admin@civiclens.in",
      "role": "admin",
      "department": "Municipal Administration",
      "zone": "Zone A (PCMC)"
    }
  }
  ```

---

### 4.2 Officer Roster Management (`POST /api/auth/authorities`)
Administrative creation of field authority accounts.

- **Access:** Protected (`admin` role strictly required)
- **Headers:** `Authorization: Bearer <jwt_token>`
- **Request Body:**
  ```json
  {
    "name": "Sunil Gavaskar",
    "email": "s.gavaskar@pcmc.gov.in",
    "department": "Roads & Works",
    "zone": "Zone B (Pimpri Central)"
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "message": "Officer Sunil Gavaskar registered successfully in database.",
    "officer": {
      "_id": "673998b4c53c070f80bc2e99",
      "name": "Sunil Gavaskar",
      "email": "s.gavaskar@pcmc.gov.in",
      "role": "authority",
      "department": "Roads & Works",
      "zone": "Zone B (Pimpri Central)",
      "isActive": true
    }
  }
  ```
