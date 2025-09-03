import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { eq } from 'drizzle-orm';
import db from '../config/database';
import { users } from '../db/schema';
import { AuthRequest } from '../types';
import logger from '../utils/logger';

export const authenticateJWT = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({ error: 'Authorization header missing' });
    }

    const token = authHeader.split(' ')[1]; // Bearer <token>
    
    if (!token) {
      return res.status(401).json({ error: 'Token missing' });
    }

    const decoded = verifyToken(token);
    
    // Get user from database
    const user = await db.select().from(users).where(eq(users.id, decoded.userId)).limit(1);
    
    if (user.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = user[0];
    next();
  } catch (error) {
    logger.error('JWT authentication error:', error);
    return res.status(401).json({ error: 'Invalid token' });
  }
};

export const requireAuth = authenticateJWT;

export const requireSubscription = (plans: string[] = []) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (req.user.subscriptionStatus !== 'active') {
      return res.status(403).json({ error: 'Active subscription required' });
    }

    if (plans.length > 0 && (!req.user.subscriptionPlan || !plans.includes(req.user.subscriptionPlan))) {
      return res.status(403).json({ error: `Subscription plan required: ${plans.join(' or ')}` });
    }

    next();
  };
};

export const requireCredits = (minCredits: number = 1) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (req.user.credits && req.user.credits < minCredits) {
      return res.status(403).json({ error: `Insufficient credits. Required: ${minCredits}, Available: ${req.user.credits}` });
    }

    next();
  };
};