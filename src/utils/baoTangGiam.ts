import dayjs from 'dayjs'
import type { VienChuc } from '@/types/vienChuc'
import { IS_BIEN_CHE, nhanLuongTheoTien } from '@/types/vienChuc'
import type { ChucDanhNgheNghiep, LoaiPhuCap } from '@/types/danhMuc'
import type { HeSoLuong, PhuCapVienChuc } from '@/types/luong'
import type { KyDangKy } from '@/types/dangKyLdtl'
import { TEN_KY_DANG_KY, khoangKyDangKy } from '@/types/dangKyLdtl'
import type { BaoTangGiamLdtl, DongBaoTangGiam, LoaiBaoTangGiam } from '@/types/baoTangGiam'
import { buildRow } from '@/utils/dongLuongNguoi'
import { ngayHuongHuu } from '@/utils/nghiHuuTrongKy'
import { tenDonViIn, vietHoaDauTu } from '@/utils/helpers'
import { docHeSo, docSoNguyen } from '@/utils/truyLinh'
import { ganCotTinh, ganDongTong, lamTronExcel, xuatExcelA4 } from '@/utils/excelA4'
import type { O, TrangA4 } from '@/utils/excelA4'

const r3 = (n: number) => lamTronExcel(n, 3)

/** Số tháng từ tháng của `tuNgay` đến hết kỳ (tính cả tháng đó), 0 - 6 */
export function soThangDenHetKy(tuNgay: string | undefined, nam: number, ky: KyDangKy): number {
  if (!tuNgay) return 0
  const { tu, den } = khoangKyDangKy(nam, ky)
  const bd = tuNgay < tu ? tu : tuNgay
  if (bd > den) return 0
  return dayjs(den).diff(dayjs(bd).startOf('month'), 'month') + 1
}

export interface DuLieuHoSo {
  heSos: HeSoLuong[]
  phuCaps: PhuCapVienChuc[]
  loaiPhuCaps: LoaiPhuCap[]
  chucDanhs: ChucDanhNgheNghiep[]
}

/** Một dòng từ hồ sơ: lương, phụ cấp đang hưởng (cùng cách tính Bảng tổng hợp lương) */
export function dongTuHoSo(v: VienChuc, d: DuLieuHoSo, nam: number, ky: KyDangKy, tuNgay?: string): DongBaoTangGiam {
  const r = buildRow(1, v, d.heSos, d.phuCaps, d.loaiPhuCaps, d.chucDanhs, khoangKyDangKy(nam, ky).tu)
  const nen = r.tongHSLC + r.pcCV
  return {
    vienChucId: v.id,
    hoTen: vietHoaDauTu(r.hoTen),
    ngaySinh: v.ngaySinh,
    gioiTinh: v.gioiTinh,
    chucVu: r.chucVuHienThi,
    trinhDo: v.trinhDoChuyenMon,
    bienChe: !!IS_BIEN_CHE[v.loaiLaoDong],
    maCdnn: r.maCDNN,
    bac: r.bac === '' ? null : r.bac,
    heSo: Number(r.heSo) || 0,
    vkPct: r.vkPct,
    vkHs: r.vkHeSo,
    baoLuu: r.hsBaoLuu,
    thoiDiem: r.thoiDiem,
    pcChucVu: r.pcCV,
    pcTrachNhiem: r.pcTN,
    tnnPct: r.pcTNNG_Pct,
    tnnHs: r.pcTNNG_HeSo,
    mocTnn: r.mocTNNG,
    udHs: r.pcUD,
    udPct: nen + r.hsBaoLuu ? Math.round((r.pcUD / (nen + r.hsBaoLuu)) * 100) : 0,
    pcCongVu: r.pcCongVu,
    mucLuongTien: nhanLuongTheoTien(v) ? r.mucLuongTien : 0,
    tuNgay,
    soThang: soThangDenHetKy(tuNgay, nam, ky),
  }
}

/** Người lương theo mức tiền (bảng tiền mặt); còn lại bảng hệ số */
export const laTien = (x: DongBaoTangGiam) => x.mucLuongTien > 0
/** Hệ số khác ngoài các cột của mẫu: PC TNVK, chênh lệch bảo lưu, PC trách nhiệm, PC công vụ */
export const heSoKhac = (x: DongBaoTangGiam) => r3(x.vkHs + x.baoLuu + x.pcTrachNhiem + x.pcCongVu)
export const tongHeSo1Thang = (x: DongBaoTangGiam) => r3(x.heSo + x.pcChucVu + x.tnnHs + x.udHs + heSoKhac(x))
export const tongTien1Thang = (x: DongBaoTangGiam) => x.mucLuongTien + (x.pcTrachNhiemTien ?? 0)
export const tongHeSoBao = (ds: DongBaoTangGiam[]) => r3(ds.filter((x) => !laTien(x)).reduce((s, x) => s + tongHeSo1Thang(x) * x.soThang, 0))
export const tongTienBao = (ds: DongBaoTangGiam[]) => ds.filter(laTien).reduce((s, x) => s + tongTien1Thang(x) * x.soThang, 0)

/**
 * Gợi ý người tăng / giảm trong kỳ từ hồ sơ của đơn vị:
 * - tăng: đang công tác, vào đơn vị (hoặc chuyển đến) trong kỳ;
 * - giảm: chuyển đi, thôi việc trong kỳ (ngày chuyển đi), hoặc đến ngày hưởng hưu trong kỳ.
 */
export function goiYBao(loai: LoaiBaoTangGiam, vienChucs: VienChuc[], donViId: string, nam: number, ky: KyDangKy): { vc: VienChuc; tuNgay?: string; lyDo: string }[] {
  const { tu, den } = khoangKyDangKy(nam, ky)
  const trong = (d?: string) => !!d && d >= tu && d <= den
  const ra: { vc: VienChuc; tuNgay?: string; lyDo: string }[] = []
  for (const v of vienChucs) {
    if (!v.active || v.donViId !== donViId) continue
    const dangLam = !v.trangThai || v.trangThai === 'DANG_LAM_VIEC' || v.trangThai === 'CHUYEN_DEN'
    if (loai === 'TANG') {
      if (dangLam && trong(v.ngayVaoDonVi)) ra.push({ vc: v, tuNgay: v.ngayVaoDonVi, lyDo: v.trangThai === 'CHUYEN_DEN' ? 'Chuyển đến' : 'Mới vào đơn vị' })
      continue
    }
    if ((v.trangThai === 'CHUYEN_DI' || v.trangThai === 'THOI_VIEC') && trong(v.ngayChuyenDi)) {
      ra.push({ vc: v, tuNgay: v.ngayChuyenDi, lyDo: v.trangThai === 'CHUYEN_DI' ? 'Chuyển công tác' : 'Thôi việc' })
      continue
    }
    const huu = v.ngaySinh ? ngayHuongHuu(v) : undefined
    if (huu && trong(huu) && v.trangThai !== 'CHUYEN_DI' && v.trangThai !== 'THOI_VIEC') ra.push({ vc: v, tuNgay: huu, lyDo: 'Nghỉ hưu' })
  }
  return ra.sort((a, b) => (a.tuNgay ?? '').localeCompare(b.tuNgay ?? '') || a.vc.ten.localeCompare(b.vc.ten, 'vi'))
}

// ───────────────────────────── Xuất Excel theo mẫu ─────────────────────────────

export interface ThongTinBao { tenDonVi: string; thuTruong?: string; chucDanhThuTruong: string; truongPhong?: string }

const ngayVn = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '')
const so = (n?: number) => (n ? n : '')
const docTien = (n: number) => { const c = docSoNguyen(n); return `${c.charAt(0).toLocaleUpperCase('vi')}${c.slice(1)} đồng chẵn` }
const haiSo = (n: number) => String(n).padStart(2, '0')

export function xuatExcelBaoTangGiam(b: BaoTangGiamLdtl, ky: ThongTinBao) {
  const tang = b.loai === 'TANG'
  const chu = tang ? 'tăng' : 'giảm'
  const tenKy = `${TEN_KY_DANG_KY[b.ky]} ${b.nam}`
  const g = (r1: number, c1: number, r2: number, c2: number) => ({ r1, c1, r2, c2 })
  const nguoiTien = b.dong.filter(laTien)
  const nguoiHs = b.dong.filter((x) => !laTien(x))
  const trangs: TrangA4[] = []
  const soBc = b.dong.filter((x) => x.bienChe).length
  const soHd = b.dong.length - soBc
  const dongLaoDong = `Lao động: ${haiSo(b.dong.length)} người${soBc && soHd ? ` (${soBc} biên chế, ${soHd} hợp đồng)` : soBc ? ` (${soBc} biên chế)` : ` (${soHd} hợp đồng)`}`
  const tongHs = tongHeSoBao(b.dong)
  const tongTien = tongTienBao(b.dong)

  const khoiKy = (N: number, cPhai: number): O[][] => {
    const h = (trai: O, phai: O) => { const r: O[] = Array(N).fill(null); r[1] = trai; r[cPhai] = phai; return r }
    return [
      h('XÁC NHẬN UBND PHƯỜNG GIA VIÊN', `Gia Viên, ngày     tháng     năm ${new Date().getFullYear()}`),
      h('TUQ. CHỦ TỊCH', ky.chucDanhThuTruong),
      h('TRƯỞNG PHÒNG VĂN HÓA - XÃ HỘI', null),
      [], [], [],
      h(vietHoaDauTu(ky.truongPhong) || null, vietHoaDauTu(ky.thuTruong) || null),
    ]
  }

  // ── Bảng hệ số (mẫu báo giảm LĐTL) ──
  if (nguoiHs.length) {
    const coKhac = nguoiHs.some((x) => heSoKhac(x))
    const C = { tt: 0, ten: 1, ns: 2, td: 3, cv: 4, tg: 5, ma: 6, bac: 7, hs: 8, pccv: 9, tn: 10, ud: 11 }
    const cKhac = coKhac ? 12 : -1
    const cTong = coKhac ? 13 : 12
    const cThang = cTong + 1
    const cTongBao = cThang + 1
    const N = cTongBao + 1
    const hang = (vals: Record<number, O>): O[] => { const r: O[] = Array(N).fill(null); for (const [c, v] of Object.entries(vals)) if (Number(c) >= 0) r[Number(c)] = v; return r }
    const dau: O[][] = [
      hang({ 0: 'UBND PHƯỜNG GIA VIÊN', 6: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM' }),
      hang({ 0: tenDonViIn(ky.tenDonVi), 6: 'Độc lập - Tự do - Hạnh phúc' }),
      [],
      [`DANH SÁCH BÁO ${chu.toUpperCase()} LAO ĐỘNG TIỀN LƯƠNG NĂM ${b.nam} (${tenKy})`],
      [],
    ]
    const td: O[][] = [
      hang({ [C.tt]: 'Stt', [C.ten]: 'Họ và tên', [C.ns]: 'Ngày, tháng, năm sinh', [C.td]: 'Trình độ chuyên môn nghiệp vụ', [C.cv]: 'Chức vụ', [C.tg]: `Thời gian ${chu}`, [C.ma]: 'Lương, phụ cấp 1 tháng', [cThang]: `Số tháng ${chu}`, [cTongBao]: `Tổng hệ số lương ${chu}` }),
      hang({ [C.ma]: 'Mã số chức danh nghề nghiệp', [C.bac]: 'Bậc', [C.hs]: 'Hệ số lương', [C.pccv]: 'Phụ cấp chức vụ', [C.tn]: 'PC thâm niên nghề', [C.ud]: 'Phụ cấp ưu đãi', [cKhac]: 'Hệ số khác (TNVK, CLBL, trách nhiệm)', [cTong]: 'Tổng' }),
      Array.from({ length: N }, (_, i) => (i < 5 ? 'ABCDE'[i] : String(i - 4))),
    ]
    const than: O[][] = nguoiHs.map((x, i) => hang({
      [C.tt]: i + 1, [C.ten]: x.hoTen, [C.ns]: ngayVn(x.ngaySinh), [C.td]: x.trinhDo ?? '', [C.cv]: x.chucVu, [C.tg]: ngayVn(x.tuNgay),
      [C.ma]: x.maCdnn, [C.bac]: x.bac ? `Bậc ${x.bac}` : '', [C.hs]: so(x.heSo), [C.pccv]: so(x.pcChucVu), [C.tn]: so(x.tnnHs), [C.ud]: so(x.udHs),
      [cKhac]: so(heSoKhac(x)), [cTong]: tongHeSo1Thang(x), [cThang]: x.soThang, [cTongBao]: r3(tongHeSo1Thang(x) * x.soThang),
    }))
    // Dòng tổng ngay dưới tiêu đề, trên người đầu tiên (nguyên tắc chung)
    const rTong = dau.length + td.length
    const r0 = rTong + 1
    const rNguoi = than.map((_, i) => r0 + i)
    const cotSo = [C.hs, C.pccv, C.tn, C.ud, ...(coKhac ? [cKhac] : []), cTong, cTongBao]
    const tongDong = hang({ [C.ten]: 'Tổng cộng' })
    for (const c of cotSo) tongDong[c] = r3(than.reduce((s, h) => s + (Number(h[c]) || 0), 0)) || null
    const dong: O[][] = [...dau, ...td, tongDong, ...than]
    const rHet = dong.length - 1
    const cuoi: O[][] = [
      [],
      [`${dongLaoDong.replace(/ \(\d+ biên chế, \d+ hợp đồng\)/, '')} (${nguoiHs.filter((x) => x.bienChe).length} biên chế${nguoiHs.some((x) => !x.bienChe) ? `, ${nguoiHs.filter((x) => !x.bienChe).length} hợp đồng` : ''})`],
      [`Tổng tiền lương: Hệ số: ${tongHs.toLocaleString('vi-VN', { maximumFractionDigits: 3 })} (${docHeSo(tongHs)})`],
      ...khoiKy(N, cTong - 2),
    ]
    const rKy = dong.length + 3
    dong.push(...cuoi)
    const cotTongThanhPhan = [C.hs, C.pccv, C.tn, C.ud, ...(coKhac ? [cKhac] : [])]
    ganCotTinh(dong, cTong, rNguoi, (o) => `ROUND(${cotTongThanhPhan.map(o).join('+')},3)`, (s) => r3(cotTongThanhPhan.reduce((t, c) => t + s(c), 0)))
    ganCotTinh(dong, cTongBao, rNguoi, (o) => `ROUND(${o(cTong)}*${o(cThang)},3)`, (s) => r3(s(cTong) * s(cThang)))
    ganDongTong(dong, rTong, rNguoi, cotSo)
    const t0 = dau.length
    trangs.push({
      ten: tang ? 'Bao tang - he so' : 'Bao giam - he so',
      dong,
      gop: [
        g(0, 0, 0, 5), g(1, 0, 1, 5), g(0, 6, 0, N - 1), g(1, 6, 1, N - 1), g(3, 0, 3, N - 1),
        ...[C.tt, C.ten, C.ns, C.td, C.cv, C.tg, cThang, cTongBao].map((c) => g(t0, c, t0 + 1, c)),
        g(t0, C.ma, t0, cTong), g(rTong, C.ten, rTong, C.tg),
        g(rHet + 2, 0, rHet + 2, N - 1), g(rHet + 3, 0, rHet + 3, N - 1),
        ...[0, 1, 2, 6].map((k) => g(rKy + k, 1, rKy + k, 4)),
        ...[0, 1, 6].map((k) => g(rKy + k, cTong - 2, rKy + k, N - 1)),
      ],
      rongCot: [5, 22, 11, 14, 13, 11, 12, 7, 8, 8, 9, 9, ...(coKhac ? [10] : []), 9, 7, 10],
      bang: [{ tu: t0, den: rHet, soDongTieuDe: td.length, soCot: N }],
      tieuDe: [0, 1, 3],
      dam: [rTong, rKy, rKy + 1, rKy + 2, rKy + 6],
      giua: [rKy, rKy + 1, rKy + 2, rKy + 6],
      nghieng: [],
      cotGiua: [C.tt, C.ns, C.tg, C.ma, C.bac, cThang],
      soLe: 3,
      huong: 'ngang',
      coChu: 11,
    })
  }

  // ── Bảng tiền mặt (mẫu đăng ký lao động hợp đồng bổ sung) ──
  if (nguoiTien.length) {
    const N = 10
    const hang = (vals: Record<number, O>): O[] => { const r: O[] = Array(N).fill(null); for (const [c, v] of Object.entries(vals)) r[Number(c)] = v; return r }
    const dau: O[][] = [
      hang({ 1: 'UBND PHƯỜNG GIA VIÊN', 4: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM' }),
      hang({ 1: tenDonViIn(ky.tenDonVi), 4: 'Độc lập - Tự do - Hạnh phúc' }),
      [],
      [tang ? 'DANH SÁCH ĐĂNG KÝ LAO ĐỘNG HỢP ĐỒNG BỔ SUNG' : 'DANH SÁCH BÁO GIẢM LAO ĐỘNG HỢP ĐỒNG'],
      [tenKy.toUpperCase()],
      [],
    ]
    const td: O[][] = [
      hang({ 0: 'TT', 1: 'Họ và tên', 2: 'Ngày, tháng, năm sinh', 3: 'Vị trí việc làm', 4: tang ? 'Thời gian hưởng' : 'Thời gian giảm', 5: 'Lương, phụ cấp 1 tháng', 8: tang ? 'Số tháng bổ sung' : 'Số tháng giảm', 9: tang ? 'Tổng mức lương' : 'Tổng mức lương giảm' }),
      hang({ 5: 'Mức lương', 6: 'Phụ cấp trách nhiệm', 7: 'Tổng' }),
      ['A', 'B', 'C', 'D', 'E', '1', '2', '3', '4', '5'],
    ]
    const than: O[][] = nguoiTien.map((x, i) => hang({
      0: i + 1, 1: x.hoTen, 2: ngayVn(x.ngaySinh), 3: x.chucVu, 4: ngayVn(x.tuNgay),
      5: x.mucLuongTien, 6: so(x.pcTrachNhiemTien), 7: tongTien1Thang(x), 8: x.soThang, 9: tongTien1Thang(x) * x.soThang,
    }))
    const rTong = dau.length + td.length
    const r0 = rTong + 1
    const rNguoi = than.map((_, i) => r0 + i)
    const tongDong = hang({ 1: 'Tổng cộng', 9: than.reduce((s, h) => s + (Number(h[9]) || 0), 0) })
    const dong: O[][] = [...dau, ...td, tongDong, ...than]
    const rHet = dong.length - 1
    dong.push(
      [],
      [`Lao động: ${haiSo(nguoiTien.length)} người`],
      [`Tổng tiền lương: Tiền mặt: ${tongTien.toLocaleString('vi-VN')} đ (${docTien(tongTien)})`],
      ...khoiKy(N, 6),
    )
    const rKy = rHet + 4
    ganCotTinh(dong, 7, rNguoi, (o) => `${o(5)}+${o(6)}`, (s) => s(5) + s(6))
    ganCotTinh(dong, 9, rNguoi, (o) => `${o(7)}*${o(8)}`, (s) => s(7) * s(8))
    ganDongTong(dong, rTong, rNguoi, [9])
    const dinhDangO: Record<string, string> = {}
    for (const r of [...rNguoi, rTong]) for (const c of [5, 6, 7, 9]) dinhDangO[`${r}:${c}`] = '#,##0'
    const t0 = dau.length
    trangs.push({
      ten: tang ? 'Bao tang - tien mat' : 'Bao giam - tien mat',
      dong,
      dinhDangO,
      gop: [
        g(0, 1, 0, 3), g(1, 1, 1, 3), g(0, 4, 0, 9), g(1, 4, 1, 9), g(3, 0, 3, 9), g(4, 0, 4, 9),
        ...[0, 1, 2, 3, 4, 8, 9].map((c) => g(t0, c, t0 + 1, c)), g(t0, 5, t0, 7), g(rTong, 1, rTong, 8),
        g(rHet + 2, 0, rHet + 2, 9), g(rHet + 3, 0, rHet + 3, 9),
        ...[0, 1, 2, 6].map((k) => g(rKy + k, 1, rKy + k, 3)),
        ...[0, 1, 6].map((k) => g(rKy + k, 6, rKy + k, 9)),
      ],
      rongCot: [5, 24, 12, 22, 12, 13, 12, 13, 9, 15],
      bang: [{ tu: t0, den: rHet, soDongTieuDe: td.length, soCot: N }],
      tieuDe: [0, 1, 3, 4],
      dam: [rTong, rKy, rKy + 1, rKy + 2, rKy + 6],
      giua: [rKy, rKy + 1, rKy + 2, rKy + 6],
      nghieng: [],
      cotGiua: [0, 2, 4, 8],
      huong: 'ngang',
      coChu: 12,
    })
  }
  if (!trangs.length) return
  return xuatExcelA4(`${tang ? 'Bao-tang' : 'Bao-giam'}-LDTL-${b.nam}-${b.ky}-lan-${b.lan}-${ky.tenDonVi.replace(/\s+/g, '-')}`, trangs)
}
