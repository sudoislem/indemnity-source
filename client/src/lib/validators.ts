import type { FieldErrors } from '../types';

export function normalizePhone(value: unknown): string {
  return String(value || '').replace(/[\s.\-()]/g, '');
}

export function isValidAlgerianPhone(value: unknown): boolean {
  const phone = normalizePhone(value);
  return /^0[567]\d{8}$/.test(phone) || /^0[234]\d{7}$/.test(phone);
}

export function isAdultDate(dateString: unknown): boolean {
  if (typeof dateString !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return false;
  }
  const [year, month, day] = dateString.split('-').map(Number);
  const birth = new Date(Date.UTC(year, month - 1, day));
  if (birth.getUTCFullYear() !== year || birth.getUTCMonth() !== month - 1 || birth.getUTCDate() !== day) {
    return false;
  }
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return new Date(Date.UTC(year + 18, month - 1, day)) <= today;
}

export function isEmail(value: unknown): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim());
}

export function isStrongPassword(value: unknown): boolean {
  const text = String(value || '');
  return text.length >= 8 && text.length <= 128 && /[A-Za-z]/.test(text) && /\d/.test(text);
}

export function isValidClaimCode(value: unknown): boolean {
  return /^IND-\d{4}-[A-Z0-9]{6}$/.test(String(value || '').trim().toUpperCase());
}

export function isValidUsername(value: unknown): boolean {
  return /^[a-z0-9._]{3,24}$/.test(String(value || '').trim().toLowerCase());
}

export interface SignUpValues {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  password?: string;
  confirmPassword?: string;
  wilayaCode?: string;
  communeCode?: string;
  captchaToken?: string;
  acceptAdult?: boolean;
  acceptTerms?: boolean;
}

export interface ClaimValues {
  category?: string;
  description?: string;
  wilayaCode?: string;
  communeCode?: string;
  lat?: number | string | null;
  lng?: number | string | null;
  requestedAmount?: number | string;
}

export interface AccountFormValues extends SignUpValues {
  username?: string;
  displayName?: string;
  password?: string;
}

export function validateSignUp(values: SignUpValues): FieldErrors {
  const errors: FieldErrors = {};
  const first = String(values.firstName || '').trim();
  const last = String(values.lastName || '').trim();
  if (first.length < 2 || first.length > 60) {
    errors.firstName = 'firstName';
  }
  if (last.length < 2 || last.length > 60) {
    errors.lastName = 'lastName';
  }
  if (!isEmail(values.email)) {
    errors.email = 'email';
  }
  if (!isValidAlgerianPhone(values.phone)) {
    errors.phone = 'phone';
  }
  if (!isAdultDate(values.dateOfBirth)) {
    errors.dateOfBirth = 'dateOfBirth';
  }
  if (!isStrongPassword(values.password)) {
    errors.password = 'password';
  }
  if (values.password !== values.confirmPassword) {
    errors.confirmPassword = 'confirmPassword';
  }
  if (!values.wilayaCode) {
    errors.wilayaCode = 'wilayaCode';
  }
  if (!values.communeCode) {
    errors.communeCode = 'communeCode';
  }
  if (!values.captchaToken) {
    errors.captchaToken = 'captchaToken';
  }
  if (values.acceptAdult !== true) {
    errors.acceptAdult = 'acceptAdult';
  }
  if (values.acceptTerms !== true) {
    errors.acceptTerms = 'acceptTerms';
  }
  return errors;
}

export function validateClaim(values: ClaimValues): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.category) {
    errors.category = 'category';
  }
  const description = String(values.description || '').trim();
  if (description.length < 20 || description.length > 3000) {
    errors.description = 'description';
  }
  if (!values.wilayaCode) {
    errors.wilayaCode = 'wilayaCode';
  }
  if (!values.communeCode) {
    errors.communeCode = 'communeCode';
  }
  if (values.lat === null || values.lng === null || values.lat === undefined || values.lng === undefined) {
    errors.lat = 'lat';
  }
  const amount = Number(values.requestedAmount);
  if (!Number.isFinite(amount) || amount < 1000 || amount > 500000000) {
    errors.requestedAmount = 'requestedAmount';
  }
  return errors;
}

export function validateAccountForm(values: AccountFormValues, { requirePassword = true }: { requirePassword?: boolean } = {}): FieldErrors {
  const errors = validateSignUp({
    ...values,
    password: values.password || '',
    confirmPassword: values.password || '',
    captchaToken: 'not-needed',
    acceptAdult: true,
    acceptTerms: true
  });
  delete errors.captchaToken;
  if (!requirePassword) {
    delete errors.password;
    delete errors.confirmPassword;
  }
  if (values.username !== undefined && values.username !== '' && !isValidUsername(values.username)) {
    errors.username = 'username';
  }
  if (values.displayName !== undefined && String(values.displayName).trim().length < 2) {
    errors.displayName = 'displayName';
  }
  return errors;
}
