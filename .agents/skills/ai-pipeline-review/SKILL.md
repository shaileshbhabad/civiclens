---
name: ai-pipeline-review
description: Runbook for reviewing and accelerating the CivicLens AI vision, speech transcription, local MobileNetV3 inference, and resolution verification pipeline.
---

# CivicLens AI & Vision Pipeline Review Runbook

Use this skill when auditing, benchmarking, or optimizing AI models, vision inference, and resolution verification in CivicLens.

## Core Principles
- AI API keys (`GROQ_API_KEY`) must remain strictly server-side.
- Distinguish verified machine-learning inference from heuristic fallbacks and mock data.
- Never fabricate benchmark metrics or accuracy percentages; report measured timings only.

---

## Review & Optimization Workflows

### 1. Local Vision Model (MobileNetV3) Inference Acceleration
1. **Current Architecture:**
   [server/src/services/localVisionService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/localVisionService.js) spawns a new child process:
   ```bash
   python server/scripts/predictImage.py --image <path> --model server/models/civiclens_model.pt
   ```
2. **Measure Cold-Start Bottleneck:**
   Spawning a new Python runtime and importing PyTorch takes ~37 seconds on Windows, causing the 10-second timeout guard to kill the process.
3. **Migration Strategy Options:**
   - **Option A (In-Process ONNX Runtime - Recommended):** Export PyTorch weights to ONNX (`civiclens_model.onnx`). Execute inference in Node.js using `onnxruntime-node` (execution time <30 ms, zero Python dependency).
   - **Option B (Warm Python Worker):** Maintain a persistent background Python process over IPC/local HTTP socket where PyTorch remains loaded in memory.

### 2. Groq Cloud Multimodal Vision Inspection
1. **Inspect Vision Prompt & Schema:**
   Review `analyzeReport` in [server/src/services/groqService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/groqService.js#L158-L215) using model `qwen/qwen3.8-27b`.
2. **Image Preprocessing:**
   Verify `sharp` downscales large camera uploads (up to 48MP) to 1024x1024 JPEG (80% quality) to guarantee sub-second wire transmission and prevent HTTP 413 errors.
3. **Structured Response Validation:**
   Ensure `response_format: { type: "json_object" }` is enforced and output fields (`defectDetected`, `category`, `severity`, `visualHazardScore`) are validated before passing to priority scoring.

### 3. Resolution Verification Forensics
1. **Audit Current Logic:**
   Inspect [server/src/services/resolutionVerificationService.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/services/resolutionVerificationService.js).
2. **Identify Simulation Gaps:**
   Verify whether before/after photos are actually evaluated by a computer vision model or if location/remediation scores are derived from string hashes.
3. **Implement True Multimodal Verification:**
   Route before/after image pairs to `qwen/qwen3.8-27b` multimodal vision to perform real spatial landmark alignment and surface repair verification.

### 4. Multilingual Voice-to-Text Pipeline
1. Verify [server/src/controllers/complaintController.js](file:///c:/Users/Shailesh/Antigravity/Civiclens/server/src/controllers/complaintController.js#L475-L489) (`processVoiceComplaint`).
2. Test transcription and translation accuracy across Marathi (`mr-IN`), Hindi (`hi-IN`), and English (`en-IN`).
