import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import * as c from './notifications.controller';

export const notificationRoutes = Router();
notificationRoutes.use('/notifications', requireAuth);
notificationRoutes.get('/notifications', c.list);
notificationRoutes.patch('/notifications/read-all', c.readAll);
notificationRoutes.patch('/notifications/:id/read', c.read);
