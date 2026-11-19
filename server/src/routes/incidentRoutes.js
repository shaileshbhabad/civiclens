import express from 'express';
import {
  getIncidents,
  getIncidentById,
  updateIncidentStatus,
  upvoteIncident
} from '../controllers/incidentController.js';
import { serverCache } from '../config/cache.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { endorsementLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

// 15-second cache for public and admin incident queues
router.get('/', serverCache.middleware(15000), getIncidents);
router.get('/:id', getIncidentById);

// Protected Status updates (Requires JWT Auth & Officer Role)
router.put('/:id/status', authenticateToken, requireRole(['admin', 'authority']), (req, res, next) => {
  serverCache.invalidateAll();
  updateIncidentStatus(req, res, next);
});

// Public Citizen Endorsement ("+1 Me Too") protected by endorsementLimiter
router.post('/:id/upvote', endorsementLimiter, (req, res, next) => {
  serverCache.invalidateAll();
  upvoteIncident(req, res, next);
});
router.put('/:id/upvote', endorsementLimiter, (req, res, next) => {
  serverCache.invalidateAll();
  upvoteIncident(req, res, next);
});

export default router;
