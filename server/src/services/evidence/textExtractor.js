/**
 * CivicLens Independent Vernacular Text Extractor (Phase 2B)
 * Extracts semantic civic findings from Marathi, Hindi, English, and code-switched text descriptions
 * without image or citizen-category contamination.
 */

import Groq from 'groq-sdk';
import {
  CANONICAL_SUBCATEGORIES,
  isValidSubcategory,
  isSafetyCritical
} from '../../taxonomy/canonicalTaxonomy.js';

export class TextExtractor {
  constructor() {
    this.client = null;
    this.groqApiKey = process.env.GROQ_API_KEY || '';
    this.activeApiKey = null;
  }

  getClient() {
    const key = (process.env.GROQ_API_KEY || this.groqApiKey || '').trim();
    if (key && key.startsWith('gsk_')) {
      if (!this.client || this.activeApiKey !== key) {
        this.activeApiKey = key;
        this.client = new Groq({ apiKey: key });
      }
      return this.client;
    }
    return null;
  }

  /**
   * Detect language and presence of script / vernacular markers
   * @param {string} text
   * @returns {Object}
   */
  detectLanguage(text) {
    if (!text || typeof text !== 'string') return { language: 'unknown', isDevanagari: false, isCodeSwitched: false };

    const devanagariRegex = /[\u0900-\u097F]/;
    const hasDevanagari = devanagariRegex.test(text);

    const marathiMarkers = ['आहे', 'नाही', 'पडला', 'वाहते', 'तुंबले', 'कचरा', 'खड्डा', 'रस्ता', 'झाले', 'हवे', 'पाणी'];
    const hindiMarkers = ['है', 'नहीं', 'गिरा', 'बह रहा', 'कूडा', 'गड्ढा', 'सड़क', 'हुआ', 'पानी', 'बिजली'];

    let marathiHits = 0;
    let hindiHits = 0;

    for (const m of marathiMarkers) {
      if (text.includes(m)) marathiHits++;
    }
    for (const h of hindiMarkers) {
      if (text.includes(h)) hindiHits++;
    }

    let language = 'en';
    if (hasDevanagari) {
      language = marathiHits >= hindiHits ? 'mr' : 'hi';
    } else {
      // Check Romanized Marathi/Hindi code switching
      const romanizedVernacular = ['khadda', 'padla', 'aahe', 'gatar', 'kachra', 'pani', 'nahi', 'gadha', 'raste', 'chala'];
      const hasRomanized = romanizedVernacular.some(term => new RegExp(`\\b${term}\\b`, 'i').test(text));
      if (hasRomanized) {
        language = 'mr'; // Tagged as vernacular code-switching
      }
    }

    const isCodeSwitched = hasDevanagari && /[a-zA-Z]/.test(text);

    return {
      language,
      isDevanagari: hasDevanagari,
      isCodeSwitched
    };
  }

  /**
   * Rule-based lexical matcher across Marathi, Hindi, English
   * @param {string} text
   * @returns {Object}
   */
  matchLexicalKeywords(text) {
    const t = (text || '').toLowerCase();
    const hits = {};

    const dictionary = {
      'ROAD-POTH': ['खड्डा', 'खड्डे', 'खड्ड्यात', 'गड्ढा', 'गड्ढे', 'pothole', 'potholes', 'crater', 'khadda', 'khadde', 'gaddha'],
      'ROAD-SURF': ['खराब रस्ता', 'डांबर', 'उखडलेला', 'उखडलेले', 'सड़क खराब', 'road broken', 'rough surface', 'asphalt damaged', 'uneven road', 'trench'],
      'ROAD-FOOT': ['फूटपाथ', 'पादचारी', 'फुटपाथ', 'footpath', 'paver block', 'pedestrian', 'sidewalk', 'walkway'],
      'ROAD-MANH': ['मॅनहोल', 'manhole', 'उघडे मॅनहोल', 'खुला मैनहोल', 'chamber open', 'gutter lid', 'drain lid open', 'hole on road deep'],
      'SANI-GARB': ['कचरा', 'कचऱ्या', 'कचऱ्याचे', 'कचऱ्याचा', 'कचऱ्याची', 'कचऱ्यात', 'कचराकुंडी', 'घाण', 'कूडा', 'कूडादान', 'कचरे का ढ़ेर', 'garbage', 'trash', 'waste', 'rubbish', 'kachra', 'kuda', 'litter'],
      'SANI-OVRF': ['कचरा कुंडी', 'कुंडी भरली', 'डस्टबिन', 'overflowing bin', 'dustbin full', 'container overflow', 'bin overflow'],
      'SANI-DUMP': ['राडारोडा', 'मलबा', 'construction debris', 'debris dumping', 'demolition rubble', 'radarda', 'dumping site'],
      'SANI-DEAD': ['मृत जनावर', 'मेलेला', 'मरा हुआ जानवर', 'dead animal', 'carcass', 'dead dog', 'dead cow', 'dead cat'],
      'DRAIN-BLCK': ['गटार तुंबले', 'गटाराची', 'गटारात', 'नाली जाम', 'choked drain', 'blocked gutter', 'drain blocked', 'clogged drain', 'gatar'],
      'DRAIN-OVRF': ['गटाराचे पाणी', 'पाणी रस्त्यावर', 'नाली का पानी', 'overflowing drain', 'waterlogging', 'drain water on road'],
      'DRAIN-SEWG': ['सांडपाणी', 'ड्रेनेज', 'मलनिस्सारण', 'सीवर', 'गंदा पानी', 'raw sewage', 'sewage leak', 'drainage smell', 'foul black water'],
      'DRAIN-COVR': ['तुटलेली जाळी', 'ड्रेनेज जाळी', 'नाली की जाली', 'broken drain cover', 'drain grating', 'broken grate', 'grating slab'],
      'WATR-LEAK': ['पाणी गळती', 'पाईप फुटला', 'पाईपलाईन', 'पाईपलाईन फुटली', 'पाईप फुटले', 'पाइप फूटा', 'पाइप फूट', 'पाइप लीक', 'पाइपलाइन', 'water pipe leak', 'pipeline burst', 'drinking water leak', 'water gushing', 'water leak'],
      'WATR-SCAR': ['पाणी येत नाही', 'कमी पाणी', 'पानी नहीं आ रहा', 'low water pressure', 'no water supply', 'water shortage'],
      'WATR-CONT': ['दूषित पाणी', 'गढूळ पाणी', 'घाण पाणी', 'गंदा पानी', 'contaminated water', 'dirty drinking water', 'muddy water', 'smelly water'],
      'WATR-PTAP': ['सार्वजनिक नळ', 'नळ तुटला', 'सार्वजनिक नल', 'public tap broken', 'standpost leaking', 'tap broken'],
      'ELEC-DARK': ['पथदिवा बंद', 'पथदिवे बंद', 'लाईट बंद', 'लाईट्स बंद', 'लाईट चालू नाही', 'अंधार', 'स्ट्रीट लाइट बंद', 'स्ट्रीट लाइट', 'स्ट्रीटलाइट', 'streetlight off', 'street lights', 'dark street', 'light not working', 'pole light off'],
      'ELEC-WIRE': ['उघडी वायर', 'विजेची वायर', 'विजेची तार', 'उघडी तार', 'करंट', 'शॉक', 'बिजली का तार', 'बिजली की तार', 'खुला तार', 'live wire', 'hanging wire', 'wire hanging', 'exposed wire', 'electric wire', 'electric shock', 'wire dangling', 'open wire'],
      'ELEC-POLE': ['वाकलेला खांब', 'विजेचा खांब', 'पोल वाकला', 'बिजली का खंभा', 'tilted pole', 'damaged electric pole', 'pole leaning'],
      'ELEC-SPRK': ['ठिणग्या', 'आग', 'ट्रान्सफॉर्मर', 'चिंगारी', 'sparking', 'transformer fire', 'feeder pillar spark', 'sparks flying'],
      'PUBL-PROP': ['डिव्हायडर', 'रेलिंग', 'सार्वजनिक मालमत्ता', 'divider broken', 'railing broken', 'bus stop damaged', 'pmpml shelter'],
      'PUBL-TREE': ['झाड पडले', 'फांदी', 'पेड़ गिर गया', 'fallen tree', 'tree branch broken', 'tree falling', 'branch hanging'],
      'PUBL-STRU': ['धोकादायक इमारत', 'इमारत पडण्याची भीती', 'खतरनाक इमारत', 'dilapidated building', 'wall collapsing', 'unsafe structure', 'balcony cracked'],
      'PUBL-SIGN': ['दिशादर्शक', 'ट्रॅफिक सिग्नल', 'साइन बोर्ड', 'traffic sign broken', 'signal not working', 'missing sign', 'board bent']
    };

    const extractedKeywords = [];

    for (const [subcatId, keywords] of Object.entries(dictionary)) {
      for (const kw of keywords) {
        if (t.includes(kw)) {
          hits[subcatId] = (hits[subcatId] || 0) + 1;
          extractedKeywords.push(kw);
        }
      }
    }

    // Urgency indicators
    const urgencyKeywords = [
      'धोकादायक', 'अपघात', 'रुग्णालय', 'शाळा', 'तातडीने', 'शॉक', 'करंट', 'जीवघेणा',
      'खतरनाक', 'हादसा', 'अस्पताल', 'तुरंत', 'जानलेवा',
      'urgent', 'dangerous', 'hospital', 'school', 'emergency', 'accident', 'fatal', 'shock'
    ];
    const urgencyCues = urgencyKeywords.filter(uk => t.includes(uk));

    // Sort candidate hits with safety-aware lexical tie-breaking
    const sortedCandidates = Object.entries(hits)
      .map(([subcatId, score]) => ({
        subcategoryId: subcatId,
        confidence: Math.min(0.95, 0.60 + score * 0.15)
      }))
      .sort((a, b) => {
        if (b.confidence !== a.confidence) {
          return b.confidence - a.confidence;
        }
        // Safety-aware lexical arbitration: safety-critical classes take precedence on tie
        const aSafety = isSafetyCritical(a.subcategoryId);
        const bSafety = isSafetyCritical(b.subcategoryId);
        if (aSafety && !bSafety) return -1;
        if (!aSafety && bSafety) return 1;
        return 0;
      });

    return {
      candidates: sortedCandidates,
      extractedKeywords: [...new Set(extractedKeywords)],
      urgencyCues: [...new Set(urgencyCues)]
    };
  }

  /**
   * Context-Aware Urgency & Temporal Semantics Evaluation
   * Disambiguates active danger from historical references, negated danger, and locational landmark mentions.
   * @param {string} text
   * @param {string} language - 'mr' | 'hi' | 'en'
   * @returns {Object}
   */
  assessUrgencyContext(text, language = 'en') {
    if (!text || typeof text !== 'string') {
      return {
        urgencyLevel: null,
        urgencyConfidence: null,
        evidenceType: 'NO_URGENCY_STATED',
        temporalContext: 'UNSPECIFIED',
        negationDetected: false,
        locationalFacilityMentioned: false,
        urgencyReason: 'No description text provided',
        extractedCues: [],
        supportingEvidence: ''
      };
    }

    const t = text.toLowerCase();

    // 1. Negation Detection (e.g. "धोकादायक नाही", "not dangerous", "खतरा नहीं")
    const negationPatterns = [
      /धोकादायक\s+नाही/i,
      /धोका\s+नाही/i,
      /काळजीचे\s+कारण\s+नाही/i,
      /मोठा\s+नाही/i,
      /गंभीर\s+नाही/i,
      /खतरा\s+नहीं/i,
      /खतरनाक\s+नहीं/i,
      /चिंता\s+की\s+बात\s+नहीं/i,
      /not\s+dangerous/i,
      /no\s+danger/i,
      /not\s+urgent/i,
      /no\s+emergency/i,
      /not\s+a\s+risk/i,
      /no\s+immediate\s+threat/i,
      /not\s+bad/i
    ];
    const negationDetected = negationPatterns.some(p => p.test(t));

    if (negationDetected) {
      return {
        urgencyLevel: 'routine',
        urgencyConfidence: 0.85,
        evidenceType: 'NEGATED_DANGER',
        temporalContext: 'CURRENT',
        negationDetected: true,
        locationalFacilityMentioned: false,
        urgencyReason: 'Citizen explicitly stated that condition is not dangerous or non-urgent',
        extractedCues: ['negated_danger'],
        supportingEvidence: text
      };
    }

    // 2. Historical Incident / Past Occurrence Detection (e.g. "गेल्या आठवड्यात अपघात झाला होता", "happened last month")
    const historicalPatterns = [
      /अपघात\s+झाला\s+होता/i,
      /अपघात\s+झालेली/i,
      /अपघात\s+झालेला/i,
      /गेल्या\s+आठवड्यात/i,
      /गेल्या\s+महिन्यात/i,
      /मागील\s+महिन्यात/i,
      /मागील\s+आठवड्यात/i,
      /पूर्वी\s+झाला/i,
      /काल\s+झाला\s+होता/i,
      /हादसा\s+हुआ\s+था/i,
      /दुर्घटना\s+हुई\s+थी/i,
      /पिछले\s+महीने/i,
      /पिछले\s+हफ्ते/i,
      /पहले\s+हुआ\s+था/i,
      /कल\s+हुआ\s+था/i,
      /happened\s+last\s+(week|month|year)/i,
      /accident\s+(occurred|happened)\s+(yesterday|earlier|previously|last)/i,
      /there\s+was\s+an\s+accident\s+(previously|earlier|last)/i,
      /past\s+accident/i,
      /had\s+an\s+accident\s+here\s+before/i
    ];
    const isHistorical = historicalPatterns.some(p => p.test(t));

    // 3. Current Imminent Accident Risk vs Active Threat Detection
    const currentAccidentRiskPatterns = [
      /अपघात\s+होऊ\s+शकतो/i,
      /अपघात\s+होण्याची\s+(शक्यता|भीती|दाट\s+शक्यता)/i,
      /अपघात\s+घडत\s+आहेत/i,
      /अपघात\s+होईल/i,
      /हादसा\s+हो\s+सकता\s+है/i,
      /दुर्घटना\s+होने\s+की\s+संभावना/i,
      /हादसा\s+होने\s+का\s+डर/i,
      /risk\s+of\s+accident/i,
      /accident\s+prone/i,
      /could\s+cause\s+(an\s+)?accident/i,
      /might\s+cause\s+(an\s+)?accident/i,
      /likely\s+to\s+cause\s+accident/i,
      /will\s+cause\s+accident/i,
      /prone\s+to\s+accident/i
    ];
    const isCurrentAccidentRisk = currentAccidentRiskPatterns.some(p => p.test(t));

    // 4. Explicit Active Current Danger Detection (High Severity)
    const explicitDangerPatterns = [
      /जीव\s+धोक्यात/i,
      /जीवघेणा/i,
      /अत्यंत\s+धोकादायक/i,
      /खूप\s+धोकादायक/i,
      /अतिशय\s+धोकादायक/i,
      /फार\s+धोकादायक/i,
      /मोठा\s+धोका/i,
      /विजेचा\s+धोका/i,
      /करंट\s+लागत\s+आहे/i,
      /शॉक\s+बसू\s+शकतो/i,
      /ठिणग्या\s+उडत\s+आहेत/i,
      /आग\s+लागली/i,
      /इमारत\s+पडण्याची\s+भीती/i,
      /जान\s+को\s+खतरा/i,
      /जानलेवा/i,
      /बहुत\s+खतरनाक/i,
      /अत्यधिक\s+खतरनाक/i,
      /करंट\s+आ\s+रहा\s+है/i,
      /आग\s+लग\s+गई/i,
      /इमारत\s+गिरने\s+वाली\s+है/i,
      /imminent\s+danger/i,
      /threat\s+to\s+life/i,
      /life\s+threatening/i,
      /extremely\s+dangerous/i,
      /highly\s+dangerous/i,
      /very\s+dangerous/i,
      /severe\s+danger/i,
      /acute\s+danger/i,
      /live\s+wire\s+sparking/i,
      /active\s+fire/i,
      /active\s+sparking/i,
      /risk\s+of\s+electrocution/i,
      /building\s+collapsing/i
    ];
    const isExplicitCurrentDanger = explicitDangerPatterns.some(p => p.test(t));

    // 5. Locational Facility Mention Detection (Hospital / School as geographic landmark only)
    const locationalFacilityPatterns = [
      /(हॉस्पिटल|रुग्णालय|दवाखाना|अस्पताल|hospital)\s*(जवळ|समोर|मागे|शेजारी|स्टॉप|रोड|च्या\s*जवळ|च्या\s*समोर|च्या\s*मागे|के\s*पास|के\s*सामने|के\s*पीछे|road|stop|stand|chowk)/i,
      /(शाळा|शाळे|स्कूल|school)\s*(जवळ|समोर|मागे|शेजारी|स्टॉप|रोड|च्या\s*जवळ|च्या\s*समोर|च्या\s*मागे|के\s*पास|के\s*सामने|के\s*पीछे|road|stop|stand|chowk)/i,
      /near\s+(the\s+)?(hospital|school|clinic)/i,
      /opposite\s+(the\s+)?(hospital|school|clinic)/i,
      /behind\s+(the\s+)?(hospital|school|clinic)/i,
      /next\s+to\s+(the\s+)?(hospital|school|clinic)/i
    ];
    const isLocationalFacility = locationalFacilityPatterns.some(p => p.test(t));

    // 6. Ambiguous General Urgency Statements
    const ambiguousUrgencyPatterns = [
      /लवकरात\s+लवकर/i,
      /लवकर\s+बघा/i,
      /लवकर\s+करा/i,
      /लवकर\s+पूर्ण\s+करा/i,
      /तातडीने\s+लक्ष\s+द्या/i,
      /तातडीने\s+दुरुस्त\s+करा/i,
      /तातडीने/i,
      /जल्द\s+से\s+जल्द/i,
      /जल्दी\s+करो/i,
      /जल्दी\s+देखें/i,
      /जल्दी\s+से/i,
      /please\s+fix\s+(soon|asap|urgently|quickly)/i,
      /resolve\s+asap/i,
      /attend\s+soon/i,
      /asap/i
    ];
    const isAmbiguousUrgency = ambiguousUrgencyPatterns.some(p => p.test(t));

    // Synthesis of Urgency Context:
    if (isExplicitCurrentDanger) {
      return {
        urgencyLevel: 'immediate',
        urgencyConfidence: 0.95,
        evidenceType: 'EXPLICIT_CURRENT_DANGER',
        temporalContext: 'CURRENT',
        negationDetected: false,
        locationalFacilityMentioned: isLocationalFacility,
        urgencyReason: 'Citizen described explicit, active life-safety hazard or immediate bodily risk',
        extractedCues: ['explicit_current_danger'],
        supportingEvidence: text
      };
    }

    if (isCurrentAccidentRisk) {
      return {
        urgencyLevel: 'immediate',
        urgencyConfidence: 0.90,
        evidenceType: 'ACTIVE_ACCIDENT_RISK',
        temporalContext: 'CURRENT',
        negationDetected: false,
        locationalFacilityMentioned: isLocationalFacility,
        urgencyReason: 'Active accident risk identified (e.g. probability of imminent collision or pedestrian fall)',
        extractedCues: ['active_accident_risk'],
        supportingEvidence: text
      };
    }

    if (isHistorical) {
      return {
        urgencyLevel: 'within_3d',
        urgencyConfidence: 0.85,
        evidenceType: 'HISTORICAL_REFERENCE_ONLY',
        temporalContext: 'HISTORICAL',
        negationDetected: false,
        locationalFacilityMentioned: isLocationalFacility,
        urgencyReason: 'Accident or hazard referenced in a past historical context; no active ongoing collision threat stated',
        extractedCues: ['historical_reference'],
        supportingEvidence: text
      };
    }

    if (isLocationalFacility) {
      return {
        urgencyLevel: 'within_24h',
        urgencyConfidence: 0.80,
        evidenceType: 'LOCATIONAL_ONLY',
        temporalContext: 'CURRENT',
        negationDetected: false,
        locationalFacilityMentioned: true,
        urgencyReason: 'Hospital or school was referenced solely as a geographic landmark or proximity descriptor',
        extractedCues: ['facility_landmark_only'],
        supportingEvidence: text
      };
    }

    if (isAmbiguousUrgency) {
      return {
        urgencyLevel: 'within_24h',
        urgencyConfidence: 0.70,
        evidenceType: 'AMBIGUOUS',
        temporalContext: 'UNSPECIFIED',
        negationDetected: false,
        locationalFacilityMentioned: false,
        urgencyReason: 'General citizen urgency plea without specific physical danger markers',
        extractedCues: ['ambiguous_general_plea'],
        supportingEvidence: text
      };
    }

    return {
      urgencyLevel: 'routine',
      urgencyConfidence: 0.60,
      evidenceType: 'NO_URGENCY_STATED',
      temporalContext: 'CURRENT',
      negationDetected: false,
      locationalFacilityMentioned: false,
      urgencyReason: 'Standard routine municipal issue; no immediate urgency markers detected',
      extractedCues: [],
      supportingEvidence: text
    };
  }

  /**
   * Run independent text evidence extraction
   * @param {string} description
   * @returns {Promise<Object>}
   */
  async extract(description) {
    const startTime = Date.now();

    if (!description || typeof description !== 'string' || description.trim().length < 5) {
      return {
        status: 'INSUFFICIENT_EVIDENCE',
        provenance: {
          extractorName: 'CivicLens_TextExtractor',
          extractorVersion: '2.0.0',
          executionStatus: 'INSUFFICIENT_EVIDENCE',
          executionDurationMs: Date.now() - startTime,
          errorMessage: 'Description missing or under 5 characters'
        },
        detectedLanguage: 'unknown',
        normalizedText: '',
        extractedKeywords: [],
        urgencyCues: [],
        urgencyContext: this.assessUrgencyContext('', 'unknown'),
        primarySubcategory: 'UNKN-GENR',
        candidateSubcategories: [],
        rawModelConfidence: null,
        civicDefectMentioned: false
      };
    }

    const trimmed = description.trim();
    const { language, isCodeSwitched } = this.detectLanguage(trimmed);
    const lexical = this.matchLexicalKeywords(trimmed);
    const urgencyContext = this.assessUrgencyContext(trimmed, language);

    let primarySubcategory = lexical.candidates[0]?.subcategoryId || 'UNKN-GENR';
    let candidateSubcategories = lexical.candidates;
    let rawModelConfidence = lexical.candidates[0]?.confidence || null;
    let civicDefectMentioned = lexical.candidates.length > 0;
    let usedCloudNLP = false;

    // Optional Cloud NLP parsing via Groq (with fast fallback)
    const client = this.getClient();
    if (client) {
      try {
        const allowedSubcats = Object.keys(CANONICAL_SUBCATEGORIES).filter(k => k !== 'UNKN-GENR');
        const prompt = `You are an expert civic grievance classifier for an urban municipal corporation.
Analyze the following citizen grievance description independently.

TEXT: "${trimmed}"

CANONICAL MUNICIPAL SUBCATEGORIES:
${allowedSubcats.map(id => `- ${id}: ${CANONICAL_SUBCATEGORIES[id].nameEn} (${CANONICAL_SUBCATEGORIES[id].nameMr})`).join('\n')}
- UNKN-GENR: Non-municipal grievance, general compliment/remark, private property dispute, or unclassifiable.

TASKS:
1. Determine if an outdoor civic infrastructure or municipal defect is mentioned.
2. Select the single most fitting subcategory from the canonical list above.
3. If text mentions urgency (hospital, accident, school, children, danger), note urgency cues.
4. If text mentions a specific physical landmark, extract it.

Respond ONLY with a JSON object matching this schema:
{
  "civicDefectMentioned": boolean,
  "primarySubcategory": string,
  "confidence": number between 0.0 and 1.0,
  "alternativeCandidates": [
    { "subcategoryId": string, "confidence": number }
  ],
  "detectedUrgency": "immediate" | "within_24h" | "within_3d" | "routine",
  "extractedLandmarks": string[],
  "englishSummary": string
}`;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);

        try {
          const response = await client.chat.completions.create({
            model: 'openai/gpt-oss-120b',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.1,
            response_format: { type: 'json_object' }
          }, { signal: controller.signal });

          const content = response.choices[0]?.message?.content;
          if (content) {
            const parsed = JSON.parse(content);

            if (isValidSubcategory(parsed.primarySubcategory)) {
              primarySubcategory = parsed.primarySubcategory;
              civicDefectMentioned = Boolean(parsed.civicDefectMentioned);
              rawModelConfidence = typeof parsed.confidence === 'number' ? parsed.confidence : 0.85;

              if (Array.isArray(parsed.alternativeCandidates)) {
                const cloudCands = parsed.alternativeCandidates
                  .filter(c => c && isValidSubcategory(c.subcategoryId) && (typeof c.confidence !== 'number' || c.confidence >= 0.40))
                  .map(c => ({
                    subcategoryId: c.subcategoryId,
                    confidence: typeof c.confidence === 'number' ? c.confidence : 0.5
                  }));

                // Merge with lexical keyword candidates to preserve all mentioned civic defects
                const mergedMap = new Map();
                lexical.candidates.forEach(c => mergedMap.set(c.subcategoryId, c.confidence));
                cloudCands.forEach(c => mergedMap.set(c.subcategoryId, Math.max(mergedMap.get(c.subcategoryId) || 0, c.confidence)));
                mergedMap.delete(primarySubcategory);
                candidateSubcategories = Array.from(mergedMap.entries()).map(([subcategoryId, confidence]) => ({ subcategoryId, confidence }));
              }
              usedCloudNLP = true;
            }
          }
        } finally {
          clearTimeout(timeout);
        }
      } catch (nlpErr) {
        console.warn('[TextExtractor] Cloud NLP warning, using lexical result:', nlpErr.message);
      }
    }

    // Safety-critical elevation on explicit active current danger:
    if (urgencyContext.evidenceType === 'EXPLICIT_CURRENT_DANGER') {
      const safetyCand = candidateSubcategories.find(c => isSafetyCritical(c.subcategoryId));
      if (safetyCand && !isSafetyCritical(primarySubcategory)) {
        const oldPrimary = primarySubcategory;
        primarySubcategory = safetyCand.subcategoryId;
        rawModelConfidence = safetyCand.confidence;
        if (!candidateSubcategories.some(c => c.subcategoryId === oldPrimary)) {
          candidateSubcategories.push({ subcategoryId: oldPrimary, confidence: 0.70 });
        }
      }
    }

    return {
      status: 'COMPLETED',
      provenance: {
        extractorName: usedCloudNLP ? 'Groq_Llama3.3_70B' : 'CivicLens_VernacularLexical',
        extractorVersion: '2.0.0',
        executionStatus: 'COMPLETED',
        executionDurationMs: Date.now() - startTime
      },
      detectedLanguage: language,
      isCodeSwitched,
      normalizedText: trimmed,
      extractedKeywords: lexical.extractedKeywords,
      urgencyCues: lexical.urgencyCues,
      urgencyContext,
      primarySubcategory,
      candidateSubcategories,
      rawModelConfidence,
      civicDefectMentioned
    };
  }
}

export const textExtractor = new TextExtractor();
