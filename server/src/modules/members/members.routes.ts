import { Router } from 'express';
import { inviteSchema, roleSchema, transferSchema } from '@thinknest/shared';
import { optionalAuth, requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { writeLimiter } from '../../middleware/limits';
import * as c from './members.controller';

export const memberRoutes = Router();
memberRoutes.get('/ideas/:id/members', optionalAuth, c.list);
memberRoutes.post('/ideas/:id/join', requireAuth, c.join);
memberRoutes.post('/ideas/:id/leave', requireAuth, c.leave);
memberRoutes.patch('/ideas/:id/members/:userId', requireAuth, validate(roleSchema), c.setRole);
memberRoutes.delete('/ideas/:id/members/:userId', requireAuth, c.remove);
memberRoutes.post('/ideas/:id/transfer', requireAuth, validate(transferSchema), c.transfer);
memberRoutes.post('/ideas/:id/invitations', requireAuth, writeLimiter, validate(inviteSchema), c.invite);
memberRoutes.get('/invitations/:token', requireAuth, c.preview);
memberRoutes.post('/invitations/:token/accept', requireAuth, c.accept);
