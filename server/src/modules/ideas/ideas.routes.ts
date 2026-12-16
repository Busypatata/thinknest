import { Router } from 'express';
import { createIdeaSchema, updateIdeaSchema } from '@thinknest/shared';
import { optionalAuth, requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { writeLimiter } from '../../middleware/limits';
import * as c from './ideas.controller';

export const ideaRoutes = Router();
ideaRoutes.get('/ideas', optionalAuth, c.list);
ideaRoutes.post('/ideas', requireAuth, writeLimiter, validate(createIdeaSchema), c.create);
ideaRoutes.get('/ideas/:id', optionalAuth, c.get);
ideaRoutes.patch('/ideas/:id', requireAuth, validate(updateIdeaSchema), c.update);
ideaRoutes.delete('/ideas/:id', requireAuth, c.remove);
ideaRoutes.post('/ideas/:id/reopen', requireAuth, c.reopen);
ideaRoutes.get('/ideas/:id/activities', optionalAuth, c.activities);
