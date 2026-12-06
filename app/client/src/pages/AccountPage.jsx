import { useEffect, useState, useCallback } from 'react';
import { UserCheck, MapPin, PackageCheck, XCircle, Plus } from 'lucide-react';
import { apiRequest, formatDate, formatPhp } from '../api';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, DbBadge, StatusPill } from '../components/UiBits';

export default function AccountPage() {
  const { user, loginWithToken, refreshUser } = useAuth();
  const [mode, setMode] = useState('login');
  const [demoUsers, setDemoUsers] = useState([]);
  const [alert, setAlert] = useState(null);

  // Auth form
  const [identifier, setIdentifier] = useState('maria_santos');
  const [password, setPassword] = useState('password123');
  const [regForm, setRegForm] = useState({ username: '', email: '', full_name: '', phone: '', password: '' });

  // Customer data
  const [addresses, setAddresses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [addrForm, setAddrForm] = useState({
    recipient_name: '',
    contact_number: '09171234567',
    address_line: '',
    barangay: '',
    city: 'Cebu City',
    province: 'Cebu',
    postal_code: '6000',
    is_default: false
  });

  useEffect(() => {
    if (!user) {
      apiRequest('/auth/demo-users').then(setDemoUsers).catch(() => {});
    }
  }, [user]);

  const loadAccountData = useCallback(async () => {
    if (!user) return;
    try {
      const [addrs, myOrders] = await Promise.all([
        apiRequest('/shop/addresses'),
        apiRequest('/orders/my')
      ]);
      setAddresses(addrs);
      setOrders(myOrders);
      setAddrForm((prev) => ({ ...prev, recipient_name: prev.recipient_name || user.full_name }));
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }, [user]);

  useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/auth/login', { method: 'POST', body: { identifier, password } });
      await loginWithToken(res.token, res.user);
      setAlert({ type: 'success', message: `Signed in as ${res.user.full_name} (${res.user.role}).` });
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  };

  const quickDemoLogin = async (username) => {
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: { identifier: username, password: 'password123' }
      });
      await loginWithToken(res.token, res.user);
      setAlert({ type: 'success', message: `Signed in as ${res.user.full_name} (${res.user.role}).` });
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/auth/register', { method: 'POST', body: regForm });
      await loginWithToken(res.token, res.user);
      setAlert({ type: 'success', message: 'Account created in MySQL users table!' });
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/shop/addresses', { method: 'POST', body: addrForm });
      setAlert({ type: 'success', message: 'Delivery address saved in MySQL addresses table.' });
      setAddrForm({ ...addrForm, address_line: '', barangay: '', is_default: false });
      await loadAccountData();
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const handleCancelOrder = async (orderId) => {
    try {
      const res = await apiRequest(`/orders/${orderId}/cancel`, { method: 'POST' });
      setAlert({
        type: 'success',
        message: res.message,
        detail: 'Executed MySQL Stored Procedure: CALL sp_cancel_order(user_id, order_id, @out_msg)'
      });
      await loadAccountData();
      await refreshUser();
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Screen 3 &bull; Authentication &amp; Customer Account</p>
            <h1 className="text-2xl font-bold text-slate-900">Sign In or Create a QuickCart Account</h1>
          </div>
          <DbBadge type="mysql" />
        </div>

        <AlertBanner alert={alert} onClose={() => setAlert(null)} />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex gap-2 border-b border-slate-200 pb-3">
              <button
                onClick={() => setMode('login')}
                className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                  mode === 'login' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                Sign In
              </button>
              <button
                onClick={() => setMode('register')}
                className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                  mode === 'register' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                Register (Tests BR-1)
              </button>
            </div>

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-3 text-sm">
                <div>
                  <label className="mb-1 block font-semibold">Username or Email</label>
                  <input
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Password</label>
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <p className="mt-1 text-xs text-slate-500">Seeded M3 accounts use password: <code className="font-mono font-bold">password123</code></p>
                </div>
                <button className="w-full rounded-lg bg-teal-700 py-2 font-semibold text-white hover:bg-teal-800">
                  Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-2.5 text-sm">
                <input
                  required
                  placeholder="Username (unique — BR-1)"
                  value={regForm.username}
                  onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  type="email"
                  placeholder="Email (unique — BR-1)"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  placeholder="Full Name"
                  value={regForm.full_name}
                  onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Phone (e.g. 09171234567)"
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  type="password"
                  placeholder="Password"
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <button className="w-full rounded-lg bg-teal-700 py-2 font-semibold text-white hover:bg-teal-800">
                  Create Account
                </button>
              </form>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-2 flex items-center gap-2 text-base font-bold text-slate-900">
              <UserCheck className="h-4 w-4 text-teal-700" /> 1-Click Demo Login (Seeded M3 Accounts)
            </h2>
            <p className="mb-3 text-xs text-slate-500">
              Quickly switch between Customer and Admin roles for testing screens, stored procedures, and triggers.
            </p>
            <div className="space-y-2">
              {demoUsers.map((u) => (
                <button
                  key={u.user_id}
                  onClick={() => quickDemoLogin(u.username)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:border-teal-500 hover:bg-teal-50"
                >
                  <div>
                    <div className="font-bold text-slate-900">{u.full_name}</div>
                    <div className="font-mono text-slate-500">{u.username} &bull; {u.email}</div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 font-bold ${
                      u.role === 'Admin' ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {u.role}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Screen 3 &bull; Authentication &amp; Customer Account</p>
          <h1 className="text-2xl font-bold text-slate-900">Welcome, {user.full_name}</h1>
          <p className="text-sm text-slate-500">
            @{user.username} &bull; {user.email} &bull; Role: <strong>{user.role}</strong> &bull; Total Paid Spend
            (MySQL <code className="font-mono">fn_get_customer_total_spent</code>):{' '}
            <strong className="text-teal-700">{formatPhp(user.total_paid_spend)}</strong>
          </p>
        </div>
        <DbBadge type="mysql" label="MySQL: users, addresses, orders, sp_cancel_order" />
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Saved Philippine Delivery Addresses */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
              <MapPin className="h-4 w-4 text-teal-700" /> Saved Delivery Addresses ({addresses.length})
            </h2>
            <div className="space-y-2.5">
              {addresses.map((a) => (
                <div key={a.address_id} className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{a.recipient_name}</span>
                    <div className="flex items-center gap-1.5">
                      {a.is_default === 1 && (
                        <span className="rounded bg-teal-100 px-2 py-0.5 font-bold text-teal-800">Default</span>
                      )}
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-600">
                        Base ship: {formatPhp(a.base_shipping_fee)}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-slate-600">
                    {a.address_line}, Brgy. {a.barangay}, {a.city}, {a.province} {a.postal_code}
                  </p>
                  <p className="text-slate-500">{a.contact_number}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddAddress} className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-xs">
              <div className="font-bold text-slate-800 flex items-center gap-1">
                <Plus className="h-3.5 w-3.5" /> Add New Delivery Address
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Recipient Name"
                  value={addrForm.recipient_name}
                  onChange={(e) => setAddrForm({ ...addrForm, recipient_name: e.target.value })}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  required
                  placeholder="Contact Number"
                  value={addrForm.contact_number}
                  onChange={(e) => setAddrForm({ ...addrForm, contact_number: e.target.value })}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <input
                required
                placeholder="Street / House No."
                value={addrForm.address_line}
                onChange={(e) => setAddrForm({ ...addrForm, address_line: e.target.value })}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Barangay"
                  value={addrForm.barangay}
                  onChange={(e) => setAddrForm({ ...addrForm, barangay: e.target.value })}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  required
                  placeholder="City (e.g. Mandaue City)"
                  value={addrForm.city}
                  onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Province (e.g. Cebu)"
                  value={addrForm.province}
                  onChange={(e) => setAddrForm({ ...addrForm, province: e.target.value })}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  required
                  placeholder="Postal Code"
                  value={addrForm.postal_code}
                  onChange={(e) => setAddrForm({ ...addrForm, postal_code: e.target.value })}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={addrForm.is_default}
                  onChange={(e) => setAddrForm({ ...addrForm, is_default: e.target.checked })}
                />
                Mark as default address <span className="text-slate-400">(Checking when one exists tests BR-2!)</span>
              </label>
              <button className="w-full rounded-lg bg-teal-700 py-2 font-semibold text-white hover:bg-teal-800">
                Save Address
              </button>
            </form>
          </div>
        </div>

        {/* Order History + sp_cancel_order */}
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
              <PackageCheck className="h-4 w-4 text-teal-700" /> Order History ({orders.length})
            </h2>

            {orders.length === 0 ? (
              <p className="text-sm text-slate-500">You have not placed any orders yet.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((o) => (
                  <div key={o.order_id} className="rounded-lg border border-slate-200 p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-slate-900">{o.order_number}</span>
                        <span className="ml-2 text-xs text-slate-500">{formatDate(o.order_date)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusPill status={o.status} />
                        <StatusPill status={o.payment_status || 'Pending'} />
                      </div>
                    </div>

                    <div className="mt-2 space-y-1 text-xs text-slate-600">
                      {o.items?.map((item) => (
                        <div key={item.order_item_id} className="flex justify-between">
                          <span>
                            {item.quantity} × {item.product_name}
                          </span>
                          <span className="font-mono">{formatPhp(item.line_subtotal)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                      <div>
                        <span className="text-slate-500">Total: </span>
                        <strong className="text-sm text-teal-700">{formatPhp(o.total_amount)}</strong>
                        {o.voucher_code && (
                          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-800">
                            Voucher: {o.voucher_code} (-{formatPhp(o.discount_amount)})
                          </span>
                        )}
                      </div>

                      {o.status !== 'Cancelled' && (
                        <button
                          onClick={() => handleCancelOrder(o.order_id)}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          title="Calls MySQL sp_cancel_order (Enforces BR-7: rejects Paid or non-Pending orders via SIGNAL)"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Cancel Order (sp_cancel_order)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
