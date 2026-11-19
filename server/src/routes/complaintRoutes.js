import express from 'express';
import {
  createComplaint,
  getComplaintByTrackingId,
  getAllComplaints,
  getMyComplaints,
  resolveComplaint,
  updateComplaintStatus,
  processVoiceComplaint,
  reopenComplaint,
  verifyComplaintResolution,
  checkDuplicateComplaints,
  verifyResolutionAI
} from '../controllers/complaintController.js';
import { serverCache } from '../config/cache.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import {
  submissionLimiter,
  imageUploadLimiter,
  trackingLimiter,
  disputeLimiter,
  duplicateLimiter
} from '../middleware/rateLimiter.js';

const router = express.Router();

// Helper middleware to clear speed tier cache on any mutation
const invalidateCache = (req, res, next) => {
  serverCache.invalidateAll();
  next();
};

// Public Citizen Endpoints
router.post('/', submissionLimiter, imageUploadLimiter, invalidateCache, createComplaint);
router.post('/voice-process', processVoiceComplaint);
router.get('/nearby-duplicates', duplicateLimiter, checkDuplicateComplaints);
router.get('/', getAllComplaints);
router.get('/my', trackingLimiter, getMyComplaints);
router.get('/:trackingId', trackingLimiter, getComplaintByTrackingId);

// Citizen Dispute & Feedback (Protected by citizen reporting secret or officer JWT, and disputeLimiter)
router.post('/:id/reopen', disputeLimiter, invalidateCache, reopenComplaint);
router.post('/:id/verify-resolution', disputeLimiter, invalidateCache, verifyComplaintResolution);

// Protected Municipal Authority Mutation Endpoints (Requires JWT Auth & Officer Role)
router.put('/:id/resolve', authenticateToken, requireRole(['admin', 'authority']), invalidateCache, resolveComplaint);
router.post('/:id/resolve', authenticateToken, requireRole(['admin', 'authority']), invalidateCache, resolveComplaint);
router.put('/:id/status', authenticateToken, requireRole(['admin', 'authority']), invalidateCache, updateComplaintStatus);
router.post('/:id/verify-resolution-ai', authenticateToken, requireRole(['admin', 'authority']), invalidateCache, verifyResolutionAI);

export default router;
