import { Router } from 'express';
import { forgotSchema, loginSchema, registerSchema, resetSchema } from '@thinknest/shared';
import { validate } from '../../middleware/validate';
import { requireAuth, csrfGuard } from '../../middleware/auth';
import { authLimiter } from '../../middleware/limits';
import * as c from './auth.controller';

export const authRoutes = Router();
authRoutes.post('/auth/register', authLimiter, validate(registerSchema), c.register);
authRoutes.post('/auth/login', authLimiter, validate(loginSchema), c.login);
authRoutes.post('/auth/refresh', csrfGuard, c.refresh);
authRoutes.post('/auth/logout', csrfGuard, c.logout);
authRoutes.get('/auth/me', requireAuth, c.me);
authRoutes.post('/auth/forgot-password', authLimiter, validate(forgotSchema), c.forgot);
authRoutes.get('/auth/reset-password/:token', authLimiter, c.checkReset);
authRoutes.post('/auth/reset-password', authLimiter, validate(resetSchema), c.reset);
authRoutes.post('/auth/verify-email', authLimiter, c.verifyEmail);
