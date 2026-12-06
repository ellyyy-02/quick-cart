import { Router } from 'express';
import pool from '../config/mysql.js';
import { requireAuth } from '../middleware/auth.js';
import { handleDbError } from '../utils/mysqlError.js';

const router = Router();

// POST /api/orders/preview
// Uses MySQL Stored Functions: fn_calculate_shipping_fee() and fn_calculate_voucher_discount()
router.post('/preview', requireAuth, async (req, res) => {
  try {
    const { address_id, voucher_code } = req.body;

    const [cartRows] = await pool.query(
      `SELECT COALESCE(SUM(p.price * c.quantity), 0) AS subtotal, COUNT(*) AS item_count
         FROM cart_items c
         JOIN products p ON p.product_id = c.product_id
        WHERE c.user_id = ?`,
      [req.user.user_id]
    );
    const subtotal = Number(cartRows[0]?.subtotal || 0);
    const itemCount = Number(cartRows[0]?.item_count || 0);

    let shipping_fee = 0;
    let shipping_discount = 0;
    let payable_shipping = 0;

    if (address_id) {
      const [shipRows] = await pool.query(
        `SELECT fn_calculate_shipping_fee(province, city, 1.00) AS base_fee,
                fn_calculate_shipping_fee(province, city, ?)    AS payable_fee
           FROM addresses
          WHERE address_id = ? AND user_id = ?`,
        [subtotal, Number(address_id), req.user.user_id]
      );
      if (shipRows[0]) {
        shipping_fee = Number(shipRows[0].base_fee);
        payable_shipping = Number(shipRows[0].payable_fee);
        shipping_discount = Number(Math.max(0, shipping_fee - payable_shipping).toFixed(2));
      }
    }

    let discount_amount = 0;
    let voucher_status = null;
    if (voucher_code?.trim()) {
      const [vRows] = await pool.query(
        `SELECT voucher_id, code, title, is_active, starts_at, ends_at, min_spend, usage_limit, used_count,
                fn_calculate_voucher_discount(voucher_id, ?) AS computed_discount
           FROM vouchers
          WHERE code = UPPER(TRIM(?))`,
        [subtotal, voucher_code]
      );
      const v = vRows[0];
      const now = new Date();
      if (!v) {
        voucher_status = { valid: false, message: 'Voucher code not found.' };
      } else if (!v.is_active) {
        voucher_status = { valid: false, message: 'Voucher is currently disabled.' };
      } else if (now < new Date(v.starts_at) || now > new Date(v.ends_at)) {
        voucher_status = { valid: false, message: 'Voucher is expired or not yet active.' };
      } else if (v.usage_limit !== null && v.used_count >= v.usage_limit) {
        voucher_status = { valid: false, message: 'Voucher global usage limit reached.' };
      } else if (subtotal < Number(v.min_spend)) {
        voucher_status = { valid: false, message: `Minimum spend is PHP ${Number(v.min_spend).toFixed(2)}.` };
      } else {
        discount_amount = Number(v.computed_discount);
        voucher_status = { valid: true, code: v.code, title: v.title, discount: discount_amount };
      }
    }

    const total_amount = Number((subtotal - discount_amount + payable_shipping).toFixed(2));
    res.json({
      item_count: itemCount,
      subtotal,
      discount_amount,
      shipping_fee,
      shipping_discount,
      payable_shipping,
      total_amount,
      voucher_status
    });
  } catch (err) {
    handleDbError(res, err);
  }
});

// POST /api/orders
// Calls MySQL Stored Procedure sp_place_order (IN + OUT parameters)
// Triggers fired automatically inside sp_place_order:
//   - trg_before_order_item_insert (BR-4: SIGNAL error if stock < quantity or archived)
//   - trg_after_order_item_insert  (BR-4: automatically deducts products.stock_quantity)
router.post('/', requireAuth, async (req, res) => {
  const { address_id, payment_method = 'GCash', voucher_code = null } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.query(
      'CALL sp_place_order(?, ?, ?, ?, @out_order_id, @out_order_number, @out_total)',
      [req.user.user_id, Number(address_id), payment_method, voucher_code?.trim() || null]
    );
    const [outRows] = await conn.query(
      'SELECT @out_order_id AS order_id, @out_order_number AS order_number, @out_total AS total_amount'
    );
    res.status(201).json({
      message: 'Order placed successfully via MySQL stored procedure sp_place_order!',
      procedure: 'sp_place_order',
      ...outRows[0]
    });
  } catch (err) {
    handleDbError(res, err, 'Failed to place order.');
  } finally {
    conn.release();
  }
});

// GET /api/orders/my — Customer's order history + items + payment transaction (MySQL)
router.get('/my', requireAuth, async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT o.*, a.recipient_name, a.city, a.province,
              v.code AS voucher_code,
              t.transaction_reference, t.payment_method, t.payment_status
         FROM orders o
         JOIN addresses a ON a.address_id = o.address_id
         LEFT JOIN vouchers v ON v.voucher_id = o.voucher_id
         LEFT JOIN transactions t ON t.order_id = o.order_id
        WHERE o.user_id = ?
        ORDER BY o.order_date DESC, o.order_id DESC`,
      [req.user.user_id]
    );

    if (orders.length > 0) {
      const orderIds = orders.map((o) => o.order_id);
      const [items] = await pool.query(
        `SELECT oi.*, p.name AS product_name
           FROM order_items oi
           JOIN products p ON p.product_id = oi.product_id
          WHERE oi.order_id IN (?)`,
        [orderIds]
      );
      const map = new Map();
      for (const item of items) {
        if (!map.has(item.order_id)) map.set(item.order_id, []);
        map.get(item.order_id).push(item);
      }
      for (const order of orders) {
        order.items = map.get(order.order_id) || [];
      }
    }

    res.json(orders);
  } catch (err) {
    handleDbError(res, err);
  }
});

// POST /api/orders/:orderId/cancel
// Calls MySQL Stored Procedure sp_cancel_order (Enforces BR-7 with SIGNAL + auto restock & voucher release)
router.post('/:orderId/cancel', requireAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.query('CALL sp_cancel_order(?, ?, @out_msg)', [
      req.user.user_id,
      Number(req.params.orderId)
    ]);
    const [outRows] = await conn.query('SELECT @out_msg AS message');
    res.json({ procedure: 'sp_cancel_order', message: outRows[0].message });
  } catch (err) {
    handleDbError(res, err, 'Failed to cancel order.');
  } finally {
    conn.release();
  }
});

export default router;
