import { Router, Request, Response } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth-simple';
import { AuthRequest } from '../types';

const router = Router();


// POST /auth/register
router.post('/register', AuthController.register);

// POST /auth/login
router.post('/login', AuthController.login);

// POST /auth/verify-email
router.post('/verify-email', AuthController.verifyEmail);

// GET /auth/verify-email (for email link clicks)
router.get('/verify-email', AuthController.verifyEmailGet);

// POST /auth/forgot-password
router.post('/forgot-password', AuthController.forgotPassword);

// POST /auth/reset-password
router.post('/reset-password', AuthController.resetPassword);

// GET /auth/google - Get Google auth URL
router.get('/google', AuthController.getGoogleAuthUrl);

// GET /auth/google/callback
router.get('/google/callback', AuthController.googleCallback);

// GET /auth/me - Get current user info
router.get('/me', requireAuth, AuthController.getMe);

export default router;