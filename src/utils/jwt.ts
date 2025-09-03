import jwt from 'jsonwebtoken';
import env from '../config/env';
import { JWTPayload } from '../types';

export const generateToken = (userId: string, email: string): string => {
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required');
  }
  return jwt.sign(
    { userId, email },
    env.JWT_SECRET,
    { expiresIn: '24h' }
  );
};

export const verifyToken = (token: string): JWTPayload => {
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required');
  }
  return jwt.verify(token, env.JWT_SECRET) as JWTPayload;
};

export const generateEmailVerificationToken = (userId: string): string => {
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required');
  }
  return jwt.sign(
    { userId, purpose: 'email_verification' },
    env.JWT_SECRET,
    { expiresIn: '24h' }
  );
};

export const generatePasswordResetToken = (userId: string): string => {
  return jwt.sign(
    { userId, purpose: 'password_reset' },
    env.JWT_SECRET,
    { expiresIn: '1h' }
  );
};