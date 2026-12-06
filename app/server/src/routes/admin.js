import { Router } from 'express';
import pool from '../config/mysql.js';
import { getReviewsCollection } from '../config/mongo.js';
import { requireAdmin } from '../middleware/auth.js';
import { handleDbError } from '../utils/mysqlError.js';

const router = Router();

// GET /api/admin/dashboard — Combines MySQL KPIs + fn_get_customer_total_spent + MongoDB Atlas review metrics
router.get('/dashboard', requireAdmin, async (_req, res) => {
  try {
    const [[kpi]] = await pool.query(`
      SELECT
        (SELECT COALESCE(SUM(o.total_amount), 0)
           FROM orders o JOIN transactions t ON t.order_id = o.order_id
          WHERE o.status <> 'Cancelled' AND t.payment_status = 'Paid') AS paid_revenue,
        (SELECT COUNT(*) FROM orders) AS total_orders,
        (SELECT COUNT(*) FROM orders WHERE status = 'Pending') AS pending_orders,
        (SELECT COUNT(*) FROM products WHERE archived_at IS NULL) AS active_products,
        (SELECT COUNT(*) FROM products WHERE archived_at IS NULL AND stock_quantity <= 20) AS low_stock_count,
        (SELECT COUNT(*) FROM users WHERE role = 'Customer') AS customer_count
    `);

    const [ordersByStatus] = await pool.query(
      'SELECT status, COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS total FROM orders GROUP BY status'
    );

    const [lowStock] = await pool.query(
      `SELECT p.product_id, p.name, p.stock_quantity, p.price, c.name AS category_name
         FROM products p JOIN categories c ON c.category_id = p.category_id
        WHERE p.archived_at IS NULL AND p.stock_quantity <= 25
        ORDER BY p.stock_quantity ASC
        LIMIT 8`
    );

    // Uses MySQL Stored Function fn_get_customer_total_spent()
    const [topCustomers] = await pool.query(
      `SELECT u.user_id, u.full_name, u.email,
              COUNT(o.order_id) AS order_count,
              fn_get_customer_total_spent(u.user_id) AS total_paid_spend
         FROM users u
         LEFT JOIN orders o ON o.user_id = u.user_id
        WHERE u.role = 'Customer'
        GROUP BY u.user_id, u.full_name, u.email
        ORDER BY total_paid_spend DESC
        LIMIT 8`
    );

    const [recentSales] = await pool.query(
      `SELECT o.order_id, o.order_number, o.order_date, u.full_name AS customer_name,
              o.subtotal, o.discount_amount, o.shipping_fee, o.total_amount, o.status,
              t.payment_method, t.payment_status
         FROM orders o
         JOIN users u ON u.user_id = o.user_id
         LEFT JOIN transactions t ON t.order_id = o.order_id
        ORDER BY o.order_date DESC
        LIMIT 15`
    );

    // Live MongoDB Atlas review metrics
    let mongoStats = { connected: false, totalReviews: 0, unrepliedReviews: 0, lowRatedReviews: 0 };
    try {
      const col = getReviewsCollection();
      const [totalReviews, unrepliedReviews, lowRatedReviews] = await Promise.all([
        col.countDocuments(),
        col.countDocuments({ adminReply: { $exists: false } }),
        col.countDocuments({ rating: { $lte: 2 } })
      ]);
      mongoStats = { connected: true, totalReviews, unrepliedReviews, lowRatedReviews };
    } catch {
      // Keep dashboard responsive even if Atlas is temporarily unreachable
    }

    res.json({ kpi, ordersByStatus, lowStock, topCustomers, recentSales, mongoStats });
  } catch (err) {
    handleDbError(res, err);
  }
});

// GET /api/admin/orders — All customer orders (MySQL)
router.get('/orders', requireAdmin, async (_req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email,
              a.city, a.province, v.code AS voucher_code,
              t.transaction_reference, t.payment_method, t.payment_status
         FROM orders o
         JOIN users u ON u.user_id = o.user_id
         JOIN addresses a ON a.address_id = o.address_id
         LEFT JOIN vouchers v ON v.voucher_id = o.voucher_id
         LEFT JOIN transactions t ON t.order_id = o.order_id
        ORDER BY o.order_date DESC, o.order_id DESC`
    );
    res.json(orders);
  } catch (err) {
    handleDbError(res, err);
  }
});

// PATCH /api/admin/orders/:orderId/status
// Calls MySQL Stored Procedure sp_update_order_status (Enforces BR-5 & BR-7 state machine with SIGNAL)
router.patch('/orders/:orderId/status', requireAdmin, async (req, res) => {
  const { status = null, payment_status = null } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.query('CALL sp_update_order_status(?, ?, ?, @out_msg)', [
      Number(req.params.orderId),
      status || null,
      payment_status || null
    ]);
    const [outRows] = await conn.query('SELECT @out_msg AS message');
    res.json({ procedure: 'sp_update_order_status', message: outRows[0].message });
  } catch (err) {
    handleDbError(res, err, 'Failed to update order status.');
  } finally {
    conn.release();
  }
});

// ==================== VOUCHERS MANAGEMENT (MySQL: vouchers) ====================

router.get('/vouchers', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM vouchers ORDER BY voucher_id DESC');
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

router.post('/vouchers', requireAdmin, async (req, res) => {
  try {
    const {
      code,
      title,
      discount_type,
      discount_value,
      min_spend = 0,
      max_discount = null,
      usage_limit = null,
      per_user_limit = 1,
      starts_at,
      ends_at
    } = req.body;

    const [result] = await pool.execute(
      `INSERT INTO vouchers (code, title, discount_type, discount_value, min_spend, max_discount, usage_limit, per_user_limit, starts_at, ends_at, is_active)
       VALUES (UPPER(TRIM(?)), ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        code,
        title?.trim(),
        discount_type,
        Number(discount_value),
        Number(min_spend),
        max_discount === '' || max_discount === null ? null : Number(max_discount),
        usage_limit === '' || usage_limit === null ? null : Number(usage_limit),
        Number(per_user_limit),
        starts_at,
        ends_at
      ]
    );
    const [rows] = await pool.query('SELECT * FROM vouchers WHERE voucher_id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

router.patch('/vouchers/:id/toggle', requireAdmin, async (req, res) => {
  try {
    await pool.execute('UPDATE vouchers SET is_active = IF(is_active = 1, 0, 1) WHERE voucher_id = ?', [
      req.params.id
    ]);
    const [rows] = await pool.query('SELECT * FROM vouchers WHERE voucher_id = ?', [req.params.id]);
    res.json(rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

export default router;
