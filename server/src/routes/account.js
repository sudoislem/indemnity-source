import { Router } from 'express';
import { changePasswordSchema, profileUpdateSchema } from '../schemas.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import {
  changeOwnPassword,
  deleteOwnAccount,
  disableOwnAccount,
  getOwnAccount,
  updateOwnAccount
} from '../services/accountProfile.js';

const router = Router();

router.use(authenticate());

router.get('/', asyncHandler(async (req, res) => {
  res.json({ profile: getOwnAccount(req) });
}));

router.patch('/', validate(profileUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await updateOwnAccount({ req, input: req.body }));
}));

router.post('/password', authLimiter, validate(changePasswordSchema), asyncHandler(async (req, res) => {
  res.json(await changeOwnPassword({ req, input: req.body }));
}));

router.post('/disable', asyncHandler(async (req, res) => {
  res.json(await disableOwnAccount({ req }));
}));

router.delete('/', asyncHandler(async (req, res) => {
  res.json(await deleteOwnAccount({ req }));
}));

export default router;
