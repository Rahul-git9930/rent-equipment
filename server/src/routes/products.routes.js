import { Router } from 'express';
import { approveProduct, createOrder, createProduct, createCategory, deleteProduct, getProduct, listCategories, listProducts, adminListProducts, updateProduct } from '../controllers/products.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { categorySchema, orderSchema, productApprovalSchema, productSchema, productUpdateSchema } from '../validators/product.validators.js';

const router = Router();

router.get('/categories', asyncHandler(listCategories));
router.post('/categories', requireAuth, requireRoles('admin'), validate(categorySchema), asyncHandler(createCategory));
router.get('/admin', requireAuth, requireRoles('admin'), asyncHandler(adminListProducts));
router.patch('/admin/:id/approval', requireAuth, requireRoles('admin'), validate(productApprovalSchema), asyncHandler(approveProduct));
router.get('/', asyncHandler(listProducts));
router.get('/:id', asyncHandler(getProduct));
router.post('/', requireAuth, requireRoles('farmer'), validate(productSchema), asyncHandler(createProduct));
router.patch('/:id', requireAuth, requireRoles('farmer'), validate(productUpdateSchema), asyncHandler(updateProduct));
router.delete('/:id', requireAuth, requireRoles('farmer'), asyncHandler(deleteProduct));
router.post('/:id/orders', requireAuth, requireRoles('farmer'), validate(orderSchema), asyncHandler(createOrder));

export default router;
