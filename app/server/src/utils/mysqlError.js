/**
 * Translates MySQL SIGNAL (errno 1644), UNIQUE (1062), CHECK (3819),
 * and Foreign Key RESTRICT (1451) errors into clear HTTP responses so
 * database-enforced business rules display cleanly in the QuickCart UI.
 */
export function handleDbError(res, err, fallbackMessage = 'Database operation failed.') {
  console.error('[DB Error]', err?.errno || err?.code, err?.sqlMessage || err?.message);

  // MySQL SIGNAL SQLSTATE '45000' from Triggers or Stored Procedures
  if (err?.errno === 1644 || err?.sqlState === '45000') {
    return res.status(400).json({
      error: err.sqlMessage || err.message,
      dbRule: true,
      sqlState: '45000',
      errno: 1644,
      source: 'MySQL Trigger / Stored Procedure (SIGNAL)'
    });
  }

  // UNIQUE constraint violation (BR-1, BR-2, BR-3, BR-5, BR-6, BR-8)
  if (err?.errno === 1062 || err?.code === 'ER_DUP_ENTRY') {
    const msg = err.sqlMessage || '';
    let friendly = `Duplicate value violates a unique database constraint: ${msg}`;
    if (msg.includes('uq_addresses_one_default')) {
      friendly = 'BR-2 Violation: A customer can only have one default delivery address at a time.';
    } else if (msg.includes('uq_users_email')) {
      friendly = 'BR-1 Violation: This email address is already registered.';
    } else if (msg.includes('uq_users_username')) {
      friendly = 'BR-1 Violation: This username is already taken.';
    } else if (msg.includes('uq_cart_items_user_prod')) {
      friendly = 'BR-3 Violation: This product is already in your shopping cart.';
    } else if (msg.includes('uq_vouchers_code')) {
      friendly = 'BR-6 Violation: A voucher with this code already exists.';
    } else if (msg.includes('uq_product_images_one_default')) {
      friendly = 'BR-8 Violation: This product already has a default display image.';
    }
    return res.status(409).json({
      error: friendly,
      dbRule: true,
      sqlState: err.sqlState || '23000',
      errno: 1062,
      source: 'MySQL UNIQUE Constraint'
    });
  }

  // Foreign key RESTRICT violation (BR-8)
  if (err?.errno === 1451 || err?.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({
      error: 'BR-8 Violation: This record cannot be deleted because it is referenced by existing products or orders (ON DELETE RESTRICT).',
      dbRule: true,
      sqlState: '23000',
      errno: 1451,
      source: 'MySQL Foreign Key (ON DELETE RESTRICT)'
    });
  }

  // CHECK constraint violation (BR-3, BR-4, BR-6)
  if (err?.errno === 3819 || err?.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return res.status(400).json({
      error: `Database CHECK constraint violated: ${err.sqlMessage || err.message}`,
      dbRule: true,
      sqlState: 'HY000',
      errno: 3819,
      source: 'MySQL CHECK Constraint'
    });
  }

  return res.status(500).json({ error: err?.message || fallbackMessage });
}
