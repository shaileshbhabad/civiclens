# CivicLens: Municipal Grievance Redressal & Resolution Verification Platform

## 1. Executive Summary & Mission
**CivicLens** is an intelligent, smart-city civic-tech e-governance platform designed for Urban Local Bodies (ULBs) such as the Pimpri-Chinchwad Municipal Corporation (PCMC) and Pune Municipal Corporation (PMC).

The system addresses the three most critical structural breakdowns in legacy municipal portals:
1. **High Citizen Barriers:** Legacy systems mandate tedious multi-step registration and OTPs that exclude daily wage workers and non-English speakers. CivicLens enables **zero-login reporting** with complete bilingual (**English & Marathi**) interfaces and multilingual voice input (**Marathi, Hindi, English**).
2. **Helpline Congestion from Duplicate Complaints:** When public infrastructure fails in busy transit corridors, municipal authorities receive dozens of identical tickets. CivicLens runs **pre-submission geospatial duplicate detection (150m–220m)**, clustering redundant reports into a single incident and allowing citizens to add a "+1 Me Too" upvote.
3. **Unverifiable "Fake Resolutions":** Contractors frequently mark grievances as "Resolved" without physical remediation. CivicLens introduces interactive **Before vs. After visual resolution verification**, audited by AI forensics and protected by an enforceable **48-Hour Citizen Dispute Window**.

---

## 2. Institutional Anchoring & Locality Scope
- **Anchor Municipal Body:** Pimpri-Chinchwad Municipal Corporation (PCMC).
- **Primary Demonstration Sector:** **Ward 20 (Pimpri Central / Sant Tukaram Nagar - PIN 411018)**.
- **Key Locality Anchors:**
  - Dr. D. Y. Patil College Campus & Tech Corridor (`[73.8159, 18.6231]`)
  - YCM Hospital Emergency & Ambulance Corridor (`[73.8208, 18.6220]`)
  - Sant Tukaram Nagar Metro Station & Transit (`[73.8158, 18.6146]`)
  - Vallabh Nagar MSRTC Bus Stand Road (`[73.8190, 18.6185]`)
  - Nehrunagar PCMC Sports Complex & Chowk (`[73.8230, 18.6280]`)

---

## 3. Core Functional Capabilities

### Citizen Facing
- **Zero-Login Quick Reporting:** Geotagged issue reporting with automated address reverse-geocoding.
- **Multilingual Voice-to-Text:** Voice input with real-time translation and category inference.
- **Client-Side Anti-Fraud Quality Inspection:** HTML5 Canvas image quality analysis checking brightness, blur, and solid-color fraudulent screens before upload.
- **Live Ticket Tracking:** Real-time tracking via tracking ID (`CL-YYYYMMDD-XXXX`) showing timeline progression, assigned field officers, and before/after verification photos.
- **48-Hour Anti-Fake Resolution Dispute Window:** Allows citizens to reject unverified contractor fixes, instantly escalating priority score by +15 points.

### Authority & Administration Facing
- **Dynamic 5-Factor Priority Scoring (0–99):**
  $$\text{Priority} = \text{Severity (0-35)} + \text{Location Risk (0-25)} + \text{Frequency (0-25)} + \text{Traffic Impact (0-10)} + \text{History (0-5)}$$
- **Incident Consolidation & Clustering:** Merges duplicate citizen complaints into unified incidents with aggregated report counts.
- **Locality Hotspot Intelligence Radar:** Detects spatial concentrations of infrastructure failures within 150m–500m radii.
- **Audit Reports & Exports:** Generates ward-level CSV summaries and printable PDF incident reports.
