import path from 'path';
import express, { Router } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { errorHandler } from './middleware/errors';
import { AppError } from './utils/http';
import { authRoutes } from './modules/auth/auth.routes';
import { userRoutes } from './modules/users/users.routes';
import { ideaRoutes } from './modules/ideas/ideas.routes';
import { memberRoutes } from './modules/members/members.routes';
import { commentRoutes } from './modules/comments/comments.routes';
import { suggestionRoutes } from './modules/suggestions/suggestions.routes';
import { featureRoutes } from './modules/features/features.routes';
import { versionRoutes } from './modules/versions/versions.routes';
import { notificationRoutes } from './modules/notifications/notifications.routes';
import { bookmarkRoutes } from './modules/bookmarks/bookmarks.routes';
import { searchRoutes } from './modules/search/search.routes';
import { reportRoutes } from './modules/reports/reports.routes';
import { attachmentRoutes } from './modules/attachments/attachments.routes';

export const app = express();
app.set('trust proxy', env.trustProxy);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: '200kb' }));
app.use(cookieParser());
app.use('/uploads/public', express.static(path.resolve(env.uploadDir, 'public')));

const api = Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
api.get('/health', (_req, res) => { res.json({ success: true, message: 'ThinkNest API is running' }); });
const routers = [authRoutes, userRoutes, ideaRoutes, memberRoutes, commentRoutes, suggestionRoutes, featureRoutes, versionRoutes, notificationRoutes, bookmarkRoutes, searchRoutes, reportRoutes, attachmentRoutes];
for (const router of routers) {
  // Reject malformed ids before they reach the database.
  for (const name of ['id', 'userId']) router.param(name, (_req, _res, next, value) => next(UUID.test(value) ? undefined : new AppError(404, 'Resource not found')));
  api.use(router);
}
app.use('/api/v1', api);
app.use((_req, _res, next) => next(new AppError(404, 'Endpoint not found')));
app.use(errorHandler);
