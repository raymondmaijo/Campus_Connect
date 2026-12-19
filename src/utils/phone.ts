export interface NormalizedPhone {
  valid: boolean;
  e164: string;
  digits: string;
  display: string;
  error?: string;
}

/**
 * Normalizes a mobile phone number to E.164 format.
 * - Accepts 10-digit Indian mobile numbers (e.g., "9876543210" -> "+919876543210")
 * - Accepts 11-15 digit numbers with optional leading "+" (e.g., "+91 98765 43210")
 */
export function normalizeMobileNumber(raw: string): NormalizedPhone {
  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) {
    return {
      valid: false,
      e164: '',
      digits: '',
      display: '',
      error: 'Mobile phone number is required.',
    };
  }

  if (!/^\+?\d+$/.test(cleaned)) {
    return {
      valid: false,
      e164: '',
      digits: '',
      display: '',
      error: 'Enter a valid mobile number using digits only (optional leading +).',
    };
  }

  const hasPlus = cleaned.startsWith('+');
  const digits = hasPlus ? cleaned.slice(1) : cleaned;

  // Standard 10-digit Indian mobile number
  if (!hasPlus && digits.length === 10) {
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return {
        valid: false,
        e164: '',
        digits,
        display: '',
        error: 'Enter a valid 10-digit Indian mobile number (starting with 6–9) or include country code (e.g., +91).',
      };
    }
    const e164 = `+91${digits}`;
    return {
      valid: true,
      e164,
      digits: `91${digits}`,
      display: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`,
    };
  }

  // Indian 12-digit number with 91 prefix
  if (!hasPlus && digits.length === 12 && digits.startsWith('91')) {
    const local = digits.slice(2);
    return {
      valid: true,
      e164: `+${digits}`,
      digits,
      display: `+91 ${local.slice(0, 5)} ${local.slice(5)}`,
    };
  }

  if (digits.length < 10 || digits.length > 15) {
    return {
      valid: false,
      e164: '',
      digits,
      display: '',
      error: 'Mobile number must be 10 digits (or 10–15 digits with country code like +91).',
    };
  }

  const e164 = `+${digits}`;
  let display = e164;
  if (digits.startsWith('91') && digits.length === 12) {
    display = `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }

  return {
    valid: true,
    e164,
    digits,
    display,
  };
}

/**
 * Masks a phone number while keeping only the country code prefix and last 4 digits visible.
 */
export function maskMobileNumber(phone?: string | null): string {
  if (!phone) return 'Not provided';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  const last4 = digits.slice(-4);
  if (digits.startsWith('91') && digits.length === 12) {
    return `+91 ••••••${last4}`;
  }
  return `••••••${last4}`;
}

/**
 * Builds a safe tel: href containing only an optional leading + and digits.
 */
export function getSafeTelHref(phone?: string | null): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  return `tel:${hasPlus ? '+' : ''}${digits}`;
}
