import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Flame, Lock, User, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const roleHint = searchParams.get('role');
  const defaultUsername =
    roleHint === 'ADMIN' ? 'admin' : roleHint === 'KITCHEN' ? 'kitchen' : roleHint === 'STAFF' ? 'staff' : '';

  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState(defaultUsername ? '123456' : '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(username.trim(), password);
      if (user.role === 'ADMIN') navigate('/admin');
      else if (user.role === 'KITCHEN') navigate('/kitchen');
      else navigate('/staff');
    } catch (err) {
      setError(err.response?.data?.message || 'Đăng nhập thất bại. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (u) => {
    setUsername(u);
    setPassword('123456');
    setError('');
  };

  return (
    <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-stone-200 p-8">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800 mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Về trang chủ
        </Link>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-brand-600 text-white flex items-center justify-center">
            <Flame className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-stone-900">Đăng nhập hệ thống</h1>
            <p className="text-xs text-stone-500">Dành cho Nhân viên, Bếp & Quản trị viên</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Tên đăng nhập</label>
            <div className="relative">
              <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                placeholder="admin / staff / kitchen"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Mật khẩu</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-brand-600 text-white font-semibold hover:bg-brand-700 disabled:opacity-60 transition"
          >
            {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-stone-100">
          <p className="text-xs text-stone-500 mb-2">Điền nhanh tài khoản demo (MK: 123456):</p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => quickFill('staff')}
              className="py-1.5 px-2 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-medium text-stone-700"
            >
              Phục vụ
            </button>
            <button
              type="button"
              onClick={() => quickFill('kitchen')}
              className="py-1.5 px-2 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-medium text-stone-700"
            >
              Bếp
            </button>
            <button
              type="button"
              onClick={() => quickFill('admin')}
              className="py-1.5 px-2 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-medium text-stone-700"
            >
              Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
