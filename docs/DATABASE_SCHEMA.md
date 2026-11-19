# CivicLens Database Schema & Index Specifications

The CivicLens data tier is managed via Mongoose ODM connected to MongoDB Atlas.

---

## 1. Schema Definitions

### 1.1 `Complaint` Collection
Represents individual citizen grievance submissions.

```javascript
{
  trackingId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
  description: { type: String, required: true, trim: true },
  imageUrl: { type: String, default: '' },
  category: { 
    type: String, 
    enum: ['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak', 'other'], 
    default: 'pothole',
    index: true 
  },
  severity: { 
    type: String, 
    enum: ['critical', 'high', 'medium', 'low'], 
    default: 'medium',
    index: true 
  },
  urgency: { 
    type: String, 
    enum: ['immediate', 'within_24h', 'within_3d', 'routine'], 
    default: 'within_24h' 
  },
  status: { 
    type: String, 
    enum: ['submitted', 'analysing', 'verified', 'assigned', 'in_progress', 'resolved', 'rejected'], 
    default: 'submitted',
    index: true 
  },
  rejectionReason: { type: String, default: '' },
  source: { type: String, default: 'community_qr' },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [longitude, latitude]
  },
  address: { type: String, required: true, trim: true },
  ward: { type: String, default: 'PCMC Ward 12' },
  zone: { type: String, default: 'Zone A (PCMC)' },
  landmark: { type: String, default: '' },
  ai_analysis: {
    category: String,
    severity: String,
    urgency: String,
    confidence: { type: Number, default: 0.9 },
    imageValid: { type: Boolean, default: true },
    defectDetected: { type: Boolean, default: true },
    visualFeatures: { type: [String], default: [] },
    visualHazardScore: { type: Number, default: 70 },
    priorityScore: { type: Number, default: 65 },
    priorityFactors: {
      severityWeight: { type: Number, default: 25 },
      locationWeight: { type: Number, default: 20 },
      frequencyWeight: { type: Number, default: 12 },
      impactWeight: { type: Number, default: 5 },
      historyWeight: { type: Number, default: 3 }
    },
    matchedZone: { type: String, default: '' },
    modelUsed: { type: String, default: 'qwen/qwen3.8-27b' },
    explanation: String,
    localModel: { type: Object, default: null }
  },
  incidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', default: null, index: true },
  isMerged: { type: Boolean, default: false },
  mergeReason: { type: String, default: '' },
  mergedReportsCount: { type: Number, default: 1 },
  resolutionNotes: { type: String, default: '' },
  resolutionImage: { type: String, default: '' },
  resolvedAt: { type: Date, default: null },
  resolvedBy: {
    name: { type: String, default: '' },
    department: { type: String, default: '' },
    role: { type: String, default: '' }
  },
  disputed: { type: Boolean, default: false },
  disputeReason: { type: String, default: '' },
  disputeImage: { type: String, default: '' },
  reopenedCount: { type: Number, default: 0 },
  reopenedAt: { type: Date, default: null },
  citizenVerified: { type: Boolean, default: false },
  citizenRating: { type: Number, default: 0 },
  citizenFeedback: { type: String, default: '' },
  createdAt: { type: Date },
  updatedAt: { type: Date }
}
```

### 1.2 `Incident` Collection
Represents consolidated geospatial grievance clusters.

```javascript
{
  title: { type: String, required: true, trim: true },
  category: { 
    type: String, 
    enum: ['pothole', 'garbage', 'drainage', 'streetlight', 'water_leak', 'other'], 
    required: true,
    index: true 
  },
  severity: { 
    type: String, 
    enum: ['critical', 'high', 'medium', 'low'], 
    default: 'medium',
    index: true 
  },
  urgency: { 
    type: String, 
    enum: ['immediate', 'within_24h', 'within_3d', 'routine'], 
    default: 'within_24h' 
  },
  priorityScore: { type: Number, default: 50, index: -1 },
  visualFeatures: { type: [String], default: [] },
  defectDetected: { type: Boolean, default: true },
  matchedZone: { type: String, default: '' },
  priorityFactors: {
    severityWeight: { type: Number, default: 25 },
    locationWeight: { type: Number, default: 20 },
    frequencyWeight: { type: Number, default: 20 },
    impactWeight: { type: Number, default: 15 },
    historyWeight: { type: Number, default: 10 }
  },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [longitude, latitude]
  },
  address: { type: String, required: true },
  ward: { type: String, default: 'PCMC Ward 12' },
  zone: { type: String, default: 'Zone A (PCMC)' },
  complaints: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Complaint' }],
  reportCount: { type: Number, default: 1 },
  department: { type: String, required: true, index: true },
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
  resolutionNotes: { type: String, default: '' },
  resolutionImage: { type: String, default: '' },
  resolvedAt: { type: Date, default: null },
  resolvedBy: {
    name: { type: String, default: '' },
    department: { type: String, default: '' }
  },
  disputed: { type: Boolean, default: false },
  disputeReason: { type: String, default: '' },
  disputeImage: { type: String, default: '' },
  reopenedCount: { type: Number, default: 0 },
  reopenedAt: { type: Date, default: null },
  citizenVerified: { type: Boolean, default: false },
  citizenRating: { type: Number, default: 0 },
  createdAt: { type: Date },
  updatedAt: { type: Date }
}
```

### 1.3 `User` Collection
Represents system administrators and field authority officers.

```javascript
{
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true }, // Bcrypt hash (salt 10)
  role: { type: String, enum: ['admin', 'authority', 'citizen'], default: 'authority' },
  department: { type: String, default: 'Roads & Infrastructure' },
  zone: { type: String, default: 'Zone A (PCMC)' },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date },
  updatedAt: { type: Date }
}
```

---

## 2. Existing Index Inventory & Optimization Opportunities

### Existing Active Indexes

| Collection | Index Key | Index Type | Note / Optimization Finding |
|---|---|---|---|
| `complaints` | `{ trackingId: 1 }` | Unique B-Tree | Primary citizen lookup index |
| `complaints` | `{ location: '2dsphere' }` | Geospatial | Spherical distance index on GeoJSON points |
| `complaints` | `{ status: 1, createdAt: -1 }` | Compound B-Tree | Serves status filtering + chronological sort |
| `complaints` | `{ status: 1 }` | Single-field | **Redundant**: Subsumed by `{ status: 1, createdAt: -1 }` |
| `complaints` | `{ category: 1, severity: 1 }` | Compound B-Tree | Serves category/severity compound filters |
| `complaints` | `{ category: 1 }` | Single-field | **Redundant**: Subsumed by `{ category: 1, severity: 1 }` |
| `complaints` | `{ ward: 1, status: 1 }` | Compound B-Tree | Serves ward admin queries |
| `complaints` | `{ incidentId: 1 }` | Single-field | Serves cluster population |
| `incidents` | `{ location: '2dsphere' }` | Geospatial | Geospatial queries for nearby cluster detection |
| `incidents` | `{ priorityScore: -1, status: 1 }` | Compound B-Tree | Serves authority prioritization queues |
| `incidents` | `{ priorityScore: -1 }` | Single-field | **Redundant**: Subsumed by `{ priorityScore: -1, status: 1 }` |
| `incidents` | `{ department: 1, status: 1 }` | Compound B-Tree | Serves department work queues |
| `incidents` | `{ status: 1, updatedAt: -1 }` | Compound B-Tree | Serves SLA tracking |
| `users` | `{ email: 1 }` | Unique B-Tree | Admin & authority login credential index |
