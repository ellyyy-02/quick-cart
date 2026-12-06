import { Router } from 'express';
import pool from '../config/mysql.js';
import { requireAuth } from '../middleware/auth.js';
import { handleDbError } from '../utils/mysqlError.js';

const router = Router();

// ==================== SHOPPING CART (MySQL: cart_items) ====================

router.get('/cart', requireAuth, async (req, res) => {
  try {
    const [items] = await pool.query(
      `SELECT c.cart_item_id, c.product_id, c.quantity, c.added_at,
              p.name, p.price, p.stock_quantity, p.archived_at,
              cat.name AS category_name,
              ROUND(p.price * c.quantity, 2) AS line_subtotal
         FROM cart_items c
         JOIN products p ON p.product_id = c.product_id
         JOIN categories cat ON cat.category_id = p.category_id
        WHERE c.user_id = ?
        ORDER BY c.cart_item_id ASC`,
      [req.user.user_id]
    );
    const subtotal = Number(items.reduce((sum, i) => sum + Number(i.line_subtotal), 0).toFixed(2));
    res.json({ items, subtotal });
  } catch (err) {
    handleDbError(res, err);
  }
});

// Add item to cart — upserts quantity on UNIQUE (user_id, product_id) (BR-3)
router.post('/cart', requireAuth, async (req, res) => {
  try {
    const { product_id, quantity = 1 } = req.body;
    await pool.execute(
      `INSERT INTO cart_items (user_id, product_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      [req.user.user_id, Number(product_id), Number(quantity)]
    );
    res.status(201).json({ message: 'Added to cart.' });
  } catch (err) {
    handleDbError(res, err);
  }
});

// Update cart quantity (Enforces BR-3 CHECK quantity >= 1; allows testing > stock for BR-4 trigger demo at checkout!)
router.put('/cart/:cartItemId', requireAuth, async (req, res) => {
  try {
    const { quantity } = req.body;
    await pool.execute(
      'UPDATE cart_items SET quantity = ? WHERE cart_item_id = ? AND user_id = ?',
      [Number(quantity), req.params.cartItemId, req.user.user_id]
    );
    res.json({ updated: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

router.delete('/cart/:cartItemId', requireAuth, async (req, res) => {
  try {
    await pool.execute('DELETE FROM cart_items WHERE cart_item_id = ? AND user_id = ?', [
      req.params.cartItemId,
      req.user.user_id
    ]);
    res.json({ deleted: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

// ==================== DELIVERY ADDRESSES (MySQL: addresses) ====================

router.get('/addresses', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT address_id, user_id, recipient_name, contact_number, address_line,
              barangay, city, province, postal_code, is_default,
              fn_calculate_shipping_fee(province, city, 1.00) AS base_shipping_fee
         FROM addresses
        WHERE user_id = ?
        ORDER BY is_default DESC, address_id ASC`,
      [req.user.user_id]
    );
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

// Create delivery address (Enforces BR-2 single default address via uq_addresses_one_default!)
router.post('/addresses', requireAuth, async (req, res) => {
  try {
    const {
      recipient_name,
      contact_number,
      address_line,
      barangay,
      city,
      province,
      postal_code,
      is_default = false,
      replace_default = false
    } = req.body;

    // Optional clean swap when user explicitly opts to replace default; otherwise let BR-2 trigger directly
    if (is_default && replace_default) {
      await pool.execute('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.user_id]);
    }

    const [result] = await pool.execute(
      `INSERT INTO addresses (user_id, recipient_name, contact_number, address_line, barangay, city, province, postal_code, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.user_id,
        recipient_name?.trim(),
        contact_number?.trim(),
        address_line?.trim(),
        barangay?.trim(),
        city?.trim(),
        province?.trim(),
        postal_code?.trim(),
        is_default ? 1 : 0
      ]
    );

    const [rows] = await pool.query('SELECT * FROM addresses WHERE address_id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

router.delete('/addresses/:id', requireAuth, async (req, res) => {
  try {
    await pool.execute('DELETE FROM addresses WHERE address_id = ? AND user_id = ?', [
      req.params.id,
      req.user.user_id
    ]);
    res.json({ deleted: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

export default router;
