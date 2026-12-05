import { Router } from 'express';
import { createEnquiry, getMarketplaceEquipment, listBuyerEnquiries, listMarketplaceEquipment, listSellerEnquiries, updateEnquiry, updateSaleStatus } from '../controllers/marketplace.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { enquirySchema, enquiryStatusSchema } from '../validators/marketplace.validators.js';

const router = Router();

router.get('/equipment', asyncHandler(listMarketplaceEquipment));
router.get('/equipment/:id', asyncHandler(getMarketplaceEquipment));
router.patch('/equipment/:id/status', requireAuth, requireRoles('equipment_owner'), asyncHandler(updateSaleStatus));
router.post('/equipment/:id/enquiries', requireAuth, requireRoles('farmer'), validate(enquirySchema), asyncHandler(createEnquiry));
router.get('/enquiries/mine', requireAuth, requireRoles('farmer'), asyncHandler(listBuyerEnquiries));
router.get('/enquiries/seller', requireAuth, requireRoles('equipment_owner'), asyncHandler(listSellerEnquiries));
router.patch('/enquiries/:id', requireAuth, requireRoles('equipment_owner'), validate(enquiryStatusSchema), asyncHandler(updateEnquiry));

export default router;
