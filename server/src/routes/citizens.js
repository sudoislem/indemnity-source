import { Router } from 'express';
import { createCitizenSchema, updateAccountSchema } from '../schemas.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import {
  createAccount,
  deleteAccount,
  listAccounts,
  setAccountDisabled,
  setAccountPassword,
  triggerAccountPasswordReset,
  updateAccount
} from '../services/staffAccounts.js';
import { setAccountPasswordSchema } from '../schemas.js';

const router = Router();

router.use(authenticate(), requireRole('employee', 'super_admin'));

router.get('/', asyncHandler(async (req, res) => {
  res.json(await listAccounts('citizen', req.query));
}));

router.post('/', validate(createCitizenSchema), asyncHandler(async (req, res) => {
  const account = await createAccount({ req, input: req.body, role: 'citizen' });
  res.status(201).json({ account });
}));

router.patch('/:uid', validate(updateAccountSchema), asyncHandler(async (req, res) => {
  const account = await updateAccount({
    req,
    uid: req.params.uid,
    input: req.body,
    expectedRole: 'citizen',
    actionPrefix: 'citizen'
  });
  res.json({ account });
}));

router.post('/:uid/disable', asyncHandler(async (req, res) => {
  const account = await setAccountDisabled({
    req,
    uid: req.params.uid,
    disabled: true,
    expectedRole: 'citizen',
    actionPrefix: 'citizen'
  });
  res.json({ account });
}));

router.post('/:uid/enable', asyncHandler(async (req, res) => {
  const account = await setAccountDisabled({
    req,
    uid: req.params.uid,
    disabled: false,
    expectedRole: 'citizen',
    actionPrefix: 'citizen'
  });
  res.json({ account });
}));

router.post('/:uid/reset-password', asyncHandler(async (req, res) => {
  res.json(await triggerAccountPasswordReset({
    req,
    uid: req.params.uid,
    expectedRole: 'citizen',
    actionPrefix: 'citizen'
  }));
}));

router.post('/:uid/set-password', validate(setAccountPasswordSchema), asyncHandler(async (req, res) => {
  res.json(await setAccountPassword({
    req,
    uid: req.params.uid,
    expectedRole: 'citizen',
    actionPrefix: 'citizen',
    password: req.body.password
  }));
}));

router.delete('/:uid', asyncHandler(async (req, res) => {
  res.json(await deleteAccount({
    req,
    uid: req.params.uid,
    expectedRole: 'citizen',
    actionPrefix: 'citizen'
  }));
}));

export default router;
