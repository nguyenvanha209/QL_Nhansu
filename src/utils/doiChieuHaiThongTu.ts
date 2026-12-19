// Đối chiếu kết quả rà soát hai thông tư theo từng trường, từng môn (Công văn 8740/SGDĐT-TCCB):
//  - Thông tư 100/2026: trường CẦN bao nhiêu giáo viên của môn (tổng tiết của môn ÷ định mức tiết), đang có bao nhiêu.
//  - Thông tư 99/2026: giáo viên của môn ĐANG DẠY bao nhiêu tiết so với số tiết phải dạy sau khi trừ tiết giảm.
// Hai kết quả cùng chiều thì kết luận thừa, thiếu đứng vững; lệch nhau thì phải rà lại môn dạy trong hồ sơ và phân công.
// Hướng xử lý chỉ là gợi ý số học cho Phòng Văn hóa - Xã hội; người cụ thể do Phòng và các trường xem xét.
import { TIET_CHUNG } from './tietTheoQuyMo'
import type { CapPhoThong, KetQuaTruongTt99 } from './cheDoTt99'
import { type KetQuaTt100, TIET_TT99 } from './dinhMucTt100'
import { phuongAnDieuTiet } from './dieuTietTt100'

export type MucDoiChieu = 'KHOP' | 'LECH' | 'CHUA_DU' | 'KHONG'
export const TEN_MUC_DOI_CHIEU: Record<MucDoiChieu, { ten: string; mau: string }> = {
  KHOP: { ten: 'Khớp', mau: 'success' },
  LECH: { ten: 'Lệch - cần rà lại', mau: 'error' },
  CHUA_DU: { ten: 'Chưa đủ số liệu', mau: 'warning' },
  KHONG: { ten: 'Không đối chiếu', mau: 'default' },
}

export interface SoDoiChieu {
  /** TT 100: số giáo viên cần, có mặt, thừa (+) / thiếu (-) - tính bằng người */
  dm: number
  cm: number
  cl: number
  /** Tổng tiết/tuần của môn theo quy mô lớp */
  tietMon: number
  /** TT 99: số giáo viên của môn, tiết phải dạy sau khi trừ tiết giảm, tiết đã phân công, còn dư (+) / dạy vượt (-) */
  soGv: number
  nangLuc: number
  phanCong: number
  du: number
  /** du quy ra người = du ÷ định mức tiết của cấp */
  duNguoi: number
  /** Thiếu tạm thời: tiết/tuần chưa có người dạy thay giáo viên nghỉ thai sản - tách khỏi thừa, thiếu lâu dài */
  tamThieu: number
}

export interface DongDoiChieu extends SoDoiChieu {
  key: string
  ten: string
  muc: MucDoiChieu
  nhanXet: string
  /** Gợi ý hướng xử lý - chỉ hiển thị ở tài khoản Phòng Văn hóa - Xã hội */
  huong: string[]
}

export interface TruongVao { id: string; ten: string; kq100: KetQuaTt100; kq99: KetQuaTruongTt99; guiTt100: boolean; guiTt99: boolean }
export interface TruongDoiChieu { id: string; ten: string; guiTt100: boolean; guiTt99: boolean; dong: DongDoiChieu[]; tong: SoDoiChieu; soLech: number; soChuaDu: number }
export interface CapDoiChieu { cap: CapPhoThong; tiet: number; truong: TruongDoiChieu[]; tong: SoDoiChieu; soLech: number; soChuaDu: number }

const r1 = (v: number) => Math.round(v * 10) / 10
const so = (v: number) => String(r1(Math.abs(v))).replace('.', ',')
/** Từ nửa người trở lên mới coi là thừa / thiếu (cùng ngưỡng với bảng điều tiết TT 100) */
const NGUONG_NGUOI = 0.5
const tenSach = (t: string) => t.replace(/^(\d+\.|-)\s+/, '')
const CHUA = 'CHUA'

export function congSo(ds: SoDoiChieu[], tiet: number): SoDoiChieu {
  const c = (f: (d: SoDoiChieu) => number) => r1(ds.reduce((s, d) => s + f(d), 0))
  const du = c((d) => d.du)
  return { dm: c((d) => d.dm), cm: c((d) => d.cm), cl: c((d) => d.cl), tietMon: c((d) => d.tietMon), soGv: c((d) => d.soGv), nangLuc: c((d) => d.nangLuc), phanCong: c((d) => d.phanCong), du, duNguoi: r1(du / tiet), tamThieu: c((d) => d.tamThieu) }
}

function dongCuaTruong(t: TruongVao, tiet: number): DongDoiChieu[] {
  const gv100 = t.kq100.dong.filter((d) => d.cha === 'GV' && d.key.startsWith('GV__') && !d.dmChung)
  const ma100 = gv100.map((d) => d.key.slice(4))
  const thuTu = [...ma100, ...t.kq99.mon.map((m) => m.ma).filter((ma) => !ma100.includes(ma))]
  const maBiet = new Set(t.kq99.mon.map((m) => m.ma).filter((ma) => ma !== CHUA))
  const chuaKhai = new Set(t.kq99.nguoi.filter((n) => n.vaiTro === 'GV' && n.tietDay == null).map((n) => (n.mon && maBiet.has(n.mon) ? n.mon : CHUA)))
  /** Sai lệch chấp nhận giữa tiết giáo viên của môn đang dạy và tiết của môn: 04 tiết hoặc 10% */
  const nguongTiet = (tietMon: number) => Math.max(4, tietMon * 0.1)

  // Phần tiết giáo viên các môn cùng dạy (tiểu học: buổi 2; THCS: Giáo dục địa phương, HĐTN-HN): được dạy nhiều hơn số tiết của môn trong phạm vi này
  const laChung = (ma: string) => TIET_CHUNG.some((x) => x.ma === ma)
  const tietChung = t.kq99.mon.filter((m) => laChung(m.ma)).reduce((s, m) => s + (m.tietMon ?? 0), 0)
  const laThcs = t.kq99.mon.some((m) => m.ma === 'HDTN')
  // THCS: số tiết dạy kiêm là cố định nên xét tổng phần dạy thêm của cả trường; tiểu học 32 tiết/lớp chỉ là mức tối thiểu
  const tongThem = t.kq99.mon.reduce((s, m) => s + (m.soNguoi && m.tietMon ? Math.max(0, m.phanCong - m.tietMon) : 0), 0)
  const trongChung = !laThcs || tongThem <= tietChung + 4
  // Môn chưa có giáo viên riêng (VD GDTC) do giáo viên văn hóa dạy kiêm
  const monKiem = t.kq99.mon.some((m) => m.ma === 'VAN_HOA') ? t.kq99.mon.filter((m) => !laChung(m.ma) && m.ma !== 'VAN_HOA' && m.ma !== CHUA && !m.soNguoi).reduce((s, m) => s + (m.tietMon ?? 0), 0) : 0

  return thuTu.map((ma): DongDoiChieu => {
    const d = gv100.find((x) => x.key === `GV__${ma}`)
    const m = t.kq99.mon.find((x) => x.ma === ma)
    const tietMon = d?.tietTuan ?? m?.tietMon ?? 0
    const du = m?.du ?? 0
    const s: SoDoiChieu = {
      dm: d?.dm ?? 0, cm: d?.cm ?? 0, cl: d?.cl ?? 0, tietMon,
      soGv: m?.soNguoi ?? 0, nangLuc: m?.nangLuc ?? 0, phanCong: m?.phanCong ?? 0, du, duNguoi: r1(du / tiet), tamThieu: m?.chuaThay ?? 0,
    }
    let muc: MucDoiChieu = 'KHOP'
    let nhanXet = ''
    if (ma === CHUA) {
      muc = 'LECH'
      nhanXet = `${s.soGv} giáo viên chưa ghi môn dạy trong hồ sơ nên chưa tính vào môn nào`
    } else if (!s.soGv && !s.cm) {
      muc = 'KHONG'
      nhanXet = laChung(ma) ? 'Giáo viên các môn cùng dạy, đã tính trong tiết phân công của từng môn' : tietMon ? `Chưa có giáo viên riêng; ${so(tietMon)} tiết/tuần do giáo viên môn khác đảm nhận` : ''
    } else if (chuaKhai.has(ma)) {
      muc = 'CHUA_DU'
      nhanXet = 'Chưa khai đủ tiết dạy của giáo viên môn này (TT 99) - chưa tính dư, vượt'
      // Chưa khai đủ thì số dư, vượt chưa có nghĩa: để 0 cho dòng cộng không bị đội lên
      s.du = 0; s.duNguoi = 0
    } else {
      // Trường khai tiết theo từng môn (THCS): so số tiết của môn đã có người dạy với số tiết theo quy mô lớp
      const theoMon = m?.dayMon != null && t.kq99.khaiTheoMon !== 'KHONG' && t.kq99.khaiTheoMon != null
      const lechPc = r1((theoMon ? m!.dayMon! : s.phanCong) - tietMon)
      const traiDau = (s.cl >= NGUONG_NGUOI && s.duNguoi <= -NGUONG_NGUOI) || (s.cl <= -NGUONG_NGUOI && s.duNguoi >= NGUONG_NGUOI)
      // Môn không có số tiết (trường chưa khai quy mô lớp) thì chỉ so chiều thừa, thiếu
      const duocThem = !theoMon && lechPc > 0 && trongChung && lechPc <= tietChung + (ma === 'VAN_HOA' ? monKiem : 0)
      if (tietMon > 0 && theoMon && Math.abs(lechPc) >= 1) {
        muc = 'LECH'
        nhanXet = lechPc > 0
          ? `Môn này đã phân công ${so(m!.dayMon!)} tiết, nhiều hơn số tiết theo quy mô lớp ${so(lechPc)} tiết`
          : `Môn này mới phân công ${so(m!.dayMon!)} tiết, còn ${so(lechPc)} tiết theo quy mô lớp chưa có người dạy`
        if (m!.monKhac) nhanXet += `; trong đó ${so(m!.monKhac!)} tiết do người không thuộc môn dạy`
      } else if (tietMon > 0 && !theoMon && !duocThem && Math.abs(lechPc) > nguongTiet(tietMon)) {
        muc = 'LECH'
        nhanXet = lechPc > 0
          ? `Giáo viên môn này đang dạy ${so(s.phanCong)} tiết, nhiều hơn số tiết của môn ${so(lechPc)} tiết: có dạy môn khác, hoặc hồ sơ ghi chưa đúng môn dạy${laThcs && !trongChung ? `. Cả trường dạy thêm ${so(tongThem)} tiết, vượt ${so(tietChung)} tiết Giáo dục địa phương, HĐTN-HN` : ''}`
          : `Giáo viên môn này dạy ${so(s.phanCong)} tiết, ít hơn số tiết của môn ${so(lechPc)} tiết: phần còn lại do giáo viên môn khác dạy, hoặc chưa phân công hết`
      } else if (traiDau) {
        muc = 'LECH'
        nhanXet = `TT 100 cho thấy ${s.cl > 0 ? 'thừa' : 'thiếu'} ${so(s.cl)} người nhưng thực dạy ${s.du > 0 ? 'còn dư' : 'đang vượt'} ${so(s.du)} tiết`
      } else {
        const n100 = Math.abs(s.cl) < NGUONG_NGUOI ? 'đủ người' : `${s.cl > 0 ? 'thừa' : 'thiếu'} ${so(s.cl)} người`
        const n99 = Math.abs(s.du) < 0.05 ? 'đủ tiết' : `${s.du > 0 ? 'còn dư' : 'dạy vượt'} ${so(s.du)} tiết/tuần`
        nhanXet = `TT 100: ${n100}; thực dạy: ${n99}${duocThem ? `; dạy thêm ${so(lechPc)} tiết ngoài chương trình của môn (${laThcs ? 'Giáo dục địa phương, HĐTN-HN' : 'buổi 2'}${ma === 'VAN_HOA' && monKiem ? ', môn chưa có giáo viên riêng' : ''})` : ''}`
      }
    }
    if (m?.nghiTs) nhanXet += `${nhanXet ? '. ' : ''}${m.nghiTs} người nghỉ thai sản, cần dạy thay ${so(m.canThay)} tiết/tuần, ${m.chuaThay > 0.05 ? `còn ${so(m.chuaThay)} tiết chưa có người dạy` : 'đã bố trí đủ'}`
    return { key: ma, ten: d ? tenSach(d.ten) : (m?.ten ?? ma), ...s, muc, nhanXet, huong: [] }
  })
}

/** Đối chiếu các trường cùng cấp và gợi ý hướng xử lý (điều động, dạy liên trường, hợp đồng) cho các dòng đã khớp */
export function doiChieuCap(cap: CapPhoThong, ds: TruongVao[]): CapDoiChieu {
  const tiet = TIET_TT99[cap]
  const truong = ds.map((t): TruongDoiChieu => {
    const dong = dongCuaTruong(t, tiet)
    const tong = congSo(dong, tiet)
    // Có môn không tính riêng số tiết (giáo viên văn hóa tiểu học) thì không cộng "tiết của môn" - cộng một phần dễ gây hiểu sai
    if (dong.some((d) => d.dm > 0 && !d.tietMon)) tong.tietMon = 0
    return {
      id: t.id, ten: t.ten, guiTt100: t.guiTt100, guiTt99: t.guiTt99, dong, tong,
      soLech: dong.filter((d) => d.muc === 'LECH').length, soChuaDu: dong.filter((d) => d.muc === 'CHUA_DU').length,
    }
  })
  // Chỉ đưa vào phương án điều tiết những dòng đã khớp ở cả trường đi và trường đến
  const khop = new Set(truong.flatMap((t) => t.dong.filter((d) => d.muc === 'KHOP').map((d) => `${t.ten}|${d.key}`)))
  const dieuTiet = phuongAnDieuTiet(cap, ds.map((t) => ({ ten: t.ten, kq: t.kq100 })))
  const ganHuong = (t: TruongDoiChieu, d: DongDoiChieu) => {
    if (d.muc === 'LECH') { d.huong = ['Rà lại môn dạy ghi trong hồ sơ và bảng phân công; kết luận sau khi số liệu khớp']; return }
    if (d.muc === 'CHUA_DU') { d.huong = ['Chờ trường khai đủ tiết dạy theo TT 99']; return }
    if (d.muc === 'KHONG') return
    const vt = dieuTiet.viTri.find((v) => v.key === `GV__${d.key}`)
    const h: string[] = []
    for (const b of vt?.buoc ?? []) {
      const di = b.tu === t.ten
      if (!di && b.den !== t.ten) continue
      const kia = di ? b.den : b.tu
      if (!khop.has(`${kia}|${d.key}`)) { h.push(`Có thể ${di ? 'chuyển đến' : 'nhận từ'} ${kia} sau khi trường đó rà xong số liệu`); continue }
      const luong = b.hinhThuc === 'DIEU_DONG' ? `${b.so} người` : `${b.tiet} tiết/tuần`
      const viec = b.hinhThuc === 'DIEU_DONG' ? 'điều động, biệt phái' : 'dạy liên trường'
      h.push(di ? `${b.hinhThuc === 'DIEU_DONG' ? 'Điều động, biệt phái' : 'Cử dạy liên trường'} ${luong} đến ${kia}` : `Nhận ${viec} ${luong} từ ${kia}`)
    }
    const thieu = vt?.conThieu.find((x) => x.ten === t.ten)
    if (thieu) h.push(`Còn thiếu ${so(thieu.so)} người sau điều tiết: hợp đồng ${Math.round(thieu.so)} người (NĐ 235/2026, NĐ 406/2026)`)
    const thua = vt?.conThua.find((x) => x.ten === t.ten)
    if (thua) h.push(`Còn thừa ${so(thua.so)} người sau điều tiết: bố trí dạy môn khác phù hợp, kiêm nhiệm hoặc bồi dưỡng dạy môn thiếu`)
    if (!h.length) {
      if (d.du <= -tiet / 2) h.push(`Đang dạy vượt ${so(d.du)} tiết/tuần: nhận dạy liên trường nếu có nguồn, hoặc thanh toán dạy thêm giờ`)
      else if (d.du >= tiet / 2) h.push(`Còn ${so(d.du)} tiết/tuần chưa bố trí: có thể cử dạy liên trường`)
      else h.push('Cân đối trong trường')
    }
    d.huong = h
  }
  for (const t of truong) {
    for (const d of t.dong) {
      ganHuong(t, d)
      if (d.tamThieu > 0.05) d.huong = [...d.huong, `Thiếu tạm thời ${so(d.tamThieu)} tiết/tuần do nghỉ thai sản: cử dạy liên trường hoặc hợp đồng theo thời gian nghỉ`]
    }
  }
  const tong = congSo(truong.map((t) => t.tong), tiet)
  if (truong.some((t) => !t.tong.tietMon)) tong.tietMon = 0
  return {
    cap, tiet, truong, tong,
    soLech: truong.reduce((s, t) => s + t.soLech, 0), soChuaDu: truong.reduce((s, t) => s + t.soChuaDu, 0),
  }
}
