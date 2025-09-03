import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import db from '../config/database';
import { users, emailVerifications, creditTransactions } from '../db/schema';
import { generateToken, generateEmailVerificationToken, generatePasswordResetToken, verifyToken } from '../utils/jwt';
import { sendVerificationEmail, sendPasswordResetEmail } from '../utils/email';
import logger from '../utils/logger';

export class AuthService {
  static async register(email: string, password: string, firstName: string, lastName: string) {
    try {
      // Check if user already exists
      const existingUser = await db.select().from(users).where(eq(users.email, email)).limit(1);
      
      if (existingUser.length > 0) {
        throw new Error('User already exists with this email');
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create user
      const newUser = await db.insert(users).values({
        email,
        password: hashedPassword,
        firstName,
        lastName,
        isVerified: false,
        credits: 100, // Welcome bonus
      }).returning();

      const user = newUser[0];

      // Add welcome bonus credit transaction
      await db.insert(creditTransactions).values({
        userId: user.id,
        amount: 100,
        type: 'bonus',
        description: 'Welcome bonus',
      });

      // Generate verification token
      const verificationToken = generateEmailVerificationToken(user.id);

      // Store verification token
      await db.insert(emailVerifications).values({
        userId: user.id,
        token: verificationToken,
        expires: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      });

      // Send verification email
      await sendVerificationEmail(email, verificationToken);

      logger.info(`User registered: ${email}`);

      return {
        message: 'User registered successfully. Please check your email to verify your account.',
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          isVerified: user.isVerified,
        }
      };
    } catch (error) {
      logger.error('Registration error:', error);
      throw error;
    }
  }

  static async login(email: string, password: string) {
    try {
      const user = await db.select().from(users).where(eq(users.email, email)).limit(1);
      
      if (user.length === 0) {
        throw new Error('Invalid email or password');
      }

      const foundUser = user[0];
      
      if (!foundUser.password) {
        throw new Error('Please sign in with Google');
      }

      const isMatch = await bcrypt.compare(password, foundUser.password);
      
      if (!isMatch) {
        throw new Error('Invalid email or password');
      }

      if (!foundUser.isVerified) {
        throw new Error('Please verify your email first');
      }

      const token = generateToken(foundUser.id, foundUser.email);

      logger.info(`User logged in: ${email}`);

      return {
        token,
        user: {
          id: foundUser.id,
          email: foundUser.email,
          firstName: foundUser.firstName,
          lastName: foundUser.lastName,
          credits: foundUser.credits,
          subscriptionStatus: foundUser.subscriptionStatus,
          subscriptionPlan: foundUser.subscriptionPlan,
        }
      };
    } catch (error) {
      logger.error('Login error:', error);
      throw error;
    }
  }

  static async verifyEmail(token: string) {
    try {
      const decoded = verifyToken(token);
      const userId = decoded.userId;

      // Find verification record
      const verification = await db.select().from(emailVerifications)
        .where(eq(emailVerifications.token, token)).limit(1);

      if (verification.length === 0) {
        throw new Error('Invalid or expired verification token');
      }

      const verificationRecord = verification[0];

      if (new Date() > verificationRecord.expires) {
        throw new Error('Verification token has expired');
      }

      // Update user as verified
      await db.update(users)
        .set({ isVerified: true })
        .where(eq(users.id, userId));

      // Delete verification record
      await db.delete(emailVerifications)
        .where(eq(emailVerifications.token, token));

      logger.info(`Email verified for user: ${userId}`);

      return { message: 'Email verified successfully' };
    } catch (error) {
      logger.error('Email verification error:', error);
      throw error;
    }
  }

  static async forgotPassword(email: string) {
    try {
      const user = await db.select().from(users).where(eq(users.email, email)).limit(1);
      
      if (user.length === 0) {
        // Don't reveal that user doesn't exist
        return { message: 'If an account with this email exists, a password reset link has been sent.' };
      }

      const foundUser = user[0];
      const resetToken = generatePasswordResetToken(foundUser.id);

      // Store reset token
      await db.update(users)
        .set({
          passwordResetToken: resetToken,
          passwordResetExpires: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        })
        .where(eq(users.id, foundUser.id));

      // Send reset email
      await sendPasswordResetEmail(email, resetToken);

      logger.info(`Password reset requested for: ${email}`);

      return { message: 'If an account with this email exists, a password reset link has been sent.' };
    } catch (error) {
      logger.error('Forgot password error:', error);
      throw error;
    }
  }

  static async resetPassword(token: string, newPassword: string) {
    try {
      const decoded = verifyToken(token);
      const userId = decoded.userId;

      const user = await db.select().from(users)
        .where(eq(users.id, userId)).limit(1);

      if (user.length === 0) {
        throw new Error('Invalid reset token');
      }

      const foundUser = user[0];

      if (!foundUser.passwordResetToken || foundUser.passwordResetToken !== token) {
        throw new Error('Invalid reset token');
      }

      if (!foundUser.passwordResetExpires || new Date() > foundUser.passwordResetExpires) {
        throw new Error('Reset token has expired');
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 10);

      // Update password and clear reset token
      await db.update(users)
        .set({
          password: hashedPassword,
          passwordResetToken: null,
          passwordResetExpires: null,
        })
        .where(eq(users.id, userId));

      logger.info(`Password reset for user: ${userId}`);

      return { message: 'Password reset successfully' };
    } catch (error) {
      logger.error('Reset password error:', error);
      throw error;
    }
  }
}