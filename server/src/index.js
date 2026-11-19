import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import compression from 'compression';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';

import complaintRoutes from './routes/complaintRoutes.js';
import incidentRoutes from './routes/incidentRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import authRoutes from './routes/authRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Trust first upstream reverse proxy (Render, Vercel, AWS ALB, NGINX) for accurate client IP resolution
app.set('trust proxy', 1);

// Production Security Headers & Gzip/Brotli Compression
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false // Allows Leaflet tile maps, external font CDNs & base64 camera previews
  })
);
app.use(compression());

// Middleware
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
  : ['https://civiclens-pcmc.vercel.app', 'http://localhost:5173', 'http://localhost:3000'];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile clients, curl, or server-to-server)
      if (!origin) return callback(null, true);
      if (
        process.env.NODE_ENV !== 'production' ||
        allowedOrigins.includes(origin) ||
        allowedOrigins.includes('*')
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy blocked access from origin: ${origin}`));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

import { groqService } from './services/groqService.js';

// Health check endpoint with database connectivity state
app.get('/api/health', (req, res) => {
  const isDbReady = mongoose.connection.readyState === 1;
  res.status(isDbReady ? 200 : 503).json({
    status: isDbReady ? 'ok' : 'degraded',
    service: 'CivicLens API Server',
    database: isDbReady ? 'MongoDB Connected' : 'MongoDB Disconnected',
    readyState: mongoose.connection.readyState,
    timestamp: new Date().toISOString()
  });
});

// Groq AI Status endpoint
app.get('/api/groq/status', (req, res) => {
  res.json({
    success: true,
    groq: groqService.getStatus()
  });
});

// API Routes
app.use('/api/complaints', complaintRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/auth', authRoutes);

// 404 Handler for undefined API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `Endpoint ${req.originalUrl} not found` });
});

// Centralized Error Handling Middleware (Sanitizes stack traces & enforces clean JSON envelopes)
app.use((err, req, res, next) => {
  console.error('[UnhandledError]', err.name || 'Error', err.message);

  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: 'Payload Too Large: Uploaded payload exceeds maximum allowed size (15MB).'
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: 'Malformed JSON payload.'
    });
  }

  return res.status(err.status || 500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : (err.message || 'Internal server error')
  });
});

import { ensureSingleAdmin } from './services/adminService.js';
import { getValidatedJwtSecret } from './config/jwt.js';

// Start Server & Connect MongoDB
const startServer = async () => {
  // Enforce mandatory cryptographic secret configuration on startup
  getValidatedJwtSecret();
  await connectDB();
  await ensureSingleAdmin();
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`===============================================`);
    console.log(` CivicLens Backend Server running on port ${PORT}`);
    console.log(` Local:   http://localhost:${PORT}/api/health`);
    console.log(` MongoDB: ${process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/civiclens'}`);
    console.log(`===============================================`);
  });

  // Graceful Shutdown handling for SIGTERM and SIGINT (Render rolling deploys)
  const shutdown = (signal) => {
    console.log(`[Server] Received ${signal}. Starting graceful shutdown...`);
    server.close(async () => {
      console.log('[Server] HTTP listener closed cleanly.');
      try {
        await mongoose.connection.close(false);
        console.log('[Server] MongoDB connection closed cleanly.');
        process.exit(0);
      } catch (err) {
        console.error('[Server] Error closing database connection:', err);
        process.exit(1);
      }
    });

    // Enforce shutdown timeout of 10 seconds
    setTimeout(() => {
      console.error('[Server] Graceful shutdown timeout (10s) expired. Forcing exit.');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  return server;
};

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export { app, startServer };
export default app;
