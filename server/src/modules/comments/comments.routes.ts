import { Router } from 'express';
import { commentSchema, editCommentSchema } from '@thinknest/shared';
import { optionalAuth, requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { writeLimiter } from '../../middleware/limits';
import * as c from './comments.controller';

export const commentRoutes = Router();
commentRoutes.get('/ideas/:id/comments', optionalAuth, c.list);
commentRoutes.post('/ideas/:id/comments', requireAuth, writeLimiter, validate(commentSchema), c.create);
commentRoutes.patch('/comments/:id', requireAuth, validate(editCommentSchema), c.edit);
commentRoutes.delete('/comments/:id', requireAuth, c.remove);
