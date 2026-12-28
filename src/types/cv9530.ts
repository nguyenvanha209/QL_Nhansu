/**
 * Báo cáo mô tả công việc, xác định số lượng và phương án bố trí nhân sự hỗ trợ giáo dục
 * theo Công văn 9530/BGDĐT-NGCBQLGD ngày 24/12/2026: trường khai Mẫu số 01, phường tổng hợp Mẫu số 02.
 */

export type PhuongAn9530 = 'CHUYEN_TRACH' | 'KIEM_NHIEM' | 'DUNG_CHUNG' | 'KHONG'

export interface Viec9530 {
  ten: string
  /** Giờ trung bình một ngày, tính cho tất cả người cùng làm việc này */
  gio?: number
}

/** Phần trường khai cho một vị trí việc làm */
export interface KhaiViTri9530 {
  /** Số người hợp đồng dịch vụ - phần mềm không quản lý hồ sơ nên trường tự ghi */
  hdDichVu?: number
  /** Người của trường mình đang làm chung cho trường khác - cột (6) */
  chungCuaTruong?: number
  /** Người của trường khác đang làm chung tại trường mình - cột (7) */
  chungNoiKhac?: number
  /** Số người giao kiêm nhiệm và vị trí kiêm nhiệm - cột (8) */
  soKiemNhiem?: number
  ghiKiemNhiem?: string
  /** Mã vị trí (hoặc GIAO_VIEN, CBQL) kiêm việc này; bản khai cũ chỉ có `ghiKiemNhiem` */
  kiemBoi?: string[]
  phuongAn?: PhuongAn9530
  thuongXuyen?: Viec9530[]
  phatSinh?: Viec9530[]
}

/** Mục 3 Mẫu số 01 - số giờ ghi theo giờ/ngày, lên biểu mới chia 8 */
export interface DieuTiet9530 {
  du?: number
  chuaDu?: number
  gioChuaDung?: number
  dieuChuyenDi?: number
  canHopDong?: number
  canDieuChuyenDen?: number
  gioCanDungChung?: number
}

export interface SoNguoi9530 { bienChe: number; hopDong: number }

export interface BaoCao9530 {
  /** `cv9530__${donViId}` */
  id: string
  donViId: string
  viTri: Record<string, KhaiViTri9530>
  dieuTiet: DieuTiet9530
  /** Lý do mục 3 khác số phần mềm tính, theo mã mục cần giải trình */
  giaiTrinh?: Record<string, string>
  guiLuc?: string
  nguoiGui?: string
  /** Số người theo hồ sơ và loại hình lúc gửi - biểu tổng hợp không đổi khi hồ sơ đổi sau đó */
  soLieuGui?: Record<string, SoNguoi9530>
  loaiHinhGui?: string
  traLai?: { lyDo: string; luc: string; nguoi: string }
  nguoiLuu?: string
  updatedAt: string
}

/** Hạn nộp và trạng thái nhận báo cáo; chưa lưu lần nào thì dùng hạn mặc định */
export interface CauHinh9530 { id: string; han: string; dangMo: boolean; updatedAt: string }

/** Lời văn mục 1.1 Mẫu số 02 do Phòng VHXH sửa lại (id = mã loại hình); trống = lấy theo số tự tổng hợp */
export interface DeXuatPhuong9530 { id: string; chuyenTrach?: string; kiemNhiem?: string; dungChung?: string; updatedAt: string }

/** Phường đề xuất bố trí, điều tiết khác số trường khai (mục 2 Mẫu số 02); id = `dtp9530__${donViId}` */
export interface DieuTietPhuong9530 {
  id: string
  /** Trống = đã bỏ, dùng lại số trường khai */
  dieuTiet?: DieuTiet9530
  lyDo: string
  /** `guiLuc` của báo cáo lúc phường xem; trường gửi lại thì đề xuất cũ không còn dùng */
  theoBan: string
  nguoi: string
  updatedAt: string
}

export const ID_CAU_HINH_9530 = 'cv9530'
/** Anh Hạ chốt 26/12/2026: các trường nộp hết ngày 28/12/2026 */
export const HAN_9530 = '2026-12-28'
export const idBaoCao9530 = (donViId: string) => `cv9530__${donViId}`
export const cauHinh9530 = (ds: CauHinh9530[]): CauHinh9530 =>
  ds.find((x) => x.id === ID_CAU_HINH_9530) ?? { id: ID_CAU_HINH_9530, han: HAN_9530, dangMo: true, updatedAt: '' }
