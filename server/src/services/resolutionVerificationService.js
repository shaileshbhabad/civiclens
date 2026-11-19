import { groqService } from './groqService.js';

export const RESOLUTION_CONTRACT_VERSION = '2.3.4';

export const RESOLUTION_LIMITATION_DISCLAIMER =
  'Visual feature similarity and surface repair observation only. Does not prove subsurface structural compaction, asphalt aggregate grading compliance, internal rebar tensile integrity, or underground utility seal integrity. Field inspection and citizen confirmation remain authoritative.';

export const AUTO_CLOSE_WINDOW_HOURS = 48;

/**
 * CivicLens Resolution Verification Service (Phase 2F)
 * Evaluates whether an "After" resolution image authentically remediates
 * the original civic defect reported in the "Before" image at the exact same location.
 *
 * CRITICAL SAFETY RULES:
 * 1. ZERO artificial or character-hash score generation.
 * 2. Never return verified=true without genuine dual-image visual inspection.
 * 3. Return explicit honest states: INSUFFICIENT_EVIDENCE, MANUAL_REVIEW_REQUIRED,
 *    VERIFIED_REMEDIATED, INCOMPLETE_WORK, FRAUDULENT_OR_UNRELATED.
 * 4. Image similarity alone NEVER proves genuine repair; record limitations and provenance.
 * 5. Support 48-hour citizen confirmation and dispute lifecycle.
 */
export class ResolutionVerificationService {
  /**
   * Run authentic multimodal visual verification on before/after evidence
   * @param {Object} params - { category, beforeImage, afterImage, address, description, resolutionNotes }
   * @param {Object|null} customClient - Optional vision client override (for testing or specialized pipelines)
   * @returns {Promise<Object>} Structured verification result
   */
  async verifyResolution({
    category = 'pothole',
    beforeImage = '',
    afterImage = '',
    address = '',
    description = '',
    resolutionNotes = ''
  }, customClient = null) {
    const startTime = Date.now();
    const cat = (category || 'pothole').toLowerCase();

    // 1. Validate Evidence Existence
    const hasBefore = Boolean(beforeImage && typeof beforeImage === 'string' && beforeImage.trim().length > 10);
    const hasAfter = Boolean(afterImage && typeof afterImage === 'string' && afterImage.trim().length > 10);

    if (!hasBefore && !hasAfter) {
      return {
        contractVersion: RESOLUTION_CONTRACT_VERSION,
        success: true,
        verified: false,
        status: 'INSUFFICIENT_EVIDENCE',
        reason: 'NEITHER_IMAGE_PROVIDED',
        explanation: 'Both the original defect photo and field resolution proof photo are missing. Cannot perform visual verification.',
        locationMatchScore: null,
        remediationScore: null,
        overallConfidence: 0.0,
        antiFraudStatus: 'EVIDENCE_MISSING',
        model: 'CivicLens-EvidenceValidator',
        limitations: RESOLUTION_LIMITATION_DISCLAIMER,
        provenance: {
          engineVersion: RESOLUTION_CONTRACT_VERSION,
          evaluatedAt: new Date().toISOString(),
          model: 'CivicLens-EvidenceValidator'
        },
        timestamp: new Date().toISOString()
      };
    }

    if (!hasBefore) {
      return {
        contractVersion: RESOLUTION_CONTRACT_VERSION,
        success: true,
        verified: false,
        status: 'INSUFFICIENT_EVIDENCE',
        reason: 'BEFORE_IMAGE_MISSING',
        explanation: 'Original complaint defect photo is missing. Cannot verify remediation without baseline visual evidence.',
        locationMatchScore: null,
        remediationScore: null,
        overallConfidence: 0.0,
        antiFraudStatus: 'INCOMPLETE_EVIDENCE_PAIR',
        model: 'CivicLens-EvidenceValidator',
        limitations: RESOLUTION_LIMITATION_DISCLAIMER,
        provenance: {
          engineVersion: RESOLUTION_CONTRACT_VERSION,
          evaluatedAt: new Date().toISOString(),
          model: 'CivicLens-EvidenceValidator'
        },
        timestamp: new Date().toISOString()
      };
    }

    if (!hasAfter) {
      return {
        contractVersion: RESOLUTION_CONTRACT_VERSION,
        success: true,
        verified: false,
        status: 'INSUFFICIENT_EVIDENCE',
        reason: 'AFTER_IMAGE_MISSING',
        explanation: 'Field resolution proof photo is missing. Municipal crew or contractor must upload an on-site photo proof of completed repair.',
        locationMatchScore: null,
        remediationScore: null,
        overallConfidence: 0.0,
        antiFraudStatus: 'AWAITING_FIELD_PROOF',
        model: 'CivicLens-EvidenceValidator',
        limitations: RESOLUTION_LIMITATION_DISCLAIMER,
        provenance: {
          engineVersion: RESOLUTION_CONTRACT_VERSION,
          evaluatedAt: new Date().toISOString(),
          model: 'CivicLens-EvidenceValidator'
        },
        timestamp: new Date().toISOString()
      };
    }

    // 2. Preprocess & Validate Both Image Payloads via Sharp
    let beforePayload = null;
    let afterPayload = null;
    try {
      [beforePayload, afterPayload] = await Promise.all([
        groqService.preprocessImagePayload(beforeImage),
        groqService.preprocessImagePayload(afterImage)
      ]);
    } catch (err) {
      console.warn('[ResolutionVerificationService] Image preprocessing error:', err.message);
    }

    if (!beforePayload || !afterPayload) {
      return {
        contractVersion: RESOLUTION_CONTRACT_VERSION,
        success: true,
        verified: false,
        status: 'INSUFFICIENT_EVIDENCE',
        reason: 'IMAGE_DECODING_FAILED',
        explanation: 'One or both photo evidence files could not be decoded as valid image data. Please ensure JPG, PNG, or WebP format.',
        locationMatchScore: null,
        remediationScore: null,
        overallConfidence: 0.0,
        antiFraudStatus: 'CORRUPTED_OR_UNSUPPORTED_IMAGE',
        model: 'CivicLens-ImageValidator',
        limitations: RESOLUTION_LIMITATION_DISCLAIMER,
        provenance: {
          engineVersion: RESOLUTION_CONTRACT_VERSION,
          evaluatedAt: new Date().toISOString(),
          model: 'CivicLens-ImageValidator'
        },
        timestamp: new Date().toISOString()
      };
    }

    // 3. Genuine Dual-Image Multimodal Vision Inspection via Groq Vision
    const client = customClient || groqService.getClient();

    if (client) {
      try {
        const prompt = `You are the Senior Municipal Forensic Quality Auditor for Pimpri-Chinchwad Municipal Corporation (PCMC).
You are evaluating two photographs for official civic grievance remediation:
- Category: ${cat}
- Location: ${address || 'Pimpri-Chinchwad Ward 20'}
- Original Citizen Complaint: "${description || 'Defect reported by citizen'}"
- Field Remediation Notes: "${resolutionNotes || 'Remediated on-site by municipal crew'}"

EVIDENCE SUPPLIED:
- Image 1 (First image): BEFORE photograph showing the original reported civic defect.
- Image 2 (Second image): AFTER photograph submitted as proof of completed field remediation.

OFFICIAL MUNICIPAL AUDIT TASKS:
1. SITE LANDMARK PARITY: Compare background buildings, road boundaries, kerbs, trees, or structural landmarks between Image 1 and Image 2. Are they taken at the EXACT SAME physical location?
2. DEFECT REMEDIATION: Has the original physical defect shown in Image 1 been completely remediated in Image 2? (e.g. cavity paved with asphalt, garbage cleared, drainage unblocked).
3. FRAUD / MISMATCH DETECTION: Is Image 2 an unrelated photo, a random object, stock photo, or taken at a completely different site?

Respond ONLY with a JSON object strictly adhering to this schema:
{
  "locationParity": "CONFIRMED_SAME_LOCATION" | "UNCERTAIN" | "MISMATCHED_LOCATION",
  "remediationStatus": "VERIFIED_REMEDIATED" | "INCOMPLETE_WORK" | "FRAUDULENT_OR_UNRELATED",
  "confidence": number between 0.50 and 0.99,
  "structuralAlignment": "Specific findings on matching or non-matching landmarks between photos",
  "surfaceRemediationFinding": "Specific technical observation of how the physical defect was remediated or why it is incomplete",
  "antiFraudAssessment": "AUTHENTIC_PROOF" | "SUSPECTED_STOCK_OR_MISMATCH" | "INSUFFICIENT_CLARITY",
  "verified": boolean
}`;

        const chatCompletion = await client.chat.completions.create({
          model: 'qwen/qwen3.8-27b',
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: prompt },
                { type: 'image_url', image_url: { url: beforePayload } },
                { type: 'image_url', image_url: { url: afterPayload } }
              ]
            }
          ],
          temperature: 0.1,
          response_format: { type: 'json_object' }
        });

        const rawContent = chatCompletion.choices[0]?.message?.content;
        if (rawContent) {
          let parsed = null;
          try {
            parsed = typeof rawContent === 'object' ? rawContent : JSON.parse(rawContent);
          } catch (e) {
            console.warn('[ResolutionVerificationService] JSON parse error on model response:', e.message);
          }

          const VALID_PARITIES = ['CONFIRMED_SAME_LOCATION', 'UNCERTAIN', 'MISMATCHED_LOCATION'];
          const VALID_STATUSES = ['VERIFIED_REMEDIATED', 'INCOMPLETE_WORK', 'FRAUDULENT_OR_UNRELATED'];

          // If model output is missing required fields or malformed, it CANNOT produce verified resolution!
          if (!parsed || !VALID_PARITIES.includes(parsed.locationParity) || !VALID_STATUSES.includes(parsed.remediationStatus)) {
            return {
              contractVersion: RESOLUTION_CONTRACT_VERSION,
              success: true,
              verified: false,
              status: 'MANUAL_REVIEW_REQUIRED',
              reason: 'MALFORMED_VISION_RESPONSE',
              explanation: 'Vision model returned an incomplete or malformed forensic evaluation. Routed to supervisor for manual verification.',
              locationMatchScore: null,
              remediationScore: null,
              overallConfidence: null,
              antiFraudStatus: 'AWAITING_SUPERVISOR_AUDIT',
              model: 'qwen/qwen3.8-27b (Dual-Image Multimodal Vision)',
              forensicReport: null,
              limitations: RESOLUTION_LIMITATION_DISCLAIMER,
              provenance: {
                engineVersion: RESOLUTION_CONTRACT_VERSION,
                evaluatedAt: new Date().toISOString(),
                model: 'qwen/qwen3.8-27b'
              },
              durationMs: Date.now() - startTime,
              timestamp: new Date().toISOString()
            };
          }

          const isLocationConfirmed = parsed.locationParity === 'CONFIRMED_SAME_LOCATION';
          const isRemediated = parsed.remediationStatus === 'VERIFIED_REMEDIATED';
          const confidence = typeof parsed.confidence === 'number' && !isNaN(parsed.confidence) && parsed.confidence >= 0.0 && parsed.confidence <= 1.0
            ? Math.round(parsed.confidence * 1000) / 1000
            : null;

          const verified = Boolean(
            parsed.verified === true &&
            isLocationConfirmed &&
            isRemediated &&
            confidence !== null &&
            confidence >= 0.75
          );

          const status = verified
            ? 'VERIFIED_REMEDIATED'
            : parsed.remediationStatus === 'FRAUDULENT_OR_UNRELATED' || parsed.locationParity === 'MISMATCHED_LOCATION'
            ? 'FRAUDULENT_OR_UNRELATED'
            : parsed.remediationStatus === 'INCOMPLETE_WORK'
            ? 'INCOMPLETE_WORK'
            : 'MANUAL_REVIEW_REQUIRED';

          // Strictly avoid synthetic scores: only set verified percentages when confirmed; otherwise null
          const locationMatchScore = isLocationConfirmed && confidence !== null
            ? Math.round(confidence * 100)
            : null;
          const remediationScore = isRemediated && confidence !== null
            ? Math.round(confidence * 100)
            : null;

          return {
            contractVersion: RESOLUTION_CONTRACT_VERSION,
            success: true,
            verified,
            status,
            locationMatchScore,
            remediationScore,
            overallConfidence: confidence,
            antiFraudStatus: parsed.antiFraudAssessment || (verified ? 'PASSED_AUTHENTIC' : 'FLAGGED_FOR_REVIEW'),
            model: 'qwen/qwen3.8-27b (Dual-Image Multimodal Vision)',
            forensicReport: {
              locationAuthenticityVerdict: parsed.locationParity,
              remediationStatus: parsed.remediationStatus,
              structuralAlignment: parsed.structuralAlignment || 'Multimodal vision inspection completed.',
              surfaceRemediationFinding: parsed.surfaceRemediationFinding || 'Visual surface comparison completed.',
              municipalCompliance: verified ? 'Complies with PCMC Field Remediation Standards.' : 'Requires municipal supervisor verification.',
              qualityGrade: verified ? 'A Verified' : 'B Review Required'
            },
            limitations: RESOLUTION_LIMITATION_DISCLAIMER,
            provenance: {
              engineVersion: RESOLUTION_CONTRACT_VERSION,
              evaluatedAt: new Date().toISOString(),
              model: 'qwen/qwen3.8-27b'
            },
            durationMs: Date.now() - startTime,
            timestamp: new Date().toISOString()
          };
        }
      } catch (err) {
        console.warn('[ResolutionVerificationService] Vision API evaluation error:', err.message);
      }
    }

    // 4. Safe Honest Fallback when Vision Model is Unavailable
    // NEVER synthesize fake scores! Queue for municipal supervisor manual review.
    return {
      contractVersion: RESOLUTION_CONTRACT_VERSION,
      success: true,
      verified: false,
      status: 'MANUAL_REVIEW_REQUIRED',
      reason: 'AI_VISION_UNAVAILABLE',
      explanation: 'Automated computer vision comparison service is temporarily unreachable. Both photos have been securely preserved and routed to the municipal supervisor for manual visual verification.',
      locationMatchScore: null,
      remediationScore: null,
      overallConfidence: 0.0,
      antiFraudStatus: 'AWAITING_SUPERVISOR_AUDIT',
      model: 'CivicLens-ManualReviewQueue',
      forensicReport: {
        locationAuthenticityVerdict: 'AWAITING_MANUAL_REVIEW',
        remediationStatus: 'PENDING_SUPERVISOR_CONFIRMATION',
        structuralAlignment: 'Automated vision comparator unavailable; landmark alignment must be confirmed by municipal supervisor.',
        surfaceRemediationFinding: resolutionNotes || 'Remediation claimed by field crew. Pending visual confirmation.',
        municipalCompliance: 'Under audit review.',
        qualityGrade: 'Pending Audit'
      },
      limitations: RESOLUTION_LIMITATION_DISCLAIMER,
      provenance: {
        engineVersion: RESOLUTION_CONTRACT_VERSION,
        evaluatedAt: new Date().toISOString(),
        model: 'CivicLens-ManualReviewQueue'
      },
      durationMs: Date.now() - startTime,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Helper: Initialize resolution record with 48-hour citizen confirmation window
   *
   * @param {Object} params
   * @param {Object} params.resolvedBy - { name, department, role }
   * @param {string} params.resolutionNotes
   * @param {string} params.resolutionImage
   * @param {Object} [params.verificationResult]
   * @returns {Object} Resolution state fields for Complaint update
   */
  createResolutionRecord({
    resolvedBy = { name: 'Field Engineer', department: 'Municipal Works', role: 'authority' },
    resolutionNotes = '',
    resolutionImage = '',
    verificationResult = null
  } = {}) {
    const resolvedAt = new Date();
    const autoCloseDeadline = new Date(resolvedAt.getTime() + AUTO_CLOSE_WINDOW_HOURS * 3600 * 1000);

    return {
      status: 'resolved',
      resolvedAt,
      resolvedBy,
      resolutionNotes,
      resolutionImage,
      autoCloseDeadline,
      citizenConfirmationStatus: 'PENDING_CITIZEN_CONFIRMATION',
      verificationResult: verificationResult || null,
      disputed: false,
      disputeReason: '',
      citizenVerified: false
    };
  }

  /**
   * Helper: Evaluate citizen confirmation or dispute within the 48-hour window
   *
   * @param {Object} params
   * @param {string} params.action - 'CONFIRM' or 'DISPUTE'
   * @param {number} [params.rating] - 1 to 5 star rating
   * @param {string} [params.feedback]
   * @param {string} [params.disputeReason]
   * @param {string} [params.disputeImage]
   * @param {Date} [params.currentTime]
   * @returns {Object} Updated complaint status mutation
   */
  evaluateCitizenFeedback({
    action = 'CONFIRM',
    rating = 5,
    feedback = '',
    disputeReason = 'Defect remains unremediated on-site.',
    disputeImage = '',
    currentTime = new Date()
  } = {}) {
    if (action === 'DISPUTE') {
      return {
        status: 'in_progress',
        disputed: true,
        disputeReason: disputeReason || 'Citizen reported issue was not resolved properly.',
        disputeImage: disputeImage || '',
        citizenVerified: false,
        citizenConfirmationStatus: 'DISPUTED_BY_CITIZEN',
        reopenedAt: currentTime,
        resolutionImage: '',
        resolutionNotes: ''
      };
    }

    const clampedRating = Math.max(1, Math.min(5, Number(rating) || 5));
    return {
      status: 'resolved',
      disputed: false,
      citizenVerified: true,
      citizenRating: clampedRating,
      citizenFeedback: feedback || '',
      citizenConfirmationStatus: 'CONFIRMED_BY_CITIZEN',
      confirmedAt: currentTime
    };
  }

  /**
   * Helper: Check whether 48-hour window has expired without dispute
   * @param {Date|string} resolvedAt
   * @param {Date} [currentTime]
   * @returns {boolean} true if 48 hours have elapsed
   */
  checkAutoCloseEligibility(resolvedAt, currentTime = new Date()) {
    if (!resolvedAt) return false;
    const rTime = new Date(resolvedAt).getTime();
    if (isNaN(rTime)) return false;
    const elapsedHours = (currentTime.getTime() - rTime) / (1000 * 3600);
    return elapsedHours >= AUTO_CLOSE_WINDOW_HOURS;
  }
}

export const resolutionVerificationService = new ResolutionVerificationService();
export default resolutionVerificationService;
