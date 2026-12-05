import { Router } from 'express';
import authRoutes from './auth.routes.js';
import bookingRoutes from './booking.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import equipmentRoutes from './equipment.routes.js';
import paymentRoutes from './payment.routes.js';
import marketplaceRoutes from './marketplace.routes.js';
import healthRoutes from './health.routes.js';
import productRoutes from './products.routes.js';
import orderRoutes from './orders.routes.js';
import communityRoutes from './community.routes.js';
import adminRoutes from './admin.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/bookings', bookingRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/equipment', equipmentRoutes);
router.use('/payments', paymentRoutes);
router.use('/marketplace', marketplaceRoutes);
router.use('/products', productRoutes);
router.use('/orders', orderRoutes);
router.use('/', communityRoutes);
router.use('/admin', adminRoutes);

export default router;
