import type { KhoiDonVi } from '@/types/donVi'

export type UserRole = 'ADMIN' | 'CB_VH_XH' | 'LANH_DAO' | 'HIEU_TRUONG' | 'CB_TRUONG'

// Mật khẩu KHÔNG nằm ở đây. Hồ sơ tài khoản được đồng bộ công khai qua app_state,
// nên mật khẩu được băm bcrypt và giữ ở bảng riêng `mat_khau` trên Supabase -
// bảng đó bật RLS không policy, chỉ truy cập được qua các hàm trong src/lib/auth.ts.
// Quyền được cấp thêm hoặc thu hồi riêng cho một tài khoản, ngoài mặc định của
// vai trò. Mỗi phần tử có dạng "tàiNguyên:hànhĐộng", ví dụ "luong:write".
// Dùng cho các trường hợp đặc thù - chẳng hạn một hiệu trưởng được giao kiêm
// nhiệm thêm việc, hoặc một tài khoản cần tạm thu hồi quyền sửa.
export interface QuyenRieng {
  them?: string[]
  bot?: string[]
}

export interface User {
  id: string
  username: string
  fullName: string
  role: UserRole
  donViId: string | null
  /**
   * Đơn vị theo dõi thêm ngoài đơn vị của tài khoản, cùng khối (VD kế toán Văn phòng theo dõi, trả lương Lãnh đạo HĐND, UBND).
   * Chỉ quản trị viên gán; máy chủ mở quyền đọc, ghi theo trường này (tools/sql/13).
   */
  donViThem?: string[]
  /**
   * Khối đơn vị được giao phụ trách - chỉ dùng cho tài khoản cấp phường (Cán bộ VHXH, Lãnh đạo Phòng).
   * Bỏ trống = cả ba khối. Máy chủ chặn đọc, ghi hồ sơ ngoài khối (tools/sql/11).
   */
  khoiPhuTrach?: KhoiDonVi[]
  active: boolean
  createdAt: string
  quyenRieng?: QuyenRieng
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Quản trị hệ thống',
  CB_VH_XH: 'Cán bộ Văn hóa - Xã hội',
  LANH_DAO: 'Lãnh đạo Phòng VHXH',
  // Mã vai trò giữ nguyên để không phải đổi dữ liệu tài khoản; nay dùng chung cho mọi đơn vị (trường, phòng, ĐVSN)
  HIEU_TRUONG: 'Thủ trưởng đơn vị',
  CB_TRUONG: 'Cán bộ đơn vị (kế toán, tổ chức)',
}
