import type { VienChuc } from '@/types/vienChuc'
import { nhanLuongTheoTien } from '@/types/vienChuc'

// Dữ liệu còn thiếu ở hồ sơ khối Cơ quan UBND phường, Đơn vị sự nghiệp - dùng chung cho Tổng quan và bộ lọc Hồ sơ nhân sự

/** Chủ tịch HĐND chỉ hưởng phụ cấp, không trả lương ở phường (anh Hạ xác nhận 26/12/2026) */
export const canNhapLuong = (v: Pick<VienChuc, 'chucVu'>) => v.chucVu !== 'CT_HDND'

/** `idCoLuong`: người đang có bản ghi bậc, hệ số lương còn hiệu lực */
export const thieuLuong = (v: VienChuc, idCoLuong: Set<string>) =>
  canNhapLuong(v) && (nhanLuongTheoTien(v) ? !v.mucLuongTien : !idCoLuong.has(v.id))

export type MucThieu = 'LUONG' | 'NGAY_DV' | 'CCCD' | 'LLCT' | 'QLNN'

export const MUC_THIEU: { key: MucThieu; ten: string; thieu: (v: VienChuc, idCoLuong: Set<string>) => boolean }[] = [
  { key: 'LUONG', ten: 'Lương', thieu: thieuLuong },
  { key: 'NGAY_DV', ten: 'Ngày vào đơn vị', thieu: (v) => !v.ngayVaoDonVi },
  { key: 'CCCD', ten: 'CCCD', thieu: (v) => !v.cccd },
  { key: 'LLCT', ten: 'Lý luận chính trị', thieu: (v) => !v.lyLuanChinhTri },
  { key: 'QLNN', ten: 'Quản lý nhà nước', thieu: (v) => !v.quanLyNhaNuoc },
]

export const idDangCoLuong = (heSoLuongs: { vienChucId: string; isActive: boolean }[]) =>
  new Set(heSoLuongs.filter((h) => h.isActive).map((h) => h.vienChucId))
