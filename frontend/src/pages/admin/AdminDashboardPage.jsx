import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { DollarSign, Receipt, Utensils, TrendingUp } from 'lucide-react';
import api from '../../lib/api';
import { formatVND } from '../../lib/format';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get('/admin/stats').then((res) => setStats(res.data));
  }, []);

  if (!stats) {
    return <p className="text-sm text-stone-500">Đang tải dữ liệu thống kê...</p>;
  }

  const cards = [
    {
      label: 'Doanh thu hôm nay',
      value: formatVND(stats.todayRevenue),
      sub: `${stats.todayOrdersCount} hóa đơn đã thanh toán`,
      icon: DollarSign,
      color: 'bg-brand-100 text-brand-700',
    },
    {
      label: 'Doanh thu 7 ngày',
      value: formatVND(stats.weekRevenue),
      sub: `${stats.weekOrdersCount} hóa đơn trong tuần`,
      icon: TrendingUp,
      color: 'bg-emerald-100 text-emerald-700',
    },
    {
      label: 'Bàn đang phục vụ',
      value: `${stats.activeTablesCount} / ${stats.totalTablesCount}`,
      sub: 'Cập nhật theo thời gian thực',
      icon: Utensils,
      color: 'bg-blue-100 text-blue-700',
    },
    {
      label: 'Tổng đơn tuần này',
      value: stats.weekOrdersCount,
      sub: 'Hóa đơn hoàn tất',
      icon: Receipt,
      color: 'bg-amber-100 text-amber-700',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Tổng quan doanh thu</h1>
        <p className="text-sm text-stone-500">Thống kê hoạt động quán 7 ngày gần nhất</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-stone-500">{c.label}</span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${c.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl font-bold text-stone-900">{c.value}</p>
              <p className="text-xs text-stone-400 mt-1">{c.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts & Top Dishes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
          <h2 className="font-bold text-stone-900 mb-4">Biểu đồ doanh thu 7 ngày gần nhất</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.dailyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis
                  tick={{ fontSize: 12 }}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => [formatVND(value), 'Doanh thu']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e7e5e4' }}
                />
                <Bar dataKey="revenue" fill="#ea580c" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
          <h2 className="font-bold text-stone-900 mb-4">Top món bán chạy</h2>
          {stats.topDishes.length === 0 ? (
            <p className="text-sm text-stone-400">Chưa có dữ liệu bán hàng.</p>
          ) : (
            <div className="space-y-3">
              {stats.topDishes.map((d, idx) => (
                <div
                  key={d.dishId}
                  className="flex items-center justify-between p-3 rounded-xl bg-stone-50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-900 truncate">{d.name}</p>
                      <p className="text-xs text-stone-500">Đã bán: {d.quantity}</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-brand-700 shrink-0">
                    {formatVND(d.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
