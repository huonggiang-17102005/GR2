import { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import api from '../../lib/api';

const ROLE_LABELS = {
  ADMIN: 'Quản trị viên',
  STAFF: 'Nhân viên phục vụ',
  KITCHEN: 'Bếp',
};

export default function AdminStaffPage() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({
    fullName: '',
    username: '',
    password: '',
    role: 'STAFF',
  });
  const [error, setError] = useState('');

  const loadUsers = async () => {
    const res = await api.get('/admin/users');
    setUsers(res.data);
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/admin/users', form);
      setForm({ fullName: '', username: '', password: '', role: 'STAFF' });
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tạo tài khoản');
    }
  };

  const toggleActive = async (u) => {
    await api.put(`/admin/users/${u.id}`, {
      fullName: u.fullName,
      role: u.role,
      isActive: !u.isActive,
    });
    loadUsers();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Quản lý Nhân viên & Phân quyền</h1>
        <p className="text-sm text-stone-500">Cấp tài khoản và quản lý quyền truy cập nội bộ</p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white p-5 rounded-2xl border border-stone-200 space-y-3"
      >
        <h2 className="font-bold text-sm text-stone-900">Cấp tài khoản mới</h2>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            required
            placeholder="Họ và tên"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="px-3 py-2 rounded-xl border border-stone-300 text-sm"
          />
          <input
            required
            placeholder="Tên đăng nhập"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            className="px-3 py-2 rounded-xl border border-stone-300 text-sm"
          />
          <input
            required
            type="password"
            placeholder="Mật khẩu (>=6 ký tự)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="px-3 py-2 rounded-xl border border-stone-300 text-sm"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="px-3 py-2 rounded-xl border border-stone-300 text-sm"
          >
            <option value="STAFF">Nhân viên phục vụ</option>
            <option value="KITCHEN">Bếp</option>
            <option value="ADMIN">Quản trị viên</option>
          </select>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 flex items-center justify-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" /> Tạo mới
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Họ tên</th>
              <th className="px-4 py-3">Tên đăng nhập</th>
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-semibold text-stone-900">{u.fullName}</td>
                <td className="px-4 py-3 font-mono text-stone-600">@{u.username}</td>
                <td className="px-4 py-3">
                  <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 text-xs font-semibold">
                    {ROLE_LABELS[u.role] || u.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      u.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {u.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => toggleActive(u)}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    {u.isActive ? 'Khóa tài khoản' : 'Mở khóa'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
