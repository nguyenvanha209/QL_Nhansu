import type { KhoiDonVi } from './donVi'
export type LoaiLaoDong =
  | 'CAN_BO'
  | 'CONG_CHUC'
  | 'VIEN_CHUC'
  | 'TAP_SU'
  | 'HOP_DONG_XDT'
  | 'HOP_DONG_111'
  | 'HOP_DONG_235'
  | 'HOP_DONG_TRUONG'
  | 'THINH_GIANG'
  | 'KHAC'

// 4 mã chuẩn dùng để tính phụ cấp chức vụ (TT 33/2005); admin có thể thêm mã khác trong danh mục
export type ChucVu = 'HT' | 'P.HT' | 'TTCM' | 'TPCM' | (string & {})

// 3 nhóm chuẩn; admin có thể thêm nhóm khác trong danh mục
export type VTVL = 'CBQL' | 'GIAO_VIEN' | 'NHAN_VIEN' | (string & {})

export type TrangThaiCongTac = 'DANG_LAM_VIEC' | 'CHUYEN_DEN' | 'CHUYEN_DI' | 'NGHI_HUU' | 'THOI_VIEC'

export type NguonKinhPhi = 'NGAN_SACH' | 'SU_NGHIEP'

export type HinhThucBoNhiem = 'LAN_DAU' | 'BO_NHIEM_LAI' | 'KEO_DAI'

export const HINH_THUC_BO_NHIEM_LABELS: Record<HinhThucBoNhiem, string> = {
  LAN_DAU: 'Bổ nhiệm lần đầu',
  BO_NHIEM_LAI: 'Bổ nhiệm lại',
  KEO_DAI: 'Kéo dài thời hạn giữ chức vụ',
}

/** Một lần bổ nhiệm Hiệu trưởng / Phó Hiệu trưởng theo quyết định */
export interface BoNhiem {
  id: string
  chucVu: string
  hinhThuc: HinhThucBoNhiem
  soQuyetDinh: string
  ngayQuyetDinh: string
  coQuanQuyetDinh: string
  ngayBatDau: string
  /** Mặc định ngày bắt đầu + 5 năm - 1 ngày; sửa tay khi quyết định ghi khác */
  ngayHetNhiemKy: string
  ghiChu?: string
  createdAt: string
  createdBy: string
  updatedAt?: string
}

export interface BaoLuuPccv {
  /** Chức vụ trước khi sắp xếp và hệ số PCCV đang hưởng lúc đó */
  chucVuCu: string
  heSo: number
  soQuyetDinh: string
  /** Ngày quyết định sắp xếp / bổ nhiệm chức vụ mới - bắt đầu bảo lưu */
  ngayQuyetDinh: string
  /** Ngày hết thời hạn bổ nhiệm chức vụ cũ (theo quyết định bổ nhiệm cũ) */
  ngayHetHanBoNhiem: string
  /** Ngày cuối được hưởng bảo lưu (tối thiểu 6 tháng) */
  denNgay: string
}

export type CongViecNhanVien =
  | 'KE_TOAN' | 'VAN_THU' | 'THU_QUY' | 'THU_VIEN' | 'THIET_BI' | 'GIAO_VU' | 'Y_TE' | 'TU_VAN' | 'HO_TRO_KT'
  | 'LUU_TRU' | 'QUAN_TRI_CS' | 'TCCB_TDKT' | 'CNTT_CDS'
  | 'BAO_VE' | 'LAO_CONG'
  | 'NAU_AN'
  | 'KHAC'

/** Một lần đã được nâng bậc lương trước thời hạn do lập thành tích xuất sắc */
export interface LanNangTruocHan {
  /** Năm xét */
  nam: number
  /** Thời gian hưởng bậc mới */
  ngayHuong?: string
  soThang?: number
  bacMoi?: number
  heSoMoi?: number
  maNgach?: string
  thanhTich?: string
  /** Đơn vị ghi trong danh sách lúc được nâng (trước sắp xếp) */
  donVi?: string
  /** Quyết định nâng bậc lương trước thời hạn */
  soQd?: string
  ngayQd?: string
  /** Nguồn: tên file nhập, phiếu được duyệt, nhập tay */
  nguon?: string
}

export interface VienChuc {
  id: string
  ma: string
  ho: string
  ten: string
  ngaySinh: string
  gioiTinh: 'NAM' | 'NU'
  cccd?: string
  diaChi?: string
  dienThoai?: string
  email?: string
  donViId: string
  loaiLaoDong: LoaiLaoDong
  chucDanhId: string
  chucVu?: ChucVu
  viTriViecLamId?: string
  vtvl?: VTVL
  /** Công việc cụ thể của nhân viên (VTVL Nhân viên) - căn cứ chia nhóm hỗ trợ / phục vụ / nuôi dưỡng */
  congViec?: CongViecNhanVien
  /** Môn giảng dạy của giáo viên tiểu học, THCS - căn cứ đối chiếu định mức theo môn */
  monDay?: string
  trangThai?: TrangThaiCongTac
  nguonKinhPhi?: NguonKinhPhi
  trinhDoChuyenMon?: string
  nhiemVuChinh?: string
  trinhDoKhac?: string
  /** Bốn mục dưới chỉ khai ở khối Cơ quan UBND phường, Đơn vị sự nghiệp - danh sách giá trị ở utils/trinhDoCanBo.ts */
  lyLuanChinhTri?: string
  quanLyNhaNuoc?: string
  tinHoc?: string
  ngoaiNgu?: string
  laDangVien?: boolean
  /** Mốc hưởng phụ cấp thâm niên - căn cứ đề xuất nâng 1%/năm ở kỳ sau (chỉ CBQL và giáo viên) */
  mocHuongPctn?: string
  /**
   * Tháng bắt đầu đóng BHXH bắt buộc trong ngành giáo dục ('YYYY-MM') - mọi người khai (biên chế, hợp đồng); với CBQL,
   * giáo viên là căn cứ tính đủ 5 năm (60 tháng) xếp phụ cấp thâm niên nhà giáo lần đầu (NĐ 77/2021).
   * Kế toán khai ở hồ sơ hoặc trang Bổ sung thông tin đóng BHXH.
   */
  batDauBhxhGd?: string
  /**
   * Số tháng tập sự (không tính vào thời gian hưởng PCTN lần đầu). Để trống = tối đa theo cấp học
   * (mầm non 9 tháng, tiểu học, THCS 12 tháng); người không tập sự ghi 0.
   */
  thangTapSu?: number
  /**
   * Không tham gia BHXH do quá tuổi (nhân viên phục vụ: lao công, bảo vệ... đã quá tuổi nghỉ hưu nên không còn thuộc
   * đối tượng đóng BHXH bắt buộc) - không phải khai tháng đóng BHXH, được thống kê riêng.
   */
  khongThamGiaBhxh?: boolean
  /**
   * Kế toán trường: mốc bổ nhiệm, phân công vào vị trí kế toán gần nhất - căn cứ nhắc định kỳ chuyển đổi vị trí công tác
   * (Luật Phòng, chống tham nhũng; NĐ 59/2019/NĐ-CP). Trường nhập ở hồ sơ hoặc thẻ Theo dõi bổ nhiệm.
   */
  boNhiemKeToan?: { ngay: string; soQuyetDinh?: string; ghiChu?: string }
  ngayVaoNganh: string
  ngayVaoDonVi: string
  ngayHetTapSu?: string
  ngayVaoBienChe?: string
  thoiHanHopDong?: string
  /** Ngày chuyển đi (chuyển trong phường qua phiếu, hoặc chuyển ra ngoài tỉnh/phường khai tay) */
  ngayChuyenDi?: string
  /** Chuyển trong phường: hồ sơ ở trường đi ↔ hồ sơ ở trường đến */
  chuyenSangHoSoId?: string
  chuyenTuHoSoId?: string
  /** Bảo lưu phụ cấp chức vụ do sắp xếp tổ chức bộ máy (NĐ 178/2024, NĐ 67/2025) */
  baoLuuPccv?: BaoLuuPccv
  /** Các lần bổ nhiệm HT/P.HT - căn cứ nhắc hết nhiệm kỳ */
  boNhiems?: BoNhiem[]
  /** Chỉ loại hình hợp đồng: nhận lương theo bậc/hệ số (mặc định) hay theo mức tiền cố định */
  hinhThucLuong?: HinhThucLuong
  /** Mức lương theo tiền (VNĐ/tháng) - khi hinhThucLuong = 'TIEN' */
  mucLuongTien?: number
  /** Các lần đã được nâng bậc lương trước thời hạn - căn cứ không nâng hai lần liên tiếp và thứ tự ưu tiên */
  nangTruocHans?: LanNangTruocHan[]
  heSoLuongHienTaiId: string
  active: boolean
  ghiChu?: string
  createdAt: string
  updatedAt: string
}

export const LOAI_LAO_DONG_LABELS: Record<LoaiLaoDong, string> = {
  CAN_BO: 'Cán bộ',
  CONG_CHUC: 'Công chức',
  VIEN_CHUC: 'Viên chức biên chế',
  TAP_SU: 'Viên chức tập sự',
  HOP_DONG_XDT: 'Hợp đồng xác định thời hạn',
  HOP_DONG_111: 'Hợp đồng NĐ 111 (lịch sử)',
  HOP_DONG_235: 'Hợp đồng NĐ 235/2026',
  HOP_DONG_TRUONG: 'Hợp đồng trường tự ký',
  THINH_GIANG: 'Hợp đồng thỉnh giảng',
  KHAC: 'Loại khác',
}

/**
 * Loại hình đang dùng - cho ô chọn ở form và các ô lọc. Bỏ HĐ NĐ 111 (đã thay bằng NĐ 235/2026)
 * và tập sự (không khai riêng). Nhãn đầy đủ vẫn giữ trong LOAI_LAO_DONG_LABELS để hiển thị hồ sơ cũ.
 */
export const LOAI_LAO_DONG_DANG_DUNG: LoaiLaoDong[] = [
  'CAN_BO', 'CONG_CHUC', 'VIEN_CHUC', 'HOP_DONG_XDT', 'HOP_DONG_235', 'HOP_DONG_TRUONG', 'THINH_GIANG', 'KHAC',
]

/**
 * Loại hình dùng được ở từng khối đơn vị: cơ quan có công chức, cán bộ (lãnh đạo HĐND, UBND) và hợp đồng; trường không có
 * công chức; ĐVSN chủ yếu là viên chức, công chức chỉ khi có quyết định (anh Hạ chốt 26/12/2026)
 */
export function loaiLaoDongTheoKhoi(khoi?: KhoiDonVi): LoaiLaoDong[] {
  if (!khoi) return LOAI_LAO_DONG_DANG_DUNG
  if (khoi === 'CO_QUAN') return ['CONG_CHUC', 'CAN_BO', 'HOP_DONG_235', 'KHAC']
  if (khoi === 'DVSN') return ['VIEN_CHUC', 'CONG_CHUC', 'HOP_DONG_XDT', 'HOP_DONG_235', 'KHAC']
  return LOAI_LAO_DONG_DANG_DUNG.filter((l) => l !== 'CONG_CHUC' && l !== 'CAN_BO')
}
export const LOAI_LAO_DONG_OPTIONS = LOAI_LAO_DONG_DANG_DUNG.map((k) => ({ value: k, label: LOAI_LAO_DONG_LABELS[k] }))

export const CHUC_VU_LABELS: Record<string, string> = {
  HT: 'Hiệu trưởng',
  'P.HT': 'Phó Hiệu trưởng',
  TTCM: 'Tổ trưởng',
  TPCM: 'Tổ phó',
  TRP: 'Trưởng phòng',
  'P.TRP': 'Phó Trưởng phòng',
  CVP: 'Chánh Văn phòng',
  'P.CVP': 'Phó Chánh Văn phòng',
  GD: 'Giám đốc',
  'P.GD': 'Phó Giám đốc',
  CT_HDND: 'Chủ tịch HĐND',
  'P.CT_HDND': 'Phó Chủ tịch HĐND',
  TB_HDND: 'Trưởng ban HĐND',
  'P.TB_HDND': 'Phó Trưởng ban HĐND',
  CT_UBND: 'Chủ tịch UBND',
  'P.CT_UBND': 'Phó Chủ tịch UBND',
}

/** Lãnh đạo HĐND, UBND phường - giữ chức vụ theo nhiệm kỳ HĐND (không theo dõi bổ nhiệm 5 năm như cấp phòng) */
export const CHUC_VU_HDND_UBND = ['CT_HDND', 'P.CT_HDND', 'TB_HDND', 'P.TB_HDND', 'CT_UBND', 'P.CT_UBND']
/** Lãnh đạo, quản lý cấp phòng, trung tâm, đơn vị sự nghiệp thuộc UBND phường */
export const CHUC_VU_CAP_PHONG = ['TRP', 'P.TRP', 'CVP', 'P.CVP', 'GD', 'P.GD']
const CHUC_VU_QL = new Set(['HT', 'P.HT', ...CHUC_VU_CAP_PHONG, ...CHUC_VU_HDND_UBND])
/** Viên chức giữ chức vụ lãnh đạo, quản lý (không gồm tổ trưởng, tổ phó) */
export const laLanhDaoQuanLy = (vc?: Pick<VienChuc, 'chucVu'>) => !!vc?.chucVu && CHUC_VU_QL.has(vc.chucVu)

export const IS_BIEN_CHE: Record<LoaiLaoDong, boolean> = {
  CAN_BO: true,
  CONG_CHUC: true,
  VIEN_CHUC: true,
  TAP_SU: true,
  HOP_DONG_XDT: true,
  HOP_DONG_111: false,
  HOP_DONG_235: false,
  HOP_DONG_TRUONG: false,
  THINH_GIANG: false,
  KHAC: false,
}

export const VTVL_LABELS: Record<VTVL, string> = {
  CBQL: 'Cán bộ quản lý',
  GIAO_VIEN: 'Giáo viên',
  NHAN_VIEN: 'Nhân viên',
  LANH_DAO_QL: 'Lãnh đạo, quản lý',
  CHUYEN_MON_NV: 'Chuyên môn, nghiệp vụ',
  HO_TRO_PV: 'Hỗ trợ, phục vụ',
}

/** VTVL không thuộc diện nhà giáo - không hưởng PC thâm niên nhà giáo (nhân viên trường; VTVL của cơ quan, ĐVSN) */
export const VTVL_KHONG_NHA_GIAO = new Set<string>(['NHAN_VIEN', 'LANH_DAO_QL', 'CHUYEN_MON_NV', 'HO_TRO_PV'])

export const TRANG_THAI_CONG_TAC_LABELS: Record<TrangThaiCongTac, string> = {
  DANG_LAM_VIEC: 'Đang làm việc',
  CHUYEN_DEN: 'Chuyển đến',
  CHUYEN_DI: 'Chuyển đi',
  NGHI_HUU: 'Nghỉ hưu',
  THOI_VIEC: 'Thôi việc',
}

/**
 * Chỉ cán bộ quản lý và giáo viên được hưởng phụ cấp thâm niên; nhân viên không có.
 * Hồ sơ cũ chưa gán VTVL thì suy từ nhóm ngạch/hạng đang xếp (nếu biết).
 */
export function coPhuCapThamNien(vtvl?: VTVL, nhomChucDanh?: 'GIAO_VIEN' | 'NHAN_VIEN' | 'QUAN_LY' | 'CONG_CHUC'): boolean {
  if (nhomChucDanh === 'CONG_CHUC') return false
  if (vtvl) return !VTVL_KHONG_NHA_GIAO.has(vtvl)
  return !!nhomChucDanh && nhomChucDanh !== 'NHAN_VIEN'
}

export function isDangCongTac(vc: Pick<VienChuc, 'trangThai'>): boolean {
  return !vc.trangThai || vc.trangThai === 'DANG_LAM_VIEC' || vc.trangThai === 'CHUYEN_DEN'
}

/**
 * Hồ sơ được tính vào bảng lương, báo cáo số liệu thực tế: chưa xoá và đang công tác.
 * Chuyển đi / Nghỉ hưu / Thôi việc vẫn giữ hồ sơ để tra cứu nhưng không tính.
 */
export function duocTinhSoLieu(vc?: Pick<VienChuc, 'active' | 'trangThai'>): boolean {
  return !!vc && vc.active && isDangCongTac(vc)
}

export type HinhThucLuong = 'HE_SO' | 'TIEN'

export const HINH_THUC_LUONG_LABELS: Record<HinhThucLuong, string> = {
  HE_SO: 'Theo bậc lương, hệ số',
  TIEN: 'Theo mức tiền (VNĐ/tháng)',
}

/** Cán bộ, công chức, viên chức biên chế (kể cả tập sự): lương luôn theo ngạch, bậc */
export function laVienChucBienChe(loai?: LoaiLaoDong): boolean {
  return loai === 'VIEN_CHUC' || loai === 'TAP_SU' || loai === 'CONG_CHUC' || loai === 'CAN_BO'
}

/** Mọi loại hình trừ viên chức biên chế đều được chọn nhận lương theo mức tiền thay vì bậc/hệ số */
export function nhanLuongTheoTien(vc?: Pick<VienChuc, 'loaiLaoDong' | 'hinhThucLuong'>): boolean {
  return !!vc && !laVienChucBienChe(vc.loaiLaoDong) && vc.hinhThucLuong === 'TIEN'
}

export const NGUON_KINH_PHI_LABELS: Record<NguonKinhPhi, string> = {
  NGAN_SACH: 'Hưởng lương ngân sách',
  SU_NGHIEP: 'Nguồn thu sự nghiệp',
}
