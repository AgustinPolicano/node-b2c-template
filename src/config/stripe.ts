import Stripe from 'stripe';
import env from './env';

export const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  apiVersion: '2025-08-27.basil',
});

// Subscription plans configuration
export const SUBSCRIPTION_PLANS = {
  basic: {
    name: 'Basic Plan',
    price: 900, // $9.00 in cents
    currency: 'usd',
    interval: 'month' as const,
    credits: 1000,
    features: ['1,000 credits/month', 'Basic support', 'Standard features'],
  },
  pro: {
    name: 'Pro Plan',
    price: 2900, // $29.00 in cents
    currency: 'usd',
    interval: 'month' as const,
    credits: 5000,
    features: ['5,000 credits/month', 'Priority support', 'Advanced features'],
  },
  premium: {
    name: 'Premium Plan',
    price: 9900, // $99.00 in cents
    currency: 'usd',
    interval: 'month' as const,
    credits: 20000,
    features: ['20,000 credits/month', '24/7 support', 'All features', 'Custom integrations'],
  },
} as const;

// Credit packages for one-time purchases
export const CREDIT_PACKAGES = {
  small: {
    name: '1,000 Credits',
    credits: 1000,
    price: 1000, // $10.00 in cents
    currency: 'usd',
  },
  medium: {
    name: '5,000 Credits',
    credits: 5000,
    price: 4500, // $45.00 in cents (10% discount)
    currency: 'usd',
  },
  large: {
    name: '15,000 Credits',
    credits: 15000,
    price: 12000, // $120.00 in cents (20% discount)
    currency: 'usd',
  },
} as const;

export type SubscriptionPlan = keyof typeof SUBSCRIPTION_PLANS;
export type CreditPackage = keyof typeof CREDIT_PACKAGES;

export default stripe;