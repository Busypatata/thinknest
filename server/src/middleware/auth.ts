import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { verifyAccess } from '../modules/auth/tokens';
import { AppError } from '../utils/http';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { user?: { id: string; sessionId: string } } }
}

const authenticate = (required: boolean): RequestHandler => (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next(required ? new AppError(401, 'Please log in to continue') : undefined);
  verifyAccess(header.slice(7)).then((auth) => {
    if (!auth) return next(new AppError(401, 'Your session has expired'));
    req.user = { id: auth.userId, sessionId: auth.sessionId };
    next();
  }).catch(next);
};
export const requireAuth = authenticate(true);
export const optionalAuth = authenticate(false);

/** Cookie-authenticated endpoints: require a custom header (forces CORS preflight) and a matching origin. */
export const csrfGuard: RequestHandler = (req, _res, next) => {
  const origin = req.headers.origin;
  if (req.headers['x-requested-with'] !== 'thinknest' || (origin && origin !== env.clientUrl)) return next(new AppError(403, 'Request blocked'));
  next();
};
