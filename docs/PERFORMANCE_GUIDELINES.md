# CivicLens Performance Engineering Guidelines

This document outlines performance baselines, profiling procedures, and architectural optimization standards for CivicLens.

---

## 1. Measured Performance Baselines

The following baselines were established through direct empirical measurement during the technical audit:

| Metric | Measured Baseline | Target Standard | Primary Bottleneck |
|---|---|---|---|
| **Frontend Production Bundle** | **1,323.79 kB** (352.88 kB gzip) | **<250 kB** entry chunk | Monolithic static imports in `App.jsx`; heavy Recharts & Leaflet vendor chunks in main bundle |
| **Local Model Cold Start** | **37.73 seconds** | **<30 ms** per inference | Cold Python interpreter boot & PyTorch C++ DLL loading per request |
| **Atlas Network Roundtrip** | **3,960 ms** | **<100 ms** (co-located) | Cross-region cloud latency between test runner and Atlas AWS Mumbai cluster |
| **Dashboard Stats Latency** | **~80,000 ms** (cold cache) | **<300 ms** | 21 sequential round trips (14 sequential `countDocuments` calls in a 7-day loop) |
| **Tracking Polling Frequency** | **Every 2.5 seconds** | **Adaptive (5s–15s)** | Unconditioned polling appending `_t=Date.now()` |

---

## 2. Frontend Performance Standards

### 2.1 Route-Based Code Splitting
- Never statically import all pages in `App.jsx`.
- Use `React.lazy()` for all route components, isolating heavy charting libraries (`Recharts`) and administrative control panels into secondary chunks loaded on demand.

### 2.2 Leaflet Map Lifecycle & Memory Management
- **Map Cleanup:** Every Leaflet map instance must be destroyed on unmount:
  ```javascript
  return () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }
  };
  ```
- **Marker Density:** When displaying >50 incidents in `IncidentHeatmap.jsx`, avoid injecting hundreds of animated SVG DOM nodes (`divIcon`). Use Leaflet Canvas renderer mode (`preferCanvas: true`) or marker clustering.

### 2.3 Mobile Memory & Canvas Compression
- In `ComplaintForm.jsx`, avoid holding multiple concurrent 10MB Base64 strings in memory.
- Prefer `canvas.toBlob()` over `canvas.toDataURL()` to minimize garbage-collection pauses on low-memory mobile devices.

---

## 3. Backend & Database Performance Standards

### 3.1 Eliminating Sequential Query Amplification
- Never write sequential queries inside loops against MongoDB.
- Use atomic aggregation pipelines with `$facet` and `$group`:
  ```javascript
  // Batch 7-day trend into a single aggregation
  const trend = await Complaint.aggregate([
    { $match: { createdAt: { $gte: sevenDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        complaints: { $sum: 1 },
        resolved: { $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] } }
      }
    }
  ]);
  ```

### 3.2 Mandatory Query Projections
- List queries (`Complaint.find()`, `Incident.find()`) must never load Base64 image fields.
- Always append `.select('-imageUrl -resolutionImage -disputeImage')`.

### 3.3 Native Geospatial Indexing
- Use indexed MongoDB geospatial operators (`$near` / `$geoWithin`) rather than loading records into memory and computing distance using manual JavaScript loops.
