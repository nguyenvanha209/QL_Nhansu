import type { LoaiDonVi, HangTruong } from '@/types/donVi'
import type { ChucVu } from '@/types/vienChuc'

// Xếp hạng trường theo số lớp (TT 19/2023, TT 20/2023)
export function getHangTruong(loai: LoaiDonVi, soLop: number): HangTruong {
  if (loai === 'MAM_NON') {
    if (soLop >= 9) return 1
    if (soLop >= 6) return 2
    return 3
  }
  if (soLop >= 28) return 1
  if (soLop >= 18) return 2
  return 3
}

export const HANG_TRUONG_LABELS: Record<HangTruong, string> = {
  1: 'Hạng I',
  2: 'Hạng II',
  3: 'Hạng III',
}

// Hệ số phụ cấp chức vụ theo TT 33/2005/TT-BGDĐT
// Đơn vị: hệ số × mức lương cơ sở
const PCCV: Record<string, Record<HangTruong, Record<string, number>>> = {
  MAM_NON: {
    1: { HT: 0.50, 'P.HT': 0.35, TTCM: 0.20, TPCM: 0.15 },
    2: { HT: 0.35, 'P.HT': 0.25, TTCM: 0.20, TPCM: 0.15 },
    3: { HT: 0.25, 'P.HT': 0.15, TTCM: 0.20, TPCM: 0.15 },
  },
  // 07/10/2026: sửa P.HT tiểu học (trước ghi 0,35/0,25/0,20), P.HT THCS hạng I, II (0,40/0,30) và tổ trưởng,
  // tổ phó THCS hạng I (0,25/0,20) - đối chiếu TT 33/2005 và mức các trường đang hưởng thực tế
  TIEU_HOC: {
    1: { HT: 0.50, 'P.HT': 0.40, TTCM: 0.20, TPCM: 0.15 },
    2: { HT: 0.40, 'P.HT': 0.30, TTCM: 0.20, TPCM: 0.15 },
    3: { HT: 0.30, 'P.HT': 0.25, TTCM: 0.20, TPCM: 0.15 },
  },
  THCS: {
    1: { HT: 0.55, 'P.HT': 0.45, TTCM: 0.20, TPCM: 0.15 },
    2: { HT: 0.45, 'P.HT': 0.35, TTCM: 0.20, TPCM: 0.15 },
    3: { HT: 0.35, 'P.HT': 0.25, TTCM: 0.20, TPCM: 0.15 },
  },
}

export function getPhuCapChucVuHeSo(loai: LoaiDonVi, hang: HangTruong, chucVu: ChucVu): number {
  return PCCV[loai]?.[hang]?.[chucVu] ?? 0
}

// PC chức vụ ở phòng chuyên môn thuộc UBND cấp xã - không phụ thuộc hạng: Trưởng phòng (và Chánh Văn phòng HĐND và UBND,
// tương đương) 0,25; cấp phó 0,15
// (địa bàn ngoài Hà Nội, TP HCM; NĐ 07/2026/NĐ-CP, áp dụng từ 01/01/2026). Lãnh đạo HĐND: NQ 122/2026/UBTVQH15, từ 01/01/2026
// (Trưởng ban, Phó Trưởng ban là chức danh chuyên trách). Giám đốc, Phó Giám đốc TT Phục vụ HCC: chưa có mức nên nhập theo quyết định. Đơn vị sự nghiệp: theo quyết định riêng nên không tự tính.
const PCCV_KHONG_HANG: Partial<Record<LoaiDonVi, Record<string, number>>> = {
  PHONG_CM: {
    TRP: 0.25, 'P.TRP': 0.15, CVP: 0.25, 'P.CVP': 0.15,
    CT_UBND: 0.6, 'P.CT_UBND': 0.5,
    CT_HDND: 0.6, 'P.CT_HDND': 0.5, TB_HDND: 0.25, 'P.TB_HDND': 0.15,
  },
}

/** Hệ số PC chức vụ của đơn vị không xếp hạng (phòng chuyên môn); undefined khi không có mức chuẩn để tự tính */
export function heSoPccvKhongHang(loai: LoaiDonVi, chucVu?: string): number | undefined {
  if (!chucVu) return undefined
  return PCCV_KHONG_HANG[loai]?.[chucVu]
}

// ───────────────────────────── Hạng trường theo năm học ─────────────────────────────
// Số lớp lấy từ quy mô trường khai báo từng năm học (trang Thông tin trường), không còn
// dùng một con số chung ở Danh mục. Năm học cần xét chưa khai báo thì dùng năm học gần
// nhất trước đó đã khai; không có năm trước thì dùng năm sau gần nhất - luôn ghi rõ đang
// theo năm học nào để người xem biết.

export interface HangTheoNamHoc {
  hang: HangTruong
  tongLop: number
  /** Năm học có quy mô được dùng */
  namHoc: string
  /** Năm học cần xét (khác `namHoc` khi năm đó chưa khai báo) */
  namHocCanXet: string
}

type QuyMoRutGon = { donViId: string; namHoc: string; khoi: Record<string, { soLop?: number }> }

const tongLopQuyMo = (q: QuyMoRutGon) => Object.values(q.khoi ?? {}).reduce((s, o) => s + (o?.soLop ?? 0), 0)

export function hangTruongTheoNamHoc(
  donVi: { id: string; loai: LoaiDonVi } | undefined,
  quyMos: QuyMoRutGon[],
  namHoc: string,
): HangTheoNamHoc | null {
  if (!donVi || donVi.loai === 'OTHER' || donVi.loai === 'PHONG_CM' || donVi.loai === 'DVSN') return null
  const cuaTruong = quyMos
    .filter((q) => q.donViId === donVi.id && tongLopQuyMo(q) > 0)
    .sort((a, b) => a.namHoc.localeCompare(b.namHoc))
  if (!cuaTruong.length) return null
  const q = cuaTruong.find((x) => x.namHoc === namHoc)
    ?? [...cuaTruong].reverse().find((x) => x.namHoc < namHoc)
    ?? cuaTruong[0]
  const tongLop = tongLopQuyMo(q)
  return { hang: getHangTruong(donVi.loai, tongLop), tongLop, namHoc: q.namHoc, namHocCanXet: namHoc }
}

/** VD "Hạng I - 32 lớp, năm học 2026-2027" (kèm "chưa khai năm học X" khi phải dùng năm khác) */
export function moTaHang(h: HangTheoNamHoc): string {
  return `${HANG_TRUONG_LABELS[h.hang]} - ${h.tongLop} lớp, năm học ${h.namHoc}`
    + (h.namHoc !== h.namHocCanXet ? ` (năm học ${h.namHocCanXet} chưa khai báo quy mô)` : '')
}
