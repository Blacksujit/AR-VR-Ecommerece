const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const orderRoutes = require('./routes/orderRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const wishlistRoutes = require('./routes/wishlistRoutes');
const contactRoutes = require('./routes/contactRoutes');
const newsletterRoutes = require('./routes/newsletterRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const webhookRoutes = require('./routes/webhookRoutes');
const cloudinaryRoutes = require('./routes/cloudinaryRoutes');
const stripeRoutes = require('./routes/stripeRoutes');
const aiRoutes = require('./routes/aiRoutes');
const recommendationRoutes = require('./routes/recommendationRoutes');
const resendRoutes = require('./routes/resendRoutes');
const userRoutes = require('./routes/userRoutes');
const cartRoutes = require('./routes/cartRoutes');
const { syncProductsAndCategories } = require('./services/externalProductService');
const { initRedis, disconnect: disconnectRedis } = require('./services/redisService');
const { initKafka, disconnect: disconnectKafka, isEnabled } = require('./services/kafkaService');
const Product = require('./models/Product');

const app = express();

app.set('trust proxy', 1);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { success: false, message: 'Too many requests, please try again later' },
});

const strictLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { success: false, message: 'Too many requests, slow down' },
});

const paidApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, code: 'API_RATE_LIMITED', message: 'API rate limit exceeded. Try again shortly.' },
});

const aiConcurrency = new Set();
const aiRequestGuard = (req, res, next) => {
  const identity = req.auth?.userId || req.ip;
  if (aiConcurrency.has(identity)) {
    return res.status(429).json({
      success: false,
      code: 'AI_REQUEST_IN_PROGRESS',
      message: 'Your previous assistant request is still being processed. Please wait a moment.',
      retryAfterSeconds: 2,
    });
  }

  aiConcurrency.add(identity);
  res.on('finish', () => aiConcurrency.delete(identity));
  next();
};

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Upload limit reached. Try again later.' },
});

// Security headers
if (process.env.NODE_ENV === 'production') {
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    noSniff: true,
    xssFilter: true,
  }));
} else {
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));
}

const allowedOrigins = [
  'http://localhost:3000',
  'https://neoverse-store.vercel.app',
  'https://neoverse.sujit.top',
]

// Add production frontend URL if configured
if (process.env.FRONTEND_URL) {
  allowedOrigins.push(process.env.FRONTEND_URL)
}

// Fail closed if no frontend URL is configured in production
if (process.env.NODE_ENV === 'production' && !process.env.FRONTEND_URL) {
  console.error('FRONTEND_URL must be set in production environment');
  process.exit(1);
}

app.use(cors({
  origin: (origin, cb) => {
    // Allow requests with no origin (mobile apps, server-to-server)
    if (!origin) return cb(null, true);

    if (allowedOrigins.includes(origin)) return cb(null, true);

    // Block unknown origins
    cb(new Error('Origin is not allowed by CORS'));
  },
  credentials: true,
}));

app.use(morgan('dev'));

// Health and status routes sit before every rate limiter, so Render's
// frequent health checks are never answered with 429.
app.get('/api', (req, res) => {
  res.json({ message: 'NeoVerse Store API is running', source: 'neoverse-catalog' });
});

app.get('/api/health', (req, res) => {
  const redisService = require('./services/redisService');
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    redis: redisService.getClient() ? 'connected' : 'disconnected',
    kafka: isEnabled() ? 'connected' : 'disabled',
  });
});

// Paid API limiters (applied before general limiter, so specific limits win)
app.use('/api/ai', paidApiLimiter, aiRequestGuard);
app.use('/api/upload', uploadLimiter);
app.use('/api/email', strictLimiter);
app.use('/api/stripe/checkout', paidApiLimiter);

app.use('/api', limiter);

// Raw body routes (webhooks) must be before JSON middleware
app.use('/api/webhooks', webhookRoutes);
app.use('/api/stripe/webhook', require('./routes/stripeWebhookRoutes'));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/api/users', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/products', reviewRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/newsletter', newsletterRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/upload', cloudinaryRoutes);
app.use('/api/stripe', stripeRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/email', resendRoutes);
app.use('/api/user', userRoutes);
app.use('/api/cart', cartRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB');

    await initRedis();
    const kafka = await initKafka();

    process.on('SIGTERM', async () => {
      console.log('[Shutdown] Graceful shutdown...');
      await disconnectKafka();
      await disconnectRedis();
      process.exit(0);
    });

    const count = await Product.countDocuments();
    if (count === 0) {
      console.log('Database empty — syncing curated NeoVerse catalog...');
      try {
        const result = await syncProductsAndCategories();
        console.log(`Sync complete: ${result.products} products, ${result.categories} categories`);
      } catch (err) {
        console.error('Initial sync failed:', err.message);
      }
    } else {
      console.log(`Database has ${count} products — skipping sync`);
    }
    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT} in ${process.env.NODE_ENV} mode`);
    });

    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use. Stop the existing backend process or run this server with a different PORT.`);
        process.exitCode = 1;
        return;
      }

      console.error('Server failed to start:', error.message);
      process.exitCode = 1;
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });
