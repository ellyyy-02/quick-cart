import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ShoppingCart, Star, ThumbsUp, MessageSquare, Image as ImageIcon, CheckCircle } from 'lucide-react';
import { apiRequest, formatDate, formatPhp } from '../api';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, DbBadge } from '../components/UiBits';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { user, refreshCartCount } = useAuth();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [reviewData, setReviewData] = useState({ total: 0, average: 0, reviews: [] });
  const [qty, setQty] = useState(1);
  const [alert, setAlert] = useState(null);

  // New MongoDB Atlas review form state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [variantPurchased, setVariantPurchased] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [prod, revs] = await Promise.all([
        apiRequest(`/catalog/products/${id}`),
        apiRequest(`/reviews/product/${id}`)
      ]);
      setProduct(prod);
      setReviewData(revs);
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }, [id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddToCart = async () => {
    if (!user) {
      navigate('/account');
      return;
    }
    try {
      await apiRequest('/shop/cart', {
        method: 'POST',
        body: { product_id: product.product_id, quantity: Number(qty) }
      });
      await refreshCartCount();
      setAlert({ type: 'success', message: `Added ${qty} × "${product.name}" to your MySQL shopping cart.` });
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/account');
      return;
    }
    setSubmitting(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await apiRequest('/reviews', {
        method: 'POST',
        body: {
          productId: Number(id),
          rating: Number(rating),
          comment,
          variantPurchased,
          imageUrl,
          imageCaption,
          tags
        }
      });

      setComment('');
      setVariantPurchased('');
      setImageUrl('');
      setImageCaption('');
      setTagsInput('');
      setAlert({
        type: 'success',
        message: 'Review saved directly to MongoDB Atlas (quickcart_nosql.product_reviews)!',
        detail: `MongoDB Document _id: ObjectId("${res.insertedId}") — Refresh Atlas Browse Collections to verify.`
      });
      await loadAll();
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleHelpful = async (reviewId) => {
    try {
      await apiRequest(`/reviews/${reviewId}/helpful`, { method: 'PATCH' });
      await loadAll();
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  };

  if (!product) {
    return <div className="mx-auto max-w-5xl px-4 py-10 text-sm text-slate-500">Loading product...</div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Storefront
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Screen 2 &bull; Product Detail &amp; Reviews</span>
          <DbBadge type="both" />
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} />

      {/* Product Info Card (MySQL) */}
      <div className="mb-8 grid grid-cols-1 gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-xl bg-gradient-to-br from-teal-700 to-emerald-800 p-6 text-white">
          <div className="flex items-center justify-between">
            <span className="rounded bg-white/20 px-2.5 py-1 text-xs font-semibold">{product.category_name}</span>
            <DbBadge type="mysql" label="Product Record: MySQL" />
          </div>
          <div className="my-8">
            <p className="font-mono text-xs text-teal-200">PRODUCT #{product.product_id}</p>
            <h1 className="mt-1 text-2xl font-bold">{product.name}</h1>
          </div>
          <div className="text-xs text-teal-100">
            Stored Images ({product.images?.length || 0}):{' '}
            <span className="font-mono">{product.images?.[0]?.image_url || 'Default catalog image'}</span>
          </div>
        </div>

        <div className="flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" /> {reviewData.average} ({reviewData.total}{' '}
                Atlas reviews)
              </span>
              {product.archived_at && (
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">Archived</span>
              )}
            </div>

            <p className="mt-4 text-3xl font-extrabold text-teal-700">{formatPhp(product.price)}</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{product.description}</p>

            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
              <span className="font-semibold text-slate-700">Available Stock (MySQL): </span>
              <span className="font-mono font-bold text-teal-700">{product.stock_quantity} units</span>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3">
            <input
              type="number"
              min="1"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
            <button
              onClick={handleAddToCart}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              <ShoppingCart className="h-4 w-4" /> Add to Cart
            </button>
          </div>
        </div>
      </div>

      {/* Reviews Section (MongoDB Atlas) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Write a Review Form -> Saves to MongoDB Atlas */}
        <div className="lg:col-span-2">
          <div className="rounded-xl border border-emerald-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Write a Review</h2>
              <DbBadge type="mongo" label="Writes to Atlas" />
            </div>

            {!user ? (
              <p className="text-sm text-slate-600">
                Please{' '}
                <Link to="/account" className="font-semibold text-teal-700 underline">
                  sign in
                </Link>{' '}
                to post a review to MongoDB Atlas.
              </p>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-3 text-sm">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Star Rating (1–5)</label>
                  <select
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {'★'.repeat(n)} ({n} Star{n > 1 ? 's' : ''})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Comment</label>
                  <textarea
                    required
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share your experience with this product..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Variant Purchased (optional flexible field)
                  </label>
                  <input
                    value={variantPurchased}
                    onChange={(e) => setVariantPurchased(e.target.value)}
                    placeholder="e.g. 128GB - Obsidian Black"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Tags — comma-separated (optional embedded array)
                  </label>
                  <input
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="fast-delivery, authentic, great-value"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Photo URL (optional)</label>
                    <input
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="/uploads/reviews/pic.jpg"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Photo Caption</label>
                    <input
                      value={imageCaption}
                      onChange={(e) => setImageCaption(e.target.value)}
                      placeholder="Unboxed item"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-emerald-700 py-2 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {submitting ? 'Saving to MongoDB Atlas...' : 'Post Review to MongoDB Atlas'}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Live Review Feed from MongoDB Atlas */}
        <div className="lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              Customer Reviews ({reviewData.total})
            </h2>
            <DbBadge type="mongo" label="Collection: quickcart_nosql.product_reviews" />
          </div>

          {reviewData.reviews.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No reviews in MongoDB Atlas yet for Product #{product.product_id}. Be the first to review!
            </div>
          ) : (
            <div className="space-y-4">
              {reviewData.reviews.map((rev) => (
                <div key={rev._id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{rev.reviewerName}</span>
                        {rev.verifiedPurchase && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle className="h-3 w-3" /> Verified Purchase
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-bold text-amber-500">{'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}</span>
                        <span>&bull; {formatDate(rev.createdAt)}</span>
                        {rev.variantPurchased && <span>&bull; {rev.variantPurchased}</span>}
                      </div>
                    </div>
                    <span className="font-mono text-[10px] text-slate-400">_id: {rev._id}</span>
                  </div>

                  <p className="mt-2.5 text-sm text-slate-700">{rev.comment}</p>

                  {Array.isArray(rev.tags) && rev.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {rev.tags.map((tag, idx) => (
                        <span key={idx} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {Array.isArray(rev.images) && rev.images.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {rev.images.map((img, idx) => (
                        <div
                          key={idx}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
                        >
                          <ImageIcon className="h-3.5 w-3.5 text-teal-600" />
                          <span className="font-mono text-[11px]">{img.fileName}</span>
                          {img.caption && <span className="text-slate-500">({img.caption})</span>}
                        </div>
                      ))}
                    </div>
                  )}

                  {rev.adminReply && (
                    <div className="mt-3 rounded-lg border-l-4 border-teal-600 bg-teal-50 p-3 text-xs">
                      <div className="mb-1 flex items-center gap-1.5 font-bold text-teal-900">
                        <MessageSquare className="h-3.5 w-3.5" />
                        QuickCart Admin Reply ({rev.adminReply.adminName || 'Store Admin'})
                      </div>
                      <p className="text-teal-800">{rev.adminReply.message}</p>
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                    <button
                      onClick={() => handleHelpful(rev._id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-teal-700"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" /> Helpful ({rev.helpfulCount || 0})
                    </button>
                    <span className="font-mono text-[11px] text-slate-400">
                      MySQL refs: productId={rev.productId}, userId={rev.userId}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
