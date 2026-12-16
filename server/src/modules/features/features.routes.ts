import { Router } from 'express';
import { featureSchema, updateFeatureSchema } from '@thinknest/shared';
import { optionalAuth, requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { writeLimiter } from '../../middleware/limits';
import * as c from './features.controller';

export const featureRoutes = Router();
featureRoutes.get('/ideas/:id/features', optionalAuth, c.list);
featureRoutes.post('/ideas/:id/features', requireAuth, writeLimiter, validate(featureSchema), c.create);
featureRoutes.patch('/features/:id', requireAuth, validate(updateFeatureSchema), c.update);
featureRoutes.delete('/features/:id', requireAuth, c.remove);
featureRoutes.post('/features/:id/vote', requireAuth, writeLimiter, c.vote);
featureRoutes.delete('/features/:id/vote', requireAuth, writeLimiter, c.unvote);
