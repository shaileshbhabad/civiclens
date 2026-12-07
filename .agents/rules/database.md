---
description: MongoDB Atlas, Mongoose schema, indexing, and geospatial query rules for CivicLens
trigger: glob
globs: "**/server/src/models/**, **/server/src/config/db.js, **/server/src/controllers/**"
---

# CivicLens Database & Query Engineering Rules

## 1. Schema & Data Preservation
- **Preserve Existing Records:** Never execute destructive operations, dropped collections, or unverified deletions against the MongoDB Atlas cluster.
- **GeoJSON Standard:** Location coordinates must strictly follow GeoJSON format: `[longitude, latitude]`. Do not invert coordinate ordering.

## 2. Query Optimization & Aggregations
- **Eliminate N+1 Sequential Queries:** In [dashboardController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/dashboardController.js), avoid sequential date loops with repeated `countDocuments()`. Use atomic `$facet` and `$group` aggregations with `$dateToString`.
- **Mandatory Projections:** List queries (`Complaint.find()`, `Incident.find()`) must explicitly exclude image fields (`.select('-imageUrl -resolutionImage')`) to avoid wire bloat and high memory consumption.
- **Native Geospatial Queries:** In `checkDuplicateComplaints`, replace in-memory JavaScript Haversine loops with native MongoDB `$near` or `$geoWithin` queries using the indexed `2dsphere` location field.

## 3. Index Hygiene & Maintenance
- **Avoid Redundant Indexes:** Do not add standalone single-field indexes if the field is already the prefix of a compound index:
  - `{ status: 1 }` is subsumed by `{ status: 1, createdAt: -1 }`.
  - `{ category: 1 }` is subsumed by `{ category: 1, severity: 1 }`.
  - `{ priorityScore: -1 }` is subsumed by `{ priorityScore: -1, status: 1 }`.
- **Query Plan Verification:** Always verify query performance using `.explain("executionStats")` before adding new indexes. Never delete indexes without explicit approval.
