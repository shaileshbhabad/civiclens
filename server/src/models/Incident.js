import mongoose from 'mongoose';

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    category: {
      type: String,
      enum: ['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak', 'other'],
      required: true,
      index: true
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
    priorityScore: {
      type: Number,
      default: null,
      index: -1 // Sorted high to low
    },
    visualFeatures: {
      type: [String],
      default: []
    },
    defectDetected: {
      type: Boolean,
      default: true
    },
    matchedZone: {
      type: String,
      default: ''
    },
    priorityFactors: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    // Phase 2C Severity & Priority Synthesis
    physicalSeverity: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    operationalPriority: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    hazardModel: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    // Phase 2E Duplicate Candidate Links
    linkedComplaints: [
      {
        complaintId: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint' },
        matchedAt: { type: Date, default: Date.now },
        matchStatus: { type: String, default: 'DISTINCT_INCIDENT' },
        score: { type: Number, default: null }
      }
    ],
    // Community Endorsement (+1 Me Too) Audit Trail without ticket merging
    communityEndorsements: [
      {
        endorsedAt: { type: Date, default: Date.now },
        source: { type: String, default: 'web_citizen' },
        clientIpHash: { type: String, default: null },
        trackingId: { type: String, default: null },
        notes: { type: String, default: '' }
      }
    ],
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
      required: true
    },
    ward: {
      type: String,
      default: 'PCMC Ward 12'
    },
    zone: {
      type: String,
      default: 'Zone A (PCMC)'
    },
    complaints: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Complaint'
      }
    ],
    reportCount: {
      type: Number,
      default: 1
    },
    department: {
      type: String,
      required: true,
      index: true
    },
    candidateDepartment: {
      type: String,
      default: 'Central Triage Desk'
    },
    routingStatus: {
      type: String,
      default: 'UNVERIFIED_DEFAULT'
    },
    assignedTo: {
      name: { type: String, default: '' },
      email: { type: String, default: '' },
      department: { type: String, default: '' },
      assignedAt: { type: Date, default: null }
    },
    status: {
      type: String,
      enum: ['open', 'assigned', 'in_progress', 'resolved', 'closed'],
      default: 'open',
      index: true
    },
    // Resolution tracking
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
      department: { type: String, default: '' }
    },
    // Citizen Dispute & Re-open escalation fields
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
    }
  },
  {
    timestamps: true
  }
);

incidentSchema.index({ location: '2dsphere' });
incidentSchema.index({ priorityScore: -1, status: 1 });
incidentSchema.index({ department: 1, status: 1 });
incidentSchema.index({ status: 1, updatedAt: -1 });

export const Incident = mongoose.model('Incident', incidentSchema);
