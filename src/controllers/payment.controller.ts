import { Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../types';
import { StripeService } from '../services/stripe.service';
import { SUBSCRIPTION_PLANS, CREDIT_PACKAGES } from '../config/stripe';
import logger from '../utils/logger';

// Validation schemas
const createSubscriptionSchema = z.object({
  plan: z.enum(['basic', 'pro', 'premium']),
});

const buyCreditSchema = z.object({
  package: z.enum(['small', 'medium', 'large']),
});

export class PaymentController {
  static async getPlans(req: any, res: Response) {
    res.json({
      plans: Object.entries(SUBSCRIPTION_PLANS).map(([key, plan]) => ({
        id: key,
        name: plan.name,
        price: plan.price,
        currency: plan.currency,
        interval: plan.interval,
        credits: plan.credits,
        features: plan.features,
      }))
    });
  }

  static async getCreditPackages(req: any, res: Response) {
    res.json({
      packages: Object.entries(CREDIT_PACKAGES).map(([key, pkg]) => ({
        id: key,
        name: pkg.name,
        credits: pkg.credits,
        price: pkg.price,
        currency: pkg.currency,
        pricePerCredit: (pkg.price / pkg.credits).toFixed(4),
      }))
    });
  }

  static async createSubscription(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { plan } = createSubscriptionSchema.parse(req.body);

      if (req.user.subscriptionStatus === 'active') {
        return res.status(400).json({ 
          error: 'You already have an active subscription. Please cancel it first or contact support for plan changes.' 
        });
      }

      const session = await StripeService.createSubscriptionCheckout(req.user.id, plan);

      logger.info(`Subscription checkout created for user: ${req.user.id}, plan: ${plan}`);

      res.json({
        sessionId: session.id,
        url: session.url,
        plan: SUBSCRIPTION_PLANS[plan],
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.issues.map(e => ({ field: e.path.join('.'), message: e.message }))
        });
      }
      
      logger.error('Create subscription checkout error:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Failed to create checkout session' 
      });
    }
  }

  static async buyCredits(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { package: packageType } = buyCreditSchema.parse(req.body);

      const session = await StripeService.createCreditCheckout(req.user.id, packageType);

      logger.info(`Credit checkout created for user: ${req.user.id}, package: ${packageType}`);

      res.json({
        sessionId: session.id,
        url: session.url,
        package: CREDIT_PACKAGES[packageType],
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.issues.map(e => ({ field: e.path.join('.'), message: e.message }))
        });
      }
      
      logger.error('Create credit checkout error:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Failed to create checkout session' 
      });
    }
  }

  static async cancelSubscription(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { immediate = false } = req.body;

      if (req.user.subscriptionStatus !== 'active') {
        return res.status(400).json({ error: 'No active subscription to cancel' });
      }

      const result = await StripeService.cancelSubscription(req.user.id, !immediate);

      logger.info(`Subscription cancellation requested for user: ${req.user.id}, immediate: ${immediate}`);

      res.json(result);
    } catch (error) {
      logger.error('Cancel subscription error:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Failed to cancel subscription' 
      });
    }
  }

  static async getSubscriptionStatus(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      res.json({
        subscription: {
          status: req.user.subscriptionStatus,
          plan: req.user.subscriptionPlan,
          planDetails: req.user.subscriptionPlan ? SUBSCRIPTION_PLANS[req.user.subscriptionPlan as keyof typeof SUBSCRIPTION_PLANS] : null,
        },
        credits: req.user.credits,
      });
    } catch (error) {
      logger.error('Get subscription status error:', error);
      res.status(500).json({ error: 'Failed to get subscription status' });
    }
  }

  static async createCheckout(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { type, plan, package: packageType } = req.body;

      if (!type || !['subscription', 'credits'].includes(type)) {
        return res.status(400).json({ error: 'Type must be either "subscription" or "credits"' });
      }

      let session;

      if (type === 'subscription') {
        if (!plan || !Object.keys(SUBSCRIPTION_PLANS).includes(plan)) {
          return res.status(400).json({ error: 'Valid subscription plan is required' });
        }
        
        if (req.user.subscriptionStatus === 'active') {
          return res.status(400).json({ 
            error: 'You already have an active subscription' 
          });
        }

        session = await StripeService.createSubscriptionCheckout(req.user.id, plan);
      } else {
        if (!packageType || !Object.keys(CREDIT_PACKAGES).includes(packageType)) {
          return res.status(400).json({ error: 'Valid credit package is required' });
        }

        session = await StripeService.createCreditCheckout(req.user.id, packageType);
      }

      logger.info(`Generic checkout created for user: ${req.user.id}, type: ${type}`);

      res.json({
        sessionId: session.id,
        url: session.url,
        type,
      });
    } catch (error) {
      logger.error('Create generic checkout error:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Failed to create checkout session' 
      });
    }
  }
}