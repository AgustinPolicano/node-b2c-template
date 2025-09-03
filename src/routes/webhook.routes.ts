import { Router, Request, Response } from 'express';
import { verifyStripeWebhook } from '../middleware/webhook';
import { StripeService } from '../services/stripe.service';
import logger from '../utils/logger';

const router = Router();

// POST /webhook/stripe - Handle Stripe webhooks
router.post('/stripe', verifyStripeWebhook, async (req: Request, res: Response) => {
  try {
    const event = (req as any).stripeEvent;

    logger.info(`Received Stripe webhook: ${event.type}`);

    await StripeService.handleWebhookEvent(event);

    res.json({ received: true });
  } catch (error) {
    logger.error('Stripe webhook handling error:', error);
    res.status(400).json({ error: 'Webhook handling failed' });
  }
});

export default router;