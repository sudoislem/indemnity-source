import { Router } from 'express';
import { createCitizenSchema, resetEverythingSchema, setAccountPasswordSchema, updateAccountSchema } from '../schemas.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import {
  createAccount,
  deleteAccount,
  listAccounts,
  listAuditLogs,
  setAccountDisabled,
  setAccountPassword,
  triggerAccountPasswordReset,
  updateAccount
} from '../services/staffAccounts.js';
import { resetEverything } from '../services/resetEverything.js';

export const employeesRouter = Router();
export const auditRouter = Router();
export const resetRouter = Router();

employeesRouter.use(authenticate(), requireRole('super_admin'));
auditRouter.use(authenticate(), requireRole('super_admin'));
resetRouter.use(authenticate(), requireRole('super_admin'));

employeesRouter.get('/', asyncHandler(async (req, res) => {
  res.json(await listAccounts('employee', req.query));
}));

employeesRouter.post('/', validate(createCitizenSchema), asyncHandler(async (req, res) => {
  const account = await createAccount({ req, input: req.body, role: 'employee' });
  res.status(201).json({ account });
}));

employeesRouter.patch('/:uid', validate(updateAccountSchema), asyncHandler(async (req, res) => {
  const account = await updateAccount({
    req,
    uid: req.params.uid,
    input: req.body,
    expectedRole: 'employee',
    actionPrefix: 'employee'
  });
  res.json({ account });
}));

employeesRouter.post('/:uid/disable', asyncHandler(async (req, res) => {
  const account = await setAccountDisabled({
    req,
    uid: req.params.uid,
    disabled: true,
    expectedRole: 'employee',
    actionPrefix: 'employee'
  });
  res.json({ account });
}));

employeesRouter.post('/:uid/enable', asyncHandler(async (req, res) => {
  const account = await setAccountDisabled({
    req,
    uid: req.params.uid,
    disabled: false,
    expectedRole: 'employee',
    actionPrefix: 'employee'
  });
  res.json({ account });
}));

employeesRouter.post('/:uid/reset-password', asyncHandler(async (req, res) => {
  res.json(await triggerAccountPasswordReset({
    req,
    uid: req.params.uid,
    expectedRole: 'employee',
    actionPrefix: 'employee'
  }));
}));

employeesRouter.post('/:uid/set-password', validate(setAccountPasswordSchema), asyncHandler(async (req, res) => {
  res.json(await setAccountPassword({
    req,
    uid: req.params.uid,
    expectedRole: 'employee',
    actionPrefix: 'employee',
    password: req.body.password
  }));
}));

employeesRouter.delete('/:uid', asyncHandler(async (req, res) => {
  res.json(await deleteAccount({
    req,
    uid: req.params.uid,
    expectedRole: 'employee',
    actionPrefix: 'employee'
  }));
}));

auditRouter.get('/', asyncHandler(async (req, res) => {
  res.json(await listAuditLogs(req.query));
}));

resetRouter.post('/', validate(resetEverythingSchema), asyncHandler(async (req, res) => {
  res.json(await resetEverything({ req }));
}));
