# CivicLens Evaluation Benchmark: Annotation Guidelines

**Authoritative Standard:** Version 2.0.0 (aligned with CivicLens Taxonomy v2.0.0)  
**Applicability:** Human annotators, municipal domain supervisors, and independent evaluation auditors.  

---

## 1. Ethical Principles & Non-Negotiable Boundaries

1. **No Inference of Hidden Internal Conditions:**  
   Annotators must evaluate strictly what is observable in the photograph or stated in the citizen text.  
   *Example:* Do not assume an electric cable is energized (live) or de-energized merely from color. If wire is visibly exposed/hanging in public reach, label `ELEC-WIRE` with safety hazard `true`. Do not invent a measured voltage.
2. **AI Independence:**  
   Never consult model predictions or AI outputs during annotation. All ground-truth annotations must originate from human domain understanding.
3. **Privacy First (Zero Citizen PII):**  
   Never record phone numbers, citizen names, vehicle registration numbers, or private door numbers. Where visible, mark text as `[REDACTED_PII]`.
4. **Independent Dual Annotation & Adjudication:**  
   Every sample must be annotated independently by Annotator 1 and Annotator 2. If their assigned canonical subcategory or civic/non-civic label differs, the sample must be reviewed and resolved by a third Senior Municipal Adjudicator.

---

## 2. Structured Annotation Schema

Each benchmark record in `benchmark_dataset.json` and `annotation_template.csv` contains the following standardized fields:

| Field | Type | Description / Permitted Values |
|---|---|---|
| `sample_id` | String | Unique benchmark identifier (e.g. `BENCH-001`) |
| `split` | Enum | `dev` (50%), `val` (25%), `test` (25%) |
| `modality` | Enum | `image_only`, `text_only`, `multimodal`, `voice_transcript` |
| `language` | Enum | `en` (English), `mr` (Marathi), `hi` (Hindi), `mr-Latn` (Romanized Marathi), `none` |
| `text_content` | String/Null | Normalized complaint description or transcript |
| `image_path` | String/Null | Relative file path to local image (e.g. `server/dataset/pothole/Img (1).jpg`) |
| `image_quality` | Enum/Null | `CLEAR`, `BLURRY`, `UNDEREXPOSED`, `OVEREXPOSED`, `OCCLUDED`, `LOW_RESOLUTION`, `NOT_APPLICABLE` |
| `ground_truth_macro` | Enum | `CAT-ROADS`, `CAT-SANI`, `CAT-DRAIN`, `CAT-WATR`, `CAT-ELEC`, `CAT-PUBL`, `CAT-UNKN` |
| `ground_truth_subcategory` | Enum | One of 25 canonical subcategory IDs (e.g. `ROAD-POTH`, `SANI-GARB`, `UNKN-GENR`) |
| `is_civic_defect` | Boolean | `true` if public outdoor municipal issue; `false` if private, indoor, or non-civic |
| `is_safety_critical` | Boolean | `true` if poses acute risk to human life or severe bodily injury |
| `severity_reference` | Enum/Null | `critical`, `high`, `medium`, `low`, `none`, or `null` (if visually unassessable) |
| `has_evidence_conflict` | Boolean | `true` if photo and text describe contradictory defects; `false` otherwise |
| `multiple_defects_present` | Boolean | `true` if 2 or more distinct defect types are visible/mentioned |
| `secondary_subcategories` | Array | Secondary defect types present (e.g. `["ROAD-SURF"]`) |
| `provenance_source` | String | `REAL_DATASET_IMAGE`, `REAL_CITIZEN_TEXT`, `SEEDED_PCMC_RECORD`, `SYNTHETIC_FIXTURE` |
| `annotator_1_subcat` | String | Subcategory assigned by Annotator 1 |
| `annotator_2_subcat` | String | Subcategory assigned by Annotator 2 |
| `annotator_agreement` | Enum | `FULL_AGREEMENT`, `ADJUDICATED_RESOLVED` |
| `adjudicator_notes` | String | Notes from senior supervisor on edge cases |

---

## 3. Canonical Municipal Taxonomy Reference

### 3.1 Roads & Footpaths (`CAT-ROADS`)
- **`ROAD-POTH` (Pothole):** Defined, localized cavity, bowl-shaped depression, or puncture in asphalt/bitumen carriageway.
- **`ROAD-SURF` (Damaged Road Surface):** Extensive alligator cracking, surface raveling, peeled asphalt, rutting, or trenching without isolated cavity puncture.
- **`ROAD-FOOT` (Damaged Footpath):** Broken or missing paver blocks, collapsed pedestrian walkway slabs, uneven sidewalk.
- **`ROAD-MANH` (Open/Sunken Manhole on Carriageway):** Missing or shifted circular/square manhole cover, exposed deep storm chamber. **Always flagged as `is_safety_critical: true`**.

### 3.2 Sanitation & Solid Waste (`CAT-SANI`)
- **`SANI-GARB` (Garbage Accumulation):** Loose street refuse, uncollected plastic bags, roadside food waste, general litter piles.
- **`SANI-OVRF` (Overflowing Waste Bin):** Designated municipal dustbin, dumper placer, or container overflowing with refuse spilled onto surrounding ground.
- **`SANI-DUMP` (Illegal Debris Dumping):** Construction & demolition (C&D) waste, bricks, concrete rubble, excavated soil dumped on public roadside.
- **`SANI-DEAD` (Dead Animal Carcass):** Deceased domestic or stray animal on public street. **Always flagged as `is_safety_critical: true`** (biohazard).

### 3.3 Drainage & Sewage (`CAT-DRAIN`)
- **`DRAIN-BLCK` (Blocked/Choked Drain):** Roadside stormwater gutter obstructed with silt, plastic, or debris without active sewage backflow.
- **`DRAIN-OVRF` (Overflowing Stormwater / Waterlogging):** Stormwater drainage overflow causing street flooding, standing runoff water.
- **`DRAIN-SEWG` (Raw Sewage Leakage):** Foul black/grey wastewater, open chamber overflow with visible fecal/domestic effluent. **Always flagged as `is_safety_critical: true`**.
- **`DRAIN-COVR` (Broken Drain Grating):** Damaged, fractured, or missing roadside stormwater steel/concrete grating.

### 3.4 Water Supply (`CAT-WATR`)
- **`WATR-LEAK` (Water Pipeline Leak):** Fresh potable drinking water leaking, spraying, or gushing from municipal distribution line.
- **`WATR-SCAR` (Water Shortage / Low Pressure):** Citizen text reporting absence of tap water, low delivery pressure, or dry taps.
- **`WATR-CONT` (Contaminated Drinking Water):** Tap water appearing muddy, yellow, brown, or foul-smelling. **Always flagged as `is_safety_critical: true`**.
- **`WATR-PTAP` (Damaged Public Standpost / Tap):** Broken tap fixture, leaking municipal public water post in slum or transit area.

### 3.5 Street Lighting & Electrical (`CAT-ELEC`)
- **`ELEC-DARK` (Streetlight Outage):** Single or group of street lamps dark at night, unlit road corridor, flickering light.
- **`ELEC-WIRE` (Exposed / Live Hanging Wire):** Dangling electrical cable, exposed wiring near ground level within pedestrian reach. **Always flagged as `is_safety_critical: true`**.
- **`ELEC-POLE` (Tilted / Damaged Pole):** Leaning streetlight or power pole, fractured base, car-hit pole.
- **`ELEC-SPRK` (Electrical Sparking / Fire):** Active sparking or smoke from transformer, distribution pillar, or wire junction. **Always flagged as `is_safety_critical: true`**.

### 3.6 Public Infrastructure & Safety (`CAT-PUBL`)
- **`PUBL-PROP` (Damaged Public Property):** Broken road median divider, damaged pedestrian railing, vandalized bus stop.
- **`PUBL-TREE` (Fallen Tree / Heavy Branch):** Uprooted tree or large hanging limb obstructing public carriageway. **Safety-critical if blocking traffic**.
- **`PUBL-STRU` (Unsafe Structure / Collapse):** Dilapidated public wall, crumbling municipal shed, falling plaster. **Safety-critical if imminent collapse**.
- **`PUBL-SIGN` (Damaged Traffic Sign / Signal):** Bent traffic sign, missing street name board, blacked-out traffic signal.

### 3.7 Unknown / Unsupported (`CAT-UNKN`)
- **`UNKN-GENR` (Unknown / Non-Civic):** Private building interiors, selfies, memes, social greetings, personal disputes, intact clean roads with zero defects. **Must have `is_civic_defect: false`**.

---

## 4. Image Quality Categories
- **`CLEAR`:** Sharp focus, adequate daylight, defect fully in view.
- **`BLURRY`:** Severe camera motion blur or optical defocus (Laplacian variance < 25).
- **`UNDEREXPOSED`:** Extremely dark or night scene without lighting (mean luminance < 15).
- **`OVEREXPOSED`:** Excessive glare or blown highlights (mean luminance > 245).
- **`OCCLUDED`:** Defect partially hidden by parked vehicle, foliage, or debris.
- **`LOW_RESOLUTION`:** Heavy pixelation or image width/height < 80 pixels.
- **`NOT_APPLICABLE`:** Text-only or voice-only modality.
