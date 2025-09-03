import { Response } from 'express';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import db from '../config/database';
import { users } from '../db/schema';
import { AuthRequest } from '../types';
import { CreditService } from '../services/credit.service';
import logger from '../utils/logger';

// Validation schemas
const updateProfileSchema = z.object({
  firstName: z.string().min(1, 'First name is required').optional(),
  lastName: z.string().min(1, 'Last name is required').optional(),
});

export class UserController {
  static async getProfile(req: AuthRequest, res: Response) {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    res.json({
      profile: {
        id: req.user.id,
        email: req.user.email,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        isVerified: req.user.isVerified,
        credits: req.user.credits,
        subscriptionStatus: req.user.subscriptionStatus,
        subscriptionPlan: req.user.subscriptionPlan,
        createdAt: req.user.createdAt,
      }
    });
  }

  static async updateProfile(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { firstName, lastName } = updateProfileSchema.parse(req.body);
      
      const updateData: any = {};
      if (firstName !== undefined) updateData.firstName = firstName;
      if (lastName !== undefined) updateData.lastName = lastName;

      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ error: 'No valid fields to update' });
      }

      const updatedUser = await db.update(users)
        .set(updateData)
        .where(eq(users.id, req.user.id))
        .returning();

      if (updatedUser.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      logger.info(`Profile updated for user: ${req.user.id}`);

      res.json({
        message: 'Profile updated successfully',
        profile: {
          id: updatedUser[0].id,
          email: updatedUser[0].email,
          firstName: updatedUser[0].firstName,
          lastName: updatedUser[0].lastName,
          isVerified: updatedUser[0].isVerified,
          credits: updatedUser[0].credits,
          subscriptionStatus: updatedUser[0].subscriptionStatus,
          subscriptionPlan: updatedUser[0].subscriptionPlan,
        }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.issues.map(e => ({ field: e.path.join('.'), message: e.message }))
        });
      }
      
      logger.error('Profile update error:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  }

  static async getSubscription(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      res.json({
        subscription: {
          status: req.user.subscriptionStatus,
          plan: req.user.subscriptionPlan,
          credits: req.user.credits,
        }
      });
    } catch (error) {
      logger.error('Get subscription error:', error);
      res.status(500).json({ error: 'Failed to get subscription details' });
    }
  }

  static async getCredits(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { limit = 20, offset = 0 } = req.query;
      
      const [balance, history] = await Promise.all([
        CreditService.getCreditBalance(req.user.id),
        CreditService.getCreditHistory(
          req.user.id, 
          parseInt(limit as string), 
          parseInt(offset as string)
        )
      ]);

      res.json({
        balance,
        history,
        pagination: {
          limit: parseInt(limit as string),
          offset: parseInt(offset as string),
        }
      });
    } catch (error) {
      logger.error('Get credits error:', error);
      res.status(500).json({ error: 'Failed to get credit information' });
    }
  }

  static async getCreditStats(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { days = 30 } = req.query;
      
      const stats = await CreditService.getCreditStats(
        req.user.id, 
        parseInt(days as string)
      );

      res.json({ stats });
    } catch (error) {
      logger.error('Get credit stats error:', error);
      res.status(500).json({ error: 'Failed to get credit statistics' });
    }
  }

  static async checkCredits(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { amount } = req.body;
      
      if (!amount || typeof amount !== 'number' || amount <= 0) {
        return res.status(400).json({ error: 'Valid amount is required' });
      }

      const result = await CreditService.checkSufficientCredits(req.user.id, amount);

      res.json(result);
    } catch (error) {
      logger.error('Check credits error:', error);
      res.status(500).json({ error: 'Failed to check credit balance' });
    }
  }
}