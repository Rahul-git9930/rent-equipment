import { Router } from 'express';
import { createEquipment, deleteEquipment, getEquipment, listEquipment, listMyEquipment, updateEquipment } from '../controllers/equipment.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { equipmentUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { equipmentSchema } from '../validators/equipment.validators.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
const ownerOnly = [requireAuth, requireRoles('equipment_owner')];

router.get('/', asyncHandler(listEquipment));
router.get('/mine', ...ownerOnly, asyncHandler(listMyEquipment));
router.get('/:id', asyncHandler(getEquipment));
router.post('/', ...ownerOnly, equipmentUpload.array('images', 6), validate(equipmentSchema), asyncHandler(createEquipment));
router.patch('/:id', ...ownerOnly, equipmentUpload.array('images', 6), validate(equipmentSchema), asyncHandler(updateEquipment));
router.delete('/:id', ...ownerOnly, asyncHandler(deleteEquipment));

export default router;
