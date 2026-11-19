# CivicLens Municipal AI Evaluation Benchmark

## Overview
The CivicLens Evaluation Benchmark is an empirical, reproducible test suite designed to evaluate multimodal AI grievance classification, multilingual text interpretation, image quality screening, physical severity estimation, and safety-critical hazard detection in the municipal urban context (specifically anchored in Pimpri-Chinchwad Municipal Corporation, PCMC).

## Core Principles
1. **Zero Fabrication:** Synthetic and seeded test cases are strictly distinguished from real municipal photographs and genuine citizen complaints.
2. **Honest Provenance:** Every sample is tagged with its provenance source, annotator agreement, and adjudication state.
3. **No Private Citizen PII:** All personal identifiers, phone numbers, and fine-grained residential address strings have been removed or replaced with municipal centroid reference landmarks.
4. **Independent Ground Truth:** AI-generated labels are NEVER treated as ground truth. All ground-truth annotations are established through double-blind human annotation with independent adjudication.

---

## Benchmark Composition & Directory Structure

```text
data/evaluation/
├── README.md                     # This documentation
├── annotation_guidelines.md      # Dual-annotator labeling standard & taxonomy reference
├── annotation_template.csv       # Standardized CSV annotation template
├── benchmark_dataset.json        # Curated 200-sample benchmark dataset
├── dataset_manifest.json         # Formal dataset schema, statistics, and split manifest
└── validateBenchmark.mjs         # Automated schema, split leakage, and taxonomy validator
```

---

## Dataset Splits & Leakage Prevention
To ensure rigorous evaluation without data snooping or train-test leakage:
- **Development Set (`dev`):** 100 samples (50%) — Used for prompt engineering, error analysis, and threshold calibration.
- **Validation Set (`val`):** 50 samples (25%) — Used for hyperparameter tuning and model comparison.
- **Held-Out Test Set (`test`):** 50 samples (25%) — Strictly preserved for unbiased final reporting. Never accessed during prompt iteration.

Splits are stratified across all 7 macro categories, all 4 modalities (Image-only, Text-only, Multimodal, Voice transcript), and all 3 languages (English, Marathi, Hindi).

---

## Modality Coverage
- **Image-Only (`image_only`):** Real photographs from `server/dataset/` evaluating independent visual defect detection, surface material recognition, and MobileNetV3/Groq Vision classification.
- **Text-Only (`text_only`):** English, Marathi, Hindi, and Romanized code-switched grievances evaluating lexical and LLM NLP semantics.
- **Multimodal (`multimodal`):** Paired photo and description evaluating late-fusion concordance, macro-agreement resolution, and cross-modal contradiction detection.
- **Voice-Transcript (`voice_transcript`):** Speech-to-text outputs evaluating colloquial and dialectal civic grievance intake.

---

## Validation & Reproduction
To execute automated validation on the benchmark dataset:
```bash
node data/evaluation/validateBenchmark.mjs
```
The script validates:
1. Strict schema compliance for all 200 records.
2. Canonical taxonomy subcategory identifiers against `CANONICAL_SUBCATEGORIES`.
3. Existence of image files referenced by image samples.
4. Zero duplicate sample IDs or cross-split leakage.
5. Absolute absence of unmasked citizen tracking secrets or PII.
