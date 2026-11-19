/**
 * CivicLens Central JWT Configuration & Secret Validator
 *
 * Rules:
 * 1. Strict requirement for JWT_SECRET environment variable.
 * 2. Minimum length of 32 characters (256-bit entropy equivalent).
 * 3. ZERO hardcoded default or fallback secrets permitted.
 * 4. Fails fast with explicit fatal configuration error if missing or weak.
 */

export const getValidatedJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || typeof secret !== 'string' || !secret.trim()) {
    throw new Error(
      'FATAL CONFIGURATION ERROR: JWT_SECRET environment variable is missing. ' +
      'A cryptographically strong secret of at least 32 characters is required for server startup.'
    );
  }

  const trimmed = secret.trim();
  if (trimmed.length < 32) {
    throw new Error(
      `FATAL CONFIGURATION ERROR: JWT_SECRET is too weak (${trimmed.length} characters). ` +
      'It must be at least 32 characters long to ensure cryptographic security.'
    );
  }

  return trimmed;
};
