// Biểu in A4 (ngang) tổng hợp rà soát hai thông tư theo Công văn 8740/SGDĐT-TCCB, tính bằng người:
// trang "Tổng hợp": tổng chung toàn phường, từng cấp, từng trường; mỗi cấp phổ thông một trang chi tiết từng trường, từng môn.
import { type O, type TrangA4, type VungGop, ganDongTong, xuatExcelA4 } from './excelA4'
import { dauVanBan, khoiKy } from './bieuTt100Excel'
import { type CapDoiChieu, type SoDoiChieu, TEN_MUC_DOI_CHIEU, congDem, congSo } from './doiChieuHaiThongTu'

/** Tình trạng gửi của trường: id trường → chữ */
export type GuiCua = (id: string) => string

const NEN_TONG = 'FFEEF4FD'
const NEN_CAP = 'FFE2E8F0'
const NEN_TRUONG = 'FFF5F5F5'
const DO = 'FFC00000'
const XANH = 'FF1D4ED8'
const CAM = 'FFB45309'
const g = (a: number, b: number, c: number, d: number): VungGop => ({ r1: a, c1: b, r2: c, c2: d })
const LA_MA = ['I', 'II', 'III', 'IV']
const TIEU_DE = 'TỔNG HỢP THỪA, THIẾU GIÁO VIÊN QUA RÀ SOÁT THÔNG TƯ 100/2026/TT-BGDĐT VÀ THÔNG TƯ 99/2026/TT-BGDĐT'

/** Tô màu: cột thừa thiếu (đỏ thừa, xanh thiếu), cột độ lệch từ 01 người (cam) */
function toMau(dong: O[][], mauChu: Record<string, string>, r: number, cotTt: number[], cotLech: number) {
  for (const c of cotTt) { const v = dong[r][c]; if (typeof v === 'number' && Math.abs(v) >= 0.05) mauChu[`${r}:${c}`] = v > 0 ? DO : XANH }
  const v = dong[r][cotLech]
  if (typeof v === 'number' && Math.abs(v) >= 1) mauChu[`${r}:${cotLech}`] = CAM
}

const GHI_CHU_CHUNG = (tiet: string) => [
  `Ghi chú: (1) giáo viên hiện có theo hồ sơ, kể cả người nghỉ thai sản; (2) định mức giáo viên của môn theo Thông tư 100; (3) giáo viên cần để dạy hết số tiết theo số lớp = (tiết cần dạy + tiết giảm chủ nhiệm, kiêm nhiệm, nuôi con nhỏ, quy đổi) ÷ định mức tiết (${tiet}).`,
  'Độ lệch (3) - (2): dương là theo tiết thực tế cần nhiều giáo viên hơn định mức Thông tư 100. Khớp: hai thông tư chênh dưới 01 người, không ngược chiều; khác mức: không ngược chiều nhưng chênh từ 01 người; ngược chiều: một thông tư thừa, một thông tư thiếu - rà lại trước khi kết luận.',
  'Kết luận chốt: khi hai thông tư cùng chiều lấy mức nhỏ hơn, từ 0,5 người; thừa, thiếu tính riêng từng môn, không bù trừ. Thiếu tạm thời: tiết/tuần của người nghỉ thai sản chưa có người dạy, không tính vào thừa, thiếu.',
]

function trangTongHop(caps: (CapDoiChieu & { tenCap: string })[], guiCua: GuiCua, namHoc: string, truongPhong: string | undefined, nam: number): TrangA4 {
  const td: O[] = ['STT', 'Trường', 'Giáo viên hiện có (1)', 'Cần theo TT 100 (2)', 'Thừa (+) / thiếu (-) theo TT 100 (1) - (2)', 'Cần theo TT 99 (3)', 'Thừa (+) / thiếu (-) theo TT 99 (1) - (3)', 'Độ lệch hai thông tư (3) - (2)', 'Chốt thừa (người)', 'Chốt thiếu (người)', 'Thiếu tạm thời (tiết/tuần)', 'Môn khớp', 'Môn khác mức', 'Môn ngược chiều', 'Môn chưa đủ số liệu', 'Tình trạng gửi']
  const N = td.length
  const dau = dauVanBan(N, 8, TIEU_DE, `Các trường tiểu học, THCS - năm học ${namHoc} (Công văn 8740/SGDĐT-TCCB ngày 15/12/2026)`)
  const hang = (stt: O, ten: string, s: SoDoiChieu, dem: Record<string, number>, gui: O): O[] =>
    [stt, ten, s.cm, s.dm, s.cl100, s.can, s.cl99, s.lech, s.thua || null, s.thieu || null, s.tamThieu || null, dem.KHOP || null, dem.CHENH || null, dem.LECH || null, dem.CHUA_DU || null, gui]
  const dong: O[][] = [...dau.dong, td]
  const bd = dau.dong.length
  const rTong = dong.length
  dong.push(hang(null, 'CỘNG TOÀN PHƯỜNG', congSo(caps.map((c) => c.tong)), congDem(caps.map((c) => c.dem)), null))
  const rCap: number[] = []
  const cotCong = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]
  caps.forEach((c, k) => {
    const r = dong.length
    rCap.push(r)
    dong.push(hang(LA_MA[k], `${c.tenCap.toUpperCase()} (${c.truong.length} trường, định mức ${c.tiet} tiết/tuần)`, c.tong, c.dem, null))
    c.truong.forEach((t, i) => dong.push(hang(i + 1, t.ten, t.tong, t.dem, guiCua(t.id))))
    ganDongTong(dong, r, c.truong.map((_, i) => r + 1 + i), cotCong)
  })
  if (rCap.length) ganDongTong(dong, rTong, rCap, cotCong)
  const rHet = dong.length - 1
  const mauChu: Record<string, string> = {}
  for (let r = rTong; r <= rHet; r++) toMau(dong, mauChu, r, [4, 6], 7)
  const ghiChu = GHI_CHU_CHUNG(caps.map((c) => `${c.tenCap.toLowerCase()} ${c.tiet} tiết`).join(', '))
  const rGhiChu = dong.length
  ghiChu.forEach((x) => dong.push([x]))
  const ky = khoiKy(N, dong.length, 9, truongPhong, nam)
  dong.push(...ky.dong)
  const nen: Record<number, string> = { [rTong]: NEN_TONG }
  rCap.forEach((r) => { nen[r] = NEN_CAP })
  return {
    ten: 'Tổng hợp', dong,
    gop: [...dau.gop, ...ghiChu.map((_, k) => g(rGhiChu + k, 0, rGhiChu + k, N - 1)), ...ky.gop],
    rongCot: [5, 28, 8, 8, 10, 8, 10, 9, 7, 7, 8, 6, 8, 8, 8, 13],
    bang: [{ tu: bd, den: rHet, soDongTieuDe: 1, soCot: N }],
    tieuDe: [0, 1, 3, 4], dam: [rTong, ...rCap, ...ky.dam], nghieng: [...ky.nghieng, ...ghiChu.map((_, k) => rGhiChu + k)], giua: ky.giua,
    cotGiua: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], nen, mauChu, soLe: 1, huong: 'ngang', coChu: 10,
  }
}

function trangCap(c: CapDoiChieu, tenCap: string, guiCua: GuiCua, namHoc: string, truongPhong: string | undefined, nam: number, coHuong: boolean): TrangA4 {
  const td: O[] = ['STT', 'Trường, môn', 'Giáo viên hiện có (1)', 'Cần theo TT 100 (2)', 'Thừa (+) / thiếu (-) theo TT 100', 'Tiết cần dạy (A)', 'Tiết giảm (G)', `Cần theo TT 99 (3) = (A + G) ÷ ${c.tiet}`, 'Thừa (+) / thiếu (-) theo TT 99', 'Độ lệch (3) - (2)', 'Chốt thừa', 'Chốt thiếu', 'Thiếu tạm thời (tiết)', 'Đối chiếu', 'Nhận xét', ...(coHuong ? ['Hướng xử lý'] : [])]
  const N = td.length
  const cPhai = coHuong ? 9 : 8
  const dau = dauVanBan(N, cPhai, 'CHI TIẾT THỪA, THIẾU GIÁO VIÊN THEO TỪNG MÔN QUA RÀ SOÁT THÔNG TƯ 100/2026/TT-BGDĐT VÀ THÔNG TƯ 99/2026/TT-BGDĐT', `${tenCap} - năm học ${namHoc} (định mức ${c.tiet} tiết/tuần)`)
  const soO = (s: SoDoiChieu): O[] => [s.cm, s.dm, s.cl100, s.tietCan || null, s.giam || null, s.can, s.cl99, s.lech, s.thua || null, s.thieu || null, s.tamThieu || null]
  const duoi = (...v: O[]): O[] => (coHuong ? v : v.slice(0, 1))
  const dong: O[][] = [...dau.dong, td]
  const bd = dau.dong.length
  const rTong = dong.length
  const dem = (d: Record<string, number>) => [d.LECH ? `${d.LECH} môn ngược chiều` : '', d.CHENH ? `${d.CHENH} môn khác mức` : '', d.CHUA_DU ? `${d.CHUA_DU} môn chưa đủ số liệu` : ''].filter(Boolean).join('; ') || 'Khớp'
  dong.push([null, `CỘNG ${tenCap.toUpperCase()}`, ...soO(c.tong), dem(c.dem), ...duoi(null, null)])
  const rTruong: number[] = []
  const mauChu: Record<string, string> = {}
  const cotCong = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
  c.truong.forEach((t, i) => {
    const r = dong.length
    rTruong.push(r)
    const gui = guiCua(t.id)
    dong.push([i + 1, t.ten, ...soO(t.tong), dem(t.dem), ...duoi(gui || null, null)])
    t.dong.forEach((d) => {
      dong.push([null, `- ${d.ten}`, ...soO(d), TEN_MUC_DOI_CHIEU[d.muc].ten, ...duoi(d.nhanXet || null, d.huong.join('; ') || null)])
      if (d.muc === 'LECH') mauChu[`${dong.length - 1}:13`] = DO
      toMau(dong, mauChu, dong.length - 1, [4, 8], 9)
    })
    if (t.dong.length) ganDongTong(dong, r, t.dong.map((_, k) => r + 1 + k), cotCong)
    toMau(dong, mauChu, r, [4, 8], 9)
  })
  if (rTruong.length) ganDongTong(dong, rTong, rTruong, cotCong)
  toMau(dong, mauChu, rTong, [4, 8], 9)
  const rHet = dong.length - 1
  const ghiChu = [
    ...GHI_CHU_CHUNG(`${c.tiet} tiết`),
    `Tiết cần dạy (A) gồm tiết chương trình theo số lớp${c.cap === 'TIEU_HOC' ? ' và tiết buổi 2 (phần chưa ghi người dạy tính vào Văn hóa, như định mức Thông tư 100)' : ', Giáo dục địa phương, Hoạt động trải nghiệm, hướng nghiệp chia về các môn theo phần dạy kiêm Thông tư 100 đã chia'}; không gồm phần cán bộ quản lý, Tổng phụ trách Đội dạy.`,
    ...(coHuong ? ['Hướng xử lý là gợi ý số học theo mục 3c Công văn 8740/SGDĐT-TCCB (điều động, biệt phái, dạy liên trường; còn thiếu thì hợp đồng), chỉ tính trên số đã chốt; người cụ thể do Phòng và các trường xem xét.'] : []),
  ]
  const rGhiChu = dong.length
  ghiChu.forEach((x) => dong.push([x]))
  const ky = khoiKy(N, dong.length, cPhai, truongPhong, nam)
  dong.push(...ky.dong)
  const nen: Record<number, string> = { [rTong]: NEN_TONG }
  rTruong.forEach((r) => { nen[r] = NEN_TRUONG })
  return {
    ten: tenCap, dong,
    gop: [...dau.gop, ...ghiChu.map((_, k) => g(rGhiChu + k, 0, rGhiChu + k, N - 1)), ...ky.gop],
    rongCot: coHuong ? [4, 20, 7, 7, 8, 7, 6, 9, 8, 7, 6, 6, 7, 10, 30, 26] : [5, 24, 8, 8, 9, 8, 7, 10, 9, 8, 7, 7, 8, 11, 40],
    bang: [{ tu: bd, den: rHet, soDongTieuDe: 1, soCot: N }],
    tieuDe: [0, 1, 3, 4], dam: [rTong, ...rTruong, ...ky.dam], nghieng: [...ky.nghieng, ...ghiChu.map((_, k) => rGhiChu + k)], giua: ky.giua,
    cotGiua: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], nen, mauChu, soLe: 1, huong: 'ngang', coChu: coHuong ? 9 : 10,
  }
}

/** `coTongHop`: có trang tổng hợp toàn phường; `coHuong`: có cột Hướng xử lý - chỉ dành cho Phòng Văn hóa - Xã hội */
export function xuatExcelTongHopRaSoat(caps: (CapDoiChieu & { tenCap: string })[], guiCua: GuiCua, namHoc: string, truongPhong: string | undefined, coTongHop: boolean, coHuong: boolean) {
  const nam = new Date().getFullYear()
  return xuatExcelA4(`Tong-hop-ra-soat-TT99-TT100-${namHoc}`, [
    ...(coTongHop ? [trangTongHop(caps, guiCua, namHoc, truongPhong, nam)] : []),
    ...caps.map((c) => trangCap(c, c.tenCap, guiCua, namHoc, truongPhong, nam, coHuong)),
  ])
}
