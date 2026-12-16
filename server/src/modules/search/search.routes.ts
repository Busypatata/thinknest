import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth';
import * as c from './search.controller';

export const searchRoutes = Router();
searchRoutes.get('/search', optionalAuth, c.search);
searchRoutes.get('/dashboard', requireAuth, c.dashboard);
searchRoutes.get('/me/ideas', requireAuth, c.myIdeas);
searchRoutes.get('/me/collaborations', requireAuth, c.myCollaborations);
