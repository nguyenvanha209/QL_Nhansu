// Biểu in A4 (ngang) tổng hợp rà soát hai thông tư theo Công văn 8740/SGDĐT-TCCB:
// trang "Tổng hợp" mỗi trường một dòng (TT 100 và TT 99), mỗi cấp phổ thông một trang đối chiếu theo từng môn.
import { type O, type TrangA4, type VungGop, ganDongTong, xuatExcelA4 } from './excelA4'
import { dauVanBan, khoiKy } from './bieuTt100Excel'
import { type CapDoiChieu, type SoDoiChieu, TEN_MUC_DOI_CHIEU } from './doiChieuHaiThongTu'

export interface TruongTongHopIn {
  ten: string
  tenCap: string
  /** TT 100: định mức, có mặt, thừa (+) / thiếu (-) của các vị trí có định mức */
  dm: number
  cm: number
  cl: number
  guiTt100: string
  /** TT 99 (trường phổ thông); mầm non để trống */
  tt99?: { soNguoi: number; soThieu: number; tietThieu: number; soVuot: number; tietVuot: number; gui: string; soKhop: number; soLech: number; soChuaDu: number }
}

const NEN_TONG = 'FFEEF4FD'
const NEN_TRUONG = 'FFF5F5F5'
const DO = 'FFC00000'
const XANH = 'FF1D4ED8'
const g = (a: number, b: number, c: number, d: number): VungGop => ({ r1: a, c1: b, r2: c, c2: d })
const congCot = (than: O[][], c: number) => Math.round(than.reduce((s, d) => s + (typeof d[c] === 'number' ? (d[c] as number) : 0), 0) * 1000) / 1000
const TIEU_DE = 'TỔNG HỢP RÀ SOÁT ĐỊNH MỨC SỐ LƯỢNG NGƯỜI LÀM VIỆC (THÔNG TƯ 100/2026/TT-BGDĐT) VÀ CHẾ ĐỘ LÀM VIỆC (THÔNG TƯ 99/2026/TT-BGDĐT)'

function trangTongHop(ds: TruongTongHopIn[], namHoc: string, truongPhong: string | undefined, nam: number): TrangA4 {
  const td: O[] = ['STT', 'Trường', 'Định mức TT 100', 'Có mặt', 'Thừa (+) / thiếu (-)', 'Xác nhận TT 100', 'Số CBQL, giáo viên', 'Chưa đủ định mức (người)', 'Số tiết chưa đủ', 'Dạy vượt (người)', 'Số tiết vượt', 'Bản khai TT 99', 'Môn khớp', 'Môn lệch', 'Môn chưa đủ số liệu']
  const N = td.length
  const dau = dauVanBan(N, 8, TIEU_DE, `Các trường mầm non, tiểu học, THCS - năm học ${namHoc} (Công văn 8740/SGDĐT-TCCB ngày 15/12/2026)`)
  const than = ds.map((t, i): O[] => [
    i + 1, t.ten, t.dm, t.cm, t.cl, t.guiTt100,
    ...(t.tt99 ? [t.tt99.soNguoi, t.tt99.soThieu, t.tt99.tietThieu, t.tt99.soVuot, t.tt99.tietVuot, t.tt99.gui, t.tt99.soKhop, t.tt99.soLech, t.tt99.soChuaDu] : [null, null, null, null, null, 'Không thuộc TT 99', null, null, null]),
  ])
  const cotSo = [2, 3, 4, 6, 7, 8, 9, 10, 12, 13, 14]
  const tong: O[] = Array(N).fill(null)
  tong[1] = 'CỘNG'
  cotSo.forEach((c) => { tong[c] = congCot(than, c) })
  const dong: O[][] = [...dau.dong, td, tong, ...than]
  const bd = dau.dong.length
  const rTong = bd + 1
  if (than.length) ganDongTong(dong, rTong, than.map((_, i) => rTong + 1 + i), cotSo)
  const rHet = dong.length - 1
  const mauChu: Record<string, string> = {}
  for (let r = rTong; r <= rHet; r++) { const v = dong[r][4]; if (typeof v === 'number' && Math.abs(v) >= 0.05) mauChu[`${r}:4`] = v > 0 ? DO : XANH }
  const ghiChu = [
    'Ghi chú: Cột 3 - 5 theo Thông tư 100 (các vị trí có định mức, tính bằng người); cột 7 - 11 theo Thông tư 99 (số tiết trung bình trong 01 tuần), chỉ áp dụng cho trường tiểu học, THCS.',
    'Môn khớp: kết quả thừa, thiếu theo Thông tư 100 cùng chiều với số tiết thực dạy theo Thông tư 99.',
    'Môn lệch: phải rà lại môn dạy ghi trong hồ sơ và bảng phân công trước khi kết luận (chi tiết ở trang của từng cấp).',
  ]
  const rGhiChu = dong.length
  ghiChu.forEach((x) => dong.push([x]))
  const ky = khoiKy(N, dong.length, 8, truongPhong, nam)
  dong.push(...ky.dong)
  return {
    ten: 'Tổng hợp', dong,
    gop: [...dau.gop, ...ghiChu.map((_, k) => g(rGhiChu + k, 0, rGhiChu + k, N - 1)), ...ky.gop],
    rongCot: [5, 26, 9, 8, 9, 13, 9, 9, 8, 8, 8, 13, 7, 7, 9],
    bang: [{ tu: bd, den: rHet, soDongTieuDe: 1, soCot: N }],
    tieuDe: [0, 1, 3, 4], dam: [rTong, ...ky.dam], nghieng: [...ky.nghieng, ...ghiChu.map((_, k) => rGhiChu + k)], giua: ky.giua,
    cotGiua: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], nen: { [rTong]: NEN_TONG }, mauChu, soLe: 1, huong: 'ngang', coChu: 11,
  }
}

function trangCap(c: CapDoiChieu, tenCap: string, namHoc: string, truongPhong: string | undefined, nam: number, coHuong: boolean): TrangA4 {
  const td: O[] = ['STT', 'Trường, môn', 'Giáo viên cần (TT 100)', 'Có mặt', 'Thừa (+) / thiếu (-) (người)', 'Tiết của môn', 'Tiết phải dạy sau khi trừ giảm', 'Tiết đã phân công', 'Còn dư (+) / dạy vượt (-) (tiết)', 'Quy ra người', 'Thiếu tạm thời do nghỉ thai sản (tiết)', 'Đối chiếu', 'Nhận xét', ...(coHuong ? ['Hướng xử lý'] : [])]
  const N = td.length
  const cPhai = coHuong ? 8 : 7
  const dau = dauVanBan(N, cPhai, 'ĐỐI CHIẾU KẾT QUẢ RÀ SOÁT THÔNG TƯ 100/2026/TT-BGDĐT VÀ THÔNG TƯ 99/2026/TT-BGDĐT THEO TỪNG MÔN', `${tenCap} - năm học ${namHoc} (định mức ${c.tiet} tiết/tuần)`)
  const so = (s: SoDoiChieu): O[] => [s.dm, s.cm, s.cl, s.tietMon || null, s.nangLuc, s.phanCong, s.du, s.duNguoi, s.tamThieu || null]
  const duoi = (...v: O[]): O[] => (coHuong ? v : v.slice(0, 2))
  const dong: O[][] = [...dau.dong, td]
  const bd = dau.dong.length
  const rTong = dong.length
  dong.push([null, `CỘNG ${tenCap.toUpperCase()}`, ...so(c.tong), null, ...duoi(null, null)])
  const rTruong: number[] = []
  const mauChu: Record<string, string> = {}
  const toMau = (r: number) => { for (const cot of [4, 8, 9]) { const v = dong[r][cot]; if (typeof v === 'number' && Math.abs(v) >= 0.05) mauChu[`${r}:${cot}`] = v > 0 ? DO : XANH } }
  /** Cột "Tiết của môn" chỉ cộng khi mọi môn đều có số tiết riêng */
  const cotSum = (s: SoDoiChieu) => (s.tietMon ? [2, 3, 4, 5, 6, 7, 8, 10] : [2, 3, 4, 6, 7, 8, 10])
  c.truong.forEach((t, i) => {
    const r = dong.length
    rTruong.push(r)
    const tinhTrang = [t.guiTt100 ? '' : 'chưa xác nhận TT 100', t.guiTt99 ? '' : 'chưa gửi bản khai TT 99'].filter(Boolean).join(', ')
    dong.push([i + 1, t.ten, ...so(t.tong), t.soLech ? `${t.soLech} môn lệch` : t.soChuaDu ? `${t.soChuaDu} môn chưa đủ số liệu` : 'Khớp', ...duoi(tinhTrang ? `Trường ${tinhTrang}` : null, null)])
    t.dong.forEach((d) => {
      dong.push([null, `- ${d.ten}`, ...so(d), TEN_MUC_DOI_CHIEU[d.muc].ten, ...duoi(d.nhanXet || null, d.huong.join('; ') || null)])
      if (d.muc === 'LECH') mauChu[`${dong.length - 1}:11`] = DO
      toMau(dong.length - 1)
    })
    if (t.dong.length) ganDongTong(dong, r, t.dong.map((_, k) => r + 1 + k), cotSum(t.tong))
    toMau(r)
  })
  if (rTruong.length) ganDongTong(dong, rTong, rTruong, cotSum(c.tong))
  toMau(rTong)
  const rHet = dong.length - 1
  const ghiChu = [
    `Ghi chú: Cột 3 - 5 tính bằng người theo Thông tư 100 (giáo viên cần = tổng tiết của môn ÷ ${c.tiet}); cột 6 - 9 tính bằng tiết/tuần theo bản khai Thông tư 99; cột 10 = cột 9 ÷ ${c.tiet}; cột 11 chỉ thiếu trong thời gian nghỉ thai sản, không tính vào thừa, thiếu.`,
    'Lệch: giáo viên của môn đang dạy nhiều hơn hoặc ít hơn số tiết của môn quá 04 tiết (hoặc 10%), hoặc Thông tư 100 cho kết quả thừa mà thực dạy lại vượt giờ (và ngược lại).',
    'Dòng lệch chưa đưa vào phương án điều tiết; môn chưa khai đủ tiết dạy thì chưa tính dư, vượt.',
    ...(coHuong ? ['Hướng xử lý là gợi ý số học theo mục 3c Công văn 8740/SGDĐT-TCCB (điều động, biệt phái, dạy liên trường; còn thiếu thì hợp đồng); người cụ thể do Phòng và các trường xem xét.'] : []),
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
    rongCot: coHuong ? [4, 23, 8, 7, 8, 7, 8, 8, 8, 7, 8, 10, 29, 32] : [5, 28, 9, 8, 9, 9, 9, 9, 9, 8, 10, 13, 42],
    bang: [{ tu: bd, den: rHet, soDongTieuDe: 1, soCot: N }],
    tieuDe: [0, 1, 3, 4], dam: [rTong, ...rTruong, ...ky.dam], nghieng: [...ky.nghieng, ...ghiChu.map((_, k) => rGhiChu + k)], giua: ky.giua,
    cotGiua: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], nen, mauChu, soLe: 1, huong: 'ngang', coChu: coHuong ? 10 : 11,
  }
}

/** `coHuong`: có cột Hướng xử lý - chỉ dành cho Phòng Văn hóa - Xã hội */
export function xuatExcelTongHopRaSoat(tongHop: TruongTongHopIn[] | undefined, caps: (CapDoiChieu & { tenCap: string })[], namHoc: string, truongPhong: string | undefined, coHuong: boolean) {
  const nam = new Date().getFullYear()
  return xuatExcelA4(`Tong-hop-ra-soat-TT99-TT100-${namHoc}`, [
    ...(tongHop ? [trangTongHop(tongHop, namHoc, truongPhong, nam)] : []),
    ...caps.map((c) => trangCap(c, c.tenCap, namHoc, truongPhong, nam, coHuong)),
  ])
}
