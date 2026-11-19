# CivicLens Phase 2: Resolution Verification Architecture (Corrected)
## Multi-Signal Forensic Verification, Uncertainty Management & Citizen Accountability Protocol

**Document ID:** `CL-ARCH-P2-007-REV2`  
**Version:** 2.0.0-PROPOSED-CORRECTED  
**Status:** Architectural Blueprint (Phase 2A Gate)  
**Author:** CivicLens AI Systems & Computer Vision Working Group  

---

## 1. Executive Summary & Defect Remediation

A major vulnerability in automated municipal redressing is premature, incomplete, or fraudulent work closure. 

Phase 1 successfully eliminated synthetic percentage scores (fabricated string-hash arithmetic) and established explicit `null` returns and defensive manual review flags.

Phase 2 replaces the temporary fallback with a **multi-signal resolution assessment pipeline** designed around real-world computer vision realities.

### 1.1 Corrected Engineering Assumptions
The initial Phase 2A architectural draft contained several assumptions that must be explicitly corrected:

```
┌───────────────────────────────────────┬────────────────────────────────────────────────────────────────────────┐
│ Initial Architecture Assumption       │ Corrected Engineering Reality                                          │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ ORB/SIFT landmark matching proves     │ Plain asphalt, repetitive curb stones, and whitewashed walls produce   │
│ identical physical location.          │ false positive keypoints or fail entirely under angle/lighting shifts. │
│ EXIF timestamps and GPS prove         │ EXIF metadata is trivially manipulated and is routinely stripped by    │
│ temporal and spatial validity.        │ WhatsApp, mobile web browsers, and chat upload pipelines.              │
│ Perceptual hash (pHash) similarity    │ Distinct clean asphalt stretches share nearly identical textures,      │
│ proves contractor fraud.              │ yielding high pHash similarity without being the same photo.           │
│ Low visual similarity indicates       │ Shifts in sun angle, shadows, camera zoom, perspective, or rain        │
│ incomplete repair.                    │ puddles drastically degrade visual similarity on genuine repairs.      │
│ Fixed blur metric (Var > 60.0) is a   │ Budget citizen smartphones with heavy JPEG compression and low-light   │
│ universal quality threshold.          │ noise require empirical calibration; fixed cutoffs cause false drops.  │
└───────────────────────────────────────┴────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Multi-Signal Evidence Model

Rather than relying on any single fragile computer vision algorithm, resolution evaluation operates as an **asymmetric multi-signal evidence model**:

```
[Contractor Submits After Photo (I_A)]
                 │
                 ├── 1. Image Usability Check (Calibrated Blur & Exposure Range)
                 │
                 ├── 2. Background Landmark Verification (SIFT/ORB Inlier Analysis)
                 │
                 ├── 3. Defect Area Visual Analysis (Segmented ROI Defect Remediation)
                 │
                 ├── 4. Optional Metadata Cross-Check (EXIF & Geo-fence, when present)
                 │
                 └── 5. Historical Duplicate Shield (Reverse Hash Lookup)
                                 │
                                 ▼
                 [Multi-Signal Fusion Engine]
                                 │
                                 ▼
             {Automated Verification Recommendation}
      (RECOMMEND_VERIFIED / RECOMMEND_PARTIAL / MANUAL_REVIEW)
                                 │
                                 ▼
               [Junior Engineer (JE) Human Review]
                                 │
                                 ▼
             [State: PROVISIONALLY_RESOLVED]
                                 │
                     ┌───────────┴───────────┐
                     ▼                       ▼
           [Citizen Confirms /       [Citizen Disputes
             48-Hour Timeout]           Resolution]
                     │                       │
                     ▼                       ▼
            [FINALLY_RESOLVED]      [REOPENED_FOR_REMEDIATION]
                                    (Priority Surge +15 pts)
```

---

## 3. Automated Recommendation vs. Human Decision

> [!CAUTION]
> **Zero Automated Penalization Rule:**
> Automated verification outputs represent **advisory recommendations**, NOT binding administrative judgments. Under no circumstances may a contractor be penalized, blacklisted, or have payment withheld solely based on an automated AI similarity or alignment score. All rejections and penalties require human Junior Engineer verification.

### 3.1 Standardized Advisory States:
1. **`RECOMMEND_VERIFIED`:** Multi-signal evidence strongly supports defect remediation. Scene background aligns, and defect region is repaired.
2. **`RECOMMEND_PARTIAL`:** Defect partially remediated (e.g. gravel filled in pothole without asphalt binder, or debris swept to side of road).
3. **`RECOMMEND_REJECTED`:** Clear visual evidence that defect remains active and unaddressed despite contractor claim.
4. **`LOCATION_MISMATCH_SUSPECTED`:** Background landmark features strongly indicate the after photo was captured at a different location.
5. **`INSUFFICIENT_EVIDENCE`:** Extreme darkness, blur, or missing comparison features prevent evaluation.
6. **`MANUAL_INSPECTION_REQUIRED`:** Borderline scores, conflicting signals, or high-uncertainty camera angles.

---

## 4. Multi-Signal Inspection Stages

### Stage 1: Calibrated Image Usability Check
- Evaluates luminance $\mu_Y$ in CIE $L^*a^*b^*$ color space.
- Evaluates sharpness using the variance of the Laplacian: $\text{Var}(\nabla^2 I_A)$.
- Thresholds are treated as **provisional research hypotheses** pending empirical tuning across budget Android smartphones (e.g., Redmi, Realme, Samsung M-series common in municipal field staff deployments).
- If rejected, contractor is immediately notified on-device: *"Photograph is too dark or blurry to verify. Please capture with flash or steady camera."*

### Stage 2: Scene & Landmark Alignment
- Uses robust feature detectors (ORB / SIFT / LoFTR) specifically masking out the central defect area to match background structures (building edges, poles, shop signs).
- Inlier ratio $M_{\text{align}} = \frac{N_{\text{inliers}}}{N_{\text{total}}}$.
- If background structures are absent (e.g., open highway with only featureless sky and asphalt), alignment is tagged `NOT_APPLICABLE`, and evaluation falls back to defect-region visual remediation.

### Stage 3: Defect Remediation Visual Analysis
- Multimodal vision evaluates the localized region of interest (ROI) against canonical subcategories:
  - **`ROAD-POTH` / `ROAD-MANH`:** Fresh bituminous asphalt surface flush with surrounding carriageway; secure manhole cover installed.
  - **`SANI-GARB` / `SANI-DUMP`:** Cleared surface, absence of scattered solid waste mounds.
  - **`WATR-LEAK` / `DRAIN-SEWG`:** Surface dry, excavation backfilled, bubbling fluid ceased.
- Evaluates whether repair is shoddy or temporary (e.g. loose mud dumped in a pothole without compaction).

### Stage 4: Optional Metadata & Anti-Fraud Checks
- **EXIF Metadata:** Inspected if present. If stripped by client compression or third-party apps, flagged `EXIF_STRIPPED_NOT_EVALUATED` (never treated as fraud).
- **Historical Image Deduplication:** Computes perceptual difference hash (dHash). If an exact identical hash matches a historical photo submitted for a different work order, flagged for `MANUAL_INSPECTION_REQUIRED` to detect potential stock photo reuse.

---

## 5. Lifecycle Separation: Provisional vs. Final Resolution

```mermaid
sequenceDiagram
    autonumber
    actor F as Field Contractor
    participant S as CivicLens Server
    participant V as Verification Engine
    actor O as Junior Engineer
    actor C as Citizen

    F->>S: Submit Resolution Photo (I_A)
    S->>V: Execute Multi-Signal Assessment
    V-->>S: Return Recommendation (e.g. RECOMMEND_VERIFIED)
    S->>O: Forward to JE Dashboard for Review
    O->>S: Officer Approves Work Order
    S->>S: Set Lifecycle Status: PROVISIONALLY_RESOLVED
    S->>C: Notify Citizen: "Issue Reported Resolved. 48h to Confirm or Dispute."
    
    alt 48 Hours Expire without Dispute OR Citizen Confirms
        S->>S: Finalize Status: FINALLY_RESOLVED
        S->>F: Release Resolution Credit
    else Citizen Disputes Resolution
        C->>S: Submit Dispute Photo + Reason
        S->>S: Detach Complaint from Incident
        S->>S: Set Status: REOPENED_FOR_REMEDIATION
        S->>S: Apply Priority Surge (+15 pts)
        S->>O: Alert: Disputed Work Order Escalated to Senior Engineer
    end
```

### 5.1 The 48-Hour Citizen Dispute Window
1. Even after automated recommendation and Junior Engineer sign-off, an issue remains **`PROVISIONALLY_RESOLVED`**.
2. The citizen who reported the grievance receives a notification containing the resolution photograph.
3. If the citizen clicks **"Dispute Resolution"**:
   - The complaint is detached from any consolidated incident cluster.
   - The complaint is reopened with an automatic **Priority Surge (+15 points)**.
   - The issue escalates to the Zonal Executive Engineer, preventing fraudulent on-paper closures.
