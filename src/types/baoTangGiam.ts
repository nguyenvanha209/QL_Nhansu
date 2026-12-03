// Báo tăng, giảm lao động tiền lương trong kỳ 6 tháng: đơn vị chọn người, phần mềm lấy lương, phụ cấp từ hồ sơ; số tháng
// tính từ thời gian tăng / giảm đến hết kỳ. Bốn bước duyệt như Đăng ký lao động tiền lương (xác nhận UBND phường, TUQ. Chủ tịch).
// Mẫu: "DANH SÁCH ĐĂNG KÝ LAO ĐỘNG HỢP ĐỒNG BỔ SUNG" (tăng, lương theo tiền) và "DANH SÁCH BÁO GIẢM LAO ĐỘNG TIỀN LƯƠNG" (hệ số).
import type { DongDangKy, KyDangKy, LichSuDangKy, TrangThaiDangKy } from './dangKyLdtl'

export type LoaiBaoTangGiam = 'TANG' | 'GIAM'
export const TEN_LOAI_BAO: Record<LoaiBaoTangGiam, string> = { TANG: 'Báo tăng', GIAM: 'Báo giảm' }

/** Một người: ảnh chụp lương, phụ cấp từ hồ sơ (như Đăng ký LĐTL) + thời gian tăng / giảm và số tháng */
export interface DongBaoTangGiam extends DongDangKy {
  /** Thời gian tăng (bắt đầu hưởng) / giảm, 'YYYY-MM-DD' */
  tuNgay?: string
  /** Số tháng tăng / giảm trong kỳ - tự tính đến hết kỳ, sửa được */
  soThang: number
  /** % PC ưu đãi nhà giáo đang hưởng (căn cứ công thức trên Excel) */
  udPct: number
  /** PC trách nhiệm theo tiền (đ/tháng) - người lương theo mức tiền */
  pcTrachNhiemTien?: number
  lyDo?: string
}

export interface BaoTangGiamLdtl {
  /** `${donViId}__${nam}-${ky}__${loai}-${lan}` */
  id: string
  donViId: string
  nam: number
  ky: KyDangKy
  loai: LoaiBaoTangGiam
  /** Lần báo trong kỳ (1, 2...) - một kỳ có thể báo nhiều lần */
  lan: number
  trangThai: TrangThaiDangKy
  dong: DongBaoTangGiam[]
  nguoiLapId?: string
  nguoiLap?: string
  ngayTrinh?: string
  nguoiThuTruongDuyet?: string
  ngayThuTruongDuyet?: string
  nguoiThamDinh?: string
  ngayThamDinh?: string
  yKienThamDinh?: string
  nguoiDuyet?: string
  ngayDuyet?: string
  yKienDuyet?: string
  lichSu: LichSuDangKy[]
  createdAt: string
  updatedAt: string
}

export const idBaoTangGiam = (donViId: string, nam: number, ky: KyDangKy, loai: LoaiBaoTangGiam, lan: number) =>
  `${donViId}__${nam}-${ky}__${loai}-${lan}`
