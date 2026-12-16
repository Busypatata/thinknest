import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth';
import { writeLimiter } from '../../middleware/limits';
import { upload } from '../../utils/storage';
import * as c from './attachments.controller';

export const attachmentRoutes = Router();
attachmentRoutes.get('/ideas/:id/attachments', optionalAuth, c.list);
attachmentRoutes.post('/ideas/:id/attachments', requireAuth, writeLimiter, upload, c.create);
attachmentRoutes.get('/attachments/:id/download', optionalAuth, c.download);
attachmentRoutes.delete('/attachments/:id', requireAuth, c.remove);
