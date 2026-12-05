import { Router } from 'express';
import { createPaymentOrder, getBookingPayment, handleWebhook, verifyPayment } from '../controllers/payment.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/webhook', asyncHandler(handleWebhook));
router.post('/orders/:bookingId', requireAuth, requireRoles('farmer'), asyncHandler(createPaymentOrder));
router.get('/booking/:bookingId', requireAuth, asyncHandler(getBookingPayment));
router.post('/verify', requireAuth, requireRoles('farmer'), asyncHandler(verifyPayment));

export default router;
