// Biểu in A4 (ngang) "Tổng hợp toàn phường theo từng cấp" - rà soát định mức số lượng người làm việc theo TT 100/2026/TT-BGDĐT.
// Trang đầu: toàn phường theo cấp học; mỗi cấp một trang: từng vị trí, cột toàn cấp rồi từng trường.
import { type O, type TrangA4, type VungGop, ganDongTong, xuatExcelA4 } from './excelA4'
import { type DongTt100, type KetQuaTt100, type NhomTt100, TEN_NHOM_TT100 } from './dinhMucTt100'
import { vietHoaDauTu } from './helpers'
import { type DieuTietCap, TEN_HINH_THUC } from './dieuTietTt100'
import type { CapHoc } from './dinhMuc'

/** Một trường đưa vào tổng hợp (kết quả rà soát đã tính) */
export interface TruongTongHop { cap: CapHoc; dv: { ten: string }; xacNhan?: unknown; kq: KetQuaTt100 }

const lam1 = (v: number) => Math.round(v * 10) / 10
const cong = (a: number | null, b: number | null | undefined) => (b == null ? a : (a ?? 0) + b)

export interface DongCap { k: string; nhom: NhomTt100; ten: string; cha?: string; dmChung?: boolean; danhSo?: boolean; dm: number; dmCu: number | null; cm: number | null; cmVC: number | null; cmHD: number | null; cl: number | null }
export interface TongHopCap { cap: CapHoc; soTruong: number; daGui: number; truongs: { ten: string; kq: KetQuaTt100 }[]; dong: DongCap[]; tong: { dm: number; dmCu: number; cm: number; cl: number; cmNgoai: number; cmToanTruong: number; cmVC: number; cmHD: number } }

/** Cộng từng vị trí của các trường cùng cấp học: biểu tổng hợp toàn phường theo cấp cho Phòng VHXH */
export function tongHopTheoCap(ds: TruongTongHop[]): TongHopCap[] {
  const caps: CapHoc[] = ['MAM_NON', 'TIEU_HOC', 'THCS']
  return caps.flatMap((cap) => {
    const truongs = ds.filter((k) => k.cap === cap)
    if (!truongs.length) return []
    const m = new Map<string, DongCap>()
    // Thứ tự dòng: vị trí chỉ có ở một số trường (VD giáo viên chưa phân môn) đứng ngay sau dòng đứng trước nó ở trường đó
    const thuTu: string[] = []
    const tong = { dm: 0, dmCu: 0, cm: 0, cl: 0, cmNgoai: 0, cmToanTruong: 0, cmVC: 0, cmHD: 0 }
    for (const k of truongs) {
      tong.dm += k.kq.tong.dm; tong.dmCu += k.kq.tong.dmCu; tong.cm += k.kq.tong.cm
      tong.cmNgoai += k.kq.tong.cmNgoai; tong.cmToanTruong += k.kq.tong.cmToanTruong; tong.cmVC += k.kq.tong.cmVC; tong.cmHD += k.kq.tong.cmHD
      let truoc: string | undefined
      for (const d of k.kq.dong) {
        if (!m.has(d.key)) thuTu.splice(truoc ? thuTu.indexOf(truoc) + 1 : 0, 0, d.key)
        truoc = d.key
        const c = m.get(d.key) ?? { k: d.key, nhom: d.nhom, ten: d.ten, cha: d.cha, dmChung: d.dmChung, danhSo: d.danhSo, dm: 0, dmCu: null, cm: null, cmVC: null, cmHD: null, cl: null }
        c.dm += d.dm; c.dmCu = cong(c.dmCu, d.dmCu); c.cm = cong(c.cm, d.cm); c.cmVC = cong(c.cmVC, d.cmVC); c.cmHD = cong(c.cmHD, d.cmHD)
        m.set(d.key, c)
      }
    }
    const dong = thuTu.map((key) => m.get(key)!).map((c) => ({ ...c, dm: lam1(c.dm), dmCu: c.dmCu == null ? null : lam1(c.dmCu), cm: c.cm == null ? null : lam1(c.cm), cl: c.cm == null || c.nhom === 'NGOAI' || c.dmChung ? null : lam1(c.cm - c.dm) }))
    return [{ cap, soTruong: truongs.length, daGui: truongs.filter((k) => k.xacNhan).length, truongs: truongs.map((k) => ({ ten: k.dv.ten, kq: k.kq })), dong, tong: { ...tong, dm: lam1(tong.dm), dmCu: lam1(tong.dmCu), cm: lam1(tong.cm), cl: lam1(tong.cm - tong.dm) } }]
  })
}

type DongCapIn = DongCap
export type CapIn = TongHopCap & { tenCap: string }

const NHOM: NhomTt100[] = ['QUAN_LY', 'GIAO_VIEN', 'HO_TRO', 'NGOAI']
const LA_MA = ['I', 'II', 'III', 'IV']
const NEN_NHOM = 'FFF1F5F9'
const NEN_TONG = 'FFEEF4FD'
const DO = 'FFC00000'
const XANH = 'FF1D4ED8'
/** "Tiểu học" → "tiểu học"; viết tắt (THCS) giữ nguyên */
const tenCapThuong = (t: string) => (t === t.toUpperCase() ? t : t.toLowerCase())
const r1 = (v: number) => Math.round(v * 10) / 10
const g = (a: number, b: number, c: number, d: number): VungGop => ({ r1: a, c1: b, r2: c, c2: d })

/** Phần đầu văn bản (cơ quan ban hành, quốc hiệu, tên biểu) - `cPhai`: cột bắt đầu khối quốc hiệu */
export function dauVanBan(N: number, cPhai: number, tieuDe: string, phuDe: string): { dong: O[][]; gop: VungGop[] } {
  const h = (trai: O, phai: O) => { const r: O[] = Array(N).fill(null); r[0] = trai; r[cPhai] = phai; return r }
  return {
    dong: [
      h('UBND PHƯỜNG GIA VIÊN', 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM'),
      h('PHÒNG VĂN HÓA - XÃ HỘI', 'Độc lập - Tự do - Hạnh phúc'),
      [],
      [tieuDe],
      [phuDe],
      [],
    ],
    gop: [g(0, 0, 0, cPhai - 1), g(1, 0, 1, cPhai - 1), g(0, cPhai, 0, N - 1), g(1, cPhai, 1, N - 1)],
  }
}

/** Khối ký: Người lập biểu (trái), Trưởng phòng (phải) */
export function khoiKy(N: number, rDau: number, cPhai: number, truongPhong: string | undefined, nam: number) {
  const h = (trai: O, phai: O) => { const r: O[] = Array(N).fill(null); r[0] = trai; r[cPhai] = phai; return r }
  const dong: O[][] = [
    [],
    h(null, `Gia Viên, ngày     tháng     năm ${nam}`),
    h('NGƯỜI LẬP BIỂU', 'TRƯỞNG PHÒNG'),
    [], [], [], [],
    h(null, vietHoaDauTu(truongPhong) || null),
  ]
  const ky = [1, 2, 7].map((k) => rDau + k)
  return {
    dong,
    gop: ky.flatMap((r) => [g(r, 0, r, cPhai - 1), g(r, cPhai, r, N - 1)]),
    giua: ky,
    dam: [rDau + 2, rDau + 7],
    nghieng: [rDau + 1],
  }
}

/** Tách "3. Kế toán" → ["3", "Kế toán"]; dòng chi tiết "- Kế toán" giữ nguyên, không số */
const tachSo = (ten: string): [string, string] => {
  const m = /^(\d+)\.\s+(.*)$/.exec(ten)
  return m ? [m[1], m[2]] : ['', ten]
}

function trangCap(c: CapIn, namHoc: string, truongPhong: string | undefined, nam: number): TrangA4 {
  const T = c.truongs.length
  // Cột: 0 STT, 1 Vị trí, 2-7 toàn cấp (ĐM TT100, ĐM cũ, Có mặt, BC, HĐ, ±), mỗi trường 3 cột (ĐM, Có mặt, ±)
  const C = { stt: 0, ten: 1, dm: 2, dmCu: 3, cm: 4, vc: 5, hd: 6, cl: 7 }
  const cTr = (i: number) => 8 + i * 3
  const N = 8 + T * 3
  const dau = dauVanBan(N, Math.max(9, Math.floor(N / 2)), 'TỔNG HỢP RÀ SOÁT ĐỊNH MỨC SỐ LƯỢNG NGƯỜI LÀM VIỆC THEO THÔNG TƯ 100/2026/TT-BGDĐT',
    `Cấp ${tenCapThuong(c.tenCap)} - năm học ${namHoc} (${c.soTruong} trường, đã gửi ${c.daGui})`)
  const hang = (v: Record<number, O>): O[] => { const r: O[] = Array(N).fill(null); for (const [k, x] of Object.entries(v)) r[Number(k)] = x; return r }
  const td: O[][] = [
    hang({ [C.stt]: 'STT', [C.ten]: 'Vị trí việc làm', [C.dm]: `Toàn cấp ${tenCapThuong(c.tenCap)}`, ...Object.fromEntries(c.truongs.map((t, i) => [cTr(i), t.ten])) }),
    hang({ [C.dm]: 'Định mức TT 100', [C.dmCu]: 'Định mức cũ', [C.cm]: 'Có mặt', [C.vc]: 'Biên chế', [C.hd]: 'Hợp đồng', [C.cl]: 'Thừa (+) / thiếu (-)',
      ...Object.fromEntries(c.truongs.flatMap((_, i) => [[cTr(i), 'Định mức'], [cTr(i) + 1, 'Có mặt'], [cTr(i) + 2, 'Thừa / thiếu']])) }),
  ]
  const bd = dau.dong.length
  const than: O[][] = []
  // 'theoDoi': dòng đánh số nhưng không cộng (tổ trưởng, tổ phó - kiêm nhiệm từ giáo viên)
  const loai: ('toan' | 'tong' | 'nhom' | 'muc' | 'con' | 'theoDoi')[] = []
  const nhomCua: NhomTt100[] = []
  const so = (v: number | null | undefined) => (v == null ? '' : v)
  const theoTruong = c.truongs.map((t) => new Map(t.kq.dong.map((d) => [d.key, d])))
  const oTruong = (d: DongTt100 | undefined): O[] => {
    if (!d) return [null, null, null]
    return [d.nhom === 'NGOAI' || d.dmChung ? null : d.dm, so(d.cm), so(d.cl)]
  }

  // Dòng tổng đứng đầu bảng (nguyên tắc chung)
  than.push(hang({ [C.ten]: 'TỔNG SỐ NGƯỜI HIỆN CÓ', [C.cm]: c.tong.cmToanTruong, [C.vc]: c.tong.cmVC, [C.hd]: c.tong.cmHD,
    ...Object.fromEntries(c.truongs.map((t, i) => [cTr(i) + 1, t.kq.tong.cmToanTruong])) }))
  loai.push('toan'); nhomCua.push('NGOAI')
  than.push(hang({ [C.ten]: 'CỘNG (I + II + III)', [C.dm]: c.tong.dm, [C.dmCu]: c.tong.dmCu, [C.cm]: c.tong.cm, [C.vc]: null, [C.hd]: null, [C.cl]: c.tong.cl,
    ...Object.fromEntries(c.truongs.flatMap((t, i) => [[cTr(i), t.kq.tong.dm], [cTr(i) + 1, t.kq.tong.cm], [cTr(i) + 2, t.kq.tong.cl]])) }))
  loai.push('tong'); nhomCua.push('QUAN_LY')

  NHOM.forEach((n, ni) => {
    const ds = c.dong.filter((d) => d.nhom === n)
    if (!ds.length) return
    const muc = ds.filter((d) => !d.cha)
    const cong = (f: (d: DongCapIn) => number | null) => r1(muc.reduce((s, d) => s + (f(d) ?? 0), 0))
    const ngoai = n === 'NGOAI'
    const congTr = (i: number, f: (d: DongTt100) => number | null) => {
      const ds2 = c.truongs[i].kq.dong.filter((d) => d.nhom === n && !d.cha)
      return r1(ds2.reduce((s, d) => s + (f(d) ?? 0), 0))
    }
    than.push(hang({
      [C.stt]: LA_MA[ni], [C.ten]: TEN_NHOM_TT100[n].replace(/^[IV]+\.\s*/, ''),
      [C.dm]: ngoai ? null : cong((d) => d.dm), [C.dmCu]: ngoai ? null : cong((d) => d.dmCu), [C.cm]: cong((d) => d.cm),
      [C.vc]: cong((d) => d.cmVC), [C.hd]: cong((d) => d.cmHD), [C.cl]: ngoai ? null : r1(cong((d) => d.cm) - cong((d) => d.dm)),
      ...Object.fromEntries(c.truongs.flatMap((_, i) => {
        const dm = congTr(i, (d) => d.dm), cm = congTr(i, (d) => d.cm)
        return [[cTr(i), ngoai ? null : dm], [cTr(i) + 1, cm], [cTr(i) + 2, ngoai ? null : r1(cm - dm)]]
      })),
    }))
    loai.push('nhom'); nhomCua.push(n)
    for (const d of ds) {
      const [stt, ten] = tachSo(d.ten)
      than.push(hang({
        [C.stt]: stt, [C.ten]: ten,
        [C.dm]: ngoai || d.dmChung ? null : d.dm, [C.dmCu]: so(d.dmCu), [C.cm]: so(d.cm), [C.vc]: so(d.cmVC), [C.hd]: so(d.cmHD), [C.cl]: so(d.cl),
        ...Object.fromEntries(c.truongs.flatMap((_, i) => oTruong(theoTruong[i].get(d.k)).map((v, j) => [cTr(i) + j, v]))),
      }))
      loai.push(d.danhSo ? 'theoDoi' : d.cha ? 'con' : 'muc'); nhomCua.push(n)
    }
  })

  const dong: O[][] = [...dau.dong, ...td, ...than]
  const r0 = bd + td.length
  const rHet = dong.length - 1
  const rCuaLoai = (l: (typeof loai)[number]) => loai.flatMap((x, i) => (x === l ? [r0 + i] : []))
  // Công thức cộng: nhóm = các mục của nhóm (không cộng dòng chi tiết); dòng CỘNG = nhóm I-III (lưới an toàn: chỉ ghi khi khớp)
  const cotCong = [C.dm, C.dmCu, C.cm, C.vc, C.hd, ...c.truongs.flatMap((_, i) => [cTr(i), cTr(i) + 1])]
  const nhomR: number[] = []
  loai.forEach((l, i) => {
    if (l !== 'nhom') return
    const con: number[] = []
    for (let j = i + 1; j < loai.length && loai[j] !== 'nhom'; j++) if (loai[j] === 'muc') con.push(r0 + j)
    ganDongTong(dong, r0 + i, con, cotCong)
    if (nhomCua[i] !== 'NGOAI') nhomR.push(r0 + i)
  })
  ganDongTong(dong, r0 + 1, nhomR, [C.dm, C.dmCu, C.cm, ...c.truongs.flatMap((_, i) => [cTr(i), cTr(i) + 1])])

  // Màu thừa (đỏ) / thiếu (xanh)
  const mauChu: Record<string, string> = {}
  const cotCl = [C.cl, ...c.truongs.map((_, i) => cTr(i) + 2)]
  for (let r = r0; r <= rHet; r++) for (const cc of cotCl) {
    const v = dong[r][cc]
    if (typeof v === 'number' && Math.abs(v) >= 0.05) mauChu[`${r}:${cc}`] = v > 0 ? DO : XANH
  }
  const nen: Record<number, string> = {}
  for (const r of rCuaLoai('nhom')) nen[r] = NEN_NHOM
  for (const r of [...rCuaLoai('toan'), ...rCuaLoai('tong')]) nen[r] = NEN_TONG

  const ghiChuR = dong.length
  dong.push(
    ['Ghi chú: - Dòng gạch đầu dòng (chữ nghiêng) là chi tiết từng vị trí, từng môn trong mục, đã tính trong số của mục - không cộng lại.'],
    ['- Vị trí ghi (NĐ 232) thuộc khung vị trí việc làm theo Nghị định 232/2026/NĐ-CP; Thông tư 100 không quy định định mức riêng (định mức 0).'],
  )
  const ky = khoiKy(N, dong.length, Math.max(9, Math.floor(N / 2)), truongPhong, nam)
  dong.push(...ky.dong)

  return {
    ten: c.tenCap.slice(0, 31),
    dong,
    gop: [
      ...dau.gop,
      g(bd, C.stt, bd + 1, C.stt), g(bd, C.ten, bd + 1, C.ten), g(bd, C.dm, bd, C.cl),
      ...c.truongs.map((_, i) => g(bd, cTr(i), bd, cTr(i) + 2)),
      ...ky.gop,
      g(ghiChuR, 0, ghiChuR, N - 1), g(ghiChuR + 1, 0, ghiChuR + 1, N - 1),
    ],
    rongCot: [5, 34, 8, 8, 7, 7, 7, 8, ...c.truongs.flatMap(() => [7, 7, 7])],
    bang: [{ tu: bd, den: rHet, soDongTieuDe: td.length, soCot: N }],
    tieuDe: [0, 1, 3, 4],
    dam: [...rCuaLoai('toan'), ...rCuaLoai('tong'), ...rCuaLoai('nhom'), ...ky.dam],
    nghieng: [...rCuaLoai('con'), ...ky.nghieng, ghiChuR, ghiChuR + 1],
    giua: ky.giua,
    cotGiua: [C.stt],
    cotDauNhom: [C.dm, ...c.truongs.map((_, i) => cTr(i))],
    nen,
    mauChu,
    soLe: 1,
    huong: 'ngang',
    coChu: 10,
  }
}

/** Trang đầu: toàn phường theo cấp học */
function trangToanPhuong(ds: CapIn[], namHoc: string, truongPhong: string | undefined, nam: number): TrangA4 {
  const td: O[] = ['STT', 'Cấp học', 'Số trường', 'Đã gửi', 'Định mức TT 100', 'Định mức cũ', 'Có mặt (I-III)', 'Thừa (+) / thiếu (-)', 'Ngoài định mức (bảo vệ, phục vụ...)', 'Tổng số người hiện có', 'Biên chế', 'Hợp đồng']
  const N = td.length
  const dau = dauVanBan(N, 5, 'TỔNG HỢP RÀ SOÁT ĐỊNH MỨC SỐ LƯỢNG NGƯỜI LÀM VIỆC THEO THÔNG TƯ 100/2026/TT-BGDĐT', `Toàn phường theo cấp học - năm học ${namHoc}`)
  const dongCap = ds.map((c, i): O[] => [i + 1, c.tenCap, c.soTruong, c.daGui, c.tong.dm, c.tong.dmCu, c.tong.cm, c.tong.cl, c.tong.cmNgoai, c.tong.cmToanTruong, c.tong.cmVC, c.tong.cmHD])
  const t = (j: number) => r1(dongCap.reduce((s, d) => s + (Number(d[j]) || 0), 0))
  const tong: O[] = [null, 'Toàn phường', t(2), t(3), t(4), t(5), t(6), r1(t(6) - t(4)), t(8), t(9), t(10), t(11)]
  const dong: O[][] = [...dau.dong, td, tong, ...dongCap]
  const bd = dau.dong.length
  const rTong = bd + 1
  ganDongTong(dong, rTong, dongCap.map((_, i) => rTong + 1 + i), [2, 3, 4, 5, 6, 8, 9, 10, 11])
  const rHet = dong.length - 1
  const mauChu: Record<string, string> = {}
  for (let r = rTong; r <= rHet; r++) { const v = dong[r][7]; if (typeof v === 'number' && Math.abs(v) >= 0.05) mauChu[`${r}:7`] = v > 0 ? DO : XANH }
  const ky = khoiKy(N, dong.length, 6, truongPhong, nam)
  dong.push(...ky.dong)
  return {
    ten: 'Toàn phường', dong,
    gop: [...dau.gop, ...ky.gop],
    rongCot: [5, 16, 8, 8, 10, 10, 10, 10, 12, 11, 9, 9],
    bang: [{ tu: bd, den: rHet, soDongTieuDe: 1, soCot: N }],
    tieuDe: [0, 1, 3, 4],
    dam: [rTong, ...ky.dam], nghieng: ky.nghieng, giua: ky.giua,
    nen: { [rTong]: NEN_TONG }, mauChu, cotGiua: [0, 2, 3], soLe: 1, huong: 'ngang', coChu: 11,
  }
}

export function xuatExcelTongHopCapTt100(ds: CapIn[], namHoc: string, truongPhong?: string) {
  const nam = new Date().getFullYear()
  return xuatExcelA4(`Tong-hop-theo-cap-TT100-${namHoc}`, [trangToanPhuong(ds, namHoc, truongPhong, nam), ...ds.map((c) => trangCap(c, namHoc, truongPhong, nam))])
}

// ── Biểu cân đối thừa, thiếu và phương án điều tiết giữa các trường (Công văn 8740/SGDĐT-TCCB, mục 3c) ──

const lietKe = (ds: { ten: string; so: number }[]) => ds.map((x) => `${x.ten} (${String(x.so).replace('.', ',')})`).join('; ')

function trangDieuTiet(c: DieuTietCap & { tenCap: string }, namHoc: string, truongPhong: string | undefined, nam: number): TrangA4 {
  const N = 10
  const dau = dauVanBan(N, 5, 'CÂN ĐỐI THỪA, THIẾU VÀ PHƯƠNG ÁN ĐIỀU TIẾT GIÁO VIÊN, NHÂN SỰ HỖ TRỢ GIỮA CÁC TRƯỜNG',
    `Cấp ${tenCapThuong(c.tenCap)} - năm học ${namHoc} (định mức theo Thông tư 100/2026/TT-BGDĐT, định mức tiết dạy theo Thông tư 99/2026/TT-BGDĐT)`)
  const td1: O[] = ['STT', 'Vị trí, môn', 'Định mức TT 100', 'Có mặt', 'Thừa', 'Trường thừa (số người)', 'Thiếu', 'Trường thiếu (số người)', 'Cần hợp đồng, tuyển sau điều tiết', 'Trường còn thiếu sau điều tiết']
  const than1 = c.viTri.map((v, i): O[] => [i + 1, v.ten, v.dm, v.cm, v.tongThua || null, lietKe(v.thua), v.tongThieu || null, lietKe(v.thieu), v.canHopDong || null, lietKe(v.conThieu)])
  // Dòng tổng đứng đầu bảng (nguyên tắc chung)
  const tong1: O[] = [null, 'CỘNG', null, null, c.tongThua, null, c.tongThieu, null, c.canHopDong, null]
  const dong: O[][] = [...dau.dong, ['I. Cân đối thừa, thiếu theo từng vị trí, từng môn'], td1, tong1, ...than1]
  const rMuc1 = dau.dong.length
  const b1 = rMuc1 + 1
  const rTong1 = b1 + 1
  if (than1.length) ganDongTong(dong, rTong1, than1.map((_, i) => rTong1 + 1 + i), [4, 6, 8])
  const e1 = dong.length - 1
  dong.push([])
  const rMuc2 = dong.length
  dong.push(['II. Gợi ý phương án điều tiết'])
  const b2 = dong.length
  // Cột bảng II gộp trên lưới cột của bảng I: 0 STT, 1 vị trí, 2-5 từ trường, 6-7 đến trường, 8 hình thức, 9 số người (tiết/tuần)
  const h2 = (v: O[]): O[] => { const r: O[] = Array(N).fill(null); [0, 1, 2, 6, 8, 9].forEach((cot, i) => { r[cot] = v[i] }); return r }
  const soVn = (v: number) => String(v).replace('.', ',')
  dong.push(h2(['STT', 'Vị trí, môn', 'Từ trường (đang thừa)', 'Đến trường (đang thiếu)', 'Hình thức', 'Số người (tiết/tuần)']))
  c.buoc.forEach((b, i) => dong.push(h2([i + 1, b.viTri, b.tu, b.den, TEN_HINH_THUC[b.hinhThuc], b.tiet ? `${soVn(b.so)} định mức (khoảng ${b.tiet} tiết/tuần)` : `${soVn(b.so)} người`])))
  if (!c.buoc.length) dong.push(h2([null, 'Không có', 'Không có vị trí nào vừa có trường thừa vừa có trường thiếu', null, null, null]))
  const e2 = dong.length - 1
  const gop2: VungGop[] = []
  for (let r = b2; r <= e2; r++) gop2.push(g(r, 2, r, 5), g(r, 6, r, 7))
  const ghiChuR = dong.length
  dong.push(
    ['Ghi chú: - Thừa, thiếu từ 0,5 người trở lên mới đưa vào cân đối; "Kế toán, văn thư, thủ quỹ" là mức tối đa được bố trí.'],
    ['- Điều động, biệt phái tính nguyên người; phần lẻ của giáo viên gợi ý dạy liên trường (mỗi tiết dạy ở trường khác tính 01 tiết định mức - TT 99 Điều 4 khoản 6).'],
    ['- Phần còn thiếu sau điều tiết: hợp đồng theo Nghị định 235/2026/NĐ-CP, Nghị định 406/2026/NĐ-CP hoặc đề xuất tuyển dụng. Phương án là gợi ý số học, người cụ thể do Phòng VHXH và các trường xem xét.'],
  )
  const ky = khoiKy(N, dong.length, 5, truongPhong, nam)
  dong.push(...ky.dong)
  return {
    ten: c.tenCap.slice(0, 31),
    dong,
    gop: [...dau.gop, g(rMuc1, 0, rMuc1, N - 1), g(rMuc2, 0, rMuc2, N - 1), ...gop2, ...ky.gop, ...[0, 1, 2].map((k) => g(ghiChuR + k, 0, ghiChuR + k, N - 1))],
    rongCot: [5, 26, 9, 8, 7, 27, 7, 27, 11, 24],
    bang: [{ tu: b1, den: e1, soDongTieuDe: 1, soCot: N }, { tu: b2, den: e2, soDongTieuDe: 1, soCot: N }],
    tieuDe: [0, 1, 3, 4],
    dam: [rMuc1, rMuc2, rTong1, ...ky.dam],
    nghieng: [...ky.nghieng, ghiChuR, ghiChuR + 1, ghiChuR + 2],
    giua: ky.giua,
    cotGiua: [0, 2, 3, 4, 6, 8],
    nen: { [rTong1]: NEN_TONG },
    soLe: 1,
    huong: 'ngang',
    coChu: 11,
  }
}

/** Xuất Excel cân đối thừa, thiếu và phương án điều tiết: mỗi cấp học một trang */
export function xuatExcelDieuTietTt100(ds: (DieuTietCap & { tenCap: string })[], namHoc: string, truongPhong?: string) {
  const nam = new Date().getFullYear()
  return xuatExcelA4(`Dieu-tiet-thua-thieu-TT100-${namHoc}`, ds.map((c) => trangDieuTiet(c, namHoc, truongPhong, nam)))
}
