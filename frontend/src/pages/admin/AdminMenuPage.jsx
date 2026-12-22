import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X, Upload } from 'lucide-react';
import api from '../../lib/api';
import { formatVND } from '../../lib/format';

export default function AdminMenuPage() {
  const [categories, setCategories] = useState([]);
  const [dishes, setDishes] = useState([]);
  const [newCatName, setNewCatName] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDish, setEditingDish] = useState(null);
  const [form, setForm] = useState({
    categoryId: '',
    name: '',
    description: '',
    unit: 'Đĩa',
    price: 50000,
    imageUrl: '',
    spicyLevel: 0,
    allergens: '',
    isAvailable: true,
  });

  const loadData = async () => {
    const [cRes, dRes] = await Promise.all([
      api.get('/admin/categories'),
      api.get('/admin/dishes'),
    ]);
    setCategories(cRes.data);
    setDishes(dRes.data);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await api.post('/admin/categories', { name: newCatName.trim(), sortOrder: categories.length + 1 });
    setNewCatName('');
    loadData();
  };

  const handleDeleteCategory = async (id) => {
    try {
      await api.delete(`/admin/categories/${id}`);
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể xóa danh mục');
    }
  };

  const openCreateDish = () => {
    setEditingDish(null);
    setForm({
      categoryId: categories[0]?.id || '',
      name: '',
      description: '',
      unit: 'Đĩa',
      price: 89000,
      imageUrl: '',
      spicyLevel: 0,
      allergens: '',
      isAvailable: true,
    });
    setModalOpen(true);
  };

  const openEditDish = (dish) => {
    setEditingDish(dish);
    setForm({
      categoryId: dish.categoryId,
      name: dish.name,
      description: dish.description || '',
      unit: dish.unit,
      price: dish.price,
      imageUrl: dish.imageUrl || '',
      spicyLevel: dish.spicyLevel || 0,
      allergens: dish.allergens || '',
      isAvailable: dish.isAvailable,
    });
    setModalOpen(true);
  };

  const handleUploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    const res = await api.post('/admin/upload', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    setForm((prev) => ({ ...prev, imageUrl: res.data.imageUrl }));
  };

  const handleSaveDish = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      categoryId: Number(form.categoryId),
      price: Number(form.price),
      spicyLevel: Number(form.spicyLevel),
    };
    if (editingDish) {
      await api.put(`/admin/dishes/${editingDish.id}`, payload);
    } else {
      await api.post('/admin/dishes', payload);
    }
    setModalOpen(false);
    loadData();
  };

  const toggleAvailability = async (dish) => {
    await api.patch(`/admin/dishes/${dish.id}/availability`, { isAvailable: !dish.isAvailable });
    loadData();
  };

  const handleDeleteDish = async (id) => {
    if (!window.confirm('Ẩn món này khỏi thực đơn?')) return;
    await api.delete(`/admin/dishes/${id}`);
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Quản lý Thực đơn & Danh mục</h1>
          <p className="text-sm text-stone-500">Thêm, sửa, ẩn món ăn và bật/tắt trạng thái còn hàng</p>
        </div>
        <button
          onClick={openCreateDish}
          className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold flex items-center gap-2 hover:bg-brand-700"
        >
          <Plus className="w-4 h-4" /> Thêm món ăn
        </button>
      </div>

      {/* Categories Section */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5">
        <h2 className="font-bold text-stone-900 mb-3 text-sm">Danh mục món ({categories.length})</h2>
        <div className="flex flex-wrap gap-2 mb-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-stone-100 text-stone-800 text-xs font-semibold"
            >
              <span>
                {cat.name} ({cat._count?.dishes || 0})
              </span>
              <button
                onClick={() => handleDeleteCategory(cat.id)}
                className="text-stone-400 hover:text-red-600"
                title="Xóa danh mục"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
        <form onSubmit={handleAddCategory} className="flex gap-2 max-w-md">
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="Tên danh mục mới..."
            className="flex-1 px-3.5 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:border-brand-500"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800"
          >
            Thêm danh mục
          </button>
        </form>
      </div>

      {/* Dishes Table */}
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Món ăn</th>
                <th className="px-4 py-3">Danh mục</th>
                <th className="px-4 py-3">Giá</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {dishes.map((dish) => (
                <tr key={dish.id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={dish.imageUrl || 'https://placehold.co/80x80?text=Food'}
                        alt={dish.name}
                        className="w-11 h-11 rounded-lg object-cover bg-stone-100"
                      />
                      <div>
                        <p className="font-semibold text-stone-900">{dish.name}</p>
                        <p className="text-xs text-stone-400">ĐVT: {dish.unit}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-stone-600">{dish.category?.name}</td>
                  <td className="px-4 py-3 font-semibold text-brand-700">
                    {formatVND(dish.price)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleAvailability(dish)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        dish.isAvailable
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {dish.isAvailable ? 'Còn hàng' : 'Hết hàng'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1">
                    <button
                      onClick={() => openEditDish(dish)}
                      className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteDish(dish.id)}
                      className="p-2 rounded-lg text-red-500 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Dish Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDish}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-stone-900">
                {editingDish ? 'Sửa món ăn' : 'Thêm món ăn mới'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5 text-stone-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-stone-600 mb-1">Tên món *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Danh mục *</label>
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Giá (VNĐ) *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Đơn vị tính</label>
                <input
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Độ cay (0-3)</label>
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={form.spicyLevel}
                  onChange={(e) => setForm({ ...form, spicyLevel: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Ảnh món (Link URL hoặc tải ảnh từ máy)
                </label>
                <div className="flex gap-2">
                  <input
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="https://..."
                    className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                  <label className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-semibold text-stone-700 cursor-pointer flex items-center gap-1">
                    <Upload className="w-4 h-4" /> Tải lên
                    <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-semibold text-stone-600 mb-1">Mô tả</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-sm font-semibold text-stone-700"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
              >
                Lưu món
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
