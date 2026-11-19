import mongoose from 'mongoose';

const complaintSchema = new mongoose.Schema(
  {
    trackingId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true
    },
    // Private citizen reporting credential hash for dispute & rating authorization
    // Excluded from default queries and public tracking API responses
    citizenSecretHash: {
      type: String,
      default: null,
      select: false
    },
    description: {
      type: String,
      required: true,
      trim: true
    },
    imageUrl: {
      type: String,
      default: ''
    },
    category: {
      type: String,
      enum: ['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak', 'other'],
      default: 'pothole',
      index: true
    },
    // Phase 2B Canonical Taxonomy & Multimodal Evidence Integration
    subcategoryId: {
      type: String,
      enum: [
        'ROAD-POTH', 'ROAD-SURF', 'ROAD-FOOT', 'ROAD-MANH',
        'SANI-GARB', 'SANI-OVRF', 'SANI-DUMP', 'SANI-DEAD',
        'DRAIN-BLCK', 'DRAIN-OVRF', 'DRAIN-SEWG', 'DRAIN-COVR',
        'WATR-LEAK', 'WATR-SCAR', 'WATR-CONT', 'WATR-PTAP',
        'ELEC-DARK', 'ELEC-WIRE', 'ELEC-POLE', 'ELEC-SPRK',
        'PUBL-PROP', 'PUBL-TREE', 'PUBL-STRU', 'PUBL-SIGN',
        'UNKN-GENR'
      ],
      default: 'UNKN-GENR',
      index: true
    },
    secondarySubcategories: {
      type: [String],
      default: []
    },
    decisionState: {
      type: String,
      enum: [
        'CONFIRMED',
        'MACRO_AGREEMENT_UNRESOLVED',
        'PROVISIONAL',
        'CONFLICTING',
        'INSUFFICIENT_EVIDENCE',
        'UNSUPPORTED_CATEGORY',
        'MANUAL_REVIEW_REQUIRED'
      ],
      default: 'MANUAL_REVIEW_REQUIRED',
      index: true
    },
    rawModelConfidence: {
      type: Number,
      default: null
    },
    calibratedProbability: {
      type: Number,
      default: null
    },
    candidateDepartment: {
      type: String,
      default: 'Central Triage Desk'
    },
    assignedDepartment: {
      type: String,
      default: 'Central Triage Desk'
    },
    routingStatus: {
      type: String,
      default: 'UNVERIFIED_DEFAULT'
    },
    evidence: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    severity: {
      type: String,
      enum: ['critical', 'high', 'medium', 'low', null],
      default: null,
      index: true
    },
    urgency: {
      type: String,
      enum: ['immediate', 'within_24h', 'within_3d', 'routine', null],
      default: null
    },
    status: {
      type: String,
      enum: ['submitted', 'analysing', 'verified', 'assigned', 'in_progress', 'resolved', 'rejected'],
      default: 'submitted',
      index: true
    },
    rejectionReason: {
      type: String,
      default: ''
    },
    source: {
      type: String,
      default: 'community_qr'
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true
      }
    },
    address: {
      type: String,
      required: true,
      trim: true
    },
    ward: {
      type: String,
      default: 'PCMC Ward 12'
    },
    zone: {
      type: String,
      default: 'Zone A (PCMC)'
    },
    landmark: {
      type: String,
      default: ''
    },
    ai_analysis: {
      category: String,
      severity: String,
      urgency: String,
      confidence: { type: Number, default: null },
      imageValid: { type: Boolean, default: true },
      defectDetected: { type: Boolean, default: true },
      reviewFlag: { type: Boolean, default: false },
      reviewReason: { type: String, default: '' },
      analysisStatus: { type: String, default: 'ANALYSIS_SUCCESS' },
      imageAnalyzed: { type: Boolean, default: true },
      visualFeatures: { type: [String], default: [] },
      visualHazardScore: { type: Number, default: null },
      legacyScoreExplanation: { type: String, default: null },
      hazardDetected: { type: Boolean, default: null },
      hazardType: { type: String, default: null },
      hazardEvidence: { type: [String], default: [] },
      hazardAssessmentStatus: { type: String, default: 'UNASSESSED' },
      urgencyContext: { type: Object, default: null },
      candidateDepartment: { type: String, default: 'Central Triage Desk' },
      assignedDepartment: { type: String, default: 'Central Triage Desk' },
      routingStatus: { type: String, default: 'UNVERIFIED_DEFAULT' },
      isJurisdictionVerified: { type: Boolean, default: false },
      priorityScore: { type: Number, default: null },
      priorityFactors: {
        type: mongoose.Schema.Types.Mixed,
        default: null
      },
      diagnostic: { type: Object, default: null },
      matchedZone: { type: String, default: '' },
      modelUsed: { type: String, default: 'qwen/qwen3.8-27b' },
      explanation: String,
      localModel: { type: Object, default: null }
    },
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null,
      index: true
    },
    // Cluster merging fields
    isMerged: {
      type: Boolean,
      default: false
    },
    mergeReason: {
      type: String,
      default: ''
    },
    mergedReportsCount: {
      type: Number,
      default: 1
    },
    // Resolution Tracking fields
    resolutionNotes: {
      type: String,
      default: ''
    },
    resolutionImage: {
      type: String,
      default: ''
    },
    resolvedAt: {
      type: Date,
      default: null
    },
    resolvedBy: {
      name: { type: String, default: '' },
      department: { type: String, default: '' },
      role: { type: String, default: '' }
    },
    // Citizen Dispute & Anti-Fake Resolution fields
    disputed: {
      type: Boolean,
      default: false
    },
    disputeReason: {
      type: String,
      default: ''
    },
    disputeImage: {
      type: String,
      default: ''
    },
    reopenedCount: {
      type: Number,
      default: 0
    },
    reopenedAt: {
      type: Date,
      default: null
    },
    citizenVerified: {
      type: Boolean,
      default: false
    },
    citizenRating: {
      type: Number,
      default: 0
    },
    citizenFeedback: {
      type: String,
      default: ''
    },
    // Community Endorsement (+1 Me Too) Audit Trail without ticket merging
    communityEndorsements: [
      {
        endorsedAt: { type: Date, default: Date.now },
        source: { type: String, default: 'web_citizen' },
        clientIpHash: { type: String, default: null },
        notes: { type: String, default: '' }
      }
    ],
    // Phase 2C Decoupled Hazard Model & Dedicated Safety Indicator
    hazardModel: {
      hazardCategory: { type: String, default: 'UNKN-GENR' },
      hazardDetected: { type: Boolean, default: null },
      hazardSeverity: { type: String, default: 'UNASSESSED' },
      hazardEvidenceStatus: { type: String, default: 'UNASSESSED' },
      safetyEscalationRequired: { type: Boolean, default: null },
      isSafetyCriticalAcuteHazard: { type: Boolean, default: null },
      isSafetyFloorApplied: { type: Boolean, default: false },
      rationale: { type: String, default: null }
    },
    // Phase 2C Physical Severity (Strictly null when unassessed)
    physicalSeverity: {
      contractVersion: { type: String, default: '2.3.4' },
      score: { type: Number, default: null },
      status: { type: String, default: 'UNAVAILABLE' },
      derivedLegacySeverity: { type: String, default: null },
      estimatedInterval: {
        min: { type: Number, default: null },
        max: { type: Number, default: null }
      },
      breakdown: {
        type: mongoose.Schema.Types.Mixed,
        default: null
      },
      provenance: {
        type: mongoose.Schema.Types.Mixed,
        default: null
      }
    },
    // Phase 2C Operational Priority (Strictly null when factors incomplete)
    operationalPriority: {
      contractVersion: { type: String, default: '2.3.4' },
      score: { type: Number, default: null },
      baseScore: { type: Number, default: null },
      status: { type: String, default: 'UNAVAILABLE_INCOMPLETE_FACTORS' },
      breakdown: {
        type: mongoose.Schema.Types.Mixed,
        default: null
      },
      hazardGovernance: {
        type: mongoose.Schema.Types.Mixed,
        default: null
      },
      dispatchGating: {
        type: mongoose.Schema.Types.Mixed,
        default: null
      },
      responseTarget: {
        type: mongoose.Schema.Types.Mixed,
        default: null
      },
      provenance: {
        type: mongoose.Schema.Types.Mixed,
        default: null
      }
    },
    // Phase 2D Municipal Routing Metadata
    routing: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    // Phase 2E Duplicate Intelligence
    duplicateIntelligence: {
      isCandidateDuplicate: { type: Boolean, default: false },
      matchStatus: { type: String, default: 'DISTINCT_INCIDENT' },
      candidateMasterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint', default: null },
      compositeScore: { type: Number, default: null },
      distanceMeters: { type: Number, default: null },
      deltaHours: { type: Number, default: null },
      factors: { type: mongoose.Schema.Types.Mixed, default: null }
    },
    // Phase 2F Resolution Audit & 48-Hour Lifecycle
    resolutionAudit: {
      autoCloseDeadline: { type: Date, default: null },
      citizenConfirmationStatus: {
        type: String,
        enum: ['UNRESOLVED', 'PENDING_CITIZEN_CONFIRMATION', 'CONFIRMED_BY_CITIZEN', 'DISPUTED_BY_CITIZEN', 'AUTO_CLOSED_UNVERIFIED'],
        default: 'UNRESOLVED'
      },
      verificationResult: { type: mongoose.Schema.Types.Mixed, default: null },
      confirmedAt: { type: Date, default: null }
    },
    // Cross-Cutting Review Flags & Notification Tracking
    reviewFlags: {
      requiresHumanReview: { type: Boolean, default: null },
      reviewReason: { type: String, default: '' },
      notificationTracking: {
        status: { type: String, default: 'NOT_ATTEMPTED' },
        recipientType: { type: String, default: 'UNCONFIGURED' },
        recipientId: { type: String, default: null },
        dispatchedAt: { type: Date, default: null },
        failureReason: { type: String, default: null }
      }
    }
  },
  {
    timestamps: true
  }
);

complaintSchema.index({ location: '2dsphere' });
complaintSchema.index({ status: 1, createdAt: -1 });
complaintSchema.index({ ward: 1, status: 1 });
complaintSchema.index({ category: 1, severity: 1 });
complaintSchema.index({ subcategoryId: 1, decisionState: 1 });

complaintSchema.virtual('derivedSubcategory').get(function () {
  if (this.subcategoryId && this.subcategoryId !== 'UNKN-GENR') {
    return this.subcategoryId;
  }
  const legacyMap = {
    pothole: 'ROAD-POTH',
    garbage: 'SANI-GARB',
    drainage: 'DRAIN-BLCK',
    streetlight: 'ELEC-DARK',
    water_leak: 'WATR-LEAK',
    other: 'UNKN-GENR'
  };
  return legacyMap[this.category] || 'UNKN-GENR';
});

// Single Canonical Source of Truth read-only projection
complaintSchema.virtual('reviewFlags.safetyEscalationRequired').get(function () {
  return this.hazardModel?.safetyEscalationRequired ?? null;
});

export const Complaint = mongoose.model('Complaint', complaintSchema);
