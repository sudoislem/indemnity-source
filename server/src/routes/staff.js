import { Router } from 'express';
import { noteSchema, refuseSchema, resolveSchema } from '../schemas.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import {
  addClaimNote,
  getClaimClusters,
  getClaimDetail,
  getDashboard,
  getMapGeoJson,
  listStaffClaims,
  refuseClaim,
  resolveClaim
} from '../services/claims.js';

const router = Router();

router.use(authenticate(), requireRole('employee', 'super_admin'));

router.get('/claims', asyncHandler(async (req, res) => {
  res.json(await listStaffClaims(req.query));
}));

router.get('/claims/:claimId/clusters', asyncHandler(async (req, res) => {
  res.json(await getClaimClusters(req.params.claimId, req.user));
}));

router.get('/claims/:claimId', asyncHandler(async (req, res) => {
  res.json({ claim: await getClaimDetail(req.params.claimId, req.user) });
}));

router.post('/claims/:claimId/resolve', validate(resolveSchema), asyncHandler(async (req, res) => {
  const claim = await resolveClaim({
    claimId: req.params.claimId,
    user: req.user,
    input: req.body,
    req
  });
  res.json({ claim });
}));

router.post('/claims/:claimId/refuse', validate(refuseSchema), asyncHandler(async (req, res) => {
  const claim = await refuseClaim({
    claimId: req.params.claimId,
    user: req.user,
    input: req.body,
    req
  });
  res.json({ claim });
}));

router.post('/claims/:claimId/notes', validate(noteSchema), asyncHandler(async (req, res) => {
  const claim = await addClaimNote({
    claimId: req.params.claimId,
    user: req.user,
    input: req.body,
    req
  });
  res.json({ claim });
}));

router.get('/map', asyncHandler(async (req, res) => {
  res.json(await getMapGeoJson());
}));

router.get('/dashboard', asyncHandler(async (req, res) => {
  res.json(await getDashboard());
}));

export default router;
