import type { KhoiDonVi } from '@/types/donVi'
import { CHUC_VU_HDND_UBND } from '@/types/vienChuc'

// ───────────────────────────────────────────────────────────────────────────
// Khối nào dùng chức năng nào - NƠI DUY NHẤT khai (anh Hạ duyệt 26/12/2026).
// Menu, đường dẫn (RoleGuard), nhắc việc ở Tổng quan đều đọc từ đây, qua usePhamVi().coChucNang.
// Khóa trùng khóa chức năng ở utils/rbac.ts; chức năng không có trong bảng thì cả ba khối đều dùng.
// ───────────────────────────────────────────────────────────────────────────
export const KHOI_CUA_CHUC_NANG: Record<string, KhoiDonVi[]> = {
  // Thông tin đóng BHXH trong ngành giáo dục (căn cứ thâm niên nhà giáo)
  bhxh: ['TRUONG_HOC'],
  thongTinTruong: ['TRUONG_HOC'],
  // Thông báo kết quả theo cấp học, căn cứ để Hiệu trưởng ra quyết định
  thongBao: ['TRUONG_HOC'],
}

/** Các khối đang xem có ít nhất một khối dùng chức năng này */
export const khoiCoChucNang = (chucNang: string, khoiDangXem: KhoiDonVi[]) =>
  !KHOI_CUA_CHUC_NANG[chucNang] || KHOI_CUA_CHUC_NANG[chucNang].some((k) => khoiDangXem.includes(k))

/**
 * Người ký quyết định lương (anh Hạ xác nhận 26/12/2026): Lãnh đạo HĐND, UBND do thành phố ký, riêng
 * Phó Trưởng ban HĐND (xếp ở Văn phòng) do Chủ tịch phường ký; cơ quan UBND phường do
 * Chủ tịch ký; đơn vị sự nghiệp: Giám đốc, Phó Giám đốc do Chủ tịch ký, viên chức còn lại do Giám đốc ký.
 */
export function nguoiKyQdLuong(vc: { chucVu?: string }, khoi: KhoiDonVi): string {
  if (vc.chucVu && vc.chucVu !== 'P.TB_HDND' && CHUC_VU_HDND_UBND.includes(vc.chucVu)) return 'Thành phố'
  return khoi === 'DVSN' && vc.chucVu !== 'GD' && vc.chucVu !== 'P.GD' ? 'Giám đốc' : 'Chủ tịch UBND phường'
}
