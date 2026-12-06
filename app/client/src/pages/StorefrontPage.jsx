import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ShoppingCart, Sparkles, Package } from 'lucide-react';
import { apiRequest, formatPhp } from '../api';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, DbBadge } from '../components/UiBits';

// Clean category-themed accent gradients so cards always look sharp without broken external URLs
const CATEGORY_GRADIENTS = [
  'from-teal-600 to-emerald-700',
  'from-sky-600 to-indigo-700',
  'from-amber-600 to-orange-700',
  'from-violet-600 to-purple-700',
  'from-rose-600 to-pink-700'
];

export default function StorefrontPage() {
  const { user, refreshCartCount } = useAuth();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sort, setSort] = useState('featured');
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    apiRequest('/catalog/categories').then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (categoryId) params.set('categoryId', categoryId);
    params.set('sort', sort);

    apiRequest(`/catalog/products?${params.toString()}`)
      .then(setProducts)
      .catch((err) => setAlert({ type: 'error', message: err.message }))
      .finally(() => setLoading(false));
  }, [search, categoryId, sort]);

  const handleAddToCart = async (product) => {
    if (!user) {
      navigate('/account');
      return;
    }
    try {
      await apiRequest('/shop/cart', {
        method: 'POST',
        body: { product_id: product.product_id, quantity: 1 }
      });
      await refreshCartCount();
      setAlert({ type: 'success', message: `Added "${product.name}" to your cart (MySQL cart_items).` });
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      {/* Hero */}
      <div className="mb-6 rounded-2xl bg-gradient-to-r from-teal-700 via-teal-800 to-emerald-800 p-6 text-white shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold text-teal-100">
              <Sparkles className="h-3.5 w-3.5" /> Screen 1 &bull; Storefront &amp; Product Catalog
            </div>
            <h1 className="text-2xl font-bold sm:text-3xl">QuickCart E-Commerce Storefront</h1>
            <p className="mt-1 max-w-2xl text-sm text-teal-100">
              Browse live inventory stored in <strong>MySQL 8.0</strong>, inspect verified customer reviews from{' '}
              <strong>MongoDB Atlas</strong>, and enjoy free shipping across the Philippines on orders ₱5,000+.
            </p>
          </div>
          <DbBadge type="mysql" label="Catalog & Stock: MySQL 8.0" />
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} />

      {/* Search & Filter Bar */}
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search gadgets, keyboards, chargers, audio..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>

        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.category_id} value={c.category_id}>
              {c.name} ({c.product_count})
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        >
          <option value="featured">Featured First</option>
          <option value="newest">Newest Arrivals</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Loading catalog from MySQL...</div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
          No matching products found.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => {
            const grad = CATEGORY_GRADIENTS[p.category_id % CATEGORY_GRADIENTS.length];
            const outOfStock = p.stock_quantity <= 0;
            return (
              <div
                key={p.product_id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
              >
                <Link
                  to={`/products/${p.product_id}`}
                  className={`relative flex h-36 flex-col justify-between bg-gradient-to-br ${grad} p-4 text-white`}
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-black/25 px-2 py-0.5 text-[11px] font-medium">
                      {p.category_name}
                    </span>
                    {p.is_featured === 1 && (
                      <span className="rounded bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-slate-900">
                        Featured
                      </span>
                    )}
                  </div>
                  <div className="flex items-end justify-between">
                    <Package className="h-9 w-9 opacity-80" />
                    <span className="font-mono text-xs opacity-80">ID #{p.product_id}</span>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col p-4">
                  <Link
                    to={`/products/${p.product_id}`}
                    className="font-semibold text-slate-900 hover:text-teal-700"
                  >
                    {p.name}
                  </Link>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{p.description}</p>

                  <div className="mt-auto pt-4">
                    <div className="mb-3 flex items-baseline justify-between">
                      <span className="text-lg font-bold text-teal-700">{formatPhp(p.price)}</span>
                      <span
                        className={`text-xs font-semibold ${
                          outOfStock
                            ? 'text-rose-600'
                            : p.stock_quantity <= 15
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {outOfStock ? 'Out of Stock' : `${p.stock_quantity} in stock`}
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <Link
                        to={`/products/${p.product_id}`}
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Details &amp; Reviews
                      </Link>
                      <button
                        onClick={() => handleAddToCart(p)}
                        disabled={outOfStock}
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" /> Add
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
