import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import StorefrontPage from './pages/StorefrontPage';
import ProductDetailPage from './pages/ProductDetailPage';
import AccountPage from './pages/AccountPage';
import CartCheckoutPage from './pages/CartCheckoutPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminCatalogPage from './pages/AdminCatalogPage';
import AdminOperationsPage from './pages/AdminOperationsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-slate-50">
          <Navbar />
          <main className="flex-1 pb-12">
            <Routes>
              {/* Screen 1: Storefront & Product Catalog */}
              <Route path="/" element={<StorefrontPage />} />
              {/* Screen 2: Product Detail & Customer Reviews (MySQL + MongoDB Atlas) */}
              <Route path="/products/:id" element={<ProductDetailPage />} />
              {/* Screen 3: Authentication & Customer Account */}
              <Route path="/account" element={<AccountPage />} />
              {/* Screen 4: Shopping Cart & Checkout */}
              <Route path="/cart" element={<CartCheckoutPage />} />
              {/* Screen 5: Admin Dashboard & Sales Reports */}
              <Route path="/admin" element={<AdminDashboardPage />} />
              {/* Screen 6: Admin Products, Categories & Inventory */}
              <Route path="/admin/catalog" element={<AdminCatalogPage />} />
              {/* Screen 7: Admin Orders, Vouchers & Review Moderation */}
              <Route path="/admin/operations" element={<AdminOperationsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <footer className="no-print border-t border-slate-200 bg-white py-6 text-xs text-slate-500">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4">
              <div>
                <span className="font-bold text-slate-800">QuickCart PH</span> &middot; Modern Tech &amp; Electronics Store
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <span>
                  Vouchers: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-teal-700">WELCOME10</code>{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-teal-700">SAVE200</code>{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-teal-700">CEBU15</code>
                </span>
                <span>Free PH Shipping ₱5,000+</span>
              </div>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
