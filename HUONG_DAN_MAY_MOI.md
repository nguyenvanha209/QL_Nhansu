# QL_Nhansu – Thiết lập trên PC HA-CL-2026 (07/12/2026)

## Đã làm
- Cài Node.js 26.14 (npm 11.21) và Git 2.56.
- `npm install` xong (265 gói). `npm run build` chạy thành công.
- Nối lại Git: `git init` và remote `origin` = `https://github.com/nguyenvanha209/QL_Nhansu.git`, nhánh `main` theo dõi `origin/main`. Không ghi đè tệp nào; mã trong thư mục khớp hoàn toàn với GitHub.

## Anh cần làm
- Tạo `.env.local` từ `.env.example`, điền `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` (lấy ở Supabase, mục Project Settings > API). Để trống thì ứng dụng dùng localStorage.
- Lần đầu đẩy code (`git push`), Git sẽ mở cửa sổ đăng nhập GitHub: anh tự đăng nhập.
- Bản sao lưu dữ liệu `tools\backups`: chép tay từ máy cũ nếu cần.

## Lệnh hay dùng
```powershell
cd E:\PROJECT_CL\QL_Nhansu
npm run dev
```
- Đóng gói: `npm run build`
