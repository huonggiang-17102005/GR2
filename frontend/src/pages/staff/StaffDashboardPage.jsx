import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Flame,
  Bell,
  Check,
  CreditCard,
  Plus,
  LogOut,
  X,
  ExternalLink,
  RefreshCw,
  Utensils,
} from 'lucide-react';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { useAuth } from '../../context/AuthContext';
import { formatVND, formatTime, TABLE_STATUS_META, ITEM_STATUS_META } from '../../lib/format';

export default function StaffDashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tables, setTables] = useState([]);
  const [selectedArea, setSelectedArea] = useState('ALL');
  const [requests, setRequests] = useState([]);
  const [selectedTableId, setSelectedTableId] = useState(null);
  const [tableDetail, setTableDetail] = useState(null);
  const [payMethod, setPayMethod] = useState('CASH');
  const [toast, setToast] = useState('');
  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = sessionStorage.getItem('staff_notifications');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [notifOpen, setNotifOpen] = useState(false);

  // Quick add dish modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [menuCategories, setMenuCategories] = useState([]);
  const [quickCart, setQuickCart] = useState([]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const pushNotification = useCallback((message, kind = 'info') => {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      message,
      kind,
      time: new Date().toISOString(),
      read: false,
    };
    setNotifications((prev) => {
      const next = [entry, ...prev].slice(0, 50);
      try {
        sessionStorage.setItem('staff_notifications', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const markAllRead = () => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      try {
        sessionStorage.setItem('staff_notifications', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearNotifications = () => {
    setNotifications([]);
    try {
      sessionStorage.removeItem('staff_notifications');
    } catch {}
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const fetchTablesAndRequests = useCallback(async () => {
    const [tRes, rRes] = await Promise.all([
      api.get('/staff/tables'),
      api.get('/staff/service-requests'),
    ]);
    setTables(tRes.data);
    setRequests(rRes.data);
  }, []);

  const fetchTableDetail = useCallback(async (tableId) => {
    if (!tableId) return;
    const res = await api.get(`/staff/tables/${tableId}/order`);
    setTableDetail(res.data);
  }, []);

  useEffect(() => {
    fetchTablesAndRequests();
  }, [fetchTablesAndRequests]);

  useEffect(() => {
    if (selectedTableId) fetchTableDetail(selectedTableId);
  }, [selectedTableId, fetchTableDetail]);

  useEffect(() => {
    const socket = getSocket();
    socket.emit('join:role', 'STAFF');

    const handleRefresh = () => {
      fetchTablesAndRequests();
      if (selectedTableId) fetchTableDetail(selectedTableId);
    };

    const handleOrderCreated = (data) => {
      const msg = `Order mới từ ${data.tableName} (Lượt #${data.roundNo})`;
      showToast(msg);
      pushNotification(msg, 'order');
      handleRefresh();
    };
    const handleServiceCreated = (data) => {
      const msg = `${data.tableName} gọi hỗ trợ: ${data.type}`;
      showToast(msg);
      pushNotification(msg, 'service');
      handleRefresh();
    };
    const handleItemUpdated = (data) => {
      if (data?.itemId && data?.status) {
        setTableDetail((prev) => {
          if (!prev?.order?.items) return prev;
          return {
            ...prev,
            order: {
              ...prev.order,
              items: prev.order.items.map((i) =>
                i.id === data.itemId ? { ...i, status: data.status } : i
              ),
            },
          };
        });
      }
      if (data.status === 'DONE') {
        const msg = `Bếp đã làm xong "${data.dishName}" cho ${data.tableName}`;
        showToast(msg);
        pushNotification(msg, 'done');
      }
      handleRefresh();
    };
    const handleDishUpdated = (data) => {
      if (data?.dishName) {
        const msg = data.isAvailable
          ? `Bếp đã mở bán lại món "${data.dishName}"`
          : `Bếp báo tạm hết món "${data.dishName}"`;
        showToast(data.isAvailable ? msg : `⚠️ ${msg}!`);
        pushNotification(msg, data.isAvailable ? 'restocked' : 'out_of_stock');
      }
    };

    socket.on('order:created', handleOrderCreated);
    socket.on('service:created', handleServiceCreated);
    socket.on('service:updated', handleRefresh);
    socket.on('item:updated', handleItemUpdated);
    socket.on('dish:updated', handleDishUpdated);
    socket.on('table:updated', handleRefresh);
    socket.on('order:updated', handleRefresh);

    const pollTimer = setInterval(handleRefresh, 4000);

    return () => {
      clearInterval(pollTimer);
      socket.off('order:created', handleOrderCreated);
      socket.off('service:created', handleServiceCreated);
      socket.off('service:updated', handleRefresh);
      socket.off('item:updated', handleItemUpdated);
      socket.off('dish:updated', handleDishUpdated);
      socket.off('table:updated', handleRefresh);
      socket.off('order:updated', handleRefresh);
    };
  }, [fetchTablesAndRequests, fetchTableDetail, selectedTableId, pushNotification]);

  const handleOpenTable = async (tableId) => {
    await api.post(`/staff/tables/${tableId}/open`);
    showToast('Đã mở bàn thành công');
    fetchTablesAndRequests();
    fetchTableDetail(tableId);
  };

  const handleCloseTable = async (tableId) => {
    try {
      await api.post(`/staff/tables/${tableId}/close`);
      showToast('Đã đóng bàn');
      fetchTablesAndRequests();
      fetchTableDetail(tableId);
    } catch (err) {
      showToast(err.response?.data?.message || 'Không thể đóng bàn');
    }
  };

  const handleItemStatus = async (itemId, status) => {
    // Optimistic UI: cập nhật ngay trên màn hình không phải chờ vòng mạng
    setTableDetail((prev) => {
      if (!prev?.order?.items) return prev;
      return {
        ...prev,
        order: {
          ...prev.order,
          items: prev.order.items.map((i) => (i.id === itemId ? { ...i, status } : i)),
        },
      };
    });
    await api.patch(`/staff/order-items/${itemId}/status`, { status });
    fetchTablesAndRequests();
    if (selectedTableId) fetchTableDetail(selectedTableId);
  };

  const handlePay = async () => {
    if (!selectedTableId) return;
    if (!window.confirm('Xác nhận đã thu tiền và đóng bàn này?')) return;
    try {
      await api.post(`/staff/tables/${selectedTableId}/pay`, { method: payMethod });
      showToast('Thanh toán thành công! Bàn đã chuyển về Trống.');
      fetchTablesAndRequests();
      fetchTableDetail(selectedTableId);
    } catch (err) {
      showToast(err.response?.data?.message || 'Thanh toán thất bại');
    }
  };

  const handleResolveRequest = async (id) => {
    await api.patch(`/staff/service-requests/${id}/resolve`);
    showToast('Đã xử lý yêu cầu hỗ trợ');
    fetchTablesAndRequests();
    if (selectedTableId) fetchTableDetail(selectedTableId);
  };

  const openAddDishModal = async () => {
    const res = await api.get('/public/menu');
    setMenuCategories(res.data);
    setQuickCart([]);
    setAddModalOpen(true);
  };

  const addQuickDish = (dish) => {
    setQuickCart((prev) => {
      const idx = prev.findIndex((i) => i.dish.id === dish.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { dish, quantity: 1 }];
    });
  };

  const submitQuickOrder = async () => {
    if (!selectedTableId || quickCart.length === 0) return;
    await api.post(`/staff/tables/${selectedTableId}/order-items`, {
      items: quickCart.map((c) => ({ dishId: c.dish.id, quantity: c.quantity, note: '' })),
    });
    setAddModalOpen(false);
    showToast('Đã nhập món hộ khách và gửi xuống bếp!');
    fetchTablesAndRequests();
    fetchTableDetail(selectedTableId);
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col">
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-stone-900 text-white px-4 py-3 rounded-xl shadow-xl text-sm font-medium">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-stone-200 px-6 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-stone-900">Phục vụ — Sơ đồ bàn</h1>
            <p className="text-xs text-stone-500">Xin chào, {user?.fullName}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Notification Center Bell */}
          <div className="relative">
            <button
              onClick={() => {
                const opening = !notifOpen;
                setNotifOpen(opening);
                if (opening && unreadCount > 0) markAllRead();
              }}
              className="relative p-2 rounded-lg text-stone-600 hover:bg-stone-100 transition"
              title="Trung tâm thông báo"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-stone-200 z-50 overflow-hidden">
                <div className="px-4 py-3 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
                  <span className="font-bold text-sm text-stone-900">
                    Thông báo ({notifications.length})
                  </span>
                  <div className="flex items-center gap-3 text-xs">
                    {notifications.length > 0 && (
                      <button
                        onClick={clearNotifications}
                        className="text-stone-500 hover:text-red-600 font-medium"
                      >
                        Xóa hết
                      </button>
                    )}
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="text-stone-400 hover:text-stone-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="max-h-96 overflow-y-auto divide-y divide-stone-100">
                  {notifications.length === 0 ? (
                    <p className="p-6 text-center text-xs text-stone-400">
                      Chưa có thông báo nào trong ca làm việc.
                    </p>
                  ) : (
                    notifications.map((n) => {
                      const dotColor =
                        n.kind === 'out_of_stock'
                          ? 'bg-red-500'
                          : n.kind === 'done'
                          ? 'bg-emerald-500'
                          : n.kind === 'service'
                          ? 'bg-amber-500'
                          : n.kind === 'order'
                          ? 'bg-brand-600'
                          : 'bg-blue-500';
                      return (
                        <div key={n.id} className="px-4 py-3 flex items-start gap-3 hover:bg-stone-50">
                          <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${dotColor}`} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm text-stone-800 leading-snug">{n.message}</p>
                            <p className="text-[11px] text-stone-400 mt-0.5">
                              {formatTime(n.time)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {user?.role === 'ADMIN' && (
            <Link
              to="/admin"
              className="px-3 py-1.5 rounded-lg bg-stone-100 text-stone-700 text-xs font-semibold hover:bg-stone-200"
            >
              Về Admin
            </Link>
          )}
          <button
            onClick={fetchTablesAndRequests}
            className="p-2 rounded-lg text-stone-500 hover:bg-stone-100"
            title="Làm mới"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            <LogOut className="w-4 h-4" /> Đăng xuất
          </button>
        </div>
      </header>

      {/* Pending Service Requests Banner */}
      {requests.length > 0 && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-3">
          <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm mb-2">
            <Bell className="w-4 h-4 text-amber-600 animate-bounce" />
            Yêu cầu gọi nhân viên ({requests.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {requests.map((r) => (
              <div
                key={r.id}
                className="bg-white border border-amber-300 rounded-xl px-3 py-2 flex items-center gap-3 shadow-sm"
              >
                <div>
                  <span className="font-bold text-xs text-stone-900">{r.session?.table?.name}</span>
                  <span className="text-xs text-stone-600 ml-1.5">{r.type}</span>
                  {r.note && <p className="text-[11px] text-stone-400">{r.note}</p>}
                </div>
                <button
                  onClick={() => handleResolveRequest(r.id)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  Xong
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 max-w-7xl w-full mx-auto">
        {/* Tables Grid */}
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="font-bold text-stone-900">
              Danh sách bàn (
              {selectedArea === 'ALL'
                ? tables.length
                : tables.filter((t) => t.area === selectedArea).length}
              )
            </h2>
            <div className="flex items-center gap-3 text-xs text-stone-600">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Trống
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> Đang phục vụ
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Chờ thanh toán
              </span>
            </div>
          </div>

          {/* Area / Floor Filter */}
          <div className="flex flex-wrap gap-2 mb-4">
            {['ALL', ...Array.from(new Set(tables.map((t) => t.area).filter(Boolean)))].map(
              (area) => (
                <button
                  key={area}
                  onClick={() => setSelectedArea(area)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    selectedArea === area
                      ? 'bg-stone-900 text-white'
                      : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {area === 'ALL' ? 'Tất cả khu vực' : area}
                </button>
              )
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {(selectedArea === 'ALL'
              ? tables
              : tables.filter((t) => t.area === selectedArea)
            ).map((t) => {
              const meta = TABLE_STATUS_META[t.status] || TABLE_STATUS_META.AVAILABLE;
              const isSelected = selectedTableId === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedTableId(t.id)}
                  className={`text-left p-4 rounded-2xl border-2 transition ${meta.color} ${
                    isSelected ? 'ring-2 ring-stone-900 shadow-md' : 'hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-base">{t.name}</span>
                    <span className={`w-2.5 h-2.5 rounded-full ${meta.badge}`} />
                  </div>
                  <p className="text-xs opacity-75 mt-0.5">
                    {t.area} • {t.capacity} chỗ
                  </p>

                  <div className="mt-3 pt-2.5 border-t border-black/10 space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>{meta.label}</span>
                      {t.totalAmount > 0 && <span>{formatVND(t.totalAmount)}</span>}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {t.doneItems > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                          {t.doneItems} món cần mang ra
                        </span>
                      )}
                      {t.pendingItems > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-bold">
                          {t.pendingItems} đang bếp
                        </span>
                      )}
                      {t.pendingRequests > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                          {t.pendingRequests} gọi NV
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Table Detail Panel */}
        <div className="lg:col-span-5">
          {!tableDetail ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-stone-400">
              <Utensils className="w-10 h-10 mx-auto mb-2 opacity-40" />
              <p className="text-sm">Chọn một bàn bên trái để xem đơn hàng và thanh toán</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden flex flex-col">
              <div className="p-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
                <div>
                  <h3 className="font-bold text-lg text-stone-900">{tableDetail.table.name}</h3>
                  <p className="text-xs text-stone-500">
                    {tableDetail.table.area} •{' '}
                    {tableDetail.session
                      ? `Mở lúc ${formatTime(tableDetail.session.openedAt)}`
                      : 'Đang trống'}
                  </p>
                </div>
                <Link
                  to={`/menu/${tableDetail.table.qrToken}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-100"
                >
                  Link QR <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>

              {!tableDetail.session ? (
                <div className="p-8 text-center space-y-4">
                  <p className="text-sm text-stone-500">Bàn hiện đang trống.</p>
                  <button
                    onClick={() => handleOpenTable(tableDetail.table.id)}
                    className="px-6 py-2.5 rounded-xl bg-brand-600 text-white font-semibold text-sm hover:bg-brand-700"
                  >
                    Mở bàn cho khách
                  </button>
                </div>
              ) : (
                <div className="p-4 space-y-4">
                  <div className="flex gap-2">
                    <button
                      onClick={openAddDishModal}
                      className="flex-1 py-2 rounded-xl bg-orange-50 text-brand-700 border border-orange-200 text-xs font-bold flex items-center justify-center gap-1 hover:bg-orange-100"
                    >
                      <Plus className="w-4 h-4" /> Nhập món hộ khách
                    </button>
                    {(tableDetail.order?.items || []).filter((i) => i.status !== 'CANCELLED')
                      .length === 0 && (
                      <button
                        onClick={() => handleCloseTable(tableDetail.table.id)}
                        className="px-3 py-2 rounded-xl bg-stone-100 text-stone-700 text-xs font-semibold hover:bg-stone-200"
                      >
                        Đóng bàn
                      </button>
                    )}
                  </div>

                  {/* Order items */}
                  <div className="max-h-80 overflow-y-auto divide-y divide-stone-100 border border-stone-200 rounded-xl">
                    {(tableDetail.order?.items || []).length === 0 ? (
                      <p className="p-6 text-center text-xs text-stone-400">
                        Chưa có món nào được gọi.
                      </p>
                    ) : (
                      tableDetail.order.items.map((item) => {
                        const meta = ITEM_STATUS_META[item.status] || ITEM_STATUS_META.PENDING;
                        return (
                          <div
                            key={item.id}
                            className="p-3 flex items-center justify-between gap-2 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-stone-900 truncate">
                                <span className="text-brand-600">{item.quantity}x</span>{' '}
                                {item.dish?.name}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[11px] text-stone-400">
                                  Lượt #{item.roundNo} • {formatVND(item.unitPrice * item.quantity)}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${meta.color}`}
                                >
                                  {meta.label}
                                </span>
                              </div>
                              {item.note && (
                                <p className="text-xs text-stone-500 italic">"{item.note}"</p>
                              )}
                            </div>

                            {item.status !== 'SERVED' && item.status !== 'CANCELLED' && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => handleItemStatus(item.id, 'SERVED')}
                                  className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 flex items-center gap-1"
                                  title="Đánh dấu đã phục vụ"
                                >
                                  <Check className="w-3.5 h-3.5" /> Ra món
                                </button>
                                <button
                                  onClick={() => handleItemStatus(item.id, 'CANCELLED')}
                                  className="p-1 rounded-lg text-red-500 hover:bg-red-50"
                                  title="Hủy món"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Billing & Payment */}
                  <div className="bg-stone-50 rounded-xl p-4 space-y-2 border border-stone-200">
                    <div className="flex justify-between text-xs text-stone-600">
                      <span>Tiền món</span>
                      <span>{formatVND(tableDetail.bill?.subtotal)}</span>
                    </div>
                    {tableDetail.bill?.taxPercent > 0 && (
                      <div className="flex justify-between text-xs text-stone-600">
                        <span>VAT ({tableDetail.bill.taxPercent}%)</span>
                        <span>{formatVND(tableDetail.bill.taxAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-base text-stone-900 pt-2 border-t border-stone-200">
                      <span>Tổng thanh toán</span>
                      <span className="text-brand-600">
                        {formatVND(tableDetail.bill?.totalAmount)}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2">
                      {[
                        { value: 'CASH', label: 'Tiền mặt' },
                        { value: 'TRANSFER', label: 'Chuyển khoản' },
                        { value: 'CARD', label: 'Thẻ' },
                      ].map((m) => (
                        <button
                          key={m.value}
                          onClick={() => setPayMethod(m.value)}
                          className={`py-1.5 rounded-lg text-xs font-semibold border transition ${
                            payMethod === m.value
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'bg-white text-stone-700 border-stone-300'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={handlePay}
                      disabled={(tableDetail.bill?.totalAmount || 0) <= 0}
                      className="w-full mt-2 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <CreditCard className="w-4 h-4" /> Xác nhận thanh toán & Đóng bàn
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add Dish Modal for Staff */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
              <h3 className="font-bold text-stone-900">
                Nhập món hộ — {tableDetail?.table?.name}
              </h3>
              <button onClick={() => setAddModalOpen(false)}>
                <X className="w-5 h-5 text-stone-400" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {menuCategories.map((cat) => (
                <div key={cat.id}>
                  <h4 className="font-bold text-xs uppercase text-stone-500 mb-2">{cat.name}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {cat.dishes
                      .filter((d) => d.isAvailable)
                      .map((dish) => {
                        const inCart = quickCart.find((c) => c.dish.id === dish.id);
                        return (
                          <button
                            key={dish.id}
                            onClick={() => addQuickDish(dish)}
                            className="p-2.5 rounded-xl border border-stone-200 hover:border-brand-500 text-left flex items-center justify-between"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-stone-900 truncate">
                                {dish.name}
                              </p>
                              <p className="text-xs text-brand-600 font-medium">
                                {formatVND(dish.price)}
                              </p>
                            </div>
                            {inCart ? (
                              <span className="px-2 py-0.5 rounded-full bg-brand-600 text-white text-xs font-bold">
                                x{inCart.quantity}
                              </span>
                            ) : (
                              <Plus className="w-4 h-4 text-stone-400" />
                            )}
                          </button>
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-stone-200 flex items-center justify-between bg-stone-50">
              <span className="text-sm font-semibold text-stone-700">
                Đã chọn: {quickCart.reduce((s, c) => s + c.quantity, 0)} món
              </span>
              <button
                onClick={submitQuickOrder}
                disabled={quickCart.length === 0}
                className="px-5 py-2 rounded-xl bg-brand-600 text-white font-semibold text-sm hover:bg-brand-700 disabled:opacity-50"
              >
                Gửi xuống bếp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
