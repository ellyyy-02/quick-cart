import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Archive, RotateCcw } from 'lucide-react';
import { apiRequest, formatPhp } from '../api';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, DbBadge } from '../components/UiBits';

export default function AdminCatalogPage() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [alert, setAlert] = useState(null);

  const [newCat, setNewCat] = useState('');
  const [prodForm, setProdForm] = useState({
    category_id: '1',
    name: '',
    description: '',
    price: '999',
    stock_quantity: '20',
    is_featured: false,
    image_url: ''
  });

  const loadData = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([
        apiRequest('/catalog/products?includeArchived=true&sort=newest'),
        apiRequest('/catalog/categories')
      ]);
      setProducts(p);
      setCategories(c);
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'Admin') loadData();
  }, [user, loadData]);

  if (user?.role !== 'Admin') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-sm font-semibold text-rose-700">Admin access required.</p>
        <Link to="/account" className="mt-3 inline-block rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">
          Sign in as Admin
        </Link>
      </div>
    );
  }

  const handleAddCategory = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/catalog/categories', { method: 'POST', body: { name: newCat } });
      setNewCat('');
      setAlert({ type: 'success', message: 'Category created in MySQL categories table.' });
      await loadData();
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const handleDeleteCategory = async (catId) => {
    try {
      await apiRequest(`/catalog/categories/${catId}`, { method: 'DELETE' });
      setAlert({ type: 'success', message: 'Category deleted.' });
      await loadData();
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/catalog/products', { method: 'POST', body: prodForm });
      setProdForm({ ...prodForm, name: '', description: '', image_url: '' });
      setAlert({ type: 'success', message: 'Product added to MySQL products table!' });
      await loadData();
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const adjustStock = async (p, delta) => {
    try {
      await apiRequest(`/catalog/products/${p.product_id}/stock`, {
        method: 'PATCH',
        body: { stock_quantity: Number(p.stock_quantity) + delta }
      });
      setAlert({ type: 'success', message: `Updated stock for "${p.name}" to ${Number(p.stock_quantity) + delta}.` });
      await loadData();
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const toggleArchive = async (p) => {
    try {
      await apiRequest(`/catalog/products/${p.product_id}/archive`, {
        method: 'PATCH',
        body: { archived: !p.archived_at }
      });
      setAlert({ type: 'success', message: p.archived_at ? `Restored "${p.name}".` : `Archived "${p.name}".` });
      await loadData();
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  };

  const handleDeleteProduct = async (p) => {
    try {
      await apiRequest(`/catalog/products/${p.product_id}`, { method: 'DELETE' });
      setAlert({ type: 'success', message: `Deleted "${p.name}".` });
      await loadData();
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Screen 6 &bull; Admin Products, Categories &amp; Inventory
          </p>
          <h1 className="text-2xl font-bold text-slate-900">Catalog &amp; Inventory Management</h1>
        </div>
        <DbBadge type="mysql" label="MySQL: products, categories, product_images (BR-4 & BR-8)" />
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} />

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create Product Form */}
        <form
          onSubmit={handleCreateProduct}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm lg:col-span-7"
        >
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-teal-700" /> Add New Product
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              required
              placeholder="Product Name"
              value={prodForm.name}
              onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <select
              value={prodForm.category_id}
              onChange={(e) => setProdForm({ ...prodForm, category_id: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2"
            >
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={2}
            placeholder="Product Description"
            value={prodForm.description}
            onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <div className="grid grid-cols-3 gap-2.5">
            <input
              required
              type="number"
              step="0.01"
              placeholder="Price (PHP)"
              value={prodForm.price}
              onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              required
              type="number"
              placeholder="Initial Stock"
              value={prodForm.stock_quantity}
              onChange={(e) => setProdForm({ ...prodForm, stock_quantity: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              placeholder="Default Image URL (optional)"
              value={prodForm.image_url}
              onChange={(e) => setProdForm({ ...prodForm, image_url: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={prodForm.is_featured}
                onChange={(e) => setProdForm({ ...prodForm, is_featured: e.target.checked })}
              />
              Mark as Featured Product
            </label>
            <button className="rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800">
              Save Product
            </button>
          </div>
        </form>

        {/* Categories Manager */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm lg:col-span-5">
          <h2 className="mb-3 text-sm font-bold text-slate-900">Categories ({categories.length})</h2>
          <form onSubmit={handleAddCategory} className="mb-3 flex gap-2">
            <input
              required
              placeholder="New category name..."
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5"
            />
            <button className="rounded-lg bg-teal-700 px-3 py-1.5 font-semibold text-white hover:bg-teal-800">
              Add
            </button>
          </form>
          <div className="max-h-48 space-y-1.5 overflow-y-auto">
            {categories.map((c) => (
              <div key={c.category_id} className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5">
                <span className="font-medium text-slate-800">
                  {c.name} <span className="text-slate-400">({c.product_count})</span>
                </span>
                <button
                  onClick={() => handleDeleteCategory(c.category_id)}
                  className="text-rose-600 hover:underline"
                  title="Deleting a category with products tests BR-8 ON DELETE RESTRICT"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-base font-bold text-slate-900">Product Inventory ({products.length} items)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Product</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2 text-right">Price</th>
                <th className="px-3 py-2 text-center">Stock &amp; Adjust</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.product_id} className={p.archived_at ? 'bg-slate-50 opacity-70' : ''}>
                  <td className="px-3 py-2 font-mono text-slate-500">#{p.product_id}</td>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {p.name}
                    {p.archived_at && (
                      <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        Archived
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-slate-500">{p.category_name}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold">{formatPhp(p.price)}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => adjustStock(p, -5)}
                        className="rounded border border-slate-300 px-2 py-0.5 font-mono font-bold hover:bg-slate-100"
                        title="Dropping below 0 tests BR-4 CHECK (stock_quantity >= 0)"
                      >
                        -5
                      </button>
                      <span className="w-10 text-center font-mono font-bold text-teal-700">{p.stock_quantity}</span>
                      <button
                        onClick={() => adjustStock(p, +5)}
                        className="rounded border border-slate-300 px-2 py-0.5 font-mono font-bold hover:bg-slate-100"
                      >
                        +5
                      </button>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => toggleArchive(p)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {p.archived_at ? <RotateCcw className="h-3 w-3" /> : <Archive className="h-3 w-3" />}
                        {p.archived_at ? 'Restore' : 'Archive'}
                      </button>
                      <button
                        onClick={() => handleDeleteProduct(p)}
                        className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        title="Deleting a product with historical orders tests BR-8 ON DELETE RESTRICT"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
