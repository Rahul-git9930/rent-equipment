import { Router } from 'express';
import { forgotPassword, getProfile, login, register, resetPassword, verifyEmail } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { forgotPasswordSchema, loginSchema, registrationSchema, resetPasswordSchema, verifyEmailSchema } from '../validators/auth.validators.js';

const router = Router();

router.post('/register', validate(registrationSchema), asyncHandler(register));
router.post('/verify-email', validate(verifyEmailSchema), asyncHandler(verifyEmail));
router.post('/login', validate(loginSchema), asyncHandler(login));
router.post('/forgot-password', validate(forgotPasswordSchema), asyncHandler(forgotPassword));
router.post('/reset-password', validate(resetPasswordSchema), asyncHandler(resetPassword));
router.get('/me', requireAuth, asyncHandler(getProfile));

export default router;
