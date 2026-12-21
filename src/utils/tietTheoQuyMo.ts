// Tổng số tiết/tuần trường phải tổ chức theo số lớp - dùng cho phần cân đối tiết của rà soát TT 99.
// Tiểu học: giáo viên văn hóa dạy phần còn lại của chương trình; lớp học 2 buổi/ngày tối thiểu 32 tiết/tuần nên có thêm tiết buổi 2.
// THCS: Giáo dục địa phương và Hoạt động trải nghiệm, hướng nghiệp không có giáo viên riêng, giáo viên các môn dạy kiêm.
import type { QuyMoTruong } from '@/types/quyMo'
import type { CapPhoThong } from './cheDoTt99'
import type { KetQuaTt100 } from './dinhMucTt100'
import { KHOI, MON_KIEM_THCS, MON_THCS } from './dinhMuc'

export const BUOI_2 = 'BUOI_2'
/** Công văn 4567/BGDĐT-GDPT, 5251/SGDĐT-GDMN&GDTH: 2 buổi/ngày tối thiểu 9 buổi/tuần, tương đương 32 tiết/tuần */
export const TIET_2_BUOI = 32

/**
 * Mã người dạy của tiết do cán bộ quản lý, Tổng phụ trách Đội dạy trực tiếp. Đây là người dạy, không phải một nội dung buổi 2:
 * tiết của họ (chương trình hoặc buổi 2) đỡ cho giáo viên, không đứng thành nội dung riêng trong bảng nội dung buổi 2.
 */
export const CBQL_DAY = 'CBQL_DAY'
/** Nội dung buổi 2 cấp tiểu học (Công văn 4567/BGDĐT-GDPT mục II.1) và môn có giáo viên đảm nhận */
export const NOI_DUNG_BUOI_2: { ma: string; ten: string; ngan: string; mon: string }[] = [
  { ma: 'CUNG_CO', ten: 'Củng cố để học sinh hoàn thành nội dung học tập (Tiếng Việt, Toán...)', ngan: 'Củng cố Tiếng Việt, Toán', mon: 'VAN_HOA' },
  { ma: 'DOC', ten: 'Văn hóa đọc, văn hóa học đường', ngan: 'Văn hóa đọc, học đường', mon: 'VAN_HOA' },
  { ma: 'KY_NANG', ten: 'Giáo dục đạo đức, kỹ năng sống, tài chính, trật tự an toàn giao thông', ngan: 'Đạo đức, kỹ năng sống', mon: 'VAN_HOA' },
  { ma: 'STEM', ten: 'Giáo dục STEM/STEAM', ngan: 'STEM/STEAM', mon: 'VAN_HOA' },
  { ma: 'DIA_PHUONG', ten: 'Tìm hiểu tự nhiên, xã hội, văn hóa, lịch sử, truyền thống địa phương', ngan: 'Tìm hiểu địa phương', mon: 'VAN_HOA' },
  { ma: 'NGOAI_NGU', ten: 'Ngoại ngữ tăng cường', ngan: 'Ngoại ngữ tăng cường', mon: 'NGOAI_NGU' },
  { ma: 'NGHE_THUAT', ten: 'Hoạt động văn hóa, nghệ thuật (Âm nhạc, Mĩ thuật)', ngan: 'Văn hóa, nghệ thuật', mon: 'NGHE_THUAT' },
  { ma: 'THE_THAO', ten: 'Thể thao', ngan: 'Thể thao', mon: 'GDTC' },
  { ma: 'NANG_LUC_SO', ten: 'Năng lực số, trí tuệ nhân tạo (AI)', ngan: 'Năng lực số, AI', mon: 'TIN_HOC' },
]

/** Phần tiết không có giáo viên riêng, giáo viên các môn cùng dạy (mã → tên dòng) */
export const TIET_CHUNG: { ma: string; ten: string }[] = [
  { ma: BUOI_2, ten: 'Tiết buổi 2 (củng cố, tăng cường) - giáo viên các môn cùng dạy' },
  ...MON_KIEM_THCS.map((m) => ({ ma: m.ma, ten: `${m.ten} - giáo viên các môn dạy kiêm` })),
]

/**
 * Tiết/tuần của 01 lớp tiểu học theo Chương trình GDPT 2018 (tiết/năm ÷ 35), khối 1 đến 5. Văn hóa gồm Tiếng Việt, Toán, Đạo đức,
 * Tự nhiên và Xã hội, Khoa học, Lịch sử và Địa lí, Công nghệ, Hoạt động trải nghiệm. Lớp 1, 2 tính cả 02 tiết Tiếng Anh
 * (945 tiết/năm theo TT 101/2026).
 */
const MON_LOP_TIEU_HOC = [
  { ma: 'VAN_HOA', ten: 'Văn hóa', tiet: [21, 21, 19, 21, 21] },
  { ma: 'NGOAI_NGU', ten: 'Ngoại ngữ', tiet: [2, 2, 4, 4, 4] },
  { ma: 'NGHE_THUAT', ten: 'Nghệ thuật', tiet: [2, 2, 2, 2, 2] },
  { ma: 'GDTC', ten: 'GDTC', tiet: [2, 2, 2, 2, 2] },
  { ma: 'TIN_HOC', ten: 'Tin học', tiet: [0, 0, 1, 1, 1] },
]
export const MON_THEO_LOP: Record<CapPhoThong, { ma: string; ten: string; tiet: number[] }[]> = {
  TIEU_HOC: MON_LOP_TIEU_HOC,
  THCS: [...MON_THCS, ...MON_KIEM_THCS].map((m) => ({ ma: m.ma, ten: m.tenNgan, tiet: m.tiet })),
}

export interface TietKhoi {
  ten: string
  soLop: number
  /** Chỉ tính ở tiểu học: THCS chưa có mức tiết tối thiểu cho buổi 2 */
  soLop2Buoi: number
  /** Tiết/tuần của 01 lớp (tiểu học: cả Tin học lớp 1, 2 nếu trường có dạy) */
  moiLop: number
  /** Mã môn → tiết/tuần của cả khối */
  mon: Record<string, number>
  chuongTrinh: number
  buoi2: number
  tong: number
}

/** Số tiết/tuần từng khối theo số lớp: chương trình + (tiểu học) tiết buổi 2 của các lớp học 2 buổi/ngày */
export function tietTungKhoi(cap: CapPhoThong, qm: QuyMoTruong): TietKhoi[] {
  return KHOI[cap].map((k, i) => {
    const soLop = qm.khoi[k.ma]?.soLop ?? 0
    const soLop2Buoi = cap === 'TIEU_HOC' ? Math.min(soLop, qm.khoi[k.ma]?.soLop2Buoi ?? 0) : 0
    const mon: Record<string, number> = {}
    let moiLop = 0
    for (const m of MON_THEO_LOP[cap]) {
      const tiet = cap === 'TIEU_HOC' && m.ma === 'TIN_HOC' && qm.khoiDayTinThem?.includes(k.ma) ? 1 : m.tiet[i]
      mon[m.ma] = tiet * soLop
      moiLop += tiet
    }
    const chuongTrinh = moiLop * soLop
    const buoi2 = Math.max(0, TIET_2_BUOI - moiLop) * soLop2Buoi
    return { ten: k.ten, soLop, soLop2Buoi, moiLop, mon, chuongTrinh, buoi2, tong: chuongTrinh + buoi2 }
  })
}

/** Cộng các khối thành dòng toàn trường */
export function congKhoi(cap: CapPhoThong, ds: TietKhoi[]): TietKhoi {
  const c = (f: (x: TietKhoi) => number) => ds.reduce((s, x) => s + f(x), 0)
  return {
    ten: 'CỘNG', soLop: c((x) => x.soLop), soLop2Buoi: c((x) => x.soLop2Buoi), moiLop: 0,
    mon: Object.fromEntries(MON_THEO_LOP[cap].map((m) => [m.ma, c((x) => x.mon[m.ma])])),
    chuongTrinh: c((x) => x.chuongTrinh), buoi2: c((x) => x.buoi2), tong: c((x) => x.tong),
  }
}

/** Số tiết/tuần của từng môn theo quy mô lớp (mã môn → tiết), thêm phần chưa có ở rà soát TT 100: Văn hóa, buổi 2 (tiểu học); GDĐP, HĐTN-HN (THCS) */
export function tietMonTheoQuyMo(cap: CapPhoThong, qm: QuyMoTruong, tt100: KetQuaTt100): Record<string, number | undefined> {
  const r: Record<string, number | undefined> = {}
  for (const d of tt100.dong) if (d.key.startsWith('GV__')) r[d.key.slice(4)] = d.tietTuan
  const t = congKhoi(cap, tietTungKhoi(cap, qm))
  if (!t.soLop) return r
  for (const ma of cap === 'TIEU_HOC' ? ['VAN_HOA'] : MON_KIEM_THCS.map((m) => m.ma)) r[ma] = t.mon[ma]
  if (t.buoi2) r[BUOI_2] = t.buoi2
  return r
}
