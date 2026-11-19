/**
 * In-Memory Sliding-Window Rate Limiter for CivicLens
 *
 * Operational Topology & Scope:
 * - Single-process in-memory sliding window using JavaScript Map.
 * - Resolves client IP securely via Express req.ip (backed by app.set('trust proxy', 1) for reverse proxies).
 * - Multi-instance limitation: When scaling horizontally across multiple Node.js worker containers,
 *   rate limit windows are process-local and not shared across instances without an external Redis store.
 * - Server restart limitation: Sliding-window history resets upon process restart.
 * - Memory lifecycle: Automatic garbage collection purges stale entries when map size exceeds 2000 IPs.
 */

export const createRateLimiter = ({
  windowMs = 60 * 1000,
  max = 30,
  message = 'Too many requests, please try again later.'
} = {}) => {
  const requests = new Map(); // ip -> Array of timestamps

  return (req, res, next) => {
    // Test bypass hook (Strictly active only in explicit test environment)
    if (process.env.NODE_ENV === 'test' && req.headers['x-bypass-rate-limit'] === 'true') {
      return next();
    }

    // Use trusted client IP resolved by Express (via trust proxy) or socket remoteAddress
    const ip = req.ip || req.socket?.remoteAddress || req.connection?.remoteAddress || '127.0.0.1';
    const now = Date.now();
    const windowStart = now - windowMs;

    const existingTimestamps = requests.get(ip) || [];
    const validTimestamps = existingTimestamps.filter((t) => t > windowStart);

    if (validTimestamps.length >= max) {
      const retryAfter = Math.ceil(windowMs / 1000);
      res.setHeader('Retry-After', retryAfter);
      return res.status(429).json({
        success: false,
        error: message,
        retryAfterSeconds: retryAfter
      });
    }

    validTimestamps.push(now);
    requests.set(ip, validTimestamps);

    // Garbage collect memory if map grows large
    if (requests.size > 2000) {
      for (const [key, list] of requests.entries()) {
        const filtered = list.filter((t) => t > windowStart);
        if (filtered.length === 0) {
          requests.delete(key);
        } else {
          requests.set(key, filtered);
        }
      }
    }

    next();
  };
};

/**
 * 1. Authentication Limiter: Brute-force defense on administrator and officer login.
 * Limit: 10 attempts per 1 minute per IP.
 */
export const authLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  message: 'Too many authentication attempts. Please wait 1 minute before trying again.'
});

/**
 * 2. Complaint Submission Limiter: Prevents automated citizen report spam.
 * Limit: 20 submissions per 5 minutes per IP.
 */
export const submissionLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 20,
  message: 'Complaint submission rate limit exceeded. Please wait a few minutes before submitting another report.'
});

/**
 * 3. Image Upload Limiter: Prevents memory & bandwidth exhaustion via heavy Base64 image payloads.
 * Limit: 15 image upload operations per 5 minutes per IP.
 */
export const imageUploadLimiter = (req, res, next) => {
  // Only apply image rate limit if a non-empty image is uploaded
  if (req.body?.imageUrl && typeof req.body.imageUrl === 'string' && req.body.imageUrl.startsWith('data:image/')) {
    return _imageLimiter(req, res, next);
  }
  next();
};

const _imageLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 15,
  message: 'Image upload rate limit exceeded. Please wait a few minutes before uploading more defect photos.'
});

/**
 * 4. Public Tracking Limiter: Prevents grievance tracking enumeration and database scraping.
 * Limit: 60 queries per 1 minute per IP.
 */
export const trackingLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 60,
  message: 'Grievance tracking rate limit exceeded. Please wait 1 minute.'
});

/**
 * 5. Dispute & Resolution Rating Limiter: Prevents spamming citizen dispute reopenings or feedback.
 * Limit: 10 dispute/rating submissions per 5 minutes per IP.
 */
export const disputeLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 10,
  message: 'Dispute / resolution verification rate limit exceeded. Please wait a few minutes before retrying.'
});

/**
 * 6. Community Endorsement Limiter: Prevents automated upvote spamming ("+1 Me Too").
 * Limit: 30 endorsements per 5 minutes per IP.
 */
export const endorsementLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 30,
  message: 'Community endorsement rate limit exceeded. Please wait a few minutes before endorsing more grievances.'
});

/**
 * 7. Spatial Duplicate Lookup Limiter: Prevents abuse of real-time 2dsphere duplicate search during form input.
 * Limit: 60 lookups per 1 minute per IP.
 */
export const duplicateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 60,
  message: 'Duplicate lookup rate limit exceeded.'
});
