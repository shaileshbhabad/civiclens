---
description: Frontend engineering rules, component architecture, Leaflet map handling, and React performance for CivicLens
trigger: glob
globs: "**/client/**"
---

# CivicLens Frontend Engineering Rules

## 1. Stack & Architecture
- **Framework:** React 19.2 (`react`), Vite 8, React Router v7 (`react-router-dom`), Tailwind CSS v4 (`@tailwindcss/vite`), Leaflet 1.9, Recharts 3.10.
- **Root Component:** Keep [App.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/App.jsx) lightweight by lazy-loading all page routes (`React.lazy`) with `Suspense` fallbacks.
- **Bilingual Support:** Preserve English and Marathi (`mr`) dictionaries in [LanguageContext.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/context/LanguageContext.jsx). Never hardcode untranslated strings in user-facing views.

## 2. Rendering & Performance Optimization
- **Code Splitting:** Separate administrative and chart chunks (`recharts`, admin pages) from the public citizen reporting bundle.
- **Avoid Render Cascades:** Do not call `setState` synchronously within a `useEffect` on route transitions. Initialize state derived from props during render.
- **Map & Canvas Lifecycle:**
  - In [LocationPickerMap.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/components/LocationPickerMap.jsx) and [IncidentHeatmap.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/components/IncidentHeatmap.jsx), always destroy the Leaflet map instance (`map.remove()`) and clear timers in the `useEffect` cleanup return.
  - When rendering dense markers in `IncidentHeatmap`, use Canvas renderer or clustering instead of injecting hundreds of animated SVG DOM nodes.
- **Media Streams & In-App Camera:**
  - In [ComplaintForm.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/ComplaintForm.jsx), ensure WebRTC media stream tracks are stopped immediately upon modal close or photo capture (`stream.getTracks().forEach(t => t.stop())`).
  - Always revoke temporary object URLs (`URL.revokeObjectURL`) to prevent mobile memory leaks.

## 3. Network & API Hygiene
- **Polling Throttling:** In [TrackComplaint.jsx](file:///c:/Users/Shailesh/Antigravity/Civiclens/client/src/pages/citizen/TrackComplaint.jsx), never poll faster than 5 seconds without user interaction. Pause polling when the document is hidden (`document.visibilityState === 'hidden'`).
- **Debounced Geospatial Calls:** When dragging map markers, debounce duplicate checking (`api.checkDuplicateComplaints`) by at least 400ms to avoid flooding backend geospatial queries.
