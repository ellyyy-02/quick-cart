import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  ShoppingCart,
  Sparkles,
  Package,
  Truck,
  Tag,
  ShieldCheck,
  Star,
  ArrowRight,
  SlidersHorizontal
} from 'lucide-react';
import { apiRequest, formatPhp } from '../api';
import { useAuth } from '../context/AuthContext';
import { AlertBanner } from '../components/UiBits';

const CATEGORY_GRADIENTS = [
  'from-teal-600 to-emerald-700',
  'from-sky-600 to-indigo-700',
  'from-amber-600 to-orange-700',
  'from-violet-600 to-purple-700',
  'from-rose-600 to-pink-700'
];

const HERO_SPOTLIGHT = [
  {
    id: 1,
    name: 'AeroPhone X14 5G',
    tag: 'Flagship',
    price: 18999,
    img: '/uploads/products/aerophone_x14_main.jpg'
  },
  {
    id: 2,
    name: 'NovaBook Pro 14',
    tag: 'Ultrabook',
    price: 36500,
    img: '/uploads/products/novabook_pro14_main.jpg'
  },
  {
    id: 4,
    name: 'KeyCraft 75% RGB',
    tag: 'Mechanical',
    price: 2890,
    img: '/uploads/products/keycraft_kb_main.jpg'
  },
  {
    id: 3,
    name: 'PulseBuds ANC',
    tag: 'Audio',
    price: 2499,
    img: '/uploads/products/pulsebuds_anc_main.jpg'
  }
];

function ProductThumb({ product, grad }) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = product.default_image;

  if (!src || imgFailed) {
    return (
      <div className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${grad} text-white`}>
        <Package className="h-11 w-11 opacity-85" />
        <span className="mt-1 font-mono text-[11px] opacity-75">ID #{product.product_id}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={product.name}
      loading="lazy"
      onError={() => setImgFailed(true)}
      className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-105"
    />
  );
}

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
      setAlert({ type: 'success', message: `Added "${product.name}" to your cart.` });
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const scrollToCatalog = () => {
    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      {/* Editorial Flagship Hero */}
      <section className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-teal-950 to-emerald-900 p-6 text-white shadow-xl sm:p-8 lg:p-10">
        {/* Subtle decorative glow accents */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-teal-400/15 blur-3xl" />

        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left Copy */}
          <div className="lg:col-span-6">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200">
                <Sparkles className="h-3.5 w-3.5" /> QuickCart PH Flagship Store
              </span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12]">
              Modern Tech,{' '}
              <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-200 bg-clip-text text-transparent">
                Delivered Fast.
              </span>
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Shop curated smartphones, ultrabooks, mechanical keyboards, and everyday accessories with real-time stock
              availability, nationwide shipping, and verified customer reviews.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                onClick={scrollToCatalog}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-300"
              >
                Explore Catalog <ArrowRight className="h-4 w-4" />
              </button>
              <Link
                to="/cart"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                <Tag className="h-4 w-4 text-amber-300" /> Promo: <span className="font-mono text-amber-200">SAVE200</span>
              </Link>
            </div>

            <div className="mt-7 grid grid-cols-3 gap-4 border-t border-white/10 pt-5">
              <div>
                <div className="text-lg font-extrabold text-white sm:text-xl">14+</div>
                <div className="text-[11px] text-teal-200/80">Curated Tech Gear</div>
              </div>
              <div>
                <div className="text-lg font-extrabold text-emerald-300 sm:text-xl">₱5,000+</div>
                <div className="text-[11px] text-teal-200/80">Free PH Shipping</div>
              </div>
              <div>
                <div className="text-lg font-extrabold text-amber-300 sm:text-xl">4.7★</div>
                <div className="text-[11px] text-teal-200/80">Verified Reviews</div>
              </div>
            </div>
          </div>

          {/* Right Interactive Product Showcase Bento */}
          <div className="lg:col-span-6">
            <div className="grid grid-cols-2 gap-3">
              {HERO_SPOTLIGHT.map((item) => (
                <Link
                  key={item.id}
                  to={`/products/${item.id}`}
                  className="group relative overflow-hidden rounded-2xl border border-white/15 bg-white/10 p-2 backdrop-blur-md transition duration-300 hover:-translate-y-1 hover:border-emerald-300/50 hover:bg-white/15"
                >
                  <div className="aspect-[4/3] overflow-hidden rounded-xl bg-slate-100">
                    <img
                      src={item.img}
                      alt={item.name}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 px-1 pb-0.5">
                    <div className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                        {item.tag}
                      </span>
                      <span className="block truncate text-xs font-bold text-white">{item.name}</span>
                    </div>
                    <span className="shrink-0 rounded-lg bg-slate-950/60 px-2 py-0.5 text-[11px] font-bold text-emerald-200">
                      {formatPhp(item.price)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Storefront Value Pillars */}
      <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Truck className="h-5 w-5" />
          </span>
          <div>
            <div className="text-xs font-bold text-slate-900">Nationwide PH Shipping</div>
            <div className="text-[11px] text-slate-500">From ₱35 Mandaue · Free ₱5,000+</div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <Tag className="h-5 w-5" />
          </span>
          <div>
            <div className="text-xs font-bold text-slate-900">Instant Promo Vouchers</div>
            <div className="text-[11px] text-slate-500">Try WELCOME10, SAVE200, CEBU15</div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <div className="text-xs font-bold text-slate-900">Real-Time Stock Sync</div>
            <div className="text-[11px] text-slate-500">Guaranteed authentic &amp; in-stock gear</div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <Star className="h-5 w-5" />
          </span>
          <div>
            <div className="text-xs font-bold text-slate-900">Verified Buyer Reviews</div>
            <div className="text-[11px] text-slate-500">Authentic ratings &amp; customer photos</div>
          </div>
        </div>
      </section>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} />

      {/* Catalog Section Anchor */}
      <div id="catalog-section" className="scroll-mt-20">
        {/* Category Quick Pills */}
        <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setCategoryId('')}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              categoryId === ''
                ? 'bg-teal-700 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:text-teal-700'
            }`}
          >
            All Gear
          </button>
          {categories.map((c) => {
            const active = String(categoryId) === String(c.category_id);
            return (
              <button
                key={c.category_id}
                onClick={() => setCategoryId(active ? '' : String(c.category_id))}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:text-teal-700'
                }`}
              >
                {c.name} <span className={`ml-1 ${active ? 'text-teal-200' : 'text-slate-400'}`}>({c.product_count})</span>
              </button>
            );
          })}
        </div>

        {/* Search & Sort Toolbar */}
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search AeroPhone, laptops, mechanical keyboards, chargers..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-3 text-sm text-slate-900 transition focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="hidden h-4 w-4 text-slate-400 sm:block" />
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-teal-600 focus:bg-white focus:outline-none"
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
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="featured">Featured First</option>
              <option value="newest">Newest Arrivals</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Section Header */}
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {categoryId
              ? categories.find((c) => String(c.category_id) === String(categoryId))?.name || 'Products'
              : 'Featured & All Products'}
          </h2>
          <span className="text-xs font-medium text-slate-500">
            Showing {products.length} product{products.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3">
                <div className="aspect-[4/3] animate-pulse rounded-xl bg-slate-200" />
                <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-slate-200" />
                <div className="mt-2 h-3 w-full animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white py-14 text-center text-sm text-slate-500">
            No matching products found. Try clearing your search or category filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((p) => {
              const grad = CATEGORY_GRADIENTS[p.category_id % CATEGORY_GRADIENTS.length];
              const outOfStock = p.stock_quantity <= 0;
              const lowStock = !outOfStock && p.stock_quantity <= 15;
              return (
                <div
                  key={p.product_id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-teal-300/80 hover:shadow-lg"
                >
                  <Link
                    to={`/products/${p.product_id}`}
                    className="relative block aspect-[4/3] w-full overflow-hidden bg-slate-100"
                  >
                    <ProductThumb product={p} grad={grad} />

                    {/* Top Overlay Badges */}
                    <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
                      <span className="truncate rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800 shadow-xs backdrop-blur-sm">
                        {p.category_name}
                      </span>
                      {p.is_featured === 1 && (
                        <span className="shrink-0 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-950 shadow-xs">
                          Featured
                        </span>
                      )}
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col p-4">
                    <Link
                      to={`/products/${p.product_id}`}
                      className="text-[15px] font-bold leading-snug text-slate-900 transition group-hover:text-teal-700"
                    >
                      {p.name}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">{p.description}</p>

                    <div className="mt-auto pt-4">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-lg font-extrabold tracking-tight text-teal-700">
                          {formatPhp(p.price)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            outOfStock
                              ? 'bg-rose-50 text-rose-700'
                              : lowStock
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              outOfStock ? 'bg-rose-500' : lowStock ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                          />
                          {outOfStock ? 'Out of Stock' : `${p.stock_quantity} left`}
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <Link
                          to={`/products/${p.product_id}`}
                          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-800"
                        >
                          Details &amp; Reviews
                        </Link>
                        <button
                          onClick={() => handleAddToCart(p)}
                          disabled={outOfStock}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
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
    </div>
  );
}
