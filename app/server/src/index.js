import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { testMySqlConnection } from './config/mysql.js';
import { ensureMySqlBootstrapped } from './config/bootstrapMysql.js';
import { connectMongo, testMongoConnection } from './config/mongo.js';

import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import cartRoutes from './routes/cart.js';
import orderRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import reviewRoutes from './routes/reviews.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 4000);

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true
  })
);
app.use(express.json());

// Ensure MongoDB Atlas is lazily connected before routes that read/write reviews
async function ensureMongo(_req, _res, next) {
  try {
    await connectMongo();
  } catch {
    // Route handlers surface clear MongoDB error messages if unavailable
  }
  next();
}

// Live dual-database health check (MySQL 8.0 + MongoDB Atlas)
app.get('/api/health', async (_req, res) => {
  const status = { ok: true, mysql: null, mongodb: null };
  try {
    status.mysql = { connected: true, ...(await testMySqlConnection()) };
  } catch (err) {
    status.ok = false;
    status.mysql = { connected: false, error: err.message };
  }
  try {
    status.mongodb = { connected: true, ...(await testMongoConnection()) };
  } catch (err) {
    status.ok = false;
    status.mongodb = { connected: false, error: err.message };
  }
  res.status(status.ok ? 200 : 503).json(status);
});

app.use('/api/auth', authRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/shop', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', ensureMongo, adminRoutes);
app.use('/api/reviews', ensureMongo, reviewRoutes);

// Serve built React frontend in production (unified single-service deployment)
const clientDistDir = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(path.join(clientDistDir, 'index.html'))) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'API endpoint not found.' });
    }
    return res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

async function start() {
  try {
    await ensureMySqlBootstrapped();
    const my = await testMySqlConnection();
    console.log(`[MySQL] Connected to database "${my.db}" (MySQL ${my.version})`);
  } catch (err) {
    console.warn(`[MySQL] Warning: could not connect at startup (${err.message}). Check environment variables.`);
  }

  try {
    const mg = await testMongoConnection();
    console.log(`[MongoDB Atlas] Connected to "${mg.db}" (${mg.reviewCount} product_reviews documents)`);
  } catch (err) {
    console.warn(`[MongoDB Atlas] Warning: could not connect at startup (${err.message}). Check environment variables.`);
  }

  // Ensure MongoDB connection stays initialized when configured
  connectMongo().catch(() => {});

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QuickCart API running on port ${PORT}`);
  });
}

start();
