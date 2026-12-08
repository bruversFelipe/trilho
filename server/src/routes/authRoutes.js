import { Router } from 'express';
import { register, login, checkSlug, getMe, updateMe, changePassword } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/slug-availability', asyncHandler(checkSlug));
router.post('/register', asyncHandler(register));
router.post('/login', asyncHandler(login));
router.get('/me', requireAuth, asyncHandler(getMe));
router.patch('/me', requireAuth, asyncHandler(updateMe));
router.put('/password', requireAuth, asyncHandler(changePassword));

export default router;
