# CivicLens Phase 2: Duplicate Intelligence & Incident Consolidation Architecture (Corrected)
## Multi-Factor Similarity Modeling, Hypothesis Formalization & Safe Recommendation Protocol

**Document ID:** `CL-ARCH-P2-006-REV2`  
**Version:** 2.0.0-PROPOSED-CORRECTED  
**Status:** Architectural Blueprint (Phase 2A Gate)  
**Author:** CivicLens AI Systems & Geospatial Architecture Working Group  

---

## 1. Executive Summary & Defect Remediation

Consolidating duplicate civic complaints prevents municipal field crews from receiving fragmented work orders for the same physical failure. However, premature automated clustering creates a severe failure mode: **false-positive incident merging followed by cascading false resolutions**.

Phase 2 replaces the legacy 150-meter unindexed in-memory scan with a **multi-factor similarity engine** deployed initially in a **safe, recommendation-only mode**.

> [!WARNING]
> **RESEARCH HYPOTHESIS & RECOMMENDATION-ONLY MANDATE:**
> All similarity weights ($0.40, 0.30, 0.20, 0.10$), search radii ($25\text{m}, 75\text{m}, 150\text{m}$), and decision cutoffs ($0.82, 0.60$) proposed herein are **unvalidated research hypotheses**.
> In initial Phase 2 deployments, the duplicate engine MUST operate strictly in **recommendation-only mode** (`isRecommendationOnly: true`). Automated cluster merging without human verification is prohibited until empirical precision targets are validated.

---

## 2. Decoupled Entity Architecture: Complaint vs. Incident

To protect citizen transparency, Phase 2 maintains an absolute architectural boundary between the **Citizen Complaint** (the legal submission) and the **Municipal Incident** (the on-ground physical defect).

```mermaid
classDiagram
    class Complaint {
        +ObjectId _id
        +String trackingId
        +String citizenPhone
        +GeoJSON location
        +String descriptionText
        +String rawImageUrl
        +String subcategoryId
        +Number physicalSeverityScore
        +String status
        +ObjectId linkedIncidentId
        +String linkageStatus
        +Boolean isDisputed
        +Date disputeDeadline
    }

    class Incident {
        +ObjectId _id
        +String incidentCode
        +GeoJSON centroidLocation
        +Number boundingRadiusMeters
        +String canonicalSubcategory
        +Number calculatedPriorityScore
        +String workflowStatus
        +Array~ObjectId~ linkedComplaintIds
        +String assignedDepartment
    }

    Complaint "1..*" --> "0..1" Incident : references
    Incident "1" o-- "1..*" Complaint : aggregates
```

### 2.1 Independent Citizen Rights Preservation
1. **Immutable Tracking:** Every citizen receives a unique tracking link (`/track/:trackingId`) that remains active regardless of clustering.
2. **Individual Evidence Preservation:** Citizen photos, timestamps, phone hashes, and descriptions are never merged or overwritten by cluster metadata.
3. **Independent Dispute Rights:** If an incident cluster is closed, every linked complaint enters an independent 48-hour citizen dispute window. If Citizen A confirms but Citizen B disputes, Citizen B's complaint is automatically detached into a new, independent incident with a Priority Surge (+15 pts).

---

## 3. Standardized Duplicate Decision States

Every candidate pair evaluation resolves deterministically into one of five formal states:

| Duplicate Decision State | Meaning | Automated Merge Permitted? | Authority Dashboard Action |
| :--- | :--- | :---: | :--- |
| **`SEPARATE_INCIDENT`** | Different location, subcategory, or defect. Score $< 0.45$. | N/A (Creates new incident) | Standard new ticket in queue. |
| **`UNCERTAIN_MATCH`** | Spatially nearby ($<50\text{m}$) but visual or text evidence disagrees. Score $0.45 - 0.60$. | **NO** | Dashboard displays: *"Near existing issue #CL-INC-xxxx, but evidence differs. Review side-by-side."* |
| **`CANDIDATE_DUPLICATE`** | Moderate similarity across spatial, semantic, and temporal dimensions. Score $0.60 - 0.81$. | **NO** | Dashboard displays: *"Possible duplicate of #CL-INC-xxxx (Score: 72%). Click to Link."* |
| **`STRONG_CANDIDATE`** | High similarity across all 4 factors ($S_{\text{total}} \ge 0.82$). | **NO (Recommendation Mode)** | Dashboard displays: *"Strong match with #CL-INC-xxxx. One-click link recommended."* |
| **`HUMAN_CONFIRMED_LINKED_INCIDENT`** | Municipal desk officer or Junior Engineer reviewed evidence and explicitly confirmed link. | **YES (Post-Confirmation)** | Linked to incident cluster; increments cluster multiplicity priority. |

---

## 4. Multi-Factor Similarity Formulation (Research Hypothesis)

Composite similarity is modeled as a weighted linear combination across four orthogonal dimensions:

$$S_{\text{total}} = w_{\text{geo}} \cdot S_{\text{geo}} + w_{\text{sem}} \cdot S_{\text{sem}} + w_{\text{vis}} \cdot S_{\text{vis}} + w_{\text{temp}} \cdot S_{\text{temp}}$$

Proposed Hypothesis Weights:
$$w_{\text{geo}} = 0.40, \quad w_{\text{sem}} = 0.30, \quad w_{\text{vis}} = 0.20, \quad w_{\text{temp}} = 0.10$$

### 4.1 Category-Adaptive Search Radii (Hypothesis H_radius)
Point defects (potholes, open manholes) have narrow spatial bounds, whereas linear utility failures or smoke plumes span broad areas:

```
┌─────────────────────────────────┬─────────────────────────────────────────────────┬───────────────────────────┐
│ Category Class                  │ Canonical Subcategories                         │ Proposed Search Radius    │
├─────────────────────────────────┼─────────────────────────────────────────────────┼───────────────────────────┤
│ Point Physical Defects          │ ROAD-POTH, ROAD-MANH, ELEC-POLE                 │ 25 meters (Hypothesis)    │
│ Linear / Conduit Defects        │ WATR-LEAK, DRAIN-OVRF, DRAIN-SEWG, ELEC-WIRE    │ 75 meters (Hypothesis)    │
│ Diffuse / Environmental Defects │ SANI-GARB, SANI-OVRF, SANI-DUMP, PUBL-TREE      │ 150 meters (Hypothesis)   │
└─────────────────────────────────┴─────────────────────────────────────────────────┴───────────────────────────┘
```
*If distance $d > R_{\max}$, $S_{\text{geo}} = 0$, disqualifying the candidate.*

### 4.2 Dimension Scoring Formulations (Hypotheses)
1. **Spatial Score ($S_{\text{geo}}$):**
   $$S_{\text{geo}} = \max\left(0, \, 1.0 - \left(\frac{d}{R_{\max}}\right)^{1.3}\right)$$
2. **Semantic Text Score ($S_{\text{sem}}$):**
   Cosine similarity of normalized multilingual embeddings. If no text was submitted, defaults to subcategory match (1.0 if identical subcategory, 0.0 otherwise).
3. **Visual Similarity Score ($S_{\text{vis}}$):**
   Combination of 64-bit difference hash (dHash) and MobileNetV3 feature embedding cosine similarity:
   $$S_{\text{vis}} = 0.5 \cdot S_{\text{dhash}} + 0.5 \cdot \cos(\mathbf{v}_1, \mathbf{v}_2)$$
   *(If photos are absent, $S_{\text{vis}}$ is marked `NOT_APPLICABLE` and weights are re-normalized across spatial, semantic, and temporal dimensions).*
4. **Temporal Decay Score ($S_{\text{temp}}$):**
   Exponential decay over time delta $\Delta t$ (hours):
   $$S_{\text{temp}} = \exp\left(-\frac{\Delta t}{72}\right)$$

---

## 5. Indexed MongoDB Geospatial Retrieval

Phase 2 eliminates unindexed full-collection scans in Node.js heap memory, replacing them with indexed MongoDB `$geoNear` aggregation:

```javascript
// Target Phase 2 Duplicate Candidate Query
export const findCandidateIncidents = async (coordinates, subcategory, maxRadiusMeters) => {
  return await Incident.aggregate([
    {
      $geoNear: {
        near: { type: "Point", coordinates },
        distanceField: "distanceMeters",
        maxDistance: maxRadiusMeters,
        spherical: true,
        query: {
          status: { $in: ['active', 'investigating', 'in_progress', 'scheduled'] },
          canonicalSubcategory: subcategory
        }
      }
    },
    { $limit: 5 },
    {
      $project: {
        incidentCode: 1,
        centroidLocation: 1,
        canonicalSubcategory: 1,
        distanceMeters: 1,
        createdAt: 1
      }
    }
  ]);
};
```
**Performance Target:** Reduces search latency from $O(N)$ heap scans ($150\text{--}400\text{ms}$) to indexed $2dsphere$ bounding traversal ($<10\text{ms}$).
