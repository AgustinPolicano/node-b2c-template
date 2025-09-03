import db from '../config/database';
import { users, subscriptions } from './schema';
import bcrypt from 'bcryptjs';

async function seed() {
  console.log('Starting database seeding...');

  try {
    // Create a test user
    const hashedPassword = await bcrypt.hash('password123', 10);
    
    const testUser = await db.insert(users).values({
      email: 'test@example.com',
      password: hashedPassword,
      firstName: 'Test',
      lastName: 'User',
      isVerified: true,
      credits: 1000,
    }).returning();

    console.log('Created test user:', testUser[0]);

    // Create a premium test user
    const premiumUser = await db.insert(users).values({
      email: 'premium@example.com',
      password: hashedPassword,
      firstName: 'Premium',
      lastName: 'User',
      isVerified: true,
      credits: 5000,
      subscriptionStatus: 'active',
      subscriptionPlan: 'premium',
    }).returning();

    console.log('Created premium test user:', premiumUser[0]);

    console.log('Database seeding completed successfully!');
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

seed();