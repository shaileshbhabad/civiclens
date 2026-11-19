---
name: frontend-optimization
description: Step-by-step optimization runbook for the CivicLens React 19 frontend covering bundle splitting, Leaflet map cleanup, Recharts rendering, and mobile performance.
---

# CivicLens Frontend Optimization Runbook

Use this skill when auditing, profiling, or optimizing the CivicLens client application (`client/`).

## Core Principles
- Preserve all existing UI features, bilingual (EN/MR) localization, and responsive layouts.
- Measure bundle sizes and rendering metrics before and after changes.
- Never introduce unnecessary third-party UI libraries.

---

## Optimization Workflows

### 1. Bundle Size Reduction & Route-Based Code Splitting
1. **Analyze Current Chunks:**
   Run `cd client && npm run build` to view current asset distribution.
2. **Implement `React.lazy` on Routes:**
   In [client/src/App.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/App.jsx), convert static page imports into dynamic imports:
   ```javascript
   const HomePage = React.lazy(() => import('./pages/HomePage'));
   const ComplaintForm = React.lazy(() => import('./pages/citizen/ComplaintForm'));
   const TrackComplaint = React.lazy(() => import('./pages/citizen/TrackComplaint'));
   const AdminDashboard = React.lazy(() => import('./pages/admin/AdminDashboard'));
   const AdminAnalytics = React.lazy(() => import('./pages/admin/AdminAnalytics'));
   ```
3. **Configure Vite Chunking Strategy:**
   In [client/vite.config.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/vite.config.js), configure manual chunks for heavy vendor packages:
   - Split `recharts` and D3 libraries into a separate `vendor-charts` chunk.
   - Split `leaflet` into a `vendor-leaflet` chunk.
4. **Verification:** Verify that the initial entry chunk for citizen reporting is reduced below 250 kB.

### 2. Leaflet Map Memory & DOM Optimization
1. **Verify Map Destruction Lifecycle:**
   In [LocationPickerMap.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/components/LocationPickerMap.jsx) and [IncidentHeatmap.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/components/IncidentHeatmap.jsx):
   - Ensure the `useEffect` cleanup handler calls `mapInstanceRef.current.remove()`.
   - Clear all timeout references (`clearTimeout(timer)`).
2. **Dense Marker Performance:**
   In `IncidentHeatmap.jsx`, replace heavy SVG DOM `divIcon` elements with Leaflet Canvas markers or marker clustering when incident count exceeds 50.

### 3. Mobile Low-Memory & Camera Optimization
1. **Canvas Heap Management:**
   In [ComplaintForm.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/ComplaintForm.jsx), review `compressImageForUpload`:
   - Avoid creating multiple concurrent large Data URL strings in V8 memory.
   - Convert canvas output to Blobs (`canvas.toBlob()`) and use `FormData` streaming to minimize peak heap allocation on low-RAM mobile devices.
2. **WebRTC Track Teardown:**
   Ensure `stream.getTracks().forEach(track => track.stop())` is called every time the camera modal closes.

### 4. Adaptive Polling & Network Hygiene
1. **Smart Backoff in TrackComplaint:**
   In [TrackComplaint.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/TrackComplaint.jsx):
   - Replace rigid 2.5-second polling with adaptive backoff (e.g. 5s for first 2 minutes, then 15s).
   - Pause polling entirely when the browser tab is hidden:
     ```javascript
     if (document.hidden) return;
     ```
