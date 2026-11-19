---
name: backend-optimization
description: Optimization runbook for the CivicLens Node.js/Express backend covering latency reduction, query aggregation, projection hygiene, and targeted cache invalidation.
---

# CivicLens Backend Optimization Runbook

Use this skill when auditing, profiling, or optimizing the CivicLens server application (`server/`).

## Core Principles
- Preserve all existing REST API contracts and response schemas.
- Do not make breaking changes to endpoint paths or JSON payload formats.
- Eliminate sequential database bottlenecks and non-blocking event-loop hazards.

---

## Optimization Workflows

### 1. Eliminating Sequential Query Bottlenecks in Dashboard Stats
1. **Locate Hotspot:**
   In [server/src/controllers/dashboardController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/dashboardController.js) (`getDashboardStats`), locate the 7-day sequential date loop.
2. **Refactor to Atomic Aggregations:**
   Replace the 14 sequential `countDocuments()` calls with a single MongoDB `$group` aggregation pipeline:
   ```javascript
   const sevenDaysAgo = new Date();
   sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

   const trendAgg = await Complaint.aggregate([
     { $match: { createdAt: { $gte: sevenDaysAgo } } },
     {
       $group: {
         _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
         complaints: { $sum: 1 },
         resolved: { $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] } }
       }
     },
     { $sort: { _id: 1 } }
   ]);
   ```
3. Combine overall counts using `$facet` to collapse 21 sequential round trips into 1–2 parallel queries.

### 2. Payload Projection Hygiene
1. **Locate Unprojected List Queries:**
   Inspect `getAllComplaints` and `getMyComplaints` in [complaintController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js) and `detectHotspots` in [hotspotService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/hotspotService.js).
2. **Apply Field Projections:**
   Ensure queries exclude multi-megabyte image fields unless specifically requesting single incident/complaint details:
   ```javascript
   Complaint.find(filter)
     .select('-imageUrl -resolutionImage -disputeImage')
     .sort({ createdAt: -1 })
     .skip(skip)
     .limit(limit);
   ```

### 3. Targeted Cache Management
1. **Inspect Cache Architecture:**
   Review [server/src/config/cache.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/config/cache.js).
2. **Implement Bounded LRU Eviction:**
   - Add a maximum key limit (e.g., 500 keys) and time-based sweeping to prevent unbounded memory growth.
3. **Prefix-Scoped Invalidation:**
   - Replace blanket `serverCache.invalidateAll()` calls on complaint creation with prefix invalidations: `serverCache.clearByPrefix('dashboard:')` and `serverCache.clearByPrefix('incidents:')`.

### 4. Non-Blocking File & Process I/O
1. Audit all controller handlers for synchronous `fs.writeFileSync` or `fs.readFileSync` calls.
2. Convert file operations to async `fs.promises` or direct streaming pipelines to keep the Node.js event loop unblocked.
