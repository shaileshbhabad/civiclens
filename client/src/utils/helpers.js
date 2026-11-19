/**
 * CivicLens Utility Helpers
 */

/**
 * Generate a unique tracking ID in the format: CL-YYYYMMDD-XXXX
 */
export const generateTrackingId = () => {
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
 * Format ISO date string into human-readable date & time
 */
export const formatDate = (dateString, options = {}) => {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;

  const defaultOptions = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...options
  };

  return new Intl.DateTimeFormat('en-IN', defaultOptions).format(date);
};

/**
 * Get Tailwind badge styling classes based on complaint / incident status
 */
export const getStatusColor = (status) => {
  const normalized = (status || '').toLowerCase();
  switch (normalized) {
    case 'submitted':
      return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800';
    case 'analysing':
      return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800';
    case 'verified':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800';
    case 'open':
      return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800';
    case 'assigned':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
    case 'in_progress':
      return 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800';
    case 'resolved':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
    case 'rejected':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
};

/**
 * Get Tailwind badge styling classes based on issue severity
 */
export const getSeverityColor = (severity) => {
  const normalized = (severity || '').toLowerCase();
  switch (normalized) {
    case 'critical':
      return 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800';
    case 'high':
      return 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800';
    case 'medium':
      return 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
    case 'low':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
};

/**
 * Get Tailwind badge styling classes based on urgency level
 */
export const getUrgencyColor = (urgency) => {
  const normalized = (urgency || '').toLowerCase();
  switch (normalized) {
    case 'immediate':
      return 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800';
    case 'within_24h':
      return 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
    case 'within_3d':
      return 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800';
    case 'routine':
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
};

/**
 * Get the recommended Lucide icon name for a civic issue category
 */
export const getCategoryIcon = (category) => {
  const normalized = (category || '').toLowerCase();
  switch (normalized) {
    case 'pothole':
      return 'AlertTriangle';
    case 'garbage':
      return 'Trash2';
    case 'drainage':
      return 'Waves';
    case 'streetlight':
      return 'Lightbulb';
    case 'water_leak':
      return 'Droplets';
    case 'other':
    default:
      return 'HelpCircle';
  }
};

/**
 * Get user-friendly display label for categories
 */
export const getCategoryLabel = (category, lang = null) => {
  const isMr = lang === 'mr' || (typeof window !== 'undefined' && localStorage.getItem('civiclens_lang') === 'mr');
  const normalized = (category || '').toLowerCase();
  if (isMr) {
    switch (normalized) {
      case 'pothole':
        return 'रस्त्यावरील खड्डा';
      case 'garbage':
        return 'कचरा / घनकचरा';
      case 'drainage':
        return 'ड्रेनेज / सांडपाणी';
      case 'streetlight':
        return 'पथदिवे व विद्युत';
      case 'water_leak':
        return 'पाणी गळती';
      case 'other':
        return 'इतर नागरी समस्या';
      default:
        return capitalize(normalized.replace(/_/g, ' '));
    }
  }
  switch (normalized) {
    case 'pothole':
      return 'Pothole';
    case 'garbage':
      return 'Garbage / Waste';
    case 'drainage':
      return 'Drainage / Sewage';
    case 'streetlight':
      return 'Streetlight';
    case 'water_leak':
      return 'Water Leakage';
    case 'other':
      return 'Other Civic Issue';
    default:
      return capitalize(normalized.replace(/_/g, ' '));
  }
};

/**
 * Get user-friendly display label for complaint and incident statuses
 */
export const getStatusLabel = (status, lang = null) => {
  const isMr = lang === 'mr' || (typeof window !== 'undefined' && localStorage.getItem('civiclens_lang') === 'mr');
  const normalized = (status || '').toLowerCase();
  if (isMr) {
    switch (normalized) {
      case 'submitted':
        return 'नोंदणी झाली';
      case 'analysing':
        return 'एआय विश्लेषण';
      case 'verified':
        return 'पडताळणी पूर्ण';
      case 'open':
        return 'सक्रिय';
      case 'assigned':
        return 'अधिकारी नियुक्त';
      case 'in_progress':
        return 'काम सुरू आहे';
      case 'resolved':
        return 'निवारण झाले';
      case 'rejected':
        return 'नाकारले';
      default:
        return capitalize(normalized.replace(/_/g, ' '));
    }
  }
  switch (normalized) {
    case 'submitted':
      return 'Submitted';
    case 'analysing':
      return 'AI Analysing';
    case 'verified':
      return 'Verified';
    case 'open':
      return 'Open';
    case 'assigned':
      return 'Assigned';
    case 'in_progress':
      return 'In Progress';
    case 'resolved':
      return 'Resolved';
    case 'rejected':
      return 'Rejected';
    default:
      return capitalize(normalized.replace(/_/g, ' '));
  }
};

/**
 * Get user-friendly display label for incident severity
 */
export const getSeverityLabel = (severity, lang = null) => {
  const isMr = lang === 'mr' || (typeof window !== 'undefined' && localStorage.getItem('civiclens_lang') === 'mr');
  const normalized = (severity || '').toLowerCase();
  if (isMr) {
    switch (normalized) {
      case 'critical':
        return 'अतिगंभीर';
      case 'high':
        return 'उच्च';
      case 'medium':
        return 'मध्यम';
      case 'low':
        return 'कमी';
      default:
        return capitalize(normalized);
    }
  }
  return capitalize(normalized);
};

/**
 * Capitalize first letter of string
 */
export const capitalize = (str) => {
  if (!str || typeof str !== 'string') return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
};

export const SUPPORTED_PHASE_2C_CONTRACT_VERSION = '2.3.4';
export const SUPPORTED_PHASE_2C_STATUSES = Object.freeze([
  'CALCULATED',
  'UNAVAILABLE_INCOMPLETE_FACTORS',
  'UNAVAILABLE'
]);

/**
 * Check if a complaint or incident record has verified Phase 2C operational priority provenance.
 * A record has valid Phase 2C provenance if and only if:
 * 1. It contains an operationalPriority object (directly or on populated incidentId).
 * 2. contractVersion strictly matches SUPPORTED_PHASE_2C_CONTRACT_VERSION ('2.3.4').
 * 3. status is one of the explicitly supported Phase 2C statuses (CALCULATED, UNAVAILABLE_INCOMPLETE_FACTORS, UNAVAILABLE).
 *
 * Any unsupported versions, missing versions, or unknown statuses fail verification (return false).
 *
 * @param {Object} record - Complaint or Incident object
 * @returns {boolean} true if verified Phase 2C provenance is present
 */
export const hasPhase2CProvenance = (record) => {
  if (!record || typeof record !== 'object') return false;
  const op = record.operationalPriority || record.incidentId?.operationalPriority;
  if (!op || typeof op !== 'object') return false;

  const version = op.contractVersion;
  const status = op.status;

  const hasValidVersion = version === SUPPORTED_PHASE_2C_CONTRACT_VERSION;
  const hasValidStatus = typeof status === 'string' && SUPPORTED_PHASE_2C_STATUSES.includes(status);

  return Boolean(hasValidVersion && hasValidStatus);
};

/**
 * Check if a record is a legacy historical record with non-null assessment values
 * that lack verified Phase 2C operational priority provenance.
 *
 * @param {Object} record - Complaint or Incident object
 * @returns {boolean} true if record has legacy estimates
 */
export const isLegacyRecord = (record) => {
  if (!record || typeof record !== 'object') return false;
  if (hasPhase2CProvenance(record)) return false;

  const priorityScore = record.priorityScore != null
    ? record.priorityScore
    : (record.incidentId?.priorityScore != null
        ? record.incidentId.priorityScore
        : record.ai_analysis?.priorityScore);

  const severity = record.severity || record.incidentId?.severity || record.ai_analysis?.severity;
  const urgency = record.urgency || record.incidentId?.urgency || record.ai_analysis?.urgency;
  const priorityFactors = record.priorityFactors || record.incidentId?.priorityFactors || record.ai_analysis?.priorityFactors;

  return priorityScore != null || Boolean(severity) || Boolean(urgency) || Boolean(priorityFactors);
};

/**
 * Determine the 4-state provenance classification for a complaint or incident record.
 * Returns:
 * - 'PHASE_2C_CALCULATED': Verified modern Phase 2C evaluation with computed priority score.
 * - 'PHASE_2C_UNAVAILABLE': Verified modern Phase 2C evaluation awaiting incomplete field factors.
 * - 'LEGACY_UNVERIFIED': Historical record containing non-null values without Phase 2C provenance.
 * - 'UNASSESSED': Unassessed record with no values and no Phase 2C evaluation.
 *
 * @param {Object} record - Complaint or Incident object
 * @returns {string} Provenance classification
 */
export const getProvenanceStatus = (record) => {
  if (!record || typeof record !== 'object') return 'MISSING';
  if (hasPhase2CProvenance(record)) {
    const op = record.operationalPriority || record.incidentId?.operationalPriority;
    return op.status === 'CALCULATED' ? 'PHASE_2C_CALCULATED' : 'PHASE_2C_UNAVAILABLE';
  }
  if (isLegacyRecord(record)) {
    return 'LEGACY_UNVERIFIED';
  }
  return 'UNASSESSED';
};

/**
 * Determine the assessment type of a record:
 * - 'FIELD_VERIFIED': Authenticated by authorized municipal field-inspection provenance.
 * - 'LEGACY_ESTIMATE': Historical record lacking Phase 2C provenance.
 * - 'AI_SUPPORTED_ESTIMATE': Modern AI-supported ordinal visual estimate.
 * - 'UNASSESSED': No severity or priority assessment.
 *
 * Trust-Boundary Invariant (Stage 4E.3 Fail-Closed Protection):
 * In the current application, no trusted municipal field-inspection audit record or inspection
 * workflow exists in backend models, schemas, or controllers. Therefore, getAssessmentType()
 * fails closed: it will NEVER return 'FIELD_VERIFIED' based merely on synthetic string labels
 * (e.g., physicalSeverity.provenance.assessmentType === 'FIELD_VERIFIED'), arbitrary frontend flags,
 * or AI-generated attributes.
 *
 * Specifically, NONE of the following may produce FIELD_VERIFIED:
 * - physicalSeverity.provenance.assessmentType === 'FIELD_VERIFIED' (untrusted string label)
 * - record.citizenVerified === true (citizen satisfaction feedback / rating)
 * - record.status === 'verified' (complaint intake lifecycle / system validation)
 * - AI classification agreement (decisionState === 'CONFIRMED' / isJurisdictionVerified)
 * - Automated dual-image resolution verification (remediationStatus === 'VERIFIED_REMEDIATED')
 * - Officer resolution submission without field inspection audit (resolvedBy / resolutionNotes)
 * - hazardEvidenceStatus === 'FIELD_CONFIRMED' alone (hazard confirmation kept separate)
 *
 * @param {Object} record - Complaint or Incident object
 * @returns {'FIELD_VERIFIED'|'LEGACY_ESTIMATE'|'AI_SUPPORTED_ESTIMATE'|'UNASSESSED'}
 */
export const getAssessmentType = (record) => {
  if (!record || typeof record !== 'object') return 'UNASSESSED';

  // Fail-Closed Trust Boundary:
  // No authentic field-inspection provenance schema exists in the current system.
  // Until an authenticated municipal inspection event and inspector credential contract
  // is established, no record can be classified as FIELD_VERIFIED.

  if (isLegacyRecord(record)) {
    return 'LEGACY_ESTIMATE';
  }

  const hasScoreOrSeverity = (
    record.severity != null ||
    record.ai_analysis?.severity != null ||
    record.priorityScore != null ||
    record.ai_analysis?.priorityScore != null ||
    record.physicalSeverity?.score != null
  );

  if (hasScoreOrSeverity) {
    return 'AI_SUPPORTED_ESTIMATE';
  }

  return 'UNASSESSED';
};

/**
 * Get human-friendly label for assessment type badge
 *
 * @param {string} assessmentType
 * @param {string|null} lang - 'mr' or 'en'
 * @returns {string}
 */
export const getAssessmentTypeLabel = (assessmentType, lang = null) => {
  const isMr = lang === 'mr' || (typeof window !== 'undefined' && localStorage.getItem('civiclens_lang') === 'mr');
  switch (assessmentType) {
    case 'FIELD_VERIFIED':
      return isMr ? 'फील्ड पडताळणी' : 'Field-Verified';
    case 'LEGACY_ESTIMATE':
      return isMr ? 'लेगसी अंदाज' : 'Legacy Estimate';
    case 'AI_SUPPORTED_ESTIMATE':
      return isMr ? 'एआय अंदाज' : 'AI Estimate';
    case 'UNASSESSED':
    default:
      return isMr ? 'मूल्यांकन नाही' : 'Unassessed';
  }
};
