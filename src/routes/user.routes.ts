import { Router } from 'express';
import { UserController } from '../controllers/user.controller';
import { requireAuth } from '../middleware/auth-simple';

const router = Router();


// GET /user/profile - Get user profile
router.get('/profile', requireAuth, UserController.getProfile);

// PUT /user/profile - Update user profile
router.put('/profile', requireAuth, UserController.updateProfile);

// GET /user/subscription - Get subscription details
router.get('/subscription', requireAuth, UserController.getSubscription);

// GET /user/credits - Get credit balance and history
router.get('/credits', requireAuth, UserController.getCredits);

// GET /user/credits/stats - Get credit usage statistics
router.get('/credits/stats', requireAuth, UserController.getCreditStats);

// POST /user/credits/check - Check if user has sufficient credits
router.post('/credits/check', requireAuth, UserController.checkCredits);

export default router;