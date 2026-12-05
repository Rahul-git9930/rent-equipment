import { Router } from 'express';
import { getDashboardOverview } from '../controllers/dashboard.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/overview', requireAuth, asyncHandler(getDashboardOverview));

export default router;
