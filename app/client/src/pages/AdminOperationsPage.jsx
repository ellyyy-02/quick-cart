import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Tag, MessageSquare, Trash2, Send } from 'lucide-react';
import { apiRequest, formatDate, formatPhp } from '../api';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, DbBadge, StatusPill } from '../components/UiBits';

export default function AdminOperationsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('orders');
  const [alert, setAlert] = useState(null);

  const [orders, setOrders] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [reviewFilter, setReviewFilter] = useState('all');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [orderEdits, setOrderEdits] = useState({});

  const [voucherForm, setVoucherForm] = useState({
    code: '',
    title: '',
    discount_type: 'Percent',
    discount_value: '10',
    min_spend: '500',
    max_discount: '500',
    usage_limit: '25',
    per_user_limit: '1',
    starts_at: '2026-12-01 00:00:00',
    ends_at: '2027-12-31 23:59:59'
  });

  const loadOrders = useCallback(async () => {
    const rows = await apiRequest('/admin/orders');
    setOrders(rows);
  }, []);

  const loadVouchers = useCallback(async () => {
    const rows = await apiRequest('/admin/vouchers');
    setVouchers(rows);
  }, []);

  const loadReviews = useCallback(async () => {
    const rows = await apiRequest(`/reviews/admin/all?filter=${reviewFilter}`);
    setReviews(rows);
  }, [reviewFilter]);

  useEffect(() => {
    if (user?.role !== 'Admin') return;
    if (tab === 'orders') loadOrders().catch((e) => setAlert({ type: 'error', message: e.message }));
    if (tab === 'vouchers') loadVouchers().catch((e) => setAlert({ type: 'error', message: e.message }));
    if (tab === 'reviews') loadReviews().catch((e) => setAlert({ type: 'error', message: e.message }));
  }, [user, tab, loadOrders, loadVouchers, loadReviews]);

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

  const handleUpdateOrder = async (order) => {
    const draft = orderEdits[order.order_id] || {
      status: order.status,
      payment_status: order.payment_status || 'Pending'
    };
    try {
      const res = await apiRequest(`/admin/orders/${order.order_id}/status`, {
        method: 'PATCH',
        body: draft
      });
      setAlert({
        type: 'success',
        message: res.message,
        detail: 'Executed MySQL Stored Procedure: CALL sp_update_order_status(order_id, new_status, new_payment_status, @out_msg)'
      });
      await loadOrders();
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const handleCreateVoucher = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/vouchers', { method: 'POST', body: voucherForm });
      setVoucherForm({ ...voucherForm, code: '', title: '' });
      setAlert({ type: 'success', message: 'Voucher created in MySQL vouchers table.' });
      await loadVouchers();
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const handleToggleVoucher = async (id) => {
    try {
      await apiRequest(`/admin/vouchers/${id}/toggle`, { method: 'PATCH' });
      await loadVouchers();
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const handleReplyReview = async (reviewId) => {
    const msg = replyDrafts[reviewId];
    if (!msg?.trim()) return;
    try {
      const res = await apiRequest(`/reviews/${reviewId}/reply`, { method: 'PATCH', body: { message: msg } });
      setReplyDrafts({ ...replyDrafts, [reviewId]: '' });
      setAlert({
        type: 'success',
        message: res.message,
        detail: `Updated MongoDB Atlas document _id: ObjectId("${reviewId}") with embedded adminReply sub-document.`
      });
      await loadReviews();
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  };

  const handleDeleteReview = async (reviewId) => {
    try {
      await apiRequest(`/reviews/${reviewId}`, { method: 'DELETE' });
      setAlert({ type: 'success', message: `Deleted review _id: ${reviewId} from MongoDB Atlas.` });
      await loadReviews();
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Screen 7 &bull; Admin Orders, Vouchers &amp; Review Moderation
          </p>
          <h1 className="text-2xl font-bold text-slate-900">Store Operations Hub</h1>
        </div>
        <DbBadge type="both" label="Orders & Vouchers: MySQL | Reviews: MongoDB Atlas" />
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} />

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        <button
          onClick={() => setTab('orders')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === 'orders' ? 'bg-teal-700 text-white' : 'border border-slate-300 bg-white text-slate-700'
          }`}
        >
          <ClipboardList className="h-4 w-4" /> Orders (MySQL sp_update_order_status)
        </button>
        <button
          onClick={() => setTab('vouchers')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === 'vouchers' ? 'bg-teal-700 text-white' : 'border border-slate-300 bg-white text-slate-700'
          }`}
        >
          <Tag className="h-4 w-4" /> Vouchers (MySQL BR-6)
        </button>
        <button
          onClick={() => setTab('reviews')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === 'reviews' ? 'bg-emerald-700 text-white' : 'border border-slate-300 bg-white text-slate-700'
          }`}
        >
          <MessageSquare className="h-4 w-4" /> Review Moderation (MongoDB Atlas)
        </button>
      </div>

      {/* TAB 1: ORDERS */}
      {tab === 'orders' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="mb-3 text-xs text-slate-500">
            Updating any row calls <code className="font-mono font-semibold text-teal-700">CALL sp_update_order_status(...)</code>.
            Try transitioning a <strong>Completed</strong> order back to <strong>Pending</strong> or marking a{' '}
            <strong>Cancelled</strong> order <strong>Paid</strong> to see MySQL <code className="font-mono">SIGNAL</code> rules in action.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">Order #</th>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2 text-right">Total</th>
                  <th className="px-3 py-2">Order Status</th>
                  <th className="px-3 py-2">Payment Status</th>
                  <th className="px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => {
                  const draft = orderEdits[o.order_id] || {
                    status: o.status,
                    payment_status: o.payment_status || 'Pending'
                  };
                  return (
                    <tr key={o.order_id}>
                      <td className="px-3 py-2 font-mono font-bold text-slate-900">
                        {o.order_number}
                        <div className="font-sans text-[10px] font-normal text-slate-400">{formatDate(o.order_date)}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-800">{o.customer_name}</div>
                        <div className="text-[11px] text-slate-400">
                          {o.city}, {o.province}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-teal-700">{formatPhp(o.total_amount)}</td>
                      <td className="px-3 py-2">
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setOrderEdits({ ...orderEdits, [o.order_id]: { ...draft, status: e.target.value } })
                          }
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          {['Pending', 'Confirmed', 'Processing', 'Completed', 'Cancelled'].map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={draft.payment_status}
                          onChange={(e) =>
                            setOrderEdits({ ...orderEdits, [o.order_id]: { ...draft, payment_status: e.target.value } })
                          }
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          {['Pending', 'Paid', 'Failed'].map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => handleUpdateOrder(o)}
                          className="rounded-md bg-teal-700 px-3 py-1 font-semibold text-white hover:bg-teal-800"
                        >
                          Update
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: VOUCHERS */}
      {tab === 'vouchers' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateVoucher}
            className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm lg:col-span-4"
          >
            <h2 className="text-sm font-bold text-slate-900">Create Voucher (BR-6)</h2>
            <input
              required
              placeholder="Code (e.g. HOLIDAY25)"
              value={voucherForm.code}
              onChange={(e) => setVoucherForm({ ...voucherForm, code: e.target.value.toUpperCase() })}
              className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono uppercase"
            />
            <input
              required
              placeholder="Voucher Title"
              value={voucherForm.title}
              onChange={(e) => setVoucherForm({ ...voucherForm, title: e.target.value })}
              className="w-full rounded border border-slate-300 px-2.5 py-1.5"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={voucherForm.discount_type}
                onChange={(e) => setVoucherForm({ ...voucherForm, discount_type: e.target.value })}
                className="rounded border border-slate-300 px-2 py-1.5"
              >
                <option value="Percent">Percent (%)</option>
                <option value="Amount">Fixed Amount (₱)</option>
              </select>
              <input
                required
                type="number"
                placeholder="Value"
                value={voucherForm.discount_value}
                onChange={(e) => setVoucherForm({ ...voucherForm, discount_value: e.target.value })}
                className="rounded border border-slate-300 px-2.5 py-1.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Min Spend"
                value={voucherForm.min_spend}
                onChange={(e) => setVoucherForm({ ...voucherForm, min_spend: e.target.value })}
                className="rounded border border-slate-300 px-2.5 py-1.5"
              />
              <input
                type="number"
                placeholder="Usage Limit"
                value={voucherForm.usage_limit}
                onChange={(e) => setVoucherForm({ ...voucherForm, usage_limit: e.target.value })}
                className="rounded border border-slate-300 px-2.5 py-1.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Starts At"
                value={voucherForm.starts_at}
                onChange={(e) => setVoucherForm({ ...voucherForm, starts_at: e.target.value })}
                className="rounded border border-slate-300 px-2 py-1.5 font-mono text-[11px]"
              />
              <input
                required
                placeholder="Ends At"
                value={voucherForm.ends_at}
                onChange={(e) => setVoucherForm({ ...voucherForm, ends_at: e.target.value })}
                className="rounded border border-slate-300 px-2 py-1.5 font-mono text-[11px]"
              />
            </div>
            <button className="w-full rounded-lg bg-teal-700 py-2 font-semibold text-white hover:bg-teal-800">
              Create Voucher
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
            <h2 className="mb-3 text-sm font-bold text-slate-900">All Vouchers ({vouchers.length})</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-2.5 py-2">Code</th>
                    <th className="px-2.5 py-2">Discount</th>
                    <th className="px-2.5 py-2">Usage</th>
                    <th className="px-2.5 py-2">Status</th>
                    <th className="px-2.5 py-2 text-right">Toggle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vouchers.map((v) => (
                    <tr key={v.voucher_id}>
                      <td className="px-2.5 py-2">
                        <div className="font-mono font-bold text-teal-800">{v.code}</div>
                        <div className="text-[11px] text-slate-500">{v.title}</div>
                      </td>
                      <td className="px-2.5 py-2 font-mono">
                        {v.discount_type === 'Percent' ? `${v.discount_value}%` : formatPhp(v.discount_value)}
                        <div className="text-[10px] text-slate-400">Min: {formatPhp(v.min_spend)}</div>
                      </td>
                      <td className="px-2.5 py-2 font-mono">
                        {v.used_count} / {v.usage_limit ?? '∞'}
                      </td>
                      <td className="px-2.5 py-2">
                        <StatusPill status={v.is_active ? 'Completed' : 'Cancelled'} />
                      </td>
                      <td className="px-2.5 py-2 text-right">
                        <button
                          onClick={() => handleToggleVoucher(v.voucher_id)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50"
                        >
                          {v.is_active ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MONGODB ATLAS REVIEW MODERATION */}
      {tab === 'reviews' && (
        <div className="rounded-xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2 text-xs">
              {[
                ['all', 'All Reviews'],
                ['unreplied', 'Unreplied'],
                ['low', 'Low-Rated (≤ 2★)'],
                ['photos', 'With Photos']
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setReviewFilter(key)}
                  className={`rounded-full px-3 py-1 font-semibold ${
                    reviewFilter === key ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <DbBadge type="mongo" label={`Live Atlas Query: ${reviews.length} documents`} />
          </div>

          <div className="space-y-3">
            {reviews.map((rev) => (
              <div key={rev._id} className="rounded-lg border border-slate-200 p-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">{rev.reviewerName}</span> on{' '}
                    <span className="font-semibold text-teal-700">{rev.productName}</span>{' '}
                    <span className="font-bold text-amber-500">{'★'.repeat(rev.rating)}</span>
                    <div className="font-mono text-[10px] text-slate-400">
                      MongoDB _id: {rev._id} &bull; productId={rev.productId} &bull; userId={rev.userId}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteReview(rev._id)}
                    className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete (Atlas)
                  </button>
                </div>

                <p className="mt-2 text-sm text-slate-700">{rev.comment}</p>

                {rev.adminReply && (
                  <div className="mt-2 rounded border-l-4 border-emerald-600 bg-emerald-50 p-2.5 text-emerald-900">
                    <strong>Embedded Admin Reply ({rev.adminReply.adminName}):</strong> {rev.adminReply.message}
                  </div>
                )}

                <div className="mt-3 flex gap-2">
                  <input
                    value={replyDrafts[rev._id] || ''}
                    onChange={(e) => setReplyDrafts({ ...replyDrafts, [rev._id]: e.target.value })}
                    placeholder={rev.adminReply ? 'Update embedded admin reply in MongoDB Atlas...' : 'Write admin reply to embed in MongoDB Atlas...'}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                  <button
                    onClick={() => handleReplyReview(rev._id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800"
                  >
                    <Send className="h-3.5 w-3.5" /> Save Reply
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
