import { Router } from 'express';
import multer from 'multer';
import { appealSchema, createClaimSchema, updateClaimSchema } from '../schemas.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import {
  appealClaim,
  createClaim,
  getClaimDetail,
  getClaimPhoto,
  listMyClaims,
  updateClaim
} from '../services/claims.js';
import { clearContactNotification, listNotifications, markAllNotificationsRead, markNotificationRead } from '../services/notifications.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 4,
    fileSize: 2 * 1024 * 1024,
    fields: 25,
    fieldSize: 1024 * 1024
  }
});

router.use(authenticate());

router.get('/mine', requireRole('citizen'), asyncHandler(async (req, res) => {
  res.json(await listMyClaims(req.user, req.query));
}));

router.post(
  '/',
  requireRole('citizen'),
  upload.array('photos', 4),
  validate(createClaimSchema),
  asyncHandler(async (req, res) => {
    const claim = await createClaim({ user: req.user, input: req.body, files: req.files, req });
    res.status(201).json({ claim });
  })
);

router.get('/:claimId', asyncHandler(async (req, res) => {
  res.json({ claim: await getClaimDetail(req.params.claimId, req.user) });
}));

router.get('/:claimId/photos/:photoId', asyncHandler(async (req, res) => {
  const { buffer, contentType } = await getClaimPhoto(req.params.claimId, req.params.photoId, req.user);
  res.set('Content-Type', contentType);
  res.set('Cache-Control', 'private, max-age=3600');
  res.set('X-Content-Type-Options', 'nosniff');
  res.send(buffer);
}));

router.put(
  '/:claimId',
  requireRole('citizen'),
  upload.array('photos', 4),
  validate(updateClaimSchema),
  asyncHandler(async (req, res) => {
    const claim = await updateClaim({
      claimId: req.params.claimId,
      user: req.user,
      input: req.body,
      files: req.files,
      req
    });
    res.json({ claim });
  })
);

router.post(
  '/:claimId/appeal',
  requireRole('citizen'),
  upload.array('photos', 4),
  validate(appealSchema),
  asyncHandler(async (req, res) => {
    const claim = await appealClaim({
      claimId: req.params.claimId,
      user: req.user,
      input: req.body,
      files: req.files,
      req
    });
    res.json({ claim });
  })
);

export const notificationsRouter = Router();
notificationsRouter.use(authenticate());
notificationsRouter.get('/', asyncHandler(async (req, res) => {
  res.json(await listNotifications(req.user));
}));
notificationsRouter.patch('/:notificationId/read', asyncHandler(async (req, res) => {
  res.json(await markNotificationRead(req.user, req.params.notificationId));
}));
notificationsRouter.post('/read-all', asyncHandler(async (req, res) => {
  res.json(await markAllNotificationsRead(req.user));
}));
notificationsRouter.post('/:notificationId/responded', requireRole('employee', 'super_admin'), asyncHandler(async (req, res) => {
  res.json(await clearContactNotification(req.user, req.params.notificationId, req));
}));

export default router;
