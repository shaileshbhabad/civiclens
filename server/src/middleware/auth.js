import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { getValidatedJwtSecret } from '../config/jwt.js';

/**
 * JWT Authentication Middleware for CivicLens (Fail-Closed Architecture)
 * Verifies Bearer token, enforces live database account existence and active status,
 * synchronizes canonical role from database, and fails closed if database is unavailable.
 */
export const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Authorization header missing.'
    });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
    return res.status(401).json({
      success: false,
      error: 'Invalid authorization format. Expected: Bearer <token>'
    });
  }

  const token = parts[1];
  let decoded;
  try {
    const jwtSecret = getValidatedJwtSecret();
    decoded = jwt.verify(token, jwtSecret);
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired authorization token.',
      details: err.message
    });
  }

  // Fail-closed database connectivity verification
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      error: 'Authentication service unavailable. Database connection offline.'
    });
  }

  // Account identifier validation
  const userId = decoded.id || decoded._id;
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(401).json({
      success: false,
      error: 'Authentication failed. Token contains missing or invalid account identifier.'
    });
  }

  // Fail-closed database account verification
  let user;
  try {
    user = await User.findById(userId).select('name email role department zone isActive');
  } catch (dbErr) {
    console.error('[authenticateToken] Database lookup error:', dbErr.message);
    return res.status(503).json({
      success: false,
      error: 'Authentication service temporarily unavailable. Database lookup failed.'
    });
  }

  // Reject missing / deleted accounts
  if (!user) {
    return res.status(401).json({
      success: false,
      error: 'Account not found. Authorization revoked.'
    });
  }

  // Reject deactivated accounts
  if (user.isActive === false) {
    return res.status(403).json({
      success: false,
      error: 'Account is deactivated. Access revoked.'
    });
  }

  // Synchronize canonical role from database (never trust stale JWT role claim)
  req.user = {
    ...decoded,
    id: user._id.toString(),
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role, // Canonical DB role
    department: user.department,
    zone: user.zone,
    isActive: user.isActive
  };

  return next();
};

/**
 * Role-Based Access Control (RBAC) Middleware
 * @param {string[]} allowedRoles
 */
export const requireRole = (allowedRoles = []) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Access denied. Requires one of roles: [${allowedRoles.join(', ')}].`,
        userRole: req.user ? req.user.role : 'unauthenticated'
      });
    }
    next();
  };
};
