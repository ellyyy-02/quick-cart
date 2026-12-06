import { Router } from 'express';
import { ObjectId } from 'mongodb';
import pool from '../config/mysql.js';
import { getReviewsCollection } from '../config/mongo.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = Router();

// GET /api/reviews/product/:productId — Read product reviews from MongoDB Atlas
router.get('/product/:productId', async (req, res) => {
  try {
    const productId = Number(req.params.productId);
    const col = getReviewsCollection();
    const reviews = await col.find({ productId }).sort({ createdAt: -1 }).toArray();

    const total = reviews.length;
    const average =
      total === 0 ? 0 : Number((reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / total).toFixed(1));

    res.json({ source: 'MongoDB Atlas (quickcart_nosql.product_reviews)', total, average, reviews });
  } catch (err) {
    res.status(500).json({ error: `MongoDB Atlas read error: ${err.message}` });
  }
});

// POST /api/reviews — Save a new customer product review directly to MongoDB Atlas
router.post('/', requireAuth, async (req, res) => {
  try {
    const { productId, rating, comment, imageUrl, imageCaption, tags, variantPurchased } = req.body;
    const numericRating = Number(rating);

    if (!productId || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ error: 'Product ID and star rating (1 to 5) are required.' });
    }
    if (!comment?.trim()) {
      return res.status(400).json({ error: 'Please write a review comment.' });
    }

    // Cross-database check: verify in MySQL if customer purchased this product
    const [purchaseRows] = await pool.query(
      `SELECT 1 FROM orders o
         JOIN order_items oi ON oi.order_id = o.order_id
        WHERE o.user_id = ? AND oi.product_id = ? AND o.status <> 'Cancelled'
        LIMIT 1`,
      [req.user.user_id, Number(productId)]
    );

    const doc = {
      productId: Number(productId),
      userId: req.user.user_id,
      reviewerName: req.user.full_name,
      rating: numericRating,
      comment: comment.trim(),
      verifiedPurchase: purchaseRows.length > 0,
      helpfulCount: 0,
      createdAt: new Date()
    };

    // Flexible optional fields (only stored when provided — showcasing MongoDB document flexibility)
    if (variantPurchased?.trim()) {
      doc.variantPurchased = variantPurchased.trim();
    }
    if (imageUrl?.trim()) {
      doc.images = [
        {
          fileName: imageUrl.trim().split('/').pop() || 'review_photo.jpg',
          url: imageUrl.trim(),
          caption: imageCaption?.trim() || 'Customer photo'
        }
      ];
    }
    if (Array.isArray(tags) && tags.length > 0) {
      doc.tags = tags.map((t) => String(t).trim()).filter(Boolean);
    }

    const col = getReviewsCollection();
    const result = await col.insertOne(doc);

    res.status(201).json({
      message: 'Review saved directly to MongoDB Atlas!',
      insertedId: result.insertedId,
      review: { _id: result.insertedId, ...doc }
    });
  } catch (err) {
    res.status(500).json({ error: `MongoDB Atlas write error: ${err.message}` });
  }
});

// PATCH /api/reviews/:id/helpful — Increment helpfulCount in MongoDB Atlas ($inc)
router.patch('/:id/helpful', async (req, res) => {
  try {
    const col = getReviewsCollection();
    const result = await col.findOneAndUpdate(
      { _id: new ObjectId(req.params.id) },
      { $inc: { helpfulCount: 1 } },
      { returnDocument: 'after' }
    );
    if (!result) return res.status(404).json({ error: 'Review not found.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reviews/admin/all — Admin review moderation feed from MongoDB Atlas + MySQL product names
router.get('/admin/all', requireAdmin, async (req, res) => {
  try {
    const { filter = 'all' } = req.query;
    const query = {};
    if (filter === 'low') query.rating = { $lte: 2 };
    if (filter === 'unreplied') query.adminReply = { $exists: false };
    if (filter === 'photos') query['images.0'] = { $exists: true };

    const col = getReviewsCollection();
    const reviews = await col.find(query).sort({ createdAt: -1 }).toArray();

    // Enrich productId references with product names from MySQL
    const [products] = await pool.query('SELECT product_id, name FROM products');
    const productMap = new Map(products.map((p) => [p.product_id, p.name]));

    const enriched = reviews.map((r) => ({
      ...r,
      productName: productMap.get(r.productId) || `Product #${r.productId}`
    }));

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: `MongoDB Atlas error: ${err.message}` });
  }
});

// PATCH /api/reviews/:id/reply — Admin adds/updates embedded adminReply sub-document in MongoDB Atlas
router.patch('/:id/reply', requireAdmin, async (req, res) => {
  try {
    const { message } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: 'Reply message is required.' });

    const col = getReviewsCollection();
    const updated = await col.findOneAndUpdate(
      { _id: new ObjectId(req.params.id) },
      {
        $set: {
          adminReply: {
            adminUserId: req.user.user_id,
            adminName: req.user.full_name,
            message: message.trim(),
            repliedAt: new Date()
          }
        }
      },
      { returnDocument: 'after' }
    );
    if (!updated) return res.status(404).json({ error: 'Review not found.' });
    res.json({ message: 'Admin reply embedded in MongoDB Atlas document!', review: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/reviews/:id — Admin deletes review from MongoDB Atlas (deleteOne)
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const col = getReviewsCollection();
    const result = await col.deleteOne({ _id: new ObjectId(req.params.id) });
    if (result.deletedCount === 0) return res.status(404).json({ error: 'Review not found.' });
    res.json({ deleted: true, deletedCount: result.deletedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
