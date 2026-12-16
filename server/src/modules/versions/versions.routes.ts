import { Router } from 'express';
import { finalizeSchema, publishSchema } from '@thinknest/shared';
import { optionalAuth, requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as c from './versions.controller';

export const versionRoutes = Router();
versionRoutes.get('/ideas/:id/versions', optionalAuth, c.list);
versionRoutes.get('/ideas/:id/versions/compare', optionalAuth, c.compare);
versionRoutes.get('/ideas/:id/versions/:versionId', optionalAuth, c.get);
versionRoutes.post('/ideas/:id/versions', requireAuth, validate(publishSchema), c.publish);
versionRoutes.post('/ideas/:id/finalize', requireAuth, validate(finalizeSchema), c.finalize);
versionRoutes.get('/ideas/:id/proposal', optionalAuth, c.proposal);
versionRoutes.get('/ideas/:id/proposal.pdf', optionalAuth, c.pdf);
