import { Request, Response, NextFunction } from 'express';
import { stripe } from '../config/stripe';
import env from '../config/env';
import logger from '../utils/logger';

export const verifyStripeWebhook = (req: Request, res: Response, next: NextFunction) => {
  const sig = req.headers['stripe-signature'] as string;
  
  if (!sig) {
    logger.warn('Missing Stripe signature header');
    return res.status(400).json({ error: 'Missing stripe-signature header' });
  }

  try {
    const event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      env.STRIPE_WEBHOOK_SECRET
    );
    
    (req as any).stripeEvent = event;
    next();
  } catch (error) {
    logger.error('Webhook signature verification failed:', error);
    return res.status(400).json({ error: 'Webhook signature verification failed' });
  }
};