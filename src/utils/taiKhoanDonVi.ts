import type { UserRole } from '@/types/auth'
import type { DonVi } from '@/types/donVi'

// Quy tắc đặt tên anh Hạ chốt 26/12/2026: <viết tắt đơn vị>.truongphong cho người đứng đầu,
// <viết tắt đơn vị>.01 và .02 cho chuyên viên. Không ghi mật khẩu mặc định vào mã nguồn (kho mã công khai).

/** Đơn vị không có tài khoản riêng: lãnh đạo HĐND, UBND do Văn phòng theo dõi */
export const DON_VI_KHONG_TAI_KHOAN = new Set(['LDP'])

/** Viết tắt lấy từ mã đơn vị, bỏ chữ P (Phòng) đứng đầu: PVHXH → vhxh, PKT → kt; VP, TTHCC giữ nguyên */
export function vietTatDonVi(d: Pick<DonVi, 'ma' | 'ten'>): string {
  const ma = d.ma.toLowerCase().replace(/[^a-z0-9]/g, '')
  return /^phòng\s/i.test(d.ten.trim()) && ma.length > 2 && ma.startsWith('p') ? ma.slice(1) : ma
}

/** Đơn vị theo dõi thêm: Văn phòng trả lương, theo dõi Lãnh đạo HĐND, UBND (anh Hạ xác nhận 26/12/2026) */
export function donViTheoDoiThem(d: Pick<DonVi, 'ma'>, donVis: Pick<DonVi, 'id' | 'ma' | 'active'>[]): string[] | undefined {
  if (d.ma !== 'VP') return undefined
  const them = donVis.filter((x) => x.active && DON_VI_KHONG_TAI_KHOAN.has(x.ma)).map((x) => x.id)
  return them.length ? them : undefined
}

const chucDanhDungDau = (ten: string) =>
  /^văn phòng/i.test(ten.trim()) ? 'Chánh Văn phòng' : /^phòng\s/i.test(ten.trim()) ? 'Trưởng phòng' : 'Giám đốc'

export interface TaiKhoanMoi { username: string; fullName: string; role: UserRole }

export function taiKhoanCuaDonVi(d: Pick<DonVi, 'ten'>, vietTat: string): TaiKhoanMoi[] {
  return [
    { username: `${vietTat}.truongphong`, fullName: `${chucDanhDungDau(d.ten)} - ${d.ten}`, role: 'HIEU_TRUONG' },
    { username: `${vietTat}.01`, fullName: `Chuyên viên 01 - ${d.ten}`, role: 'CB_TRUONG' },
    { username: `${vietTat}.02`, fullName: `Chuyên viên 02 - ${d.ten}`, role: 'CB_TRUONG' },
  ]
}
