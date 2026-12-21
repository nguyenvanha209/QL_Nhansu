// Đối chiếu kết quả rà soát hai thông tư theo từng trường, từng môn (Công văn 8740/SGDĐT-TCCB). Mọi số đều tính bằng NGƯỜI:
//  - Hiện có: giáo viên của môn theo hồ sơ.
//  - Cần theo Thông tư 100: định mức giáo viên của môn (D).
//  - Cần theo Thông tư 99: giáo viên phải dạy đủ số tiết cần dạy theo số lớp (A) và còn được trừ tiết giảm (G)
//    nên cần (C) = (A + G) ÷ định mức tiết (24 tiểu học, 20 THCS).
//  - Thừa (+) / thiếu (-) theo từng thông tư = hiện có - cần; độ lệch giữa hai thông tư = C - D.
//  - Kết luận chốt: hai thông tư cùng thừa (cùng thiếu) thì lấy mức nhỏ hơn; ngược chiều thì chưa kết luận, phải rà lại.
// Hướng xử lý chỉ là gợi ý số học cho Phòng Văn hóa - Xã hội, tính trên số chốt; người cụ thể do Phòng và các trường xem xét.
import { BUOI_2, TIET_CHUNG } from './tietTheoQuyMo'
import { type CapPhoThong, type DongThucDay, type KetQuaTruongTt99, bangThucDay } from './cheDoTt99'
import { type DongTt100, type KetQuaTt100, TIET_TT99 } from './dinhMucTt100'
import { phuongAnDieuTiet } from './dieuTietTt100'

export type MucDoiChieu = 'KHOP' | 'CHENH' | 'LECH' | 'CHUA_DU' | 'KHONG'
export const TEN_MUC_DOI_CHIEU: Record<MucDoiChieu, { ten: string; ngan: string; mau: string }> = {
  KHOP: { ten: 'Khớp', ngan: 'Khớp', mau: 'success' },
  CHENH: { ten: 'Khác mức - chênh từ 01 người', ngan: 'Khác mức', mau: 'gold' },
  LECH: { ten: 'Ngược chiều - rà lại', ngan: 'Ngược chiều', mau: 'error' },
  CHUA_DU: { ten: 'Chưa đủ số liệu', ngan: 'Chưa đủ', mau: 'warning' },
  KHONG: { ten: 'Không đối chiếu', ngan: 'Không', mau: 'default' },
}
export const THU_TU_MUC: MucDoiChieu[] = ['KHOP', 'CHENH', 'LECH', 'CHUA_DU']

export interface SoDoiChieu {
  /** Giáo viên hiện có */
  cm: number
  /** Cần theo TT 100 (D) */
  dm: number
  /** TT 99: tiết cần dạy theo số lớp (A), tiết giảm của giáo viên môn (G), giáo viên cần C = (A + G) ÷ định mức tiết */
  tietCan: number
  giam: number
  can: number
  /** Thừa (+) / thiếu (-): theo TT 100 = cm - dm; theo TT 99 = cm - can */
  cl100: number
  cl99: number
  /** Độ lệch giữa hai thông tư = can - dm (dương: theo tiết thực tế cần nhiều hơn định mức TT 100) */
  lech: number
  /** Kết luận chốt khi hai thông tư cùng chiều (từ 0,5 người): số thừa, số thiếu - không bù trừ giữa các môn */
  thua: number
  thieu: number
  /** Tiết/tuần chưa có người dạy thay giáo viên nghỉ thai sản - thiếu tạm thời, không tính vào thừa thiếu */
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

export type DemMuc = Record<MucDoiChieu, number>
export interface TruongVao { id: string; ten: string; kq100: KetQuaTt100; kq99: KetQuaTruongTt99; guiTt100: boolean; guiTt99: boolean }
export interface TruongDoiChieu { id: string; ten: string; guiTt100: boolean; guiTt99: boolean; dong: DongDoiChieu[]; tong: SoDoiChieu; dem: DemMuc }
export interface CapDoiChieu { cap: CapPhoThong; tiet: number; truong: TruongDoiChieu[]; tong: SoDoiChieu; dem: DemMuc }

const r1 = (v: number) => Math.round(v * 10) / 10
const so = (v: number) => String(r1(Math.abs(v))).replace('.', ',')
/** Từ nửa người trở lên mới coi là thừa / thiếu (cùng ngưỡng với bảng điều tiết TT 100) */
const NGUONG = 0.5
/** Hai thông tư chênh nhau dưới 01 người thì coi là khớp */
const NGUONG_LECH = 1
const tenSach = (t: string) => t.replace(/^(\d+\.|-)\s+/, '')
const CHUA = 'CHUA'
const demRong = (): DemMuc => ({ KHOP: 0, CHENH: 0, LECH: 0, CHUA_DU: 0, KHONG: 0 })

export function congSo(ds: SoDoiChieu[]): SoDoiChieu {
  const c = (f: (d: SoDoiChieu) => number) => r1(ds.reduce((s, d) => s + f(d), 0))
  const cm = c((d) => d.cm), dm = c((d) => d.dm), can = c((d) => d.can)
  return {
    cm, dm, tietCan: c((d) => d.tietCan), giam: c((d) => d.giam), can,
    cl100: r1(cm - dm), cl99: r1(cm - can), lech: r1(can - dm), thua: c((d) => d.thua), thieu: c((d) => d.thieu), tamThieu: c((d) => d.tamThieu),
  }
}
export const congDem = (ds: DemMuc[]): DemMuc => ds.reduce((a, d) => { for (const k of Object.keys(a) as MucDoiChieu[]) a[k] += d[k]; return a }, demRong())

const thuaThieu = (v: number) => (Math.abs(v) < NGUONG ? 'đủ' : `${v > 0 ? 'thừa' : 'thiếu'} ${so(v)}`)

function dongCuaTruong(t: TruongVao, cap: CapPhoThong, tiet: number): DongDoiChieu[] {
  const gv100 = t.kq100.dong.filter((d) => d.cha === 'GV' && d.key.startsWith('GV__') && !d.dmChung)
  const cua100 = (ma: string) => gv100.find((x) => x.key === `GV__${ma}`)
  const bang = bangThucDay(t.kq99.mon, t.kq99.tietNgoaiMon, cap).filter((d) => d.loai !== 'TONG')
  const laChung = (ma: string) => ma === BUOI_2 || TIET_CHUNG.some((x) => x.ma === ma)
  // Phần tiết không có giáo viên riêng (tiểu học: buổi 2 chưa ghi người dạy; THCS: Giáo dục địa phương, HĐTN-HN) chia về các môn
  // theo cách TT 100 đã chia: tiểu học nằm trong định mức giáo viên văn hóa; THCS theo phần dạy kiêm TT 100 chia cho từng môn
  // THCS: phần cán bộ quản lý, Tổng phụ trách Đội dạy các nội dung chung (đã ghi rõ môn) không chia cho giáo viên
  const cbqlCua = (d?: DongThucDay) => (cap === 'TIEU_HOC' ? 0 : r1((d?.nguoiDay ?? []).filter((x) => x.cbql).reduce((s, x) => s + x.tiet, 0)))
  const tietChung = bang.filter((d) => laChung(d.ma)).reduce((s, d) => s + Math.max(0, (d.can ?? 0) - cbqlCua(d)), 0)
  const monRieng = bang.filter((d) => d.loai === 'MON' && !laChung(d.ma) && d.ma !== CHUA)
  const maMon = [...new Set([...gv100.map((d) => d.key.slice(4)), ...monRieng.map((d) => d.ma)])]
  const trongSo = maMon.map((ma) => {
    const d = cua100(ma)
    if (cap === 'TIEU_HOC') return ma === 'VAN_HOA' ? 1 : 0
    return Math.max(0, (d?.dm ?? 0) - (d?.toiThieu ?? 0))
  })
  const tongTs = trongSo.reduce((a, b) => a + b, 0)
  const tsDung = tongTs > 0 ? trongSo : maMon.map((ma) => cua100(ma)?.dm ?? 0)
  const tongDung = tsDung.reduce((a, b) => a + b, 0)
  const phanChung = (i: number) => (tongDung > 0 ? (tietChung * tsDung[i]) / tongDung : 0)
  // Tiểu học: cán bộ quản lý, Tổng phụ trách Đội dạy trực tiếp đỡ cho giáo viên Văn hóa phần tiết chương trình (phần họ ghi là buổi 2
  // đã trừ khỏi tiết buổi 2 chưa ghi người dạy), nên giáo viên Văn hóa cần dạy bớt tương ứng
  const ngoai = bang.find((d) => d.loai === 'NGOAI_MON')
  const cbqlDo = cap === 'TIEU_HOC' && ngoai ? r1(Math.max(0, (ngoai.thucDay ?? 0) - (ngoai.can ?? 0))) : 0

  const maBiet = new Set(t.kq99.mon.map((m) => m.ma).filter((ma) => ma !== CHUA))
  const chuaKhai = new Set(t.kq99.nguoi.filter((n) => n.vaiTro === 'GV' && n.tietDay == null).map((n) => (n.mon && maBiet.has(n.mon) ? n.mon : CHUA)))
  const tenChung = cap === 'TIEU_HOC' ? 'buổi 2 chưa ghi người dạy' : 'Giáo dục địa phương, HĐTN-HN'

  const dong = maMon.map((ma, i): DongDoiChieu => {
    const d100: DongTt100 | undefined = cua100(ma)
    const m = t.kq99.mon.find((x) => x.ma === ma)
    const b = bang.find((x) => x.ma === ma)
    const chung = r1(phanChung(i))
    // THCS: cán bộ quản lý, Tổng phụ trách Đội dạy môn nào (đã ghi rõ môn) thì giáo viên của môn đó dạy bớt tương ứng
    const cbqlMon = cbqlCua(b)
    const tru = Math.min(ma === 'VAN_HOA' ? cbqlDo : cbqlMon, r1((b?.can ?? 0) + chung))
    const tietCan = r1((b?.can ?? 0) + chung - tru)
    const giam = m?.giam ?? 0
    const cm = d100?.cm ?? m?.soNguoi ?? 0
    const dm = d100?.dm ?? 0
    const can = r1((tietCan + giam) / tiet)
    const cl100 = r1(cm - dm), cl99 = r1(cm - can), lech = r1(can - dm)
    let muc: MucDoiChieu
    let nhanXet: string
    const nghich = (cl100 >= NGUONG && cl99 <= -NGUONG) || (cl100 <= -NGUONG && cl99 >= NGUONG)
    if (!cm && !dm && !tietCan) {
      muc = 'KHONG'; nhanXet = ''
    } else if (chuaKhai.has(ma)) {
      muc = 'CHUA_DU'; nhanXet = 'Còn giáo viên của môn chưa khai tiết dạy (TT 99) nên tiết giảm chưa đủ - chưa kết luận'
    } else if (nghich) {
      muc = 'LECH'
      nhanXet = `TT 100 ${thuaThieu(cl100)} người nhưng theo tiết cần dạy ${thuaThieu(cl99)} người (lệch ${so(lech)} người): rà lại môn dạy ghi trong hồ sơ, tiết giảm và số lớp trước khi kết luận`
    } else {
      muc = Math.abs(lech) < NGUONG_LECH ? 'KHOP' : 'CHENH'
      const ca = Math.abs(cl100) < NGUONG && Math.abs(cl99) < NGUONG
      nhanXet = ca ? 'Hai thông tư cùng kết quả: đủ giáo viên'
        : `TT 100 ${thuaThieu(cl100)} người, theo tiết cần dạy ${thuaThieu(cl99)} người`
    }
    // Chốt: chỉ khi hai thông tư cùng chiều, lấy mức nhỏ hơn
    let chot = 0
    if (muc === 'KHOP' || muc === 'CHENH') {
      if (cl100 > 0 && cl99 > 0) chot = Math.min(cl100, cl99)
      else if (cl100 < 0 && cl99 < 0) chot = Math.max(cl100, cl99)
      if (Math.abs(chot) < NGUONG) chot = 0
      if (chot) nhanXet += `: chốt ${chot > 0 ? 'thừa' : 'thiếu'} ${so(chot)} người`
      else if (muc === 'CHENH') nhanXet += ': một thông tư cho kết quả đủ - chưa đủ căn cứ kết luận thừa, thiếu'
    }
    if (chung) nhanXet += `${nhanXet ? '. ' : ''}Tiết cần dạy gồm ${so(chung)} tiết ${tenChung} chia về môn`
    if (tru) nhanXet += `${nhanXet ? '. ' : ''}Đã trừ ${so(tru)} tiết cán bộ quản lý, Tổng phụ trách Đội dạy trực tiếp`
    if (b && (b.muc === 'THIEU' || b.muc === 'KIEM_TRA')) nhanXet += `${nhanXet ? '. ' : ''}Phân công hiện nay: ${b.ketQua}`
    if (m?.nghiTs) nhanXet += `${nhanXet ? '. ' : ''}${m.nghiTs} người nghỉ thai sản, ${m.chuaThay > 0.05 ? `còn ${so(m.chuaThay)} tiết/tuần chưa có người dạy (thiếu tạm thời)` : 'đã bố trí đủ người dạy thay'}`
    return {
      key: ma, ten: d100 ? tenSach(d100.ten) : (m?.ten ?? ma), cm, dm, tietCan, giam, can, cl100, cl99, lech,
      thua: chot > 0 ? r1(chot) : 0, thieu: chot < 0 ? r1(-chot) : 0, tamThieu: m?.chuaThay ?? 0, muc, nhanXet, huong: [],
    }
  })
  const chua = t.kq99.mon.find((m) => m.ma === CHUA && m.soNguoi)
  if (chua) {
    dong.push({
      key: CHUA, ten: chua.ten, cm: chua.soNguoi, dm: 0, tietCan: 0, giam: chua.giam, can: 0, cl100: chua.soNguoi, cl99: chua.soNguoi, lech: 0, thua: 0, thieu: 0, tamThieu: 0,
      muc: 'LECH', nhanXet: `${chua.soNguoi} giáo viên chưa ghi môn dạy trong hồ sơ nên chưa tính vào môn nào`, huong: [],
    })
  }
  return dong.filter((d) => d.muc !== 'KHONG' || d.cm || d.dm)
}

const demCua = (ds: DongDoiChieu[]): DemMuc => { const d = demRong(); for (const x of ds) d[x.muc]++; return d }

/** Đối chiếu các trường cùng cấp và gợi ý hướng xử lý (điều động, dạy liên trường, hợp đồng) trên số đã chốt */
export function doiChieuCap(cap: CapPhoThong, ds: TruongVao[]): CapDoiChieu {
  const tiet = TIET_TT99[cap]
  const truong = ds.map((t): TruongDoiChieu => {
    const dong = dongCuaTruong(t, cap, tiet)
    return { id: t.id, ten: t.ten, guiTt100: t.guiTt100, guiTt99: t.guiTt99, dong, tong: congSo(dong), dem: demCua(dong) }
  })
  // Điều tiết giữa các trường chỉ trên phần thừa, thiếu đã chốt (hai thông tư cùng chiều)
  const dieuTiet = phuongAnDieuTiet(cap, truong.map((t) => ({
    ten: t.ten,
    kq: {
      tong: { dm: 0, cm: 0, cl: 0, dmCu: 0, cmNgoai: 0, cmToanTruong: 0, cmVC: 0, cmHD: 0 }, ghiChu: [],
      dong: t.dong.map((d): DongTt100 => ({ key: `GV__${d.key}`, cha: 'GV', nhom: 'GIAO_VIEN', ten: d.ten, dm: d.dm, cm: d.cm, cl: d.thua - d.thieu, dmCu: null, canCu: '' })),
    },
  })))
  for (const t of truong) {
    for (const d of t.dong) {
      if (d.muc === 'LECH') d.huong = ['Rà lại môn dạy ghi trong hồ sơ, tiết giảm và bảng phân công; kết luận sau khi hai thông tư cùng chiều']
      else if (d.muc === 'CHUA_DU') d.huong = ['Chờ trường khai đủ tiết dạy theo TT 99']
      else if (d.muc !== 'KHONG') {
        const vt = dieuTiet.viTri.find((v) => v.key === `GV__${d.key}`)
        const h: string[] = []
        for (const b of vt?.buoc ?? []) {
          const di = b.tu === t.ten
          if (!di && b.den !== t.ten) continue
          const kia = di ? b.den : b.tu
          const luong = b.hinhThuc === 'DIEU_DONG' ? `${b.so} người` : `${b.tiet} tiết/tuần`
          const viec = b.hinhThuc === 'DIEU_DONG' ? 'điều động, biệt phái' : 'dạy liên trường'
          h.push(di ? `${b.hinhThuc === 'DIEU_DONG' ? 'Điều động, biệt phái' : 'Cử dạy liên trường'} ${luong} đến ${kia}` : `Nhận ${viec} ${luong} từ ${kia}`)
        }
        const thieu = vt?.conThieu.find((x) => x.ten === t.ten)
        if (thieu) h.push(`Còn thiếu ${so(thieu.so)} người sau điều tiết: hợp đồng ${Math.round(thieu.so)} người (NĐ 235/2026, NĐ 406/2026)`)
        const thua = vt?.conThua.find((x) => x.ten === t.ten)
        if (thua) h.push(`Còn thừa ${so(thua.so)} người sau điều tiết: bố trí dạy môn khác phù hợp, kiêm nhiệm hoặc bồi dưỡng dạy môn thiếu`)
        if (!h.length) h.push(d.thua || d.thieu ? 'Cân đối trong trường' : 'Giữ nguyên')
        d.huong = h
      }
      if (d.tamThieu > 0.05) d.huong = [...d.huong, `Thiếu tạm thời ${so(d.tamThieu)} tiết/tuần do nghỉ thai sản: cử dạy liên trường hoặc hợp đồng theo thời gian nghỉ`]
    }
  }
  return { cap, tiet, truong, tong: congSo(truong.map((t) => t.tong)), dem: congDem(truong.map((t) => t.dem)) }
}
