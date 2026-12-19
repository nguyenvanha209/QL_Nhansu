// Nghỉ thai sản và dạy thay trong rà soát chế độ làm việc TT 99/2026/TT-BGDĐT.
// - Người nghỉ: chỉ phải bảo đảm định mức ở các tuần thực làm việc (suy từ Điều 6 khoản 2, Điều 7 khoản 1); sau khi nghỉ,
//   đến khi con đủ 12 tháng được giảm 03 tiết (THCS) / 04 tiết (tiểu học) mỗi tuần (Điều 12 khoản 1).
// - Người dạy thay: tiết dạy thay cộng vào tiết thực dạy; mức vượt 50% kiểm tra theo tuần có dạy thay, định mức tính trung bình năm.
// - Phần tiết chưa có người dạy thay là THIẾU TẠM THỜI, không cộng vào thừa thiếu lâu dài của môn.
import dayjs from 'dayjs'
import type { NghiThaiSan } from '@/types/cheDoTt99'

const TUAN_NAM = 35
/** Mùng 1 Tết Nguyên đán - trừ khoảng 02 tuần nghỉ Tết khi ước tính số tuần dạy */
const TET: Record<number, string> = { 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-02' }

const soNgayGiao = (a1: string, a2: string, b1: string, b2: string) => {
  const tu = a1 > b1 ? a1 : b1
  const den = a2 < b2 ? a2 : b2
  return den < tu ? 0 : dayjs(den).diff(dayjs(tu), 'day') + 1
}

/** Ước tính số tuần thực dạy (trên 35 tuần) nằm trong khoảng ngày - năm học dạy từ khoảng 07/9 đến 31/5, trừ nghỉ Tết */
export function uocTinhTuanDay(namHoc: string, tu: string, den: string): number {
  const nam = Number(namHoc.slice(0, 4))
  if (!nam || !tu || !den || den < tu) return 0
  const dau = `${nam}-09-07`
  const cuoi = `${nam + 1}-05-31`
  const tet = TET[nam + 1]
  const tet1 = tet ? dayjs(tet).subtract(5, 'day').format('YYYY-MM-DD') : ''
  const tet2 = tet ? dayjs(tet).add(8, 'day').format('YYYY-MM-DD') : ''
  const ngayDay = (a: string, b: string) => {
    const n = soNgayGiao(a, b, dau, cuoi)
    return tet ? n - soNgayGiao(a, b, tet1, tet2) : n
  }
  return Math.round((ngayDay(tu, den) / ngayDay(dau, cuoi)) * TUAN_NAM)
}

/** Ngày cuối của kỳ nghỉ 06 tháng */
export const denMacDinh = (tu: string) => dayjs(tu).add(6, 'month').subtract(1, 'day').format('YYYY-MM-DD')

export const soTuanNghi = (n: NghiThaiSan, namHoc: string) => Math.min(TUAN_NAM, Math.max(0, n.soTuan ?? uocTinhTuanDay(namHoc, n.tu, n.den)))

const thang = (d: string) => dayjs(d).format('M/YYYY')
/** "từ tháng 9/2026 đến tháng 3/2027" */
export const khoangThang = (n: Pick<NghiThaiSan, 'tu' | 'den'>) => `từ tháng ${thang(n.tu)} đến tháng ${thang(n.den)}`

const r1 = (v: number) => Math.round(v * 10) / 10

/** Số tiết cả năm người nghỉ thai sản còn phải dạy, theo từng giai đoạn */
export function dinhMucConLai(n: NghiThaiSan, namHoc: string, dinhMucTuan: number, giamConNho: number) {
  const nghi = soTuanNghi(n, namHoc)
  const lam = TUAN_NAM - nghi
  const truocNgay = dayjs(n.tu).subtract(1, 'day').format('YYYY-MM-DD')
  const truoc = Math.min(lam, uocTinhTuanDay(namHoc, '2000-01-01', truocNgay))
  const sau = lam - truoc
  // Con sinh sau ngày bắt đầu nghỉ nên chắc chắn dưới 12 tháng đến hết 12 tháng kể từ ngày đó
  const conNho = Math.min(sau, uocTinhTuanDay(namHoc, dayjs(n.den).add(1, 'day').format('YYYY-MM-DD'), dayjs(n.tu).add(12, 'month').format('YYYY-MM-DD')))
  const tiet = r1((lam - conNho) * Math.max(0, dinhMucTuan) + conNho * Math.max(0, dinhMucTuan - giamConNho))
  return { nghi, lam, truoc, sau, conNho, tiet }
}

/** Một phần dạy thay mà một người nhận */
export interface NhanDayThay { nguoiNghi: string; tiet: number; tu: string; den: string; soTuan: number; /** Môn dạy thay */ mon?: string }

/** Số tiết dạy thay/tuần cao nhất trong năm (các kỳ nghỉ trùng nhau thì cộng lại) */
export const tietThayCaoNhat = (ds: NhanDayThay[]) =>
  r1(ds.reduce((m, x) => Math.max(m, ds.filter((y) => y.tu <= x.tu && y.den >= x.tu).reduce((s, y) => s + y.tiet, 0)), 0))
/** Tiết dạy thay tính trung bình/tuần trên cả năm học */
export const tietThayTrungBinh = (ds: NhanDayThay[]) => r1(ds.reduce((s, x) => s + x.tiet * x.soTuan, 0) / TUAN_NAM)
