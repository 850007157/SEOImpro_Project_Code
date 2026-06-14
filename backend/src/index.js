require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const analyseRoutes = require('./routes/analyse');
const chatRoutes = require('./routes/chat');
const aiFeaturesRoutes = require('./routes/aiFeatures');

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Security middleware ───────────────────────────
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: false,
}));

// ─── Serve screenshots as static files ─────────────
app.use('/screenshots', express.static(path.join(__dirname, '../public/screenshots')));
// ─── CORS ──────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ─── Body parsing ─────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// ─── Logging ──────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// ─── Global rate limiting ─────────────────────────
app.use(rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
}));

// ─── Routes ───────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/analyse', analyseRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/ai-features', aiFeaturesRoutes);

// ─── Health check ─────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || 'development',
  });
});

// ─── 404 handler ──────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// ─── Error handler ────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'An internal error occurred'
      : err.message,
  });
});

// ─── Start server ─────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 SEO Pro Backend running on http://localhost:${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🤖 AI: ${process.env.GEMINI_API_KEY ? 'Gemini enabled' : 'No API key (set GEMINI_API_KEY)'}`);
  console.log(`🗄️  DB: ${process.env.DB_HOST}/${process.env.DB_NAME}\n`);
});

module.exports = app;
