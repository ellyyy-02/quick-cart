import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Trash2, Tag, Truck, ShieldAlert } from 'lucide-react';
import { apiRequest, formatPhp } from '../api';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, DbBadge } from '../components/UiBits';

export default function CartCheckoutPage() {
  const { user, refreshCartCount } = useAuth();
  const [cart, setCart] = useState({ items: [], subtotal: 0 });
  const [addresses, setAddresses] = useState([]);
  const [addressId, setAddressId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('GCash');
  const [voucherCode, setVoucherCode] = useState('');
  const [preview, setPreview] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [alert, setAlert] = useState(null);

  const loadCartAndAddresses = useCallback(async () => {
    if (!user) return;
    try {
      const [c, a] = await Promise.all([apiRequest('/shop/cart'), apiRequest('/shop/addresses')]);
      setCart(c);
      setAddresses(a);
      if (a.length > 0 && !addressId) {
        const def = a.find((x) => x.is_default === 1) || a[0];
        setAddressId(String(def.address_id));
      }
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }, [user, addressId]);

  useEffect(() => {
    loadCartAndAddresses();
  }, [loadCartAndAddresses]);

  const loadPreview = useCallback(async () => {
    if (!user || !addressId || cart.items.length === 0) {
      setPreview(null);
      return;
    }
    try {
      const p = await apiRequest('/orders/preview', {
        method: 'POST',
        body: { address_id: Number(addressId), voucher_code: voucherCode }
      });
      setPreview(p);
    } catch {
      setPreview(null);
    }
  }, [user, addressId, voucherCode, cart.items.length]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  const updateQty = async (cartItemId, newQty) => {
    try {
      await apiRequest(`/shop/cart/${cartItemId}`, { method: 'PUT', body: { quantity: Number(newQty) } });
      await loadCartAndAddresses();
      await refreshCartCount();
    } catch (err) {
      setAlert({ type: 'error', message: err.message, source: err.source, errno: err.errno, sqlState: err.sqlState });
    }
  };

  const removeItem = async (cartItemId) => {
    try {
      await apiRequest(`/shop/cart/${cartItemId}`, { method: 'DELETE' });
      await loadCartAndAddresses();
      await refreshCartCount();
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  };

  const handlePlaceOrder = async () => {
    if (!addressId) {
      setAlert({ type: 'error', message: 'Please select a delivery address.' });
      return;
    }
    setPlacing(true);
    try {
      const res = await apiRequest('/orders', {
        method: 'POST',
        body: {
          address_id: Number(addressId),
          payment_method: paymentMethod,
          voucher_code: voucherCode.trim() || null
        }
      });
      setVoucherCode('');
      setAlert({
        type: 'success',
        message: `Order ${res.order_number} placed! Total: ${formatPhp(res.total_amount)}`,
        detail:
          'Executed MySQL Stored Procedure: CALL sp_place_order(...) + Trigger trg_after_order_item_insert automatically deducted product stock!'
      });
      await loadCartAndAddresses();
      await refreshCartCount();
    } catch (err) {
      setAlert({
        type: 'error',
        message: err.message,
        source: err.source,
        errno: err.errno,
        sqlState: err.sqlState,
        detail: 'Transaction rolled back cleanly by MySQL EXIT HANDLER in sp_place_order.'
      });
    } finally {
      setPlacing(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-teal-700 opacity-75" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">Sign in to view your Cart &amp; Checkout</h1>
        <p className="mt-1 text-sm text-slate-500">
          Your shopping cart and order checkout are powered by MySQL stored procedures and triggers.
        </p>
        <Link
          to="/account"
          className="mt-4 inline-block rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Go to Sign In / Demo Login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Screen 4 &bull; Shopping Cart &amp; Checkout</p>
          <h1 className="text-2xl font-bold text-slate-900">Your Shopping Cart &amp; Checkout</h1>
        </div>
        <DbBadge type="mysql" label="MySQL: sp_place_order + fn_calculate_* + stock triggers" />
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} />

      {cart.items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <p className="text-sm text-slate-600">Your shopping cart is empty.</p>
          <Link to="/" className="mt-3 inline-block rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Cart Items */}
          <div className="space-y-3 lg:col-span-7">
            {cart.items.map((item) => {
              const exceedsStock = item.quantity > item.stock_quantity;
              return (
                <div
                  key={item.cart_item_id}
                  className={`rounded-xl border bg-white p-4 shadow-sm ${
                    exceedsStock ? 'border-amber-400 bg-amber-50/40' : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <Link to={`/products/${item.product_id}`} className="font-bold text-slate-900 hover:text-teal-700">
                        {item.name}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {item.category_name} &bull; Unit Price: <strong>{formatPhp(item.price)}</strong> &bull; In
                        Stock: <strong className="text-teal-700">{item.stock_quantity}</strong>
                      </div>
                      {exceedsStock && (
                        <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
                          <ShieldAlert className="h-3.5 w-3.5" /> Exceeds stock ({item.stock_quantity}) — clicking Place
                          Order will trigger MySQL <code className="font-mono">trg_before_order_item_insert</code> (BR-4)!
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => updateQty(item.cart_item_id, e.target.value)}
                        className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-center text-sm font-semibold"
                        title="Set higher than available stock to test BR-4 BEFORE INSERT trigger on Checkout"
                      />
                      <span className="w-24 text-right font-mono text-sm font-bold text-slate-900">
                        {formatPhp(item.line_subtotal)}
                      </span>
                      <button
                        onClick={() => removeItem(item.cart_item_id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
              <strong>Trigger Test Tip (BR-4):</strong> Increase any item's quantity above its available stock (for
              example, <code className="font-mono">999</code>) and click <strong>Place Order</strong> to watch{' '}
              <code className="font-mono">trg_before_order_item_insert</code> block overselling with{' '}
              <code className="font-mono">SIGNAL SQLSTATE '45000'</code>.
            </div>
          </div>

          {/* Checkout Panel */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-900">Checkout Summary</h2>

              <div className="space-y-3 text-sm">
                <div>
                  <label className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700">
                    <Truck className="h-4 w-4 text-teal-700" /> Delivery Address (MySQL Shipping Function)
                  </label>
                  <select
                    value={addressId}
                    onChange={(e) => setAddressId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    {addresses.map((a) => (
                      <option key={a.address_id} value={a.address_id}>
                        {a.recipient_name} — {a.city}, {a.province} {a.is_default ? '(Default)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="GCash">GCash</option>
                    <option value="COD">Cash on Delivery (COD)</option>
                    <option value="Card">Credit / Debit Card</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700">
                    <Tag className="h-4 w-4 text-teal-700" /> Voucher Code (optional — BR-6)
                  </label>
                  <input
                    value={voucherCode}
                    onChange={(e) => setVoucherCode(e.target.value)}
                    placeholder="Try SAVE200, WELCOME10, CEBU15 (or SUMMER100 to test error)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs uppercase"
                  />
                  {preview?.voucher_status && (
                    <p
                      className={`mt-1 text-xs font-medium ${
                        preview.voucher_status.valid ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {preview.voucher_status.valid
                        ? `✓ ${preview.voucher_status.title}: -${formatPhp(preview.voucher_status.discount)}`
                        : `✕ ${preview.voucher_status.message}`}
                    </p>
                  )}
                </div>

                {/* Live Totals calculated via MySQL Functions */}
                <div className="space-y-1.5 rounded-lg bg-slate-50 p-3.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Subtotal</span>
                    <span className="font-mono font-semibold">{formatPhp(preview?.subtotal ?? cart.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Voucher Discount (fn_calculate_voucher_discount)</span>
                    <span className="font-mono font-semibold text-emerald-700">
                      -{formatPhp(preview?.discount_amount || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Shipping Fee (fn_calculate_shipping_fee)</span>
                    <span className="font-mono font-semibold">
                      {preview?.shipping_discount > 0 ? (
                        <>
                          <span className="mr-1 line-through text-slate-400">{formatPhp(preview.shipping_fee)}</span>
                          <span className="text-emerald-700">FREE</span>
                        </>
                      ) : (
                        formatPhp(preview?.payable_shipping || 0)
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                    <span>Order Total</span>
                    <span className="font-mono text-teal-700">{formatPhp(preview?.total_amount ?? cart.subtotal)}</span>
                  </div>
                </div>

                <button
                  onClick={handlePlaceOrder}
                  disabled={placing}
                  className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-bold text-white shadow hover:bg-teal-800 disabled:opacity-50"
                >
                  {placing ? 'Executing CALL sp_place_order(...)...' : 'Place Order (CALL sp_place_order)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
