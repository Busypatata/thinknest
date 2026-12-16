import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

const make = (windowMs: number, limit: number, byUser = false) => rateLimit({
  windowMs, limit, standardHeaders: true, legacyHeaders: false,
  ...(byUser ? { keyGenerator: (req: { user?: { id: string }; ip?: string }) => req.user?.id ?? req.ip ?? '' } : {}),
  message: { success: false, message: 'Too many requests. Please wait a moment and try again.' },
});
export const authLimiter = make(15 * 60_000, env.authLimit);
export const writeLimiter = make(60_000, env.writeLimit, true);
