import { eq } from 'drizzle-orm';
import db from '../config/database';
import { users, subscriptions, payments, creditTransactions } from '../db/schema';
import { stripe, SUBSCRIPTION_PLANS, CREDIT_PACKAGES, SubscriptionPlan, CreditPackage } from '../config/stripe';
import env from '../config/env';
import logger from '../utils/logger';

export class StripeService {
  // Create Stripe customer
  static async createCustomer(userId: string, email: string, name: string) {
    try {
      const customer = await stripe.customers.create({
        email,
        name,
        metadata: { userId },
      });

      logger.info(`Stripe customer created: ${customer.id} for user: ${userId}`);
      return customer;
    } catch (error) {
      logger.error('Error creating Stripe customer:', error);
      throw error;
    }
  }

  // Create checkout session for subscription
  static async createSubscriptionCheckout(userId: string, plan: SubscriptionPlan) {
    try {
      const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (user.length === 0) {
        throw new Error('User not found');
      }

      const planConfig = SUBSCRIPTION_PLANS[plan];
      
      // Create or get Stripe customer
      let customer;
      try {
        const customers = await stripe.customers.list({
          email: user[0].email,
          limit: 1,
        });
        
        if (customers.data.length > 0) {
          customer = customers.data[0];
        } else {
          customer = await this.createCustomer(
            userId, 
            user[0].email, 
            `${user[0].firstName} ${user[0].lastName}`
          );
        }
      } catch (error) {
        customer = await this.createCustomer(
          userId, 
          user[0].email, 
          `${user[0].firstName} ${user[0].lastName}`
        );
      }

      // Create price if it doesn't exist
      const price = await stripe.prices.create({
        currency: planConfig.currency,
        unit_amount: planConfig.price,
        recurring: { interval: planConfig.interval },
        product_data: {
          name: planConfig.name,
        },
        metadata: { plan },
      });

      // Create checkout session
      const session = await stripe.checkout.sessions.create({
        customer: customer.id,
        payment_method_types: ['card'],
        line_items: [
          {
            price: price.id,
            quantity: 1,
          },
        ],
        mode: 'subscription',
        success_url: `${env.BASE_URL}/dashboard?success=subscription`,
        cancel_url: `${env.BASE_URL}/pricing?canceled=true`,
        metadata: {
          userId,
          plan,
          type: 'subscription',
        },
      });

      logger.info(`Subscription checkout session created: ${session.id} for user: ${userId}`);
      return session;
    } catch (error) {
      logger.error('Error creating subscription checkout:', error);
      throw error;
    }
  }

  // Create checkout session for credit purchase
  static async createCreditCheckout(userId: string, packageType: CreditPackage) {
    try {
      const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (user.length === 0) {
        throw new Error('User not found');
      }

      const packageConfig = CREDIT_PACKAGES[packageType];
      
      // Create or get Stripe customer
      let customer;
      try {
        const customers = await stripe.customers.list({
          email: user[0].email,
          limit: 1,
        });
        
        if (customers.data.length > 0) {
          customer = customers.data[0];
        } else {
          customer = await this.createCustomer(
            userId, 
            user[0].email, 
            `${user[0].firstName} ${user[0].lastName}`
          );
        }
      } catch (error) {
        customer = await this.createCustomer(
          userId, 
          user[0].email, 
          `${user[0].firstName} ${user[0].lastName}`
        );
      }

      // Create checkout session
      const session = await stripe.checkout.sessions.create({
        customer: customer.id,
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: packageConfig.currency,
              unit_amount: packageConfig.price,
              product_data: {
                name: packageConfig.name,
                description: `${packageConfig.credits.toLocaleString()} credits`,
              },
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: `${env.BASE_URL}/dashboard?success=credits`,
        cancel_url: `${env.BASE_URL}/credits?canceled=true`,
        metadata: {
          userId,
          packageType,
          credits: packageConfig.credits.toString(),
          type: 'credits',
        },
      });

      logger.info(`Credit checkout session created: ${session.id} for user: ${userId}`);
      return session;
    } catch (error) {
      logger.error('Error creating credit checkout:', error);
      throw error;
    }
  }

  // Handle successful subscription payment
  static async handleSubscriptionSuccess(session: any) {
    try {
      const userId = session.metadata.userId;
      const plan = session.metadata.plan as SubscriptionPlan;
      const stripeSubscriptionId = session.subscription;

      // Get subscription details from Stripe
      const subscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
      const planConfig = SUBSCRIPTION_PLANS[plan];

      // Create subscription record
      const newSubscription = await db.insert(subscriptions).values({
        userId,
        stripeSubscriptionId: subscription.id,
        stripePriceId: subscription.items.data[0].price.id,
        plan,
        status: subscription.status as any,
        currentPeriodStart: new Date((subscription as any).current_period_start * 1000),
        currentPeriodEnd: new Date((subscription as any).current_period_end * 1000),
      }).returning();

      // Update user subscription info
      await db.update(users).set({
        subscriptionId: newSubscription[0].id,
        subscriptionStatus: subscription.status as any,
        subscriptionPlan: plan,
      }).where(eq(users.id, userId));

      // Add monthly credits
      await db.update(users).set({
        credits: planConfig.credits,
      }).where(eq(users.id, userId));

      // Record credit transaction
      await db.insert(creditTransactions).values({
        userId,
        amount: planConfig.credits,
        type: 'subscription',
        description: `${planConfig.name} monthly credits`,
      });

      // Record payment
      await db.insert(payments).values({
        userId,
        stripePaymentId: session.payment_intent,
        amount: (planConfig.price / 100).toString(),
        currency: planConfig.currency,
        type: 'subscription',
        status: 'completed',
        subscriptionId: newSubscription[0].id,
      });

      logger.info(`Subscription activated for user: ${userId}, plan: ${plan}`);
      return newSubscription[0];
    } catch (error) {
      logger.error('Error handling subscription success:', error);
      throw error;
    }
  }

  // Handle successful credit purchase
  static async handleCreditPurchaseSuccess(session: any) {
    try {
      const userId = session.metadata.userId;
      const credits = parseInt(session.metadata.credits);
      const packageType = session.metadata.packageType;

      // Get current user credits
      const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (user.length === 0) {
        throw new Error('User not found');
      }

      const currentCredits = user[0].credits || 0;
      const newCredits = currentCredits + credits;

      // Update user credits
      await db.update(users).set({
        credits: newCredits,
      }).where(eq(users.id, userId));

      // Record payment
      const payment = await db.insert(payments).values({
        userId,
        stripePaymentId: session.payment_intent,
        amount: (session.amount_total / 100).toString(),
        currency: 'usd',
        type: 'credits',
        status: 'completed',
        credits,
      }).returning();

      // Record credit transaction
      await db.insert(creditTransactions).values({
        userId,
        amount: credits,
        type: 'purchase',
        description: `Credit purchase: ${packageType}`,
        paymentId: payment[0].id,
      });

      logger.info(`Credits purchased for user: ${userId}, amount: ${credits}`);
      return { credits, newTotal: newCredits };
    } catch (error) {
      logger.error('Error handling credit purchase success:', error);
      throw error;
    }
  }

  // Cancel subscription
  static async cancelSubscription(userId: string, cancelAtPeriodEnd: boolean = true) {
    try {
      const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (user.length === 0) {
        throw new Error('User not found');
      }

      if (!user[0].subscriptionId) {
        throw new Error('No active subscription found');
      }

      const subscription = await db.select().from(subscriptions)
        .where(eq(subscriptions.id, user[0].subscriptionId)).limit(1);

      if (subscription.length === 0) {
        throw new Error('Subscription record not found');
      }

      const stripeSubscriptionId = subscription[0].stripeSubscriptionId;

      // Cancel subscription in Stripe
      if (cancelAtPeriodEnd) {
        await stripe.subscriptions.update(stripeSubscriptionId, {
          cancel_at_period_end: true,
        });
      } else {
        await stripe.subscriptions.cancel(stripeSubscriptionId);
      }

      // Update subscription record
      await db.update(subscriptions).set({
        cancelAtPeriodEnd,
        status: cancelAtPeriodEnd ? 'active' : 'cancelled',
      }).where(eq(subscriptions.id, subscription[0].id));

      if (!cancelAtPeriodEnd) {
        // Immediately update user status
        await db.update(users).set({
          subscriptionStatus: 'cancelled',
        }).where(eq(users.id, userId));
      }

      logger.info(`Subscription cancelled for user: ${userId}, immediate: ${!cancelAtPeriodEnd}`);
      return { message: cancelAtPeriodEnd ? 'Subscription will cancel at period end' : 'Subscription cancelled immediately' };
    } catch (error) {
      logger.error('Error cancelling subscription:', error);
      throw error;
    }
  }

  // Handle webhook events
  static async handleWebhookEvent(event: any) {
    try {
      switch (event.type) {
        case 'checkout.session.completed':
          const session = event.data.object;
          if (session.metadata.type === 'subscription') {
            return await this.handleSubscriptionSuccess(session);
          } else if (session.metadata.type === 'credits') {
            return await this.handleCreditPurchaseSuccess(session);
          }
          break;

        case 'invoice.payment_succeeded':
          // Handle recurring subscription payments
          const invoice = event.data.object;
          if (invoice.subscription) {
            await this.handleRecurringPayment(invoice);
          }
          break;

        case 'customer.subscription.updated':
        case 'customer.subscription.deleted':
          const subscription = event.data.object;
          await this.updateSubscriptionStatus(subscription);
          break;

        default:
          logger.warn(`Unhandled webhook event type: ${event.type}`);
      }
    } catch (error) {
      logger.error('Error handling webhook event:', error);
      throw error;
    }
  }

  // Handle recurring subscription payments
  private static async handleRecurringPayment(invoice: any) {
    try {
      const subscription = await stripe.subscriptions.retrieve(invoice.subscription);
      const dbSubscription = await db.select().from(subscriptions)
        .where(eq(subscriptions.stripeSubscriptionId, subscription.id)).limit(1);

      if (dbSubscription.length === 0) {
        logger.warn(`Subscription not found in database: ${subscription.id}`);
        return;
      }

      const userId = dbSubscription[0].userId;
      const plan = dbSubscription[0].plan;
      const planConfig = SUBSCRIPTION_PLANS[plan];

      // Add monthly credits
      await db.update(users).set({
        credits: planConfig.credits,
      }).where(eq(users.id, userId));

      // Record credit transaction
      await db.insert(creditTransactions).values({
        userId,
        amount: planConfig.credits,
        type: 'subscription',
        description: `${planConfig.name} monthly credits renewal`,
      });

      // Record payment
      await db.insert(payments).values({
        userId,
        stripePaymentId: invoice.payment_intent,
        amount: (invoice.amount_paid / 100).toString(),
        currency: invoice.currency,
        type: 'subscription',
        status: 'completed',
        subscriptionId: dbSubscription[0].id,
        stripeInvoiceId: invoice.id,
      });

      logger.info(`Recurring payment processed for user: ${userId}, plan: ${plan}`);
    } catch (error) {
      logger.error('Error handling recurring payment:', error);
      throw error;
    }
  }

  // Update subscription status from Stripe webhook
  private static async updateSubscriptionStatus(stripeSubscription: any) {
    try {
      const dbSubscription = await db.select().from(subscriptions)
        .where(eq(subscriptions.stripeSubscriptionId, stripeSubscription.id)).limit(1);

      if (dbSubscription.length === 0) {
        logger.warn(`Subscription not found in database: ${stripeSubscription.id}`);
        return;
      }

      const userId = dbSubscription[0].userId;

      // Update subscription record
      await db.update(subscriptions).set({
        status: stripeSubscription.status,
        currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
        currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
      }).where(eq(subscriptions.id, dbSubscription[0].id));

      // Update user subscription status
      await db.update(users).set({
        subscriptionStatus: stripeSubscription.status,
      }).where(eq(users.id, userId));

      logger.info(`Subscription status updated for user: ${userId}, status: ${stripeSubscription.status}`);
    } catch (error) {
      logger.error('Error updating subscription status:', error);
      throw error;
    }
  }
}