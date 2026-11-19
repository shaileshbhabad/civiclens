import Groq from 'groq-sdk';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import sharp from 'sharp';
import { localVisionService } from './localVisionService.js';
import { multimodalPipeline } from './evidence/multimodalPipeline.js';
import { textExtractor } from './evidence/textExtractor.js';
import { CANONICAL_SUBCATEGORIES, mapSubcategoryToLegacyCategory } from '../taxonomy/canonicalTaxonomy.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

// PCMC Sensitive Zones for Locality Risk Weighting
const PCMC_SENSITIVE_ZONES = [
  { name: 'YCM Hospital & Trauma Corridor', coords: [73.8208, 18.6220], radius: 450, riskBonus: 25 },
  { name: 'Dr. D. Y. Patil Campus & School Zone', coords: [73.8159, 18.6231], radius: 400, riskBonus: 22 },
  { name: 'Sant Tukaram Nagar Metro Station & Transit', coords: [73.8158, 18.6146], radius: 350, riskBonus: 20 },
  { name: 'Vallabh Nagar MSRTC Bus Stand', coords: [73.8190, 18.6185], radius: 350, riskBonus: 18 },
  { name: 'Nehrunagar PCMC Stadium', coords: [73.8230, 18.6280], radius: 350, riskBonus: 16 },
  { name: 'Pimpri Railway Station Overbridge', coords: [73.8050, 18.6275], radius: 350, riskBonus: 16 }
];

// Validated Category-to-Department Mapping Matrix
export const CATEGORY_DEPARTMENT_MAP = {
  pothole: 'Roads',
  garbage: 'Sanitation',
  drainage: 'Drainage & Storm',
  streetlight: 'Electrical',
  water_leak: 'Water Supply',
  other: 'Central Triage Desk'
};

const VALID_CATEGORIES = ['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak', 'other', 'none'];
const VALID_SEVERITIES = ['critical', 'high', 'medium', 'low', 'none'];
const VALID_URGENCIES = ['immediate', 'within_24h', 'within_3d', 'routine'];

function getDistanceMeters(coord1, coord2) {
  if (!coord1 || !coord2) return Infinity;
  const [lon1, lat1] = coord1;
  const [lon2, lat2] = coord2;
  if (isNaN(lon1) || isNaN(lat1) || isNaN(lon2) || isNaN(lat2)) return Infinity;
  const R = 6371e3;
  const radLat1 = (lat1 * Math.PI) / 180;
  const radLat2 = (lat2 * Math.PI) / 180;
  const deltaLat = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(radLat1) * Math.cos(radLat2) * Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/**
 * Intelligent civic issue analyzer powered by Groq LPU Vision & Local PyTorch Model
 * Phase 1 Stabilized:
 * - Unbiased visual inspection (no citizen category priming)
 * - Strict output validation & deterministic department mapping
 * - Transparent evidence provenance tracking (never pretends text models inspected images)
 */
export class GroqService {
  constructor() {
    this.groq = null;
    this.apiKey = '';
  }

  getClient() {
    const key = (process.env.GROQ_API_KEY || '').trim();
    if (key && key.startsWith('gsk_')) {
      if (!this.groq || this.apiKey !== key) {
        this.apiKey = key;
        this.groq = new Groq({ apiKey: key });
      }
      return this.groq;
    }
    return null;
  }

  getStatus() {
    const client = this.getClient();
    const isConfigured = Boolean(client);
    return {
      configured: isConfigured,
      status: isConfigured ? 'online' : 'fallback_heuristic',
      provider: 'Groq Cloud SDK',
      visionModel: 'qwen/qwen3.8-27b',
      textModel: 'openai/gpt-oss-120b',
      localModelStatus: localVisionService.getStatus()
    };
  }

  /**
   * Preprocess and optimize image payload using sharp.
   * Resizes large images (up to 48MP) to max 1024x1024, JPEG quality 80 (~80-250KB).
   * @param {string} imageUrl
   * @returns {Promise<string|null>} base64 data URL
   */
  async preprocessImagePayload(imageUrl) {
    if (!imageUrl || typeof imageUrl !== 'string') return null;

    try {
      let buffer = null;

      if (imageUrl.startsWith('data:image/')) {
        const base64Data = imageUrl.split(';base64,').pop();
        buffer = Buffer.from(base64Data, 'base64');
      } else if (imageUrl.startsWith('/images/')) {
        const clientPath = path.resolve(__dirname, '../../../client/public' + imageUrl);
        if (fs.existsSync(clientPath)) {
          buffer = fs.readFileSync(clientPath);
        }
      } else if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        try {
          const response = await fetch(imageUrl, { signal: controller.signal });
          const arrayBuf = await response.arrayBuffer();
          buffer = Buffer.from(arrayBuf);
        } finally {
          clearTimeout(timeout);
        }
      } else if (fs.existsSync(imageUrl)) {
        buffer = fs.readFileSync(imageUrl);
      }

      if (!buffer || buffer.length < 50) return null;

      // Downscale to 1024x1024 max bounding box, JPEG 80%
      const optimizedBuffer = await sharp(buffer)
        .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer();

      return `data:image/jpeg;base64,${optimizedBuffer.toString('base64')}`;
    } catch (err) {
      console.warn('[GroqService] Image preprocessing warning:', err.message);
      if (imageUrl.startsWith('data:image/jpeg;base64,') && imageUrl.length < 1500000) {
        return imageUrl;
      }
      return null;
    }
  }

  /**
   * Analyze civic issue description, coordinates, and uploaded photograph
   * @param {string} description
   * @param {string} categoryHint - Citizen selection (used ONLY for conflict detection, NOT for visual priming)
   * @param {string} address
   * @param {string} imageUrl
   * @param {Array<number>} coordinates - [lng, lat]
   * @returns {Promise<Object>}
   */
  async analyzeReport(description = '', categoryHint = null, address = '', imageUrl = '', coordinates = [73.8159, 18.6231]) {
    const startTime = Date.now();

    try {
      // Execute the Phase 2B Independent Multimodal Evidence & Late-Fusion Pipeline
      const pipelineResult = await multimodalPipeline.process({
        description,
        imageUrl,
        coordinates
      });

      const { classification, evidence, physicalSeverity, operationalPriority, routing, legacyAdaptation } = pipelineResult;

      const isSuspectedNonCivic = classification.decisionState === 'UNSUPPORTED_CATEGORY';
      const legacyCategory = classification.legacyCategory || 'other';

      // Map severity: prefer deterministic physicalSeverity derivedLegacySeverity if available, else visual scale/safety status
      let resolvedSeverity = physicalSeverity?.derivedLegacySeverity || null;
      if (!resolvedSeverity) {
        if (classification.isSafetyHazard) {
          resolvedSeverity = 'critical';
        } else if (evidence.visualEvidence?.cloudVLM?.estimatedPhysicalScale === 'SEVERE') {
          resolvedSeverity = 'high';
        } else if (evidence.visualEvidence?.cloudVLM?.estimatedPhysicalScale === 'MODERATE') {
          resolvedSeverity = 'medium';
        } else if (evidence.visualEvidence?.cloudVLM?.estimatedPhysicalScale === 'MINOR') {
          resolvedSeverity = 'low';
        }
      }

      const resolvedUrgency = classification.resolvedUrgency || null;
      const urgencyContext = classification.urgencyContext || null;

      const visualFeatures = evidence.visualEvidence?.cloudVLM?.detectedObjects?.length > 0
        ? evidence.visualEvidence.cloudVLM.detectedObjects
        : (legacyAdaptation.defectDetected ? ['Civic defect inspection completed'] : ['Surface intact', 'No visible damage']);

      // Structured hazard semantics & legacy compatibility tier (Safety Gate Requirement 2)
      const visualHazardScore = classification.visualHazardScore != null ? classification.visualHazardScore : null;
      const legacyScoreExplanation = classification.legacyScoreExplanation || null;
      const hazardDetected = classification.hazardDetected != null ? classification.hazardDetected : null;
      const hazardType = classification.hazardType || null;
      const hazardEvidence = classification.hazardEvidence || [];
      const hazardAssessmentStatus = classification.hazardAssessmentStatus || 'UNASSESSED';

      const candidateDepartment = routing?.candidateDepartment || classification.candidateDepartment || 'Central Triage Desk';
      const assignedDepartment = routing?.assignedDepartment || classification.assignedDepartment || 'Central Triage Desk';
      const routingStatus = routing?.routingStatus || classification.routingStatus || 'UNVERIFIED_DEFAULT';
      const isJurisdictionVerified = routing ? routing.dispatchGatePassed : Boolean(classification.isJurisdictionVerified);

      return {
        category: legacyCategory,
        subcategoryId: classification.canonicalSubcategory,
        canonicalMacroCategory: classification.canonicalMacroCategory,
        decisionState: classification.decisionState,
        candidateDepartment,
        assignedDepartment,
        routingStatus,
        isJurisdictionVerified,
        hazardDetected,
        hazardType,
        hazardEvidence,
        hazardAssessmentStatus,
        hazardModel: operationalPriority?.hazardGovernance || null,
        visualHazardScore,
        legacyScoreExplanation,
        confidence: classification.rawModelConfidence,
        rawModelConfidence: classification.rawModelConfidence,
        calibratedProbability: null, // Strictly null: uncalibrated in Phase 2B
        secondarySubcategories: classification.secondarySubcategories || [],
        isSafetyHazard: classification.isSafetyHazard,
        contradictionDetected: classification.contradictionDetected,
        contradictionDetails: classification.contradictionDetails,
        candidateSubcategories: classification.candidateSubcategories || [],
        severity: resolvedSeverity,
        urgency: resolvedUrgency,
        urgencyContext,
        imageValid: evidence.visualEvidence?.imageQuality?.isUsable !== false,
        defectDetected: !isSuspectedNonCivic,
        imageAnalyzed: evidence.visualEvidence?.status === 'COMPLETED',
        reviewFlag: legacyAdaptation.reviewFlag,
        reviewReason: legacyAdaptation.reviewReason,
        analysisStatus: legacyAdaptation.analysisStatus,
        visualFeatures,
        priorityScore: operationalPriority?.score ?? null, // Phase 2C.2 Operational Priority Score
        physicalSeverity: physicalSeverity || null,
        operationalPriority: operationalPriority || null,
        routing: routing || null,
        priorityFactors: {
          severityWeight: operationalPriority?.breakdown?.physicalSeverity?.score ?? null,
          locationWeight: operationalPriority?.breakdown?.localityRisk?.score ?? 12,
          frequencyWeight: operationalPriority?.breakdown?.incidentFrequency?.score ?? 12,
          impactWeight: operationalPriority?.breakdown?.trafficExposure?.score ?? 5,
          historyWeight: operationalPriority?.breakdown?.chronicRecurrence?.score ?? 3
        },
        diagnostic: {
          fusionDetails: classification.contradictionDetails || null,
          textFindings: evidence.textualEvidence?.extractedKeywords || [],
          modalities: evidence.modalitiesProcessed,
          pipelineDurationMs: Date.now() - startTime
        },
        matchedZone: address || '',
        modelUsed: evidence.visualEvidence?.provenance?.extractorName || 'multimodal_late_fusion',
        explanation: classification.contradictionDetails || (classification.isSafetyHazard ? `High priority safety hazard: ${classification.subcategoryNameEn}` : `Classified as ${classification.subcategoryNameEn} (${classification.canonicalSubcategory})`),
        localModel: evidence.visualEvidence?.localClassifier || null,
        evidence,
        durationMs: Date.now() - startTime
      };
    } catch (err) {
      console.warn('[GroqService] Multimodal pipeline error, falling back to heuristic engine:', err.message);
      const fallbackResult = this.fallbackAnalysis(description, categoryHint, address, coordinates);
      fallbackResult.durationMs = Date.now() - startTime;
      return fallbackResult;
    }
  }

  /**
   * Validate and normalize AI output fields.
   * STRICT GUARD: Never fabricates missing or invalid attributes into plausible values.
   * Invalid categories become 'unknown'. Invalid severities/urgencies become null.
   * Invalid numbers are never coerced to arbitrary defaults like 55.
   */
  validateAndNormalizeAIOutput(output = {}) {
    const rawCategory = typeof output.category === 'string' ? output.category.trim() : null;
    const rawSeverity = typeof output.severity === 'string' ? output.severity.trim() : null;
    const rawUrgency = typeof output.urgency === 'string' ? output.urgency.trim() : null;
    const rawHazardScore = output.visualHazardScore;
    const rawConfidence = output.confidence;

    const validationIssues = [];

    // 1. Category Validation
    // Recognized civic classes that can map to municipal departments
    const SUPPORTED_CIVIC_CATEGORIES = ['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak'];
    let category = null;
    let isCategoryKnown = false;

    if (rawCategory && SUPPORTED_CIVIC_CATEGORIES.includes(rawCategory.toLowerCase())) {
      category = rawCategory.toLowerCase();
      isCategoryKnown = true;
    } else if (rawCategory && rawCategory.toLowerCase() === 'other') {
      category = 'other';
      isCategoryKnown = true;
    } else if (rawCategory && rawCategory.toLowerCase() === 'none') {
      category = 'none';
      isCategoryKnown = true;
    } else {
      // Must NOT fabricate pothole or substitute citizen hint!
      category = 'unknown';
      validationIssues.push(`Category "${rawCategory}" is invalid or unsupported by municipal taxonomy.`);
    }

    // 2. Severity Validation (Never fabricate medium if invalid or missing!)
    let severity = null;
    if (rawSeverity && ['critical', 'high', 'medium', 'low'].includes(rawSeverity.toLowerCase())) {
      severity = rawSeverity.toLowerCase();
    } else if (rawSeverity && rawSeverity.toLowerCase() === 'none') {
      severity = 'none';
    } else {
      severity = null;
      if (rawSeverity !== undefined && rawSeverity !== null) {
        validationIssues.push(`Severity "${rawSeverity}" is invalid or unrecognized.`);
      }
    }

    // 3. Urgency Validation (Never fabricate within_24h if invalid or missing!)
    let urgency = null;
    if (rawUrgency && ['immediate', 'within_24h', 'within_3d', 'routine'].includes(rawUrgency.toLowerCase())) {
      urgency = rawUrgency.toLowerCase();
    } else {
      urgency = null;
      if (rawUrgency !== undefined && rawUrgency !== null) {
        validationIssues.push(`Urgency "${rawUrgency}" is invalid or unrecognized.`);
      }
    }

    // 4. Visual Hazard Score Validation (0 to 100) (Never fabricate 55!)
    let visualHazardScore = null;
    if (typeof rawHazardScore === 'number' && !isNaN(rawHazardScore) && rawHazardScore >= 0 && rawHazardScore <= 100) {
      visualHazardScore = Math.round(rawHazardScore);
    } else {
      visualHazardScore = null;
      if (rawHazardScore !== undefined && rawHazardScore !== null) {
        validationIssues.push(`Visual hazard score "${rawHazardScore}" is out of bounds [0-100] or invalid.`);
      }
    }

    // 5. Confidence Score Validation (0.0 to 1.0) (Never fabricate 0.85!)
    let confidence = null;
    if (typeof rawConfidence === 'number' && !isNaN(rawConfidence) && rawConfidence >= 0.0 && rawConfidence <= 1.0) {
      confidence = Math.round(rawConfidence * 1000) / 1000;
    } else {
      confidence = null;
      if (rawConfidence !== undefined && rawConfidence !== null) {
        validationIssues.push(`Confidence score "${rawConfidence}" is out of bounds [0.0-1.0] or invalid.`);
      }
    }

    // 6. Defect Detection Status
    const defectDetected = typeof output.defectDetected === 'boolean'
      ? output.defectDetected
      : (category === 'none' ? false : (isCategoryKnown ? true : null));

    // 7. Department Routing
    // Only map if category is a supported civic category.
    // If unknown, unsupported, or none -> strictly 'Central Triage Desk'
    const department = (isCategoryKnown && CATEGORY_DEPARTMENT_MAP[category])
      ? CATEGORY_DEPARTMENT_MAP[category]
      : 'Central Triage Desk';

    const hasValidationIssues = validationIssues.length > 0;
    const reviewFlag = hasValidationIssues || category === 'unknown' || severity === null || defectDetected === null;

    return {
      defectDetected,
      category,
      severity,
      urgency,
      department,
      confidence,
      visualFeatures: Array.isArray(output.visualFeatures)
        ? output.visualFeatures.filter(f => typeof f === 'string' && f.trim().length > 0).slice(0, 5)
        : [],
      visualHazardScore,
      explanation: output.explanation || (reviewFlag ? 'Model output contained unverified or malformed attributes; routed for review.' : 'Visual evaluation complete.'),
      reviewFlag,
      reviewReason: hasValidationIssues ? validationIssues.join('; ') : '',
      diagnostic: {
        rawAiOutput: output,
        validationIssues
      }
    };
  }

  /**
   * Compute transparent 5-factor priority formula:
   * Priority = Severity (0-35) + Location (0-25) + Frequency (0-25) + Impact (0-10) + History (0-5)
   * If severity or visualHazardScore is unavailable, priorityScore is null (not fabricated).
   */
  computePriorityAndFactors(parsedData, address, coordinates, modelUsed, analysisStatus, imageAnalyzed) {
    const isDefect = parsedData.defectDetected !== false && parsedData.category !== 'none';
    const visualScore = typeof parsedData.visualHazardScore === 'number' ? parsedData.visualHazardScore : null;

    // Factor 1: Visual Severity Weight (0 to 35 pts)
    let severityWeight = null;
    if (isDefect && visualScore !== null) {
      severityWeight = Math.round((visualScore / 100) * 35);
    } else if (isDefect && parsedData.severity) {
      severityWeight = parsedData.severity === 'critical' ? 30
        : parsedData.severity === 'high' ? 22
        : parsedData.severity === 'medium' ? 15
        : parsedData.severity === 'low' ? 8 : null;
    }

    // Factor 2: Locality Proximity Risk (0 to 25 pts)
    let locationWeight = isDefect ? 12 : 0;
    let matchedZoneName = null;
    if (isDefect && coordinates && coordinates.length === 2) {
      for (const zone of PCMC_SENSITIVE_ZONES) {
        const dist = getDistanceMeters(coordinates, zone.coords);
        if (dist <= zone.radius) {
          locationWeight = zone.riskBonus;
          matchedZoneName = zone.name;
          break;
        }
      }
    }

    // Factor 3: Baseline Frequency Weight (0 to 25 pts)
    const frequencyWeight = isDefect ? 12 : 0;

    // Factor 4: Traffic Impact Weight (0 to 10 pts)
    const addrLower = (address || '').toLowerCase();
    const isArterialRoute =
      addrLower.includes('highway') ||
      addrLower.includes('expressway') ||
      addrLower.includes('main road') ||
      addrLower.includes('station') ||
      addrLower.includes('chowk');
    const impactWeight = isDefect ? (isArterialRoute ? 9 : 5) : 0;

    // Factor 5: Historical Recurrence Index (0 to 5 pts)
    const historyWeight = isDefect ? 3 : 0;

    // Composite Priority Score (0 to 99)
    const hasUncertainWeights = severityWeight === null;
    const calculatedScore = hasUncertainWeights
      ? null
      : (!isDefect
          ? 0
          : Math.min(99, Math.max(0, severityWeight + locationWeight + frequencyWeight + impactWeight + historyWeight)));

    const totalPriorityScore = calculatedScore;
    const provisionalScore = calculatedScore;

    return {
      defectDetected: isDefect,
      category: parsedData.category || 'unknown',
      severity: parsedData.severity || null,
      urgency: parsedData.urgency || null,
      department: parsedData.department || 'Central Triage Desk',
      confidence: parsedData.confidence != null ? parsedData.confidence : null,
      visualFeatures: parsedData.visualFeatures || [],
      visualHazardScore: visualScore,
      priorityScore: totalPriorityScore,
      provisionalPriorityScore: provisionalScore,
      priorityFactors: {
        severityWeight,
        locationWeight,
        frequencyWeight,
        impactWeight,
        historyWeight
      },
      matchedZone: matchedZoneName,
      modelUsed,
      analysisStatus,
      imageAnalyzed,
      imageValid: isDefect,
      explanation: parsedData.explanation,
      reviewFlag: Boolean(parsedData.reviewFlag || hasUncertainWeights || parsedData.category === 'unknown'),
      reviewReason: parsedData.reviewReason || (hasUncertainWeights ? 'Severity or hazard score unavailable from AI model.' : ''),
      diagnostic: parsedData.diagnostic || null,
      physicalSeverity: null,
      operationalPriority: null,
      source: modelUsed.includes('qwen') ? 'qwen_multimodal_vision_ai' : modelUsed.includes('local') ? 'local_mobilenet_v3' : 'fallback_engine'
    };
  }

  /**
   * Rule-based fallback classifier
   */
  fallbackAnalysis(description = '', categoryHint = null, address = '', coordinates = [73.8159, 18.6231]) {
    const text = (description + ' ' + address).toLowerCase();

    let resolvedCategory = 'unknown';
    let severity = null;
    let urgency = null;
    let visualHazardScore = null;
    let visualFeatures = ['Heuristic text keyword analysis (Vision unavailable)'];

    if (text.includes('pothole') || text.includes('crater') || text.includes('asphalt') || text.includes('road surface')) {
      resolvedCategory = 'pothole';
      visualFeatures = ['Pavement defect keyword match'];
    } else if (text.includes('garbage') || text.includes('waste') || text.includes('dump') || text.includes('trash') || text.includes('debris')) {
      resolvedCategory = 'garbage';
      visualFeatures = ['Solid waste keyword match'];
    } else if (text.includes('drain') || text.includes('sewer') || text.includes('waterlog') || text.includes('overflow') || text.includes('flood')) {
      resolvedCategory = 'drainage';
      visualFeatures = ['Drainage defect keyword match'];
    } else if (text.includes('street light') || text.includes('streetlight') || text.includes('lamp') || text.includes('pole') || text.includes('dark')) {
      resolvedCategory = 'streetlight';
      visualFeatures = ['Streetlight defect keyword match'];
    } else if (text.includes('leak') || text.includes('pipeline') || text.includes('water supply') || text.includes('burst')) {
      resolvedCategory = 'water_leak';
      visualFeatures = ['Water supply leak keyword match'];
    } else if (categoryHint && ['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak'].includes(categoryHint)) {
      resolvedCategory = categoryHint;
      visualFeatures = ['Citizen category hint (Unverified by AI)'];
    }

    if (text.includes('dangerous') || text.includes('accident') || text.includes('hospital') || text.includes('school') || text.includes('deep')) {
      severity = 'critical';
      urgency = 'immediate';
      visualHazardScore = 90;
    } else if (text.includes('busy') || text.includes('highway') || text.includes('major') || text.includes('large')) {
      severity = 'high';
      urgency = 'within_24h';
      visualHazardScore = 75;
    } else if (text.includes('small') || text.includes('minor')) {
      severity = 'low';
      urgency = 'within_3d';
      visualHazardScore = 40;
    } else if (resolvedCategory !== 'unknown') {
      severity = 'medium';
      urgency = 'within_24h';
      visualHazardScore = 50;
    }

    const department = CATEGORY_DEPARTMENT_MAP[resolvedCategory] || 'Central Triage Desk';

    const parsed = {
      defectDetected: resolvedCategory !== 'none',
      category: resolvedCategory,
      severity,
      urgency,
      department,
      confidence: resolvedCategory !== 'unknown' ? 0.70 : null,
      visualFeatures,
      visualHazardScore,
      explanation: resolvedCategory !== 'unknown'
        ? `Rule-based municipal triage identified ${severity || 'unspecified'} ${resolvedCategory.replace('_', ' ')} issue at ${address || 'geotagged coordinates'}. Dispatched to ${department}.`
        : `Rule-based municipal triage could not determine category from text description; queued for human review.`,
      reviewFlag: resolvedCategory === 'unknown' || severity === null,
      reviewReason: resolvedCategory === 'unknown' ? 'Heuristic engine could not determine defect category; routed for review.' : ''
    };

    return this.computePriorityAndFactors(parsed, address, coordinates, 'smart_heuristic_engine', 'ANALYSIS_HEURISTIC_FALLBACK', false);
  }

  /**
   * Deterministic vernacular lexical matcher for voice transcripts when Groq LLM is unavailable
   * @param {string} rawTranscript
   * @returns {Object}
   */
  fallbackVoiceProcessing(rawTranscript = '') {
    const trimmed = (rawTranscript || '').trim();
    if (!trimmed) {
      return {
        success: false,
        status: 'INSUFFICIENT_EVIDENCE',
        originalText: '',
        translatedEnglish: '',
        category: null,
        confidence: null,
        isClassified: false,
        reason: 'Empty or missing voice transcript'
      };
    }

    // Use TextExtractor's canonical multilingual lexical dictionary
    const lexical = textExtractor.matchLexicalKeywords(trimmed);
    const candidates = lexical.candidates || [];

    // If zero lexical hits, do NOT fabricate or default to any category
    if (candidates.length === 0) {
      return {
        success: true,
        status: 'FALLBACK_UNCLASSIFIED',
        originalText: trimmed,
        translatedEnglish: trimmed,
        category: null,
        confidence: null,
        isClassified: false
      };
    }

    // Map candidate subcategories to legacy macro categories
    const categoryHits = new Map();
    for (const cand of candidates) {
      const legacyCat = mapSubcategoryToLegacyCategory(cand.subcategoryId);
      if (legacyCat && legacyCat !== 'other') {
        const current = categoryHits.get(legacyCat) || { totalWeight: 0, maxConf: 0, hitCount: 0 };
        current.totalWeight += cand.confidence;
        current.maxConf = Math.max(current.maxConf, cand.confidence);
        current.hitCount += 1;
        categoryHits.set(legacyCat, current);
      }
    }

    // If no specific civic categories mapped
    if (categoryHits.size === 0) {
      return {
        success: true,
        status: 'FALLBACK_UNCLASSIFIED',
        originalText: trimmed,
        translatedEnglish: trimmed,
        category: null,
        confidence: null,
        isClassified: false
      };
    }

    // Sort by totalWeight (number of subcategory hits and strength)
    const sorted = Array.from(categoryHits.entries()).sort((a, b) => {
      if (b[1].totalWeight !== a[1].totalWeight) {
        return b[1].totalWeight - a[1].totalWeight;
      }
      return b[1].maxConf - a[1].maxConf;
    });
    const top = sorted[0];

    // Check for ambiguity (competing categories with close total weight and equal hit count)
    if (sorted.length > 1) {
      const runnerUp = sorted[1];
      const weightDiff = top[1].totalWeight - runnerUp[1].totalWeight;
      if (weightDiff < 0.25 && top[1].hitCount === runnerUp[1].hitCount) {
        return {
          success: true,
          status: 'AMBIGUOUS_UNCLASSIFIED',
          originalText: trimmed,
          translatedEnglish: trimmed,
          category: null,
          confidence: null,
          isClassified: false,
          reason: `Ambiguous transcript matches multiple categories: ${sorted.map(s => s[0]).join(', ')}`
        };
      }
    }

    return {
      success: true,
      status: 'FALLBACK_LEXICAL',
      originalText: trimmed,
      translatedEnglish: trimmed,
      category: top[0],
      confidence: top[1].maxConf,
      isClassified: true
    };
  }

  /**
   * Process multilingual voice transcript into civic grievance details
   */
  async processVoiceTranscript(rawTranscript = '') {
    const trimmed = (rawTranscript || '').trim();
    if (!trimmed) {
      return {
        success: false,
        status: 'INSUFFICIENT_EVIDENCE',
        originalText: '',
        translatedEnglish: '',
        category: null,
        confidence: null,
        isClassified: false,
        reason: 'Empty or missing voice transcript'
      };
    }

    const client = this.getClient();
    if (client) {
      try {
        const prompt = `You are the multilingual civic grievance processor for Pimpri Chinchwad Municipal Corporation (PCMC).
A citizen spoke the following civic grievance in Marathi, Hindi, or Indian English:
"${trimmed}"

Task:
1. Translate and polish into clear, formal English description for municipal workers. Preserve specific landmark names mentioned in Pimpri-Chinchwad (e.g. DY Patil, Sant Tukaram Nagar, YCM Hospital, Bhosari, Akurdi, Chinchwad Station).
2. Classify the civic issue into ONE of these supported categories ONLY if clearly indicated:
   - "pothole": Potholes, road surface damage, craters
   - "garbage": Solid waste, overflowing bins, open garbage dumps
   - "drainage": Blocked gutters, overflowing sewage, broken drain covers
   - "streetlight": Dark streetlights, broken poles, sparking wires
   - "water_leak": Water pipeline burst, municipal tap leakage, contaminated drinking water
   - "other": Other valid municipal infrastructure issues
3. If the transcript is ambiguous, unintelligible, non-civic (e.g. greetings, testing, personal conversation), or lacks clear evidence to determine a category with confidence, set "category": null and "isClassified": false.

Respond ONLY with a JSON object strictly matching:
{
  "originalText": "${trimmed}",
  "translatedEnglish": "Clear English summary of what the citizen reported",
  "category": "pothole" | "garbage" | "drainage" | "streetlight" | "water_leak" | "other" | null,
  "confidence": number between 0.0 and 1.0 (or null if unclassified),
  "isClassified": true | false,
  "status": "CLASSIFIED" | "AMBIGUOUS_UNCLASSIFIED" | "INSUFFICIENT_EVIDENCE"
}`;

        const completion = await client.chat.completions.create({
          messages: [{ role: 'user', content: prompt }],
          model: 'openai/gpt-oss-120b',
          temperature: 0.1,
          response_format: { type: 'json_object' }
        });

        const res = JSON.parse(completion.choices[0]?.message?.content || '{}');
        if (res && typeof res === 'object') {
          const validCategories = new Set(['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak', 'other']);
          const hasValidCategory = validCategories.has(res.category);
          const isClassified = Boolean(res.isClassified && hasValidCategory);
          const effectiveCategory = isClassified ? res.category : null;
          const effectiveConfidence = (isClassified && typeof res.confidence === 'number' && res.confidence >= 0 && res.confidence <= 1)
            ? res.confidence
            : null;

          return {
            success: true,
            status: isClassified ? (res.status || 'CLASSIFIED') : (res.status || 'AMBIGUOUS_UNCLASSIFIED'),
            originalText: res.originalText || trimmed,
            translatedEnglish: res.translatedEnglish || trimmed,
            category: effectiveCategory,
            confidence: effectiveConfidence,
            isClassified
          };
        }
      } catch (err) {
        console.warn('[GroqService] processVoiceTranscript LLM notice, falling back to lexical analysis:', err.message);
      }
    }

    // Offline / fallback processing using deterministic vernacular lexical matching
    return this.fallbackVoiceProcessing(trimmed);
  }
}

export const groqService = new GroqService();
export default groqService;
