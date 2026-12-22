export function formatVND(amount) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatTime(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ITEM_STATUS_META = {
  PENDING: { label: 'Chờ bếp', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  COOKING: { label: 'Đang chế biến', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  DONE: { label: 'Đã xong', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  SERVED: { label: 'Đã phục vụ', color: 'bg-stone-100 text-stone-700 border-stone-200' },
  CANCELLED: { label: 'Đã hủy', color: 'bg-red-100 text-red-700 border-red-200 line-through' },
};

export const TABLE_STATUS_META = {
  AVAILABLE: { label: 'Trống', color: 'bg-emerald-50 border-emerald-300 text-emerald-800', badge: 'bg-emerald-500' },
  OCCUPIED: { label: 'Đang phục vụ', color: 'bg-orange-50 border-orange-300 text-orange-900', badge: 'bg-orange-500' },
  WAITING_PAYMENT: { label: 'Chờ thanh toán', color: 'bg-rose-50 border-rose-400 text-rose-900', badge: 'bg-rose-500' },
};
