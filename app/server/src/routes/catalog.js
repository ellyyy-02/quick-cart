import { Router } from 'express';
import pool from '../config/mysql.js';
import { requireAdmin } from '../middleware/auth.js';
import { handleDbError } from '../utils/mysqlError.js';

const router = Router();

// GET /api/catalog/categories — List categories with product counts (MySQL)
router.get('/categories', async (_req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT c.category_id, c.name, COUNT(p.product_id) AS product_count
         FROM categories c
         LEFT JOIN products p ON p.category_id = c.category_id AND p.archived_at IS NULL
        GROUP BY c.category_id, c.name
        ORDER BY c.name ASC`
    );
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

// POST /api/catalog/categories — Admin create category
router.post('/categories', requireAdmin, async (req, res) => {
  try {
    const { name } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Category name is required.' });
    const [result] = await pool.execute('INSERT INTO categories (name) VALUES (?)', [name.trim()]);
    res.status(201).json({ category_id: result.insertId, name: name.trim(), product_count: 0 });
  } catch (err) {
    handleDbError(res, err);
  }
});

// DELETE /api/catalog/categories/:id — Admin delete category (demonstrates BR-8 ON DELETE RESTRICT)
router.delete('/categories/:id', requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.execute('DELETE FROM categories WHERE category_id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Category not found.' });
    res.json({ deleted: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

// GET /api/catalog/products — Search, filter, sort catalog (MySQL)
router.get('/products', async (req, res) => {
  try {
    const { search = '', categoryId = '', sort = 'featured', includeArchived = 'false' } = req.query;
    const conditions = [];
    const params = [];

    if (includeArchived !== 'true') {
      conditions.push('p.archived_at IS NULL');
    }
    if (search.trim()) {
      conditions.push('(p.name LIKE ? OR p.description LIKE ?)');
      params.push(`%${search.trim()}%`, `%${search.trim()}%`);
    }
    if (categoryId) {
      conditions.push('p.category_id = ?');
      params.push(Number(categoryId));
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderMap = {
      featured: 'p.is_featured DESC, p.product_id ASC',
      newest: 'p.created_at DESC, p.product_id DESC',
      price_asc: 'p.price ASC',
      price_desc: 'p.price DESC',
      stock_asc: 'p.stock_quantity ASC'
    };
    const orderBy = orderMap[sort] || orderMap.featured;

    const [rows] = await pool.query(
      `SELECT p.product_id, p.category_id, c.name AS category_name, p.name, p.description,
              p.price, p.stock_quantity, p.is_featured, p.archived_at, p.created_at,
              (SELECT pi.image_url FROM product_images pi
                WHERE pi.product_id = p.product_id
                ORDER BY pi.is_default DESC, pi.image_id ASC LIMIT 1) AS default_image
         FROM products p
         JOIN categories c ON c.category_id = p.category_id
         ${where}
        ORDER BY ${orderBy}`,
      params
    );
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

// GET /api/catalog/products/:id — Single product + images (MySQL)
router.get('/products/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name
         FROM products p
         JOIN categories c ON c.category_id = p.category_id
        WHERE p.product_id = ?`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Product not found.' });
    const [images] = await pool.query(
      'SELECT image_id, product_id, image_url, is_default FROM product_images WHERE product_id = ? ORDER BY is_default DESC, image_id ASC',
      [req.params.id]
    );
    res.json({ ...rows[0], images });
  } catch (err) {
    handleDbError(res, err);
  }
});

// POST /api/catalog/products — Admin create product (BR-4 non-negative CHECK)
router.post('/products', requireAdmin, async (req, res) => {
  try {
    const { category_id, name, description, price, stock_quantity, is_featured, image_url } = req.body;
    const [result] = await pool.execute(
      `INSERT INTO products (category_id, name, description, price, stock_quantity, is_featured)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [Number(category_id), name?.trim(), description?.trim() || null, Number(price), Number(stock_quantity), is_featured ? 1 : 0]
    );
    if (image_url?.trim()) {
      await pool.execute(
        'INSERT INTO product_images (product_id, image_url, is_default) VALUES (?, ?, 1)',
        [result.insertId, image_url.trim()]
      );
    }
    const [rows] = await pool.query('SELECT * FROM products WHERE product_id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

// PUT /api/catalog/products/:id — Admin edit product
router.put('/products/:id', requireAdmin, async (req, res) => {
  try {
    const { category_id, name, description, price, stock_quantity, is_featured } = req.body;
    await pool.execute(
      `UPDATE products
          SET category_id = ?, name = ?, description = ?, price = ?, stock_quantity = ?, is_featured = ?
        WHERE product_id = ?`,
      [Number(category_id), name?.trim(), description?.trim() || null, Number(price), Number(stock_quantity), is_featured ? 1 : 0, req.params.id]
    );
    const [rows] = await pool.query('SELECT * FROM products WHERE product_id = ?', [req.params.id]);
    res.json(rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

// PATCH /api/catalog/products/:id/stock — Admin inventory adjustment (Enforces BR-4 CHECK stock_quantity >= 0)
router.patch('/products/:id/stock', requireAdmin, async (req, res) => {
  try {
    const { stock_quantity } = req.body;
    await pool.execute('UPDATE products SET stock_quantity = ? WHERE product_id = ?', [Number(stock_quantity), req.params.id]);
    const [rows] = await pool.query('SELECT product_id, name, stock_quantity FROM products WHERE product_id = ?', [req.params.id]);
    res.json(rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

// PATCH /api/catalog/products/:id/archive — Toggle soft-archive
router.patch('/products/:id/archive', requireAdmin, async (req, res) => {
  try {
    const { archived } = req.body;
    await pool.execute(
      'UPDATE products SET archived_at = ? WHERE product_id = ?',
      [archived ? new Date() : null, req.params.id]
    );
    const [rows] = await pool.query('SELECT product_id, name, archived_at FROM products WHERE product_id = ?', [req.params.id]);
    res.json(rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

// DELETE /api/catalog/products/:id — Demonstrates BR-8 ON DELETE RESTRICT when product has orders
router.delete('/products/:id', requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.execute('DELETE FROM products WHERE product_id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Product not found.' });
    res.json({ deleted: true });
  } catch (err) {
    handleDbError(res, err);
  }
});

export default router;
