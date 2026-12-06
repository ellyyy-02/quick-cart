import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DollarSign, ShoppingBag, AlertTriangle, MessageSquare, Printer } from 'lucide-react';
import { apiRequest, formatDate, formatPhp } from '../api';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, DbBadge, StatusPill } from '../components/UiBits';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    if (user?.role === 'Admin') {
      apiRequest('/admin/dashboard')
        .then(setData)
        .catch((err) => setAlert({ type: 'error', message: err.message }));
    }
  }, [user]);

  if (user?.role !== 'Admin') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-sm font-semibold text-rose-700">Admin access required.</p>
        <Link to="/account" className="mt-3 inline-block rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">
          Sign in as Admin (admin_andrew)
        </Link>
      </div>
    );
  }

  if (!data) {
    return <div className="mx-auto max-w-7xl px-4 py-10 text-sm text-slate-500">Loading admin dashboard...</div>;
  }

  const { kpi, ordersByStatus, lowStock, topCustomers, recentSales, mongoStats } = data;
  const maxStatusCount = Math.max(1, ...ordersByStatus.map((s) => Number(s.count)));

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Screen 5 &bull; Admin Dashboard &amp; Sales Reports</p>
          <h1 className="text-2xl font-bold text-slate-900">Store Analytics &amp; Sales Report</h1>
        </div>
        <div className="flex items-center gap-2">
          <DbBadge type="both" label="MySQL KPIs & Functions + MongoDB Atlas Reviews" />
          <button
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Printer className="h-3.5 w-3.5" /> Print / Save PDF Report
          </button>
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} />

      {/* KPI Row */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>PAID REVENUE (MYSQL)</span>
            <DollarSign className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-teal-700">{formatPhp(kpi.paid_revenue)}</p>
          <p className="mt-1 text-xs text-slate-500">{kpi.customer_count} registered customers</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>TOTAL ORDERS (MYSQL)</span>
            <ShoppingBag className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{kpi.total_orders}</p>
          <p className="mt-1 text-xs text-amber-700 font-medium">{kpi.pending_orders} pending action</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>LOW-STOCK PRODUCTS (MYSQL)</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-700">{kpi.low_stock_count}</p>
          <p className="mt-1 text-xs text-slate-500">Out of {kpi.active_products} active catalog items</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
            <span>REVIEWS (MONGODB ATLAS)</span>
            <MessageSquare className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-900">{mongoStats.totalReviews}</p>
          <p className="mt-1 text-xs text-emerald-800">
            {mongoStats.unrepliedReviews} awaiting reply &bull; {mongoStats.lowRatedReviews} low-rated
          </p>
        </div>
      </div>

      {/* Middle Analytics Grid */}
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Orders by Status */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold text-slate-900">Orders by Status (MySQL)</h2>
          <div className="space-y-3">
            {ordersByStatus.map((row) => (
              <div key={row.status} className="text-xs">
                <div className="mb-1 flex items-center justify-between">
                  <StatusPill status={row.status} />
                  <span className="font-mono font-semibold text-slate-700">
                    {row.count} order(s) &bull; {formatPhp(row.total)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-teal-600"
                    style={{ width: `${Math.round((Number(row.count) / maxStatusCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Restock Watchlist (&le; 25 units)</h2>
            <Link to="/admin/catalog" className="no-print text-xs font-semibold text-teal-700 hover:underline">
              Manage Stock &rarr;
            </Link>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {lowStock.map((p) => (
              <div key={p.product_id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-semibold text-slate-900">{p.name}</span>
                  <span className="ml-2 text-slate-400">{p.category_name}</span>
                </div>
                <span className="rounded bg-amber-100 px-2 py-0.5 font-mono font-bold text-amber-800">
                  {p.stock_quantity} left
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Customers (Stored Function fn_get_customer_total_spent) */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Top Customers — Computed via MySQL Function <code className="font-mono text-teal-700">fn_get_customer_total_spent()</code>
          </h2>
          <DbBadge type="mysql" label="Stored Function in SELECT" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Email</th>
                <th className="px-3 py-2 text-right">Orders</th>
                <th className="px-3 py-2 text-right">Total Paid Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {topCustomers.map((c) => (
                <tr key={c.user_id}>
                  <td className="px-3 py-2 font-semibold text-slate-900">{c.full_name}</td>
                  <td className="px-3 py-2 text-slate-500">{c.email}</td>
                  <td className="px-3 py-2 text-right font-mono">{c.order_count}</td>
                  <td className="px-3 py-2 text-right font-mono font-bold text-teal-700">
                    {formatPhp(c.total_paid_spend)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sales Transactions Report Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-base font-bold text-slate-900">Recent Sales Transactions</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2">Order #</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Payment</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentSales.map((s) => (
                <tr key={s.order_id}>
                  <td className="px-3 py-2 font-mono font-bold text-slate-900">{s.order_number}</td>
                  <td className="px-3 py-2 text-slate-500">{formatDate(s.order_date)}</td>
                  <td className="px-3 py-2">{s.customer_name}</td>
                  <td className="px-3 py-2">
                    {s.payment_method} <StatusPill status={s.payment_status || 'Pending'} />
                  </td>
                  <td className="px-3 py-2">
                    <StatusPill status={s.status} />
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold text-teal-700">
                    {formatPhp(s.total_amount)}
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
