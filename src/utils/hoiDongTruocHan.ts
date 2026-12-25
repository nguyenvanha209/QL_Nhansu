import { type O, type TrangA4, type VungGop, oExcel, xuatExcelA4 } from './excelA4'
import dayjs from 'dayjs'
import { taiDocx, type BangWord, type DoanVan, type OWord } from './vanBanWord'
import { vietHoaDauTu } from './helpers'
import { soGiaoThem } from './nangTruocHan'

/**
 * Hồ sơ trình Hội đồng xét nâng bậc lương trước thời hạn (theo mẫu năm 2025 của Phòng VHXH):
 * - Excel 4 phụ lục: Pl1 Tổng hợp theo đơn vị; Pl2 Danh sách trong định mức (10 người trả lương được 01 người);
 *   Pl3 Danh sách vượt chỉ tiêu đủ điều kiện (dự phòng - xét bổ sung theo số dư); Pl4 Danh sách để lại: chỉ người
 *   không đủ điều kiện (chuyên viên thẩm định Không đồng ý).
 * - Word: Báo cáo của Phòng VHXH trình Hội đồng (thể thức NĐ 30/2020/NĐ-CP).
 */

export type CapTth = 'MAM_NON' | 'TIEU_HOC' | 'THCS'
export const TEN_CAP_TTH: Record<CapTth, string> = { MAM_NON: 'Mầm non', TIEU_HOC: 'Tiểu học', THCS: 'Trung học cơ sở' }
const CAC_CAP: CapTth[] = ['MAM_NON', 'TIEU_HOC', 'THCS']

export interface TruongHoiDong {
  ten: string
  cap: CapTth
  /** Số người trong danh sách trả lương */
  n: number
  /** Số người được tăng thêm trong năm sau khi trường lập hồ sơ (cộng vào số dư chung - Điều 5 QĐ 1720) */
  tangThem?: number
  /** Viên chức trong kỳ xét: tổng số; trong đó đã nâng trước thời hạn trong kỳ; không có thành tích (trường nhập, chưa nhập thì để trống) */
  kyTong: number
  kyDaNang: number
  kyKhong?: number
  daTrinh: boolean
  /** Trạng thái hồ sơ (ghi chú khi chưa trình) */
  ghiChu?: string
  /** Trường đề nghị trong định mức của trường / vượt định mức */
  deNghiTrong: number
  deNghiVuot: number
  /** Phòng VHXH đề xuất: trong định mức (đã trừ người không đồng ý) / bổ sung theo số dư */
  phongTrong: number
  phongBoSung: number
  /** Số người trường đề nghị theo số tháng nâng trước (12, 9, 6) */
  deNghiThang?: Record<number, number>
}

export interface NguoiHoiDong {
  ten: string
  ngaySinh?: string
  chucVu: string
  truong: string
  cap: CapTth
  maNgach: string
  bacCu: number
  heSoCu: number
  /** Mốc hưởng bậc hiện tại (thời gian xét nâng bậc lương lần sau tính từ đây) */
  mocCu?: string
  bacMoi: number
  heSoMoi: number
  /** Thời gian hưởng bậc mới và xét nâng bậc lần sau */
  ngayHieuLuc: string
  thanhTich: string
  soThang?: number
  ghiChu?: string
  /** TRONG: trong định mức của trường; VUOT: vượt chỉ tiêu, đủ điều kiện (dự phòng); LOAI: Phòng không đồng ý */
  nhom: 'TRONG' | 'VUOT' | 'LOAI'
  /** Người vượt chỉ tiêu được đề xuất / Hội đồng duyệt bổ sung theo số dư */
  boSung: boolean
  /** Giao thêm từ chỉ tiêu dư của cấp học hay chỉ tiêu dư chung của khối */
  loaiBoSung?: 'CAP_HOC' | 'PHUONG'
  /** Viên chức quản lý (Chủ tịch UBND phường ký quyết định - Điều 8 QĐ 1720) */
  laQuanLy?: boolean
}

const ngayVn = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso ?? '')
const g = (a: number, b: number, c: number, d: number): VungGop => ({ r1: a, c1: b, r2: c, c2: d })
// In cho Hội đồng: chữ tối thiểu cỡ 12. Tổng độ rộng cột giữ trong khổ A4 ngang (tối đa ~134 đơn vị cột sau lề) để Excel
// không phải thu nhỏ khi in vừa 1 trang ngang - thu nhỏ thì cỡ 12 trên máy in ra chỉ còn 8 - 9
const CO_CHU_HD = 12
const LA_MA = ['I', 'II', 'III']
const NEN_TONG = 'FFDBEAFE'
const NEN_NHOM = 'FFF1F5F9'

function dauVanBan(N: number, cPhai: number, tieuDe: string, phuDe: string) {
  const h = (trai: O, phai: O) => { const r: O[] = Array(N).fill(null); r[0] = trai; r[cPhai] = phai; return r }
  return {
    dong: [h('UBND PHƯỜNG GIA VIÊN', 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM'), h('PHÒNG VĂN HÓA - XÃ HỘI', 'Độc lập - Tự do - Hạnh phúc'), [], [tieuDe], [phuDe], []] as O[][],
    gop: [g(0, 0, 0, cPhai - 1), g(1, 0, 1, cPhai - 1), g(0, cPhai, 0, N - 1), g(1, cPhai, 1, N - 1)],
  }
}

function khoiKy(N: number, rDau: number, cPhai: number, truongPhong: string | undefined, nam: number) {
  const h = (trai: O, phai: O) => { const r: O[] = Array(N).fill(null); r[0] = trai; r[cPhai] = phai; return r }
  const dong: O[][] = [[], h(null, `Gia Viên, ngày     tháng     năm ${nam}`), h('NGƯỜI LẬP BIỂU', 'TRƯỞNG PHÒNG'), [], [], [], [], h(null, vietHoaDauTu(truongPhong) || null)]
  const ky = [1, 2, 7].map((k) => rDau + k)
  return { dong, gop: ky.flatMap((r) => [g(r, 0, r, cPhai - 1), g(r, cPhai, r, N - 1)]), giua: ky, dam: [rDau + 2, rDau + 7], nghieng: [rDau + 1] }
}

// ── Pl1. Tổng hợp theo đơn vị ──
function trangTongHop(nam: number, truongs: TruongHoiDong[], truongPhong?: string): TrangA4 {
  const N = 14
  const dau = dauVanBan(N, 6, 'TỔNG HỢP', `Đề nghị nâng bậc lương trước thời hạn năm ${nam} khối giáo dục`)
  const bd = dau.dong.length
  const td: O[][] = [
    ['STT', 'Đơn vị', 'Danh sách trả lương', 'Định mức nâng lương TTH (10%)', 'Viên chức trong kỳ xét nâng lương TTH', null, null, 'Trường đề nghị', null, null, 'Đề xuất của Phòng VHXH', null, null, 'Ghi chú'],
    [null, null, null, null, 'Tổng số', 'Trong đó đã được nâng lương TTH trong kỳ', 'Trong đó không có thành tích', 'Trong định mức', 'Vượt định mức', 'Tổng', 'Trong định mức', 'Bổ sung theo số dư', 'Tổng', null],
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  ]
  const r0 = bd + td.length
  const than: O[][] = []
  const loai: ('phuong' | 'cap' | 'truong')[] = []
  const dongCap: number[] = []
  const conCua = new Map<number, number[]>()
  than.push([null, 'PHƯỜNG GIA VIÊN']); loai.push('phuong')
  CAC_CAP.forEach((cap, ci) => {
    const ds = truongs.filter((t) => t.cap === cap)
    if (!ds.length) return
    const rc = r0 + than.length
    dongCap.push(rc)
    than.push([LA_MA[ci], TEN_CAP_TTH[cap]]); loai.push('cap')
    const con: number[] = []
    ds.forEach((t, i) => {
      con.push(r0 + than.length)
      than.push([i + 1, t.ten, t.n, null, t.kyTong, t.kyDaNang, t.kyKhong ?? null, t.daTrinh ? t.deNghiTrong : null, t.daTrinh ? t.deNghiVuot : null, null, t.daTrinh ? t.phongTrong : null, t.daTrinh ? t.phongBoSung : null, null, t.daTrinh ? t.ghiChu ?? null : t.ghiChu ?? 'Chưa trình hồ sơ'])
      loai.push('truong')
    })
    conCua.set(rc, con)
  })
  const dong: O[][] = [...dau.dong, ...td, ...than.map((r) => { const x: O[] = Array(N).fill(null); r.forEach((v, i) => { x[i] = v }); return x })]
  const so = (r: number, c: number) => { const v = dong[r][c]; return typeof v === 'number' ? v : v && typeof v === 'object' ? v.kq : 0 }
  const cong = (r: number, c: number, cacDong: number[]) => {
    const kq = cacDong.reduce((s, x) => s + so(x, c), 0)
    dong[r][c] = { f: cacDong.length > 1 && cacDong[cacDong.length - 1] - cacDong[0] === cacDong.length - 1 ? `SUM(${oExcel(cacDong[0], c)}:${oExcel(cacDong[cacDong.length - 1], c)})` : cacDong.map((x) => oExcel(x, c)).join('+'), kq }
  }
  // Cấp = cộng các trường; phường = cộng các cấp; định mức dòng tổng = 10% tổng danh sách trả lương (như mẫu)
  const COT_CONG = [2, 4, 5, 6, 7, 8, 10, 11]
  for (const [rc, con] of conCua) for (const c of COT_CONG) cong(rc, c, con)
  for (const c of COT_CONG) cong(r0, c, dongCap)
  for (let r = r0; r < dong.length; r++) {
    dong[r][3] = { f: `ROUNDDOWN(10%*${oExcel(r, 2)},0)`, kq: Math.floor(so(r, 2) / 10) }
    if (loai[r - r0] !== 'truong' || dong[r][7] != null) {
      dong[r][9] = { f: `${oExcel(r, 7)}+${oExcel(r, 8)}`, kq: so(r, 7) + so(r, 8) }
      dong[r][12] = { f: `${oExcel(r, 10)}+${oExcel(r, 11)}`, kq: so(r, 10) + so(r, 11) }
    }
  }
  const rHet = dong.length - 1
  const ky = khoiKy(N, dong.length, 6, truongPhong, nam)
  dong.push(...ky.dong)
  const rCua = (l: (typeof loai)[number]) => loai.flatMap((x, i) => (x === l ? [r0 + i] : []))
  return {
    ten: 'Pl1. Tổng hợp', dong,
    gop: [...dau.gop, g(bd, 0, bd + 1, 0), g(bd, 1, bd + 1, 1), g(bd, 2, bd + 1, 2), g(bd, 3, bd + 1, 3), g(bd, 4, bd, 6), g(bd, 7, bd, 9), g(bd, 10, bd, 12), g(bd, 13, bd + 1, 13), ...ky.gop],
    rongCot: [5, 24, 10, 11, 8, 12, 11, 9, 9, 7, 9, 10, 7, 13],
    bang: [{ tu: bd, den: rHet, soDongTieuDe: td.length, soCot: N }],
    tieuDe: [0, 1, 3, 4], dam: [...rCua('phuong'), ...rCua('cap'), ...ky.dam], nghieng: [bd + 2, ...ky.nghieng], giua: ky.giua,
    cotGiua: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    nen: Object.fromEntries([...rCua('phuong').map((r) => [r, NEN_TONG]), ...rCua('cap').map((r) => [r, NEN_NHOM])]),
    huong: 'ngang', coChu: CO_CHU_HD,
  }
}

// ── Pl2, Pl3, Pl4: danh sách người ──
interface NhomDs { ten?: string; ds: NguoiHoiDong[]; chiTieuDe?: boolean }
function trangDanhSach(o: { ten: string; tieuDe: string; phuDe: string; nhoms: NhomDs[]; cotX?: string; nam: number; truongPhong?: string; tenTong: string }): TrangA4 {
  const coX = !!o.cotX
  const N = coX ? 16 : 15
  const dau = dauVanBan(N, 6, o.tieuDe, o.phuDe)
  const bd = dau.dong.length
  const td: O[][] = [
    ['STT', 'Họ và tên', 'Ngày sinh', 'Chức vụ, chức danh', 'Đơn vị công tác', 'Lương hiện hưởng', null, null, null, 'Lương được nâng', null, null, 'Cấp độ thành tích', 'Số tháng nâng trước hạn', 'Ghi chú', ...(coX ? [o.cotX!] : [])],
    [null, null, null, null, null, 'Mã ngạch CDNN', 'Bậc', 'Hệ số lương', 'Thời gian hưởng (mốc xét nâng bậc lương lần sau)', 'Bậc', 'Hệ số lương', 'Thời gian hưởng và thời gian xét nâng bậc lương lần sau', null, null, null, ...(coX ? [null] : [])],
  ]
  const tatCa = o.nhoms.flatMap((n) => n.ds)
  const dem = (st: number) => tatCa.filter((x) => x.soThang === st).length
  const x = (v: Record<number, O>): O[] => { const r: O[] = Array(N).fill(null); for (const [k, val] of Object.entries(v)) r[Number(k)] = val; return r }
  const than: O[][] = []
  const loai: ('tong' | 'nhom' | 'nguoi')[] = []
  // Dòng tổng đứng ngay dưới tiêu đề cột (nguyên tắc chung)
  than.push(x({ 1: `${o.tenTong}: ${tatCa.length} người (nâng trước 12 tháng: ${dem(12)}; 09 tháng: ${dem(9)}; 06 tháng: ${dem(6)})`, ...(coX ? { 15: tatCa.filter((p) => p.boSung).length || null } : {}) })); loai.push('tong')
  o.nhoms.forEach((nh) => {
    if (!nh.ds.length && !nh.chiTieuDe) return
    if (nh.ten) { than.push(x({ 0: nh.ten.split('|')[0], 1: nh.ten.split('|')[1] ?? null })); loai.push('nhom') }
    nh.ds.forEach((p, i) => {
      than.push(x({ 0: i + 1, 1: vietHoaDauTu(p.ten), 2: ngayVn(p.ngaySinh), 3: p.chucVu, 4: p.truong, 5: p.maNgach, 6: p.bacCu, 7: Number(p.heSoCu), 8: ngayVn(p.mocCu), 9: p.bacMoi, 10: Number(p.heSoMoi), 11: ngayVn(p.ngayHieuLuc), 12: p.thanhTich, 13: p.soThang ?? null, 14: p.ghiChu ?? null, ...(coX ? { 15: p.boSung ? 'x' : null } : {}) }))
      loai.push('nguoi')
    })
  })
  const dong: O[][] = [...dau.dong, ...td, ...than]
  const r0 = bd + td.length
  const rHet = dong.length - 1
  const ky = khoiKy(N, dong.length, 9, o.truongPhong, o.nam)
  dong.push(...ky.dong)
  const rCua = (l: (typeof loai)[number]) => loai.flatMap((v, i) => (v === l ? [r0 + i] : []))
  const dinhDangO: Record<string, string> = {}
  for (const r of rCua('nguoi')) { dinhDangO[`${r}:7`] = '0.00'; dinhDangO[`${r}:10`] = '0.00' }
  return {
    ten: o.ten, dong,
    gop: [...dau.gop, ...[0, 1, 2, 3, 4, 12, 13, 14, ...(coX ? [15] : [])].map((c) => g(bd, c, bd + 1, c)), g(bd, 5, bd, 8), g(bd, 9, bd, 11),
      g(r0, 1, r0, 14), ...rCua('nhom').map((r) => g(r, 1, r, N - 1)), ...ky.gop],
    // Pl3 thêm cột bổ sung: thu hẹp họ tên, chức vụ để tổng độ rộng vẫn trong khổ giấy
    rongCot: [5, coX ? 13 : 14, 11, coX ? 8 : 9, 10, 11, 5, 6, 11, 5, 6, 11, ...(coX ? [14, 6, 6, 5] : [17, 6, 7])],
    bang: [{ tu: bd, den: rHet, soDongTieuDe: td.length, soCot: N }],
    tieuDe: [0, 1, 3, 4], dam: [...rCua('tong'), ...rCua('nhom'), ...ky.dam], nghieng: ky.nghieng, giua: ky.giua,
    cotGiua: [0, 2, 5, 6, 7, 8, 9, 10, 11, 13, ...(coX ? [15] : [])],
    nen: Object.fromEntries([...rCua('tong').map((r) => [r, NEN_TONG]), ...rCua('nhom').map((r) => [r, NEN_NHOM])]),
    dinhDangO, huong: 'ngang', coChu: CO_CHU_HD,
  }
}

const theoCap = (ds: NguoiHoiDong[], dem = true): NhomDs[] => CAC_CAP.map((cap, i) => {
  const d = ds.filter((p) => p.cap === cap)
  return { ten: `${LA_MA[i]}.|Cấp ${TEN_CAP_TTH[cap].toLowerCase().replace('trung học cơ sở', 'THCS')}${dem ? ` (${d.length} người)` : ''}`, ds: d }
})

/** Tách người theo phụ lục */
export function phanLoaiHoiDong(nguois: NguoiHoiDong[]) {
  return {
    trong: nguois.filter((p) => p.nhom === 'TRONG'),
    vuot: nguois.filter((p) => p.nhom === 'VUOT'),
    khongDuDk: nguois.filter((p) => p.nhom === 'LOAI'),
    deLaiVuot: nguois.filter((p) => p.nhom === 'VUOT' && !p.boSung),
  }
}

export async function xuatExcelHoiDong(nam: number, truongs: TruongHoiDong[], nguois: NguoiHoiDong[], truongPhong?: string) {
  const p = phanLoaiHoiDong(nguois)
  await xuatExcelA4(`Ho-so-Hoi-dong-nang-luong-TTH-${nam}.xlsx`, [
    trangTongHop(nam, truongs, truongPhong),
    trangDanhSach({ ten: 'Pl2. DS theo định mức', tieuDe: 'TỔNG HỢP DANH SÁCH VIÊN CHỨC ĐƠN VỊ SỰ NGHIỆP GIÁO DỤC ĐỀ NGHỊ NÂNG BẬC LƯƠNG TRƯỚC THỜI HẠN', phuDe: `Năm ${nam} - theo định mức (10 người trong danh sách trả lương được 01 người)`, nhoms: theoCap(p.trong), nam, truongPhong, tenTong: 'Tổng số đề nghị theo định mức' }),
    trangDanhSach({ ten: 'Pl3. DS vượt chỉ tiêu', tieuDe: 'TỔNG HỢP DANH SÁCH VIÊN CHỨC ĐỦ ĐIỀU KIỆN - DỰ PHÒNG CHỈ TIÊU XÉT BỔ SUNG THEO SỐ DƯ', phuDe: `Nâng bậc lương trước thời hạn năm ${nam} (vượt định mức của trường, xếp theo thứ tự ưu tiên)`, nhoms: theoCap(p.vuot), cotX: 'Bổ sung theo số dư', nam, truongPhong, tenTong: 'Tổng số đủ điều kiện vượt chỉ tiêu' }),
    trangDanhSach({ ten: 'Pl4. DS để lại', tieuDe: 'TỔNG HỢP DANH SÁCH VIÊN CHỨC ĐƠN VỊ SỰ NGHIỆP GIÁO DỤC KHÔNG ĐỦ ĐIỀU KIỆN NÂNG BẬC LƯƠNG TRƯỚC THỜI HẠN', phuDe: `Năm ${nam} (Phòng Văn hóa - Xã hội thẩm định không đồng ý)`, nhoms: theoCap(p.khongDuDk), nam, truongPhong, tenTong: 'Tổng số không đủ điều kiện' }),
  ])
}

/** Thông tin văn bản Phòng nhập khi xuất báo cáo (thay đổi theo năm) */
export interface TuyChonBaoCaoHoiDong {
  /** VD "Quyết định số 3002/QĐ-UBND ngày 07/12/2026 của Chủ tịch UBND phường" */
  qdHoiDong?: string
  /** VD "Công văn số 476/PVHXH ngày 27/11/2026" */
  cvHuongDan?: string
  /** Ngày bắt đầu công khai danh sách (ISO) - tính ngày kết thúc 15 ngày làm việc */
  ngayCongKhai?: string
}

// Ngày nghỉ lễ dương lịch cố định (Tết Nguyên đán thay đổi theo năm - không tự trừ)
const LE_CO_DINH: Record<string, string> = { '01-01': 'Tết Dương lịch', '04-30': 'Ngày Chiến thắng', '05-01': 'Quốc tế Lao động', '09-02': 'Quốc khánh' }
/** Ngày cuối của n ngày làm việc tính cả ngày bắt đầu; trả kèm các ngày lễ đã bỏ qua */
export function cuoiNgayLamViec(batDau: string, n: number): { cuoi: string; le: string[] } {
  let d = dayjs(batDau)
  let dem = 0
  const le: string[] = []
  for (;;) {
    const thu = d.day()
    const tenLe = LE_CO_DINH[d.format('MM-DD')]
    if (thu !== 0 && thu !== 6) {
      if (tenLe) le.push(tenLe)
      else if (++dem === n) return { cuoi: d.format('YYYY-MM-DD'), le }
    }
    d = d.add(1, 'day')
  }
}

const p2 = (n: number) => (n >= 0 && n < 10 ? `0${n}` : String(n))
const tenCapNgan = (c: CapTth) => TEN_CAP_TTH[c].replace('Trung học cơ sở', 'THCS')

/**
 * Báo cáo kết quả thẩm định, đề xuất của Phòng VHXH trình Hội đồng nâng bậc lương trước thời hạn
 * (theo báo cáo chính thức ngày 22/12/2026). Phần giao thêm chỉ tiêu theo điểm c khoản 1 Điều 3 TT 08/2013/TT-BNV
 * và Điều 5 QĐ 1720/QĐ-UBND: chỉ tiêu mỗi trường tính riêng; chỉ số dư dưới 10 người (và số người tăng thêm trong năm) được
 * tổng hợp chung để giao thêm, chỉ tiêu trường chưa dùng không chuyển cho trường khác (soGiaoThem, phanBoGiaoThem);
 * tổng không vượt 10% danh sách trả lương tính đến 31/12; không cộng dồn sang năm sau.
 */
export function taiBaoCaoHoiDong(nam: number, truongs: TruongHoiDong[], nguois: NguoiHoiDong[], truongPhong?: string, tc: TuyChonBaoCaoHoiDong = {}) {
  const p = phanLoaiHoiDong(nguois)
  const boSung = p.vuot.filter((x) => x.boSung)
  const thongQua = [...p.trong, ...boSung]
  const sum = <T,>(ds: T[], f: (x: T) => number) => ds.reduce((s, x) => s + f(x), 0)
  const dmT = (t: TruongHoiDong) => Math.floor(t.n / 10)
  const capCo = CAC_CAP.filter((c) => truongs.some((t) => t.cap === c))
  const truongCap = (c: CapTth) => truongs.filter((t) => t.cap === c)
  const tongN = sum(truongs, (t) => t.n)
  const dm = Math.floor(tongN / 10)
  const dmRieng = sum(truongs, dmT)
  const du = sum(truongs, (t) => t.n % 10)
  const daTrinh = truongs.filter((t) => t.daTrinh)
  const chuaTrinh = truongs.filter((t) => !t.daTrinh)
  const dnTrong = sum(daTrinh, (t) => t.deNghiTrong)
  const dnVuot = sum(daTrinh, (t) => t.deNghiVuot)
  const thangDn = (ds: TruongHoiDong[], st: number) => sum(ds, (t) => (t.daTrinh ? t.deNghiThang?.[st] ?? 0 : 0))
  const thang = (ds: NguoiHoiDong[], st: number) => ds.filter((x) => x.soThang === st).length
  const cuaCap = (ds: NguoiHoiDong[], c: CapTth) => ds.filter((x) => x.cap === c)
  // Theo thứ tự trường trong danh sách (cấp học, tên trường)
  const theoTruong = (ds: NguoiHoiDong[]) => truongs.map((t) => t.ten).filter((t) => ds.some((x) => x.truong === t)).map((t) => `${t} ${p2(ds.filter((x) => x.truong === t).length)}`)
  const ganThang = (ds: NguoiHoiDong[]) => [12, 9, 6].filter((st) => thang(ds, st)).map((st) => `${p2(thang(ds, st))} người nâng trước ${p2(st)} tháng`).join('; ')
  const cvNgan = tc.cvHuongDan?.split(' ngày')[0]?.trim()

  // Giao thêm chỉ từ số dư dưới 10 người tổng hợp chung (và số người tăng thêm trong năm)
  const gt = soGiaoThem(truongs)
  const chuaDungT = (t: TruongHoiDong) => (t.daTrinh ? Math.max(0, dmT(t) - t.phongTrong) : 0)
  const chuaDung = sum(truongs, chuaDungT)
  const duoi10 = truongs.filter((t) => t.n > 0 && t.n < 10)
  const vuotCua = (ten: string) => p.vuot.filter((x) => x.truong === ten)
  const bsCua = (ten: string) => boSung.filter((x) => x.truong === ten)

  // ── Bảng III.1: tổng hợp đề xuất của các trường ──
  const NEN_T = 'DBEAFE'
  const NEN_C = 'F1F5F9'
  const dongDv = (stt: OWord, ten: string, ds: TruongHoiDong[], laTruong: boolean): OWord[] => {
    const t = ds[0]
    const chua = laTruong && !t.daTrinh
    const khong = ds.every((x) => x.kyKhong == null) ? '' : sum(ds, (x) => x.kyKhong ?? 0)
    return [stt, chua ? `${ten}\n(${t.ghiChu ?? 'chưa trình'})` : ten, sum(ds, (x) => x.n), laTruong ? dmT(t) : '', sum(ds, (x) => x.kyTong), sum(ds, (x) => x.kyDaNang), khong,
      ...(chua ? ['-', '-', '-', '-', '-', '-'] : [sum(ds, (x) => (x.daTrinh ? x.deNghiTrong : 0)), sum(ds, (x) => (x.daTrinh ? x.deNghiVuot : 0)), sum(ds, (x) => (x.daTrinh ? x.deNghiTrong + x.deNghiVuot : 0)), thangDn(ds, 12), thangDn(ds, 9), thangDn(ds, 6)])]
  }
  const b1: OWord[][] = [
    [{ t: 'TT', doc: 'dau' }, { t: 'Đơn vị', doc: 'dau' }, { t: 'Danh sách trả lương', doc: 'dau' }, { t: 'Định mức trường', doc: 'dau' }, { t: 'Viên chức trong kỳ xét', span: 3 }, null, null, { t: 'Trường đề nghị', span: 3 }, null, null, { t: 'Thành tích (nâng trước)', span: 3 }, null, null],
    [{ doc: 'tiep' }, { doc: 'tiep' }, { doc: 'tiep' }, { doc: 'tiep' }, 'Tổng số', 'Đã nâng lương TTH trong kỳ', 'Không có thành tích', 'Trong định mức', 'Vượt định mức', 'Tổng đề nghị', '12 tháng', '09 tháng', '06 tháng'],
  ]
  const nen1: Record<number, string> = {}
  const dam1: number[] = []
  // Dòng tổng ngay dưới tiêu đề (nguyên tắc chung)
  nen1[b1.length] = NEN_T; dam1.push(b1.length); b1.push(dongDv('', 'Tổng cộng', truongs, false))
  capCo.forEach((c) => {
    nen1[b1.length] = NEN_C; dam1.push(b1.length); b1.push(dongDv(LA_MA[CAC_CAP.indexOf(c)], tenCapNgan(c), truongCap(c), false))
    truongCap(c).forEach((t, i) => b1.push(dongDv(i + 1, t.ten, [t], true)))
  })
  const bang1: BangWord = { cot: [460, 2440, 700, 800, 640, 780, 780, 720, 720, 680, 620, 620, 620], dong: b1, tieuDe: 2, co: 11, coTieuDe: 10, canTrai: [1], dongDam: dam1, nen: nen1 }

  // ── Bảng IV.1: chỉ tiêu và số đề nghị theo cấp học ──
  const dongCap = (ten: string, ds: TruongHoiDong[]): OWord[] => {
    const tr = ds.filter((t) => t.daTrinh)
    return [ten, sum(ds, (t) => t.n), Math.floor(sum(ds, (t) => t.n) / 10), sum(tr, (t) => t.deNghiTrong), sum(tr, (t) => t.deNghiVuot), sum(tr, (t) => t.deNghiTrong + t.deNghiVuot)]
  }
  const bang2: BangWord = {
    cot: [1900, 1500, 1300, 1500, 1500, 1300], tieuDe: 1, co: 12, canTrai: [0], dongDam: [1], nen: { 1: NEN_T },
    dong: [['Cấp học', 'Danh sách trả lương', 'Định mức (10%)', 'Đề nghị trong định mức', 'Đề nghị vượt định mức', 'Tổng đề nghị'], dongCap('Tổng', truongs), ...capCo.map((c) => dongCap(tenCapNgan(c), truongCap(c)))],
  }
  // ── Bảng IV.2: cấp độ thành tích của người đề nghị thông qua ──
  const dongTq = (ten: string, ds: NguoiHoiDong[]): OWord[] => [ten, thang(ds, 12), thang(ds, 9), thang(ds, 6), ds.filter((x) => x.nhom === 'TRONG').length, ds.filter((x) => x.nhom === 'VUOT').length, ds.length]
  const bang3: BangWord = {
    cot: [1700, 1150, 1150, 1150, 1450, 1700, 1150], tieuDe: 1, co: 12, canTrai: [0], dongDam: [1], nen: { 1: NEN_T },
    dong: [['Cấp học', '12 tháng', '09 tháng', '06 tháng', 'Trong định mức', 'Giao thêm\n(đề nghị Hội đồng xem xét)', 'Tổng'], dongTq('Tổng', thongQua), ...capCo.map((c) => dongTq(tenCapNgan(c), cuaCap(thongQua, c)))],
  }
  // ── Bảng IV.3: số dư dưới 10 người từng trường và phân bổ giao thêm ──
  const dongBs = (stt: OWord, ten: string, ds: TruongHoiDong[], laTruong: boolean): OWord[] => {
    const t = ds[0]
    const vuot = ds.flatMap((x) => vuotCua(x.ten)).length
    const bs = ds.flatMap((x) => bsCua(x.ten)).length
    const chua = laTruong && !t.daTrinh
    return [stt, ten, sum(ds, (x) => x.n), sum(ds, dmT), sum(ds, (x) => x.n % 10), chua ? '-' : sum(ds, (x) => (x.daTrinh ? x.phongTrong : 0)), chua ? '-' : sum(ds, chuaDungT) || '-', vuot || '-', bs || '-', vuot - bs || '-']
  }
  const b4: OWord[][] = [['TT', 'Đơn vị', 'Danh sách trả lương', 'Định mức (10%)', 'Số dư dưới 10 người', 'Trong định mức (đủ điều kiện)', 'Chỉ tiêu chưa sử dụng', 'Vượt định mức đủ điều kiện', 'Đề xuất giao thêm', 'Đủ điều kiện, hết chỉ tiêu']]
  const nen4: Record<number, string> = {}
  const dam4: number[] = []
  nen4[b4.length] = NEN_T; dam4.push(b4.length); b4.push(dongBs('', 'Tổng cộng', truongs, false))
  capCo.forEach((c) => {
    nen4[b4.length] = NEN_C; dam4.push(b4.length); b4.push(dongBs(LA_MA[CAC_CAP.indexOf(c)], tenCapNgan(c), truongCap(c), false))
    truongCap(c).forEach((t, i) => b4.push(dongBs(i + 1, t.ten, [t], true)))
  })
  const bang4: BangWord = { cot: [420, 2560, 760, 720, 740, 800, 760, 800, 740, 770], dong: b4, tieuDe: 1, co: 11, coTieuDe: 10, canTrai: [1], dongDam: dam4, nen: nen4 }

  // ── Bảng VI: tổ chức thực hiện ──
  const ck = tc.ngayCongKhai ? cuoiNgayLamViec(tc.ngayCongKhai, 15) : undefined
  const ql = thongQua.filter((x) => x.laQuanLy).length
  const bang5: BangWord = {
    cot: [2041, 5046, 2211], tieuDe: 1, co: 12, canTrai: [1],
    dong: [
      ['Thời hạn', 'Nội dung', 'Thực hiện'],
      ['Ngay sau họp', 'Hoàn thiện biên bản; trình UBND phường ban hành thông báo danh sách; công khai trên Cổng thông tin điện tử và niêm yết tại trường', 'Phòng Văn hóa - Xã hội; các trường'],
      [`Trước 30/12/${nam}`, 'Báo cáo Sở Nội vụ kết quả khối giáo dục (khoản 2 Điều 11 Quyết định 1720); nêu rõ danh sách đang trong thời gian công khai', 'Phòng Văn hóa - Xã hội'],
      ['15 ngày làm việc', `Công khai danh sách.${ck ? ` Nếu bắt đầu từ ngày ${ngayVn(tc.ngayCongKhai)} thì kết thúc ngày ${ngayVn(ck.cuoi)}${ck.le.length ? ` (nghỉ ${ck.le.join(', ')} ${p2(ck.le.length)} ngày)` : ''}` : ''}`, 'Các trường và UBND phường'],
      ['05 ngày làm việc sau khi đủ hồ sơ', `Ký quyết định: Chủ tịch UBND phường đối với ${p2(ql)} người (viên chức quản lý); hiệu trưởng đối với ${p2(thongQua.length - ql)} người (viên chức không là CBQL) theo Điều 8 Quyết định 1720`, 'UBND phường; các trường'],
    ],
  }

  const bang = (b: BangWord) => ({ bang: b })
  const dam = (text: string): DoanVan => ({ text, dam: true })
  const dau = (lead: string, sau: string): DoanVan => ({ text: '', phan: [{ text: lead, dam: true }, { text: sau }] })
  const vuotTr = daTrinh.filter((t) => t.deNghiVuot > 0)
  const dungTr = daTrinh.filter((t) => t.deNghiVuot === 0 && t.deNghiTrong === dmT(t))
  const thapTr = daTrinh.filter((t) => t.deNghiTrong < dmT(t))
  const truongBs = [...new Set(boSung.map((x) => x.truong))]
  const khongDuDk = p.khongDuDk
  const denHanNam = thongQua.filter((x) => x.ngayHieuLuc && x.soThang && dayjs(x.ngayHieuLuc).add(x.soThang, 'month').year() === nam + 1).length
  const kyTong = sum(truongs, (t) => t.kyTong)
  const chuaNhapKhong = truongs.filter((t) => t.kyKhong == null)

  const doan: (string | DoanVan | { bang: BangWord })[] = [
    { text: 'Kính gửi: Hội đồng nâng bậc lương trước thời hạn do lập thành tích xuất sắc đối với cán bộ, công chức, viên chức, người lao động tại UBND phường Gia Viên', giua: true },
    `Thực hiện Quyết định số 1720/QĐ-UBND ngày 25/11/2025 của Ủy ban nhân dân (UBND) phường ban hành Quy định nâng bậc lương trước thời hạn đối với cán bộ, công chức, viên chức và người lao động lập thành tích xuất sắc trong thực hiện nhiệm vụ (sau đây gọi là Quyết định 1720)${tc.qdHoiDong?.trim() ? ` và ${tc.qdHoiDong.trim()} về việc kiện toàn Hội đồng nâng bậc lương trước thời hạn` : ''}, Phòng Văn hóa - Xã hội báo cáo Hội đồng kết quả tổng hợp, thẩm định và đề xuất như sau:`,

    dam('I. TÓM TẮT NỘI DUNG TRÌNH HỘI ĐỒNG'),
    dam(`1. Khối giáo dục có ${p2(truongs.length)} trường công lập, ${tongN} người trong danh sách trả lương; số người được nâng bậc lương trước thời hạn năm ${nam} tối đa là ${dm} người (không quá 10%).`),
    dam(`2. Các trường đề nghị ${dnTrong + dnVuot} người${chuaTrinh.length ? ` (còn ${p2(chuaTrinh.length)} trường chưa trình)` : ''}. Phòng Văn hóa - Xã hội đề nghị Hội đồng xem xét, thông qua ${thongQua.length} người, gồm ${p.trong.length} người đủ điều kiện trong định mức của các nhà trường${boSung.length ? ` và ${p2(boSung.length)} người giao thêm (đã đủ điều kiện)` : ''}${khongDuDk.length ? `; ${p2(khongDuDk.length)} người không đủ điều kiện` : ''}.`),
    ...(boSung.length ? [`3. Đề nghị Hội đồng cho ý kiến đối với việc giao thêm ${p2(boSung.length)} chỉ tiêu vượt định mức của ${p2(truongBs.length)} trường.`] : []),

    dam('II. CĂN CỨ VÀ NGUYÊN TẮC XÉT'),
    dam('1. Căn cứ pháp lý'),
    '- Thông tư số 08/2013/TT-BNV ngày 31/7/2013 của Bộ Nội vụ hướng dẫn thực hiện chế độ nâng bậc lương thường xuyên và nâng bậc lương trước thời hạn; được sửa đổi, bổ sung bởi Thông tư số 03/2021/TT-BNV ngày 29/6/2021;',
    '- Quyết định số 178/2025/QĐ-CTUBND ngày 01/10/2025 của Chủ tịch UBND thành phố ban hành Quy định nâng bậc lương trước thời hạn đối với cán bộ, công chức, viên chức và người lao động lập thành tích xuất sắc trong thực hiện nhiệm vụ;',
    `- Quyết định 1720 của UBND phường${tc.cvHuongDan?.trim() ? ';' : '.'}`,
    ...(tc.cvHuongDan?.trim() ? [`- ${tc.cvHuongDan.trim()} của Phòng Văn hóa - Xã hội hướng dẫn các trường thực hiện.`] : []),
    dam('2. Điều kiện xét'),
    `- Được đánh giá từ mức hoàn thành nhiệm vụ trở lên, không bị kỷ luật trong thời gian giữ bậc; có thành tích xuất sắc được cấp có thẩm quyền công nhận bằng văn bản; chưa xếp bậc lương cuối cùng; tính đến ngày 31/12/${nam} còn thiếu từ 12 tháng trở xuống để được nâng bậc lương thường xuyên (điểm a khoản 1 Điều 3 Thông tư số 08/2013/TT-BNV).`,
    '- Thành tích tính theo thời điểm ban hành quyết định công nhận, trong 06 năm gần nhất (chức danh yêu cầu trình độ cao đẳng trở lên) hoặc 04 năm gần nhất (trung cấp trở xuống); thành tích có trước ngày quyết định nâng bậc lương trước thời hạn lần gần nhất không được tính lại (điểm đ khoản 1 Điều 3 Thông tư số 08/2013/TT-BNV).',
    '- Không thực hiện hai lần liên tiếp nâng bậc lương trước thời hạn do lập thành tích xuất sắc (khoản 6 Điều 1 Thông tư số 03/2021/TT-BNV; khoản 2 Điều 5 Quy định 1720): giữa hai lần nâng trước thời hạn phải có ít nhất 01 lần nâng bậc lương thường xuyên, kể cả trường hợp đã chuyển ngạch, thay đổi hạng chức danh nghề nghiệp.',
    '- Viên chức quản lý phải đáp ứng thêm điều kiện về thành tích tập thể và xếp loại tổ chức đảng (điểm b khoản 4 Điều 3 Quy định 1720).',
    dam('3. Cấp độ thành tích (Điều 3 Quy định 1720)'),
    bang({
      cot: [1474, 7710], tieuDe: 1, co: 12, canTrai: [1],
      dong: [
        ['Nâng trước', 'Thành tích (đạt một trong các mức)'],
        ['12 tháng', 'Huân chương; danh hiệu vinh dự nhà nước; Giải thưởng Hồ Chí Minh, Giải thưởng Nhà nước; Chiến sĩ thi đua toàn quốc; Bằng khen của Thủ tướng Chính phủ; Chiến sĩ thi đua thành phố'],
        ['09 tháng', 'Bằng khen của bộ, ban, ngành, đoàn thể trung ương, Thành ủy, Chủ tịch UBND thành phố; Chiến sĩ thi đua cơ sở 02 năm liên tục'],
        ['06 tháng', '01 năm đạt Chiến sĩ thi đua cơ sở; hoặc trong thời gian giữ bậc có 02 năm đạt Lao động tiên tiến, trong đó ít nhất 01 năm hoàn thành xuất sắc nhiệm vụ'],
      ],
    }),
    dau('4. Thứ tự ưu tiên (Điều 4 Quyết định 1720): ', 'xét hết nhóm 12 tháng, đến 09 tháng, sau cùng là 06 tháng. Trong cùng cấp độ, ưu tiên lần lượt: nhiều thành tích hơn; kỳ trước đủ thành tích nhưng hết chỉ tiêu, kỳ này lại có thành tích; chưa từng được nâng trước thời hạn; tuổi cao hơn; thâm niên cao hơn; chức vụ thấp hơn hoặc không giữ chức vụ; giới tính nữ.'),
    dau('5. Cách tính chỉ tiêu (điểm c khoản 1 Điều 3 Thông tư số 08/2013/TT-BNV; Điều 5 Quyết định 1720): ', `cứ 10 người trong danh sách trả lương được 01 người, không tính số dư dưới 10. UBND phường tổng hợp số dư dưới 10 người của các đơn vị để giao thêm, ưu tiên đơn vị có dưới 10 người và đơn vị hoàn thành tốt nhiệm vụ, bảo đảm tổng số người được nâng không vượt quá 10% tổng số người trong danh sách trả lương tính đến ngày 31/12/${nam}. Chỉ tiêu không thực hiện hết không được cộng dồn để tính cho các năm sau.`),

    dam('III. TỔNG HỢP ĐỀ XUẤT CỦA CÁC NHÀ TRƯỜNG'),
    dam('1. Kết quả chung'),
    `Thực hiện ${cvNgan || 'hướng dẫn của Phòng Văn hóa - Xã hội'}, ${p2(daTrinh.length)}/${p2(truongs.length)} trường đã rà soát và đề nghị ${dnTrong + dnVuot} người: ${dnTrong} người trong định mức và ${p2(dnVuot)} người vượt định mức của trường. Theo mức thành tích: ${p2(thangDn(truongs, 12))} người đề nghị nâng trước 12 tháng, ${p2(thangDn(truongs, 9))} người nâng trước 09 tháng, ${p2(thangDn(truongs, 6))} người nâng trước 06 tháng.`,
    bang(bang1),
    `Tổng số viên chức nằm trong kỳ xét nâng lương trước thời hạn ${kyTong} người, trong đó ${sum(truongs, (t) => t.kyDaNang)} người đã được nâng lương trước thời hạn trong kỳ (bậc đang hưởng do nâng trước thời hạn, không xét lần nữa)${chuaNhapKhong.length === truongs.length ? '; các trường chưa báo số người không có thành tích' : ` và ${sum(truongs, (t) => t.kyKhong ?? 0)} người không có thành tích${chuaNhapKhong.length ? ` (${p2(chuaNhapKhong.length)} trường chưa báo số này: ${chuaNhapKhong.map((t) => t.ten).join(', ')})` : ''}`}.`,
    dam('2. Đề xuất cụ thể theo nhóm trường'),
    `a) Đề nghị vượt định mức: ${vuotTr.length ? `${p2(vuotTr.length)} trường, ${p2(dnVuot)} người, gồm ${vuotTr.map((t) => `${t.ten} ${p2(t.deNghiVuot)}`).join(', ')}. Các trường đã sử dụng hết định mức và đề nghị UBND phường xét giao thêm.` : 'không có.'}`,
    `b) Đề nghị đúng định mức: ${dungTr.length ? `${p2(dungTr.length)} trường (${dungTr.map((t) => `${t.ten}, ${p2(t.deNghiTrong)} người`).join('; ')}).` : 'không có.'}`,
    `c) Đề nghị thấp hơn định mức: ${thapTr.length ? `${p2(thapTr.length)} trường, còn ${p2(sum(thapTr, (t) => dmT(t) - t.deNghiTrong))} chỉ tiêu chưa sử dụng, gồm ${thapTr.map((t) => `${t.ten} còn ${p2(dmT(t) - t.deNghiTrong)}`).join(', ')}. Số chỉ tiêu này thuộc định mức riêng của từng trường, không chuyển cho trường khác.` : 'không có.'}`,
    ...(chuaTrinh.length ? [`d) Chưa trình hồ sơ: ${p2(chuaTrinh.length)} trường (${chuaTrinh.map((t) => t.ten).join(', ')}); chưa xét người của các trường này, số dư dưới 10 người của trường vẫn được tính vào số dư chung.`] : []),

    dam('IV. KẾT QUẢ THẨM ĐỊNH'),
    dam('1. Chỉ tiêu và số đề nghị theo cấp học'),
    bang(bang2),
    { text: `Định mức tính riêng từng trường là ${dmRieng} người; số dư dưới 10 người của các trường cộng lại là ${du} người, tương ứng thêm ${p2(Math.floor(du / 10))} người; tổng mức tối đa là ${dm} người. (Chi tiết từng trường tại Phụ lục I.)`, nghieng: true },
    dam('2. Kết quả thẩm định các điều kiện'),
    `a) Về ngạch, bậc, hệ số và mốc thời gian: đã đối chiếu ${thongQua.length}/${thongQua.length} trường hợp đề nghị thông qua. Hệ số lương phù hợp với bậc; ${denHanNam === thongQua.length ? 'tất cả' : `${denHanNam}/${thongQua.length} trường hợp`} đến hạn nâng bậc lương thường xuyên trong năm ${nam + 1}, đáp ứng điều kiện còn thiếu từ 12 tháng trở xuống; thời điểm hưởng bậc lương mới tính đúng theo số tháng đề nghị.`,
    `b) Về cấp độ thành tích của ${thongQua.length} người đề nghị thông qua:`,
    bang(bang3),
    { text: '(Danh sách tại Phụ lục II và Phụ lục III)', giua: true, nghieng: true },
    ...(khongDuDk.length ? [`c) Không đủ điều kiện: ${p2(khongDuDk.length)} người (${theoTruong(khongDuDk).join(', ')}) - danh sách và lý do tại Phụ lục IV.`] : []),
    dam('3. Xác định số người giao thêm'),
    `a) Cách xác định. Theo điểm c khoản 1 Điều 3 Thông tư số 08/2013/TT-BNV (được sửa đổi tại khoản 6 Điều 1 Thông tư số 03/2021/TT-BNV) và Điều 5 Quyết định 1720, chỉ tiêu nâng bậc lương trước thời hạn của mỗi trường được tính riêng; phần người lẻ dưới 10 sau khi chia danh sách trả lương cho 10 của các trường được UBND phường tổng hợp chung${gt.tangThem ? ', cùng với số người được tăng thêm trong năm,' : ''} và cứ đủ 10 người thì được giao thêm 01 người. Như vậy nguồn để giao thêm chỉ là số dư dưới 10 người; chỉ tiêu trong định mức mà trường không sử dụng hết không được chuyển cho trường khác và cũng không được cộng dồn sang năm sau.`,
    `b) Số người được giao thêm của khối giáo dục: số dư dưới 10 người của ${p2(truongs.length)} trường cộng lại là ${gt.du} người${gt.tangThem ? `, cộng ${gt.tangThem} người được tăng thêm sau khi các trường lập hồ sơ, tổng ${gt.du + gt.tangThem} người` : ''}, được giao thêm ${p2(gt.soSuat)} người. Cộng với định mức riêng của các trường (${dmRieng} người), tổng số người tối đa của khối là ${dmRieng + gt.soSuat} người, không vượt quá 10% tổng số người trong danh sách trả lương tính đến ngày 31/12/${nam}.${chuaDung ? ` Các trường đề nghị trong định mức ${p.trong.length}/${dmRieng} người; ${p2(chuaDung)} chỉ tiêu trong định mức chưa sử dụng không thuộc nguồn giao thêm.` : ''}`,
    `c) Phân bổ: ${p2(p.vuot.length)} người vượt định mức đủ điều kiện của ${p2(new Set(p.vuot.map((x) => x.truong)).size)} trường${p.vuot.length > gt.soSuat ? `, nhiều hơn số được giao thêm ${p2(p.vuot.length - gt.soSuat)} người` : ''}. Phòng Văn hóa - Xã hội đề xuất phân bổ theo thứ tự sau:`,
    `- Đơn vị có dưới 10 người trong danh sách trả lương và đơn vị hoàn thành tốt nhiệm vụ được ưu tiên trước (điểm c khoản 1 Điều 3 Thông tư số 08/2013/TT-BNV)${duoi10.length ? `: ${duoi10.map((t) => `${t.ten} (${t.n} người)`).join(', ')}.` : '; khối giáo dục không có trường dưới 10 người.'}`,
    '- Xét hết người nâng trước 12 tháng, đến 09 tháng, sau cùng là 06 tháng (Điều 4 Quyết định 1720).',
    '- Trong cùng mức thành tích, giao theo lượt, mỗi lượt mỗi trường nhiều nhất 01 người để số giao thêm không dồn vào một trường; trong mỗi lượt, trường có số dư dưới 10 người lớn hơn (đóng góp nhiều hơn vào số dư chung) được xét trước; người được chọn của mỗi trường là người đứng đầu theo thứ tự ưu tiên tại Điều 4 Quyết định 1720.',
    bang(bang4),
    ...(boSung.length > gt.soSuat ? [{ text: `Lưu ý: số người đang ghi giao thêm (${p2(boSung.length)} người) vượt số được giao thêm theo quy định (${p2(gt.soSuat)} người); đề nghị Hội đồng xem xét, chỉ thông qua trong phạm vi ${p2(gt.soSuat)} người.`, dam: true, nghieng: true } as DoanVan] : []),
    `Kết quả: đề xuất giao thêm ${p2(boSung.length)} người${boSung.length ? `, gồm ${truongs.filter((t) => bsCua(t.ten).length).sort((a, b) => (b.n % 10) - (a.n % 10)).map((t) => `${t.ten} ${p2(bsCua(t.ten).length)} (số dư ${p2(t.n % 10)})`).join(', ')}; ${ganThang(boSung)}` : ''}${p.deLaiVuot.length ? `. Còn ${p2(p.deLaiVuot.length)} người đủ điều kiện nhưng hết chỉ tiêu (Phụ lục III), không bảo lưu sang năm sau` : ''}${gt.soSuat - boSung.length > 0 ? `; còn ${p2(gt.soSuat - boSung.length)} người giao thêm chưa sử dụng` : ''}.`,

    dam('V. NỘI DUNG XIN Ý KIẾN HỘI ĐỒNG'),
    dam('1. Xem xét chỉ tiêu nâng lương trước thời hạn cho khối giáo dục'),
    `- Duyệt ${p.trong.length} người đủ điều kiện nâng lương trước thời hạn năm ${nam} nằm trong định mức được các trường đề nghị.`,
    ...(boSung.length ? [`- Phân bổ thêm chỉ tiêu cho ${p2(truongBs.length)} trường có đề xuất vượt chỉ tiêu: ${theoTruong(boSung).join('; ')}. Theo mức thành tích: ${ganThang(boSung)}.`] : []),
    dam('2. Phòng Văn hóa - Xã hội đề nghị Hội đồng xem xét, thống nhất'),
    { text: `Thông qua danh sách ${thongQua.length} người được nâng bậc lương trước thời hạn năm ${nam}: ${ganThang(thongQua)} (danh sách chi tiết tại Phụ lục II${boSung.length ? ', Phụ lục III' : ''}).`, dam: true, nghieng: true },

    dam('VI. TỔ CHỨC THỰC HIỆN SAU PHIÊN HỌP HỘI ĐỒNG'),
    bang(bang5),
    'Phòng Văn hóa - Xã hội báo cáo Hội đồng xem xét, quyết định./.',
  ]

  taiDocx({
    coQuanChuQuan: 'UBND PHƯỜNG GIA VIÊN',
    coQuan: ['PHÒNG VĂN HÓA - XÃ HỘI'],
    so: 'Số:        /BC-PVHXH',
    ngay: `Gia Viên, ngày        tháng ${dayjs().year() === nam ? dayjs().format('MM') : '     '} năm ${nam}`,
    tenLoai: 'BÁO CÁO',
    trichYeu: `Kết quả thẩm định, đề xuất nâng bậc lương trước thời hạn\ndo lập thành tích xuất sắc đối với viên chức khối giáo dục\nphường Gia Viên năm ${nam}`,
    coCoQuan: 12,
    doan,
    noiNhan: ['- Như trên;', '- Chủ tịch, các PCT UBND phường;', '- Lưu: VT.'],
    ky: ['TRƯỞNG PHÒNG'],
    nguoiKy: vietHoaDauTu(truongPhong) || '',
    gianDong: 1.1,
  }, `BC-Tham-dinh-nang-luong-TTH-khoi-GD-${nam}.docx`)
}
