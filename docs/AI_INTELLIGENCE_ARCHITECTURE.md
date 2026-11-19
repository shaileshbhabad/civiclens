# CivicLens Autonomous AI Intelligence Architecture

**Document ID:** `DOCS-AI-ARCH-002`  
**Architecture Version:** 2.0-Production  
**Objective:** Replace simulated and brittle heuristics with an evidence-based, confidence-calibrated, multi-stage civic intelligence engine.

---

## 1. Architectural Blueprint: 6-Tier Intelligence Pipeline

```mermaid
flowchart TD
    subgraph Tier1 ["Tier 1: Multimodal Ingestion & Normalization"]
        ImageIn["Image Payload (Base64 / WebRTC)"] --> SharpPipe["Sharp Image Normalizer\n(EXIF Strip, 1024px, Normalization)"]
        VoiceIn["Voice Audio / Transcript"] --> VoicePipe["Multilingual NLP Normalizer\n(Whisper / Language ID / Translation)"]
        GeoIn["GPS Coordinates & Address"] --> GeoPipe["Geographic Sanity & Boundary Validator\n(GeoJSON [lng, lat], PCMC Polygon)"]
    end

    subgraph Tier2 ["Tier 2: Dual-Model Feature Extraction"]
        SharpPipe --> LocalONNX["Local ONNX Runtime (<25ms)\n(MobileNetV3 Open-Set Embeddings)"]
        SharpPipe --> GroqVision["Groq Multimodal Vision LPU\n(qwen/qwen3.8-27b Unbiased Extraction)"]
        VoicePipe --> TextNLP["Semantic Text Feature Extractor\n(Entity, Defect Keywords)"]
    end

    subgraph Tier3 ["Tier 3: Evidence Arbitration & Decision Engine"]
        LocalONNX --> Arbiter["Multi-Evidence Arbiter & Decision Matrix\n- Modality Agreement Scoring\n- Calibrated Uncertainty Estimation"]
        GroqVision --> Arbiter
        TextNLP --> Arbiter
        GeoPipe --> Arbiter
    end

    subgraph Tier4 ["Tier 4: Routing & Priority Synthesis"]
        Arbiter --> TaxonEngine["Category & Subcategory Classifier"]
        TaxonEngine --> DeptRouter["Deterministic Department Router\n(Jurisdiction Table + Confidence Tier)"]
        Arbiter --> PriorityEngine["Dynamic 5-Factor Priority Engine\n(Visual Hazard + Empirical GIS Recurrence)"]
    end

    subgraph Tier5 ["Tier 5: Safe Duplicate & Incident Clustering"]
        DeptRouter --> GeoIndex["MongoDB 2dsphere Spatial Query ($geoWithin)"]
        PriorityEngine --> GeoIndex
        GeoIndex --> ClusterEngine["Hybrid Duplicate Matcher\n- Spatial Radius (<=80m)\n- Subcategory Equivalence\n- Semantic Cosine Similarity (>0.82)"]
        ClusterEngine -->|Confident Match| MergeSafe["Reversible Cluster Link (Preserve History)"]
        ClusterEngine -->|Distinct Issue| NewIncident["New Incident Root Created"]
    end

    subgraph Tier6 ["Tier 6: Resolution Verification & Audit"]
        BeforeImg["Original Complaint Image"] --> ForensicEngine["Multimodal Visual Forensic Comparator\n(qwen/qwen3.8-27b Dual-Image Inspection)"]
        AfterImg["Field Contractor Proof"] --> ForensicEngine
        ForensicEngine --> AuditDecision{"Forensic Verification Verdict"}
        AuditDecision -->|Verified Remediated| ClosedTicket["Mark Resolved (Trigger 48h Dispute Window)"]
        AuditDecision -->|Uncertain / Mismatch| EscalateHuman["Flag for Municipal Supervisor Review"]
    end
```

---

## 2. Detailed Tier Specifications & Module Boundaries

### Tier 1: Multimodal Ingestion & Normalization
- **Image Pipeline:**
  - Ingests raw buffer or Base64 data.
  - Strips malicious EXIF metadata.
  - Resizes to max $1024 \times 1024$ pixels maintaining aspect ratio.
  - Validates image variance ($\sigma^2 > 12$) and brightness ($20 < \mu < 240$) via Sharp before passing downstream to prevent solid-color or pitch-black uploads from consuming model tokens.
- **Geographic Pipeline:**
  - Validates coordinate numbers and GeoJSON format (`[longitude, latitude]`).
  - Checks bounding box: PCMC urban corridor ($73.70^\circ \le \text{lng} \le 73.95^\circ$, $18.55^\circ \le \text{lat} \le 18.75^\circ$).
  - If coordinates are missing or out of bounds, marks `geographicStatus: 'OUT_OF_BOUNDS'` or `'GPS_UNAVAILABLE'` rather than silently defaulting to DY Patil Campus.

---

### Tier 2: Dual-Model Feature Extraction
- **Local In-Process Inference (`onnxruntime-node`):**
  - Replaces cold-spawn Python execution with warm, in-process C++ ONNX runtime.
  - Executes in **$<25\text{ ms}$** without child process overhead or memory leaks.
  - Extracts 4-class probabilities (`pothole`, `non_pothole`, `garbage`, `non_garbage`) and embedding feature vector.
- **Cloud Multimodal Vision (`qwen/qwen3.8-27b` via Groq LPU):**
  - **Zero-Prior Prompt:** Multimodal prompt does NOT receive citizen-selected category.
  - Returns structured observations:
    - `visualAnomalyDetected`: boolean
    - `candidateCategories`: `[{ category, subcategory, confidence }]`
    - `specificVisualFeatures`: array of observable strings (e.g. `['exposed sub-base ballast', 'circumferential asphalt cracking']`)
    - `visualHazardSeverity`: `critical` | `high` | `medium` | `low` | `none`
    - `visualHazardScore`: integer (0 to 100)

---

### Tier 3: Multi-Evidence Arbitration & Decision Engine

The system does not blindly accept self-reported LLM confidence. It arbitrates across four independent signals:
1. $S_{\text{vision}}$: Groq Vision prediction and feature extraction score.
2. $S_{\text{local}}$: Local ONNX model classification score.
3. $S_{\text{text}}$: NLP transcript/description category extraction score.
4. $S_{\text{geo}}$: Locality and road-type contextual prior.

#### Confidence Calibration Formula
$$C_{\text{composite}} = w_v \cdot C_{\text{vision}} + w_l \cdot C_{\text{local}} + w_t \cdot C_{\text{text}} + \Delta_{\text{agreement}}$$
- Where weights are dynamically balanced based on input quality ($w_v = 0.50$, $w_l = 0.25$, $w_t = 0.25$ when high-quality photo exists).
- Agreement bonus $\Delta_{\text{agreement}} = +0.10$ if vision and text identify identical categories; penalty $-0.20$ if vision and text strongly contradict.

#### 4 Autonomous Action Triggers
| Composite Confidence | Action | Pipeline Behavior |
|---|---|---|
| **$C_{\text{composite}} \ge 0.82$** | **AUTO_DISPATCH** | System automatically categorizes, routes to department, and sets priority. |
| **$0.60 \le C_{\text{composite}} < 0.82$** | **PROBABLE_WITH_FLAG** | Dispatches to primary department with `reviewFlag: true`; visible in supervisor audit queue. |
| **$0.40 \le C_{\text{composite}} < 0.60$** | **ESCALATE_REVIEW** | Assigned to Central Municipal Triage Desk for 1-click human verification. |
| **$C_{\text{composite}} < 0.40$ or No Defect** | **INSUFFICIENT_EVIDENCE** | Ticket placed in citizen review; requests clearer photograph or supplemental location detail. |

---

### Tier 4: Routing & Priority Synthesis

#### Dynamic 5-Factor Priority Formula
$$\text{Priority} = F_{\text{severity}} + F_{\text{proximity}} + F_{\text{frequency}} + F_{\text{traffic}} + F_{\text{history}}$$

| Factor | Max Pts | Source of Truth |
|---|---|---|
| $F_{\text{severity}}$ | 35 | Direct from visual hazard score: $\text{round}\left(\frac{\text{VisualHazardScore}}{100} \times 35\right)$. |
| $F_{\text{proximity}}$ | 25 | Measured distance to PCMC Vulnerable Anchor polygon (Hospital: 25, School: 22, Metro: 20, Transit: 18). |
| $F_{\text{frequency}}$ | 20 | Number of verified distinct citizen reports in cluster ($1 \rightarrow 8, 2 \rightarrow 12, 4 \rightarrow 16, 6+ \rightarrow 20$). |
| $F_{\text{traffic}}$ | 15 | GIS Road Classification (Arterial Highway: 15, Major Ward Avenue: 10, Local Alley: 5). |
| $F_{\text{history}}$ | 5 | Empirical MongoDB count of historical defects in same 200m segment over past 180 days ($0 \rightarrow 1, 1-2 \rightarrow 3, 3+ \rightarrow 5$). |

---

### Tier 5: Safe Duplicate & Incident Clustering

Replaces destructive in-memory loops with a **3-stage verification filter**:
1. **Spatial Filter:** Query MongoDB 2dsphere index: `$near` with `$maxDistance: 80` meters (reduced from 150m to prevent cross-street conflation).
2. **Subcategory Compatibility Filter:** Both complaints must match on subcategory (e.g. `pothole:asphalt_cavity`). A pothole and a streetlight failure 20m apart are NEVER clustered.
3. **Semantic Text Compatibility Filter:** Cosine similarity between complaint description embeddings must be $\ge 0.75$.
4. **Reversible Soft Linking:** Merging attaches `complaint._id` to `incident.complaints` array and sets `complaint.incidentId`. Each complaint retains its own independent timestamp, photo evidence, and dispute capability.

---

### Tier 6: Multimodal Visual Resolution Forensics

Replaces string-hash simulations with **authentic dual-image computer vision inspection**:
1. The resolution verification service receives two image buffers: `beforeImage` and `afterImage`.
2. Both images are encoded into a multimodal payload dispatched to `qwen/qwen3.8-27b`:
   ```json
   {
     "role": "user",
     "content": [
       { "type": "text", "text": "Inspect Image 1 (Original Defect) and Image 2 (Claimed Contractor Fix). Verify: 1. Do architectural background landmarks match? 2. Is the physical defect eliminated? 3. Is the repair genuine?" },
       { "type": "image_url", "image_url": { "url": "data:image/jpeg;base64,<BEFORE>" } },
       { "type": "image_url", "image_url": { "url": "data:image/jpeg;base64,<AFTER>" } }
     ]
   }
   ```
3. Decision Schema:
   - `SITE_AND_REPAIR_CONFIRMED` (Score $\ge 85$): Marks resolved, opens 48h citizen dispute window.
   - `SUSPECTED_MISMATCH_OR_FAKE` (Score $< 50$): Blocks resolution, alerts Municipal Ward Officer.
   - `UNCERTAIN_PHOTO_QUALITY`: Requests higher-clarity photo from field crew.
