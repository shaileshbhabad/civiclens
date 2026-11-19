# CivicLens Proposed Civic Issue Taxonomy (v2.0)
## Hierarchical Municipal Issue Classification & Disambiguation Specification

**Version:** 2.0.0-PROPOSED  
**Date:** November 15, 2026  
**Status:** Architecture Blueprint (Phase 2A)  
**Scope:** CivicLens Grievance Classification Engine (Anchored for Urban Local Bodies / PCMC Context)  

> [!NOTE]
> This document specifies the **CivicLens Proposed Taxonomy**, an engineering classification framework designed for automated multimodal AI intake and municipal routing. It is not an official municipal gazette of PCMC or PMC, but is structured to map directly into standard urban local body departmental jurisdictions.

---

## 1. Taxonomy Overview & Design Principles

The Phase 1 architecture operated on a coarse 6-class system (`pothole`, `garbage`, `drainage`, `streetlight`, `water_leak`, `other`). While effective for basic triage, field validation demonstrated critical operational ambiguities:
- A citizen reporting an **open manhole** on a road surface was routed to the *Roads Department*, whereas manhole chamber maintenance in urban bodies falls under *Drainage & Sewerage*.
- **Sewage overflowing** was frequently conflated with **drinking water pipeline bursts**, leading to conflicting crew dispatches.
- **Illegal construction debris dumping** was routed to routine household waste collection crews who lack heavy hydraulic excavators.

The Phase 2 Taxonomy establishes a **2-tier hierarchical taxonomy**: **6 Macro-Categories** containing **24 Specific Subcategories**, plus an explicit **Unknown/Unsupported Category (`CAT-UNK`)**.

```
[Macro-Category (Tier 1)]
       │
       ├── Subcategory 1 (Tier 2) -> Candidate Department
       ├── Subcategory 2 (Tier 2) -> Candidate Department
       ├── Subcategory 3 (Tier 2) -> Candidate Department
       └── Subcategory 4 (Tier 2) -> Candidate Department
```

---

## 2. Comprehensive Taxonomy Specification

### Category A: Roads & Footpaths (`CAT-ROADS`)
*Primary Candidate Department:* **Roads & Infrastructure Department (अभियांत्रिकी / रस्ते विभाग)**

#### 1. `ROAD-POTH` — Pothole (खड्डा)
- **Definition:** A localized bowl-shaped structural depression, cavity, or breach in the asphalt/bitumen road surface caused by traffic wear and moisture infiltration.
- **Inclusion Criteria:** Cavities in vehicular carriageways with visible edges and depth $\ge 3$ cm.
- **Exclusion Criteria:** Trench excavations made for utility laying (`ROAD-SURF`); open manhole chambers without covers (`DRAIN-COVR` or `ROAD-MANH`).
- **Required Evidence:** Visual asphalt cavity; vehicular carriageway context; text mentioning "khadda", "crater", "car rim damage".
- **Possible Safety Hazards:** Vehicle skidding, two-wheeler loss of balance, fatal road accidents at night.
- **Candidate Municipal Responsibility:** Roads Department (Carriageway Maintenance Division).

#### 2. `ROAD-SURF` — Damaged Road Surface (खराब रस्ता / डांबरीकरण उखडणे)
- **Definition:** Widespread surface distress, raveling, asphalt stripping, rutting, corrugation, or unpaved utility trenches exceeding localized pothole dimensions.
- **Inclusion Criteria:** Longitudinal trenches $>2$ meters, extensive surface aggregate loosening, uneven road restoration after utility digging.
- **Exclusion Criteria:** Discrete isolated potholes $<1$ meter diameter (`ROAD-POTH`); pedestrian walkway damage (`ROAD-FOOT`).
- **Required Evidence:** Extended road strip devoid of top asphalt layer; exposed sub-base gravel.
- **Possible Safety Hazards:** Loss of vehicle traction, extreme dust pollution, traffic congestion.
- **Candidate Municipal Responsibility:** Roads Department (Resurfacing & Capital Works Division).

#### 3. `ROAD-FOOT` — Damaged Footpath / Pedestrian Walkway (फूटपाथची दुरवस्था)
- **Definition:** Broken, displaced, missing, or uneven pedestrian paving blocks, kerb stones, or tactile walkways along roadside corridors.
- **Inclusion Criteria:** Paver blocks dislodged, broken kerb edges, pedestrian walkways with trip hazards.
- **Exclusion Criteria:** Vehicular road surface (`ROAD-POTH`); open utility chambers on footpaths (`ROAD-MANH`).
- **Required Evidence:** Pedestrian walkway context; interlocking blocks cracked or lifted.
- **Possible Safety Hazards:** Pedestrian falls, elderly citizen injury, forcing pedestrians onto live traffic lanes.
- **Candidate Municipal Responsibility:** Roads Department (Footpath & Beautification Wing).

#### 4. `ROAD-MANH` — Open / Sunken Manhole on Carriageway (उघडे मॅनहोल)
- **Definition:** Missing, displaced, broken, or severely sunken circular or rectangular stormwater/sewer access manhole on a public road or footpath.
- **Inclusion Criteria:** Exposed vertical cavity leading into underground municipal utility network.
- **Exclusion Criteria:** Surface drain grating with minor crack (`DRAIN-COVR`).
- **Required Evidence:** Deep void penetrating subterranean conduit; missing cast iron or RCC circular cover.
- **Possible Safety Hazards:** **CRITICAL LIFE HAZARD.** Fatal fall risk for pedestrians, catastrophic two-wheeler plunge, vehicle axle destruction.
- **Candidate Municipal Responsibility:** Roads & Drainage Joint Flying Squad (Emergency 2-hour SLA).

---

### Category B: Sanitation & Solid Waste (`CAT-SANI`)
*Primary Candidate Department:* **Health & Sanitation Department (आरोग्य व स्वच्छता विभाग)**

#### 1. `SANI-GARB` — Garbage Accumulation (कचऱ्याचे साम्राज्य)
- **Definition:** Uncollected domestic or commercial municipal solid waste accumulated on public roadsides, vacant plots, or market corners.
- **Inclusion Criteria:** Organic and inorganic mixed household waste mounds exceeding $1 \text{ m}^3$ in public view.
- **Exclusion Criteria:** Overflowing municipal steel container (`SANI-OVRF`); large-scale industrial or construction debris (`SANI-DUMP`).
- **Required Evidence:** Plastic bags, food waste, scattered litter, stray animal foraging.
- **Possible Safety Hazards:** Disease vector breeding (dengue, cholera), foul odor, pedestrian obstruction.
- **Candidate Municipal Responsibility:** Sanitation Department (Ward Health Inspector / Waste Collection Crew).

#### 2. `SANI-OVRF` — Overflowing Waste Bin / Ghanta Gadi Point (ओव्हरफ्लो कचरा कुंडी)
- **Definition:** Designated municipal dustbin, dumper placer, or waste collection point overflowing beyond containment capacity onto the surrounding pavement.
- **Inclusion Criteria:** Waste spilling over the lip of an official PCMC green/blue bin or metallic skip container.
- **Exclusion Criteria:** Open dumping where no official container exists (`SANI-GARB`).
- **Required Evidence:** Municipal waste container visible with spillover pile surrounding base.
- **Possible Safety Hazards:** Vector propagation, roadside blockage, toxic leachate runoff.
- **Candidate Municipal Responsibility:** Sanitation Department (Solid Waste Transport Division).

#### 3. `SANI-DUMP` — Illegal Debris & C&D Waste Dumping (राडारोडा / अनधिकृत डम्पिंग)
- **Definition:** Unauthorized dumping of construction and demolition (C&D) waste, bricks, concrete blocks, plaster rubble, or commercial scrap on public land.
- **Inclusion Criteria:** Mineral rubble, stone slabs, excavation earth, commercial waste piles.
- **Exclusion Criteria:** Organic/kitchen household garbage (`SANI-GARB`).
- **Required Evidence:** Concrete debris, demolished masonry, heavy truck dump marks.
- **Possible Safety Hazards:** Severe carriageway narrowing, tyre punctures, dust emissions.
- **Candidate Municipal Responsibility:** Sanitation Department (C&D Waste Enforcement Squad).

#### 4. `SANI-DEAD` — Dead Animal on Public Road (मृत जनावर)
- **Definition:** Carcass of an animal (stray dog, cat, cattle, bird) lying on a public street, footpath, or open municipal space.
- **Inclusion Criteria:** Any deceased animal requiring emergency veterinary collection.
- **Exclusion Criteria:** Animal slaughterhouse legal waste (`SANI-GARB`).
- **Required Evidence:** Animal carcass visible on carriageway or public ground.
- **Possible Safety Hazards:** **HIGH BIOHAZARD.** Rapid biological decomposition, disease transmission, severe public distress.
- **Candidate Municipal Responsibility:** Veterinary & Public Health Department (Emergency Collection Unit).

---

### Category C: Drainage & Sewage (`CAT-DRAIN`)
*Primary Candidate Department:* **Drainage & Sewerage Department (सांडपाणी व जलनिस्सारण विभाग)**

#### 1. `DRAIN-BLCK` — Blocked Stormwater Drain (तुंबलेली गटारे)
- **Definition:** Surface or roadside stormwater drainage channel choked with plastic waste, silt, or debris preventing natural rainwater runoff.
- **Inclusion Criteria:** Stagnant water sitting inside open roadside concrete gutter; visible silt choke.
- **Exclusion Criteria:** Sewage chamber backflow (`DRAIN-SEWG`); completely dry intact drain channel.
- **Required Evidence:** Debris-filled gutter channel; stagnant dark water without active pipeline burst.
- **Possible Safety Hazards:** Mosquito breeding, premature road asphalt stripping, flash waterlogging during rains.
- **Candidate Municipal Responsibility:** Drainage Department (Stormwater Maintenance Wing).

#### 2. `DRAIN-OVRF` — Overflowing Drain / Road Waterlogging (गटाराचे पाणी रस्त्यावर येणे)
- **Definition:** Stormwater or runoff overflowing the banks of the roadside drainage channel and inundating public thoroughfares.
- **Inclusion Criteria:** Active sheet flow of stormwater across road pavement originating from a choked drain.
- **Exclusion Criteria:** Pressurized potable drinking water pipeline geyser (`WATR-LEAK`).
- **Required Evidence:** Water spilling over drain lip; flooded road section with debris perimeter.
- **Possible Safety Hazards:** Vehicle hydroplaning, engine stalling, pedestrian submersion hazards.
- **Candidate Municipal Responsibility:** Drainage Department (Quick Response Dewatering Squad).

#### 3. `DRAIN-SEWG` — Raw Sewage Leakage / Manhole Backflow (ड्रेनेजचे सांडपाणी वाहणे)
- **Definition:** Underground sanitary sewerage network backflow or pipeline rupture discharging raw sewage, human waste, and blackwater onto ground level.
- **Inclusion Criteria:** Dark/blackish foul-smelling effluence bubbling up from sewer manhole chamber or soil.
- **Exclusion Criteria:** Clear potable water leak from pressurized distribution main (`WATR-LEAK`).
- **Required Evidence:** Bubbling sewer lid; dark discolored sewage water; foam or solid human waste.
- **Possible Safety Hazards:** **SEVERE BIOHAZARD.** Epidemic risk (hepatitis, typhoid), contamination of shallow groundwater, noxious gas release.
- **Candidate Municipal Responsibility:** Sewerage Maintenance Department (Jetting Machine Division).

#### 4. `DRAIN-COVR` — Damaged Drainage Grating / Chamber Slab (ड्रेनेजची तुटलेली जाळी)
- **Definition:** Cracked, dislodged, fractured, or missing iron grating or RCC perforated slab covering roadside stormwater gutters.
- **Inclusion Criteria:** Broken steel or concrete grate over surface drain with gap $>10$ cm.
- **Exclusion Criteria:** Deep sewer access manhole in carriageway center (`ROAD-MANH`).
- **Required Evidence:** Broken metal grid or shattered concrete slab over roadside drain trench.
- **Possible Safety Hazards:** Pedestrian foot entrapment, bicycle tyre entrapment, trip injury.
- **Candidate Municipal Responsibility:** Drainage Department (Civil Repairs Wing).

---

### Category D: Water Supply (`CAT-WATR`)
*Primary Candidate Department:* **Water Supply Department (पाणीपुरवठा विभाग)**

#### 1. `WATR-LEAK` — Water Pipeline Burst / Leakage (पाण्याची पाईपलाईन फुटणे)
- **Definition:** Pressurized distribution main, valve, or public utility pipe fracture discharging clean potable drinking water into public areas.
- **Inclusion Criteria:** Clean/clear water jetting, geysering, or pooling under pressure from ground or pipeline joints.
- **Exclusion Criteria:** Foul blackwater sewage leakage (`DRAIN-SEWG`); stagnant surface gutter water (`DRAIN-BLCK`).
- **Required Evidence:** Active pressurized water flow; pooling of clean potable water on asphalt.
- **Possible Safety Hazards:** Severe loss of municipal drinking water, road sub-base erosion resulting in sinkholes, drop in neighborhood water pressure.
- **Candidate Municipal Responsibility:** Water Supply Department (Pipeline Maintenance & Leakage Cell).

#### 2. `WATR-SCAR` — Low / No Water Supply (पाणी न येणे / कमी दाब)
- **Definition:** Prolonged disruption, unannounced cut, or inadequate pressure in scheduled municipal piped water supply to citizen residences.
- **Inclusion Criteria:** Residential tap dry during scheduled supply hours; supply pressure insufficient to fill ground-level sumps.
- **Exclusion Criteria:** Pipeline physical rupture in street (`WATR-LEAK`).
- **Required Evidence:** Textual description citing ward/society schedule; photo of dry tap or citizen queue.
- **Possible Safety Hazards:** Public distress, disruption of essential hygiene, civil unrest.
- **Candidate Municipal Responsibility:** Water Supply Department (Zonal Hydraulic Engineer).

#### 3. `WATR-CONT` — Contaminated / Turbid Water Supply (दूषित / गढूळ पाणी)
- **Definition:** Municipal tap water delivered with abnormal discoloration (yellow, brown, black), pungent chemical/sewage smell, or suspended particulates.
- **Inclusion Criteria:** Discolored drinking water drawn directly from municipal connection point.
- **Exclusion Criteria:** Internal private building tank contamination (requires citizen clarification).
- **Required Evidence:** Photograph of filled glass/bucket showing turbid or discolored fluid.
- **Possible Safety Hazards:** **SEVERE PUBLIC HEALTH EMERGENCY.** Mass waterborne epidemic (gastroenteritis, cholera).
- **Candidate Municipal Responsibility:** Water Quality & Testing Laboratory / Water Supply Emergency Cell.

#### 4. `WATR-PTAP` — Damaged Public Standpost / Tap (सार्वजनिक नळाची तोडफोड)
- **Definition:** Physical vandalism, broken brass bibcock, missing valve, or continuous uncontrolled wastage at an urban municipal public standpost.
- **Inclusion Criteria:** Municipal community tap flowing continuously without shut-off valve; broken standpost pillar.
- **Exclusion Criteria:** Major transmission pipeline burst (`WATR-LEAK`).
- **Required Evidence:** Community tap fixture broken, leaking brass fitting, continuous unmetered flow.
- **Possible Safety Hazards:** Water wastage, localized slush accumulation, breeding of vectors.
- **Candidate Municipal Responsibility:** Water Supply Department (Local Distribution Maintenance).

---

### Category E: Street Lighting & Electrical (`CAT-ELEC`)
*Primary Candidate Department:* **Electrical Department (विद्युत विभाग)**

#### 1. `ELEC-DARK` — Streetlight Not Working / Dark Stretch (पथदिवे बंद असणे)
- **Definition:** Public municipal street pole luminaires, LED fixtures, or entire road lighting circuits failing to illuminate during evening hours.
- **Inclusion Criteria:** Dark street luminaire after sunset; dark residential lane.
- **Exclusion Criteria:** Physically collapsed pole (`ELEC-POLE`); active electrical sparking (`ELEC-SPRK`).
- **Required Evidence:** Photograph of unlit pole luminaire at night; pole identity number; road darkness context.
- **Possible Safety Hazards:** Heightened vulnerability to street crime, pedestrian insecurity, vehicle collisions with unlit road obstacles.
- **Candidate Municipal Responsibility:** Electrical Department (Public Lighting Division).

#### 2. `ELEC-WIRE` — Exposed / Hanging Live Wire (उघडी विजेची वायर)
- **Definition:** Insulation-stripped, snapped, dangling, or unsealed low/medium voltage electrical conductors within reach of pedestrians or vehicles.
- **Inclusion Criteria:** Wire dangling below 2.5 meters from ground; unsealed junction box on street pole.
- **Exclusion Criteria:** Non-electrical telecom/fiber optic cables without voltage (requires optical/text check).
- **Required Evidence:** Hanging cables near footpaths; open metallic junction base box with visible busbars.
- **Possible Safety Hazards:** **IMMEDIATE FATAL RISK (ELECTROCUTION).** Lethal shock risk during rain/puddle contact.
- **Candidate Municipal Responsibility:** Electrical Department & MSEDCL Liaison Flying Squad (Immediate 1-hour SLA).

#### 3. `ELEC-POLE` — Damaged / Tilted Electric Pole (वाकलेला विजेचा खांब)
- **Definition:** Steel tubular, spun concrete, or high-mast luminaire pole tilted at dangerous angles ($>15^\circ$), corroded at the base, or struck by vehicles.
- **Inclusion Criteria:** Structural leaning of pole over carriageway or walkway; severe base metal corrosion.
- **Exclusion Criteria:** Minor paint peel without structural compromise.
- **Required Evidence:** Leaning vertical axis relative to background buildings; foundation concrete fracture.
- **Possible Safety Hazards:** **EXTREME CRUSH & ELECTROCUTION RISK.** Imminent collapse onto pedestrians or traffic.
- **Candidate Municipal Responsibility:** Electrical Department (Infrastructure Repair Division).

#### 4. `ELEC-SPRK` — Sparking Feeder Pillar / Transformer (ट्रान्सफॉर्मरला आग / ठिणग्या)
- **Definition:** Active electrical arcing, flashing sparks, smoke, or burning smell emanating from roadside feeder pillars, distribution boxes, or pole-mounted transformers.
- **Inclusion Criteria:** Visible sparks, smoke, scorch marks on distribution boxes.
- **Exclusion Criteria:** Luminaire simple lamp outage (`ELEC-DARK`).
- **Required Evidence:** Charred electrical box; visible flash; citizen urgency description.
- **Possible Safety Hazards:** **FIRE & EXPLOSION HAZARD.** Electrical fire spread to adjacent shops/trees, localized power blackout.
- **Candidate Municipal Responsibility:** Fire Department & Electrical Department Emergency Response.

---

### Category F: Public Infrastructure & Safety (`CAT-PUBL`)
*Primary Candidate Department:* **Encroachment, Garden, or Civil Works Department**

#### 1. `PUBL-PROP` — Damaged Public Property / Road Divider (सार्वजनिक मालमत्तेचे नुकसान)
- **Definition:** Shattered concrete median dividers, broken pedestrian railings, damaged bus shelters (PMPML), or collapsed boundary walls.
- **Inclusion Criteria:** Dislocated concrete road median blocks; mangled bus shelter sheet or bench.
- **Exclusion Criteria:** Road carriageway asphalt surface (`ROAD-POTH`, `ROAD-SURF`).
- **Required Evidence:** Fractured median kerbs; broken steel railing segments; damaged public structure.
- **Possible Safety Hazards:** Illegal vehicle U-turns across broken medians, pedestrian impalement on broken railings.
- **Candidate Municipal Responsibility:** Civil Works / Traffic Engineering Department.

#### 2. `PUBL-TREE` — Fallen Tree / Hazardous Tree Branch (झाड / फांदी पडणे)
- **Definition:** Tree uprooted by storm/decay blocking a public road, or large dead tree branch precariously dangling over a carriageway or electrical wires.
- **Inclusion Criteria:** Trunk or branches obstructing traffic flow or resting on overhead power lines.
- **Exclusion Criteria:** Routine garden trimming requests on private premises.
- **Required Evidence:** Foliage and timber obstructing roadway or entangled in cables.
- **Possible Safety Hazards:** Road blockage, crushing hazard for vehicles, secondary electrical line rupture.
- **Candidate Municipal Responsibility:** Garden & Tree Authority Department (वृक्ष प्राधिकरण विभाग).

#### 3. `PUBL-STRU` — Unsafe / Dilapidated Building Structure (धोकादायक इमारत)
- **Definition:** Structural cracks, crumbling balconies, falling concrete chunks, or imminent collapse risk of aging buildings or public overbridges.
- **Inclusion Criteria:** Public structural facade falling onto sidewalk; structural shear cracks.
- **Exclusion Criteria:** Potholes on bridge deck (`ROAD-POTH`).
- **Required Evidence:** Spalled concrete with exposed rusty rebar; deep foundation fractures.
- **Possible Safety Hazards:** **MASS CASUALTY RISK.** Structural collapse onto pedestrians or residents.
- **Candidate Municipal Responsibility:** Structural Safety & Disaster Management Cell.

#### 4. `PUBL-SIGN` — Damaged / Missing Traffic Signboard (तुटलेले दिशादर्शक फलक)
- **Definition:** Traffic signal light not functioning, directional street signs knocked down, or missing regulatory boards (Stop, One Way).
- **Inclusion Criteria:** Bent or missing intersection signage; dark traffic signal head.
- **Exclusion Criteria:** Street lighting luminaire outage (`ELEC-DARK`).
- **Required Evidence:** Traffic board twisted, obscured by branches, or lying on ground.
- **Possible Safety Hazards:** Blind intersection collisions, traffic chaos, driver confusion.
- **Candidate Municipal Responsibility:** Traffic Police Coordination & Urban Signage Wing.

---

### Category G: Unknown / Unsupported (`CAT-UNKN`)
*Primary Candidate Department:* **Central Triage Desk (केंद्रीय वर्गीकरण कक्ष)**

#### `UNKN-GENR` — Unclassified / Non-Municipal / Insufficient Data
- **Definition:** Submissions where visual or textual evidence is ambiguous, outside urban local body purview (private property disputes, judicial matters, central/state infrastructure outside municipal authority), or lacks sufficient resolution to classify.
- **Routing:** Automatically routed to the **Central Triage Desk** for human review. Never auto-rejected.

---

## 3. Canonical Taxonomy Registry (Version 2.0.0-PROPOSED)

This table defines the single, authoritative registry of all categories and subcategories in CivicLens Phase 2. All data contracts, Mongoose enums, API payloads, routing rules, and unit tests MUST derive strictly from these identifiers:

| Macro ID | Macro Name (EN / MR) | Subcategory ID | Subcategory Name (EN / MR) | Safety Critical? |
| :--- | :--- | :--- | :--- | :---: |
| `CAT-ROADS` | Roads & Footpaths (रस्ते व फूटपाथ) | `ROAD-POTH` | Pothole (खड्डा) | No |
| `CAT-ROADS` | Roads & Footpaths (रस्ते व फूटपाथ) | `ROAD-SURF` | Damaged Road Surface (खराब रस्ता / उखडलेले डांबर) | No |
| `CAT-ROADS` | Roads & Footpaths (रस्ते व फूटपाथ) | `ROAD-FOOT` | Damaged Footpath / Walkway (फूटपाथची दुरवस्था) | No |
| `CAT-ROADS` | Roads & Footpaths (रस्ते व फूटपाथ) | `ROAD-MANH` | Open / Sunken Manhole on Carriageway (उघडे मॅनहोल) | **YES** |
| `CAT-SANI` | Sanitation & Solid Waste (आरोग्य व स्वच्छता) | `SANI-GARB` | Garbage Accumulation (कचऱ्याचे साम्राज्य) | No |
| `CAT-SANI` | Sanitation & Solid Waste (आरोग्य व स्वच्छता) | `SANI-OVRF` | Overflowing Waste Bin (ओव्हरफ्लो कचरा कुंडी) | No |
| `CAT-SANI` | Sanitation & Solid Waste (आरोग्य व स्वच्छता) | `SANI-DUMP` | Illegal Debris & C&D Waste Dumping (राडारोडा / अनधिकृत डम्पिंग) | No |
| `CAT-SANI` | Sanitation & Solid Waste (आरोग्य व स्वच्छता) | `SANI-DEAD` | Dead Animal on Public Road (मृत जनावर) | **YES** |
| `CAT-DRAIN` | Drainage & Sewage (सांडपाणी व जलनिस्सारण) | `DRAIN-BLCK` | Blocked Stormwater Drain (तुंबलेली गटारे) | No |
| `CAT-DRAIN` | Drainage & Sewage (सांडपाणी व जलनिस्सारण) | `DRAIN-OVRF` | Overflowing Drain / Road Waterlogging (गटाराचे पाणी रस्त्यावर येणे) | No |
| `CAT-DRAIN` | Drainage & Sewage (सांडपाणी व जलनिस्सारण) | `DRAIN-SEWG` | Raw Sewage Leakage / Manhole Backflow (ड्रेनेजचे सांडपाणी वाहणे) | **YES** |
| `CAT-DRAIN` | Drainage & Sewage (सांडपाणी व जलनिस्सारण) | `DRAIN-COVR` | Damaged Drainage Grating / Chamber Slab (ड्रेनेजची तुटलेली जाळी) | No |
| `CAT-WATR` | Water Supply (पाणीपुरवठा) | `WATR-LEAK` | Water Pipeline Burst / Leakage (पाण्याची पाईपलाईन फुटणे) | No |
| `CAT-WATR` | Water Supply (पाणीपुरवठा) | `WATR-SCAR` | Low / No Water Supply (पाणी न येणे / कमी दाब) | No |
| `CAT-WATR` | Water Supply (पाणीपुरवठा) | `WATR-CONT` | Contaminated / Turbid Water Supply (दूषित / गढूळ पाणी) | **YES** |
| `CAT-WATR` | Water Supply (पाणीपुरवठा) | `WATR-PTAP` | Damaged Public Standpost / Tap (सार्वजनिक नळाची तोडफोड) | No |
| `CAT-ELEC` | Street Lighting & Electrical (विद्युत व पथदिवे) | `ELEC-DARK` | Streetlight Not Working / Dark Stretch (पथदिवे बंद असणे) | No |
| `CAT-ELEC` | Street Lighting & Electrical (विद्युत व पथदिवे) | `ELEC-WIRE` | Exposed / Hanging Live Wire (उघडी विजेची वायर) | **YES** |
| `CAT-ELEC` | Street Lighting & Electrical (विद्युत व पथदिवे) | `ELEC-POLE` | Damaged / Tilted Electric Pole (वाकलेला विजेचा खांब) | **YES** |
| `CAT-ELEC` | Street Lighting & Electrical (विद्युत व पथदिवे) | `ELEC-SPRK` | Sparking Feeder Pillar / Transformer (ट्रान्सफॉर्मरला आग / ठिणग्या) | **YES** |
| `CAT-PUBL` | Public Infrastructure & Safety (सार्वजनिक सुविधा व सुरक्षितता) | `PUBL-PROP` | Damaged Public Property / Divider / Railing (सार्वजनिक मालमत्तेचे नुकसान) | No |
| `CAT-PUBL` | Public Infrastructure & Safety (सार्वजनिक सुविधा व सुरक्षितता) | `PUBL-TREE` | Fallen Tree / Hazardous Branch (झाड / फांदी पडणे) | **YES** |
| `CAT-PUBL` | Public Infrastructure & Safety (सार्वजनिक सुविधा व सुरक्षितता) | `PUBL-STRU` | Unsafe / Dilapidated Structure (धोकादायक इमारत) | **YES** |
| `CAT-PUBL` | Public Infrastructure & Safety (सार्वजनिक सुविधा व सुरक्षितता) | `PUBL-SIGN` | Damaged / Missing Traffic Signboard (तुटलेले दिशादर्शक फलक) | No |
| `CAT-UNKN` | Unknown / Unsupported (अवर्गीकृत / इतर) | `UNKN-GENR` | Unclassified / Insufficient Evidence / Out of Scope (अवर्गीकृत तक्रार) | No |

---

## 4. Multi-Defect, Ambiguity & Boundary Handling Rules

### 4.1 Multi-Defect Priority Rule
When an image or description contains multiple distinct civic defects (e.g., garbage dumped inside an open manhole, or an overflowing sewer next to a damaged road):
1. **Safety-First Precedence:** The primary subcategory must ALWAYS be assigned to the defect with the highest life-safety risk (`isSafetyHazard: true`).
   *Hazard Precedence Hierarchy:*
   `ELEC-WIRE` $\approx$ `ELEC-SPRK` $>$ `ROAD-MANH` $>$ `PUBL-STRU` $>$ `PUBL-TREE` $>$ `WATR-CONT` $>$ `DRAIN-SEWG` $>$ Standard subcategories.
2. **Secondary Defect Recording:** Secondary defects must not be discarded. They are persisted in `secondarySubcategories: string[]` within the complaint's taxonomy metadata to allow co-routing notifications to secondary departments.

### 4.2 Ambiguous Classification Protocol
When evidence supports multiple categories with comparable probabilities (e.g., $P(C_1) \approx P(C_2)$ and $|P(C_1) - P(C_2)| < 0.15$):
- Do NOT arbitrarily pick one.
- Set `canonicalSubcategory: "UNKN-GENR"`.
- Set `decisionState: "CONFLICTING"`.
- Populate `candidateSubcategories: [C_1, C_2]`.
- Route to **Central Triage Desk** for human adjudication.

### 4.3 Unsupported & Out-of-Scope Grievances
When a submission involves issues outside municipal jurisdiction (private landlord disputes, civil court cases, central government military land, railway track ballast):
- Assign `subcategoryId: "UNKN-GENR"`.
- Assign `decisionState: "UNSUPPORTED_CATEGORY"`.
- Record `unsupportedReason: "OUT_OF_MUNICIPAL_JURISDICTION"`.
- Route to **Central Triage Desk** for manual review and polite citizen notification. Never reject automatically without review.

---

## 5. Disambiguation & Boundary Resolution Matrix

The following table provides unambiguous criteria for handling common classification overlaps:

| Overlapping Pair | Differentiating Criterion | Final Decision Rule |
| :--- | :--- | :--- |
| **Pothole (`ROAD-POTH`) vs. Damaged Road (`ROAD-SURF`)** | Area and geometry of damage | If discrete cavity with distinct lip and diameter $< 1.5 \text{ m}$ $\rightarrow$ `ROAD-POTH`. If extended longitudinal stripping or utility trench $> 1.5 \text{ m}$ $\rightarrow$ `ROAD-SURF`. |
| **Open Manhole (`ROAD-MANH`) vs. Damaged Drain Cover (`DRAIN-COVR`)** | Subterranean depth and context | If circular/square chamber opening into deep underground sewer main $> 1 \text{ m}$ deep in vehicular lane $\rightarrow$ `ROAD-MANH`. If rectangular grate over shallow roadside gutter $\rightarrow$ `DRAIN-COVR`. |
| **Sewage Leak (`DRAIN-SEWG`) vs. Water Pipeline Leak (`WATR-LEAK`)** | Water appearance and odor indicators | If pressurized bubbling of clean/potable water $\rightarrow$ `WATR-LEAK`. If dark, foul-smelling, stagnant, or foamy effluent $\rightarrow$ `DRAIN-SEWG`. |
| **Exposed Wire (`ELEC-WIRE`) vs. Telecom Fiber Cable** | Origin and voltage risk context | If connected to street pole junction box or carrying visible electrical risk $\rightarrow$ `ELEC-WIRE`. If uncoiled optical fiber without electrical risk $\rightarrow$ `PUBL-PROP` (with caution). |
| **Garbage Pile (`SANI-GARB`) vs. Debris Dumping (`SANI-DUMP`)** | Material composition | If domestic organic, kitchen, plastic household waste $\rightarrow$ `SANI-GARB`. If bricks, mortar, concrete blocks, construction rubble $\rightarrow$ `SANI-DUMP`. |

---

## 6. Taxonomy Versioning & Cross-Document Consistency Rule

### 6.1 Versioning Protocol
1. **Immutable Semantic Versioning:** All model outputs and database records store `taxonomyVersion: "2.0.0"`.
2. **Backward-Compatible Rollout:**
   - Database schema will retain legacy `category` (mapped to Tier 1 Macro: `pothole`, `garbage`, `drainage`, `streetlight`, `water_leak`, `other`).
   - Add new sub-document `taxonomy`:
     ```json
     {
       "taxonomyVersion": "2.0.0",
       "macroCategory": "CAT-ROADS",
       "subcategoryId": "ROAD-MANH",
       "subcategoryName": "Open Manhole on Carriageway",
       "isSafetyHazard": true
     }
     ```
3. **Deprecation Handling:** If a subcategory is split or merged in future releases, a static migration lookup will map historical subcategories to the updated definition without breaking historical audit trails.

### 6.2 Cross-Document Consistency Test Specification
To ensure zero identifier drift across the CivicLens repository:
- All documents (`PHASE_2_DATA_CONTRACTS.md`, `DECISION_AND_PRIORITY_ENGINE.md`, `MUNICIPAL_ROUTING_ARCHITECTURE.md`, `DUPLICATE_INTELLIGENCE_ARCHITECTURE.md`, `RESOLUTION_VERIFICATION_ARCHITECTURE.md`, `PHASE_2_EVALUATION_FRAMEWORK.md`, `PHASE_2_IMPLEMENTATION_ROADMAP.md`) MUST reference only the 24 canonical subcategory IDs plus `UNKN-GENR`.
- An automated schema validation script will assert that any subcategory string matched in code or contracts is present in the `CANONICAL_TAXONOMY_REGISTRY`. Any occurrence of deprecated strings (e.g. `CAT-ROADS-POTHOLE` or `ROAD-POTH-01`) will fail the build.
