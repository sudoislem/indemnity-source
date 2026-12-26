import { Router } from 'express';
import { db, FieldValue } from '../firebase.js';
import { claimCodeSchema, contactSchema } from '../schemas.js';
import { contactLimiter } from '../middleware/rateLimit.js';
import { optionalAuthenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { writeAudit } from '../services/audit.js';
import { createCaptcha, verifyCaptcha } from '../services/captcha.js';
import { getPublicStats, getPublicVerification } from '../services/claims.js';

const router = Router();

router.get('/stats', asyncHandler(async (req, res) => {
  res.json(await getPublicStats());
}));

router.get('/captcha', asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(await createCaptcha());
}));

router.get('/verify/:claimCode', asyncHandler(async (req, res) => {
  const parsed = claimCodeSchema.safeParse(req.params.claimCode);
  if (!parsed.success) {
    throw new AppError(400, 'CLAIM_CODE_INVALID', 'Claim code format is not valid');
  }
  res.json(await getPublicVerification(parsed.data));
}));

router.post('/contact', contactLimiter, optionalAuthenticate, validate(contactSchema), asyncHandler(async (req, res) => {
  const input = req.body;
  const user = req.user || null;
  const profile = user?.profile || {};
  const fullName = `${profile.firstName || ''} ${profile.lastName || ''}`.trim();
  const name = user
    ? String(profile.displayName || fullName || profile.username || 'Citizen').trim()
    : input.name;
  const email = user ? String(user.email || profile.email || '').trim().toLowerCase() : input.email;
  const missing = {};
  if (!name) {
    missing.name = 'Name is required';
  }
  if (!email) {
    missing.email = 'Email is required';
  }
  if (Object.keys(missing).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Check the highlighted fields', missing);
  }
  await verifyCaptcha(input.captchaToken);
  const contactRef = db.collection('contactMessages').doc();
  await contactRef.set({
    name,
    email,
    subject: input.subject,
    message: input.message,
    uid: user?.uid || null,
    role: user?.role || 'guest',
    createdAt: FieldValue.serverTimestamp(),
    ip: req.ip || '',
    userAgent: req.get('user-agent') || ''
  });
  const staffSnap = await db.collection('users')
    .where('role', 'in', ['employee', 'super_admin'])
    .get();
  if (!staffSnap.empty) {
    const batch = db.batch();
    staffSnap.forEach((staffDoc) => {
      if (staffDoc.data().disabled === true) {
        return;
      }
      batch.set(db.collection('notifications').doc(), {
        userId: staffDoc.id,
        type: 'contact_message',
        data: {
          name,
          email,
          subject: input.subject,
          message: input.message.slice(0, 300),
          contactId: contactRef.id
        },
        read: false,
        createdAt: FieldValue.serverTimestamp()
      });
    });
    await batch.commit();
  }
  await writeAudit({
    actor: user ? { uid: user.uid, email, role: user.role } : { uid: 'guest', email, role: 'guest' },
    action: 'contact.submitted',
    targetType: 'contact',
    targetLabel: input.subject,
    metadata: { subject: input.subject, authenticated: Boolean(user) },
    ip: req.ip || '',
    userAgent: req.get('user-agent') || ''
  });
  res.status(201).json({ success: true });
}));

export default router;
