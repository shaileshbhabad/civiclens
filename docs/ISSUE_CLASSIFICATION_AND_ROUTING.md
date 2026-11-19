# CivicLens Issue Classification Taxonomy & Department Routing Engine

**Document ID:** `DOCS-AI-TAXONOMY-003`  
**Version:** 2.0-PCMC  
**Target Municipal Administration:** Pimpri-Chinchwad Municipal Corporation (PCMC) & Pune Municipal Corporation (PMC)

---

## 1. Hierarchical Civic Defect Taxonomy

Civic defects are classified across a 2-tier hierarchy consisting of **6 Major Categories** and **24 Granular Subcategories**:

```mermaid
graph TD
    Root["CivicLens Defect Taxonomy"]
    
    Cat1["Roads & Pavements (pothole)"]
    Cat2["Solid Waste Management (garbage)"]
    Cat3["Drainage & Sewerage (drainage)"]
    Cat4["Electrical & Street Lighting (streetlight)"]
    Cat5["Water Supply Infrastructure (water_leak)"]
    Cat6["Public Infrastructure & Safety (other)"]
    
    Root --> Cat1
    Root --> Cat2
    Root --> Cat3
    Root --> Cat4
    Root --> Cat5
    Root --> Cat6
    
    Cat1 --> Sub11["asphalt_pothole_cavity"]
    Cat1 --> Sub12["road_trench_excavation"]
    Cat1 --> Sub13["paver_block_depression"]
    Cat1 --> Sub14["speed_breaker_damage"]
    
    Cat2 --> Sub21["overflowing_community_bin"]
    Cat2 --> Sub22["illegal_open_dumping"]
    Cat2 --> Sub23["construction_debris_spoil"]
    Cat2 --> Sub24["uncollected_commercial_waste"]
    
    Cat3 --> Sub31["missing_broken_manhole_cover"]
    Cat3 --> Sub32["stormwater_drain_blockage"]
    Cat3 --> Sub33["raw_sewage_overflow"]
    Cat3 --> Sub34["roadside_culvert_clogging"]
    
    Cat4 --> Sub41["luminaire_outage_dark_spot"]
    Cat4 --> Sub42["damaged_electric_pole_lean"]
    Cat4 --> Sub43["exposed_live_wire_hazard"]
    Cat4 --> Sub44["timer_switching_defect"]
    
    Cat5 --> Sub51["pipeline_burst_high_pressure"]
    Cat5 --> Sub52["valve_chamber_leakage"]
    Cat5 --> Sub53["public_tap_breakage"]
    Cat5 --> Sub54["contamination_murky_supply"]
    
    Cat6 --> Sub61["fallen_tree_branch_blockage"]
    Cat6 --> Sub62["damaged_traffic_divider"]
    Cat6 --> Sub63["encroached_footpath"]
    Cat6 --> Sub64["damaged_public_toilet"]
```

---

## 2. Municipal Department Routing Matrix

The routing engine dynamically maps each subcategory to its primary administrative department, supporting secondary agency, target SLA, and safety hazard level:

| Category | Subcategory Key | Primary Responsible Department | Supporting Agency | Base SLA (Hours) | Safety Hazard Level |
|---|---|---|---|---|---|
| `pothole` | `asphalt_pothole_cavity` | **Roads & Infrastructure (Ward Works)** | Traffic Police (if arterial) | 24 | High |
| `pothole` | `road_trench_excavation` | **Roads & Infrastructure** | Utility Contractor / MSEDCL | 48 | High |
| `pothole` | `paver_block_depression` | **Civil Maintenance** | Pedestrian Infrastructure Cell | 72 | Medium |
| `pothole` | `speed_breaker_damage` | **Traffic Engineering Cell** | Roads Department | 48 | Medium |
| `garbage` | `overflowing_community_bin` | **Solid Waste Management (Health Dept)** | Ward Sanitation Inspector | 12 | Moderate |
| `garbage` | `illegal_open_dumping` | **Solid Waste Management** | Municipal Encroachment Squad | 24 | Moderate |
| `garbage` | `construction_debris_spoil` | **Building & Permissions Squad** | Solid Waste Management | 48 | Low |
| `garbage` | `uncollected_commercial_waste` | **Solid Waste Management** | Market Licensing Dept | 18 | Moderate |
| `drainage` | `missing_broken_manhole_cover` | **Drainage & Sewerage Cell** | Disaster Management (Urgent Barricade) | **4 (Emergency)** | **Critical** |
| `drainage` | `stormwater_drain_blockage` | **Drainage & Stormwater Dept** | Ward Sanitation Squad | 24 | High |
| `drainage` | `raw_sewage_overflow` | **Sewerage Operations** | Public Health Department | 12 | **Critical** |
| `drainage` | `roadside_culvert_clogging` | **Drainage & Stormwater Dept** | Roads Maintenance | 36 | Medium |
| `streetlight` | `luminaire_outage_dark_spot` | **Electrical Engineering Dept** | Energy EESL Contractor | 24 | Medium |
| `streetlight` | `damaged_electric_pole_lean` | **Electrical Engineering Dept** | MSEDCL (Power Utility) | **6 (Emergency)** | **Critical** |
| `streetlight` | `exposed_live_wire_hazard` | **Electrical Engineering Dept** | Fire & Emergency Services | **2 (Emergency)** | **Critical** |
| `streetlight` | `timer_switching_defect` | **Electrical Engineering Dept** | Central Scada Control | 24 | Low |
| `water_leak` | `pipeline_burst_high_pressure` | **Water Supply & Pumping Dept** | Emergency Valve Control Squad | **4 (Emergency)** | **Critical** |
| `water_leak` | `valve_chamber_leakage` | **Water Supply Maintenance** | Civil Road Restoration | 24 | High |
| `water_leak` | `public_tap_breakage` | **Ward Water Supply** | Local Plumbing Crew | 18 | Medium |
| `water_leak` | `contamination_murky_supply` | **Water Quality Testing Lab** | Public Health Dept | **8 (Emergency)** | **Critical** |
| `other` | `fallen_tree_branch_blockage` | **Garden & Tree Authority** | Fire Brigade (if road blocked) | 6 | High |
| `other` | `damaged_traffic_divider` | **Traffic Engineering Cell** | Civil Works | 48 | Medium |
| `other` | `encroached_footpath` | **Anti-Encroachment Squad** | Ward Police Liaison | 72 | Low |
| `other` | `damaged_public_toilet` | **Sanitation & Public Amenities** | Civil Maintenance | 24 | High |

---

## 3. Conflict Resolution Engine: Citizen vs. AI Classification

In legacy CivicLens, citizen pre-selections silently biased the multimodal vision prompt. The improved engine executes an **objective arbitration protocol**:

```mermaid
flowchart TD
    CitizenChoice["Citizen Selected Category: C_citizen"] --> Comparator
    AIPrediction["AI Multimodal Output: C_ai (Confidence P_ai)"] --> Comparator
    
    Comparator{"Do C_citizen and C_ai match?"}
    
    Comparator -->|YES| Concordant["Concordant Outcome:\nCategory validated. Auto-route immediately."]
    
    Comparator -->|NO| DiscrepancyCheck{"Is P_ai >= 0.85\nwith specific visual features?"}
    
    DiscrepancyCheck -->|YES| AICorrection["AI Autonomous Override:\nCategory adjusted to C_ai.\nExplanation logged: 'Visual evidence of [defect] verified with 92% confidence.'\nCitizen notified in tracking portal."]
    
    DiscrepancyCheck -->|NO| BorderlineCheck{"Is P_ai between 0.50 and 0.85?"}
    
    BorderlineCheck -->|YES| DualTag["Dual-Category Flag:\nPrimary = C_ai, Secondary = C_citizen.\nSent to Ward Supervisor Audit Queue."]
    
    BorderlineCheck -->|NO| CitizenFallback["Low AI Confidence (P_ai < 0.50):\nRetain citizen category C_citizen.\nFlagged as 'CITIZEN_PRIOR_UNVERIFIED'."]
```

---

## 4. Jurisdiction Intelligence & Geographic Boundary Rules

### 4.1 PCMC Municipal Urban Boundary
The engine validates coordinates against PCMC administrative boundaries:
- **Latitude Range:** $18.5500^\circ \text{N}$ to $18.7500^\circ \text{N}$
- **Longitude Range:** $73.7000^\circ \text{E}$ to $73.9500^\circ \text{E}$

### 4.2 Handling Out-of-Jurisdiction Submissions
1. **PMC Corridor (Pune City Proper):**
   If coordinates fall between $18.45^\circ \text{N} \le \text{lat} \le 18.55^\circ \text{N}$ and $73.78^\circ \text{E} \le \text{lng} \le 73.95^\circ \text{E}$:
   - Status set to: `JURISDICTION_REFERRED_PMC`.
   - Automated notice provided to citizen: *"This location falls within Pune Municipal Corporation (PMC) jurisdiction. Grievance forwarded to PMC Smart Citizen Cell."*
2. **National Highway Exclusions:**
   NH-48 (Old Mumbai-Pune Highway) central lanes belong to the National Highways Authority of India (NHAI). Complaints on central carriage lanes trigger a dual-dispatch to both PCMC Ward Works and NHAI Pune Division.
