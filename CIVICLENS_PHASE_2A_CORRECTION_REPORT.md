# CivicLens Phase 2A Architecture Correction & Approval Report

**Document ID:** `CL-REP-P2A-CORRECTION-001`  
**Date:** November 15, 2026  
**Status:** Architectural Blueprint Audit & Correction Gate  
**Author:** Principal Software Architect, AI/ML Systems Engineer & Database Architect  
**Scope:** CivicLens Core AI Intelligence Architecture Review & Remediation  

---

## 1. Executive Summary

This report documents the architectural audit, defect rectification, and consistency alignment performed on the **CivicLens Phase 2A Architecture Documentation Suite** (`docs/phase-2/`). 

Following the successful completion of Phase 1 (AI Pipeline Stabilization & Critical Defect Remediation), the initial Phase 2A draft introduced several critical architectural inconsistencies, unvalidated scoring defaults, unverified municipal routing assumptions, and ungrounded evaluation claims.

Under the directives of the CivicLens Engineering Operations Manual ([AGENTS.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/AGENTS.md)) and the Zero Fabrication Rule, the entire Phase 2A architecture has been systematically audited, corrected, and synchronized.

---

## 2. Identified Inconsistencies & Corrective Actions

```
┌─────────────────────────────────┬─────────────────────────────────────────────────┬────────────────────────────────────────────────────────┐
│ Area of Concern                 │ Identified Inconsistency in Initial Draft       │ Applied Architectural Correction                       │
├─────────────────────────────────┼─────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 1. Taxonomy Identifiers         │ Mismatched IDs across documents: e.g.           │ Created ONE canonical registry in CIVIC_ISSUE_TAXONOMY │
│                                 │ 'CAT-ROADS-POTHOLE' vs 'ROAD-POTH', with some   │ with 24 subcategories + UNKN-GENR. Synchronized across │
│                                 │ documents containing only 19 of the 24 classes. │ all 10 architectural blueprints and contracts.        │
├─────────────────────────────────┼─────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 2. Fabricated Defaults          │ Incident schema defaulted priorityScore to 50,  │ Removed all default scores and SLAs. All unavailable   │
│                                 │ slaHours to 48, and decisionEngine defaulted    │ measurements strictly remain null. Established explicit│
│                                 │ missing physical severity to 15 points.         │ UNKNOWN / NOT_CALCULATED / NOT_APPLICABLE semantics.   │
├─────────────────────────────────┼─────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 3. Scoring & Priority Blending  │ Conflated raw LLM confidence, calibrated        │ Explicitly separated 5 dimensions: Evidence Quality,   │
│                                 │ probabilities, evidence quality, defect size,   │ Raw Confidence, Calibrated Probability, Physical       │
│                                 │ and dispatch priority into heuristic formulas.  │ Severity, and Operational Priority. Marked as hypotheses.│
├─────────────────────────────────┼─────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 4. Municipal Routing Data       │ Treated illustrative PCMC Ward 20 zones,        │ Formally marked illustrative rules as PROPOSED. Defined│
│                                 │ boundaries, and departmental SLAs as verified.  │ Municipal Administrative Verification Matrix. Enforced │
│                                 │                                                 │ 100% Central Triage Desk default for unverified GIS.   │
├─────────────────────────────────┼─────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 5. Resolution Verification      │ Assumed ORB/SIFT proves location identity,      │ Replaced single-signal assumptions with a Multi-Signal │
│                                 │ EXIF/GPS are trustworthy, and pHash proves fraud│ Evidence Model. Output restricted to advisory recommendations│
│                                 │ Warranted automated contractor penalties.       │ Zero automated penalties. Decoupled provisional resolution.│
├─────────────────────────────────┼─────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 6. Duplicate Intelligence       │ Proposed fixed weights and radii as production  │ Marked weights and radii as research hypotheses. Added │
│                                 │ formulas with automatic merging capability.     │ UNCERTAIN_MATCH and HUMAN_CONFIRMED states. Enforced   │
│                                 │                                                 │ RECOMMENDATION-ONLY mode. Preserved dispute rights.    │
├─────────────────────────────────┼─────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 7. Evaluation Benchmark Claims  │ Described PCMC-CivicBench-1500 as an existing   │ Reframed PCMC-CivicBench-1500 strictly as a planned    │
│                                 │ benchmark with target metrics presented as facts│ dataset specification. All metrics marked proposed targets│
│                                 │                                                 │ with required 95% CIs and incident-leakage prevention. │
├─────────────────────────────────┼─────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 8. Implementation Sequencing    │ Later stages depended on unvalidated outputs of │ Established mandatory approval gates after each phase. │
│                                 │ earlier phases without clear fallback paths.    │ Enforced safe fallbacks for unvalidated dependencies.  │
└─────────────────────────────────┴─────────────────────────────────────────────────┴────────────────────────────────────────────────────────┘
```

---

## 3. Canonical Versioned Taxonomy Registry (Version 2.0.0-PROPOSED)

All documents now derive strictly from this unified canonical registry:

```
┌───────────┬─────────────────────────────────┬────────────────┬──────────────────────────────────────────┬────────────────┐
│ Macro ID  │ Macro Category Name             │ Subcategory ID │ Subcategory Name                         │ Safety Hazard? │
├───────────┼─────────────────────────────────┼────────────────┼──────────────────────────────────────────┼────────────────┤
│ CAT-ROADS │ Roads & Footpaths               │ ROAD-POTH      │ Pothole (खड्डा)                          │ No             │
│ CAT-ROADS │ Roads & Footpaths               │ ROAD-SURF      │ Damaged Road Surface (खराब रस्ता)        │ No             │
│ CAT-ROADS │ Roads & Footpaths               │ ROAD-FOOT      │ Damaged Footpath / Walkway (फूटपाथ)      │ No             │
│ CAT-ROADS │ Roads & Footpaths               │ ROAD-MANH      │ Open / Sunken Manhole (उघडे मॅनहोल)      │ YES (CRITICAL) │
│ CAT-SANI  │ Sanitation & Solid Waste        │ SANI-GARB      │ Garbage Accumulation (कचरा साम्राज्य)    │ No             │
│ CAT-SANI  │ Sanitation & Solid Waste        │ SANI-OVRF      │ Overflowing Waste Bin (कचरा कुंडी)       │ No             │
│ CAT-SANI  │ Sanitation & Solid Waste        │ SANI-DUMP      │ Illegal Debris & C&D Waste (राडारोडा)     │ No             │
│ CAT-SANI  │ Sanitation & Solid Waste        │ SANI-DEAD      │ Dead Animal on Public Road (मृत जनावर)   │ YES (BIOHAZARD)│
│ CAT-DRAIN │ Drainage & Sewage               │ DRAIN-BLCK     │ Blocked Stormwater Drain (तुंबलेली गटारे)│ No             │
│ CAT-DRAIN │ Drainage & Sewage               │ DRAIN-OVRF     │ Overflowing Drain (पाणी रस्त्यावर येणे)  │ No             │
│ CAT-DRAIN │ Drainage & Sewage               │ DRAIN-SEWG     │ Raw Sewage Leakage (सांडपाणी वाहणे)      │ YES (BIOHAZARD)│
│ CAT-DRAIN │ Drainage & Sewage               │ DRAIN-COVR     │ Damaged Grating / Slab (तुटलेली जाळी)    │ No             │
│ CAT-WATR  │ Water Supply                    │ WATR-LEAK      │ Pipeline Burst / Leakage (पाईपलाईन फुटणे) │ No             │
│ CAT-WATR  │ Water Supply                    │ WATR-SCAR      │ Low / No Water Supply (पाणी न येणे)      │ No             │
│ CAT-WATR  │ Water Supply                    │ WATR-CONT      │ Contaminated Water (दूषित पाणी)          │ YES (HEALTH)   │
│ CAT-WATR  │ Water Supply                    │ WATR-PTAP      │ Damaged Public Standpost (सार्वजनिक नळ)  │ No             │
│ CAT-ELEC  │ Street Lighting & Electrical    │ ELEC-DARK      │ Streetlight Outage (पथदिवे बंद असणे)     │ No             │
│ CAT-ELEC  │ Street Lighting & Electrical    │ ELEC-WIRE      │ Exposed / Hanging Wire (उघडी विजेची वायर) │ YES (CRITICAL) │
│ CAT-ELEC  │ Street Lighting & Electrical    │ ELEC-POLE      │ Damaged / Leaning Pole (वाकलेला खांब)    │ YES (COLLAPSE) │
│ CAT-ELEC  │ Street Lighting & Electrical    │ ELEC-SPRK      │ Sparking Feeder / Transformer (ठिणग्या)  │ YES (FIRE)     │
│ CAT-PUBL  │ Public Infrastructure & Safety  │ PUBL-PROP      │ Damaged Median / Divider (मालमत्ता नुकसान)│ No             │
│ CAT-PUBL  │ Public Infrastructure & Safety  │ PUBL-TREE      │ Fallen Tree / Hazardous Branch (झाड पडणे) │ YES (OBSTRUCT) │
│ CAT-PUBL  │ Public Infrastructure & Safety  │ PUBL-STRU      │ Dilapidated Structure (धोकादायक इमारत)   │ YES (COLLAPSE) │
│ CAT-PUBL  │ Public Infrastructure & Safety  │ PUBL-SIGN      │ Damaged / Missing Signboard (दिशादर्शक)   │ No             │
│ CAT-UNKN  │ Unknown / Unsupported           │ UNKN-GENR      │ Unclassified / Non-Municipal / Low Info  │ No             │
└───────────┴─────────────────────────────────┴────────────────┴──────────────────────────────────────────┴────────────────┘
```

---

## 4. Corrected Data Contract Semantics

In [PHASE_2_DATA_CONTRACTS.md](file:///c:/Users/Shailesh/Antigravity/Civiclens/docs/phase-2/PHASE_2_DATA_CONTRACTS.md):

### 4.1 Strict Nullability & Unavailable State Taxonomies
1. **`UNKNOWN`:** The category, department, or attribute cannot be determined from available evidence.
2. **`NOT_CALCULATED`:** The processing stage was intentionally bypassed or not triggered.
3. **`NOT_APPLICABLE`:** The metric does not apply to this record (e.g. ASR speech confidence when no audio was uploaded).
4. **`INSUFFICIENT_EVIDENCE`:** Computation was attempted, but input quality was too low to yield a reliable metric.

### 4.2 Deletion of Synthetic Defaults
- `Complaint.physicalSeverityScore`: default changed from provisional 15 to `null`.
- `Complaint.operationalPriorityScore`: default changed from provisional 15 to `null`.
- `Incident.calculatedPriorityScore`: default changed from 50 to `null`.
- `Incident.verifiedSlaHours`: default changed from 48h to `null` (assigned ONLY when an authoritative municipal rule applies).

### 4.3 Evidence Provenance Tracking
Every evidence extraction block now tracks:
- `extractorName` (e.g. `"MobileNetV3_Local"`, `"Groq_Qwen_Vision"`, `"Whisper_Large_v3"`)
- `extractorVersion` (string)
- `executionStatus` (`"COMPLETED"` | `"FAILED"` | `"NOT_APPLICABLE"` | `"INSUFFICIENT_EVIDENCE"`)
- `executionDurationMs` (number or `null`)

---

## 5. Unresolved Assumptions & Authoritative Municipal Data Required

The following assets are formally logged as **unresolved engineering assumptions** pending authoritative municipal provision:

```
┌─────────────────────────────────┬─────────────────────────────────────────────────────────┬──────────────────────────────┐
│ Asset Requiring Verification    │ Authoritative Source Required                           │ Operational Mitigation       │
├─────────────────────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────┤
│ 1. PCMC Corporation Boundary     │ PCMC Town Planning Official GIS Shapefile / GeoJSON     │ Inbound points outside GIS   │
│                                 │                                                         │ route to Central Triage Desk.│
│ 2. 8 Zonal & 32 Ward Boundaries │ State Delimitation Gazette & PCMC GIS Smart City Portal │ Ward resolution unverified   │
│                                 │                                                         │ defaults to Central Triage.  │
│ 3. PWD / NHAI Corridor Buffers  │ MSRDC / National Highway Authority Chainage Gazette     │ Highway points flagged for   │
│                                 │                                                         │ inter-agency liaison desk.   │
│ 4. Official Departmental SLAs   │ PCMC Citizen Charter (नागरिकांची सनद)                   │ Automated SLA timers remain  │
│                                 │                                                         │ disabled (null).             │
│ 5. Junior Engineer Roster       │ Municipal Administrative Establishment Order            │ Tickets assigned to Ward     │
│                                 │                                                         │ pool rather than individuals.│
└─────────────────────────────────┴─────────────────────────────────────────────────────────┴──────────────────────────────┘
```

---

## 6. Proposed Targets vs. Validated Metrics

All model performance numbers have been formally separated into **Hypotheses / Proposed Targets** vs. **Empirical Results**:

| Model Domain | Proposed Engineering Target | Empirical Status in Phase 2A | Validation Protocol Required in Phase 2 |
| :--- | :--- | :--- | :--- |
| **24-Class Taxonomy F1** | $F_{1,\text{macro}} \ge 0.85$ | **UNVALIDATED TARGET** | Evaluate against holdout split of `PCMC-CivicBench-1500`. |
| **Safety-Critical Recall** | $\text{Recall}_{\text{safety}} \ge 0.95$ | **UNVALIDATED TARGET** | Zero-drop gate on `ROAD-MANH`, `ELEC-WIRE`, `ELEC-SPRK`. |
| **Confidence Calibration** | $\text{ECE} \le 0.05$ | **UNVALIDATED TARGET** | Fit Platt scaling parameters on 200 calibration samples. |
| **Severity MAE** | $\text{MAE} \le 7.0\text{ points}$ | **UNVALIDATED TARGET** | Spearman correlation against 3-engineer expert panel. |
| **Duplicate FPR@95% Recall** | $\text{FPR}_{95} \le 0.03$ | **UNVALIDATED TARGET** | Tested in recommendation-only mode against verified clusters. |
| **Resolution False Accept Rate**| $\text{FAR} \le 2.0\%$ | **UNVALIDATED TARGET** | Wilson score 95% CI on contractor resolution benchmark. |

---

## 7. Updated Implementation Roadmap & Sequential Approval Gates

Execution is structured into five sequential stages, each protected by an immutable approval gate:

```mermaid
flowchart TD
    P1[Phase 1 Baseline (Stabilized)] --> G2A{Gate 2A: Architectural Review}
    G2A -->|APPROVED| P2B[Phase 2B: Classification & Evidence Integration]
    P2B --> G2B{Gate 2B: Taxonomy & Extractor Audit}
    G2B -->|APPROVED| P2C[Phase 2C: Decision & Priority Engine]
    P2C --> G2C{Gate 2C: Calibration & Scoring Audit}
    G2C -->|APPROVED| P2D[Phase 2D: Verified Municipal Routing Engine]
    P2D --> G2D{Gate 2D: GIS Boundaries & Central Triage Audit}
    G2D -->|APPROVED| P2E[Phase 2E: Duplicate Intelligence & Incident Consolidation]
    P2E --> G2E{Gate 2E: Recommendation Mode & Dispute Audit}
    G2E -->|APPROVED| P2F[Phase 2F: Forensic Resolution Verification & CI Benchmark]
    P2F --> G2F{Gate 2F: Final Phase 2 Validation}
```

---

## 8. Final Approval Gate Evaluation

### Evaluation Checklist Against Section 10 Criteria:
- [x] **Taxonomy IDs are consistent:** All 24 subcategories + `UNKN-GENR` are identical across all documentation files and data contracts.
- [x] **Data contracts are internally consistent:** TypeScript interfaces and Mongoose schemas align on nullable scores and exact enums.
- [x] **Unknown values cannot become fabricated scores:** Scores, confidences, and SLAs default to `null`; `UNKNOWN`, `NOT_CALCULATED`, `NOT_APPLICABLE`, `INSUFFICIENT_EVIDENCE` semantics are enforced.
- [x] **Unsupported model classes cannot be misclassified by local fallback:** Local MobileNetV3 is strictly bounded to binary verification (`pothole`, `garbage`); all other inputs pass through to neutral cloud vision or `Central Triage Desk`.
- [x] **Routing assumptions are clearly marked unverified:** The Municipal Administrative Verification Matrix documents unverified assets; unverified cases route 100% to `Central Triage Desk`.
- [x] **Human-review states are defined:** Explicit human-in-the-loop states defined for classification (`MANUAL_REVIEW_REQUIRED`), duplicates (`UNCERTAIN_MATCH`), routing (`Central Triage Desk`), and resolution (`MANUAL_INSPECTION_REQUIRED`).
- [x] **Evaluation claims are separated from proposed targets:** `PCMC-CivicBench-1500` is documented as a planned dataset; all performance metrics are labeled as proposed targets with confidence interval requirements.
- [x] **Backward compatibility is documented:** Legacy `category` and `status` fields are preserved; non-breaking virtual getters maintain zero downtime.
- [x] **Non-destructive execution:** Zero source code files, database schemas, or production configurations were modified.

---

## 9. Concise Engineering Verdict

# **APPROVED FOR PHASE 2B**

### Exact Reasons for Approval:
1. **Complete Architectural Alignment:** All identifier drift and enum discrepancies between the taxonomy, contracts, routing rules, duplicate engine, and evaluation framework have been eliminated.
2. **Defensive Zero-Fabrication Enforcement:** All fabricated defaults (e.g. priority 50, provisional 15, SLA 48h) have been removed. System data contracts guarantee strict nullability for missing evidence.
3. **Safe Fallback Guarantees:** Uncalibrated models, contradictory evidence, unverified GIS boundaries, and uncertain duplicate matches deterministically route to human supervisors at the Central Triage Desk.
4. **Non-Destructive Rigor:** Phase 1 production functionality remains completely intact, and no application code or database records have been mutated.
