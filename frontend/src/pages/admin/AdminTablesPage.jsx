import { useEffect, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Plus, Download, Trash2, ExternalLink } from 'lucide-react';
import api from '../../lib/api';

export default function AdminTablesPage() {
  const [tables, setTables] = useState([]);
  const [name, setName] = useState('');
  const [area, setArea] = useState('Tầng 1');
  const [capacity, setCapacity] = useState(4);

  const loadTables = async () => {
    const res = await api.get('/admin/tables');
    setTables(res.data);
  };

  useEffect(() => {
    loadTables();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    await api.post('/admin/tables', { name: name.trim(), area, capacity: Number(capacity) });
    setName('');
    loadTables();
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Xóa bàn này?')) return;
    try {
      await api.delete(`/admin/tables/${id}`);
      loadTables();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể xóa bàn');
    }
  };

  const handleDownloadQR = async (table) => {
    const res = await api.get(`/admin/tables/${table.id}/qr`, {
      params: { baseUrl: window.location.origin },
    });
    const link = document.createElement('a');
    link.href = res.data.qrDataUrl;
    link.download = `QR-${table.name.replace(/\s+/g, '-')}.png`;
    link.click();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Quản lý Bàn & Mã QR</h1>
        <p className="text-sm text-stone-500">
          Sinh mã QR riêng theo từng bàn để in dán trực tiếp cho khách quét gọi món
        </p>
      </div>

      {/* Add Table Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white p-5 rounded-2xl border border-stone-200 flex flex-wrap items-end gap-3"
      >
        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-1">Tên bàn</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Bàn 09"
            className="px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-1">Khu vực</label>
          <input
            value={area}
            onChange={(e) => setArea(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-1">Số chỗ</label>
          <input
            type="number"
            min={1}
            max={20}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            className="w-24 px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Thêm bàn
        </button>
      </form>

      {/* Tables QR Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tables.map((t) => {
          const orderUrl = `${window.location.origin}/menu/${t.qrToken}`;
          return (
            <div
              key={t.id}
              className="bg-white p-5 rounded-2xl border border-stone-200 flex flex-col items-center text-center shadow-sm"
            >
              <div className="w-full flex items-center justify-between mb-3">
                <div className="text-left">
                  <h3 className="font-bold text-stone-900">{t.name}</h3>
                  <p className="text-xs text-stone-500">
                    {t.area} • {t.capacity} chỗ
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(t.id)}
                  className="p-1.5 text-stone-400 hover:text-red-600 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 bg-white border border-stone-200 rounded-xl mb-3">
                <QRCodeCanvas value={orderUrl} size={140} />
              </div>

              <p className="text-[11px] font-mono text-stone-400 truncate w-full mb-3">
                /menu/{t.qrToken}
              </p>

              <div className="flex gap-2 w-full">
                <button
                  onClick={() => handleDownloadQR(t)}
                  className="flex-1 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 flex items-center justify-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Tải PNG
                </button>
                <a
                  href={orderUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2 rounded-xl bg-orange-50 text-brand-700 text-xs font-semibold hover:bg-orange-100 flex items-center justify-center"
                  title="Mở thử thực đơn bàn này"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
