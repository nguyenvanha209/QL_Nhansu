import type { DieuTiet9530 } from '@/types/cv9530'
import type { DongViTri } from './cv9530'

// Kiểm soát mục 3 Mẫu số 01 (CV 9530): tính lại mục 3 từ số người (mục 1) và số giờ, phương án (mục 2) rồi so với số trường khai.
// - Mâu thuẫn rõ (loi): không gửi được.
// - Khác số tính được hoặc bất thường (giaiTrinh): trường phải ghi lý do mới gửi được, phường đọc lý do khi tổng hợp.
// Căn cứ: CV 9530 (quy đổi 8 giờ), CV 9314 (khối lượng chưa đủ thì kiêm nhiệm; ưu tiên hợp đồng dịch vụ).

const GIO = 8
/** Từ 7 giờ/ngày coi là đủ khối lượng công việc: số giờ khai là ước tính trung bình nên cho lệch 1 giờ */
export const GIO_DU = 7
/** Trên 9 giờ/người phải giải trình, trên 12 giờ/người coi là khai sai */
const GIO_CAO = 9
const GIO_SAI = 12
/** Vị trí có từ 2 người mà dưới 4 giờ/người: thường do ghi giờ của một người thay vì của tất cả */
const GIO_IT = 4

export const NGUOI_KIEM_KHAC: Record<string, string> = { GIAO_VIEN: 'Giáo viên', CBQL: 'Cán bộ quản lý' }
const lam2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100
const so = (v: number) => lam2(v).toLocaleString('vi-VN', { maximumFractionDigits: 2 })

export interface MucGiaiTrinh { ma: string; chu: string }
export interface KiemSoat9530 {
  /** Mục 2 đã chọn đủ phương án, ghi đủ giờ: chưa xong thì chưa so số, chưa hỏi lý do */
  xong: boolean
  /** Mục 3 tính từ mục 1, 2. `can` là tổng cột (7) + (8): tuyển hợp đồng hay xin điều chuyển do trường chọn */
  tinh: { du: number; chuaDu: number; gioChuaDung: number; dieuChuyenDi: number; can: number; gioCanDungChung: number }
  loi: string[]
  giaiTrinh: MucGiaiTrinh[]
  luuY: string[]
  /** Tách cột (7) + (8): người đang hợp đồng lao động, thay hợp đồng dịch vụ, tăng thêm */
  tach: { dangHopDong: number; thayDichVu: number; tangThem: number }
  /** Nguồn và nhu cầu từng vị trí, để phường tìm nguồn giữa các trường. `thieu` không gồm người đang hợp đồng */
  theoViTri: Record<string, NguonNhuCau9530>
}
export interface NguonNhuCau9530 { gioRanh: number; chuyenDi: number; thieu: number; gioThieu: number; gioChung: number }

export function kiemSoat9530(dong: DongViTri[], dt: DieuTiet9530, ten: (ma: string) => string): KiemSoat9530 {
  const loi: string[] = []
  const giaiTrinh: MucGiaiTrinh[] = []
  const luuY: string[] = []
  const theoMa = new Map(dong.map((d) => [d.ma, d]))
  const pa = (d: DongViTri) => d.khai.phuongAn
  const themLoi = (chu: string, ds: string[]) => { if (ds.length) loi.push(`${chu}: ${ds.join('; ')}`) }
  const hoi = (ma: string, chu: string, ds: string[]) => { if (ds.length) giaiTrinh.push({ ma, chu: `${chu}: ${ds.join('; ')}` }) }

  // ── 1. Cộng giờ kiêm nhiệm vào người thực làm ──
  const tai = new Map(dong.map((d) => [d.ma, d.gio]))
  let gioNguoiKhac = 0
  const kiemSai: string[] = []
  const chuaGhiAi: string[] = []
  const thieuSo: string[] = []
  const thieuAi: string[] = []
  for (const d of dong) {
    if (pa(d) !== 'KIEM_NHIEM' || d.tong > 0) continue
    tai.set(d.ma, 0)
    const ai = d.khai.kiemBoi
    if (!ai.length || !d.khai.soKiemNhiem) { (ai.length ? thieuSo : d.khai.soKiemNhiem ? thieuAi : chuaGhiAi).push(ten(d.ma)); continue }
    for (const m of ai) {
      const phan = d.gio / ai.length
      if (NGUOI_KIEM_KHAC[m]) { gioNguoiKhac += phan; continue }
      const x = theoMa.get(m)
      if (!x || (x.tong === 0 && pa(x) !== 'CHUYEN_TRACH')) kiemSai.push(`${ten(d.ma)} giao ${ten(m)} kiêm nhưng ${ten(m)} không có người`)
      else tai.set(m, (tai.get(m) ?? 0) + phan)
    }
  }
  themLoi('Chọn kiêm nhiệm nhưng chưa ghi số người và vị trí kiêm (mục 1, cột 8)', chuaGhiAi)
  themLoi('Đã chọn ai kiêm nhưng chưa ghi số người: điền vào ô "Số người" ở đầu cột (8), mục 1', thieuSo)
  themLoi('Đã ghi số người kiêm nhưng chưa chọn ai kiêm (mục 1, cột 8)', thieuAi)
  loi.push(...kiemSai)

  // ── 2. Tính mục 3 theo từng vị trí ──
  const tinh = { du: 0, chuaDu: 0, gioChuaDung: 0, dieuChuyenDi: 0, can: 0, gioCanDungChung: 0 }
  const chuaCoAi: string[] = []
  const itViec: string[] = []
  const quaTai: string[] = []
  const quaSai: string[] = []
  const quaIt: string[] = []
  const khongDangChuyenTrach: string[] = []
  let choTrong = 0
  const theoViTri: KiemSoat9530['theoViTri'] = {}
  const KHONG_CO: NguonNhuCau9530 = { gioRanh: 0, chuyenDi: 0, thieu: 0, gioThieu: 0, gioChung: 0 }
  const ghi = (ma: string, p: Partial<NguonNhuCau9530>) => { theoViTri[ma] = { ...KHONG_CO, ...theoViTri[ma], ...p } }
  for (const d of dong) {
    const p = pa(d)
    if (!p) continue
    const gio = tai.get(d.ma) ?? 0
    if (p === 'KHONG') { tinh.dieuChuyenDi += d.bienChe; if (d.bienChe) ghi(d.ma, { chuyenDi: d.bienChe }); continue }
    if (d.tong > 0) {
      const moi = gio / d.tong
      const chung = Math.min(d.chungCuaTruong, d.bienChe)
      const rieng = d.bienChe - chung
      tinh.can += d.hopDong
      // Người đang làm chung ở trường khác: phần giờ ở trường kia không có trong mục 2, coi là đủ việc
      tinh.du += chung
      if (moi >= GIO_DU) tinh.du += rieng
      else if (rieng > 0) {
        tinh.chuaDu += rieng
        tinh.gioChuaDung += (GIO - moi) * rieng
        ghi(d.ma, { gioRanh: lam2((GIO - moi) * rieng) })
        itViec.push(`${ten(d.ma)} ${so(moi)} giờ/người`)
      }
      const them = Math.max(0, Math.floor((gio - d.tong * GIO + 1) / GIO))
      tinh.can += them
      choTrong += them
      if (them) ghi(d.ma, { thieu: them, gioThieu: lam2(gio - d.tong * GIO) })
      const nhan = `${ten(d.ma)} ${so(moi)} giờ/người`
      if (p === 'CHUYEN_TRACH' && d.hopDong > 0 && !d.bienChe && moi >= GIO_IT && moi < GIO_DU) khongDangChuyenTrach.push(nhan)
      if (d.tong > 1 && moi < GIO_IT) quaIt.push(`${ten(d.ma)} ${d.tong} người, cộng ${so(gio)} giờ`)
      else if (moi > GIO_SAI) quaSai.push(nhan)
      else if (moi > GIO_CAO) quaTai.push(nhan)
      continue
    }
    if (p === 'DUNG_CHUNG' || (p === 'CHUYEN_TRACH' && d.chungNoiKhac > 0)) { tinh.gioCanDungChung += gio; if (gio) ghi(d.ma, { gioChung: lam2(gio) }); continue }
    if (p === 'CHUYEN_TRACH') {
      const can = Math.max(1, Math.floor((gio + 1) / GIO))
      tinh.can += can
      choTrong += can
      ghi(d.ma, { thieu: can, gioThieu: lam2(gio) })
      chuaCoAi.push(ten(d.ma))
      if (gio > 0 && gio < GIO_DU) khongDangChuyenTrach.push(`${ten(d.ma)} ${so(gio)} giờ/ngày`)
    }
  }
  tinh.gioChuaDung = lam2(tinh.gioChuaDung)
  tinh.gioCanDungChung = lam2(tinh.gioCanDungChung)

  // ── 3. Mâu thuẫn rõ: chặn gửi ──
  const k = { du: dt.du ?? 0, chuaDu: dt.chuaDu ?? 0, gioChuaDung: dt.gioChuaDung ?? 0, dieuChuyenDi: dt.dieuChuyenDi ?? 0, can: (dt.canHopDong ?? 0) + (dt.canDieuChuyenDen ?? 0), gioCanDungChung: dt.gioCanDungChung ?? 0 }
  const bienChe = dong.reduce((t, d) => t + d.bienChe, 0)
  if (k.du + k.chuaDu + k.dieuChuyenDi !== bienChe) loi.push(`Mục 3: đủ việc (${k.du}) + chưa đủ việc (${k.chuaDu}) + cần điều chuyển đi (${k.dieuChuyenDi}) = ${k.du + k.chuaDu + k.dieuChuyenDi}, phải bằng số biên chế hiện có mặt (${bienChe})`)
  if (k.chuaDu > 0 && !(k.gioChuaDung > 0)) loi.push('Mục 3: có người chưa đủ việc nhưng chưa ghi số giờ chưa dùng hết')
  if (k.gioChuaDung > k.chuaDu * GIO) loi.push(`Mục 3: số giờ chưa dùng hết (${so(k.gioChuaDung)}) vượt quá ${k.chuaDu * GIO} giờ của ${k.chuaDu} người chưa đủ việc. Ô này là giờ còn rảnh, không phải tổng giờ làm việc`)
  if (chuaCoAi.length > k.can) loi.push(`Mục 3: ${chuaCoAi.length} vị trí chọn bố trí chuyên trách nhưng chưa có người (${chuaCoAi.join('; ')}), cột (7) + (8) mới khai ${k.can}. Khai đủ số còn thiếu, hoặc đổi phương án sang kiêm nhiệm, dùng chung`)
  if (k.dieuChuyenDi < tinh.dieuChuyenDi) loi.push(`Mục 3: ${tinh.dieuChuyenDi} biên chế ở vị trí chọn không phát sinh công việc phải khai ở cột (5), mới khai ${k.dieuChuyenDi}`)
  if (tinh.gioCanDungChung > 0 && !k.gioCanDungChung) loi.push('Mục 3: có vị trí chọn dùng chung với trường lân cận nhưng chưa ghi số giờ cần dùng chung ở cột (9)')
  if (!tinh.gioCanDungChung && k.gioCanDungChung > 0) loi.push('Mục 3: ghi giờ cần dùng chung ở cột (9) nhưng mục 2 không có vị trí nào chọn dùng chung với trường lân cận')
  themLoi('Số giờ quá cao so với số người đang làm (kể cả việc kiêm), kiểm tra lại số giờ ở mục 2', quaSai)
  themLoi('Số giờ quá thấp so với số người đang làm; mục 2 phải ghi giờ cộng của tất cả người cùng làm', quaIt)

  // ── 4. Khác số tính được, bất thường: phải ghi lý do ──
  if (k.du !== tinh.du || k.chuaDu !== tinh.chuaDu || k.dieuChuyenDi !== tinh.dieuChuyenDi) {
    giaiTrinh.push({ ma: 'BIEN_CHE', chu: `Theo giờ khai: ${tinh.du} người đủ việc, ${tinh.chuaDu} chưa đủ việc${itViec.length ? ` (${itViec.join('; ')})` : ''}, ${tinh.dieuChuyenDi} cần điều chuyển đi; trường khai ${k.du}, ${k.chuaDu}, ${k.dieuChuyenDi}` })
  } else if (k.chuaDu > 0 && Math.abs(k.gioChuaDung - tinh.gioChuaDung) > 1) {
    giaiTrinh.push({ ma: 'GIO_RANH', chu: `Theo giờ khai còn ${so(tinh.gioChuaDung)} giờ/ngày chưa dùng hết; trường khai ${so(k.gioChuaDung)} giờ` })
  }
  if (k.can !== tinh.can) giaiTrinh.push({ ma: 'CON_THIEU', chu: `Theo mục 1, 2 cần ${tinh.can} người ở cột (7) + (8) (gồm người đang hợp đồng lao động); trường khai ${k.can}` })
  if (tinh.gioCanDungChung > 0 && k.gioCanDungChung > 0 && Math.abs(k.gioCanDungChung - tinh.gioCanDungChung) > 1) {
    giaiTrinh.push({ ma: 'GIO_CHUNG', chu: `Các vị trí chọn dùng chung cần ${so(tinh.gioCanDungChung)} giờ/ngày; trường khai ${so(k.gioCanDungChung)} giờ` })
  }
  hoi('QUA_TAI', 'Một người làm trên 9 giờ/ngày, kể cả việc kiêm', quaTai)
  hoi('IT_GIO', 'Đề nghị người chuyên trách nhưng chưa đủ 7 giờ/ngày (CV 9314: chưa đủ khối lượng thì kiêm nhiệm)', khongDangChuyenTrach)
  hoi('CO_NGUOI_MA_KIEM', 'Đang có người làm riêng nhưng chọn phương án kiêm nhiệm', dong.filter((d) => pa(d) === 'KIEM_NHIEM' && d.tong > 0).map((d) => ten(d.ma)))
  if (gioNguoiKhac > GIO) giaiTrinh.push({ ma: 'GV_KIEM', chu: `Giáo viên, cán bộ quản lý kiêm ${so(gioNguoiKhac)} giờ/ngày, hơn việc của 01 người` })

  const dangHopDong = Math.min(k.can, dong.reduce((t, d) => t + d.hopDong, 0))
  const dichVu = dong.reduce((t, d) => t + d.dichVu, 0)
  const thayDichVu = Math.min(dichVu, Math.max(0, k.can - dangHopDong - choTrong))
  if (thayDichVu > 0) giaiTrinh.push({ ma: 'THAY_DICH_VU', chu: `Đề nghị thay ${thayDichVu} người hợp đồng dịch vụ bằng hợp đồng lao động hoặc điều chuyển (CV 9314: ưu tiên hợp đồng dịch vụ)` })
  const tangThem = k.can - dangHopDong - thayDichVu
  if (tangThem > 0) giaiTrinh.push({ ma: 'TANG_THEM', chu: `Đề nghị tăng thêm ${tangThem} người${chuaCoAi.length ? ` (${chuaCoAi.join('; ')})` : ''}: nêu vì sao không kiêm nhiệm, dùng chung hoặc hợp đồng dịch vụ được` })
  if (k.dieuChuyenDi > 0 && k.can > 0) luuY.push('Vừa có người cần điều chuyển đi vừa đề nghị thêm người: xem có bố trí lại trong trường được không')
  const xong = dong.every((d) => pa(d) === 'KHONG' || (pa(d) && d.gio > 0))
  return { xong, tinh, loi, giaiTrinh: xong ? giaiTrinh : [], luuY, tach: { dangHopDong, thayDichVu, tangThem }, theoViTri }
}
