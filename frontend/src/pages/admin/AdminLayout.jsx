import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import {
  Flame,
  LayoutDashboard,
  UtensilsCrossed,
  QrCode,
  Users,
  Receipt,
  LogOut,
  ChefHat,
  Store,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { to: '/admin', label: 'Thống kê doanh thu', icon: LayoutDashboard, end: true },
  { to: '/admin/menu', label: 'Thực đơn & Danh mục', icon: UtensilsCrossed },
  { to: '/admin/tables', label: 'Bàn & Mã QR', icon: QrCode },
  { to: '/admin/orders', label: 'Đơn hàng', icon: Receipt },
  { to: '/admin/staff', label: 'Nhân viên', icon: Users },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="h-screen overflow-hidden bg-stone-100 flex">
      {/* Sidebar */}
      <aside className="w-64 h-screen bg-stone-900 text-stone-200 flex flex-col shrink-0 overflow-y-auto">
        <div className="p-5 border-b border-stone-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <p className="font-bold text-white leading-tight">GrillHub</p>
            <p className="text-[11px] text-stone-400">Quản trị hệ thống</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-brand-600 text-white'
                      : 'text-stone-300 hover:bg-stone-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            );
          })}

          <div className="pt-4 mt-4 border-t border-stone-800 space-y-1">
            <p className="px-3.5 text-[10px] uppercase tracking-wider text-stone-500 font-semibold mb-1">
              Mở nhanh màn hình
            </p>
            <Link
              to="/staff"
              className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs text-stone-400 hover:bg-stone-800 hover:text-white"
            >
              <Store className="w-4 h-4" /> Màn hình Phục vụ
            </Link>
            <Link
              to="/kitchen"
              className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs text-stone-400 hover:bg-stone-800 hover:text-white"
            >
              <ChefHat className="w-4 h-4" /> Màn hình Bếp
            </Link>
          </div>
        </nav>

        <div className="p-4 border-t border-stone-800">
          <p className="text-xs font-semibold text-white truncate">{user?.fullName}</p>
          <p className="text-[11px] text-stone-400 mb-3">@{user?.username}</p>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="w-full py-2 rounded-xl bg-stone-800 hover:bg-red-600/20 hover:text-red-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Đăng xuất
          </button>
        </div>
      </aside>

      {/* Content */}
      <main className="flex-1 p-6 md:p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
