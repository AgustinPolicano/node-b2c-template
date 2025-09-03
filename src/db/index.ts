import db from '../config/database';
import * as schema from './schema';

export { db, schema };
export default db;

// Export specific tables for easier imports
export const {
  users,
  subscriptions,
  payments,
  creditTransactions,
  emailVerifications,
} = schema;