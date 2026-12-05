import { Router } from 'express';
import { listMyOrders, listSellerOrders, updateOrderStatus } from '../controllers/products.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { orderStatusSchema } from '../validators/product.validators.js';

const router = Router();
router.get('/mine', requireAuth, requireRoles('farmer'), asyncHandler(listMyOrders));
router.get('/seller', requireAuth, requireRoles('farmer'), asyncHandler(listSellerOrders));
router.patch('/:id/status', requireAuth, requireRoles('farmer'), validate(orderStatusSchema), asyncHandler(updateOrderStatus));
export default router;
