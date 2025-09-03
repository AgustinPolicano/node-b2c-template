import { eq } from 'drizzle-orm';
import db from '../config/database';
import { users, creditTransactions } from '../db/schema';
import logger from '../utils/logger';

export class CreditService {
  // Get user credit balance
  static async getCreditBalance(userId: string) {
    try {
      const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      
      if (user.length === 0) {
        throw new Error('User not found');
      }

      return user[0].credits || 0;
    } catch (error) {
      logger.error('Error getting credit balance:', error);
      throw error;
    }
  }

  // Deduct credits from user account
  static async deductCredits(userId: string, amount: number, description: string = 'Credit usage') {
    try {
      const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      
      if (user.length === 0) {
        throw new Error('User not found');
      }

      const currentCredits = user[0].credits || 0;
      
      if (currentCredits < amount) {
        throw new Error(`Insufficient credits. Required: ${amount}, Available: ${currentCredits}`);
      }

      const newCredits = currentCredits - amount;

      // Update user credits
      await db.update(users).set({
        credits: newCredits,
      }).where(eq(users.id, userId));

      // Record transaction
      await db.insert(creditTransactions).values({
        userId,
        amount: -amount, // negative for deduction
        type: 'usage',
        description,
      });

      logger.info(`Credits deducted for user: ${userId}, amount: ${amount}, remaining: ${newCredits}`);

      return {
        deducted: amount,
        remaining: newCredits,
        previousBalance: currentCredits,
      };
    } catch (error) {
      logger.error('Error deducting credits:', error);
      throw error;
    }
  }

  // Add credits to user account (for admin purposes or bonuses)
  static async addCredits(userId: string, amount: number, type: string = 'bonus', description: string = 'Credit bonus') {
    try {
      const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      
      if (user.length === 0) {
        throw new Error('User not found');
      }

      const currentCredits = user[0].credits || 0;
      const newCredits = currentCredits + amount;

      // Update user credits
      await db.update(users).set({
        credits: newCredits,
      }).where(eq(users.id, userId));

      // Record transaction
      await db.insert(creditTransactions).values({
        userId,
        amount: amount, // positive for addition
        type,
        description,
      });

      logger.info(`Credits added for user: ${userId}, amount: ${amount}, new total: ${newCredits}`);

      return {
        added: amount,
        newTotal: newCredits,
        previousBalance: currentCredits,
      };
    } catch (error) {
      logger.error('Error adding credits:', error);
      throw error;
    }
  }

  // Get credit transaction history
  static async getCreditHistory(userId: string, limit: number = 50, offset: number = 0) {
    try {
      const transactions = await db.select({
        id: creditTransactions.id,
        amount: creditTransactions.amount,
        type: creditTransactions.type,
        description: creditTransactions.description,
        createdAt: creditTransactions.createdAt,
      })
      .from(creditTransactions)
      .where(eq(creditTransactions.userId, userId))
      .orderBy(creditTransactions.createdAt)
      .limit(limit)
      .offset(offset);

      return transactions;
    } catch (error) {
      logger.error('Error getting credit history:', error);
      throw error;
    }
  }

  // Check if user has sufficient credits
  static async checkSufficientCredits(userId: string, requiredAmount: number) {
    try {
      const currentBalance = await this.getCreditBalance(userId);
      const balance = currentBalance || 0;
      return {
        sufficient: balance >= requiredAmount,
        currentBalance,
        requiredAmount,
        shortfall: Math.max(0, requiredAmount - balance),
      };
    } catch (error) {
      logger.error('Error checking sufficient credits:', error);
      throw error;
    }
  }

  // Get credit usage statistics
  static async getCreditStats(userId: string, days: number = 30) {
    try {
      const since = new Date(Date.now() - (days * 24 * 60 * 60 * 1000));
      
      // Get all transactions since the specified date
      const transactions = await db.select()
        .from(creditTransactions)
        .where(eq(creditTransactions.userId, userId));

      const recentTransactions = transactions.filter(t => 
        t.createdAt && new Date(t.createdAt) >= since
      );

      const stats = {
        totalUsed: 0,
        totalAdded: 0,
        transactionCount: recentTransactions.length,
        averageUsage: 0,
        currentBalance: await this.getCreditBalance(userId),
      };

      recentTransactions.forEach(transaction => {
        if (transaction.amount < 0) {
          stats.totalUsed += Math.abs(transaction.amount);
        } else {
          stats.totalAdded += transaction.amount;
        }
      });

      stats.averageUsage = stats.totalUsed / days;

      return stats;
    } catch (error) {
      logger.error('Error getting credit stats:', error);
      throw error;
    }
  }
}