import express from 'express';
import cors from 'cors';
import { json, raw } from 'express';

// Import environment and config
import env from './config/env';
import logger from './utils/logger';

// Import middleware
import { errorHandler, notFoundHandler } from './middleware/error';
import { generalLimiter, corsOptions, securityHeaders } from './middleware/security';

// Import routes
import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';
import paymentRoutes from './routes/payment.routes';
import webhookRoutes from './routes/webhook.routes';

const app = express();

// Trust proxy (for rate limiting behind reverse proxies)
app.set('trust proxy', 1);

// Security middleware
app.use(securityHeaders);
app.use(cors(corsOptions));

// Rate limiting
app.use(generalLimiter);

// Body parsing middleware
// Special handling for Stripe webhooks (requires raw body)
app.use('/webhook', raw({ type: 'application/json' }));
// JSON parsing for all other routes
app.use(json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: env.NODE_ENV,
  });
});

// API routes
app.use('/auth', authRoutes);
app.use('/user', userRoutes);
app.use('/payments', paymentRoutes);
app.use('/webhook', webhookRoutes);

// API info endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'B2C Template API',
    version: '1.0.0',
    description: 'B2C template with authentication, subscriptions, and credit system',
    endpoints: {
      auth: '/auth',
      user: '/user',
      payments: '/payments',
      webhooks: '/webhook',
      health: '/health',
    },
    documentation: 'See .claude file for complete documentation',
  });
});

// 404 handler
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Start server
const PORT = env.PORT || 3000;

const server = app.listen(PORT, () => {
  logger.info(`🚀 Server running on port ${PORT}`);
  logger.info(`📝 Environment: ${env.NODE_ENV}`);
  logger.info(`🔗 Base URL: ${env.BASE_URL}`);
  logger.info(`📊 Health check: ${env.BASE_URL}/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception thrown:', error);
  process.exit(1);
});

export default app;