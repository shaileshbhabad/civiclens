import express from 'express';
import {
  login,
  getAuthorities,
  createAuthority,
  updateAuthority,
  deleteAuthority
} from '../controllers/authController.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

// Public Login Endpoint protected by Auth Rate Limiter (Brute-Force Defense)
router.post('/login', authLimiter, login);

// Officer Roster Query (Accessible to Authenticated Officers & Admins)
router.get('/authorities', authenticateToken, requireRole(['admin', 'authority']), getAuthorities);

// Administrative Officer Management (Strictly Admin Role Required)
router.post('/authorities', authenticateToken, requireRole(['admin']), createAuthority);
router.put('/authorities/:id', authenticateToken, requireRole(['admin']), updateAuthority);
router.delete('/authorities/:id', authenticateToken, requireRole(['admin']), deleteAuthority);

export default router;
