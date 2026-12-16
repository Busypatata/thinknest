import { Router } from 'express';
import { reportSchema, reportStatusSchema } from '@thinknest/shared';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { writeLimiter } from '../../middleware/limits';
import * as c from './reports.controller';

export const reportRoutes = Router();
reportRoutes.post('/ideas/:id/reports', requireAuth, writeLimiter, validate(reportSchema), c.create);
reportRoutes.get('/ideas/:id/reports', requireAuth, c.list);
reportRoutes.patch('/reports/:id', requireAuth, validate(reportStatusSchema), c.resolve);
