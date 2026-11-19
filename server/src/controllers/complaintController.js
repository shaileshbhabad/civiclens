import crypto from 'crypto';
import { Complaint } from '../models/Complaint.js';
import { Incident } from '../models/Incident.js';
import { groqService, CATEGORY_DEPARTMENT_MAP } from '../services/groqService.js';
import { findDuplicateIncident } from '../services/hotspotService.js';
import { resolutionVerificationService } from '../services/resolutionVerificationService.js';
import { duplicateDetectionService } from '../services/duplicates/duplicateDetectionService.js';

// Helper to generate unique tracking ID
const generateTrackingId = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let randomPart = '';
  for (let i = 0; i < 4; i++) {
    randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `CL-${year}${month}${day}-${randomPart}`;
};

/**
 * Constant-time comparison for citizen reporting secret hash
 */
const verifyCitizenSecret = (providedSecret, storedHash) => {
  if (!providedSecret || typeof providedSecret !== 'string' || !storedHash) return false;
  try {
    const computed = crypto.createHash('sha256').update(providedSecret.trim()).digest('hex');
    if (computed.length !== storedHash.length) return false;
    return crypto.timingSafeEqual(Buffer.from(computed, 'utf-8'), Buffer.from(storedHash, 'utf-8'));
  } catch {
    return false;
  }
};

/**
 * Submit a new complaint
 */
export const createComplaint = async (req, res) => {
  try {
    const {
      description,
      imageUrl,
      category = 'pothole',
      address = 'Dr. D. Y. Patil College Campus, Sant Tukaram Nagar, Pimpri, Pune 411018',
      ward = 'Ward 20 (Sant Tukaram Nagar / Pimpri)',
      zone = 'Zone B (Pimpri Central)',
      coordinates = [73.8159, 18.6231], // [lng, lat] DY Patil Pimpri 411018
      landmark = 'Sant Tukaram Nagar',
      source = 'community_qr'
    } = req.body;

    if (!description || description.trim().length < 5) {
      return res.status(400).json({ error: 'Description must be at least 5 characters long.' });
    }

    // Input & Payload Validation
    if (!Array.isArray(coordinates) || coordinates.length < 2 || isNaN(coordinates[0]) || isNaN(coordinates[1])) {
      return res.status(400).json({ error: 'Valid geographic coordinates [longitude, latitude] are required.' });
    }

    const lng = Number(coordinates[0]);
    const lat = Number(coordinates[1]);

    if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
      return res.status(400).json({ error: 'Coordinates are out of physical geographic range [-180 to 180, -90 to 90].' });
    }

    if (imageUrl && typeof imageUrl === 'string' && imageUrl.startsWith('data:image/')) {
      const isBase64Valid = /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(imageUrl);
      if (!isBase64Valid) {
        return res.status(400).json({ error: 'Invalid image format. Allowed formats: JPEG, PNG, WEBP.' });
      }
      // Check maximum payload length (approx 14MB base64 string = ~10MB binary)
      if (imageUrl.length > 14 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image size exceeds maximum limit of 10MB.' });
      }
    }

    const trackingId = generateTrackingId();
    const citizenSecret = crypto.randomBytes(16).toString('hex');
    const citizenSecretHash = crypto.createHash('sha256').update(citizenSecret).digest('hex');

    // Multimodal AI Analysis (Real Vision Image Inspection + Spatial Priority)
    const aiResult = await groqService.analyzeReport(description, category, address, imageUrl, [lng, lat]);

    // Phase 2E: Candidate Duplicate Detection (Multi-Factor & Anti-Merge Safeguards)
    let activeCandidates = [];
    try {
      activeCandidates = await Complaint.find({
        status: { $nin: ['rejected', 'resolved'] }
      })
        .sort({ createdAt: -1 })
        .limit(50);
    } catch (err) {
      console.warn('[createComplaint] Failed to query active candidates for duplicate detection:', err.message);
    }

    const duplicateMatchResult = duplicateDetectionService.findBestCandidateMatch(
      {
        coordinates: [lng, lat],
        subcategoryId: aiResult.subcategoryId || 'UNKN-GENR',
        canonicalMacroCategory: aiResult.canonicalMacroCategory || 'CAT-UNKN',
        category: aiResult.category || category,
        visualFeatures: aiResult.visualFeatures || [],
        createdAt: new Date()
      },
      activeCandidates
    );

    const duplicateIntelligenceData = duplicateMatchResult.matchFound
      ? {
          isCandidateDuplicate: duplicateMatchResult.bestMatch.evaluation.isCandidateDuplicate,
          matchStatus: duplicateMatchResult.bestMatch.evaluation.matchStatus,
          candidateMasterId: duplicateMatchResult.bestMatch.existing?._id || null,
          compositeScore: duplicateMatchResult.bestMatch.evaluation.compositeScore,
          distanceMeters: duplicateMatchResult.bestMatch.evaluation.distanceMeters,
          deltaHours: duplicateMatchResult.bestMatch.evaluation.deltaHours,
          factors: duplicateMatchResult.bestMatch.evaluation.factors
        }
      : {
          isCandidateDuplicate: false,
          matchStatus: 'DISTINCT_INCIDENT',
          candidateMasterId: null,
          compositeScore: null,
          distanceMeters: null,
          deltaHours: null,
          factors: null
        };

    const isAutoConsolidate = Boolean(
      duplicateMatchResult.matchFound &&
      duplicateMatchResult.bestMatch?.evaluation?.autoConsolidationEligible
    );

    // Check for existing active report with similar defect within 150m locality radius (hotspot index)
    const { incident: matchedIncident, distance } = await findDuplicateIncident(
      [lng, lat],
      aiResult.category || category,
      150
    );

    const getDefaultCategoryImage = (cat = 'pothole') => {
      const c = (cat || '').toLowerCase();
      if (c === 'garbage') return '/images/resolutions/garbage_before.jpg';
      if (c === 'drainage' || c === 'water_leak') return '/images/resolutions/drainage_before.jpg';
      if (c === 'pothole') return '/images/resolutions/pothole_before.jpg';
      return '/images/resolutions/drainage_before.jpg';
    };

    // Create the complaint
    // Note: Automatic rejection based solely on LLM confidence threshold is DISABLED.
    // Suspected non-civic submissions enter a human clarification/review workflow.
    const isSuspectedNonCivic =
      aiResult.imageAnalyzed === true &&
      (aiResult.defectDetected === false || aiResult.category === 'none');

    // Determine if human municipal review is flagged
    const reviewFlag = Boolean(
      isSuspectedNonCivic ||
      aiResult.reviewFlag ||
      aiResult.category === 'unknown' ||
      aiResult.category === 'other' ||
      aiResult.severity === null ||
      !aiResult.imageAnalyzed ||
      aiResult.analysisStatus === 'ANALYSIS_HEURISTIC_FALLBACK' ||
      aiResult.analysisStatus === 'ANALYSIS_PARTIAL_TEXT_ONLY' ||
      aiResult.analysisStatus === 'INSUFFICIENT_EVIDENCE' ||
      aiResult.analysisStatus === 'ANALYSIS_FAILED'
    );

    const reviewReason = isSuspectedNonCivic
      ? 'SUSPECTED_NON_CIVIC_SUBMISSION'
      : (aiResult.reviewReason || (reviewFlag ? 'AI analysis requires municipal field review.' : ''));

    // Category resolution:
    // Only adopt category if recognized in supported civic taxonomy; otherwise 'other'
    const supportedCivicCategories = ['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak'];
    let resolvedCat;
    if (aiResult.category && supportedCivicCategories.includes(aiResult.category)) {
      resolvedCat = aiResult.category;
    } else if (category && supportedCivicCategories.includes(category) && !isSuspectedNonCivic) {
      resolvedCat = category;
    } else {
      resolvedCat = 'other';
    }

    // Department routing & jurisdiction dispatch safety gate (Safety Gate Requirement 1):
    // Strictly enforce:
    // - CONFIRMED: Only proceeds to functional department if jurisdiction & department mapping are verified.
    // - PROVISIONAL: Must be marked provisional. NEVER triggers automatic functional dispatch -> Central Triage Desk.
    // - MACRO_AGREEMENT_UNRESOLVED / CONFLICTING / INSUFFICIENT_EVIDENCE / UNSUPPORTED: Central Triage Desk.
    // - Suspected non-civic: Central Triage Desk.
    const candidateDepartment = aiResult.candidateDepartment || 'Central Triage Desk';
    let resolvedDepartment = 'Central Triage Desk';
    let routingStatus = 'UNVERIFIED_DEFAULT';

    if (isSuspectedNonCivic) {
      resolvedDepartment = 'Central Triage Desk';
      routingStatus = 'NON_MUNICIPAL_TRIAGE';
    } else if (aiResult.decisionState === 'CONFIRMED' && aiResult.isJurisdictionVerified) {
      resolvedDepartment = aiResult.assignedDepartment || candidateDepartment;
      routingStatus = 'VERIFIED_MUNICIPAL_DISPATCH';
    } else if (aiResult.decisionState === 'CONFIRMED' && !aiResult.isJurisdictionVerified) {
      resolvedDepartment = 'Central Triage Desk';
      routingStatus = 'UNVERIFIED_JURISDICTION_HOLD';
    } else if (aiResult.decisionState === 'PROVISIONAL') {
      resolvedDepartment = 'Central Triage Desk';
      routingStatus = 'PROVISIONAL_INSPECTION_REQUIRED';
    } else if (aiResult.decisionState === 'MACRO_AGREEMENT_UNRESOLVED') {
      resolvedDepartment = 'Central Triage Desk';
      routingStatus = 'SUB_UNRESOLVED_TRIAGE';
    } else if (aiResult.decisionState === 'CONFLICTING') {
      resolvedDepartment = 'Central Triage Desk';
      routingStatus = 'MODAL_CONFLICT_TRIAGE';
    } else if (aiResult.decisionState === 'INSUFFICIENT_EVIDENCE') {
      resolvedDepartment = 'Central Triage Desk';
      routingStatus = 'INSUFFICIENT_EVIDENCE_HOLD';
    } else if (aiResult.decisionState === 'UNSUPPORTED_CATEGORY') {
      resolvedDepartment = 'Central Triage Desk';
      routingStatus = 'NON_MUNICIPAL_TRIAGE';
    } else {
      resolvedDepartment = 'Central Triage Desk';
      routingStatus = aiResult.routingStatus || 'PROVISIONAL_INSPECTION_REQUIRED';
    }

    const complaint = new Complaint({
      trackingId,
      citizenSecretHash,
      description: description.trim(),
      imageUrl: imageUrl || getDefaultCategoryImage(resolvedCat),
      category: resolvedCat,
      // Phase 2B Canonical Taxonomy & Multimodal Evidence
      subcategoryId: aiResult.subcategoryId || 'UNKN-GENR',
      secondarySubcategories: aiResult.secondarySubcategories || [],
      decisionState: aiResult.decisionState || 'MANUAL_REVIEW_REQUIRED',
      rawModelConfidence: aiResult.rawModelConfidence != null ? aiResult.rawModelConfidence : null,
      calibratedProbability: null, // Strictly null: uncalibrated in Phase 2B
      candidateDepartment,
      assignedDepartment: resolvedDepartment,
      routingStatus,
      evidence: aiResult.evidence || null,
      severity: (aiResult.severity && ['critical', 'high', 'medium', 'low'].includes(aiResult.severity))
        ? aiResult.severity
        : null,
      urgency: (aiResult.urgency && ['immediate', 'within_24h', 'within_3d', 'routine'].includes(aiResult.urgency))
        ? aiResult.urgency
        : null,
      status: 'submitted', // Automatic rejection disabled: all submissions enter submitted state
      source,
      location: {
        type: 'Point',
        coordinates: [lng, lat]
      },
      address,
      ward,
      zone,
      landmark,
      ai_analysis: {
        category: aiResult.category || resolvedCat,
        subcategoryId: aiResult.subcategoryId || 'UNKN-GENR',
        canonicalMacroCategory: aiResult.canonicalMacroCategory || 'CAT-UNKN',
        decisionState: aiResult.decisionState || 'MANUAL_REVIEW_REQUIRED',
        severity: aiResult.severity || null,
        urgency: aiResult.urgency || null,
        confidence: aiResult.confidence != null ? aiResult.confidence : null,
        rawModelConfidence: aiResult.rawModelConfidence != null ? aiResult.rawModelConfidence : null,
        calibratedProbability: null,
        contradictionDetected: Boolean(aiResult.contradictionDetected),
        contradictionDetails: aiResult.contradictionDetails || null,
        imageValid: aiResult.imageValid !== false,
        defectDetected: !isSuspectedNonCivic,
        reviewFlag,
        reviewReason,
        analysisStatus: aiResult.analysisStatus || (aiResult.imageAnalyzed ? 'ANALYSIS_SUCCESS' : 'ANALYSIS_PARTIAL_TEXT_ONLY'),
        imageAnalyzed: Boolean(aiResult.imageAnalyzed),
        visualFeatures: aiResult.visualFeatures || (isSuspectedNonCivic ? ['Surface intact', 'No visible damage'] : ['Civic defect inspection completed']),
        visualHazardScore: aiResult.visualHazardScore != null ? aiResult.visualHazardScore : null,
        legacyScoreExplanation: aiResult.legacyScoreExplanation || null,
        hazardDetected: aiResult.hazardDetected != null ? aiResult.hazardDetected : null,
        hazardType: aiResult.hazardType || null,
        hazardEvidence: aiResult.hazardEvidence || [],
        hazardAssessmentStatus: aiResult.hazardAssessmentStatus || 'UNASSESSED',
        candidateDepartment,
        assignedDepartment: resolvedDepartment,
        routingStatus,
        isJurisdictionVerified: Boolean(aiResult.isJurisdictionVerified),
        urgencyContext: aiResult.urgencyContext || null,
        priorityScore: aiResult.priorityScore != null ? aiResult.priorityScore : null,
        priorityFactors: aiResult.priorityFactors || null,
        diagnostic: aiResult.diagnostic || null,
        matchedZone: aiResult.matchedZone || '',
        modelUsed: aiResult.modelUsed || 'smart_heuristic_engine',
        explanation: aiResult.explanation || (reviewFlag ? 'Queued for municipal field review.' : 'Verified issue via GPS coordinates.'),
        localModel: aiResult.localModel || null
      },
      // Phase 2C Decoupled Hazard Model & Dedicated Safety Indicator
      hazardModel: aiResult.hazardModel || {
        hazardCategory: aiResult.subcategoryId || 'UNKN-GENR',
        hazardDetected: null,
        hazardSeverity: 'UNASSESSED',
        hazardEvidenceStatus: 'UNASSESSED',
        safetyEscalationRequired: null,
        isSafetyCriticalAcuteHazard: null,
        isSafetyFloorApplied: false,
        rationale: null
      },
      // Phase 2C Physical Severity
      physicalSeverity: aiResult.physicalSeverity || null,
      // Phase 2C Operational Priority
      operationalPriority: aiResult.operationalPriority || null,
      // Phase 2D Municipal Routing Metadata
      routing: aiResult.routing || null,
      // Phase 2E Duplicate Intelligence
      duplicateIntelligence: duplicateIntelligenceData,
      // Phase 2F Resolution Audit
      resolutionAudit: {
        autoCloseDeadline: null,
        citizenConfirmationStatus: 'UNRESOLVED',
        verificationResult: null,
        confirmedAt: null
      }
    });

    await complaint.save();

    // Safety & Audit Integrity: PREVENT automatic merging of citizen complaints.
    // Every complaint remains an independent citizen ticket (isMerged: false, mergedReportsCount: 1)
    // with its own tracking ID, independent verification, and dispute window.
    // If a candidate duplicate is detected, link-candidate history is preserved without collapsing tickets.
    complaint.isMerged = false;
    complaint.mergeReason = '';
    complaint.mergedReportsCount = 1;

    if (matchedIncident && duplicateIntelligenceData.isCandidateDuplicate) {
      if (!matchedIncident.linkedComplaints) matchedIncident.linkedComplaints = [];
      matchedIncident.linkedComplaints.push({
        complaintId: complaint._id,
        trackingId: complaint.trackingId,
        linkedAt: new Date(),
        isPrimary: false,
        linkType: duplicateIntelligenceData.matchStatus === 'CONFIRMED_DUPLICATE_CANDIDATE'
          ? 'CANDIDATE_DUPLICATE'
          : 'CORRIDOR_NEIGHBOR'
      });
      await matchedIncident.save();
    }

    const newIncident = new Incident({
      title: `${resolvedCat.toUpperCase()} reported at ${address.split(',')[0]}`,
      category: resolvedCat,
      severity: (aiResult.severity && ['critical', 'high', 'medium', 'low'].includes(aiResult.severity))
        ? aiResult.severity
        : null,
      urgency: (aiResult.urgency && ['immediate', 'within_24h', 'within_3d', 'routine'].includes(aiResult.urgency))
        ? aiResult.urgency
        : null,
      priorityScore: aiResult.priorityScore != null ? aiResult.priorityScore : null,
      visualFeatures: aiResult.visualFeatures || [],
      defectDetected: !isSuspectedNonCivic,
      matchedZone: aiResult.matchedZone || '',
      priorityFactors: aiResult.priorityFactors || null,
      location: {
        type: 'Point',
        coordinates: [lng, lat]
      },
      address,
      ward,
      zone,
      complaints: [complaint._id],
      reportCount: 1,
      department: resolvedDepartment,
      candidateDepartment,
      routingStatus,
      status: 'open',
      hazardModel: aiResult.hazardModel || null,
      physicalSeverity: aiResult.physicalSeverity || null,
      operationalPriority: aiResult.operationalPriority || null,
      linkedComplaints: [{
        complaintId: complaint._id,
        trackingId: complaint.trackingId,
        linkedAt: new Date(),
        isPrimary: true,
        linkType: 'PRIMARY'
      }]
    });

    await newIncident.save();
    complaint.incidentId = newIncident._id;
    await complaint.save();

    return res.status(201).json({
      success: true,
      trackingId,
      citizenSecret,
      complaint
    });
  } catch (error) {
    console.error('[createComplaint] Error:', error);
    return res.status(500).json({ error: error.message || 'Failed to submit complaint.' });
  }
};

/**
 * Get complaint by tracking ID
 */
export const getComplaintByTrackingId = async (req, res) => {
  try {
    const { trackingId } = req.params;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const trimmed = (trackingId || '').trim();
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(trimmed);

    const complaint = await Complaint.findOne({
      $or: [
        { trackingId: trimmed.toUpperCase() },
        ...(isObjectId ? [{ _id: trimmed }] : [])
      ]
    }).populate('incidentId');

    if (!complaint) {
      return res.status(404).json({ error: `Complaint not found with ID ${trackingId}` });
    }

    // Public Privacy Hygiene: Scrub internal administrative recipientId unless caller is authenticated officer
    const complaintObj = complaint.toObject ? complaint.toObject() : { ...complaint };
    if (complaintObj.reviewFlags?.notificationTracking?.recipientId) {
      complaintObj.reviewFlags = {
        ...complaintObj.reviewFlags,
        notificationTracking: {
          ...complaintObj.reviewFlags.notificationTracking,
          recipientId: '[REDACTED_PUBLIC_VIEW]'
        }
      };
    }

    return res.json({ success: true, complaint: complaintObj });
  } catch (error) {
    console.error('[getComplaintByTrackingId] Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * Get all complaints with filters
 */
export const getAllComplaints = async (req, res) => {
  try {
    const { status, category, severity, search, limit = 50, skip = 0 } = req.query;
    const filter = {};

    if (status && status !== 'all') {
      if (status === 'in_progress') {
        filter.status = { $in: ['assigned', 'in_progress', 'verified'] };
      } else {
        filter.status = status;
      }
    }

    if (category && category !== 'all') {
      filter.category = category;
    }

    if (severity && severity !== 'all') {
      filter.severity = severity;
    }

    if (search && search.trim()) {
      const q = search.trim();
      // ReDoS Defense: Escape regex special characters so user input is treated as literal search
      const safeQ = q.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
      filter.$or = [
        { trackingId: { $regex: safeQ, $options: 'i' } },
        { description: { $regex: safeQ, $options: 'i' } },
        { address: { $regex: safeQ, $options: 'i' } }
      ];
    }

    const complaints = await Complaint.find(filter)
      .sort({ createdAt: -1 })
      .skip(Number(skip))
      .limit(Number(limit))
      .populate('incidentId');

    const total = await Complaint.countDocuments(filter);

    return res.json({ success: true, count: complaints.length, total, complaints });
  } catch (error) {
    console.error('[getAllComplaints] Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * Get recent complaints for citizen dashboard
 */
export const getMyComplaints = async (req, res) => {
  try {
    const complaints = await Complaint.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('incidentId');

    return res.json({ success: true, complaints });
  } catch (error) {
    console.error('[getMyComplaints] Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * RESOLVE a complaint (moves from reported to resolved!)
 */
const getMatchedAfterImage = (category = 'pothole', beforeUrl = '') => {
  // STRICT SOCIAL PURPOSE & DATA INTEGRITY:
  // NEVER use pre-seeded images for custom citizen-submitted complaints!
  // Only match pre-seeded demo complaints where the before photo was already from the pre-seeded catalog.
  if (!beforeUrl || typeof beforeUrl !== 'string' || !beforeUrl.startsWith('/images/resolutions/')) {
    return '';
  }
  const cat = (category || '').toLowerCase();
  if (cat === 'garbage' || beforeUrl.includes('garbage')) {
    return '/images/resolutions/garbage_after.jpg';
  }
  if (cat === 'drainage' || cat === 'water_leak' || beforeUrl.includes('drainage')) {
    return '/images/resolutions/drainage_after.jpg';
  }
  if (cat === 'pothole' || beforeUrl.includes('pothole')) {
    return '/images/resolutions/pothole_after.jpg';
  }
  return '';
};

export const resolveComplaint = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      resolutionNotes = 'Civic issue inspected and resolved at exact geotagged location by PCMC field crew.',
      resolutionImage,
      resolvedBy
    } = req.body;

    // Use authenticated officer identity if present in JWT session; otherwise fallback to request body
    const effectiveResolvedBy = req.user
      ? {
          name: req.user.name || 'Municipal Officer',
          department: req.user.department || 'Roads',
          role: req.user.role || 'authority'
        }
      : (resolvedBy || { name: 'Rajesh Kumar', department: 'Roads', role: 'authority' });

    // Find by _id or trackingId
    const complaint = await Complaint.findOne({
      $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { trackingId: id.toUpperCase() }]
    });

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }

    const matchedAfter = (resolutionImage || getMatchedAfterImage(complaint.category, complaint.imageUrl) || '').trim();

    const resolutionRecord = resolutionVerificationService.createResolutionRecord({
      resolvedBy: effectiveResolvedBy,
      resolutionNotes,
      resolutionImage: matchedAfter
    });

    complaint.status = 'resolved';
    complaint.resolutionNotes = resolutionNotes;
    complaint.resolutionImage = matchedAfter;
    complaint.resolvedAt = resolutionRecord.resolvedAt;
    complaint.resolvedBy = effectiveResolvedBy;
    complaint.resolutionAudit = {
      autoCloseDeadline: resolutionRecord.autoCloseDeadline,
      citizenConfirmationStatus: 'PENDING_CITIZEN_CONFIRMATION',
      verificationResult: null,
      confirmedAt: null
    };
    await complaint.save();

    let adjustedCount = 1;

    // Check if complaint belongs to an incident / merged cluster
    if (complaint.incidentId) {
      // Subsequently adjust ALL merged complaints in this cluster to resolved
      const updateResult = await Complaint.updateMany(
        { incidentId: complaint.incidentId },
        {
          $set: {
            status: 'resolved',
            resolutionNotes,
            resolutionImage: matchedAfter,
            resolvedAt: resolutionRecord.resolvedAt,
            resolvedBy: effectiveResolvedBy,
            'resolutionAudit.autoCloseDeadline': resolutionRecord.autoCloseDeadline,
            'resolutionAudit.citizenConfirmationStatus': 'PENDING_CITIZEN_CONFIRMATION'
          }
        }
      );
      adjustedCount = updateResult.modifiedCount || 1;

      // Update parent Incident to resolved
      await Incident.findByIdAndUpdate(complaint.incidentId, {
        status: 'resolved',
        resolutionNotes,
        resolutionImage: matchedAfter,
        resolvedAt: resolutionRecord.resolvedAt,
        resolvedBy: { name: effectiveResolvedBy.name, department: effectiveResolvedBy.department }
      });
    }

    return res.json({
      success: true,
      message: `Complaint and all ${adjustedCount} merged cluster reports marked as resolved.`,
      adjustedCount,
      complaint
    });
  } catch (error) {
    console.error('[resolveComplaint] Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * General status update (e.g. submitted -> in_progress / assigned / rejected)
 */
export const updateComplaintStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      status,
      note,
      resolutionNotes,
      resolutionImage,
      resolvedBy
    } = req.body;

    const complaint = await Complaint.findOne({
      $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { trackingId: id.toUpperCase() }]
    });

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }

    const effectiveNote = note || resolutionNotes || (status === 'resolved' ? complaint.resolutionNotes : '');

    // If status is NOT resolved (e.g. moved back to in_progress), completely remove resolution proof
    if (status !== 'resolved') {
      complaint.status = status;
      complaint.resolutionImage = '';
      complaint.resolutionNotes = effectiveNote || '';
      complaint.resolvedAt = null;
      complaint.resolvedBy = null;
    } else {
      complaint.status = 'resolved';
      complaint.resolutionImage = (resolutionImage || getMatchedAfterImage(complaint.category, complaint.imageUrl) || '').trim();
      complaint.resolutionNotes = effectiveNote || 'Civic issue inspected and resolved at exact geotagged location by PCMC field crew.';
      complaint.resolvedAt = new Date();
      if (resolvedBy) complaint.resolvedBy = resolvedBy;
      else if (!complaint.resolvedBy?.name) {
        complaint.resolvedBy = { name: 'Shailesh Bhabad', department: 'Roads & Works', role: 'admin' };
      }
    }
    await complaint.save();

    // If attached to an incident, synchronize the whole cluster instantly!
    if (complaint.incidentId) {
      const clusterUpdate = status === 'resolved' ? {
        status: 'resolved',
        resolutionNotes: complaint.resolutionNotes,
        resolutionImage: complaint.resolutionImage,
        resolvedAt: complaint.resolvedAt,
        resolvedBy: complaint.resolvedBy
      } : {
        status,
        resolutionNotes: effectiveNote || '',
        resolutionImage: '',
        resolvedAt: null,
        resolvedBy: null
      };

      await Complaint.updateMany(
        { incidentId: complaint.incidentId },
        { $set: clusterUpdate }
      );

      await Incident.findByIdAndUpdate(complaint.incidentId, {
        status: status === 'verified' || status === 'submitted' ? 'open' : status,
        resolutionNotes: status === 'resolved' ? complaint.resolutionNotes : (effectiveNote || ''),
        resolutionImage: status === 'resolved' ? complaint.resolutionImage : '',
        resolvedAt: status === 'resolved' ? complaint.resolvedAt : null,
        resolvedBy: status === 'resolved' ? { name: complaint.resolvedBy?.name || 'Shailesh Bhabad', department: 'Municipal Administration' } : null
      });
    }

    const updated = await Complaint.findById(complaint._id).populate('incidentId');

    return res.json({
      success: true,
      message: `Status instantly updated to ${status}.`,
      complaint: updated
    });
  } catch (error) {
    console.error('[updateComplaintStatus] Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * Process multilingual voice-to-text transcript using Groq with deterministic fallback
 */
export const processVoiceComplaint = async (req, res) => {
  try {
    const { transcript } = req.body || {};
    const trimmed = (transcript || '').trim();
    if (!trimmed) {
      return res.status(400).json({
        success: false,
        status: 'INSUFFICIENT_EVIDENCE',
        error: 'Transcript is required and cannot be empty.',
        data: {
          originalText: '',
          translatedEnglish: '',
          category: null,
          confidence: null,
          isClassified: false
        }
      });
    }
    const result = await groqService.processVoiceTranscript(trimmed);
    return res.json({ success: true, data: result });
  } catch (error) {
    console.error('[processVoiceComplaint] Error:', error);
    return res.status(500).json({
      success: false,
      status: 'VOICE_PROCESSING_ERROR',
      error: error.message || 'Failed to process voice transcript.',
      data: {
        originalText: req.body?.transcript || '',
        translatedEnglish: req.body?.transcript || '',
        category: null,
        confidence: null,
        isClassified: false
      }
    });
  }
};

/**
 * Citizen Dispute & Re-open Issue (Anti-Fake Resolution)
 */
export const reopenComplaint = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      disputeReason = 'Citizen reported that the civic issue was not properly fixed on-site.',
      disputeImage = ''
    } = req.body;

    const complaint = await Complaint.findOne({
      $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { trackingId: id.toUpperCase() }]
    }).select('+citizenSecretHash');

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }

    // Citizen Reporting Credential Authorization:
    // If complaint has a registered citizenSecretHash and the request is not authenticated as an officer (admin/authority),
    // require the matching citizenSecret via 'x-citizen-secret' header or request body.
    const isOfficer = req.user && ['admin', 'authority'].includes(req.user.role);
    if (complaint.citizenSecretHash && !isOfficer) {
      const providedSecret = req.headers['x-citizen-secret'] || req.body?.citizenSecret;
      const isValid = verifyCitizenSecret(providedSecret, complaint.citizenSecretHash);
      if (!isValid) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Valid citizen reporting secret or officer credential required to dispute this complaint.'
        });
      }
    }

    // Safety Invariant: Only resolved complaints can be disputed or re-opened
    if (complaint.status !== 'resolved') {
      return res.status(400).json({
        success: false,
        error: `Only resolved complaints can be disputed or re-opened. Current status: ${complaint.status}`
      });
    }

    // Safety Invariant: Check 48-hour citizen dispute window
    if (complaint.resolvedAt && resolutionVerificationService.checkAutoCloseEligibility(complaint.resolvedAt)) {
      return res.status(400).json({
        success: false,
        error: 'Dispute window expired. Complaints resolved more than 48 hours ago cannot be re-opened via standard citizen workflow.'
      });
    }

    const nextReopenCount = (complaint.reopenedCount || 0) + 1;

    complaint.status = 'in_progress';
    complaint.resolutionImage = '';
    complaint.resolutionNotes = '';
    complaint.resolvedAt = null;
    complaint.resolvedBy = null;
    complaint.disputed = true;
    complaint.disputeReason = disputeReason;
    if (disputeImage) complaint.disputeImage = disputeImage;
    complaint.reopenedCount = nextReopenCount;
    complaint.reopenedAt = new Date();
    complaint.citizenVerified = false;
    complaint.severity = 'critical';
    complaint.urgency = 'immediate';
    complaint.resolutionAudit = {
      ...(complaint.resolutionAudit || {}),
      citizenConfirmationStatus: 'DISPUTED_BY_CITIZEN'
    };
    await complaint.save();

    if (complaint.incidentId) {
      await Complaint.updateMany(
        { incidentId: complaint.incidentId },
        {
          $set: {
            status: 'in_progress',
            resolutionImage: '',
            resolutionNotes: '',
            resolvedAt: null,
            resolvedBy: null,
            disputed: true,
            disputeReason,
            ...(disputeImage ? { disputeImage } : {}),
            reopenedCount: nextReopenCount,
            reopenedAt: new Date(),
            citizenVerified: false,
            'resolutionAudit.citizenConfirmationStatus': 'DISPUTED_BY_CITIZEN'
          }
        }
      );

      const incident = await Incident.findById(complaint.incidentId);
      if (incident) {
        incident.status = 'in_progress';
        incident.resolutionImage = '';
        incident.resolutionNotes = '';
        incident.resolvedAt = null;
        incident.resolvedBy = null;
        incident.disputed = true;
        incident.disputeReason = disputeReason;
        if (disputeImage) incident.disputeImage = disputeImage;
        incident.reopenedCount = (incident.reopenedCount || 0) + 1;
        incident.reopenedAt = new Date();
        incident.citizenVerified = false;
        incident.severity = 'critical';
        incident.urgency = 'immediate';
        if (incident.priorityScore != null) {
          incident.priorityScore = Math.min(100, incident.priorityScore + 15);
        }
        await incident.save();
      }
    }

    const updated = await Complaint.findById(complaint._id).populate('incidentId');

    return res.json({
      success: true,
      message: 'Complaint re-opened and escalated with +15 Priority Score boost.',
      complaint: updated
    });
  } catch (error) {
    console.error('[reopenComplaint] Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * Citizen Satisfaction Verification & Star Rating on Resolved Issue
 */
export const verifyComplaintResolution = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating = 5, feedback = '' } = req.body;

    const complaint = await Complaint.findOne({
      $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { trackingId: id.toUpperCase() }]
    }).select('+citizenSecretHash');

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }

    // Citizen Reporting Credential Authorization:
    // If complaint has a registered citizenSecretHash and the request is not authenticated as an officer (admin/authority),
    // require the matching citizenSecret via 'x-citizen-secret' header or request body.
    const isOfficer = req.user && ['admin', 'authority'].includes(req.user.role);
    if (complaint.citizenSecretHash && !isOfficer) {
      const providedSecret = req.headers['x-citizen-secret'] || req.body?.citizenSecret;
      const isValid = verifyCitizenSecret(providedSecret, complaint.citizenSecretHash);
      if (!isValid) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Valid citizen reporting secret required to rate this complaint.'
        });
      }
    }

    complaint.citizenVerified = true;
    complaint.citizenRating = Math.min(5, Math.max(1, Number(rating) || 5));
    complaint.citizenFeedback = feedback;
    complaint.disputed = false;
    complaint.resolutionAudit = {
      ...(complaint.resolutionAudit || {}),
      citizenConfirmationStatus: 'CONFIRMED_BY_CITIZEN',
      confirmedAt: new Date()
    };
    await complaint.save();

    if (complaint.incidentId) {
      await Incident.findByIdAndUpdate(complaint.incidentId, {
        citizenVerified: true,
        citizenRating: complaint.citizenRating,
        disputed: false
      });
    }

    const updated = await Complaint.findById(complaint._id).populate('incidentId');
    return res.json({
      success: true,
      message: 'Resolution verified by citizen.',
      complaint: updated
    });
  } catch (error) {
    console.error('[verifyComplaintResolution] Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * Real-time AI Duplicate Detection during complaint submission (Before Upload)
 */
const haversineMeters = (coords1, coords2) => {
  const [lng1, lat1] = coords1;
  const [lng2, lat2] = coords2;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

export const checkDuplicateComplaints = async (req, res) => {
  try {
    const { lat, lng, category, radius = 220 } = req.query;
    const targetLat = parseFloat(lat);
    const targetLng = parseFloat(lng);

    if (isNaN(targetLat) || isNaN(targetLng)) {
      return res.json({ success: true, duplicates: [] });
    }

    const activeComplaints = await Complaint.find({
      status: { $nin: ['rejected', 'resolved'] }
    })
      .populate('incidentId')
      .sort({ createdAt: -1 })
      .limit(100);

    const matches = [];
    const seenIncidents = new Set();

    for (const c of activeComplaints) {
      const coords = c.location?.coordinates;
      if (!coords || coords.length < 2) continue;

      const evalResult = duplicateDetectionService.evaluateCandidatePair(
        {
          coordinates: [targetLng, targetLat],
          category: category && category !== 'all' ? category : undefined,
          createdAt: new Date()
        },
        c
      );

      const dist = evalResult.distanceMeters !== Infinity ? evalResult.distanceMeters : haversineMeters([targetLng, targetLat], coords);
      const cCat = c.ai_analysis?.category || c.category || 'pothole';
      const sameCategory = !category || category === 'all' || cCat === category;

      // Match if candidate duplicate detected, or within radius & same category, OR within 80m regardless of category
      if (evalResult.isCandidateDuplicate || (sameCategory && dist <= Number(radius)) || dist <= 80) {
        const incId = c.incidentId?._id ? String(c.incidentId._id) : String(c._id);
        if (seenIncidents.has(incId)) continue;
        seenIncidents.add(incId);

        matches.push({
          _id: c._id,
          trackingId: c.trackingId,
          incidentId: c.incidentId?._id || c.incidentId,
          category: cCat,
          severity: c.ai_analysis?.severity || c.severity || null,
          status: c.status,
          address: c.address,
          description: c.description,
          imageUrl: c.imageUrl,
          distanceMeters: dist,
          sameCategory,
          reportCount: c.incidentId?.reportCount || c.mergedReportsCount || 1,
          priorityScore: c.incidentId?.priorityScore != null
            ? c.incidentId.priorityScore
            : (c.ai_analysis?.priorityScore != null ? c.ai_analysis.priorityScore : null),
          assignedTo: c.incidentId?.assignedTo?.name || 'PCMC Ward Field Engineer',
          duplicateEvaluation: {
            contractVersion: evalResult.contractVersion,
            compositeScore: evalResult.compositeScore,
            matchStatus: evalResult.matchStatus,
            isCandidateDuplicate: evalResult.isCandidateDuplicate,
            autoConsolidationEligible: evalResult.autoConsolidationEligible,
            factors: evalResult.factors
          }
        });
      }
    }

    matches.sort((a, b) => {
      if (a.sameCategory !== b.sameCategory) return a.sameCategory ? -1 : 1;
      return a.distanceMeters - b.distanceMeters;
    });

    return res.json({
      success: true,
      duplicates: matches.slice(0, 3)
    });
  } catch (error) {
    console.error('[checkDuplicateComplaints] Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * Deep Learning & Computer Vision Forensic Resolution Verification
 */
export const verifyResolutionAI = async (req, res) => {
  try {
    const { id } = req.params;
    const complaint = await Complaint.findOne({
      $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { trackingId: id.toUpperCase() }]
    });

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }

    const {
      beforeImage = complaint.imageUrl,
      afterImage = complaint.resolutionImage,
      category = complaint.category,
      address = complaint.address,
      description = complaint.description,
      resolutionNotes = complaint.resolutionNotes
    } = req.body;

    const result = await resolutionVerificationService.verifyResolution({
      category,
      beforeImage,
      afterImage,
      address,
      description,
      resolutionNotes
    });

    return res.json({
      success: true,
      verification: result
    });
  } catch (error) {
    console.error('[verifyResolutionAI] Error:', error);
    return res.status(500).json({ error: error.message });
  }
};


