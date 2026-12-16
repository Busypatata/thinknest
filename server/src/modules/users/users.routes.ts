import { Router } from 'express';
import { changeEmailSchema, changePasswordSchema, deleteAccountSchema, preferencesSchema, profileSchema } from '@thinknest/shared';
import { optionalAuth, requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { authLimiter, writeLimiter } from '../../middleware/limits';
import { upload } from '../../utils/storage';
import * as c from './users.controller';

export const userRoutes = Router();
userRoutes.patch('/users/me', requireAuth, validate(profileSchema), c.update);
userRoutes.post('/users/me/avatar', requireAuth, writeLimiter, upload, c.avatar);
userRoutes.patch('/users/me/password', requireAuth, authLimiter, validate(changePasswordSchema), c.password);
userRoutes.patch('/users/me/email', requireAuth, authLimiter, validate(changeEmailSchema), c.email);
userRoutes.patch('/users/me/preferences', requireAuth, validate(preferencesSchema), c.preferences);
userRoutes.delete('/users/me', requireAuth, authLimiter, validate(deleteAccountSchema), c.remove);
userRoutes.get('/users/:username', optionalAuth, c.profile);
