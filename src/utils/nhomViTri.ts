import type { CongViecNhanVien, LoaiLaoDong, VienChuc } from '@/types/vienChuc'
import { VTVL_KHONG_NHA_GIAO } from '@/types/vienChuc'
import type { NhomChucDanh } from '@/types/danhMuc'

// Chia nhân sự theo 2 chiều tách bạch để theo dõi cơ cấu:
// - Nhóm vị trí: CBQL / Giáo viên / NV chuyên môn - hỗ trợ / NV phục vụ / NV nuôi dưỡng
// - Nhóm loại hình: Biên chế / HĐ NĐ 235 / HĐ trường tự ký / HĐ khác
// Nhân viên không có VTVL riêng cho phục vụ, nuôi dưỡng (để giữ nguyên quy tắc PC thâm niên),
// nên phân nhóm theo ô "Công việc cụ thể".

export type NhomViTri = 'CBQL' | 'GIAO_VIEN' | 'NV_HO_TRO' | 'NV_PHUC_VU' | 'NV_NUOI_DUONG'
export type NhomLoaiHinh = 'BIEN_CHE' | 'HD_235' | 'HD_TRUONG' | 'HD_KHAC'

export const NHOM_VI_TRI: { key: NhomViTri; ten: string; moTa: string; mau: string }[] = [
  { key: 'CBQL', ten: 'Cán bộ quản lý', moTa: 'Hiệu trưởng, Phó hiệu trưởng', mau: '#6366f1' },
  { key: 'GIAO_VIEN', ten: 'Giáo viên', moTa: 'Biên chế và hợp đồng', mau: '#2563eb' },
  { key: 'NV_HO_TRO', ten: 'NV chuyên môn - hỗ trợ', moTa: 'Kế toán, văn thư, thư viện, thiết bị, giáo vụ, y tế, tư vấn', mau: '#0891b2' },
  { key: 'NV_PHUC_VU', ten: 'Nhân viên phục vụ', moTa: 'Bảo vệ, lao công, tạp vụ', mau: '#d97706' },
  { key: 'NV_NUOI_DUONG', ten: 'Nhân viên nuôi dưỡng', moTa: 'Cấp dưỡng, nấu ăn', mau: '#16a34a' },
]

export const NHOM_LOAI_HINH: { key: NhomLoaiHinh; ten: string; tenNgan: string; loai: LoaiLaoDong[] }[] = [
  { key: 'BIEN_CHE', ten: 'Biên chế', tenNgan: 'Biên chế', loai: ['CONG_CHUC', 'VIEN_CHUC', 'TAP_SU'] },
  { key: 'HD_235', ten: 'HĐ NĐ 235', tenNgan: 'HĐ 235', loai: ['HOP_DONG_235', 'HOP_DONG_111'] },
  { key: 'HD_TRUONG', ten: 'HĐ trường tự ký', tenNgan: 'HĐ trường', loai: ['HOP_DONG_TRUONG'] },
  { key: 'HD_KHAC', ten: 'HĐ khác (XĐT, thỉnh giảng)', tenNgan: 'HĐ khác', loai: ['HOP_DONG_XDT', 'THINH_GIANG', 'KHAC'] },
]

/** Nhóm vị trí của cơ quan, đơn vị sự nghiệp (dùng lại khoá của nhóm trường để đếm chung một bảng) */
export const NHOM_VI_TRI_CO_QUAN: typeof NHOM_VI_TRI = [
  { key: 'CBQL', ten: 'Lãnh đạo, quản lý', moTa: 'Trưởng, Phó phòng; Giám đốc, Phó Giám đốc', mau: '#6366f1' },
  { key: 'NV_HO_TRO', ten: 'Chuyên môn, nghiệp vụ', moTa: 'Công chức, viên chức làm chuyên môn', mau: '#0891b2' },
  { key: 'NV_PHUC_VU', ten: 'Hỗ trợ, phục vụ', moTa: 'Văn thư, thủ quỹ, lái xe, bảo vệ, phục vụ', mau: '#d97706' },
]

/** Nhóm vị trí hiển thị theo khối: khối trường (hoặc xem tất cả) dùng nhóm của trường */
export const nhomViTriTheoKhoi = (khoi?: string | null) => (!khoi || khoi === 'TRUONG_HOC' ? NHOM_VI_TRI : NHOM_VI_TRI_CO_QUAN)
/** Nhóm loại hình theo khối: cơ quan, ĐVSN không có hợp đồng trường tự ký */
export const nhomLoaiHinhTheoKhoi = (khoi?: string | null) =>
  (!khoi || khoi === 'TRUONG_HOC' ? NHOM_LOAI_HINH : NHOM_LOAI_HINH.filter((l) => l.key !== 'HD_TRUONG'))

export const CONG_VIEC: { key: CongViecNhanVien; ten: string; nhom: NhomViTri }[] = [
  { key: 'KE_TOAN', ten: 'Kế toán', nhom: 'NV_HO_TRO' },
  { key: 'VAN_THU', ten: 'Văn thư', nhom: 'NV_HO_TRO' },
  { key: 'THU_QUY', ten: 'Thủ quỹ', nhom: 'NV_HO_TRO' },
  { key: 'THU_VIEN', ten: 'Thư viện', nhom: 'NV_HO_TRO' },
  { key: 'THIET_BI', ten: 'Thiết bị, thí nghiệm', nhom: 'NV_HO_TRO' },
  { key: 'GIAO_VU', ten: 'Giáo vụ', nhom: 'NV_HO_TRO' },
  { key: 'Y_TE', ten: 'Y tế trường học', nhom: 'NV_HO_TRO' },
  { key: 'TU_VAN', ten: 'Tư vấn học sinh (tâm lý học đường)', nhom: 'NV_HO_TRO' },
  { key: 'HO_TRO_KT', ten: 'Hỗ trợ giáo dục người khuyết tật', nhom: 'NV_HO_TRO' },
  { key: 'LUU_TRU', ten: 'Lưu trữ', nhom: 'NV_HO_TRO' },
  { key: 'QUAN_TRI_CS', ten: 'Quản trị công sở', nhom: 'NV_HO_TRO' },
  { key: 'TCCB_TDKT', ten: 'Tổ chức cán bộ, thi đua khen thưởng', nhom: 'NV_HO_TRO' },
  { key: 'CNTT_CDS', ten: 'Ứng dụng CNTT và chuyển đổi số', nhom: 'NV_HO_TRO' },
  { key: 'BAO_VE', ten: 'Bảo vệ', nhom: 'NV_PHUC_VU' },
  { key: 'LAO_CONG', ten: 'Lao công, tạp vụ', nhom: 'NV_PHUC_VU' },
  { key: 'NAU_AN', ten: 'Cấp dưỡng, nấu ăn', nhom: 'NV_NUOI_DUONG' },
  { key: 'KHAC', ten: 'Khác', nhom: 'NV_HO_TRO' },
]
export const CONG_VIEC_LABELS = Object.fromEntries(CONG_VIEC.map((c) => [c.key, c.ten])) as Record<CongViecNhanVien, string>
const NHOM_CUA_CONG_VIEC = Object.fromEntries(CONG_VIEC.map((c) => [c.key, c.nhom])) as Record<CongViecNhanVien, NhomViTri>

const VTVL_CHUAN = ['CBQL', 'GIAO_VIEN', 'NHAN_VIEN']
/** Chức vụ cấp trưởng, cấp phó đơn vị: HT, PHT (trường); Trưởng, Phó phòng; Giám đốc, Phó Giám đốc (ĐVSN) */
const CHUC_VU_LANH_DAO = new Set(['HT', 'P.HT', 'TRP', 'P.TRP', 'CVP', 'P.CVP', 'GD', 'P.GD'])

/**
 * CBQL / giáo viên / nhân viên của một người. Hồ sơ nhập từ Excel có thể ghi ô VTVL bằng chữ
 * ("Giáo viên âm nhạc", "Cán bộ quản lý - Giáo viên văn hóa") thay vì mã chuẩn, nên xét lần lượt:
 * chức vụ HT/PHT, mã chuẩn, chữ trong ô, rồi nhóm ngạch.
 */
export function nhomCoBan(vc: Pick<VienChuc, 'vtvl' | 'chucVu'>, nhomChucDanh?: NhomChucDanh): 'CBQL' | 'GIAO_VIEN' | 'NHAN_VIEN' {
  if (vc.chucVu && CHUC_VU_LANH_DAO.has(vc.chucVu)) return 'CBQL'
  // VTVL của cơ quan, ĐVSN: lãnh đạo quản lý xếp nhóm CBQL, còn lại nhóm nhân viên (chuyên môn - hỗ trợ)
  if (vc.vtvl === 'LANH_DAO_QL') return 'CBQL'
  if (vc.vtvl === 'CHUYEN_MON_NV' || vc.vtvl === 'HO_TRO_PV') return 'NHAN_VIEN'
  if (vc.vtvl && VTVL_CHUAN.includes(vc.vtvl)) return vc.vtvl as 'CBQL' | 'GIAO_VIEN' | 'NHAN_VIEN'
  const t = (vc.vtvl ?? '').toLowerCase()
  if (t.includes('quản lý') || t.includes('quản lí')) return 'CBQL'
  if (t.includes('giáo viên')) return 'GIAO_VIEN'
  if (t.includes('nhân viên')) return 'NHAN_VIEN'
  if (nhomChucDanh === 'QUAN_LY') return 'CBQL'
  if (nhomChucDanh === 'GIAO_VIEN') return 'GIAO_VIEN'
  return 'NHAN_VIEN'
}

/**
 * Diện xét phụ cấp thâm niên nhà giáo (NĐ 77/2021): chỉ cán bộ quản lý và giáo viên - nhân viên (kế toán, văn thư,
 * thư viện, y tế…) không hưởng. Xét cả VTVL ghi bằng chữ và nhóm ngạch, ngạch nhóm nhân viên thì loại.
 */
export function laDienPhuCapThamNien(vc: Pick<VienChuc, 'vtvl' | 'chucVu'>, nhomChucDanh?: NhomChucDanh): boolean {
  if (nhomChucDanh === 'NHAN_VIEN' || nhomChucDanh === 'CONG_CHUC') return false
  // Lãnh đạo phòng, ĐVSN và VTVL của cơ quan không phải nhà giáo
  if (vc.vtvl && VTVL_KHONG_NHA_GIAO.has(vc.vtvl)) return false
  if (vc.chucVu && ['TRP', 'P.TRP', 'CVP', 'P.CVP', 'GD', 'P.GD'].includes(vc.chucVu)) return false
  const nhom = nhomCoBan(vc, nhomChucDanh)
  return nhom === 'CBQL' || nhom === 'GIAO_VIEN'
}

export function nhomViTri(vc: Pick<VienChuc, 'vtvl' | 'congViec' | 'chucVu'>, nhomChucDanh?: NhomChucDanh): NhomViTri {
  if (vc.vtvl === 'HO_TRO_PV') return 'NV_PHUC_VU'
  if (vc.vtvl === 'CHUYEN_MON_NV') return 'NV_HO_TRO'
  const nhom = nhomCoBan(vc, nhomChucDanh)
  if (nhom !== 'NHAN_VIEN') return nhom
  return vc.congViec ? NHOM_CUA_CONG_VIEC[vc.congViec] : 'NV_HO_TRO'
}

/** Chuẩn hóa chữ ở cột VTVL (VD khi nhập Excel) về mã chuẩn; không nhận ra thì trả về undefined */
export function chuanHoaVtvl(text?: string): 'CBQL' | 'GIAO_VIEN' | 'NHAN_VIEN' | undefined {
  const t = (text ?? '').trim()
  if (!t) return undefined
  if (VTVL_CHUAN.includes(t)) return t as 'CBQL' | 'GIAO_VIEN' | 'NHAN_VIEN'
  const s = t.toLowerCase()
  if (s.includes('quản lý') || s.includes('quản lí') || s === 'cbql') return 'CBQL'
  if (s.includes('giáo viên') || s === 'gv') return 'GIAO_VIEN'
  if (s.includes('nhân viên') || s === 'nv') return 'NHAN_VIEN'
  return undefined
}

/** Chuẩn hóa chữ ở cột Chức vụ về mã tính phụ cấp chức vụ (TT 33/2005); không nhận ra thì undefined */
export function chuanHoaChucVu(text?: string): 'HT' | 'P.HT' | 'TTCM' | 'TPCM' | undefined {
  const s = (text ?? '').trim().toLowerCase()
  if (!s) return undefined
  if (['ht', 'p.ht', 'ttcm', 'tpcm'].includes(s)) return s === 'p.ht' ? 'P.HT' : (s.toUpperCase() as 'HT' | 'TTCM' | 'TPCM')
  if (/^phó hiệu trưởng|^phó ht|^pht\b/.test(s)) return 'P.HT'
  if (/^hiệu trưởng/.test(s)) return 'HT'
  if (/^tổ phó|^tp\b/.test(s)) return 'TPCM'
  if (/^tổ trưởng|^tt\b/.test(s)) return 'TTCM'
  return undefined
}

/** Nguồn trả lương của người biên chế: công chức luôn ngân sách; viên chức theo hồ sơ, chưa ghi = 'CHUA' */
export type NguonBienChe = 'NGAN_SACH' | 'SU_NGHIEP' | 'CHUA'
export const NGUON_BIEN_CHE: { key: NguonBienChe; ten: string; tenNgan: string }[] = [
  { key: 'NGAN_SACH', ten: 'Biên chế hưởng lương ngân sách', tenNgan: 'Ngân sách' },
  { key: 'SU_NGHIEP', ten: 'Biên chế hưởng lương nguồn thu sự nghiệp', tenNgan: 'Nguồn thu SN' },
  { key: 'CHUA', ten: 'Biên chế chưa ghi nguồn kinh phí', tenNgan: 'Chưa ghi nguồn' },
]
export const nguonBienChe = (v: Pick<VienChuc, 'loaiLaoDong' | 'nguonKinhPhi'>): NguonBienChe =>
  v.loaiLaoDong === 'CONG_CHUC' ? 'NGAN_SACH' : v.nguonKinhPhi ?? 'CHUA'

export function nhomLoaiHinh(loai: LoaiLaoDong): NhomLoaiHinh {
  return NHOM_LOAI_HINH.find((n) => n.loai.includes(loai))?.key ?? 'HD_KHAC'
}

// Từ khoá nhận diện công việc - xét "Nhiệm vụ chính" trước (việc thực tế), rồi mới đến tên chức danh.
// Thứ tự quan trọng: "Kế toán, tổ trưởng tổ HC" là kế toán; "Văn thư" phải xét trước "thư viện".
const TU_KHOA: [RegExp, CongViecNhanVien][] = [
  [/bảo vệ/, 'BAO_VE'],
  [/lao công|tạp vụ|vệ sinh|phục vụ/, 'LAO_CONG'],
  [/nấu|cấp dưỡng|nuôi dưỡng|bếp/, 'NAU_AN'],
  [/kế toán/, 'KE_TOAN'],
  [/thủ quỹ/, 'THU_QUY'],
  [/văn thư/, 'VAN_THU'],
  [/thư viện/, 'THU_VIEN'],
  [/thiết bị|thí nghiệm/, 'THIET_BI'],
  [/giáo vụ/, 'GIAO_VU'],
  [/y tế/, 'Y_TE'],
  [/tư vấn|tâm lý/, 'TU_VAN'],
  [/khuyết tật/, 'HO_TRO_KT'],
  [/lưu trữ/, 'LUU_TRU'],
  [/quản trị công sở/, 'QUAN_TRI_CS'],
  [/tổ chức cán bộ|thi đua/, 'TCCB_TDKT'],
  [/chuyển đổi số|công nghệ thông tin|cntt/, 'CNTT_CDS'],
]

/** Đoán công việc cụ thể từ nhiệm vụ chính, rồi tên chức danh. Không chắc thì trả về undefined để trường tự chọn. */
export function doanCongViec(nhiemVuChinh?: string, tenChucDanh?: string): CongViecNhanVien | undefined {
  for (const nguon of [nhiemVuChinh, tenChucDanh]) {
    const t = (nguon ?? '').toLowerCase()
    if (!t) continue
    const trung = TU_KHOA.find(([re]) => re.test(t))
    if (trung) return trung[1]
  }
  return undefined
}

/**
 * Tổ trưởng, tổ phó tổ nuôi dưỡng (nhân viên cấp dưỡng, nấu ăn ở trường mầm non) không hưởng phụ cấp chức vụ
 * TT 33/2005 - phụ cấp này chỉ cho tổ trưởng, tổ phó tổ chuyên môn / tổ văn phòng. Hệ thống không tự thêm,
 * và tài khoản trường được gỡ dòng PC chức vụ đã ghi nhầm.
 */
export function laToTruongNuoiDuong(
  vc: Pick<VienChuc, 'vtvl' | 'chucVu' | 'congViec' | 'nhiemVuChinh'>, tenChucDanh?: string, nhomChucDanh?: NhomChucDanh,
): boolean {
  if (vc.chucVu !== 'TTCM' && vc.chucVu !== 'TPCM') return false
  if (nhomCoBan(vc, nhomChucDanh) !== 'NHAN_VIEN') return false
  return (vc.congViec ?? doanCongViec(vc.nhiemVuChinh, tenChucDanh)) === 'NAU_AN'
}
