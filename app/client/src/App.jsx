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
        <div className="min-h-screen bg-slate-50">
          <Navbar />
          <main className="pb-12">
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
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
