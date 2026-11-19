/**
 * CivicLens Canonical Taxonomy Registry (Version 2.0.0)
 * Single Authoritative Code Source of Truth for Municipal Issue Classification
 */

export const TAXONOMY_VERSION = '2.0.0';

export const CANONICAL_MACRO_CATEGORIES = Object.freeze({
  'CAT-ROADS': {
    id: 'CAT-ROADS',
    nameEn: 'Roads & Footpaths',
    nameMr: 'रस्ते व फूटपाथ',
    legacyCategory: 'pothole'
  },
  'CAT-SANI': {
    id: 'CAT-SANI',
    nameEn: 'Sanitation & Solid Waste',
    nameMr: 'आरोग्य व स्वच्छता',
    legacyCategory: 'garbage'
  },
  'CAT-DRAIN': {
    id: 'CAT-DRAIN',
    nameEn: 'Drainage & Sewage',
    nameMr: 'सांडपाणी व जलनिस्सारण',
    legacyCategory: 'drainage'
  },
  'CAT-WATR': {
    id: 'CAT-WATR',
    nameEn: 'Water Supply',
    nameMr: 'पाणीपुरवठा',
    legacyCategory: 'water_leak'
  },
  'CAT-ELEC': {
    id: 'CAT-ELEC',
    nameEn: 'Street Lighting & Electrical',
    nameMr: 'विद्युत व पथदिवे',
    legacyCategory: 'streetlight'
  },
  'CAT-PUBL': {
    id: 'CAT-PUBL',
    nameEn: 'Public Infrastructure & Safety',
    nameMr: 'सार्वजनिक सुविधा व सुरक्षितता',
    legacyCategory: 'other'
  },
  'CAT-UNKN': {
    id: 'CAT-UNKN',
    nameEn: 'Unknown / Unsupported',
    nameMr: 'अवर्गीकृत / इतर',
    legacyCategory: 'other'
  }
});

export const CANONICAL_SUBCATEGORIES = Object.freeze({
  // Category A: Roads & Footpaths
  'ROAD-POTH': {
    id: 'ROAD-POTH',
    macroId: 'CAT-ROADS',
    nameEn: 'Pothole',
    nameMr: 'खड्डा',
    isSafetyHazard: false,
    legacyCategory: 'pothole',
    candidateDepartment: 'Roads'
  },
  'ROAD-SURF': {
    id: 'ROAD-SURF',
    macroId: 'CAT-ROADS',
    nameEn: 'Damaged Road Surface',
    nameMr: 'खराब रस्ता / उखडलेले डांबर',
    isSafetyHazard: false,
    legacyCategory: 'pothole',
    candidateDepartment: 'Roads'
  },
  'ROAD-FOOT': {
    id: 'ROAD-FOOT',
    macroId: 'CAT-ROADS',
    nameEn: 'Damaged Footpath / Walkway',
    nameMr: 'फूटपाथची दुरवस्था',
    isSafetyHazard: false,
    legacyCategory: 'pothole',
    candidateDepartment: 'Roads'
  },
  'ROAD-MANH': {
    id: 'ROAD-MANH',
    macroId: 'CAT-ROADS',
    nameEn: 'Open / Sunken Manhole on Carriageway',
    nameMr: 'उघडे मॅनहोल',
    isSafetyHazard: true,
    legacyCategory: 'drainage', // Manhole chambers belong to Drainage & Sewerage
    candidateDepartment: 'Drainage'
  },

  // Category B: Sanitation & Solid Waste
  'SANI-GARB': {
    id: 'SANI-GARB',
    macroId: 'CAT-SANI',
    nameEn: 'Garbage Accumulation',
    nameMr: 'कचऱ्याचे साम्राज्य',
    isSafetyHazard: false,
    legacyCategory: 'garbage',
    candidateDepartment: 'Sanitation'
  },
  'SANI-OVRF': {
    id: 'SANI-OVRF',
    macroId: 'CAT-SANI',
    nameEn: 'Overflowing Waste Bin',
    nameMr: 'ओव्हरफ्लो कचरा कुंडी',
    isSafetyHazard: false,
    legacyCategory: 'garbage',
    candidateDepartment: 'Sanitation'
  },
  'SANI-DUMP': {
    id: 'SANI-DUMP',
    macroId: 'CAT-SANI',
    nameEn: 'Illegal Debris & C&D Waste Dumping',
    nameMr: 'राडारोडा / अनधिकृत डम्पिंग',
    isSafetyHazard: false,
    legacyCategory: 'garbage',
    candidateDepartment: 'Sanitation'
  },
  'SANI-DEAD': {
    id: 'SANI-DEAD',
    macroId: 'CAT-SANI',
    nameEn: 'Dead Animal on Public Road',
    nameMr: 'मृत जनावर',
    isSafetyHazard: true,
    legacyCategory: 'garbage',
    candidateDepartment: 'Sanitation'
  },

  // Category C: Drainage & Sewage
  'DRAIN-BLCK': {
    id: 'DRAIN-BLCK',
    macroId: 'CAT-DRAIN',
    nameEn: 'Blocked Stormwater Drain',
    nameMr: 'तुंबलेली गटारे',
    isSafetyHazard: false,
    legacyCategory: 'drainage',
    candidateDepartment: 'Drainage'
  },
  'DRAIN-OVRF': {
    id: 'DRAIN-OVRF',
    macroId: 'CAT-DRAIN',
    nameEn: 'Overflowing Drain / Road Waterlogging',
    nameMr: 'गटाराचे पाणी रस्त्यावर येणे',
    isSafetyHazard: false,
    legacyCategory: 'drainage',
    candidateDepartment: 'Drainage'
  },
  'DRAIN-SEWG': {
    id: 'DRAIN-SEWG',
    macroId: 'CAT-DRAIN',
    nameEn: 'Raw Sewage Leakage / Manhole Backflow',
    nameMr: 'ड्रेनेजचे सांडपाणी वाहणे',
    isSafetyHazard: true,
    legacyCategory: 'drainage',
    candidateDepartment: 'Drainage'
  },
  'DRAIN-COVR': {
    id: 'DRAIN-COVR',
    macroId: 'CAT-DRAIN',
    nameEn: 'Damaged Drainage Grating / Chamber Slab',
    nameMr: 'ड्रेनेजची तुटलेली जाळी',
    isSafetyHazard: false,
    legacyCategory: 'drainage',
    candidateDepartment: 'Drainage'
  },

  // Category D: Water Supply
  'WATR-LEAK': {
    id: 'WATR-LEAK',
    macroId: 'CAT-WATR',
    nameEn: 'Water Pipeline Burst / Leakage',
    nameMr: 'पाण्याची पाईपलाईन फुटणे',
    isSafetyHazard: false,
    legacyCategory: 'water_leak',
    candidateDepartment: 'Water Supply'
  },
  'WATR-SCAR': {
    id: 'WATR-SCAR',
    macroId: 'CAT-WATR',
    nameEn: 'Low / No Water Supply',
    nameMr: 'पाणी न येणे / कमी दाब',
    isSafetyHazard: false,
    legacyCategory: 'water_leak',
    candidateDepartment: 'Water Supply'
  },
  'WATR-CONT': {
    id: 'WATR-CONT',
    macroId: 'CAT-WATR',
    nameEn: 'Contaminated / Turbid Water Supply',
    nameMr: 'दूषित / गढूळ पाणी',
    isSafetyHazard: true,
    legacyCategory: 'water_leak',
    candidateDepartment: 'Water Supply'
  },
  'WATR-PTAP': {
    id: 'WATR-PTAP',
    macroId: 'CAT-WATR',
    nameEn: 'Damaged Public Standpost / Tap',
    nameMr: 'सार्वजनिक नळाची तोडफोड',
    isSafetyHazard: false,
    legacyCategory: 'water_leak',
    candidateDepartment: 'Water Supply'
  },

  // Category E: Street Lighting & Electrical
  'ELEC-DARK': {
    id: 'ELEC-DARK',
    macroId: 'CAT-ELEC',
    nameEn: 'Streetlight Not Working / Dark Stretch',
    nameMr: 'पथदिवे बंद असणे',
    isSafetyHazard: false,
    legacyCategory: 'streetlight',
    candidateDepartment: 'Electrical'
  },
  'ELEC-WIRE': {
    id: 'ELEC-WIRE',
    macroId: 'CAT-ELEC',
    nameEn: 'Exposed / Hanging Live Wire',
    nameMr: 'उघडी विजेची वायर',
    isSafetyHazard: true,
    legacyCategory: 'streetlight',
    candidateDepartment: 'Electrical'
  },
  'ELEC-POLE': {
    id: 'ELEC-POLE',
    macroId: 'CAT-ELEC',
    nameEn: 'Damaged / Tilted Electric Pole',
    nameMr: 'वाकलेला विजेचा खांब',
    isSafetyHazard: true,
    legacyCategory: 'streetlight',
    candidateDepartment: 'Electrical'
  },
  'ELEC-SPRK': {
    id: 'ELEC-SPRK',
    macroId: 'CAT-ELEC',
    nameEn: 'Sparking Feeder Pillar / Transformer',
    nameMr: 'ट्रान्सफॉर्मरला आग / ठिणग्या',
    isSafetyHazard: true,
    legacyCategory: 'streetlight',
    candidateDepartment: 'Electrical'
  },

  // Category F: Public Infrastructure & Safety
  'PUBL-PROP': {
    id: 'PUBL-PROP',
    macroId: 'CAT-PUBL',
    nameEn: 'Damaged Public Property / Divider / Railing',
    nameMr: 'सार्वजनिक मालमत्तेचे नुकसान',
    isSafetyHazard: false,
    legacyCategory: 'other',
    candidateDepartment: 'Central Triage Desk'
  },
  'PUBL-TREE': {
    id: 'PUBL-TREE',
    macroId: 'CAT-PUBL',
    nameEn: 'Fallen Tree / Hazardous Tree Branch',
    nameMr: 'झाड / फांदी पडणे',
    isSafetyHazard: true,
    legacyCategory: 'other',
    candidateDepartment: 'Central Triage Desk'
  },
  'PUBL-STRU': {
    id: 'PUBL-STRU',
    macroId: 'CAT-PUBL',
    nameEn: 'Unsafe / Dilapidated Building Structure',
    nameMr: 'धोकादायक इमारत',
    isSafetyHazard: true,
    legacyCategory: 'other',
    candidateDepartment: 'Central Triage Desk'
  },
  'PUBL-SIGN': {
    id: 'PUBL-SIGN',
    macroId: 'CAT-PUBL',
    nameEn: 'Damaged / Missing Traffic Signboard',
    nameMr: 'तुटलेले दिशादर्शक फलक',
    isSafetyHazard: false,
    legacyCategory: 'other',
    candidateDepartment: 'Central Triage Desk'
  },

  // Category G: Unknown / Unsupported Fallback
  'UNKN-GENR': {
    id: 'UNKN-GENR',
    macroId: 'CAT-UNKN',
    nameEn: 'Unclassified / Non-Municipal / Insufficient Data',
    nameMr: 'अवर्गीकृत / इतर',
    isSafetyHazard: false,
    legacyCategory: 'other',
    candidateDepartment: 'Central Triage Desk'
  }
});

export const ALL_SUBCATEGORY_IDS = Object.freeze(Object.keys(CANONICAL_SUBCATEGORIES));

export const SUPPORTED_SUBCATEGORY_IDS = Object.freeze(
  ALL_SUBCATEGORY_IDS.filter(id => id !== 'UNKN-GENR')
);

export const SAFETY_CRITICAL_SUBCATEGORY_IDS = Object.freeze(
  ALL_SUBCATEGORY_IDS.filter(id => CANONICAL_SUBCATEGORIES[id].isSafetyHazard)
);

export const ALL_MACRO_CATEGORY_IDS = Object.freeze(Object.keys(CANONICAL_MACRO_CATEGORIES));

export function isValidSubcategory(subcatId) {
  return typeof subcatId === 'string' && Boolean(CANONICAL_SUBCATEGORIES[subcatId]);
}

export function isValidMacroCategory(macroId) {
  return typeof macroId === 'string' && Boolean(CANONICAL_MACRO_CATEGORIES[macroId]);
}

export function isSafetyCritical(subcatId) {
  return isValidSubcategory(subcatId) && CANONICAL_SUBCATEGORIES[subcatId].isSafetyHazard;
}

export function getSubcategory(subcatId) {
  return CANONICAL_SUBCATEGORIES[subcatId] || CANONICAL_SUBCATEGORIES['UNKN-GENR'];
}

export function getMacroCategoryForSubcategory(subcatId) {
  const sub = CANONICAL_SUBCATEGORIES[subcatId];
  return sub ? sub.macroId : 'CAT-UNKN';
}

export function mapSubcategoryToLegacyCategory(subcatId) {
  const sub = CANONICAL_SUBCATEGORIES[subcatId];
  return sub ? sub.legacyCategory : 'other';
}
