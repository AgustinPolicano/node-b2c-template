import { Router } from 'express';
import { PaymentController } from '../controllers/payment.controller';
import { requireAuth } from '../middleware/auth-simple';

const router = Router();


// GET /payments/plans - Get available subscription plans
router.get('/plans', PaymentController.getPlans);

// GET /payments/credit-packages - Get available credit packages
router.get('/credit-packages', PaymentController.getCreditPackages);

// POST /payments/create-subscription - Create subscription checkout session
router.post('/create-subscription', requireAuth, PaymentController.createSubscription);

// POST /payments/buy-credits - Create credit purchase checkout session
router.post('/buy-credits', requireAuth, PaymentController.buyCredits);

// POST /payments/cancel-subscription - Cancel user's subscription
router.post('/cancel-subscription', requireAuth, PaymentController.cancelSubscription);

// GET /payments/subscription-status - Get current subscription status
router.get('/subscription-status', requireAuth, PaymentController.getSubscriptionStatus);

// POST /payments/create-checkout - Generic checkout session creator
router.post('/create-checkout', requireAuth, PaymentController.createCheckout);

export default router;