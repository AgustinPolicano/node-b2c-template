import { Request } from 'express';

export interface User {
  id: string;
  email: string;
  password?: string | null;
  googleId?: string | null;
  firstName: string;
  lastName: string;
  isVerified: boolean | null;
  credits: number | null;
  subscriptionId?: string | null;
  subscriptionStatus?: 'active' | 'inactive' | 'cancelled' | 'past_due' | null;
  subscriptionPlan?: 'basic' | 'pro' | 'premium' | null;
  emailVerificationToken?: string | null;
  passwordResetToken?: string | null;
  passwordResetExpires?: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Subscription {
  id: string;
  userId: string;
  stripeSubscriptionId: string;
  stripePriceId: string;
  plan: 'basic' | 'pro' | 'premium';
  status: 'active' | 'inactive' | 'cancelled' | 'past_due';
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd?: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Payment {
  id: string;
  userId: string;
  stripePaymentId: string;
  amount: string;
  currency: string;
  type: 'subscription' | 'credits';
  status: 'pending' | 'completed' | 'failed';
  credits?: number | null;
  subscriptionId?: string | null;
  stripeInvoiceId?: string | null;
  createdAt: Date | null;
}

export interface JWTPayload {
  userId: string;
  email: string;
  iat: number;
  exp: number;
}

export interface AuthRequest extends Request {
  user?: User;
}

export interface StripeWebhookEvent {
  id: string;
  type: string;
  data: {
    object: any;
  };
}