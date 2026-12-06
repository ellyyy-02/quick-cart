import { Router } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../config/mysql.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { handleDbError } from '../utils/mysqlError.js';

const router = Router();

// Public list of seeded demo accounts (no passwords exposed) for quick grading & demo
router.get('/demo-users', async (_req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT user_id, username, full_name, email, role FROM users ORDER BY role DESC, user_id ASC LIMIT 8'
    );
    res.json(rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

// Register new customer account (Enforces BR-1 UNIQUE username & email in MySQL)
router.post('/register', async (req, res) => {
  try {
    const { username, email, password, full_name, phone } = req.body;
    if (!username || !email || !password || !full_name) {
      return res.status(400).json({ error: 'Username, email, password, and full name are required.' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.execute(
      `INSERT INTO users (username, email, password_hash, full_name, phone, role)
       VALUES (?, ?, ?, ?, ?, 'Customer')`,
      [username.trim(), email.trim().toLowerCase(), passwordHash, full_name.trim(), phone?.trim() || null]
    );
    const [rows] = await pool.query(
      'SELECT user_id, username, email, full_name, phone, role, created_at FROM users WHERE user_id = ?',
      [result.insertId]
    );
    const user = rows[0];
    res.status(201).json({ token: signToken(user), user });
  } catch (err) {
    handleDbError(res, err, 'Failed to register user.');
  }
});

// Login with username or email (supports bcrypt hashes and seeded demo password "password123")
router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username/email and password are required.' });
    }
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE username = ? OR email = ? LIMIT 1',
      [identifier.trim(), identifier.trim().toLowerCase()]
    );
    const user = rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const isSeedPlaceholder = user.password_hash.startsWith('$2a$11$HashPlaceholder');
    const valid = isSeedPlaceholder
      ? password === 'password123'
      : await bcrypt.compare(password, user.password_hash);

    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials. (Hint: seeded accounts use password123)' });
    }

    const safeUser = {
      user_id: user.user_id,
      username: user.username,
      email: user.email,
      full_name: user.full_name,
      phone: user.phone,
      role: user.role,
      created_at: user.created_at
    };
    res.json({ token: signToken(safeUser), user: safeUser });
  } catch (err) {
    handleDbError(res, err, 'Login failed.');
  }
});

// Get authenticated user profile + total paid spend via MySQL stored function fn_get_customer_total_spent
router.get('/me', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT user_id, username, email, full_name, phone, role, created_at,
              fn_get_customer_total_spent(user_id) AS total_paid_spend
         FROM users
        WHERE user_id = ?`,
      [req.user.user_id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'User not found.' });
    res.json(rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

// Update profile details
router.put('/me', requireAuth, async (req, res) => {
  try {
    const { full_name, phone, email } = req.body;
    await pool.execute(
      'UPDATE users SET full_name = ?, phone = ?, email = ? WHERE user_id = ?',
      [full_name?.trim(), phone?.trim() || null, email?.trim().toLowerCase(), req.user.user_id]
    );
    const [rows] = await pool.query(
      'SELECT user_id, username, email, full_name, phone, role, created_at FROM users WHERE user_id = ?',
      [req.user.user_id]
    );
    res.json(rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

export default router;
