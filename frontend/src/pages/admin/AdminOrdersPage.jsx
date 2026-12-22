import { useEffect, useState } from 'react';
import api from '../../lib/api';
import { formatVND, formatDateTime } from '../../lib/format';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('ALL');

  useEffect(() => {
    api.get('/admin/orders', { params: { status: filter } }).then((res) => setOrders(res.data));
  }, [filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Danh sách Đơn hàng</h1>
          <p className="text-sm text-stone-500">Tra cứu các hóa đơn đang mở và đã thanh toán</p>
        </div>
        <div className="flex gap-2">
          {[
            { value: 'ALL', label: 'Tất cả' },
            { value: 'OPEN', label: 'Đang phục vụ' },
            { value: 'PAID', label: 'Đã thanh toán' },
          ].map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold ${
                filter === f.value
                  ? 'bg-stone-900 text-white'
                  : 'bg-white border border-stone-200 text-stone-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {orders.map((o) => (
          <div key={o.id} className="bg-white rounded-2xl border border-stone-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100">
              <div>
                <span className="font-bold text-stone-900">
                  Đơn #{o.id} — {o.session?.table?.name} ({o.session?.table?.area})
                </span>
                <p className="text-xs text-stone-400 mt-0.5">
                  Tạo lúc: {formatDateTime(o.createdAt)}
                  {o.closedAt && ` • Thanh toán: ${formatDateTime(o.closedAt)}`}
                </p>
              </div>
              <div className="text-right">
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    o.status === 'PAID'
                      ? 'bg-emerald-100 text-emerald-700'
                      : o.status === 'OPEN'
                      ? 'bg-orange-100 text-orange-700'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {o.status === 'PAID'
                    ? 'Đã thanh toán'
                    : o.status === 'OPEN'
                    ? 'Đang mở'
                    : 'Đã hủy'}
                </span>
                <p className="font-bold text-brand-600 mt-1">{formatVND(o.totalAmount)}</p>
              </div>
            </div>

            <div className="pt-3 flex flex-wrap gap-2">
              {o.items
                .filter((i) => i.status !== 'CANCELLED')
                .map((i) => (
                  <span
                    key={i.id}
                    className="px-2.5 py-1 rounded-lg bg-stone-50 border border-stone-200 text-xs text-stone-700"
                  >
                    <strong>{i.quantity}x</strong> {i.dish?.name} ({formatVND(i.unitPrice)})
                  </span>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
