import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ShoppingCart, Store, User, LayoutDashboard, Package, ClipboardList, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, cartCount, health, logout } = useAuth();
  const navigate = useNavigate();

  const linkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
      isActive ? 'bg-teal-800 text-white' : 'text-teal-50 hover:bg-teal-700/70'
    }`;

  return (
    <header className="no-print sticky top-0 z-30 border-b border-teal-800 bg-teal-700 text-white shadow">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 font-bold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-teal-700">
            <Store className="h-5 w-5" />
          </span>
          <div>
            <div className="text-base leading-none">QuickCart</div>
            <div className="text-[10px] font-medium text-teal-200">MySQL + MongoDB Atlas</div>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1">
          <NavLink to="/" end className={linkClass}>
            <Store className="h-4 w-4" /> Storefront
          </NavLink>
          <NavLink to="/cart" className={linkClass}>
            <ShoppingCart className="h-4 w-4" /> Cart
            {cartCount > 0 && (
              <span className="ml-0.5 rounded-full bg-amber-400 px-1.5 py-0.2 text-xs font-bold text-slate-900">
                {cartCount}
              </span>
            )}
          </NavLink>
          <NavLink to="/account" className={linkClass}>
            <User className="h-4 w-4" /> {user ? user.username : 'Account / Login'}
          </NavLink>

          {user?.role === 'Admin' && (
            <>
              <span className="mx-1 h-5 w-px bg-teal-500/60" />
              <NavLink to="/admin" end className={linkClass}>
                <LayoutDashboard className="h-4 w-4" /> Dashboard
              </NavLink>
              <NavLink to="/admin/catalog" className={linkClass}>
                <Package className="h-4 w-4" /> Catalog
              </NavLink>
              <NavLink to="/admin/operations" className={linkClass}>
                <ClipboardList className="h-4 w-4" /> Operations
              </NavLink>
            </>
          )}
        </nav>

        <div className="flex items-center gap-2 text-xs">
          {health && (
            <div className="hidden items-center gap-1.5 rounded-full bg-teal-800/80 px-2.5 py-1 md:flex">
              <span
                className={`h-2 w-2 rounded-full ${health.mysql?.connected ? 'bg-emerald-400' : 'bg-rose-400'}`}
                title="MySQL Status"
              />
              <span className="text-teal-100">MySQL</span>
              <span className="text-teal-500">|</span>
              <span
                className={`h-2 w-2 rounded-full ${health.mongodb?.connected ? 'bg-emerald-400' : 'bg-rose-400'}`}
                title="MongoDB Atlas Status"
              />
              <span className="text-teal-100">Atlas</span>
            </div>
          )}

          {user && (
            <button
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="inline-flex items-center gap-1 rounded-md bg-teal-800 px-2.5 py-1.5 text-xs font-semibold text-teal-100 hover:bg-teal-900"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
