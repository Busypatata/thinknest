import { Router } from 'express';
import { suggestionSchema, suggestionStatusSchema } from '@thinknest/shared';
import { optionalAuth, requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { writeLimiter } from '../../middleware/limits';
import * as c from './suggestions.controller';

export const suggestionRoutes = Router();
suggestionRoutes.get('/ideas/:id/suggestions', optionalAuth, c.list);
suggestionRoutes.post('/ideas/:id/suggestions', requireAuth, writeLimiter, validate(suggestionSchema), c.create);
suggestionRoutes.patch('/suggestions/:id', requireAuth, validate(suggestionSchema), c.edit);
suggestionRoutes.patch('/suggestions/:id/status', requireAuth, validate(suggestionStatusSchema), c.status);
suggestionRoutes.delete('/suggestions/:id', requireAuth, c.remove);
