import { z } from 'zod';

export const STATUSES = ['queued', 'resolved', 'refused'];
export const CATEGORIES = ['orchards_crops', 'livestock', 'structures', 'equipment', 'vehicles', 'other'];
export const ROLES = ['citizen', 'employee', 'super_admin'];

const trimmed = (min, max) => z.string().trim().min(min).max(max);

export function normalizePhone(value) {
  return String(value || '').replace(/[\s.\-()]/g, '');
}

export const phoneSchema = z
  .string()
  .transform(normalizePhone)
  .refine((value) => /^0[567]\d{8}$/.test(value) || /^0[234]\d{7}$/.test(value), {
    message: 'Invalid Algerian phone number'
  });

export const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .regex(/[A-Za-z]/, 'Password needs a letter')
  .regex(/\d/, 'Password needs a number');

const emailSchema = z.string().trim().toLowerCase().email().max(254);
const dateOfBirthSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const wilayaCodeSchema = z.string().regex(/^\d{2}$/);
const communeCodeSchema = z.string().regex(/^\d{2,4}$/);
const captchaSchema = z.string().min(1).max(4096);
const usernameSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9._]{3,24}$/);

export const signUpSchema = z.object({
  firstName: trimmed(2, 60),
  lastName: trimmed(2, 60),
  email: emailSchema,
  phone: phoneSchema,
  dateOfBirth: dateOfBirthSchema,
  password: passwordSchema,
  wilayaCode: wilayaCodeSchema,
  communeCode: communeCodeSchema,
  acceptAdult: z.literal(true),
  acceptTerms: z.literal(true),
  captchaToken: captchaSchema
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  captchaToken: captchaSchema
});

const optionalTrimmed = (min, max) => z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  trimmed(min, max).optional()
);
const optionalEmail = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  emailSchema.optional()
);

export const contactSchema = z.object({
  name: optionalTrimmed(2, 80),
  email: optionalEmail,
  subject: trimmed(3, 120),
  message: trimmed(10, 3000),
  captchaToken: captchaSchema
});

const optionalPhotoIds = z.preprocess((value) => {
  if (typeof value !== 'string' || value.length === 0) {
    return [];
  }
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}, z.array(z.string().max(80)).max(10));

const claimFields = {
  category: z.enum(CATEGORIES),
  description: trimmed(20, 3000),
  wilayaCode: wilayaCodeSchema,
  communeCode: communeCodeSchema,
  lat: z.coerce.number().min(18).max(38),
  lng: z.coerce.number().min(-9).max(12),
  requestedAmount: z.coerce.number().int().min(1000).max(500000000)
};

export const createClaimSchema = z.object(claimFields);

export const updateClaimSchema = z.object({
  ...claimFields,
  removePhotoIds: optionalPhotoIds
});

export const appealSchema = z.object({
  message: trimmed(10, 2000),
  removePhotoIds: optionalPhotoIds
});

export const resolveSchema = z.object({
  note: z.string().trim().max(1000).optional().default('')
});

export const refuseSchema = z.object({
  reason: trimmed(8, 1000)
});

export const noteSchema = z.object({
  text: trimmed(1, 1000),
  visibility: z.enum(['citizen', 'internal'])
});

export const createCitizenSchema = z.object({
  firstName: trimmed(2, 60),
  lastName: trimmed(2, 60),
  email: emailSchema,
  phone: phoneSchema,
  dateOfBirth: dateOfBirthSchema,
  password: passwordSchema,
  wilayaCode: wilayaCodeSchema,
  communeCode: communeCodeSchema,
  username: usernameSchema.optional(),
  captchaToken: z.string().optional()
});

export const updateAccountSchema = z
  .object({
    displayName: z.string().trim().min(2).max(80).optional(),
    username: usernameSchema.optional()
  })
  .refine((value) => value.displayName !== undefined || value.username !== undefined, {
    message: 'No fields to update'
  });

export const profileUpdateSchema = z
  .object({
    firstName: trimmed(2, 60).optional(),
    lastName: trimmed(2, 60).optional(),
    username: usernameSchema.optional(),
    phone: phoneSchema.optional(),
    email: emailSchema.optional()
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'No fields to update'
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema
});

export const setAccountPasswordSchema = z.object({
  password: passwordSchema
});

export const resetEverythingSchema = z.object({
  confirm: z.literal(true)
});

export const claimCodeSchema = z.string().trim().toUpperCase().regex(/^IND-\d{4}-[A-Z0-9]{6}$/);

export function parseClaimFilters(query) {
  const pick = (key) => (typeof query[key] === 'string' && query[key].trim() !== '' ? query[key].trim() : '');
  return {
    search: pick('search'),
    status: STATUSES.includes(pick('status')) ? pick('status') : '',
    category: CATEGORIES.includes(pick('category')) ? pick('category') : '',
    wilayaCode: /^\d{2}$/.test(pick('wilayaCode')) ? pick('wilayaCode') : '',
    dateFrom: /^\d{4}-\d{2}-\d{2}$/.test(pick('dateFrom')) ? pick('dateFrom') : '',
    dateTo: /^\d{4}-\d{2}-\d{2}$/.test(pick('dateTo')) ? pick('dateTo') : ''
  };
}
