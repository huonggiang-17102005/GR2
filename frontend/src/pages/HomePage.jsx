import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, QrCode, Users, ChefHat, ShieldCheck, ArrowRight } from 'lucide-react';
import api from '../lib/api';

export default function HomePage() {
  const [tables, setTables] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/public/tables')
      .then((res) => setTables(res.data))
      .catch(() => setError('Chưa kết nối được Backend / Database. Hãy kiểm tra file backend/.env và chạy server.'));
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-stone-50 to-amber-50">
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-brand-600 text-white flex items-center justify-center shadow-lg shadow-brand-600/20">
              <Flame className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-stone-900">GrillHub</h1>
              <p className="text-sm text-stone-600">
                Hệ thống quản lý quán lẩu nướng & gọi món qua mã QR (GR2)
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 text-white font-medium hover:bg-stone-800 transition"
          >
            Đăng nhập nội bộ
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Role portals */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
          <Link
            to="/login?role=STAFF"
            className="group bg-white p-5 rounded-2xl border border-stone-200 hover:border-brand-500 hover:shadow-md transition"
          >
            <div className="w-10 h-10 rounded-xl bg-orange-100 text-brand-700 flex items-center justify-center mb-3">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="font-semibold text-stone-900 group-hover:text-brand-600">
              Nhân viên phục vụ
            </h2>
            <p className="text-sm text-stone-500 mt-1">
              Sơ đồ bàn realtime, nhập món hộ, xử lý gọi nhân viên & thanh toán.
            </p>
            <p className="text-xs text-stone-400 mt-3 font-mono">TK mẫu: staff / 123456</p>
          </Link>

          <Link
            to="/login?role=KITCHEN"
            className="group bg-white p-5 rounded-2xl border border-stone-200 hover:border-brand-500 hover:shadow-md transition"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mb-3">
              <ChefHat className="w-5 h-5" />
            </div>
            <h2 className="font-semibold text-stone-900 group-hover:text-brand-600">
              Màn hình Bếp (KDS)
            </h2>
            <p className="text-sm text-stone-500 mt-1">
              Nhận đơn realtime theo bàn/lượt, cập nhật chế biến & báo hết hàng.
            </p>
            <p className="text-xs text-stone-400 mt-3 font-mono">TK mẫu: kitchen / 123456</p>
          </Link>

          <Link
            to="/login?role=ADMIN"
            className="group bg-white p-5 rounded-2xl border border-stone-200 hover:border-brand-500 hover:shadow-md transition"
          >
            <div className="w-10 h-10 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center mb-3">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="font-semibold text-stone-900 group-hover:text-brand-600">
              Quản trị viên (Admin)
            </h2>
            <p className="text-sm text-stone-500 mt-1">
              Quản lý thực đơn, bàn & mã QR, nhân viên, đơn hàng và thống kê doanh thu.
            </p>
            <p className="text-xs text-stone-400 mt-3 font-mono">TK mẫu: admin / 123456</p>
          </Link>
        </div>

        {/* Quick Customer QR Demo */}
        <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <QrCode className="w-5 h-5 text-brand-600" />
            <h2 className="text-lg font-semibold text-stone-900">
              Demo nhanh màn hình Khách hàng (Quét mã QR tại bàn)
            </h2>
          </div>
          <p className="text-sm text-stone-500 mb-5">
            Chọn bất kỳ bàn nào bên dưới để giả lập thao tác khách dùng điện thoại quét QR mở trang gọi món:
          </p>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm mb-4">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {tables.map((t) => (
              <Link
                key={t.id}
                to={`/menu/${t.qrToken}`}
                className="flex flex-col p-4 rounded-xl border border-stone-200 hover:border-brand-500 hover:bg-orange-50/50 transition"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-stone-900">{t.name}</span>
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      t.status === 'AVAILABLE'
                        ? 'bg-emerald-500'
                        : t.status === 'OCCUPIED'
                        ? 'bg-orange-500'
                        : 'bg-rose-500'
                    }`}
                  />
                </div>
                <span className="text-xs text-stone-500 mt-1">
                  {t.area} • {t.capacity} chỗ
                </span>
                <span className="text-xs text-brand-600 font-medium mt-3 inline-flex items-center gap-1">
                  Mở thực đơn <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
