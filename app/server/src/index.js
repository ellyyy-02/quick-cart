import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { testMySqlConnection } from './config/mysql.js';
import { connectMongo, testMongoConnection } from './config/mongo.js';

import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import cartRoutes from './routes/cart.js';
import orderRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import reviewRoutes from './routes/reviews.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true
  })
);
app.use(express.json());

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
app.use('/api/admin', adminRoutes);
app.use('/api/reviews', reviewRoutes);

async function start() {
  try {
    const my = await testMySqlConnection();
    console.log(`[MySQL] Connected to database "${my.db}" (MySQL ${my.version})`);
  } catch (err) {
    console.warn(`[MySQL] Warning: could not connect at startup (${err.message}). Check /app/server/.env`);
  }

  try {
    const mg = await testMongoConnection();
    console.log(`[MongoDB Atlas] Connected to "${mg.db}" (${mg.reviewCount} product_reviews documents)`);
  } catch (err) {
    console.warn(`[MongoDB Atlas] Warning: could not connect at startup (${err.message}). Check /app/server/.env`);
  }

  // Ensure MongoDB connection stays initialized when configured
  connectMongo().catch(() => {});

  app.listen(PORT, () => {
    console.log(`QuickCart API running at http://localhost:${PORT}`);
  });
}

start();
