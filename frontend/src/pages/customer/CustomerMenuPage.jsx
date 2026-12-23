import { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Flame,
  Search,
  ShoppingBag,
  Bell,
  Plus,
  Minus,
  X,
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  UtensilsCrossed,
} from 'lucide-react';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { formatVND, formatTime, ITEM_STATUS_META } from '../../lib/format';

const QUICK_REQUESTS = [
  'Thêm nước lẩu',
  'Thêm than / gas',
  'Lấy thêm khăn / bát đũa',
  'Yêu cầu thanh toán',
];

export default function CustomerMenuPage() {
  const { qrToken } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [table, setTable] = useState(null);
  const [session, setSession] = useState(null);
  const [order, setOrder] = useState(null);
  const [bill, setBill] = useState(null);
  const [restaurant, setRestaurant] = useState(null);

  const [categories, setCategories] = useState([]);
  const [activeCategoryId, setActiveCategoryId] = useState('ALL');
  const [search, setSearch] = useState('');

  const [activeTab, setActiveTab] = useState('MENU'); // MENU | ORDERS
  const [cart, setCart] = useState([]); // [{ dish, quantity, note }]
  const [selectedDish, setSelectedDish] = useState(null);
  const [dishQty, setDishQty] = useState(1);
  const [dishNote, setDishNote] = useState('');

  const [cartOpen, setCartOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [serviceNote, setServiceNote] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const fetchMenu = useCallback(async (q = '') => {
    const res = await api.get('/public/menu', { params: q ? { search: q } : {} });
    setCategories(res.data);
  }, []);

  const refreshSession = useCallback(async (sessionId) => {
    if (!sessionId) return;
    const res = await api.get(`/public/session/${sessionId}`);
    setTable(res.data.table);
    setSession(res.data.session);
    setOrder(res.data.order);
    setBill(res.data.bill);
    setRestaurant(res.data.restaurant);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        setLoading(true);
        const [sessionRes, menuRes] = await Promise.all([
          api.post('/public/session/init', { qrToken }),
          api.get('/public/menu'),
        ]);
        if (!mounted) return;
        setTable(sessionRes.data.table);
        setSession(sessionRes.data.session);
        setOrder(sessionRes.data.order);
        setBill(sessionRes.data.bill);
        setRestaurant(sessionRes.data.restaurant);
        setCategories(menuRes.data);
      } catch (err) {
        if (!mounted) return;
        setError(err.response?.data?.message || 'Không thể mở phiên bàn từ mã QR này.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, [qrToken]);

  // Realtime updates via Socket.IO
  useEffect(() => {
    if (!session?.id) return;
    const socket = getSocket();
    socket.emit('join:session', session.id);

    const onUpdate = (payload) => {
      if (!payload?.sessionId || payload.sessionId === session.id) {
        refreshSession(session.id);
      }
    };
    const onDishUpdate = () => fetchMenu(search);

    socket.on('item:updated', onUpdate);
    socket.on('order:created', onUpdate);
    socket.on('order:updated', onUpdate);
    socket.on('dish:updated', onDishUpdate);

    const pollTimer = setInterval(() => refreshSession(session.id), 4000);

    return () => {
      clearInterval(pollTimer);
      socket.off('item:updated', onUpdate);
      socket.off('order:created', onUpdate);
      socket.off('order:updated', onUpdate);
      socket.off('dish:updated', onDishUpdate);
    };
  }, [session?.id, refreshSession, fetchMenu, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMenu(search);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, fetchMenu]);

  const visibleCategories = useMemo(() => {
    if (activeCategoryId === 'ALL') return categories;
    return categories.filter((c) => c.id === activeCategoryId);
  }, [categories, activeCategoryId]);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.dish.price * i.quantity, 0);

  const addToCart = (dish, quantity = 1, note = '') => {
    if (!dish.isAvailable) return;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.dish.id === dish.id && i.note === note);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
        return next;
      }
      return [...prev, { dish, quantity, note }];
    });
    showToast(`Đã thêm ${dish.name} vào giỏ`);
  };

  const updateCartQty = (index, delta) => {
    setCart((prev) => {
      const next = [...prev];
      const newQty = next[index].quantity + delta;
      if (newQty <= 0) next.splice(index, 1);
      else next[index] = { ...next[index], quantity: newQty };
      return next;
    });
  };

  const submitOrder = async () => {
    if (!session || cart.length === 0) return;
    setSubmittingOrder(true);
    try {
      const res = await api.post(`/public/session/${session.id}/orders`, {
        items: cart.map((c) => ({
          dishId: c.dish.id,
          quantity: c.quantity,
          note: c.note,
        })),
      });
      setOrder(res.data.order);
      setBill(res.data.bill);
      setCart([]);
      setCartOpen(false);
      setActiveTab('ORDERS');
      showToast(`Đã gửi lượt gọi #${res.data.roundNo} xuống bếp!`);
    } catch (err) {
      showToast(err.response?.data?.message || 'Gửi order thất bại');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const sendServiceRequest = async (type) => {
    if (!session) return;
    try {
      await api.post(`/public/session/${session.id}/service-requests`, {
        type,
        note: serviceNote,
      });
      setServiceNote('');
      setServiceOpen(false);
      showToast(`Đã gửi yêu cầu: "${type}" tới nhân viên!`);
    } catch (err) {
      showToast(err.response?.data?.message || 'Không gửi được yêu cầu');
    }
  };

  // Group ordered items by roundNo
  const rounds = useMemo(() => {
    const items = order?.items || [];
    const map = new Map();
    for (const item of items) {
      if (!map.has(item.roundNo)) map.set(item.roundNo, []);
      map.get(item.roundNo).push(item);
    }
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [order]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="text-center">
          <Flame className="w-10 h-10 text-brand-600 mx-auto animate-pulse" />
          <p className="text-sm text-stone-500 mt-2">Đang mở thực đơn bàn...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 p-4">
        <div className="max-w-sm w-full bg-white p-6 rounded-2xl border border-stone-200 text-center">
          <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <h2 className="font-bold text-stone-900 mb-1">Không thể truy cập bàn</h2>
          <p className="text-sm text-stone-600 mb-5">{error}</p>
          <Link to="/" className="px-4 py-2 rounded-xl bg-stone-900 text-white text-sm font-medium">
            Về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  if (session?.status === 'CLOSED') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 p-4">
        <div className="max-w-sm w-full bg-white p-8 rounded-2xl border border-stone-200 text-center shadow-sm">
          <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-stone-900">Đã thanh toán xong!</h2>
          <p className="text-sm text-stone-600 mt-2">
            Cảm ơn quý khách đã dùng bữa tại <strong>{restaurant?.name}</strong>. Hẹn gặp lại!
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 w-full py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
          >
            Bắt đầu lượt ngồi mới
          </button>
        </div>
      </div>
    );
  }

  const orderedActiveCount = (order?.items || []).filter((i) => i.status !== 'CANCELLED').length;

  return (
    <div className="min-h-screen bg-stone-50 pb-24 max-w-xl mx-auto shadow-sm border-x border-stone-200/70">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-stone-900 text-white text-sm px-4 py-2.5 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-stone-200">
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-stone-900 leading-tight text-base">
                {restaurant?.name || 'GrillHub'}
              </h1>
              <p className="text-xs text-brand-700 font-semibold">
                {table?.name} • {table?.area}
              </p>
            </div>
          </div>

          <button
            onClick={() => setServiceOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 text-brand-700 border border-orange-200 text-xs font-semibold hover:bg-orange-100"
          >
            <Bell className="w-4 h-4" /> Gọi nhân viên
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-t border-stone-100 text-sm font-semibold">
          <button
            onClick={() => setActiveTab('MENU')}
            className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${
              activeTab === 'MENU'
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-stone-500'
            }`}
          >
            <UtensilsCrossed className="w-4 h-4" /> Thực đơn
          </button>
          <button
            onClick={() => setActiveTab('ORDERS')}
            className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${
              activeTab === 'ORDERS'
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-stone-500'
            }`}
          >
            <ClipboardList className="w-4 h-4" /> Đã gọi
            {orderedActiveCount > 0 && (
              <span className="px-1.5 py-0.5 text-[11px] rounded-full bg-brand-600 text-white">
                {orderedActiveCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* MENU TAB */}
      {activeTab === 'MENU' && (
        <div>
          {/* Search & Categories */}
          <div className="p-4 bg-white border-b border-stone-100 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm nước lẩu, ba chỉ bò, hải sản..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-stone-100 text-sm outline-none focus:ring-2 focus:ring-brand-500/30"
              />
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <button
                onClick={() => setActiveCategoryId('ALL')}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                  activeCategoryId === 'ALL'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                Tất cả
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategoryId(cat.id)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    activeCategoryId === cat.id
                      ? 'bg-brand-600 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Dishes List */}
          <div className="p-4 space-y-6">
            {visibleCategories.length === 0 ? (
              <p className="text-center text-stone-500 text-sm py-10">
                Không tìm thấy món phù hợp.
              </p>
            ) : (
              visibleCategories.map((cat) => (
                <section key={cat.id}>
                  <h2 className="font-bold text-stone-900 text-base mb-3 flex items-center gap-2">
                    {cat.name}
                    <span className="text-xs font-normal text-stone-400">
                      ({cat.dishes.length})
                    </span>
                  </h2>
                  <div className="space-y-3">
                    {cat.dishes.map((dish) => (
                      <div
                        key={dish.id}
                        className={`bg-white rounded-2xl p-3 border border-stone-200/80 flex gap-3 items-center ${
                          !dish.isAvailable ? 'opacity-60' : ''
                        }`}
                      >
                        <div
                          onClick={() => {
                            if (!dish.isAvailable) return;
                            setSelectedDish(dish);
                            setDishQty(1);
                            setDishNote('');
                          }}
                          className="relative w-20 h-20 rounded-xl overflow-hidden bg-stone-100 shrink-0 cursor-pointer"
                        >
                          {dish.imageUrl ? (
                            <img
                              src={dish.imageUrl}
                              alt={dish.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-stone-400">
                              <UtensilsCrossed className="w-6 h-6" />
                            </div>
                          )}
                          {!dish.isAvailable && (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                              <span className="text-[11px] font-bold text-white uppercase">
                                Hết hàng
                              </span>
                            </div>
                          )}
                        </div>

                        <div
                          className="flex-1 min-w-0 cursor-pointer"
                          onClick={() => {
                            if (!dish.isAvailable) return;
                            setSelectedDish(dish);
                            setDishQty(1);
                            setDishNote('');
                          }}
                        >
                          <h3 className="font-semibold text-stone-900 text-sm truncate">
                            {dish.name}
                          </h3>
                          <p className="text-xs text-stone-500 line-clamp-2 mt-0.5">
                            {dish.description}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5">
                            <span className="font-bold text-brand-600 text-sm">
                              {formatVND(dish.price)}
                            </span>
                            <span className="text-[11px] text-stone-400">/ {dish.unit}</span>
                            {dish.spicyLevel > 0 && (
                              <span className="text-[11px] text-red-500">
                                {'🌶️'.repeat(dish.spicyLevel)}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          disabled={!dish.isAvailable}
                          onClick={() => addToCart(dish, 1, '')}
                          className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0 hover:bg-brand-700 disabled:bg-stone-300 transition"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      )}

      {/* ORDERS / BILL TAB */}
      {activeTab === 'ORDERS' && (
        <div className="p-4 space-y-4">
          {rounds.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 border border-stone-200 text-center">
              <ClipboardList className="w-10 h-10 text-stone-300 mx-auto mb-2" />
              <p className="text-sm text-stone-500">Bàn bạn chưa gọi món nào.</p>
              <button
                onClick={() => setActiveTab('MENU')}
                className="mt-4 px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold"
              >
                Xem thực đơn ngay
              </button>
            </div>
          ) : (
            <>
              {rounds.map(([roundNo, items]) => (
                <div key={roundNo} className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
                  <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-100 flex items-center justify-between">
                    <span className="font-bold text-sm text-stone-800">Lượt gọi #{roundNo}</span>
                    <span className="text-xs text-stone-500">{formatTime(items[0]?.createdAt)}</span>
                  </div>
                  <div className="divide-y divide-stone-100">
                    {items.map((item) => {
                      const meta = ITEM_STATUS_META[item.status] || ITEM_STATUS_META.PENDING;
                      return (
                        <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-medium text-sm text-stone-900">
                              <span className="font-bold text-brand-600">{item.quantity}x</span>{' '}
                              {item.dish?.name}
                            </p>
                            {item.note && (
                              <p className="text-xs text-stone-500 italic mt-0.5">
                                Ghi chú: {item.note}
                              </p>
                            )}
                            <p className="text-xs text-stone-400 mt-0.5">
                              {formatVND(item.unitPrice * item.quantity)}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${meta.color}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Bill Summary */}
              {bill && (
                <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-stone-900 mb-2">
                    <Receipt className="w-4 h-4 text-brand-600" /> Hóa đơn tạm tính
                  </div>
                  <div className="flex justify-between text-sm text-stone-600">
                    <span>Tiền món</span>
                    <span>{formatVND(bill.subtotal)}</span>
                  </div>
                  {bill.taxPercent > 0 && (
                    <div className="flex justify-between text-sm text-stone-600">
                      <span>Thuế VAT ({bill.taxPercent}%)</span>
                      <span>{formatVND(bill.taxAmount)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-stone-100 flex justify-between font-bold text-base text-stone-900">
                    <span>Tổng cộng</span>
                    <span className="text-brand-600">{formatVND(bill.totalAmount)}</span>
                  </div>

                  <button
                    onClick={() => sendServiceRequest('Yêu cầu thanh toán')}
                    className="mt-3 w-full py-2.5 rounded-xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-800"
                  >
                    Gọi nhân viên thanh toán
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Floating Cart Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-lg z-30">
          <button
            onClick={() => setCartOpen(true)}
            className="w-full py-3.5 px-5 rounded-2xl bg-brand-600 text-white shadow-xl shadow-brand-600/30 flex items-center justify-between font-semibold hover:bg-brand-700 transition"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center text-sm font-bold">
                {cartCount}
              </span>
              <span>Xem giỏ hàng</span>
            </div>
            <span>{formatVND(cartTotal)}</span>
          </button>
        </div>
      )}

      {/* Dish Detail Modal */}
      {selectedDish && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl">
            <div className="relative h-48 bg-stone-200">
              {selectedDish.imageUrl && (
                <img
                  src={selectedDish.imageUrl}
                  alt={selectedDish.name}
                  className="w-full h-full object-cover"
                />
              )}
              <button
                onClick={() => setSelectedDish(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <h3 className="text-lg font-bold text-stone-900">{selectedDish.name}</h3>
                <p className="text-sm text-stone-500 mt-1">{selectedDish.description}</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-lg font-bold text-brand-600">
                    {formatVND(selectedDish.price)}
                  </span>
                  <span className="text-xs text-stone-400">/ {selectedDish.unit}</span>
                  {selectedDish.allergens && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                      Dị ứng: {selectedDish.allergens}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Ghi chú cho bếp (tùy chọn)
                </label>
                <input
                  type="text"
                  value={dishNote}
                  onChange={(e) => setDishNote(e.target.value)}
                  placeholder="Ví dụ: ít cay, không hành..."
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:border-brand-500"
                />
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center border border-stone-300 rounded-xl">
                  <button
                    onClick={() => setDishQty((q) => Math.max(1, q - 1))}
                    className="p-2.5 text-stone-600"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center font-bold text-sm">{dishQty}</span>
                  <button
                    onClick={() => setDishQty((q) => q + 1)}
                    className="p-2.5 text-stone-600"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <button
                  onClick={() => {
                    addToCart(selectedDish, dishQty, dishNote.trim());
                    setSelectedDish(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-brand-600 text-white font-semibold text-sm hover:bg-brand-700"
                >
                  Thêm • {formatVND(selectedDish.price * dishQty)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-md max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-stone-900">
                <ShoppingBag className="w-5 h-5 text-brand-600" /> Giỏ hàng ({cartCount} món)
              </div>
              <button onClick={() => setCartOpen(false)} className="text-stone-400 hover:text-stone-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cart.map((item, idx) => (
                <div
                  key={`${item.dish.id}-${idx}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200/70"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-stone-900 truncate">{item.dish.name}</p>
                    {item.note && <p className="text-xs text-stone-500 italic">"{item.note}"</p>}
                    <p className="text-xs font-semibold text-brand-600 mt-0.5">
                      {formatVND(item.dish.price * item.quantity)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => updateCartQty(idx, -1)}
                      className="w-7 h-7 rounded-lg bg-white border border-stone-300 flex items-center justify-center"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-5 text-center text-sm font-bold">{item.quantity}</span>
                    <button
                      onClick={() => updateCartQty(idx, 1)}
                      className="w-7 h-7 rounded-lg bg-white border border-stone-300 flex items-center justify-center"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-stone-200 bg-white space-y-3">
              <div className="flex justify-between font-bold text-stone-900">
                <span>Tổng lượt này</span>
                <span className="text-brand-600">{formatVND(cartTotal)}</span>
              </div>
              <button
                disabled={submittingOrder || cart.length === 0}
                onClick={submitOrder}
                className="w-full py-3 rounded-xl bg-brand-600 text-white font-bold text-sm hover:bg-brand-700 disabled:opacity-60"
              >
                {submittingOrder ? 'Đang gửi xuống bếp...' : 'Gửi order xuống bếp'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Call Staff Modal */}
      {serviceOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-900 flex items-center gap-2">
                <Bell className="w-5 h-5 text-brand-600" /> Gọi nhân viên phục vụ
              </h3>
              <button onClick={() => setServiceOpen(false)} className="text-stone-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={serviceNote}
              onChange={(e) => setServiceNote(e.target.value)}
              placeholder="Ghi chú thêm (nếu cần)..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              {QUICK_REQUESTS.map((req) => (
                <button
                  key={req}
                  onClick={() => sendServiceRequest(req)}
                  className="p-3 rounded-xl border border-stone-200 hover:border-brand-500 hover:bg-orange-50 text-sm font-medium text-stone-800 text-left transition"
                >
                  {req}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
