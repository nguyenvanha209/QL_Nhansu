import { type O, type TrangA4, type VungGop, oExcel, xuatExcelA4 } from './excelA4'
import { taiDocx } from './vanBanWord'
import { vietHoaDauTu } from './helpers'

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
  daTrinh: boolean
  /** Trạng thái hồ sơ (ghi chú khi chưa trình) */
  ghiChu?: string
  /** Trường đề nghị trong định mức của trường / vượt định mức */
  deNghiTrong: number
  deNghiVuot: number
  /** Phòng VHXH đề xuất: trong định mức (đã trừ người không đồng ý) / bổ sung theo số dư */
  phongTrong: number
  phongBoSung: number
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
  const N = 11
  const dau = dauVanBan(N, 5, 'TỔNG HỢP', `Đề nghị nâng bậc lương trước thời hạn năm ${nam} khối giáo dục`)
  const bd = dau.dong.length
  const td: O[][] = [
    ['STT', 'Đơn vị', 'Danh sách trả lương', 'Định mức nâng lương TTH (10%)', 'Trường đề nghị', null, null, 'Đề xuất của Phòng VHXH', null, null, 'Ghi chú'],
    [null, null, null, null, 'Trong định mức', 'Vượt định mức', 'Tổng', 'Trong định mức', 'Bổ sung theo số dư', 'Tổng', null],
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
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
      than.push([i + 1, t.ten, t.n, null, t.daTrinh ? t.deNghiTrong : null, t.daTrinh ? t.deNghiVuot : null, null, t.daTrinh ? t.phongTrong : null, t.daTrinh ? t.phongBoSung : null, null, t.daTrinh ? t.ghiChu ?? null : t.ghiChu ?? 'Chưa trình hồ sơ'])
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
  for (const [rc, con] of conCua) for (const c of [2, 4, 5, 7, 8]) cong(rc, c, con)
  for (const c of [2, 4, 5, 7, 8]) cong(r0, c, dongCap)
  for (let r = r0; r < dong.length; r++) {
    dong[r][3] = { f: `ROUNDDOWN(10%*${oExcel(r, 2)},0)`, kq: Math.floor(so(r, 2) / 10) }
    if (loai[r - r0] !== 'truong' || dong[r][4] != null) {
      dong[r][6] = { f: `${oExcel(r, 4)}+${oExcel(r, 5)}`, kq: so(r, 4) + so(r, 5) }
      dong[r][9] = { f: `${oExcel(r, 7)}+${oExcel(r, 8)}`, kq: so(r, 7) + so(r, 8) }
    }
  }
  const rHet = dong.length - 1
  const ky = khoiKy(N, dong.length, 5, truongPhong, nam)
  dong.push(...ky.dong)
  const rCua = (l: (typeof loai)[number]) => loai.flatMap((x, i) => (x === l ? [r0 + i] : []))
  return {
    ten: 'Pl1. Tổng hợp', dong,
    gop: [...dau.gop, g(bd, 0, bd + 1, 0), g(bd, 1, bd + 1, 1), g(bd, 2, bd + 1, 2), g(bd, 3, bd + 1, 3), g(bd, 4, bd, 6), g(bd, 7, bd, 9), g(bd, 10, bd + 1, 10), ...ky.gop],
    rongCot: [5, 25, 11, 12, 10, 10, 9, 10, 11, 9, 15],
    bang: [{ tu: bd, den: rHet, soDongTieuDe: td.length, soCot: N }],
    tieuDe: [0, 1, 3, 4], dam: [...rCua('phuong'), ...rCua('cap'), ...ky.dam], nghieng: [bd + 2, ...ky.nghieng], giua: ky.giua,
    cotGiua: [0, 2, 3, 4, 5, 6, 7, 8, 9],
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

/** Báo cáo của Phòng VHXH trình Hội đồng xét nâng bậc lương trước thời hạn (theo mẫu năm 2025) */
export function taiBaoCaoHoiDong(nam: number, truongs: TruongHoiDong[], nguois: NguoiHoiDong[], truongPhong?: string) {
  const p = phanLoaiHoiDong(nguois)
  const capCua = (f: (c: CapTth) => number) => CAC_CAP.map((c) => `${TEN_CAP_TTH[c].replace('Trung học cơ sở', 'THCS')}: ${f(c)}`).join('; ')
  const tongN = truongs.reduce((s, t) => s + t.n, 0)
  const nCap = (c: CapTth) => truongs.filter((t) => t.cap === c).reduce((s, t) => s + t.n, 0)
  const dm = Math.floor(tongN / 10)
  const dnTrong = truongs.reduce((s, t) => s + t.deNghiTrong, 0)
  const dnVuot = truongs.reduce((s, t) => s + t.deNghiVuot, 0)
  const capDn = (c: CapTth, f: (t: TruongHoiDong) => number) => truongs.filter((t) => t.cap === c).reduce((s, t) => s + f(t), 0)
  const boSung = p.vuot.filter((x) => x.boSung)
  const conDu = dm - p.trong.length
  const chuaTrinh = truongs.filter((t) => !t.daTrinh)
  const dsBoSung = (c: CapTth) => {
    const ds = boSung.filter((x) => x.cap === c)
    const theoTruong = [...new Set(ds.map((x) => x.truong))].map((t) => `${t} - ${String(ds.filter((x) => x.truong === t).length).padStart(2, '0')}`)
    return `. Cấp ${TEN_CAP_TTH[c].toLowerCase().replace('trung học cơ sở', 'THCS')}: đề xuất bổ sung nâng lương trước thời hạn ${String(ds.length).padStart(2, '0')} người${ds.length ? ` (${theoTruong.join(', ')})` : ''}.`
  }
  const QD = 'Quy định nâng bậc lương trước thời hạn đối với cán bộ, công chức, viên chức và người lao động lập thành tích xuất sắc trong thực hiện nhiệm vụ ban hành kèm theo Quyết định số 1720/QĐ-UBND ngày 25/11/2025 của Ủy ban nhân dân phường'
  taiDocx({
    coQuanChuQuan: 'UBND PHƯỜNG GIA VIÊN',
    coQuan: ['PHÒNG VĂN HÓA - XÃ HỘI'],
    so: 'Số:        /BC-PVHXH',
    ngay: `Gia Viên, ngày ..... tháng ..... năm ${nam}`,
    tenLoai: 'BÁO CÁO',
    trichYeu: `Về việc xét nâng bậc lương trước thời hạn do lập thành tích xuất sắc\nđối với viên chức, người lao động khối giáo dục phường Gia Viên năm ${nam}`,
    doan: [
      { text: 'Kính gửi: Hội đồng Nâng bậc lương trước thời hạn do lập thành tích xuất sắc đối với cán bộ, công chức, viên chức, người lao động', giua: true },
      'Căn cứ Thông tư số 08/2013/TT-BNV ngày 31/7/2013 của Bộ Nội vụ hướng dẫn thực hiện chế độ nâng bậc lương thường xuyên và nâng bậc lương trước thời hạn đối với cán bộ, công chức, viên chức và người lao động; Thông tư số 03/2021/TT-BNV ngày 29/6/2021 của Bộ Nội vụ về việc sửa đổi, bổ sung chế độ nâng bậc lương thường xuyên, nâng bậc lương trước thời hạn và chế độ phụ cấp thâm niên vượt khung đối với cán bộ, công chức, viên chức và người lao động;',
      `Căn cứ Quyết định số 1720/QĐ-UBND ngày 25/11/2025 của UBND phường Gia Viên ban hành Quy định nâng bậc lương trước thời hạn đối với cán bộ, công chức, viên chức và người lao động lập thành tích xuất sắc trong thực hiện nhiệm vụ;`,
      `Thực hiện ý kiến chỉ đạo của UBND phường, Phòng Văn hóa - Xã hội triển khai việc xét nâng bậc lương trước thời hạn khối giáo dục năm ${nam}; sau khi tổng hợp hồ sơ đề nghị của các đơn vị, kiểm tra, rà soát các điều kiện, tiêu chuẩn theo quy định, Phòng Văn hóa - Xã hội tổng hợp, trình Hội đồng xét nâng bậc lương trước thời hạn phường danh sách viên chức, người lao động đủ điều kiện xét nâng bậc lương trước thời hạn khối giáo dục do lập thành tích xuất sắc năm ${nam} và các nội dung có liên quan như sau:`,
      { text: 'I. Điều kiện, cấp độ thành tích và thứ tự ưu tiên', dam: true },
      `Thực hiện theo Điều 2, Điều 3, Điều 4 ${QD}: trong thời gian giữ bậc được đánh giá từ mức hoàn thành nhiệm vụ trở lên, không bị kỷ luật; lập thành tích xuất sắc được cấp có thẩm quyền công nhận; chưa xếp bậc cuối và tính đến ngày 31/12/${nam} còn thiếu từ 12 tháng trở xuống để nâng bậc thường xuyên. Nâng trước 12 tháng, 09 tháng, 06 tháng theo cấp độ thành tích; khi số người đủ tiêu chuẩn nhiều hơn tỷ lệ thì xét hết nhóm 12 tháng, rồi 09 tháng, cuối cùng 06 tháng và áp dụng thứ tự ưu tiên theo Điều 4. Không thực hiện hai lần liên tiếp nâng bậc lương trước thời hạn (khoản 6 Điều 1 Thông tư số 03/2021/TT-BNV).`,
      { text: 'II. Cách tính số người thuộc tỷ lệ được nâng bậc lương trước thời hạn', dam: true },
      `Theo Điều 5 ${QD} (điểm c khoản 1 Điều 3 Thông tư số 08/2013/TT-BNV): cứ mỗi 10 người trong danh sách trả lương được 01 người (không tính số dư dưới 10 người); UBND phường căn cứ số dư dưới 10 người của các đơn vị để giao thêm, bảo đảm tổng số người được nâng không vượt quá 10% tổng số người trong danh sách trả lương tính đến ngày 31/12/${nam}. Trường hợp tổng số đề nghị vượt 10% thì giao thêm theo từng khối (mầm non, tiểu học, THCS), áp dụng thứ tự ưu tiên cho đến khi hết chỉ tiêu 10% của khối.`,
      { text: 'III. Kết quả rà soát, thẩm định, đề xuất', dam: true },
      { text: '1. Định mức số người nâng bậc lương trước thời hạn khối giáo dục', dam: true },
      `- Tổng số người trong danh sách trả lương: ${tongN} người (${capCua(nCap)}).`,
      `- Định mức số người được nâng bậc lương trước thời hạn theo tỷ lệ quy định (không quá 10% số người trong danh sách trả lương): ${dm} người (${capCua((c) => Math.floor(nCap(c) / 10))}).`,
      { text: '(Phụ lục 1 - Cột 3 và 4)', giua: true, nghieng: true },
      { text: '2. Các trường gửi hồ sơ đề nghị', dam: true },
      `2.1. Tổng số viên chức các trường đề nghị: ${dnTrong + dnVuot} người, trong đó:`,
      `- Đề nghị theo định mức 10 người trả lương được 01 người: ${dnTrong} người (${capCua((c) => capDn(c, (t) => t.deNghiTrong))}).`,
      `- Đề nghị vượt định mức của trường (xét theo chỉ tiêu giao thêm từ số dư): ${dnVuot} người (${capCua((c) => capDn(c, (t) => t.deNghiVuot))}).`,
      ...(chuaTrinh.length ? [`- Còn ${chuaTrinh.length} trường chưa trình hồ sơ: ${chuaTrinh.map((t) => t.ten).join(', ')}.`] : []),
      { text: '(Phụ lục 1 - Cột 5, 6 và 7)', giua: true, nghieng: true },
      '2.2. Kết quả thẩm định của Phòng Văn hóa - Xã hội:',
      `* Nâng lương trước thời hạn theo định mức: ${p.trong.length} người đủ điều kiện (${capCua((c) => p.trong.filter((x) => x.cap === c).length)}). (Phụ lục 2)`,
      `* Nâng lương trước thời hạn giao thêm theo số dư: tổng số còn dư ${dm} - ${p.trong.length} = ${conDu} người. Có ${p.vuot.length} người vượt định mức của trường đủ điều kiện (dự phòng chỉ tiêu); căn cứ cấp độ thành tích và thứ tự ưu tiên, Phòng Văn hóa - Xã hội đề xuất bổ sung ${boSung.length} người:`,
      ...CAC_CAP.map(dsBoSung),
      { text: '(Phụ lục 3)', giua: true, nghieng: true },
      ...(p.deLaiVuot.length ? [`* Vượt chỉ tiêu chưa đề xuất bổ sung (xếp theo thứ tự thành tích và thứ tự ưu tiên): ${p.deLaiVuot.length} người. (Phụ lục 3)`] : []),
      `* Không đủ điều kiện nâng lương trước thời hạn: ${p.khongDuDk.length} người. (Phụ lục 4)`,
      { text: '3. Phòng Văn hóa - Xã hội đề xuất Hội đồng', dam: true },
      `Sau khi rà soát danh sách và hồ sơ đề nghị nâng lương trước thời hạn của các cơ sở giáo dục công lập, Phòng Văn hóa - Xã hội đề nghị Hội đồng xét nâng bậc lương trước thời hạn phường xem xét nâng bậc lương trước thời hạn năm ${nam} cho ${p.trong.length + boSung.length} người${p.trong.length + boSung.length === dm ? ' (bằng định mức quy định)' : ` (định mức ${dm} người)`}, trong đó:`,
      `- Số người trong định mức: ${p.trong.length} người.`,
      `- Số người giao thêm theo số dư: ${boSung.length} người.`,
      { text: '(Tại Phụ lục 2 và Phụ lục 3)', giua: true, nghieng: true },
      'Phòng Văn hóa - Xã hội báo cáo Hội đồng xét nâng bậc lương trước thời hạn phường xem xét, quyết định./.',
    ],
    noiNhan: ['- Như trên;', '- Lưu: VT.'],
    ky: ['TRƯỞNG PHÒNG'],
    nguoiKy: vietHoaDauTu(truongPhong) || '',
  }, `BC-Hoi-dong-nang-luong-TTH-${nam}.docx`)
}
