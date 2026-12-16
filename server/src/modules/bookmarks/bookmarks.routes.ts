import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import * as c from './bookmarks.controller';

export const bookmarkRoutes = Router();
bookmarkRoutes.get('/bookmarks', requireAuth, c.list);
bookmarkRoutes.post('/ideas/:id/bookmark', requireAuth, c.add);
bookmarkRoutes.delete('/ideas/:id/bookmark', requireAuth, c.remove);
