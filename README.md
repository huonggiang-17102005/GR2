# GrillHub — Website Quản lý Quán Lẩu Nướng & Gọi Món qua Mã QR (GR2)

Hệ thống fullstack phục vụ báo cáo học phần **GR2** với 4 vai trò cốt lõi hoạt động theo thời gian thực (**Khách hàng QR ↔ Bếp ↔ Nhân viên phục vụ ↔ Quản trị viên**).

## Công nghệ sử dụng
- **Frontend:** React + Vite, Tailwind CSS, React Router, Recharts, `qrcode.react`, `socket.io-client`
- **Backend:** Node.js + Express, Prisma ORM, PostgreSQL (Supabase), Socket.IO, JWT + bcrypt, Zod, `qrcode`, Multer

---

## Hướng dẫn kết nối Supabase & chạy dự án (3 phút)

### Bước 1: Tạo Database PostgreSQL trên Supabase
1. Truy cập https://supabase.com và đăng nhập → bấm **New project**.
2. Đặt tên project (ví dụ `lau-nuong-gr2`), đặt **Database Password** (nhớ lưu lại mật khẩu này), chọn region gần nhất (**Singapore / ap-southeast-1**) → bấm **Create new project**.
3. Sau khi project khởi tạo xong (~1 phút), bấm nút **Connect** (trên thanh trên cùng) → chọn tab **ORMs** → chọn **Prisma** (hoặc tab **Connection String** → **URI**):
   - Copy `DATABASE_URL` (Transaction pooler, cổng `6543`, có `?pgbouncer=true`)
   - Copy `DIRECT_URL` (Session pooler / Direct connection, cổng `5432`)
   - Thay `[YOUR-PASSWORD]` bằng mật khẩu database bạn vừa đặt.

### Bước 2: Tạo file `backend/.env`
Copy file `backend/.env.example` thành `backend/.env` và dán 2 chuỗi kết nối vừa copy vào:
```env
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.<project-ref>:<password>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres"
PORT=4000
JWT_SECRET="gr2-lau-nuong-super-secret-key-2026"
FRONTEND_URL="http://localhost:5173"
```

### Bước 3: Đẩy bảng (Schema) & tạo dữ liệu mẫu lên Supabase
Chạy 2 lệnh sau tại thư mục gốc `D:\GR2\GR2`:
```bash
npm run db:push
npm run db:seed
```
Lệnh `db:seed` sẽ tự tạo sẵn:
- 3 tài khoản mặc định (mật khẩu chung: `123456`):
  - **Admin:** `admin` / `123456`
  - **Nhân viên phục vụ:** `staff` / `123456`
  - **Bếp:** `kitchen` / `123456`
- 6 danh mục, 19 món lẩu nướng có ảnh, 8 bàn ăn kèm mã QR và 5 hóa đơn mẫu để hiển thị sẵn biểu đồ doanh thu.

### Bước 4: Chạy hệ thống
Mở 2 terminal tại `D:\GR2\GR2`:
- **Terminal 1 (Backend - port 4000):**
  ```bash
  npm run dev:backend
  ```
- **Terminal 2 (Frontend - port 5173):**
  ```bash
  npm run dev:frontend
  ```
Truy cập **http://localhost:5173** để bắt đầu demo!

---

## Kịch bản Demo 4 màn hình cho buổi báo cáo
Mở song song các tab trình duyệt:
1. **Tab 1 — Khách hàng:** Vào `http://localhost:5173`, chọn **Bàn 01** (hoặc quét QR từ trang Admin) → Chọn nước lẩu + thịt → Gửi order lượt 1 → Gọi thêm món lượt 2 → Bấm **Gọi nhân viên**.
2. **Tab 2 — Bếp (`/kitchen`):** Đăng nhập `kitchen / 123456` → Thấy món mới hiện tức thì → Bấm **Nhận làm** → **Đã xong** (tab Khách hàng tự đổi trạng thái không cần F5). Thử tab **Báo hết món** để khóa 1 món ngay lập tức.
3. **Tab 3 — Nhân viên (`/staff`):** Đăng nhập `staff / 123456` → Thấy Bàn 01 chuyển cam, có thông báo gọi nhân viên & món bếp làm xong → Bấm **Xong** yêu cầu, bấm **Ra món**, thử **Nhập món hộ khách** → Chọn Tiền mặt/Chuyển khoản → **Xác nhận thanh toán & Đóng bàn**.
4. **Tab 4 — Quản trị viên (`/admin`):** Đăng nhập `admin / 123456` → Xem **Biểu đồ doanh thu** tự cập nhật, vào **Bàn & Mã QR** tải ảnh QR PNG, vào **Thực đơn** thêm/sửa món.
