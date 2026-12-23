import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChefHat, Flame, CheckCircle2, LogOut, RefreshCw, Ban, Check } from 'lucide-react';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { useAuth } from '../../context/AuthContext';
import { formatTime, ITEM_STATUS_META } from '../../lib/format';

export default function KitchenDisplayPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState('QUEUE'); // QUEUE | AVAILABILITY
  const [queue, setQueue] = useState([]);
  const [dishes, setDishes] = useState([]);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const fetchQueue = useCallback(async () => {
    const res = await api.get('/kitchen/queue');
    setQueue(res.data);
  }, []);

  const fetchDishes = useCallback(async () => {
    const res = await api.get('/kitchen/dishes');
    setDishes(res.data);
  }, []);

  useEffect(() => {
    fetchQueue();
    fetchDishes();
  }, [fetchQueue, fetchDishes]);

  useEffect(() => {
    const socket = getSocket();
    socket.emit('join:role', 'KITCHEN');

    const onOrderCreated = (data) => {
      showToast(`🔔 Món mới từ ${data.tableName} (Lượt #${data.roundNo})!`);
      fetchQueue();
    };
    const onRefresh = () => fetchQueue();
    const onDishUpdated = () => fetchDishes();

    socket.on('order:created', onOrderCreated);
    socket.on('item:updated', onRefresh);
    socket.on('order:updated', onRefresh);
    socket.on('dish:updated', onDishUpdated);

    return () => {
      socket.off('order:created', onOrderCreated);
      socket.off('item:updated', onRefresh);
      socket.off('order:updated', onRefresh);
      socket.off('dish:updated', onDishUpdated);
    };
  }, [fetchQueue, fetchDishes]);

  const updateItemStatus = async (itemId, status) => {
    await api.patch(`/kitchen/items/${itemId}/status`, { status });
    fetchQueue();
  };

  const toggleDishAvailability = async (dish) => {
    await api.patch(`/kitchen/dishes/${dish.id}/availability`, {
      isAvailable: !dish.isAvailable,
    });
    showToast(
      !dish.isAvailable
        ? `Đã mở lại món "${dish.name}"`
        : `Đã báo tạm hết món "${dish.name}" trên thực đơn khách`
    );
    fetchDishes();
  };

  // Group queue items into tickets by (orderId + roundNo)
  const tickets = useMemo(() => {
    const map = new Map();
    for (const item of queue) {
      const key = `${item.orderId}-${item.roundNo}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          tableName: item.tableName,
          tableArea: item.tableArea,
          roundNo: item.roundNo,
          createdAt: item.createdAt,
          items: [],
        });
      }
      map.get(key).items.push(item);
    }
    return Array.from(map.values());
  }, [queue]);

  const pendingCount = queue.filter((i) => i.status === 'PENDING').length;
  const cookingCount = queue.filter((i) => i.status === 'COOKING').length;

  return (
    <div className="min-h-screen bg-stone-900 text-stone-100 flex flex-col">
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-brand-600 text-white px-4 py-3 rounded-xl shadow-xl text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 bg-stone-950 border-b border-stone-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center">
            <ChefHat className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-bold text-lg text-white">Màn hình Bếp (KDS)</h1>
            <p className="text-xs text-stone-400">
              Chờ làm: <strong className="text-amber-400">{pendingCount}</strong> • Đang chế biến:{' '}
              <strong className="text-blue-400">{cookingCount}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab('QUEUE')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === 'QUEUE' ? 'bg-brand-600 text-white' : 'bg-stone-800 text-stone-300'
            }`}
          >
            Phiếu chế biến ({tickets.length})
          </button>
          <button
            onClick={() => setTab('AVAILABILITY')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === 'AVAILABILITY' ? 'bg-brand-600 text-white' : 'bg-stone-800 text-stone-300'
            }`}
          >
            Báo hết món
          </button>
          {user?.role === 'ADMIN' && (
            <Link
              to="/admin"
              className="px-3 py-2 rounded-xl bg-stone-800 text-stone-300 text-xs font-semibold hover:bg-stone-700"
            >
              Về Admin
            </Link>
          )}
          <button
            onClick={fetchQueue}
            className="p-2 rounded-xl bg-stone-800 text-stone-300 hover:bg-stone-700"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="px-3 py-2 rounded-xl bg-red-500/20 text-red-300 text-xs font-semibold hover:bg-red-500/30 flex items-center gap-1"
          >
            <LogOut className="w-4 h-4" /> Thoát
          </button>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
        {tab === 'QUEUE' ? (
          tickets.length === 0 ? (
            <div className="text-center py-24 text-stone-500">
              <CheckCircle2 className="w-14 h-14 mx-auto mb-3 opacity-30" />
              <p className="text-lg font-medium">Hiện không có món nào cần chế biến</p>
              <p className="text-sm mt-1">Đơn mới từ khách hoặc nhân viên sẽ tự động hiện tại đây.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tickets.map((ticket) => (
                <div
                  key={ticket.key}
                  className="bg-stone-800 rounded-2xl border border-stone-700 overflow-hidden flex flex-col"
                >
                  <div className="px-4 py-3 bg-stone-950/60 border-b border-stone-700 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-base text-amber-400">{ticket.tableName}</span>
                      <span className="text-xs text-stone-400 ml-2">
                        {ticket.tableArea} • Lượt #{ticket.roundNo}
                      </span>
                    </div>
                    <span className="text-xs font-mono text-stone-400">
                      {formatTime(ticket.createdAt)}
                    </span>
                  </div>

                  <div className="p-3 space-y-2.5 flex-1">
                    {ticket.items.map((item) => {
                      const meta = ITEM_STATUS_META[item.status];
                      return (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-stone-900/80 border border-stone-700/80 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-white">
                              <span className="text-brand-500 text-base mr-1">
                                {item.quantity}x
                              </span>
                              {item.dishName}
                            </p>
                            {item.note && (
                              <p className="text-xs text-amber-300 mt-1 bg-amber-500/10 px-2 py-0.5 rounded inline-block">
                                Ghi chú: {item.note}
                              </p>
                            )}
                            <div className="mt-1">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded border ${meta.color}`}
                              >
                                {meta.label}
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0">
                            {item.status === 'PENDING' && (
                              <button
                                onClick={() => updateItemStatus(item.id, 'COOKING')}
                                className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1"
                              >
                                <Flame className="w-3.5 h-3.5" /> Nhận làm
                              </button>
                            )}
                            {item.status === 'COOKING' && (
                              <button
                                onClick={() => updateItemStatus(item.id, 'DONE')}
                                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" /> Đã xong
                              </button>
                            )}
                            {item.status === 'DONE' && (
                              <span className="text-xs text-emerald-400 font-semibold">
                                Chờ NV ra món
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="bg-stone-800 rounded-2xl border border-stone-700 p-5">
            <h2 className="font-bold text-white mb-4">
              Bật / Tắt nhanh trạng thái còn hàng (cập nhật tức thì lên menu khách)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {dishes.map((dish) => (
                <div
                  key={dish.id}
                  className={`p-3.5 rounded-xl bg-stone-900 border flex items-center justify-between gap-3 transition ${
                    dish.isAvailable ? 'border-stone-700' : 'border-red-500/40 bg-red-950/20'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-white truncate">{dish.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-stone-400">{dish.category?.name}</span>
                      <span
                        className={`text-[11px] font-semibold flex items-center gap-1 ${
                          dish.isAvailable ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            dish.isAvailable ? 'bg-emerald-400' : 'bg-red-400'
                          }`}
                        />
                        {dish.isAvailable ? 'Còn hàng' : 'Tạm hết'}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleDishAvailability(dish)}
                    className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                      dish.isAvailable
                        ? 'bg-red-600/20 text-red-300 border border-red-500/40 hover:bg-red-600/30'
                        : 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-600/30'
                    }`}
                  >
                    {dish.isAvailable ? (
                      <>
                        <Ban className="w-3.5 h-3.5" /> Báo hết
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" /> Mở bán lại
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
