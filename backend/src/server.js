const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

// Load environment variables from backend/.env regardless of cwd
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const translationRoutes = require('./routes/translationRoutes');
const { isApiKeyConfigured } = require('./config/openai');

const app = express();
const PORT = Number.parseInt(process.env.PORT, 10) || 5000;

// Basic in-memory rate limiter for translation requests (30 requests / minute / IP)
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 30;
const requestLog = new Map();

function translateRateLimiter(req, res, next) {
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const timestamps = (requestLog.get(clientIp) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );

  if (timestamps.length >= RATE_LIMIT_MAX) {
    return res.status(429).json({
      success: false,
      error: 'Too many translation requests. Please wait a minute and try again.',
    });
  }

  timestamps.push(now);
  requestLog.set(clientIp, timestamps);
  return next();
}

// Periodically prune expired rate-limit entries to prevent memory growth
setInterval(() => {
  const now = Date.now();
  for (const [ip, timestamps] of requestLog.entries()) {
    const active = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (active.length === 0) {
      requestLog.delete(ip);
    } else {
      requestLog.set(ip, active);
    }
  }
}, RATE_LIMIT_WINDOW_MS).unref();

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// Configure CORS
const allowedOriginsEnv = (process.env.ALLOWED_ORIGINS || '').trim();
const allowedOrigins = allowedOriginsEnv
  ? allowedOriginsEnv.split(',').map((origin) => origin.trim()).filter(Boolean)
  : null;

app.use(
  cors({
    origin: allowedOrigins || true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  })
);

// Parse JSON requests with size limit
app.use(express.json({ limit: '64kb' }));

// Handle malformed JSON payloads cleanly
app.use((err, _req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: 'Malformed JSON request body.',
    });
  }
  return next(err);
});

// Apply rate limiter specifically to POST /api/translate
app.use('/api/translate', translateRateLimiter);

// API routes
app.use('/api', translationRoutes);

// Handle unknown /api routes cleanly
app.use('/api', (_req, res) => {
  return res.status(404).json({
    success: false,
    error: 'API endpoint not found.',
  });
});

// Serve frontend static files
const frontendDir = path.resolve(__dirname, '../../frontend');
app.use(express.static(frontendDir));

app.get('/', (_req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`HindiTranslate AI server running at http://localhost:${PORT}`);
  if (!isApiKeyConfigured()) {
    console.warn(
      'Warning: OPENAI_API_KEY is not set in backend/.env. Add your key to enable live translations.'
    );
  }
});
