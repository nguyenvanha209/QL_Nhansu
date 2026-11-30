// Đọc danh sách viên chức đã được nâng bậc lương trước thời hạn từ Excel (mẫu của phần mềm, danh sách kèm Thông báo
// của quận/phường các năm: tiêu đề hai dòng, nhiều trang tính theo cấp học) và khớp với hồ sơ.
import type { LanNangTruocHan, VienChuc } from '@/types/vienChuc'

export interface DongDaNang {
  hoTen: string
  /** 'YYYY-MM-DD' hoặc chỉ năm 'YYYY' */
  ngaySinh?: string
  lan: LanNangTruocHan
}
export interface KetQuaKhop {
  dong: DongDaNang
  ungVien: VienChuc[]
  khop?: VienChuc
  ghiChu?: string
  /** Khớp nhưng hồ sơ ở đơn vị khác với danh sách (đã chuyển trường) */
  chuyenTruong?: boolean
}
/** Trường cũ đã nhập vào trường hiện nay (Đề án 07/ĐA-UBND ngày 17/8/2026) */
const SAP_NHAP: Record<string, string> = {
  'mn sao sáng 2': 'mn sao biển', 'mn sao sáng 5': 'mn sao biển', 'mn 20-10': 'mn sao sáng 4', 'mn sao sáng 8': 'mn sao sáng 7',
  'th kim đồng': 'th nguyễn khuyến', 'thcs lý tự trọng': 'thcs an đà',
}
/** Tên trường rút gọn để so: "Trường Mầm non Sao Sáng 2" → "mn sao biển" (trường hiện nay) */
export function khoaTruong(ten?: string): string {
  const k = gon(ten).replace(/^trường /, '').replace(/^mầm non/, 'mn').replace(/^tiểu học/, 'th').replace(/^trung học cơ sở/, 'thcs')
    .replace(/20\s*[-/]\s*10/, '20-10').replace(/[.,;]+$/, '').trim()
  return SAP_NHAP[k] ?? k
}

type O = unknown
const gon = (v: O) => String(v ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()
const hai = (n: number) => String(n).padStart(2, '0')

/** Ô ngày của Excel (số thứ tự ngày, chữ dd/mm/yyyy, hoặc chỉ năm) */
export function docNgay(v: O): string | undefined {
  if (v == null || v === '') return undefined
  if (typeof v === 'number') {
    if (v >= 1900 && v <= 2100) return String(v)
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000)
    return `${d.getUTCFullYear()}-${hai(d.getUTCMonth() + 1)}-${hai(d.getUTCDate())}`
  }
  const s = String(v).trim()
  const m = s.match(/^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})/)
  if (m) {
    const d = new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])))
    // Ngày không có thật (VD 29/02/2026) thì bỏ trống để người nhập sửa, không tự suy
    return d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[1]) ? d.toISOString().slice(0, 10) : undefined
  }
  if (/^\d{4}$/.test(s)) return s
  const iso = s.match(/^\d{4}-\d{2}-\d{2}/)
  return iso?.[0]
}
const docSo = (v: O): number | undefined => {
  if (v == null || v === '') return undefined
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.').trim())
  return Number.isFinite(n) ? n : undefined
}

/** Đọc một trang tính (mảng dòng, ô thô). Trả về [] nếu không thấy dòng tiêu đề "Họ và tên" */
export function docTrangDaNang(rows: O[][], tenFile: string, namMacDinh?: number): DongDaNang[] {
  const h = rows.findIndex((r) => r?.some((c) => /^họ (và )?tên/.test(gon(c))))
  if (h < 0) return []
  const t1 = (rows[h] ?? []).map(gon)
  const t2 = (rows[h + 1] ?? []).map(gon)
  const haiDong = !t2.some((c) => /^\d+$/.test(c)) && t2.filter(Boolean).length >= 3 && t2.includes('bậc')
  const cot = (re: RegExp) => t1.findIndex((c) => re.test(c))
  const cTen = cot(/^họ (và )?tên/)
  const cSinh = cot(/^(ngày|năm)( tháng năm)? sinh/)
  const cDv = cot(/^(trường|đơn vị)/)
  const cThang = cot(/số tháng/)
  const cTt = cot(/thành tích/)
  const cNam = cot(/^năm( xét| nâng)?$/)
  const cSoQd = cot(/^số (qđ|quyết định)/)
  const cNgayQd = cot(/^ngày (qđ|quyết định)/)
  let cMa = cot(/^mã (số|ngạch|cdnn)/), cBac = cot(/^bậc/), cHs = cot(/^hệ số/), cHuong = cot(/thời gian hưởng|hưởng từ/)
  if (haiDong) {
    const g = cot(/lương được nâng|^nâng bậc lương/)
    if (g >= 0) {
      const tim = (re: RegExp) => { for (let k = g; k < t2.length; k++) if (re.test(t2[k])) return k; return -1 }
      cBac = tim(/^bậc/); cHs = tim(/^hệ số/); cHuong = tim(/thời gian hưởng/)
    }
    cMa = t2.findIndex((c) => /^mã/.test(c))
  }
  // Năm xét: cột riêng, hoặc ghi trong tiêu đề "... NĂM 2025"
  const tieuDe = rows.slice(0, h).flat().map(gon).join(' ').match(/năm (20\d{2})/)
  const namTrang = tieuDe ? Number(tieuDe[1]) : namMacDinh
  const ra: DongDaNang[] = []
  for (const r of rows.slice(h + (haiDong ? 2 : 1))) {
    const hoTen = String(r?.[cTen] ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()
    const nam = (cNam >= 0 ? docSo(r[cNam]) : undefined) ?? namTrang
    // Dòng người: có tên nhiều chữ và có số tháng hoặc hệ số mới (bỏ dòng cấp học, dòng số cột, chữ ký)
    if (hoTen.split(' ').length < 2 || !nam || (docSo(r[cThang]) == null && docSo(r[cHs]) == null)) continue
    const huong = cHuong >= 0 ? docNgay(r[cHuong]) : undefined
    const chu = (c: number) => (c >= 0 && r[c] != null ? String(r[c]).replace(/\s+/g, ' ').trim() || undefined : undefined)
    ra.push({
      hoTen, ngaySinh: cSinh >= 0 ? docNgay(r[cSinh]) : undefined,
      lan: {
        nam, ngayHuong: huong && huong.length === 10 ? huong : undefined, soThang: docSo(r[cThang]),
        bacMoi: cBac >= 0 ? docSo(r[cBac]) : undefined, heSoMoi: cHs >= 0 ? docSo(r[cHs]) : undefined,
        maNgach: chu(cMa), thanhTich: chu(cTt), donVi: chu(cDv), soQd: chu(cSoQd), ngayQd: cNgayQd >= 0 ? docNgay(r[cNgayQd]) : undefined,
        nguon: tenFile,
      },
    })
  }
  return ra
}

// Hai cách đặt dấu (Hoà/Hòa, Thuý/Thúy, Huỳ/Hùy) coi là một: tách dấu thanh ra cuối mỗi chữ
const khoaTen = (s: string) => gon(s).split(' ').map((chu) => {
  const tach = chu.normalize('NFD')
  const dau = tach.match(/[̣̀́̃̉]/g)?.join('') ?? ''
  return tach.replace(/[̣̀́̃̉]/g, '') + dau
}).join(' ')
/** Khớp theo họ tên + ngày sinh (hoặc năm sinh); trùng nhiều hồ sơ hoặc lệch ngày sinh thì để người nhập chọn */
export function khopHoSo(
  ds: DongDaNang[], vienChucs: VienChuc[],
  ctx: { tenDonVi: (id: string) => string | undefined; luong: (v: VienChuc) => { bac: number; heSo: number; ngayHieuLuc: string }[] },
): KetQuaKhop[] {
  const theoTen = new Map<string, VienChuc[]>()
  for (const v of vienChucs) {
    if (!v.active) continue
    const k = khoaTen(`${v.ho} ${v.ten}`)
    theoTen.set(k, [...(theoTen.get(k) ?? []), v])
  }
  // Người chuyển trường có hai hồ sơ: ưu tiên hồ sơ đang công tác
  const dangLam = (v: VienChuc) => !v.trangThai || v.trangThai === 'DANG_LAM_VIEC' || v.trangThai === 'CHUYEN_DEN'
  const cungTruong = (d: DongDaNang, v: VienChuc) => !!d.lan.donVi && khoaTruong(d.lan.donVi) === khoaTruong(ctx.tenDonVi(v.donViId))
  // Bằng chứng lương: hồ sơ có bản lương trùng mốc hưởng, hoặc trùng bậc và hệ số
  const trungLuong = (d: DongDaNang, v: VienChuc) => ctx.luong(v).some((h) =>
    (!!d.lan.ngayHuong && h.ngayHieuLuc.slice(0, 7) === d.lan.ngayHuong.slice(0, 7))
    || (h.bac === d.lan.bacMoi && Math.abs(h.heSo - (d.lan.heSoMoi ?? 0)) < 0.005))
  return ds.map((dong) => {
    const ungVien = theoTen.get(khoaTen(dong.hoTen)) ?? []
    if (!ungVien.length) return { dong, ungVien, ghiChu: 'Không thấy hồ sơ cùng họ tên' }
    if (!dong.ngaySinh) return { dong, ungVien, ghiChu: 'Danh sách không có ngày sinh - chọn hồ sơ' }
    const chiNam = dong.ngaySinh.length === 4
    const dung = ungVien.filter((v) => (v.ngaySinh ?? '').startsWith(dong.ngaySinh!))
    const lam = dung.filter(dangLam)
    let chon = lam.length ? lam : dung
    if (chon.length > 1 && chon.some((v) => cungTruong(dong, v))) chon = chon.filter((v) => cungTruong(dong, v))
    if (chon.length === 1) {
      const v = chon[0]
      const cung = cungTruong(dong, v)
      // Chỉ có năm sinh: phải thêm cùng trường hoặc trùng lương mới coi là đúng người
      if (chiNam && !cung && !trungLuong(dong, v)) return { dong, ungVien: chon, ghiChu: 'Chỉ trùng họ tên, năm sinh; khác trường và không trùng bậc, mốc lương - chọn nếu đúng người' }
      return { dong, ungVien, khop: v, chuyenTruong: !!dong.lan.donVi && !cung }
    }
    if (chon.length > 1) return { dong, ungVien: chon, ghiChu: 'Nhiều hồ sơ trùng họ tên, năm sinh - chọn hồ sơ' }
    return { dong, ungVien, ghiChu: `Lệch ngày sinh (danh sách ${dong.ngaySinh.split('-').reverse().join('/')}, hồ sơ ${ungVien.map((v) => (v.ngaySinh ?? '').split('-').reverse().join('/')).join(' | ')}) - chọn hồ sơ nếu đúng người` }
  })
}

/** Thêm một lần nâng vào hồ sơ; cùng năm thì thay bản cũ */
export const ghepLan = (cu: LanNangTruocHan[] | undefined, lan: LanNangTruocHan): LanNangTruocHan[] =>
  [...(cu ?? []).filter((l) => l.nam !== lan.nam), lan].sort((a, b) => b.nam - a.nam)
