# CivicLens Phase 6 — Task 5: PCMC Pilot Readiness & Field Validation Protocol Report

**Document ID:** `CL-PHASE6-TASK5-PILOT-001`  
**Execution Timestamp:** 2026-11-19T11:15:00+05:30  
**Phase:** 6 — Final Integration, Safety Hardening, PCMC Pilot Readiness & Field Validation  
**Stage:** 6.5 — PCMC Pilot Readiness & Field Validation Protocol  
**Evaluation Lead:** Senior Municipal Systems Architect & Field Operations Lead  
**Application Context:** CivicLens — Pimpri-Chinchwad Municipal Corporation (PCMC Ward 20: Thergaon / Chinchwad)

---

## 1. Executive Summary

CivicLens has completed comprehensive software stabilization, AI safety hardening, full-stack integration testing (684/684 assertions passing), and security verification. The application is technically primed to transition from an engineering testing state to an active municipal operational pilot in **PCMC Ward 20**.

However, deploying an AI-powered automated civic grievance system in a real municipal setting requires formal administrative coordination and external institutional assets beyond application code. This report establishes:
1. The **external municipal dependencies** that must be formally provided or signed off by PCMC leadership.
2. The **operational field validation protocol** governing a 3-stage controlled pilot rollout.
3. The **safeguards, rollback triggers, and escalation protocols** ensuring municipal service continuity.

---

## 2. External Municipal Dependencies

Before enabling live public dispatch or physical contractor deployment, the following external municipal institutional assets must be obtained:

| Dependency Area | Required Municipal Asset | Technical & Operational Purpose | Dependency Owner |
| :--- | :--- | :--- | :--- |
| **1. GIS Cadastral Boundaries** | Official PCMC Ward 20 Shapefile / GeoJSON polygon layer. | Replaces the current bounding box approximation (`[73.78, 18.58]` to `[73.83, 18.64]`) with exact cadastral boundaries to eliminate edge misrouting. | PCMC Town Planning & GIS Department |
| **2. Multi-Agency Jurisdiction Matrix** | Formally agreed jurisdictional boundary rules for: <br>- MSRDC flyovers (e.g. Dange Chowk flyover)<br>- NHAI highway sections (Old Pune-Mumbai Highway)<br>- MSEDCL high-tension feeder lines | Prevents PCMC municipal crews from being dispatched to infrastructure owned and maintained by state/central bodies. | PCMC City Engineer / District Collectorate |
| **3. Departmental Officer Roster** | Verified roster of Ward 20 Junior Engineers (JEs), Executive Engineers (EEs), and Sanitary Inspectors across 5 departments: Roads, Health, Water, Electrical, Drainage. | Secure credential initialization (`server/src/seed.js`), phone/email verification, and SLA escalation recipient configuration. | PCMC Ward 20 Assistant Commissioner |
| **4. SLA Policy Formalization** | Written administrative sign-off on automated response and remediation targets: <br>- *Immediate Hazards (Live wire, open manhole):* 2 hrs response, 4 hrs safety cordon.<br>- *High (Pothole, sewer leak):* 24 hrs response, 48 hrs repair.<br>- *Medium/Routine:* 3–7 days. | Calibrates SLA countdown timers and automated supervisory escalation triggers. | PCMC Municipal Commissioner / Ward Officer |
| **5. Field Inspection Credentials** | Authorized municipal inspection badge/token schema and mobile inspection devices for field supervisors. | Enables authentic `FIELD_VERIFIED` provenance records, ending the current fail-closed trust barrier. | PCMC IT & Administration |

---

## 3. Controlled Field Validation Protocol

A structured 3-stage rollout is established to minimize public disruption and validate AI accuracy against actual municipal field operations:

```
+-----------------------------------------------------------------------------------+
| STAGE 1: Controlled Shadow Testing (7 Days)                                       |
| - Ward 20 officers shadow system in parallel with existing Sarathi portal.        |
| - AI triage & routing suggestions reviewed; zero automated dispatch to contractors.|
+-----------------------------------------+-----------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
| STAGE 2: Supervised Community Pilot (14 Days)                                     |
| - 50 selected citizen volunteers in Thergaon/Chinchwad submit real defects.       |
| - All dispatches require 1-click human verification by Ward 20 Junior Engineer.   |
+-----------------------------------------+-----------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
| STAGE 3: Full Ward Public Pilot (30 Days)                                         |
| - QR code posters deployed at 20 high-footfall locations across Ward 20.          |
| - 5-Condition dispatch gate active; automated dispatch for confirmed defects.      |
| - Unadjudicated acute hazards route to Central Triage Desk.                       |
+-----------------------------------------------------------------------------------+
```

### Stage 1: Controlled Shadow Testing (Duration: 7 Calendar Days)
- **Cohort:** 5 Ward 20 departmental supervisors.
- **Workflow:** Real-world complaints from the existing PCMC *Sarathi* grievance portal are mirrored into CivicLens.
- **Intervention Gate:** **100% Shadow Mode.** Automated contractor dispatch is disabled. Municipal officers review AI classification, severity scoring, and duplicate clustering suggestions.
- **Target Metric:** $\ge 85\%$ officer agreement on primary category; zero missed safety hazards.

### Stage 2: Supervised Community Pilot (Duration: 14 Calendar Days)
- **Cohort:** 50 designated citizen volunteers (resident welfare association representatives, local corporator staff, college volunteers).
- **Workflow:** Volunteers submit real street defects via mobile web app.
- **Intervention Gate:** **Supervised Dispatch.** The 5-condition dispatch gate runs, but generated work orders queue in a "Pending JE Confirmation" state requiring a 1-click authorization by a Junior Engineer before dispatch.
- **Target Metric:** Average triage verification time $\le 15$ minutes; zero incorrect department dispatches.

### Stage 3: Full Ward Public Pilot (Duration: 30 Calendar Days)
- **Cohort:** General public across PCMC Ward 20.
- **Deployment:** Weatherproof QR code plaques installed at 20 public landmarks (Thergaon Hospital, Dange Chowk Bus Stop, Chhatrapati Shivaji Chowk, Kalewadi Phata, local municipal gardens).
- **Intervention Gate:** **Autonomous Gated Dispatch.** The 5-condition dispatch gate autonomously issues work orders for `CONFIRMED` defects with confidence $\ge 0.70$. All modal conflicts and unadjudicated hazards route directly to the Central Triage Desk.
- **Target Metric:** $\ge 90\%$ citizen tracking satisfaction; $> 25\%$ reduction in average complaint resolution time.

---

## 4. Operational Safeguards & Rollback Triggers

To safeguard municipal operations and citizen trust, the system enforces automated circuit breakers:

1. **Automated Dispatch Circuit Breaker (Rollback Trigger 1):**
   - *Condition:* If $> 10\%$ of automated dispatches within a 24-hour rolling window are rejected by field contractors as misclassified, automated dispatch is automatically suspended.
   - *Action:* System reverts immediately to Stage 2 (Supervised Dispatch mode). All work orders require manual Junior Engineer review.
2. **Safety Escalation Override (Rollback Trigger 2):**
   - *Condition:* Any unadjudicated acute hazard flag (`ELEC-WIRE`, `ROAD-MANH`, `DRAIN-SEWG`) or citizen report containing extreme danger keywords.
   - *Action:* Autonomous dispatch is blocked immediately. SMS/Email alert dispatched to the Ward 20 Executive Engineer on duty. Ticket pinned at top of Admin Priority Queue.
3. **Database & API Resilience Safeguard:**
   - *Condition:* Groq Cloud API latency $> 5.0\text{s}$ or rate limit exhaustion.
   - *Action:* Multimodal pipeline switches smoothly to in-process PyTorch MobileNetV3 local inference and deterministic Marathi/English regex extractors. Zero dropped complaints.

---

## 5. Conclusion & Pilot Readiness Recommendation

The engineering foundation of CivicLens is fully hardened, verified, and complete. All software modules—from multimodal late fusion to duplicate clustering, role security, and bilingual UI—meet production standards.

To transition from software readiness to live street operations, PCMC leadership must provide the **5 external municipal dependencies** outlined in Section 2. Upon receipt of the official Ward 20 GIS polygon and officer roster, Stage 1 Controlled Shadow Testing can commence immediately.

**Stage 6.5 Deliverable Sign-Off:** **COMPLETE**
