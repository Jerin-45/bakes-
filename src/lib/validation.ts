const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[\d\s()-]{10,16}$/;

export function validateFullName(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
  return null;
}

export function validateEmail(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Email address is required.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Please enter a valid email address.';
  return null;
}

export function validateMobileNumber(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Mobile number is required.';
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (!PHONE_REGEX.test(trimmed) || digitsOnly.length < 10 || digitsOnly.length > 15) {
    return 'Please enter a valid 10–15 digit mobile number.';
  }
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return 'Password is required.';
  if (value.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

export function validateConfirmPassword(password: string, confirmPassword: string): string | null {
  if (!confirmPassword) return 'Please confirm your password.';
  if (password !== confirmPassword) return 'Passwords do not match.';
  return null;
}

export const ALLOWED_PRODUCT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateProductImageFile(file: File): string | null {
  if (!ALLOWED_PRODUCT_IMAGE_TYPES.includes(file.type)) {
    return `"${file.name}" must be a JPEG, PNG, or WebP image.`;
  }
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return `"${file.name}" exceeds the 5 MB image limit.`;
  }
  return null;
}

export function validateNonNegativeNumber(
  raw: string,
  label: string,
  required = false
): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return required
      ? { value: null, error: `${label} is required.` }
      : { value: null, error: null };
  }
  const num = Number(trimmed);
  if (Number.isNaN(num) || !Number.isFinite(num)) {
    return { value: null, error: `${label} must be a valid number.` };
  }
  if (num < 0) {
    return { value: null, error: `${label} cannot be negative.` };
  }
  return { value: num, error: null };
}

export function validateStockQuantity(raw: string): { value: number; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: 0, error: 'Stock quantity is required.' };
  }
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < 0) {
    return { value: 0, error: 'Stock quantity must be a whole number (0 or greater).' };
  }
  return { value: num, error: null };
}
