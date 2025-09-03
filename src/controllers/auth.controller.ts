import { Request, Response } from 'express';
import { z } from 'zod';
import { AuthSimpleService } from '../services/auth-simple.service';
import { getGoogleAuthUrl } from '../config/google-oauth';
import { AuthRequest } from '../types';
import { generateToken } from '../utils/jwt';
import logger from '../utils/logger';

// Validation schemas
const registerSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email format'),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export class AuthController {
  static async register(req: Request, res: Response) {
    try {
      const { email, password, firstName, lastName } = registerSchema.parse(req.body);
      
      const result = await AuthSimpleService.register(email, password, firstName, lastName);
      
      res.status(201).json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.issues.map(e => ({ field: e.path.join('.'), message: e.message }))
        });
      }
      
      logger.error('Registration error:', error);
      res.status(400).json({ 
        error: error instanceof Error ? error.message : 'Registration failed' 
      });
    }
  }

  static async login(req: Request, res: Response) {
    try {
      const { email, password } = loginSchema.parse(req.body);
      
      const result = await AuthSimpleService.login(email, password);
      
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.issues.map(e => ({ field: e.path.join('.'), message: e.message }))
        });
      }
      
      logger.error('Login error:', error);
      res.status(400).json({ 
        error: error instanceof Error ? error.message : 'Login failed' 
      });
    }
  }

  static async verifyEmail(req: Request, res: Response) {
    try {
      const { token } = req.body;
      
      if (!token) {
        return res.status(400).json({ error: 'Token is required' });
      }

      const result = await AuthSimpleService.verifyEmail(token);
      
      res.json(result);
    } catch (error) {
      logger.error('Email verification error:', error);
      res.status(400).json({ 
        error: error instanceof Error ? error.message : 'Email verification failed' 
      });
    }
  }

  static async verifyEmailGet(req: Request, res: Response) {
    try {
      const { token } = req.query;
      
      if (!token || typeof token !== 'string') {
        return res.status(400).json({ error: 'Invalid token' });
      }

      await AuthSimpleService.verifyEmail(token);
      
      res.redirect(`${process.env.BASE_URL}/auth/verified?success=true`);
    } catch (error) {
      logger.error('Email verification error:', error);
      res.redirect(`${process.env.BASE_URL}/auth/verified?error=verification-failed`);
    }
  }

  static async forgotPassword(req: Request, res: Response) {
    try {
      const { email } = forgotPasswordSchema.parse(req.body);
      
      const result = await AuthSimpleService.forgotPassword(email);
      
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.issues.map(e => ({ field: e.path.join('.'), message: e.message }))
        });
      }
      
      logger.error('Forgot password error:', error);
      res.status(500).json({ error: 'Failed to process password reset request' });
    }
  }

  static async resetPassword(req: Request, res: Response) {
    try {
      const { token, password } = resetPasswordSchema.parse(req.body);
      
      const result = await AuthSimpleService.resetPassword(token, password);
      
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.issues.map(e => ({ field: e.path.join('.'), message: e.message }))
        });
      }
      
      logger.error('Reset password error:', error);
      res.status(400).json({ 
        error: error instanceof Error ? error.message : 'Password reset failed' 
      });
    }
  }

  static async getGoogleAuthUrl(req: Request, res: Response) {
    try {
      const authUrl = getGoogleAuthUrl();
      res.json({ authUrl });
    } catch (error) {
      logger.error('Get Google auth URL error:', error);
      res.status(500).json({ error: 'Failed to generate Google auth URL' });
    }
  }

  static async googleCallback(req: Request, res: Response) {
    try {
      const { code } = req.query;
      
      if (!code || typeof code !== 'string') {
        return res.redirect(`${process.env.BASE_URL}/auth/login?error=missing-code`);
      }

      const result = await AuthSimpleService.googleAuth(code);
      
      res.redirect(`${process.env.BASE_URL}/auth/success?token=${result.token}`);
    } catch (error) {
      logger.error('Google OAuth callback error:', error);
      res.redirect(`${process.env.BASE_URL}/auth/login?error=auth-failed`);
    }
  }

  static async getMe(req: AuthRequest, res: Response) {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    res.json({
      user: {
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
}