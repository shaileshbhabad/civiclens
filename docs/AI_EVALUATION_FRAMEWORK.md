# CivicLens AI Evaluation & Benchmark Framework

**Document ID:** `DOCS-AI-EVAL-004`  
**Version:** 1.0  
**Objective:** Establish empirical benchmarking, ground-truth dataset curation, and acceptance thresholds for CivicLens AI models.

---

## 1. Ground-Truth Evaluation Dataset Specification (`CL-BENCH-1000`)

A certified test set of **1,000 multimodal civic grievance instances** collected across PCMC Ward 20 and surrounding corridors:

```mermaid
pie title CL-BENCH-1000 Dataset Category Distribution
    "Potholes & Asphalt Defects" : 300
    "Garbage & Solid Waste" : 250
    "Drainage & Sewage Overflows" : 180
    "Streetlight & Live Wire Faults" : 120
    "Water Supply Pipeline Leaks" : 100
    "Non-Civic / Clean Surface Controls" : 50
```

### 1.1 Partitioning & Stratification
- **Training Set (60% - 600 samples):** Fine-tuning local vision models and few-shot multimodal prompts.
- **Validation Set (20% - 200 samples):** Hyperparameter tuning, confidence calibration, and threshold setting.
- **Held-Out Test Set (20% - 200 samples):** Strictly blinded benchmark set; never exposed during training.

### 1.2 Adversarial & Stress-Test Partitions
The benchmark must include real-world stress conditions:
- **Low-Light / Night Scene:** 120 samples (streetlights, nocturnal dumping).
- **Extreme Motion Blur / Glare:** 80 samples (captured from moving autos/buses).
- **Multi-Defect Images:** 50 samples (e.g. pothole filled with garbage and standing drain water).
- **Non-Civic False Alarms:** 50 samples (clean paved roads, household interiors, personal selfies, animals).
- **Reused / Fake Resolution Pairs:** 40 before/after pairs where after photo was taken from an unrelated site or downloaded from Google.
- **Multilingual Transcripts:** 300 audio recordings (150 Marathi, 100 Hindi, 50 English).

---

## 2. Evaluation Metrics & Hard Acceptance Criteria

A model, prompt, or service update cannot be merged or promoted to production unless it meets all **Minimum Acceptance Thresholds**:

| Component | Target Metric | Minimum Acceptance Threshold | State-of-the-Art Target | Verification Method |
|---|---|---|---|---|
| **Image Defect Detection** | Binary Precision / Recall | **Precision $\ge 92\%$, Recall $\ge 94\%$** | Precision $\ge 96\%$, Recall $\ge 98\%$ | Confusion Matrix on 200 held-out images |
| **Category Classification** | Macro-F1 (6 Categories) | **Macro-F1 $\ge 0.88$** | Macro-F1 $\ge 0.94$ | Scikit-learn classification report |
| **Subcategory Granularity** | Top-1 Accuracy (24 Subcats) | **Accuracy $\ge 82\%$** | Accuracy $\ge 90\%$ | Top-1 hierarchical match |
| **Department Routing** | Primary Department Accuracy | **Routing Accuracy $\ge 90\%$** | Routing Accuracy $\ge 96\%$ | Department Ground-Truth comparison |
| **Severity Calibration** | Weighted Quadratic Kappa ($\kappa$) | **$\kappa \ge 0.78$** | $\kappa \ge 0.88$ | Agreement across 4 ordinal tiers |
| **Duplicate Precision** | Precision on Merged Pairs | **Precision $\ge 95\%$** | Precision $\ge 99\%$ | Manual review of 100 candidate pairs |
| **Incorrect Merge Rate** | False-Positive Merge Rate | **$< 2.0\%$ (Strict Boundary)** | $< 0.5\%$ | Audited cluster cross-contamination |
| **Resolution Forensics** | False Accept Rate (FAR) | **FAR $\le 3.0\%$ (Anti-Fraud)** | FAR $\le 1.0\%$ | 40 adversarial fake-repair pairs |
| **Resolution Forensics** | True Accept Rate (TAR) | **TAR $\ge 90.0\%$** | TAR $\ge 95.0\%$ | 40 genuine repaired pairs |
| **Local Inference Latency** | Wall-clock execution | **$< 50\text{ ms}$ (P95)** | $< 25\text{ ms}$ | Benchmark script running 100 iterations |
| **Multimodal Groq Latency** | Cloud response time | **$< 1,800\text{ ms}$ (P95)** | $< 1,000\text{ ms}$ | Groq API round-trip telemetry |

---

## 3. Automated Benchmark Execution Protocol

The benchmark is executed through a dedicated automated evaluation harness:
```bash
# Execute full AI evaluation suite against CL-BENCH-1000
npm run test:ai-bench
```

The runner evaluates all 1,000 instances and outputs `dataset/evaluation_report.json` containing:
- Per-class Precision, Recall, and F1 scores.
- Confusion matrix for 6 primary categories and 24 subcategories.
- False Positive and False Negative logs with sample tracking IDs.
- Execution latency percentiles (P50, P90, P95, P99).
