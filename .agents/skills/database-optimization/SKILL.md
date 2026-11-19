---
name: database-optimization
description: Database and geospatial query optimization runbook for CivicLens MongoDB Atlas and Mongoose schemas, index hygiene, and query plan profiling.
---

# CivicLens Database & Geospatial Optimization Runbook

Use this skill when auditing, profiling, or optimizing MongoDB Atlas queries, Mongoose models, and geospatial indexes.

## Core Principles
- Never drop collections or delete data in the live MongoDB Atlas cluster.
- Never modify or remove database indexes without explicit user approval.
- Always inspect execution statistics via `.explain("executionStats")` before recommending index alterations.

---

## Optimization Workflows

### 1. Geospatial Query Optimization (`2dsphere`)
1. **Locate Duplicate Detection Routine:**
   Inspect `checkDuplicateComplaints` in [server/src/controllers/complaintController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L638-L704).
2. **Identify In-Memory Anti-Pattern:**
   Notice that the current code loads `limit(100)` complaints and computes Haversine distance in a JavaScript for-loop.
3. **Refactor to Native MongoDB Spatial Operators:**
   Query using `$near` or `$geoWithin` against the indexed `location` field:
   ```javascript
   const nearby = await Complaint.find({
     location: {
       $near: {
         $geometry: { type: 'Point', coordinates: [targetLng, targetLat] },
         $maxDistance: Number(radius) // in meters
       }
     },
     status: { $nin: ['rejected', 'resolved'] }
   })
   .select('-imageUrl -resolutionImage')
   .limit(10);
   ```

### 2. Index Hygiene & Deduplication
1. **Audit Schema Indexes:**
   Review index definitions in [Complaint.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/models/Complaint.js) and [Incident.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/models/Incident.js).
2. **Identify Redundant Prefixes:**
   - In `Complaint.js`: Remove redundant `{ status: 1 }` (line 43) because compound index `{ status: 1, createdAt: -1 }` (line 180) already indexes `status` as its prefix.
   - In `Complaint.js`: Remove redundant `{ category: 1 }` (line 26) because compound index `{ category: 1, severity: 1 }` (line 182) already covers it.
   - In `Incident.js`: Remove redundant `{ priorityScore: -1 }` (line 30) because compound index `{ priorityScore: -1, status: 1 }` (line 154) covers it.
3. **Benchmark Write Impact:**
   Document the reduction in index maintenance overhead on document inserts and updates.

### 3. Text Search Indexing for Complaints
1. **Inspect Search Filter:**
   In `getAllComplaints`, text search queries `trackingId`, `description`, and `address` using `$regex`.
2. **Evaluate Text Index Alternative:**
   Evaluate adding a compound text index `{ trackingId: "text", description: "text", address: "text" }` to eliminate full collection scans (`COLLSCAN`) on large complaint archives.
