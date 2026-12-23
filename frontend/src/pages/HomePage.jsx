import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  QrCode,
  UtensilsCrossed,
  Clock,
  MapPin,
  Phone,
  LogIn,
  Sparkles,
  CheckCircle2,
  ChefHat,
} from 'lucide-react';
import api from '../lib/api';
import { formatVND } from '../lib/format';

export default function HomePage() {
  const [restaurant, setRestaurant] = useState(null);
  const [categories, setCategories] = useState([]);
  const [activeCatId, setActiveCatId] = useState('ALL');

  useEffect(() => {
    Promise.all([
      api.get('/public/restaurant').catch(() => ({ data: null })),
      api.get('/public/menu').catch(() => ({ data: [] })),
    ]).then(([rRes, mRes]) => {
      if (rRes.data) setRestaurant(rRes.data);
      if (Array.isArray(mRes.data)) setCategories(mRes.data);
    });
  }, []);

  const displayedDishes =
    activeCatId === 'ALL'
      ? categories.flatMap((c) => c.dishes.slice(0, 2)).slice(0, 8)
      : (categories.find((c) => c.id === activeCatId)?.dishes || []).slice(0, 8);

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center shadow-md shadow-brand-600/20">
              <Flame className="w-6 h-6" />
            </div>
            <div>
              <span className="font-bold text-lg text-stone-900 leading-none block">
                {restaurant?.name || 'GrillHub'}
              </span>
              <span className="text-[11px] text-stone-500">Lẩu Nướng Than Hoa</span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600">
            <a href="#how-it-works" className="hover:text-brand-600 transition">
              Cách gọi món QR
            </a>
            <a href="#menu-preview" className="hover:text-brand-600 transition">
              Thực đơn nổi bật
            </a>
            <a href="#contact" className="hover:text-brand-600 transition">
              Liên hệ
            </a>
          </nav>

          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-800 transition"
          >
            <LogIn className="w-4 h-4" />
            Đăng nhập nội bộ
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-stone-950 text-white">
        <div
          className="absolute inset-0 opacity-35 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=1600&auto=format&fit=crop')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-stone-950 via-stone-950/85 to-stone-950/40" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-20 md:py-28 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-600/20 border border-brand-500/40 text-orange-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Trải nghiệm gọi món thông minh tại bàn
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Đậm vị lẩu nướng —{' '}
              <span className="text-brand-500">Quét QR gọi món</span> tức thì tại bàn
            </h1>

            <p className="text-stone-300 text-base sm:text-lg max-w-xl leading-relaxed">
              Thưởng thức nước lẩu đậm đà cùng thịt bò Mỹ nướng than hoa. Quét mã QR đặt ngay trên
              bàn để xem thực đơn, gọi thêm nhiều lượt và thưởng thức món nóng hổi mà không cần chờ đợi.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="#menu-preview"
                className="px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition shadow-lg shadow-brand-600/25 inline-flex items-center gap-2"
              >
                <UtensilsCrossed className="w-4 h-4" />
                Xem thực đơn tham khảo
              </a>
              <a
                href="#how-it-works"
                className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm transition inline-flex items-center gap-2"
              >
                <QrCode className="w-4 h-4" />
                Hướng dẫn gọi món
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 hidden lg:block">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-brand-600 flex items-center justify-center">
                  <QrCode className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="font-bold text-white">Không cần tải ứng dụng</p>
                  <p className="text-xs text-stone-300">Mở trực tiếp trên trình duyệt điện thoại</p>
                </div>
              </div>
              <div className="h-px bg-white/10" />
              <ul className="space-y-2.5 text-sm text-stone-200">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  Tự động nhận diện bàn & dùng chung hóa đơn cả nhóm
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  Gọi thêm món thoải mái nhiều lượt trong suốt bữa ăn
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  Gọi nhân viên thêm nước lẩu, than nướng chỉ 1 chạm
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 w-full">
        <div className="text-center max-w-xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-900">
            3 bước gọi món nhanh tại bàn
          </h2>
          <p className="text-sm text-stone-500 mt-2">
            Đơn giản, minh bạch và đồng bộ trực tiếp với khu bếp & nhân viên phục vụ
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              icon: QrCode,
              title: 'Quét mã QR tại bàn',
              desc: 'Dùng camera điện thoại quét mã QR dán trên mặt bàn để mở thực đơn riêng của bàn bạn.',
            },
            {
              step: '02',
              icon: UtensilsCrossed,
              title: 'Chọn món & gửi bếp',
              desc: 'Chọn nước lẩu, thịt nướng, hải sản kèm ghi chú riêng (ít cay, không hành...) và gửi order nhiều lượt.',
            },
            {
              step: '03',
              icon: ChefHat,
              title: 'Thưởng thức & thanh toán gọn nhẹ',
              desc: 'Đơn được chuyển thẳng xuống bếp để lên món nhanh chóng, dễ dàng xem tạm tính minh bạch ngay tại bàn.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="bg-white rounded-2xl p-6 border border-stone-200/90 shadow-sm relative"
              >
                <span className="text-4xl font-black text-orange-100 absolute top-4 right-5 select-none">
                  {item.step}
                </span>
                <div className="w-11 h-11 rounded-xl bg-orange-50 text-brand-600 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-stone-900 text-base mb-1.5">{item.title}</h3>
                <p className="text-sm text-stone-500 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Menu Preview */}
      <section id="menu-preview" className="bg-white border-y border-stone-200/80 py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-stone-900">Thực đơn nổi bật</h2>
              <p className="text-sm text-stone-500 mt-1">
                Thực đơn tham khảo — Vui lòng quét mã QR tại bàn để đặt món trực tiếp
              </p>
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                onClick={() => setActiveCatId('ALL')}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                  activeCatId === 'ALL'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                Nổi bật
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCatId(cat.id)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    activeCatId === cat.id
                      ? 'bg-brand-600 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {displayedDishes.map((dish) => (
              <div
                key={dish.id}
                className="bg-stone-50 rounded-2xl border border-stone-200/80 overflow-hidden hover:shadow-md transition flex flex-col"
              >
                <div className="h-44 bg-stone-200 relative overflow-hidden">
                  {dish.imageUrl ? (
                    <img
                      src={dish.imageUrl}
                      alt={dish.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-stone-400">
                      <UtensilsCrossed className="w-8 h-8" />
                    </div>
                  )}
                  {!dish.isAvailable && (
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/70 text-white text-[11px] font-semibold">
                      Tạm hết
                    </span>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <h3 className="font-bold text-stone-900 text-sm">{dish.name}</h3>
                  <p className="text-xs text-stone-500 mt-1 line-clamp-2 flex-1">
                    {dish.description}
                  </p>
                  <div className="mt-3 pt-3 border-t border-stone-200/70 flex items-baseline justify-between">
                    <span className="font-bold text-brand-600 text-base">
                      {formatVND(dish.price)}
                    </span>
                    <span className="text-xs text-stone-400">/ {dish.unit}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer / Contact */}
      <footer id="contact" className="bg-stone-900 text-stone-300 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center">
                <Flame className="w-5 h-5" />
              </div>
              <span className="font-bold text-lg text-white">
                {restaurant?.name || 'GrillHub'}
              </span>
            </div>
            <p className="text-sm text-stone-400 leading-relaxed">
              Quán lẩu nướng than hoa mang đến trải nghiệm ẩm thực trọn vị cùng hình thức gọi món
              qua mã QR nhanh gọn tại bàn.
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <h4 className="font-bold text-white mb-2">Thông tin liên hệ</h4>
            <p className="flex items-start gap-2 text-stone-400">
              <MapPin className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" />
              {restaurant?.address || 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội'}
            </p>
            <p className="flex items-center gap-2 text-stone-400">
              <Phone className="w-4 h-4 text-brand-500 shrink-0" />
              {restaurant?.phone || '0988 123 456'}
            </p>
            <p className="flex items-center gap-2 text-stone-400">
              <Clock className="w-4 h-4 text-brand-500 shrink-0" />
              10:30 – 22:30 (Tất cả các ngày trong tuần)
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <h4 className="font-bold text-white mb-2">Dành cho nhân sự</h4>
            <p className="text-stone-400">
              Nhân viên phục vụ, bếp và quản trị viên đăng nhập tại cổng nội bộ để vận hành quán.
            </p>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 mt-1 px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-semibold transition"
            >
              <LogIn className="w-3.5 h-3.5" /> Truy cập hệ thống nội bộ
            </Link>
          </div>
        </div>

        <div className="border-t border-stone-800 py-4 text-center text-xs text-stone-500">
          © 2026 {restaurant?.name || 'GrillHub'}. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
