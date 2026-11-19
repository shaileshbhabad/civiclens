# CivicLens AI & Machine Learning Pipeline

CivicLens operates a **dual-engine AI architecture** combining cloud-based multimodal reasoning with an on-device/local deep learning vision model.

---

## 1. Dual-Tier Inference Architecture

```mermaid
flowchart TD
    ImageUpload["Uploaded Photo / WebRTC Snapshot"] --> SharpPreproc["Sharp Preprocessing\n(Downscale to 1024x1024, JPEG 80%, ~150KB)"]
    
    SharpPreproc --> LocalEngine["Tier 1: Local Vision Classifier\n(User-Trained PyTorch MobileNetV3)"]
    LocalEngine -->|Pothole / Garbage / Clean\nConfidence Score| CompositeTriage
    
    SharpPreproc --> GroqVision["Tier 2: Groq Cloud LPU Multimodal Vision\n(qwen/qwen3.8-27b)"]
    GroqVision -->|Visual Defect Verification,\nFeatures, Hazard Score (0-100)| CompositeTriage
    
    GroqVision -.->|Fallback on API error/offline| HeuristicEngine["Tier 3: Rule-Based Municipal Heuristic Engine"]
    HeuristicEngine --> CompositeTriage
    
    CompositeTriage["Composite Triage & 5-Factor Scoring"] --> PriorityScore["Dynamic Priority Score (0-99)\n& Incident Cluster Match"]
```

---

## 2. Model Specifications

### 2.1 Local Vision Model (MobileNetV3)
- **Architecture:** PyTorch `MobileNetV3-Small` fine-tuned for civic defects.
- **Weights File:** [server/models/civiclens_model.pt](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/models/civiclens_model.pt) (6.73 MB).
- **Classes:** `pothole`, `non_pothole`, `garbage`, `non_garbage`.
- **Validation Accuracy:** **91.66%** on held-out PCMC validation dataset.
- **Inference Script:** `server/scripts/predictImage.py`.
- **Performance Finding & Target:**
  - *Current measured latency:* Spawning Python child process per request takes **37.7 seconds** on Windows due to PyTorch C++ DLL cold loading.
  - *Target architecture:* Export to ONNX (`civiclens_model.onnx`) running via `onnxruntime-node` inside Express process, dropping inference to **<30 ms**.

### 2.2 Cloud Multimodal Vision (Groq Cloud LPU)
- **Model ID:** `qwen/qwen3.8-27b` (Qwen 2.5 27B Vision).
- **Execution Speed:** ~600–900 ms on Groq Language Processing Units (LPUs).
- **Prompt Architecture:** The model acts as Lead Municipal AI Vision Inspector for PCMC, identifying surface cavities, debris, exposed aggregate, drainage blockage, or non-civic scenes (selfies, clean surfaces).
- **Structured Schema:**
  ```json
  {
    "defectDetected": true,
    "category": "pothole",
    "severity": "high",
    "confidence": 0.94,
    "visualFeatures": ["deep jagged cavity", "standing water in asphalt"],
    "visualHazardScore": 82,
    "department": "Roads",
    "urgency": "immediate",
    "explanation": "Active road surface breach impeding traffic."
  }
  ```

---

## 3. Dynamic 5-Factor Priority Scoring Formula

The platform computes an objective composite priority score ($0 \le S \le 99$) using transparent civic weighting:

$$S = \text{Severity} + \text{Location Risk} + \text{Frequency} + \text{Traffic Impact} + \text{History}$$

| Factor | Point Range | Determination Logic |
|---|---|---|
| **Severity Weight** | $0 - 35$ pts | Derived from visual hazard score: $\text{round}\left(\frac{\text{VisualScore}}{100} \times 35\right)$. |
| **Location Proximity Risk** | $0 - 25$ pts | Evaluates proximity to PCMC Sensitive Zones (YCM Hospital: 25 pts, DY Patil Campus: 22 pts, Metro Station: 20 pts, Vallabh Nagar ST Stand: 18 pts). |
| **Frequency Weight** | $0 - 25$ pts | Baseline report: 12 pts; clusters with 2–3 reports: 16 pts; 4–5 reports: 20 pts; 6+ reports: 25 pts. |
| **Traffic Impact Weight** | $0 - 10$ pts | Arterial routes, bus corridors, highways, and metro chowks: 9 pts; residential lanes: 5 pts. |
| **History Weight** | $0 - 5$ pts | Historical recurrence index in PCMC Ward 20 database. |

---

## 4. Anti-Fake Resolution Verification Forensics

- **Operational Mechanism:** When field crews resolve an issue, an "After" photo proof must be uploaded.
- **Audit Finding:** [resolutionVerificationService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/resolutionVerificationService.js) currently uses text prompts and string hashing for location match scores.
- **Roadmap Target:** Route both Before and After images to `qwen/qwen3.8-27b` multimodal vision to verify that landmark backgrounds match and the civic defect has been genuinely eliminated.
