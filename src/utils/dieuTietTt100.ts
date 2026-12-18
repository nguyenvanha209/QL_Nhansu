// Thừa, thiếu theo từng vị trí (từng môn) giữa các trường cùng cấp và gợi ý phương án điều tiết - phục vụ nhiệm vụ của
// UBND phường tại Công văn 8740/SGDĐT-TCCB ngày 15/12/2026 (mục 3c): chủ động điều tiết, biệt phái hoặc cử giáo viên dạy
// liên trường giữa các trường thừa, thiếu cục bộ; còn thiếu thì hợp đồng theo NĐ 235/2026 và NĐ 406/2026.
// Chỉ là gợi ý số học từ kết quả rà soát TT 100; người cụ thể do Phòng VHXH và các trường xem xét.
import type { CapHoc } from './dinhMuc'
import { type DongTt100, type KetQuaTt100, TIET_TT99 } from './dinhMucTt100'

export interface TruongLech { ten: string; so: number }

export type HinhThucDieuTiet = 'DIEU_DONG' | 'LIEN_TRUONG'
export const TEN_HINH_THUC: Record<HinhThucDieuTiet, string> = {
  DIEU_DONG: 'Điều động / biệt phái',
  LIEN_TRUONG: 'Dạy liên trường',
}

export interface BuocDieuTiet {
  viTri: string
  tu: string
  den: string
  hinhThuc: HinhThucDieuTiet
  /** Số người (điều động: số nguyên; dạy liên trường: phần lẻ định mức) */
  so: number
  /** Dạy liên trường: quy ra tiết/tuần theo định mức tiết TT 99 */
  tiet?: number
}

export interface ViTriDieuTiet {
  key: string
  ten: string
  laGiaoVien: boolean
  /** Cộng định mức, có mặt các trường của cấp */
  dm: number
  cm: number
  thua: TruongLech[]
  thieu: TruongLech[]
  tongThua: number
  tongThieu: number
  buoc: BuocDieuTiet[]
  /** Sau điều tiết: trường còn thiếu (nhu cầu hợp đồng / tuyển dụng), trường còn thừa */
  conThieu: TruongLech[]
  conThua: TruongLech[]
  /** Số người cần hợp đồng, tuyển bổ sung sau điều tiết (làm tròn từng trường, từ 0,5 trở lên tính 01) */
  canHopDong: number
}

export interface DieuTietCap { cap: CapHoc; viTri: ViTriDieuTiet[]; buoc: BuocDieuTiet[]; tongThua: number; tongThieu: number; canHopDong: number }

const r1 = (v: number) => Math.round(v * 10) / 10
/** Từ mức này mới coi là thừa / thiếu (dưới nửa người: bố trí kiêm nhiệm, dạy thêm tiết trong trường) */
const NGUONG = 0.5
/** Phần lẻ từ mức này mới gợi ý dạy liên trường */
const NGUONG_LIEN_TRUONG = 0.2

/** Dòng đưa vào cân đối: giáo viên (từng môn nếu có chia môn), Tổng phụ trách Đội, vị trí hỗ trợ có định mức TT 100 */
function dongCanDoi(kq: KetQuaTt100): DongTt100[] {
  const coMon = kq.dong.some((d) => d.cha === 'GV' && !d.dmChung && d.key.startsWith('GV__'))
  return kq.dong.filter((d) => {
    if (d.cl == null || d.dmChung || d.danhSo) return false
    if (d.nhom !== 'GIAO_VIEN' && d.nhom !== 'HO_TRO') return false
    if (d.key.startsWith('VTVL_')) return false
    if (d.key === 'GV') return !coMon
    if (d.cha) return d.cha === 'GV'
    return true
  })
}

const tenSach = (t: string) => t.replace(/^(\d+\.|-)\s+/, '')

/** Cân đối thừa, thiếu từng vị trí giữa các trường cùng cấp và gợi ý điều tiết */
export function phuongAnDieuTiet(cap: CapHoc, truongs: { ten: string; kq: KetQuaTt100 }[]): DieuTietCap {
  const m = new Map<string, { ten: string; laGv: boolean; ds: { ten: string; dm: number; cm: number; cl: number }[] }>()
  const thuTu: string[] = []
  for (const t of truongs) {
    for (const d of dongCanDoi(t.kq)) {
      if (!m.has(d.key)) { m.set(d.key, { ten: tenSach(d.ten), laGv: d.nhom === 'GIAO_VIEN', ds: [] }); thuTu.push(d.key) }
      m.get(d.key)!.ds.push({ ten: t.ten, dm: d.dm, cm: d.cm ?? 0, cl: d.cl ?? 0 })
    }
  }
  const tietChuan = cap === 'MAM_NON' ? undefined : TIET_TT99[cap]
  const viTri: ViTriDieuTiet[] = []
  for (const key of thuTu) {
    const v = m.get(key)!
    const thua = v.ds.filter((x) => x.cl >= NGUONG).map((x) => ({ ten: x.ten, so: r1(x.cl) })).sort((a, b) => b.so - a.so)
    const thieu = v.ds.filter((x) => x.cl <= -NGUONG).map((x) => ({ ten: x.ten, so: r1(-x.cl) })).sort((a, b) => b.so - a.so)
    if (!thua.length && !thieu.length) continue
    const conThua = thua.map((x) => ({ ...x }))
    const conThieu = thieu.map((x) => ({ ...x }))
    const buoc: BuocDieuTiet[] = []
    // 1. Điều động / biệt phái nguyên người: trường thừa từ 01 người → trường thiếu từ 0,5 (trường thiếu nhiều nhận trước)
    for (const a of conThua) {
      for (const b of conThieu) {
        const n = Math.min(Math.floor(a.so + 1e-9), Math.round(b.so))
        if (n < 1) continue
        buoc.push({ viTri: v.ten, tu: a.ten, den: b.ten, hinhThuc: 'DIEU_DONG', so: n })
        a.so = r1(a.so - n); b.so = r1(Math.max(0, b.so - n))
      }
    }
    // 2. Giáo viên: phần lẻ còn lại → dạy liên trường (mỗi tiết ở trường khác tính 01 tiết định mức - TT 99 Điều 4 khoản 6)
    if (v.laGv && tietChuan) {
      for (const a of conThua) {
        for (const b of conThieu) {
          const x = r1(Math.min(a.so, b.so))
          if (x < NGUONG_LIEN_TRUONG) continue
          buoc.push({ viTri: v.ten, tu: a.ten, den: b.ten, hinhThuc: 'LIEN_TRUONG', so: x, tiet: Math.round(x * tietChuan) })
          a.so = r1(a.so - x); b.so = r1(b.so - x)
        }
      }
    }
    const conThieu2 = conThieu.filter((x) => x.so >= NGUONG)
    viTri.push({
      key, ten: v.ten, laGiaoVien: v.laGv,
      dm: r1(v.ds.reduce((s, x) => s + x.dm, 0)), cm: r1(v.ds.reduce((s, x) => s + x.cm, 0)),
      thua, thieu, tongThua: r1(thua.reduce((s, x) => s + x.so, 0)), tongThieu: r1(thieu.reduce((s, x) => s + x.so, 0)),
      buoc, conThieu: conThieu2, conThua: conThua.filter((x) => x.so >= NGUONG),
      canHopDong: conThieu2.reduce((s, x) => s + Math.round(x.so), 0),
    })
  }
  return {
    cap, viTri, buoc: viTri.flatMap((v) => v.buoc),
    tongThua: r1(viTri.reduce((s, v) => s + v.tongThua, 0)), tongThieu: r1(viTri.reduce((s, v) => s + v.tongThieu, 0)),
    canHopDong: viTri.reduce((s, v) => s + v.canHopDong, 0),
  }
}
