# CivicLens Phase 2: Municipal Routing Architecture (Corrected)
## Administrative Governance, Spatial Hierarchy & Authoritative Data Verification Protocol

**Document ID:** `CL-ARCH-P2-005-REV2`  
**Version:** 2.0.0-PROPOSED-CORRECTED  
**Status:** Architectural Blueprint (Phase 2A Gate)  
**Author:** CivicLens AI Systems & Municipal Architecture Working Group  

---

## 1. Executive Summary & Problem Definition

In municipal grievance redressing, accurate routing ensures that an issue reaches the specific local administrative cell empowered with budget, personnel, and jurisdiction to remediate it.

> [!IMPORTANT]
> **AUTHORITATIVE DATA BOUNDARY NOTICE:**
> CivicLens is designed for urban local bodies with PCMC (Pimpri-Chinchwad Municipal Corporation) as its anchor pilot environment. However, **all zone boundaries, ward polygons, department rosters, SLAs, and routing rules presented in this document represent proposed engineering architectures and illustrative examples**. They MUST be officially verified against municipal government gazettes, town planning GIS layers, and departmental service charters before automated dispatch authority is activated.

Until an administrative boundary or routing rule is officially verified, the system MUST default to routing through the **Central Triage Desk**.

---

## 2. Municipal Administrative Verification Matrix

To prevent unverified assumptions from polluting production routing, all administrative data assets are classified under a strict verification framework:

| Administrative Asset | Current Status | Authoritative Source Required | Effective Date | Version | Assigned Reviewer | Update Procedure |
| :--- | :---: | :--- | :---: | :---: | :--- | :--- |
| **PCMC Outer Municipal Boundary** | `PENDING_AUTHORITATIVE_DATA` | PCMC Town Planning Dept / Smart City Mission GeoJSON | TBD | 0.1-DRAFT | Municipal GIS Liaison | Ingest signed GeoJSON; validate vertex coordinate closure. |
| **8 Zonal Boundaries (Zones A to H)** | `PENDING_AUTHORITATIVE_DATA` | PCMC Commissionerate Administrative Order / GIS portal | TBD | 0.1-DRAFT | Zonal Executive Engineer | Point-in-polygon verification against municipal tax ward maps. |
| **32 Electoral Wards (Ward 20 Focus)** | `PENDING_AUTHORITATIVE_DATA` | State Election Commission Gazette (2022/2026 Delimitation) | TBD | 0.1-DRAFT | Ward Officer (Ward 20) | Bilateral sign-off by Ward Officer & Town Planning Engineer. |
| **Special Corridor Jurisdictions (NHAI/PWD)** | `PROPOSED_ILLUSTRATIVE` | PWD Pune Division / MSRDC Highway Gazette | TBD | 0.1-DRAFT | Infrastructure Liaison | Highway chainage buffer mapping (Old Mumbai-Pune Highway). |
| **Departmental SLA Charters** | `PROPOSED_ILLUSTRATIVE` | PCMC Citizen Charter (नागरिकांची सनद) | TBD | 0.1-DRAFT | Additional Municipal Commissioner | Formal import of official SLA service schedules. |

---

## 3. 4-Tier Municipal Spatial Routing Hierarchy

When fully verified with authoritative GIS layers, CivicLens will resolve incoming reports through a 4-tier spatial pipeline:

```
[Level 0: Municipal Corporation (e.g., PCMC)]
                     │
                     ▼
[Level 1: Administrative Zone (e.g., Zone A, B, C, D, E, F, G, H)]
                     │
                     ▼
[Level 2: Electoral Ward / Prabhag (e.g., Ward 20 Akurdi / Pradhikaran)]
                     │
                     ▼
[Level 3: Department & Engineering Wing (e.g., Civil - Carriageway Maintenance)]
                     │
                     ▼
[Level 4: Field Beat / Junior Engineer (JE) Section]
```

### 3.1 Point-in-Polygon GIS Resolution
1. **Source Layer Requirements:**
   Authoritative multi-polygon GeoJSON layers stored in MongoDB `AdministrativeBoundaries` with strict 2dsphere indexing.
2. **Intersection Execution:**
   On complaint submission, the coordinates `[longitude, latitude]` are checked via `$geoIntersects`:
   - If point falls inside an unverified boundary or on an ambiguous boundary vertex: Tagged `UNVERIFIED_JURISDICTION` $\rightarrow$ routed to **Central Triage Desk**.
   - If point falls outside corporation boundary: Tagged `OUT_OF_MUNICIPAL_BOUNDS` $\rightarrow$ routed to **Central Triage Desk (Inter-Agency Liaison Desk)**.

---

## 4. Illustrative Proposed Routing Rules (Non-Authoritative)

> [!WARNING]
> The rules and SLAs below are **illustrative engineering proposals** based on common municipal structures. They do NOT constitute official municipal regulations and MUST NOT be used for automated SLA enforcement until certified by municipal authorities.

```
┌──────────────────┬────────────────────────────────────────────┬───────────────────────────────┬──────────────────────────────┐
│ Subcategory ID   │ Proposed Primary Department                │ Proposed SLA (Standard/High)  │ Current Verification Status  │
├──────────────────┼────────────────────────────────────────────┼───────────────────────────────┼──────────────────────────────┤
│ ROAD-POTH        │ Civil Engineering (Carriageway Wing)       │ 48h / 24h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ ROAD-MANH        │ Drainage & Sewerage Maintenance            │ 12h / 2h (Emergency Hazard)   │ PROPOSED_ILLUSTRATIVE        │
│ ROAD-SURF        │ Civil Engineering (Resurfacing Division)   │ 96h / 48h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ ROAD-FOOT        │ Civil Engineering (Footpath Beautification)│ 72h / 48h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ SANI-GARB        │ Health & Sanitation (Ward Waste Crew)      │ 24h / 12h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ SANI-OVRF        │ Health & Sanitation (Solid Waste Placer)   │ 24h / 12h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ SANI-DUMP        │ C&D Waste Enforcement Squad                │ 48h / 24h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ SANI-DEAD        │ Veterinary & Public Health Emergency Unit  │ 4h / 2h (Biohazard Emergency) │ PROPOSED_ILLUSTRATIVE        │
│ DRAIN-BLCK       │ Drainage Department (Stormwater Cell)      │ 48h / 24h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ DRAIN-OVRF       │ Drainage Department (Dewatering Squad)     │ 24h / 8h (Illustrative)       │ PROPOSED_ILLUSTRATIVE        │
│ DRAIN-SEWG       │ Sewerage Maintenance (Jetting Unit)        │ 12h / 4h (Severe Biohazard)   │ PROPOSED_ILLUSTRATIVE        │
│ DRAIN-COVR       │ Drainage Department (Civil Repairs)        │ 48h / 24h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ WATR-LEAK        │ Water Supply (Pipeline Maintenance Cell)   │ 24h / 8h (Illustrative)       │ PROPOSED_ILLUSTRATIVE        │
│ WATR-SCAR        │ Water Supply (Hydraulic Distribution)      │ 24h / 12h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ WATR-CONT        │ Water Quality & Testing Laboratory         │ 12h / 4h (Health Emergency)   │ PROPOSED_ILLUSTRATIVE        │
│ WATR-PTAP        │ Water Supply (Local Plumbing Maintenance)  │ 48h / 24h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ ELEC-DARK        │ Electrical Department (Public Lighting)    │ 48h / 24h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ ELEC-WIRE        │ Electrical & MSEDCL Flying Squad           │ 2h / 1h (Electrocution Risk)  │ PROPOSED_ILLUSTRATIVE        │
│ ELEC-POLE        │ Electrical Infrastructure Wing             │ 24h / 4h (Collapse Hazard)    │ PROPOSED_ILLUSTRATIVE        │
│ ELEC-SPRK        │ Fire Brigade & Electrical Emergency Cell   │ 1h / 30m (Fire Hazard)        │ PROPOSED_ILLUSTRATIVE        │
│ PUBL-PROP        │ Civil Works / Traffic Engineering          │ 96h / 48h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ PUBL-TREE        │ Tree Authority (Garden Department)         │ 24h / 4h (Obstruction Risk)   │ PROPOSED_ILLUSTRATIVE        │
│ PUBL-STRU        │ Disaster Management & Structural Safety    │ 12h / 4h (Collapse Hazard)    │ PROPOSED_ILLUSTRATIVE        │
│ PUBL-SIGN        │ Traffic Signage & Police Coordination      │ 72h / 48h (Illustrative)      │ PROPOSED_ILLUSTRATIVE        │
│ UNKN-GENR        │ Central Triage Desk (Manual Review)        │ None (Manual Allocation)      │ MANDATORY_SYSTEM_FALLBACK    │
└──────────────────┴────────────────────────────────────────────┴───────────────────────────────┴──────────────────────────────┘
```

---

## 5. Central Triage Desk Default Guarantee

Under the following conditions, automated departmental dispatch is strictly disabled, and the complaint MUST be assigned to the **Central Triage Desk**:
1. Coordinates do not intersect any verified GIS polygon (`routingStatus: "UNVERIFIED_DEFAULT"`).
2. Boundary polygon is marked `PENDING_AUTHORITATIVE_DATA`.
3. Complaint subcategory is `UNKN-GENR`.
4. Decision state is `CONFLICTING`, `INSUFFICIENT_EVIDENCE`, `UNSUPPORTED_CATEGORY`, or `MANUAL_REVIEW_REQUIRED`.
5. Point falls within a contested boundary buffer ($\pm 15$ meters between adjacent zones).

No complaint routed to the Central Triage Desk may be assigned an automated SLA clock until a human triage officer verifies the responsible ward and department.
