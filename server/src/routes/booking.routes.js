import { Router } from 'express';
import { createBooking, getBooking, listFarmerBookings, listOwnerBookings, updateBookingStatus } from '../controllers/booking.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { bookingStatusSchema, createBookingSchema } from '../validators/booking.validators.js';

const router = Router();

router.post('/', requireAuth, requireRoles('farmer'), validate(createBookingSchema), asyncHandler(createBooking));
router.get('/mine', requireAuth, requireRoles('farmer'), asyncHandler(listFarmerBookings));
router.get('/owner', requireAuth, requireRoles('equipment_owner'), asyncHandler(listOwnerBookings));
router.get('/:id', requireAuth, asyncHandler(getBooking));
router.patch('/:id/status', requireAuth, validate(bookingStatusSchema), asyncHandler(updateBookingStatus));

export default router;
