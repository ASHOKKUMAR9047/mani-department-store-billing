// Official Indian 15-character GSTIN validator
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export interface GstValidationResult {
  isValid: boolean;
  message: string;
}

export function validateGstNumber(gst: string): GstValidationResult {
  const trimmed = gst.trim().toUpperCase();
  if (!trimmed) {
    return { isValid: true, message: 'Optional. 15-character Indian GSTIN format (e.g. 33AAAAA0000A1Z5)' };
  }
  if (trimmed.length !== 15) {
    return {
      isValid: false,
      message: `Must be exactly 15 characters (currently ${trimmed.length}/15).`,
    };
  }
  if (!GSTIN_REGEX.test(trimmed)) {
    return {
      isValid: false,
      message: 'Invalid GSTIN structure. Expected: 2 state digits + 10-char PAN + entity code + Z + check digit (e.g. 33AAAAA0000A1Z5).',
    };
  }
  return { isValid: true, message: '✓ Valid GSTIN format' };
}

