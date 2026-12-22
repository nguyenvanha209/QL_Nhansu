// Đối chiếu chế độ làm việc của hiệu trưởng, phó hiệu trưởng, giáo viên tiểu học, THCS theo Thông tư 99/2026/TT-BGDĐT.
// Mọi số là tiết trung bình trong 01 tuần. Định mức năm = định mức tuần × số tuần giảng dạy (35 tuần thực dạy, không tính 02 tuần dự phòng).
import type { VienChuc } from '@/types/vienChuc'
import { duocTinhSoLieu } from '@/types/vienChuc'
import type { GvHopDongTt99, NghiThaiSan, PhanCongGv, TietBuoi2 } from '@/types/cheDoTt99'
import { LOAI_HOP_DONG_TT99 } from '@/types/cheDoTt99'
import { type CapHoc, type ChucDanhTra, MON_GIANG_DAY, nhomNguoi } from './dinhMuc'
import { BUOI_2, CBQL_DAY, NOI_DUNG_BUOI_2, TIET_CHUNG } from './tietTheoQuyMo'
import { vietHoaDauTu } from './helpers'
import { TIET_TT99 } from './dinhMucTt100'
import { type NhanDayThay, dinhMucConLai, soTuanNghi, tietThayCaoNhat } from './nghiThaiSanTt99'

export type CapPhoThong = Exclude<CapHoc, 'MAM_NON'>
export type VaiTroTt99 = 'HT' | 'PHT' | 'TPT' | 'GV'
export const TEN_VAI_TRO: Record<VaiTroTt99, string> = { HT: 'Hiệu trưởng', PHT: 'Phó hiệu trưởng', TPT: 'Tổng phụ trách Đội', GV: 'Giáo viên' }
export const SO_TUAN_THUC_DAY = 35

export interface NhiemVuTt99 {
  ma: string
  ten: string
  /** Số tiết giảm/tuần theo thông tư; undefined = do hiệu trưởng quyết định, trường tự nhập */
  tiet?: number
  canCu: string
}

/** Nhiệm vụ kiêm nhiệm được giảm định mức tiết dạy - tính vào giới hạn không quá 02 nhiệm vụ (Điều 4 khoản 3 điểm b) */
export const NHIEM_VU_TT99: NhiemVuTt99[] = [
  { ma: 'CHU_NHIEM', ten: 'Chủ nhiệm lớp', tiet: 4, canCu: 'Điều 10 khoản 1' },
  { ma: 'TO_TRUONG', ten: 'Tổ trưởng chuyên môn', tiet: 3, canCu: 'Điều 10 khoản 3' },
  { ma: 'TO_PHO', ten: 'Tổ phó chuyên môn', tiet: 1, canCu: 'Điều 10 khoản 3' },
  { ma: 'PHONG_BO_MON', ten: 'Phụ trách phòng học bộ môn', tiet: 3, canCu: 'Điều 10 khoản 5: 03 tiết/môn, khi trường chưa có người làm thiết bị, thí nghiệm' },
  { ma: 'THIET_BI', ten: 'Phụ trách phòng thiết bị', tiet: 3, canCu: 'Điều 10 khoản 5, khi trường chưa có người làm thiết bị, thí nghiệm' },
  { ma: 'CNTT', ten: 'Phụ trách CNTT, phòng tin học', tiet: 3, canCu: 'Điều 10 khoản 6, khi trường chưa có người làm CNTT và chuyển đổi số' },
  { ma: 'TU_VAN', ten: 'Tư vấn học sinh', canCu: 'Điều 10 khoản 7: hiệu trưởng quyết định, cả trường không quá 08 tiết (từ 28 lớp) hoặc 04 tiết' },
  { ma: 'CD_CHU_TICH', ten: 'Chủ tịch, phó chủ tịch công đoàn', tiet: 3, canCu: 'Điều 11 khoản 1, Thông tư 08/2016/TT-BGDĐT' },
  { ma: 'CD_UY_VIEN', ten: 'Ủy viên BCH, tổ trưởng công đoàn', tiet: 1, canCu: 'Điều 11 khoản 1, Thông tư 08/2016/TT-BGDĐT' },
  { ma: 'DOAN', ten: 'Bí thư, phó bí thư đoàn trường', canCu: 'Điều 11 khoản 2, Quyết định 13/2013/QĐ-TTg' },
  { ma: 'HO_TRO', ten: 'Kiêm vị trí hỗ trợ khác', canCu: 'Điều 4 khoản 3, khoản 7: hiệu trưởng quyết định bằng văn bản' },
]
const NV = new Map(NHIEM_VU_TT99.map((n) => [n.ma, n]))
export const tenNhiemVu = (ma: string) => NV.get(ma)?.ten ?? ma
export const tietNhiemVuMacDinh = (ma: string) => NV.get(ma)?.tiet ?? 0

export type MaCanhBao = 'CHUA_KHAI' | 'QUA_2_NHIEM_VU' | 'VUOT_50' | 'THIEU' | 'CBQL_GIAM' | 'CBQL_QUY_DOI' | 'NGHI_TS' | 'CHUA_DU_THAY' | 'CHI_DAY_THAY' | 'THAY_LECH' | 'NHAP_QUY_DOI' | 'XAC_NHAN_DAY' | 'BUOI_2_QUA'
export const TEN_CANH_BAO: Record<MaCanhBao, { ten: string; mau: string; moTa: string }> = {
  CHUA_KHAI: { ten: 'Chưa khai tiết dạy', mau: 'default', moTa: 'Chưa nhập số tiết dạy trong tuần' },
  QUA_2_NHIEM_VU: { ten: 'Quá 02 kiêm nhiệm', mau: 'error', moTa: 'Điều 4 khoản 3 điểm b: giáo viên kiêm nhiệm không quá 02 nhiệm vụ' },
  VUOT_50: { ten: 'Vượt quá 50%', mau: 'error', moTa: 'Điều 4 khoản 3 điểm d: tiết dạy vượt trong tuần không quá 50% định mức' },
  THIEU: { ten: 'Chưa đủ định mức', mau: 'processing', moTa: 'Tổng tiết dạy và quy đổi thấp hơn định mức tuần' },
  CBQL_GIAM: { ten: 'CBQL không giảm kiêm nhiệm', mau: 'warning', moTa: 'Điều 9 khoản 4: hiệu trưởng, phó hiệu trưởng không dùng tiết giảm kiêm nhiệm thay định mức tiết dạy' },
  CBQL_QUY_DOI: { ten: 'Quy đổi quá 50%', mau: 'warning', moTa: 'Điều 9 khoản 5: tiết quy đổi thay định mức tiết dạy của CBQL không quá 50% định mức' },
  NGHI_TS: { ten: 'Nghỉ thai sản', mau: 'purple', moTa: 'Chỉ tính định mức ở các tuần thực làm việc, không báo thiếu tiết' },
  CHUA_DU_THAY: { ten: 'Chưa đủ người dạy thay', mau: 'error', moTa: 'Tổng số tiết của những người dạy thay thấp hơn số tiết cần dạy thay' },
  THAY_LECH: { ten: 'Dạy thay chưa khớp', mau: 'error', moTa: 'Số tiết chuyển cho người dạy thay không khớp số tiết người nghỉ được phân công (tổng hoặc từng môn)' },
  BUOI_2_QUA: { ten: 'Số liệu buổi 2 cũ chưa khớp', mau: 'error', moTa: 'Số tiết buổi 2 đã lưu lớn hơn số tiết dạy đã lưu: nhập lại số tiết buổi 1 và buổi 2' },
  NHAP_QUY_DOI: { ten: 'Không dạy trực tiếp: nhập Quy đổi khác', mau: 'error', moTa: 'Không dạy trực tiếp trên lớp thì nhập số tiết quy đổi vào cột Quy đổi khác, cột buổi 1, buổi 2 ghi 0. Hiệu trưởng, phó hiệu trưởng chỉ được quy đổi tối đa 50% định mức (Điều 9 khoản 5)' },
  XAC_NHAN_DAY: { ten: 'Chưa xác nhận dạy trực tiếp', mau: 'warning', moTa: 'Cột buổi 1, buổi 2 chỉ ghi số tiết dạy trực tiếp trên lớp. Có dạy thì tích "Có dạy trực tiếp trên lớp"; không dạy thì chuyển số tiết sang cột Quy đổi khác' },
  CHI_DAY_THAY: { ten: 'Chỉ có tiết dạy thay', mau: 'warning', moTa: 'Chưa được phân công tiết dạy riêng: khi người nghỉ thai sản đi làm lại, hiệu trưởng phải phân công lại' },
}

/** Mã dòng tiết ngoài chương trình khi khai theo môn: buổi 2, ôn thi, bồi dưỡng, phụ đạo... */
export const MON_NGOAI_CT = 'KHAC'
const TEN_NGOAI_CT = 'Buổi 2, ôn thi, bồi dưỡng, nội dung khác'
/** Các môn để giáo viên tích chọn và khai số tiết; cấp không có trong danh sách thì chỉ khai tổng tiết dạy */
export function monKhaiTt99(cap: CapPhoThong): { ma: string; ten: string }[] {
  if (cap !== 'THCS') return []
  return [...MON_GIANG_DAY.THCS.filter((m) => m.ma !== 'TONG_PHU_TRACH'), ...TIET_CHUNG.filter((m) => m.ma !== 'BUOI_2').map((m) => ({ ma: m.ma, ten: m.ten.split(' - ')[0] })), { ma: MON_NGOAI_CT, ten: TEN_NGOAI_CT }]
}

/** Tiền tố id của giáo viên hợp đồng ngoài hồ sơ (thêm ở bản khai TT 99) */
export const TIEN_TO_HD = 'hd_'
const LOAI_HOP_DONG_HO_SO = new Set(['HOP_DONG_111', 'HOP_DONG_235', 'HOP_DONG_TRUONG', 'THINH_GIANG'])
/** Ghi chú hợp đồng của một người: giáo viên ngoài hồ sơ theo loại trường ghi; người trong hồ sơ theo loại lao động. Biên chế = undefined */
export function ghiChuHopDong(vc: VienChuc, ds?: GvHopDongTt99[]): string | undefined {
  if (vc.id.startsWith(TIEN_TO_HD)) {
    const x = ds?.find((h) => TIEN_TO_HD + h.id === vc.id)
    return x ? [LOAI_HOP_DONG_TT99[x.loai], x.ghiChu?.trim()].filter(Boolean).join(' - ') : 'Hợp đồng'
  }
  if (!LOAI_HOP_DONG_HO_SO.has(vc.loaiLaoDong)) return undefined
  return vc.loaiLaoDong === 'THINH_GIANG' ? 'Thỉnh giảng' : vc.loaiLaoDong === 'HOP_DONG_TRUONG' ? 'Hợp đồng trường tự ký' : 'Hợp đồng NĐ 235/2026'
}
export const laHopDongTt99 = (vc: VienChuc) => vc.id.startsWith(TIEN_TO_HD) || LOAI_HOP_DONG_HO_SO.has(vc.loaiLaoDong)

/** Danh sách rà soát TT 99 của một trường: người trong hồ sơ và giáo viên hợp đồng ngoài hồ sơ trường thêm ở bản khai */
export function nhanSuTt99(nhanSu: VienChuc[], donViId: string, hopDong?: GvHopDongTt99[]): VienChuc[] {
  if (!hopDong?.length) return nhanSu
  const t = ''
  const them = hopDong.map((h): VienChuc => {
    const p = h.hoTen.trim().split(/\s+/)
    return {
      id: TIEN_TO_HD + h.id, ma: t, ho: p.slice(0, -1).join(' '), ten: p[p.length - 1] ?? t, ngaySinh: t, gioiTinh: 'NU', donViId,
      loaiLaoDong: h.loai === 'THINH_GIANG' ? 'THINH_GIANG' : h.loai === 'HOP_DONG_235' ? 'HOP_DONG_235' : 'HOP_DONG_TRUONG',
      chucDanhId: t, vtvl: 'GIAO_VIEN', monDay: h.mon, active: true, trangThai: 'DANG_LAM_VIEC', createdAt: t, updatedAt: t,
    } as VienChuc
  })
  return [...nhanSu, ...them]
}

export interface NguoiTt99 {
  vc: VienChuc
  vaiTro: VaiTroTt99
  /** Mã môn dạy (giáo viên) */
  mon?: string
  tenMon: string
  dinhMuc: number
  canCuDinhMuc: string
  tietDay: number | null
  /** Trong tietDay: tiết buổi 2 (tiểu học); undefined = chưa ghi */
  tietBuoi2?: number
  /** Tiết/tuần theo từng môn người này khai dạy; rỗng = chỉ khai tổng */
  tietTheoMon: { ma: string; tiet: number }[]
  soNhiemVu: number
  giamKiem: number
  giamConNho: number
  tietKhac: number
  /** Các phần dạy thay người nghỉ thai sản mà người này nhận */
  nhanThay: NhanDayThay[]
  /** Tiết dạy thay/tuần đang thực hiện tại thời điểm rà soát (để nguyên, không chia trung bình năm); tietThayMax giữ cùng giá trị */
  tietThay: number
  tietThayMax: number
  /** Người này nghỉ thai sản trong năm học */
  nghi?: NghiTt99
  /** Tiết dạy + tiết giảm + tiết quy đổi + tiết dạy thay đang thực hiện */
  tong: number | null
  /** tong - định mức: dương = dạy vượt, âm = chưa đủ; người nghỉ thai sản không tính (null) */
  chenh: number | null
  canhBao: MaCanhBao[]
  pc: PhanCongGv
}

export interface NghiTt99 {
  khai: NghiThaiSan
  /** Số tuần dạy trong thời gian nghỉ, số tuần làm việc, số tuần giảm do nuôi con dưới 12 tháng, số tiết cả năm còn phải dạy */
  soTuan: number
  tuanLam: number
  tuanConNho: number
  tietNam: number
  /** Tiết/tuần người nghỉ được phân công (cần chuyển cho người dạy thay) và đã chuyển */
  canThay: number
  daThay: number
  /** Tiết/tuần chưa có người dạy thay; phần chuyển nhiều hơn số được phân công */
  chuaThay: number
  thuaThay: number
  /** Chỗ chưa khớp khi đối soát tiết dạy thay với tiết được phân công (theo từng môn nếu có) */
  doiSoat: string[]
}

/** Môn của một phần dạy thay: ghi ở người dạy thay, không ghi thì là môn duy nhất hoặc môn chính của người nghỉ */
export const monDayThay = (x: { mon?: string }, pcNghi: PhanCongGv, monChinh?: string) =>
  x.mon ?? (pcNghi.tietTheoMon?.length === 1 ? pcNghi.tietTheoMon[0].ma : pcNghi.tietTheoMon?.length ? undefined : monChinh)

export interface BoiCanhTruong { cap: CapPhoThong; tongLop: number; soPhanHieu: number; namHoc: string }

/** Vai trò của một người theo TT 99; undefined = không thuộc diện (nhân viên, người không tính số liệu) */
export function vaiTroTt99(vc: VienChuc, chucDanh?: ChucDanhTra): VaiTroTt99 | undefined {
  if (!duocTinhSoLieu(vc)) return undefined
  if (vc.chucVu === 'HT') return 'HT'
  const nhom = nhomNguoi(vc, chucDanh?.nhom)
  if (nhom === 'CBQL') return 'PHT'
  if (nhom !== 'GIAO_VIEN') return undefined
  return vc.monDay === 'TONG_PHU_TRACH' ? 'TPT' : 'GV'
}

/** Định mức tiết dạy trung bình 01 tuần (Điều 7 khoản 2, Điều 9) */
export function dinhMucTiet(vaiTro: VaiTroTt99, bc: BoiCanhTruong, pc: PhanCongGv): { tiet: number; canCu: string } {
  if (vaiTro === 'HT') return { tiet: 2, canCu: 'Điều 9 khoản 2' }
  if (vaiTro === 'PHT') {
    if (bc.soPhanHieu > 0) return { tiet: 3, canCu: 'Điều 9 khoản 3 điểm a (trường có phân hiệu)' }
    if (pc.diemTruong) return { tiet: 3, canCu: 'Điều 9 khoản 3 điểm b (phụ trách điểm trường)' }
    return { tiet: 4, canCu: 'Điều 9 khoản 3 điểm c' }
  }
  if (vaiTro === 'TPT') return bc.tongLop >= 28 ? { tiet: 6, canCu: 'Điều 7 khoản 2 điểm g (từ 28 lớp)' } : { tiet: 8, canCu: 'Điều 7 khoản 2 điểm g (đến 27 lớp)' }
  return { tiet: TIET_TT99[bc.cap], canCu: `Điều 7 khoản 2 điểm ${bc.cap === 'TIEU_HOC' ? 'a' : 'b'}` }
}

/** Mặc định khi trường chưa khai: tổ trưởng, tổ phó lấy theo chức vụ trong hồ sơ */
export function phanCongMacDinh(vc: VienChuc): PhanCongGv {
  if (vc.chucVu === 'TTCM') return { nhiemVu: [{ ma: 'TO_TRUONG', tiet: 3 }] }
  if (vc.chucVu === 'TPCM') return { nhiemVu: [{ ma: 'TO_PHO', tiet: 1 }] }
  return {}
}

const r1 = (v: number) => Math.round(v * 10) / 10

export function tinhNguoiTt99(vc: VienChuc, vaiTro: VaiTroTt99, bc: BoiCanhTruong, pc: PhanCongGv, nhanThay: NhanDayThay[] = []): NguoiTt99 {
  const dm = dinhMucTiet(vaiTro, bc, pc)
  const laCbql = vaiTro === 'HT' || vaiTro === 'PHT'
  const nv = pc.nhiemVu ?? []
  const giamKiemKhai = r1(nv.reduce((s, n) => s + (n.tiet || 0), 0))
  // Hiệu trưởng, phó hiệu trưởng: tiết giảm kiêm nhiệm không thay định mức tiết dạy (Điều 9 khoản 4)
  const giamKhiLam = laCbql ? 0 : giamKiemKhai
  const mucConNho = laCbql ? 0 : bc.cap === 'TIEU_HOC' ? 4 : 3
  const tietTheoMon = (pc.tietTheoMon ?? []).filter((x) => x.ma)
  const tietKhai = tietTheoMon.length ? r1(tietTheoMon.reduce((s, x) => s + (x.tiet || 0), 0)) : pc.tietDay
  const ts = pc.nghiThaiSan
  const tuanNghi = ts ? soTuanNghi(ts, bc.namHoc) : 0
  let nghi: NghiTt99 | undefined
  if (ts && tuanNghi > 0) {
    const cl = dinhMucConLai(ts, bc.namHoc, dm.tiet - giamKhiLam, mucConNho)
    // Tiết được phân công của người nghỉ chuyển cho người dạy thay: chuyển đủ thì người nghỉ còn 0 tiết
    const canThay = tietKhai || ts.tietCanThay || 0
    const daThay = r1(ts.dayThay.reduce((s, x) => s + (x.tiet || 0), 0))
    const doiSoat: string[] = []
    const so = (v: number) => r1(v).toLocaleString('vi-VN')
    if (tietTheoMon.length > 1) {
      const tenMon = (ma: string) => monKhaiTt99(bc.cap).find((m) => m.ma === ma)?.ten ?? ma
      for (const m of tietTheoMon) {
        const t = r1(ts.dayThay.filter((x) => x.mon === m.ma).reduce((s, x) => s + (x.tiet || 0), 0))
        if (Math.abs(t - m.tiet) > 0.05) doiSoat.push(`${tenMon(m.ma)} được phân công ${so(m.tiet)} tiết, chuyển dạy thay ${so(t)} tiết`)
      }
      const laMon = ts.dayThay.filter((x) => x.tiet && !tietTheoMon.some((m) => m.ma === x.mon))
      if (laMon.length) doiSoat.push(`${so(laMon.reduce((s, x) => s + x.tiet, 0))} tiết dạy thay chưa ghi môn hoặc ghi môn người nghỉ không dạy`)
    } else if (daThay > canThay + 0.05) doiSoat.push(`được phân công ${so(canThay)} tiết nhưng chuyển dạy thay ${so(daThay)} tiết`)
    nghi = { khai: ts, soTuan: cl.nghi, tuanLam: cl.lam, tuanConNho: cl.conNho, tietNam: cl.tiet, canThay, daThay, chuaThay: r1(Math.max(0, canThay - daThay)), thuaThay: r1(Math.max(0, daThay - canThay)), doiSoat }
  }
  // Người đang nghỉ thai sản: tiết giảm kiêm nhiệm (kể cả chủ nhiệm), tiết quy đổi chuyển cho người khác, không tính ở người nghỉ
  const giamKiem = nghi ? 0 : giamKhiLam
  const giamConNho = pc.conNho && !nghi ? mucConNho : 0
  // Rà soát tại thời điểm: tiết dạy thay để nguyên theo tuần; người nghỉ đi làm lại thì hiệu trưởng phân công lại
  const tietThayMax = tietThayCaoNhat(nhanThay)
  const tietThay = tietThayMax
  const tietKhac = nghi ? 0 : (pc.tietKhac ?? 0)
  // Ô "Tiết dạy" của người nghỉ vẫn là số tiết được phân công (để biết cần chuyển bao nhiêu)
  // Cán bộ quản lý, Tổng phụ trách Đội tiểu học chỉ khai tiết quy đổi, để trống Tiết dạy: hiểu là không dạy trực tiếp
  const xetTrucTiep = bc.cap === 'TIEU_HOC' && vaiTro !== 'GV' && !nghi
  const tietDay = nghi ? (nghi.canThay || null) : (tietKhai ?? (xetTrucTiep && tietKhac > 0 ? 0 : null))
  const coBan = tietDay == null ? null : tietDay + giamKiem + giamConNho + tietKhac
  // Tổng của người nghỉ = phần chưa chuyển được cho người dạy thay (chuyển đủ thì bằng 0), tránh cộng hai lần với người dạy thay
  const tong = coBan == null ? null : nghi ? nghi.chuaThay : r1(coBan + tietThay)
  const chenh = tong == null || nghi ? null : r1(tong - dm.tiet)
  const canhBao: MaCanhBao[] = []
  if (tietDay == null) canhBao.push('CHUA_KHAI')
  if (laCbql) {
    if (nv.length) canhBao.push('CBQL_GIAM')
    if (tietKhac > dm.tiet * 0.5 + 1e-9) canhBao.push('CBQL_QUY_DOI')
  } else if (nv.length > 2) canhBao.push('QUA_2_NHIEM_VU')
  if (chenh != null) {
    if ((coBan ?? 0) + tietThayMax - dm.tiet > dm.tiet * 0.5 + 1e-9) canhBao.push('VUOT_50')
    if (chenh < -1e-9) canhBao.push('THIEU')
  }
  const tietBuoi2 = bc.cap === 'TIEU_HOC' ? pc.tietBuoi2 : undefined
  if ((tietBuoi2 ?? 0) > (tietDay ?? 0)) canhBao.push('BUOI_2_QUA')
  if (xetTrucTiep) {
    if (!tietDay && (chenh ?? -1) < -1e-9) canhBao.push('NHAP_QUY_DOI')
    else if (tietDay && !tietKhac && !pc.dayTrucTiep) canhBao.push('XAC_NHAN_DAY')
  }
  if (!nghi && tietDay === 0 && tietThay > 0) canhBao.push('CHI_DAY_THAY')
  if (nghi) {
    canhBao.push('NGHI_TS')
    if (nghi.chuaThay > 0.05) canhBao.push('CHUA_DU_THAY')
    if (nghi.doiSoat.length) canhBao.push('THAY_LECH')
  }
  const mon = vaiTro === 'GV' ? vc.monDay : undefined
  const tenMon = vaiTro !== 'GV' ? TEN_VAI_TRO[vaiTro] : (MON_GIANG_DAY[bc.cap].find((m) => m.ma === mon)?.ten ?? 'Chưa phân công môn')
  return { vc, vaiTro, mon, tenMon, dinhMuc: dm.tiet, canCuDinhMuc: dm.canCu, tietDay, tietBuoi2, tietTheoMon, soNhiemVu: nv.length, giamKiem, giamConNho, tietKhac, nhanThay, tietThay, tietThayMax, nghi, tong, chenh, canhBao, pc }
}

export interface NguoiDayMon {
  ten: string; tiet: number; /** Không phải giáo viên của môn này */ ngoai: boolean; monChinh: string
  /** Cán bộ quản lý, Tổng phụ trách Đội dạy (tự dạy hoặc dạy thay) */
  cbql?: boolean
  /** Dạy thay chưa ghi môn: đang tạm tính vào môn của người nghỉ */
  doan?: boolean
}

export interface DongMonTt99 {
  ma: string
  ten: string
  soNguoi: number
  /** Tổng số tiết/tuần của môn theo kế hoạch giáo dục (từ quy mô lớp); undefined = không tính riêng */
  tietMon?: number
  /** Tiểu học: tiết buổi 2 trường ghi cho môn này và tên nội dung; ở dòng BUOI_2 là phần do cán bộ quản lý, Tổng phụ trách Đội dạy */
  buoi2?: number
  noiDungB2?: string
  /** Tiểu học: tiết buổi 2 bảng "Nội dung tiết buổi 2" ghi cho môn (tiết cần dạy buổi 2) */
  b2Ghi?: number
  /** Tiểu học: tiết buổi 2 từng người ghi ở cột buổi 2, cộng theo môn (người nghỉ thai sản vẫn tính); chỉ có khi trường ghi theo người */
  b2Day?: number
  /** Tiểu học, tạm tính: môn không có giáo viên riêng thì lấy từ tiết giáo viên Văn hóa dạy nhiều hơn chương trình. Dương ở môn được dạy kiêm, âm ở Văn hóa (đã cộng trừ vào tuDay) */
  kiem?: number
  /** Số tiết các giáo viên của môn phải dạy sau khi trừ tiết giảm = Σ (định mức - giảm), không âm */
  nangLuc: number
  /** Tiết giảm (chủ nhiệm, kiêm nhiệm, nuôi con nhỏ, quy đổi khác) của giáo viên đang làm việc của môn = Σ định mức - nangLuc */
  giam: number
  /** Số giáo viên của môn theo định mức TT 100 (phần chia cho môn ở rà soát TT 100) */
  dm100?: number
  /** Số tiết đã phân công dạy */
  phanCong: number
  /** Phần đã phân công vượt số tiết chương trình của môn: tiết buổi 2, nội dung dạy kiêm, môn chưa có giáo viên riêng.
   *  Trường có khai theo môn: phần giáo viên của môn dạy ngoài môn mình */
  dayThem: number
  /** Chỉ có khi trường khai tiết theo từng môn: số tiết của môn này đã có người dạy (bất kể giáo viên môn nào), và phần do người không thuộc môn dạy */
  dayMon?: number
  monKhac?: number
  /** Những người dạy môn này và số tiết (kể cả dạy thay) - để dò chỗ nhập sai */
  nguoiDay?: NguoiDayMon[]
  /** Giáo viên hợp đồng dạy môn này: số người, tên, số tiết (kể cả dạy thay); tiểu học: phần buổi 2 trong đó */
  hdSo?: number
  hdTen?: string[]
  hdTiet?: number
  hdB2?: number
  /** Tiết thực dạy của môn tại thời điểm rà soát: tiết được phân công của người đang làm việc, và tiết dạy thay người nghỉ thai sản */
  tuDay: number
  dayThay: number
  /** nangLuc - phanCong: dương = còn tiết chưa bố trí (có thể dạy liên trường), âm = đang dạy vượt. Không gồm tiết dạy thay; người nghỉ thai sản tính như đang đi làm */
  du: number
  /** Nghỉ thai sản trong năm học: số người, tiết/tuần cần dạy thay, tiết/tuần chưa có người dạy (thiếu tạm thời) */
  nghiTs: number
  canThay: number
  chuaThay: number
}

export interface KetQuaTruongTt99 {
  nguoi: NguoiTt99[]
  mon: DongMonTt99[]
  soNguoi: number
  daKhai: number
  /** Số người và tổng số tiết chưa đủ định mức */
  soThieu: number
  tietThieu: number
  /** Số người và tổng số tiết dạy vượt định mức */
  soVuot: number
  tietVuot: number
  soVuot50: number
  soQua2: number
  /** Quỹ tiết tư vấn học sinh của trường và số đã giảm */
  quyTuVan: number
  tuVanDaDung: number
  /** Số giáo viên chủ nhiệm đang làm việc (không tính người nghỉ thai sản) */
  soChuNhiem: number
  /** Tổng tiết/tuần theo quy mô lớp và tổng tiết đã phân công của mọi người, kể cả cán bộ quản lý, Tổng phụ trách Đội */
  tongTietQuyMo: number
  tongPhanCong: number
  /** Phần của tongPhanCong không thuộc môn nào: tiết của cán bộ quản lý, Tổng phụ trách Đội chưa ghi môn */
  tietNgoaiMon: number
  /** Nội dung buổi 2 trường đã ghi (tiểu học) */
  buoi2: TietBuoi2[]
  /** Có ghi tiết buổi 2 của từng người ở bảng phân công: tiết buổi 2 của môn lấy theo đó, không lấy theo bảng nội dung */
  buoi2TheoNguoi: boolean
  /** Nghỉ thai sản toàn trường */
  soNghi: number
  canThay: number
  chuaThay: number
  /** Khai tiết theo từng môn (THCS): 'DU' mọi giáo viên có tiết đều khai theo môn, 'MOT_PHAN', 'KHONG'; cấp không áp dụng = undefined */
  khaiTheoMon?: 'DU' | 'MOT_PHAN' | 'KHONG'
  /** Tổng hợp nhu cầu theo quy mô lớp, phân công hiện nay, thừa thiếu giáo viên */
  canDoi: CanDoiTt99
  /** Cảnh báo cấp trường */
  luuY: string[]
}

/** Cân đối tiết dạy và giáo viên của một trường (tiết/tuần). Quy ra người = số tiết ÷ dinhMucGv */
export interface CanDoiTt99 {
  dinhMucGv: number
  soGv: number
  /** Đã khai đủ tiết dạy của mọi người - chưa đủ thì số thừa thiếu chưa dùng được */
  daKhaiDu: boolean
  /** Nhu cầu theo quy mô lớp */
  nhuCau: number
  /** Phần hiệu trưởng, phó hiệu trưởng, Tổng phụ trách Đội đảm nhận theo định mức */
  cbqlDamNhan: number
  /** Giáo viên cần đảm nhận = nhuCau - cbqlDamNhan */
  gvCanDay: number
  /** Giáo viên hiện có phải dạy sau khi trừ tiết giảm, tiết quy đổi */
  gvPhaiDay: number
  /** Đã giao cho giáo viên đang làm việc, kể cả tiết dạy thay người nghỉ thai sản */
  gvPhanCong: number
  /** Giáo viên đang nghỉ thai sản: số người và tiết định mức của họ (đã nằm trong gvPhaiDay) */
  soGvNghi: number
  gvNghi: number
  /** Trong gvPhanCong: tiết của người nghỉ thai sản đang có người dạy thay, và chưa có người dạy */
  dangDayThay: number
  chuaThay: number
  /** gvPhaiDay - gvCanDay: dương = thừa giáo viên so với quy mô lớp, âm = thiếu */
  theoQuyMo: number
  /** (gvPhaiDay - gvNghi) - gvPhanCong, chỉ xét người đang làm việc: dương = chưa được giao đủ tiết (thừa theo phân công), âm = giao vượt (thiếu) */
  theoPhanCong: number
  /** Phân công cả trường - nhu cầu: dương = dạy thêm, âm = còn tiết chưa phân công */
  chenhPhanCong: number
}

/** Một dòng của bảng đối chiếu tiết thực dạy với tiết cần dạy theo số lớp (màn hình và Excel dùng chung) */
export interface DongThucDay {
  ma: string
  ten: string
  /** HOP_DONG: dòng ghi chú "Trong đó giáo viên hợp đồng" dưới môn (chỉ để hiển thị, không cộng vào tổng) */
  loai: 'TONG' | 'MON' | 'BUOI_2' | 'NGOAI_MON' | 'HOP_DONG'
  soNguoi?: number
  nghiTs?: number
  /** (1) tiết chương trình theo số lớp; (2) tiết buổi 2 trường ghi cho môn */
  chuongTrinh?: number
  buoi2?: number
  noiDungB2?: string
  /** (A) tiết cần dạy = chương trình + buổi 2 */
  can?: number
  tuDay?: number
  dayThay?: number
  /** (B) tiết thực dạy = tuDay + dayThay */
  thucDay?: number
  /** B - A */
  chenh?: number
  /** Tiểu học, trường ghi tiết buổi 2 theo từng người: (B) tách thành buổi 1 (gồm dạy thay) và buổi 2; chênh buổi 1 = B1 - (1), buổi 2 = B2 - (2) */
  b1?: number
  b2?: number
  chenh1?: number
  chenh2?: number
  /** Quy ra giáo viên: tiết giảm của giáo viên môn (G), giáo viên cần = (A + G) ÷ định mức tiết (C), theo TT 100 (D), C - D */
  giam?: number
  canGv?: number
  dm100?: number
  chenhGv?: number
  /** Kết quả bằng chữ và mức: đủ / dạy thêm, thiếu, cần kiểm tra */
  ketQua: string
  muc: 'DU' | 'THEM' | 'THIEU' | 'KIEM_TRA' | ''
  nguoiDay?: NguoiDayMon[]
  kiem?: number
  /** Giáo viên hợp đồng dạy môn: số người, tên, tiết (trong thucDay), phần buổi 2 */
  hdSo?: number
  hdTen?: string[]
  hdTiet?: number
  hdB2?: number
}

/**
 * Lập bảng đối chiếu tiết thực dạy theo môn. (A) = tiết chương trình (1) + tiết buổi 2 bảng "Nội dung tiết buổi 2" ghi cho môn (2);
 * (B) = tiết đang có người dạy (người đang làm việc và người dạy thay người nghỉ thai sản; dạy thay nằm trong phân công của môn).
 * Tiểu học ghi tiết buổi 2 theo từng người thì (B) tách buổi 1, buổi 2 để so riêng với (1), (2).
 * Tiết buổi 2 tối thiểu chưa chia nội dung cho môn đứng thành một dòng riêng, nên cột nào cộng dọc cũng bằng dòng tổng.
 */
export function bangThucDay(mon: DongMonTt99[], tietNgoaiMon: number, cap: CapPhoThong): DongThucDay[] {
  const so = (v: number) => r1(v).toLocaleString('vi-VN')
  const laTh = cap === 'TIEU_HOC'
  const dmTiet = TIET_TT99[cap]
  const quyNguoi = (can: number | undefined, giam: number, dm100: number | undefined) => {
    const canGv = can == null ? undefined : r1((can + giam) / dmTiet)
    return { giam: giam || undefined, canGv, dm100, chenhGv: canGv != null && dm100 != null ? r1(canGv - dm100) : undefined }
  }
  const nghiThieu = (v: number) => (v ? `; ${so(v)} tiết của người nghỉ thai sản chưa có người dạy` : '')
  const b2 = mon.find((m) => m.ma === BUOI_2)
  // Tách buổi 1, buổi 2 khi trường ghi tiết buổi 2 của từng người
  const tach = laTh && mon.some((m) => m.b2Day != null)
  const conB2 = r1(Math.max(0, (b2?.tietMon ?? 0) - mon.reduce((s, m) => s + (m.ma === BUOI_2 ? 0 : m.b2Ghi ?? 0), 0)))
  const xet = (chenh: number): [string, DongThucDay['muc']] => {
    if (Math.abs(chenh) < 0.05) return ['Đủ', 'DU']
    if (chenh < 0) return [`Thiếu ${so(-chenh)} tiết`, 'THIEU']
    if (!laTh) return [`Nhiều hơn ${so(chenh)} tiết, cần kiểm tra`, 'KIEM_TRA']
    return conB2 ? [`Dạy thêm ${so(chenh)} tiết, chưa ghi là tiết buổi 2`, 'KIEM_TRA'] : [`Nhiều hơn ${so(chenh)} tiết`, 'THEM']
  }
  // So riêng buổi 1 với chương trình, buổi 2 với nội dung trường ghi cho môn
  const xetTach = (c1: number | undefined, c2: number, coGhi: boolean): [string, DongThucDay['muc']] => {
    const p: string[] = []
    if (c1 != null && Math.abs(c1) >= 0.05) p.push(`Buổi 1 ${c1 < 0 ? 'thiếu' : 'nhiều hơn chương trình'} ${so(Math.abs(c1))} tiết`)
    if (Math.abs(c2) >= 0.05) p.push(coGhi ? `buổi 2 ${c2 < 0 ? 'thiếu' : 'nhiều hơn nội dung ghi'} ${so(Math.abs(c2))} tiết` : `buổi 2 dạy ${so(c2)} tiết, chưa ghi nội dung cho môn`)
    if (!p.length) return ['Đủ', 'DU']
    const muc: DongThucDay['muc'] = (c1 ?? 0) < -0.05 || c2 < -0.05 ? 'THIEU' : (c1 ?? 0) > 0.05 ? 'KIEM_TRA' : 'THEM'
    const t = p.join(', ')
    return [t[0].toUpperCase() + t.slice(1), muc]
  }
  const dong: DongThucDay[] = []
  for (const m of mon) {
    if (m.ma === BUOI_2) continue
    const thucDay = r1(m.tuDay + m.dayThay)
    const can2 = laTh ? m.b2Ghi : undefined
    const can = m.tietMon == null && !can2 ? undefined : r1((m.tietMon ?? 0) + (can2 ?? 0))
    const chenh = can == null ? undefined : r1(thucDay - can)
    const day2 = tach ? r1(m.b2Day ?? 0) : undefined
    const day1 = day2 == null ? undefined : r1(thucDay - day2)
    const chenh1 = day1 == null || m.tietMon == null ? undefined : r1(day1 - m.tietMon)
    const chenh2 = day2 == null ? undefined : r1(day2 - (can2 ?? 0))
    const [ketQua, muc]: [string, DongThucDay['muc']] = chenh == null ? [thucDay ? 'Ngoài chương trình' : '', ''] : chenh2 != null ? xetTach(chenh1, chenh2, can2 != null) : xet(chenh)
    dong.push({ ma: m.ma, ten: m.ten, loai: 'MON', soNguoi: m.soNguoi || undefined, nghiTs: m.nghiTs || undefined, chuongTrinh: m.tietMon, buoi2: can2, noiDungB2: m.noiDungB2, can, tuDay: r1(m.tuDay), dayThay: r1(m.dayThay), thucDay, chenh, b1: day1, b2: day2, chenh1, chenh2, ketQua: ketQua + nghiThieu(m.chuaThay), muc, nguoiDay: m.nguoiDay, kiem: m.kiem, ...quyNguoi(can, m.giam, m.dm100), hdSo: m.hdSo, hdTen: m.hdTen, hdTiet: m.hdTiet, hdB2: tach && m.hdTiet ? r1(m.hdB2 ?? 0) : undefined })
  }
  if (tietNgoaiMon) {
    // Tiểu học: cán bộ quản lý, Tổng phụ trách Đội dạy trực tiếp là người dạy, không phải nội dung riêng; không có tiết cần dạy riêng,
    // tiết của họ đỡ cho giáo viên (phần buổi 1 giáo viên Văn hóa dạy bớt tương ứng)
    const day2 = tach ? r1(b2?.b2Day ?? 0) : undefined
    const day1 = day2 == null ? undefined : r1(tietNgoaiMon - day2)
    const ketQuaTh = (): [string, DongThucDay['muc']] => {
      if (day2 == null) return [`Dạy trực tiếp ${so(tietNgoaiMon)} tiết`, '']
      const p = [day1 ? `buổi 1 ${so(day1)} tiết (giáo viên Văn hóa dạy bớt tương ứng)` : '', day2 ? `buổi 2 ${so(day2)} tiết` : ''].filter(Boolean)
      return [`Dạy trực tiếp ${so(tietNgoaiMon)} tiết: ${p.join(', ')}`, '']
    }
    const [ketQua, muc]: [string, DongThucDay['muc']] = laTh ? ketQuaTh() : ['Chưa ghi dạy môn nào', 'KIEM_TRA']
    dong.push({ ma: 'NGOAI_MON', ten: 'Cán bộ quản lý, Tổng phụ trách Đội dạy trực tiếp', loai: 'NGOAI_MON', tuDay: tietNgoaiMon, thucDay: tietNgoaiMon, chenh: tietNgoaiMon, b1: day1, b2: day2, chenh1: day1, chenh2: day2, ketQua, muc })
  }
  if (conB2) {
    const coGhi = mon.some((m) => m.b2Ghi != null)
    dong.push({
      ma: BUOI_2, ten: coGhi ? 'Tiết buổi 2 tối thiểu chưa chia nội dung cho môn' : 'Tiết buổi 2 tối thiểu (chưa chia nội dung cho môn)', loai: 'BUOI_2', buoi2: conB2, can: conB2, tuDay: 0, thucDay: 0, chenh: -conB2,
      ...(tach ? { b1: 0, b2: 0, chenh2: -conB2 } : {}),
      ketQua: tach ? 'Chia vào bảng "Nội dung tiết buổi 2" để so với tiết buổi 2 từng môn đang dạy' : 'Ghi tiết buổi 2 của từng người ở cột "Số tiết dạy tăng cường (buổi 2)"', muc: 'KIEM_TRA', ...quyNguoi(conB2, 0, undefined),
    })
  }
  const t = (f: (d: DongThucDay) => number | undefined) => r1(dong.reduce((s, d) => s + (f(d) ?? 0), 0))
  const can = t((d) => d.can), thucDay = t((d) => d.thucDay), chenh = r1(thucDay - can)
  const canGv = t((d) => d.canGv), dm100 = t((d) => d.dm100)
  const tong: DongThucDay = {
    ma: 'tong', ten: 'CỘNG TOÀN TRƯỜNG', loai: 'TONG', soNguoi: t((d) => d.soNguoi), nghiTs: t((d) => d.nghiTs) || undefined,
    chuongTrinh: t((d) => d.chuongTrinh), buoi2: t((d) => d.buoi2) || undefined, can: can || undefined, tuDay: t((d) => d.tuDay), dayThay: t((d) => d.dayThay), thucDay,
    chenh: can ? chenh : undefined,
    ...(tach ? { b1: t((d) => d.b1), b2: t((d) => d.b2), chenh1: r1(t((d) => d.b1) - t((d) => d.chuongTrinh)), chenh2: r1(t((d) => d.b2) - t((d) => d.buoi2)) } : {}),
    giam: t((d) => d.giam) || undefined, canGv: canGv || undefined, dm100: dm100 || undefined, chenhGv: canGv && dm100 ? r1(canGv - dm100) : undefined,
    hdSo: t((d) => d.hdSo) || undefined, hdTen: dong.flatMap((d) => d.hdTen ?? []).filter((x, i, a) => a.indexOf(x) === i), hdTiet: t((d) => d.hdTiet) || undefined, hdB2: tach ? t((d) => d.hdB2) || undefined : undefined,
    ketQua: !can ? '' : Math.abs(chenh) < 0.05 ? 'Đủ' : chenh > 0 ? `Nhiều hơn ${so(chenh)} tiết` : `Thiếu ${so(-chenh)} tiết`,
    muc: !can ? '' : Math.abs(chenh) < 0.05 ? 'DU' : chenh > 0 ? 'THEM' : 'THIEU',
  }
  // Ghi rõ tiết dạy kiêm là tạm tính
  for (const d of dong) if (d.kiem) d.ketQua += d.kiem > 0 ? ` (${so(d.kiem)} tiết do giáo viên Văn hóa dạy kiêm, tạm tính)` : ` (đã chuyển ${so(-d.kiem)} tiết dạy kiêm sang môn không có giáo viên riêng)`
  return [tong, ...dong]
}

/**
 * Chèn dòng ghi chú "Trong đó giáo viên hợp đồng" ngay dưới dòng tổng và dưới mỗi môn có giáo viên hợp đồng dạy (màn hình, Excel).
 * Dòng ghi chú cho biết bỏ phần giáo viên hợp đồng ra thì môn thiếu bao nhiêu tiết; không cộng vào tổng.
 */
export function chenDongHopDong(ds: DongThucDay[]): DongThucDay[] {
  const so = (v: number) => r1(v).toLocaleString('vi-VN')
  return ds.flatMap((d) => {
    if (!d.hdTiet || (d.loai !== 'MON' && d.loai !== 'TONG')) return [d]
    const khong = d.chenh == null ? undefined : r1(d.chenh - d.hdTiet)
    const ketQua = khong == null ? '' : khong < -0.05 ? `Không có giáo viên hợp đồng thì thiếu ${so(-khong)} tiết` : 'Không có giáo viên hợp đồng vẫn đủ'
    const b2 = d.b2 == null ? undefined : r1(d.hdB2 ?? 0)
    const hd: DongThucDay = {
      ma: `HD__${d.ma}`, ten: d.loai === 'TONG' ? `Trong đó giáo viên hợp đồng (${d.hdSo} người)` : `Trong đó giáo viên hợp đồng: ${(d.hdTen ?? []).join(', ')}`,
      loai: 'HOP_DONG', soNguoi: d.hdSo, thucDay: d.hdTiet, b1: b2 == null ? undefined : r1(d.hdTiet - b2), b2, ketQua, muc: '',
    }
    return [d, hd]
  })
}

/**
 * Giải thích vì sao cả trường thừa, thiếu bao nhiêu tiết (cột B - A của dòng tổng): tách thành (1) môn dạy chưa đủ tiết cần dạy,
 * (2) phần dạy nhiều hơn tiết cần dạy của từng môn và của cán bộ quản lý, Tổng phụ trách Đội, (3) tiết buổi 2 chưa ghi người dạy.
 * Tiểu học: (2) chính là tiết buổi 2 thực tế, so với (3) để biết buổi 2 đủ hay thiếu; chỗ thiếu thật nằm ở (1).
 * THCS: chỉ ra tiết dạy thay chưa ghi môn (đang tạm tính vào môn của người nghỉ), tiết cán bộ quản lý chưa ghi môn, tiết cán bộ quản lý
 * đã tính vào môn nào, Giáo dục địa phương, HĐTN-HN thiếu trong khi môn khác dạy nhiều hơn; phần dạy nhiều hơn cần giải trình.
 */
export function giaiThichChenhTong(ds: DongThucDay[], cap: CapPhoThong, noi = 'trường'): string[] {
  const tong = ds.find((d) => d.loai === 'TONG')
  if (!tong?.can) return []
  const so = (v: number) => r1(v).toLocaleString('vi-VN')
  const dau = (v: number) => `${v > 0 ? '+' : '-'}${so(Math.abs(v))}`
  const tenNgan = (d: DongThucDay) => (d.loai === 'NGOAI_MON' ? 'cán bộ quản lý, TPT' : d.ten.split(' - ')[0])
  const thieu = ds.filter((d) => d.loai === 'MON' && (d.chenh ?? 0) < -0.05)
  const nhieu = ds.filter((d) => (d.loai === 'MON' || d.loai === 'NGOAI_MON') && (d.chenh ?? 0) > 0.05)
  const conB2 = ds.find((d) => d.loai === 'BUOI_2')?.can ?? 0
  const c = (x: DongThucDay[]) => r1(x.reduce((s, d) => s + (d.chenh ?? 0), 0))
  if ((tong.thucDay ?? 0) < tong.can * 0.5) return [`Cả ${noi} mới khai ${so(tong.thucDay ?? 0)}/${so(tong.can)} tiết cần dạy: còn giáo viên chưa khai tiết dạy, khai đủ rồi mới tách được vì sao chênh lệch.`]
  // Tiểu học ghi buổi 2 theo từng người: so riêng buổi 1 với chương trình, buổi 2 với nội dung trường ghi cho môn
  if (cap === 'TIEU_HOC' && tong.b2 != null) {
    const kt = (v: number) => (Math.abs(v) < 0.05 ? 'đủ' : v < 0 ? `thiếu ${so(-v)} tiết` : `nhiều hơn ${so(v)} tiết`)
    const ke = (x: DongThucDay[], f: (d: DongThucDay) => number) => x.map((d) => `${tenNgan(d)} ${dau(f(d))}`).join(', ')
    const mon = ds.filter((d) => d.loai === 'MON')
    const kq = [`Cả ${noi} ${Math.abs(tong.chenh ?? 0) < 0.05 ? 'đủ tiết' : (tong.chenh ?? 0) < 0 ? `thiếu ${so(-(tong.chenh ?? 0))} tiết` : `nhiều hơn ${so(tong.chenh ?? 0)} tiết`}: buổi 1 ${kt(tong.chenh1 ?? 0)} so với chương trình ${so(tong.chuongTrinh ?? 0)} tiết; buổi 2 ${kt(tong.chenh2 ?? 0)} so với ${so(tong.buoi2 ?? 0)} tiết cần dạy (đã ghi người dạy ${so(tong.b2)} tiết).`]
    const ngoai = ds.find((d) => d.loai === 'NGOAI_MON')
    const thieu1 = mon.filter((d) => (d.chenh1 ?? 0) < -0.05), nhieu1 = mon.filter((d) => (d.chenh1 ?? 0) > 0.05)
    if (thieu1.length || nhieu1.length || ngoai?.b1) {
      kq.push(`Buổi 1: ${[
        thieu1.length ? `thiếu ${thieu1.map((d) => `${tenNgan(d)} ${so(-d.chenh1!)}`).join(', ')}` : '',
        nhieu1.length ? `nhiều hơn chương trình ${ke(nhieu1, (d) => d.chenh1!)} (nếu là tiết buổi 2 thì ghi vào cột "Số tiết dạy tăng cường (buổi 2)")` : '',
        ngoai?.b1 ? `cán bộ quản lý, Tổng phụ trách Đội dạy ${so(ngoai.b1)} tiết (giáo viên Văn hóa dạy bớt tương ứng)` : '',
      ].filter(Boolean).join('; ')}.`)
    }
    const lech2 = mon.filter((d) => Math.abs(d.chenh2 ?? 0) > 0.05)
    const conB2 = ds.find((d) => d.loai === 'BUOI_2')?.can ?? 0
    if (lech2.length || conB2 || ngoai?.b2) {
      kq.push(`Buổi 2: ${[
        lech2.length ? `so với nội dung trường ghi cho môn ${ke(lech2, (d) => d.chenh2!)}` : '',
        ngoai?.b2 ? `cán bộ quản lý, Tổng phụ trách Đội dạy ${so(ngoai.b2)} tiết` : '',
        conB2 ? `còn ${so(conB2)} tiết tối thiểu chưa chia nội dung cho môn (chia ở bảng "Nội dung tiết buổi 2")` : '',
      ].filter(Boolean).join('; ')}.`)
    }
    // Phần Văn hóa do cán bộ quản lý, Tổng phụ trách Đội dạy buổi 1 không phải thiếu thật
    const that = thieu1.map((d) => ({ d, v: r1(-d.chenh1! - (d.ma === 'VAN_HOA' ? ngoai?.b1 ?? 0 : 0)) })).filter((x) => x.v > 0.05)
    if (that.length) kq.push(`Chỗ thiếu thật ở buổi 1: ${that.map((x) => `${tenNgan(x.d)} ${so(x.v)} tiết`).join(', ')}${ngoai?.b1 && thieu1.some((d) => d.ma === 'VAN_HOA') ? ' (Văn hóa đã trừ phần cán bộ quản lý, Tổng phụ trách Đội dạy)' : ''} - kiểm tra ai đang dạy hoặc còn lớp chưa có người dạy.`)
    else if (thieu1.length) kq.push('Buổi 1 không thiếu thật: phần Văn hóa còn thiếu do cán bộ quản lý, Tổng phụ trách Đội dạy.')
    return kq
  }
  const tThieu = c(thieu), tNhieu = c(nhieu), chenh = tong.chenh ?? 0
  const ket = Math.abs(chenh) < 0.05 ? 'đủ tiết' : chenh < 0 ? `thiếu ${so(-chenh)} tiết` : `nhiều hơn ${so(chenh)} tiết`
  const phan = [
    thieu.length ? `môn dạy chưa đủ tiết cần dạy ${dau(tThieu)} (${thieu.map((d) => `${tenNgan(d)} ${dau(d.chenh!)}`).join(', ')})` : '',
    nhieu.length ? `dạy nhiều hơn tiết cần dạy ${dau(tNhieu)} (${nhieu.map((d) => `${tenNgan(d)} ${dau(d.chenh!)}`).join(', ')})` : '',
    conB2 ? `tiết buổi 2 chưa ghi người dạy -${so(conB2)}` : '',
  ].filter(Boolean)
  if (!phan.length) return []
  const kq = [`Cả ${noi} ${ket}, gồm: ${phan.join('; ')}.`]
  if (cap === 'TIEU_HOC' && conB2) {
    const du = r1(tNhieu - conB2)
    kq.push(`Phần dạy nhiều hơn chương trình (${so(tNhieu)} tiết) chính là tiết buổi 2 đang dạy, so với ${so(conB2)} tiết buổi 2 chưa ghi người dạy: ${Math.abs(du) < 0.05 ? 'vừa đủ' : du > 0 ? `dư ${so(du)} tiết` : `còn thiếu ${so(-du)} tiết buổi 2`}.`)
  }
  if (cap !== 'TIEU_HOC') {
    // Dạy thay chưa ghi môn: tạm tính vào môn của người nghỉ, môn đó dễ nhiều hơn còn môn thật sự được dạy thay thì thiếu
    const lech = ds.filter((d) => d.loai === 'MON' && Math.abs(d.chenh ?? 0) > 0.05)
    const nhom = new Map<string, { mon: string; tiet: number; ai: string[] }>()
    for (const d of lech) {
      for (const x of d.nguoiDay ?? []) {
        if (!x.doan) continue
        const [ai, nghi] = x.ten.replace(' (chưa ghi môn)', '').split(' dạy thay ')
        const g = nhom.get(nghi) ?? { mon: tenNgan(d), tiet: 0, ai: [] }
        g.tiet += x.tiet
        g.ai.push(`${ai} ${so(x.tiet)}`)
        nhom.set(nghi, g)
      }
    }
    if (nhom.size) kq.push(`Dạy thay chưa ghi môn, đang tạm tính vào môn chính của người nghỉ: ${[...nhom].map(([nghi, g]) => `${so(g.tiet)} tiết dạy thay ${nghi} (${g.ai.join(', ')}) tính vào ${g.mon}`).join('; ')}. Dạy môn khác thì ghi rõ môn ở phần dạy thay, số tiết sẽ chuyển sang đúng môn.`)
    const ngoaiMon = ds.find((d) => d.loai === 'NGOAI_MON')
    if (ngoaiMon?.thucDay) kq.push(`${so(ngoaiMon.thucDay)} tiết của cán bộ quản lý, Tổng phụ trách Đội chưa ghi dạy môn nào: ghi rõ môn để tính vào tiết của môn đó.`)
    const cbql = ds.filter((d) => d.loai === 'MON').flatMap((d) => (d.nguoiDay ?? []).filter((x) => x.cbql).map((x) => `${x.ten.replace(' (chưa ghi môn)', '')} ${tenNgan(d)} ${so(x.tiet)}`))
    if (cbql.length) kq.push(`Cán bộ quản lý, Tổng phụ trách Đội dạy trực tiếp đã tính vào môn đã ghi: ${cbql.join(', ')}.`)
    const chung = thieu.filter((d) => TIET_CHUNG.some((x) => x.ma === d.ma))
    if (chung.length && nhieu.length) kq.push(`${chung.map(tenNgan).join(', ')} thiếu ${so(-c(chung))} tiết trong khi môn khác dạy nhiều hơn: kiểm tra giáo viên có ghi tiết các nội dung này vào môn chính của mình không, ghi tách sang đúng cột.`)
    if (nhieu.length) kq.push(`Tiết cần dạy của THCS chỉ tính chương trình theo số lớp, chưa gồm buổi 2, ôn thi, bồi dưỡng: phần dạy nhiều hơn (${dau(tNhieu)} tiết) trường giải trình là tiết tăng cường, ôn thi, bồi dưỡng hay khai trùng.`)
  }
  if (thieu.length) kq.push(`${cap === 'TIEU_HOC' ? 'Chỗ thiếu thật' : 'Môn còn thiếu tiết'}: ${thieu.map((d) => `${tenNgan(d)} ${so(-d.chenh!)} tiết`).join(', ')} so với tiết cần dạy - kiểm tra ai đang dạy (giáo viên môn khác dạy kiêm thì ghi thêm môn đó ở người dạy), hoặc còn lớp chưa có người dạy.`)
  return kq
}

/** Tiểu học: mỗi môn đang dạy nhiều hơn chương trình bao nhiêu tiết = tiết buổi 2 thực tế */
export function tietDayThemTheoMon(dong: DongThucDay[]): Map<string, number> {
  return new Map(dong.filter((d) => d.loai === 'MON' || d.loai === 'NGOAI_MON').map((d) => [d.ma, r1(Math.max(0, (d.thucDay ?? 0) - (d.chuongTrinh ?? 0)))]))
}

const congNghi = (ds: NguoiTt99[]) => ({
  nghiTs: ds.filter((n) => n.nghi).length,
  canThay: r1(ds.reduce((s, n) => s + (n.nghi?.canThay ?? 0), 0)),
  chuaThay: r1(ds.reduce((s, n) => s + (n.nghi?.chuaThay ?? 0), 0)),
})

const THU_TU: VaiTroTt99[] = ['HT', 'PHT', 'TPT', 'GV']

/**
 * Tính cho một trường. `khai`: bản khai theo id viên chức (thiếu thì lấy mặc định theo hồ sơ).
 * `tietMon`: số tiết/tuần của từng môn theo quy mô lớp (từ rà soát định mức TT 100), `coMat`: số người đang có ở vị trí hỗ trợ.
 */
export function tinhTruongTt99(
  bc: BoiCanhTruong, nhanSu: VienChuc[], layChucDanh: (id?: string) => ChucDanhTra | undefined,
  khai: Record<string, PhanCongGv> | undefined, tietMon: Record<string, number | undefined> = {}, coMat: { thietBi?: number; cntt?: number } = {}, buoi2: TietBuoi2[] = [],
  gv100: Record<string, number> = {},
): KetQuaTruongTt99 {
  const nguoi: NguoiTt99[] = []
  // Gom phần dạy thay theo người nhận (khai ở dòng của người nghỉ)
  const thay = new Map<string, NhanDayThay[]>()
  for (const vc of nhanSu) {
    const ts = khai?.[vc.id]?.nghiThaiSan
    if (!ts || !vaiTroTt99(vc, layChucDanh(vc.chucDanhId))) continue
    const soTuan = soTuanNghi(ts, bc.namHoc)
    if (!soTuan) continue
    for (const x of ts.dayThay) if (x.vcId && x.tiet) thay.set(x.vcId, [...(thay.get(x.vcId) ?? []), { nguoiNghi: vietHoaDauTu(`${vc.ho} ${vc.ten}`.trim()), tiet: x.tiet, tu: ts.tu, den: ts.den, soTuan, mon: monDayThay(x, khai![vc.id], vc.monDay) }])
  }
  for (const vc of nhanSu) {
    const vt = vaiTroTt99(vc, layChucDanh(vc.chucDanhId))
    if (!vt) continue
    nguoi.push(tinhNguoiTt99(vc, vt, bc, khai?.[vc.id] ?? phanCongMacDinh(vc), thay.get(vc.id)))
  }
  const thuTuMon = MON_GIANG_DAY[bc.cap].map((m) => m.ma)
  const viTriMon = (n: NguoiTt99) => { const i = thuTuMon.indexOf(n.mon ?? ''); return i < 0 ? 99 : i }
  nguoi.sort((a, b) => THU_TU.indexOf(a.vaiTro) - THU_TU.indexOf(b.vaiTro) || viTriMon(a) - viTriMon(b)
    || a.vc.ten.localeCompare(b.vc.ten, 'vi') || a.vc.ho.localeCompare(b.vc.ho, 'vi'))

  // Tiết từng người quy về môn được dạy: có khai theo môn thì theo bản khai, chưa khai thì coi như dạy môn ghi trong hồ sơ
  // Môn chính (vị trí việc làm) giữ nguyên; chỉ coi là có khai theo môn khi có người ghi tiết ở môn khác môn chính của mình
  const coKhaiMon = nguoi.some((n) => n.tietTheoMon.some((x) => !(n.vaiTro === 'GV' && x.ma === n.mon)))
  const theoMon = (n: NguoiTt99) => (n.nghi ? [] : n.tietTheoMon.length ? n.tietTheoMon : n.vaiTro === 'GV' && n.mon && n.tietDay ? [{ ma: n.mon, tiet: n.tietDay }] : [])
  // Cấp có khai theo môn (THCS): luôn cộng tiết từng môn của mọi người để so với tiết của môn theo số lớp - phát hiện nhập sai
  const tinhTheoMon = coKhaiMon || monKhaiTt99(bc.cap).length > 0
  const daDay = new Map<string, { tong: number; thay: number; khac: number; nguoi: NguoiDayMon[]; hd: number; hdTen: Set<string> }>()
  const ghiHd = (c: { hd: number; hdTen: Set<string> }, vc: VienChuc | undefined, tiet: number) => {
    if (!vc || !laHopDongTt99(vc) || !tiet) return
    c.hd += tiet
    c.hdTen.add(vietHoaDauTu(`${vc.ho} ${vc.ten}`.trim()))
  }
  for (const n of nguoi) {
    for (const x of theoMon(n)) {
      const c = daDay.get(x.ma) ?? { tong: 0, thay: 0, khac: 0, nguoi: [], hd: 0, hdTen: new Set() }
      ghiHd(c, n.vc, x.tiet || 0)
      const ngoai = !(n.vaiTro === 'GV' && n.mon === x.ma)
      c.tong += x.tiet || 0
      if (ngoai) c.khac += x.tiet || 0
      if (x.tiet) c.nguoi.push({ ten: vietHoaDauTu(`${n.vc.ho} ${n.vc.ten}`.trim()), tiet: x.tiet, ngoai, monChinh: n.tenMon, ...(n.vaiTro !== 'GV' ? { cbql: true } : {}) })
      daDay.set(x.ma, c)
    }
  }
  // Lớp của người nghỉ thai sản: tính cho người dạy thay (trong trường hoặc ngoài trường), phần chưa có người dạy thì môn còn thiếu
  for (const n of nguoi) {
    if (!n.nghi) continue
    for (const x of n.nghi.khai.dayThay) {
      const ma = monDayThay(x, n.pc, n.vaiTro === 'GV' ? n.mon : undefined)
      if (!ma || !x.tiet) continue
      const p = x.vcId ? nguoi.find((y) => y.vc.id === x.vcId) : undefined
      const ngoai = !(p && p.vaiTro === 'GV' && p.mon === ma)
      const c = daDay.get(ma) ?? { tong: 0, thay: 0, khac: 0, nguoi: [], hd: 0, hdTen: new Set() }
      ghiHd(c, p?.vc, x.tiet)
      c.tong += x.tiet
      c.thay += x.tiet
      if (ngoai) c.khac += x.tiet
      // Không ghi môn và người nghỉ không khai đúng một môn: tạm tính vào môn chính của người nghỉ
      const doan = !x.mon && n.pc.tietTheoMon?.length !== 1
      c.nguoi.push({ ten: `${x.ten}${x.vcId ? '' : ' (ngoài trường)'} dạy thay ${vietHoaDauTu(`${n.vc.ho} ${n.vc.ten}`.trim())}${doan ? ' (chưa ghi môn)' : ''}`, tiet: x.tiet, ngoai, monChinh: p?.tenMon ?? 'ngoài trường', ...(p && p.vaiTro !== 'GV' ? { cbql: true } : {}), ...(doan ? { doan: true } : {}) })
      daDay.set(ma, c)
    }
  }
  const soDay = (ma: string) => {
    const d = daDay.get(ma)
    return {
      nguoiDay: d?.nguoi ?? [], tuDay: r1((d?.tong ?? 0) - (d?.thay ?? 0)), dayThay: r1(d?.thay ?? 0),
      ...(d?.hd ? { hdSo: d.hdTen.size, hdTen: [...d.hdTen], hdTiet: r1(d.hd) } : {}),
      ...(tinhTheoMon ? { dayMon: r1(d?.tong ?? 0), monKhac: r1(d?.khac ?? 0) } : {}),
    }
  }

  const mon: DongMonTt99[] = []
  for (const m of [...MON_GIANG_DAY[bc.cap].filter((x) => x.ma !== 'TONG_PHU_TRACH'), { ma: '', ten: 'Chưa phân công môn' }]) {
    const ds = nguoi.filter((n) => n.vaiTro === 'GV' && (m.ma ? n.mon === m.ma : !thuTuMon.includes(n.mon ?? '')))
    if (!ds.length && tietMon[m.ma] == null && !gv100[m.ma]) continue
    // Tại thời điểm rà soát: người nghỉ thai sản không tính tiết phải dạy, tiết của họ nằm ở người dạy thay
    const lam = ds.filter((n) => !n.nghi)
    const nangLuc = r1(lam.reduce((s, n) => s + Math.max(0, n.dinhMuc - n.giamKiem - n.giamConNho - n.tietKhac), 0))
    const phanCong = r1(lam.reduce((s, n) => s + (n.tietDay ?? 0) + n.tietThay, 0))
    const giam = r1(lam.reduce((s, n) => s + n.dinhMuc, 0) - nangLuc)
    const dungMon = lam.reduce((s, n) => s + theoMon(n).filter((x) => x.ma === m.ma).reduce((a, x) => a + (x.tiet || 0), 0) + n.nhanThay.filter((x) => x.mon === m.ma).reduce((a, x) => a + x.tiet, 0), 0)
    const dayThem = tinhTheoMon && m.ma ? r1(Math.max(0, phanCong - dungMon)) : tietMon[m.ma] == null ? 0 : r1(Math.max(0, phanCong - tietMon[m.ma]!))
    mon.push({ ma: m.ma || 'CHUA', ten: m.ten, soNguoi: ds.length, tietMon: tietMon[m.ma], nangLuc, giam, dm100: m.ma ? gv100[m.ma] : undefined, phanCong, dayThem, ...(m.ma ? soDay(m.ma) : { tuDay: r1(lam.reduce((s, n) => s + (n.tietTheoMon.length ? 0 : n.tietDay ?? 0), 0)), dayThay: 0 }), du: r1(nangLuc - phanCong), ...congNghi(ds) })
  }

  const dongChung = (ma: string, ten: string): DongMonTt99 => ({ ma, ten, soNguoi: 0, tietMon: tietMon[ma], nangLuc: 0, giam: 0, dm100: gv100[ma], phanCong: 0, dayThem: 0, ...soDay(ma), du: 0, ...congNghi([]) })
  for (const m of TIET_CHUNG) if (tietMon[m.ma]) mon.push(dongChung(m.ma, m.ten))
  if (tinhTheoMon && daDay.get(MON_NGOAI_CT)?.tong) mon.push(dongChung(MON_NGOAI_CT, `${TEN_NGOAI_CT} (ngoài chương trình)`))

  // Tiết buổi 2 trường ghi theo nội dung: cộng vào môn có giáo viên đảm nhận nội dung đó
  const ghiB2 = tietMon[BUOI_2] ? buoi2.filter((x) => x.tiet > 0 && NOI_DUNG_BUOI_2.some((n) => n.ma === x.ma)) : []
  const coNguoiB2 = !!tietMon[BUOI_2] && nguoi.some((n) => n.tietBuoi2 != null)
  for (const m of mon) {
    // Người nghỉ thai sản vẫn tính: tiết buổi 2 của họ do người dạy thay đảm nhận
    if (coNguoiB2) {
      m.b2Day = r1(nguoi.filter((n) => (n.vaiTro !== 'GV' ? BUOI_2 : thuTuMon.includes(n.mon ?? '') ? n.mon : 'CHUA') === m.ma).reduce((s, n) => s + (n.tietBuoi2 ?? 0), 0))
      m.buoi2 = m.b2Day || undefined
      if (m.hdTiet) m.hdB2 = r1(nguoi.filter((n) => n.vaiTro === 'GV' && n.mon === m.ma && laHopDongTt99(n.vc)).reduce((s, n) => s + (n.tietBuoi2 ?? 0), 0))
    }
    const ds = ghiB2.flatMap((x) => NOI_DUNG_BUOI_2.filter((n) => n.ma === x.ma && n.mon === (m.ma === BUOI_2 ? CBQL_DAY : m.ma)).map((n) => ({ ...n, tiet: x.tiet })))
    if (!ds.length) continue
    m.b2Ghi = r1(ds.reduce((s, x) => s + x.tiet, 0))
    if (!coNguoiB2) m.buoi2 = m.b2Ghi
    m.noiDungB2 = ds.map((x) => `${x.ngan} ${x.tiet.toLocaleString('vi-VN')}`).join('; ')
  }
  const tongNoiDungB2 = r1(ghiB2.reduce((s, x) => s + x.tiet, 0))
  const tongGhiB2 = r1(mon.reduce((s, m) => s + (m.buoi2 ?? 0), 0))

  // Tiểu học: môn không có giáo viên riêng (GDTC, Tin học...) do giáo viên Văn hóa dạy kiêm, chuyển tiết về đúng môn để không lẫn với tiết buổi 2
  const vh = bc.cap === 'TIEU_HOC' ? mon.find((m) => m.ma === 'VAN_HOA') : undefined
  if (vh) {
    for (const m of mon) {
      if (m === vh || m.ma === BUOI_2 || m.soNguoi || !m.tietMon || m.tuDay + m.dayThay > 0) continue
      // Chỉ lấy phần buổi 1 giáo viên Văn hóa dạy nhiều hơn chương trình; phần buổi 2 đã ghi riêng không phải dạy kiêm
      const kiem = r1(Math.min(m.tietMon, vh.tuDay, vh.tuDay + vh.dayThay - (vh.b2Day ?? 0) - (vh.tietMon ?? 0)))
      if (kiem <= 0) continue
      m.tuDay = kiem
      m.kiem = kiem
      vh.tuDay = r1(vh.tuDay - kiem)
      vh.kiem = r1((vh.kiem ?? 0) - kiem)
    }
  }

  const nghiTruong = congNghi(nguoi)
  // Điều 10 khoản 7 điểm c: trường chính và từng phân hiệu tính riêng, từ 28 lớp 08 tiết, dưới 28 lớp 04 tiết.
  // Quy mô lớp không tách theo phân hiệu nên lấy mức cao nhất có thể, tránh cảnh báo nhầm
  const soCoSo = 1 + bc.soPhanHieu
  const quyTuVan = 4 * soCoSo + 4 * Math.min(soCoSo, Math.floor(bc.tongLop / 28))
  const tietCua = (ma: string) => r1(nguoi.reduce((s, n) => s + (n.vaiTro === 'HT' || n.vaiTro === 'PHT' ? 0 : (n.pc.nhiemVu ?? []).filter((x) => x.ma === ma).reduce((a, x) => a + (x.tiet || 0), 0)), 0))
  const co = (ma: string) => nguoi.some((n) => (n.pc.nhiemVu ?? []).some((x) => x.ma === ma))
  const tuVanDaDung = tietCua('TU_VAN')
  const luuY: string[] = []
  if (tuVanDaDung > quyTuVan + 1e-9) luuY.push(`Tiết giảm cho tư vấn học sinh cả trường là ${tuVanDaDung}, vượt mức ${quyTuVan} tiết/tuần (Điều 10 khoản 7).`)
  if ((coMat.thietBi ?? 0) > 0 && (co('PHONG_BO_MON') || co('THIET_BI'))) luuY.push('Trường đã có người làm thiết bị, thí nghiệm nên giáo viên phụ trách phòng bộ môn, phòng thiết bị không được giảm tiết (Điều 10 khoản 5).')
  if ((coMat.cntt ?? 0) > 0 && co('CNTT')) luuY.push('Trường đã có người làm công nghệ thông tin và chuyển đổi số nên giáo viên phụ trách CNTT, phòng tin học không được giảm tiết (Điều 10 khoản 6).')
  // Chủ nhiệm so với số lớp: người đang nghỉ thai sản không tính, lớp của họ phải giao cho người khác
  const laChuNhiem = (n: NguoiTt99) => (n.pc.nhiemVu ?? []).some((x) => x.ma === 'CHU_NHIEM')
  const tenCua = (n: NguoiTt99) => vietHoaDauTu(`${n.vc.ho} ${n.vc.ten}`.trim())
  const soChuNhiem = nguoi.filter((n) => laChuNhiem(n) && !n.nghi).length
  const cnNghi = nguoi.filter((n) => laChuNhiem(n) && n.nghi)
  if (bc.tongLop && (soChuNhiem || cnNghi.length) && soChuNhiem !== bc.tongLop) {
    luuY.push(`Số giáo viên chủ nhiệm đang làm việc đã khai là ${soChuNhiem}, trường có ${bc.tongLop} lớp${soChuNhiem < bc.tongLop ? `: còn ${bc.tongLop - soChuNhiem} lớp chưa có chủ nhiệm` : `: khai thừa ${soChuNhiem - bc.tongLop} người`}.${cnNghi.length ? ` ${cnNghi.map(tenCua).join(', ')} đang nghỉ thai sản: giao lớp chủ nhiệm cho người khác và tích "Chủ nhiệm lớp" ở người đó.` : ''}`)
  }
  // Đối soát tiết của người nghỉ thai sản với tiết đã chuyển cho người dạy thay
  for (const n of nguoi) {
    if (n.nghi?.doiSoat.length) luuY.push(`${tenCua(n)} nghỉ thai sản, dạy thay chưa khớp: ${n.nghi.doiSoat.join('; ')}.`)
  }

  // Tiểu học: cán bộ quản lý, Tổng phụ trách Đội không dạy trực tiếp thì phải khai ở Quy đổi khác, không ghi vào Tiết dạy
  const keTen = (ma: MaCanhBao) => nguoi.filter((n) => n.canhBao.includes(ma)).map((n) => `${tenCua(n)} (${n.tenMon}${n.tietDay ? `, ${n.tietDay.toLocaleString('vi-VN')} tiết` : ''})`).join(', ')
  const chuaQuyDoi = keTen('NHAP_QUY_DOI')
  const chuaXacNhan = keTen('XAC_NHAN_DAY')
  // THCS: cán bộ quản lý, Tổng phụ trách Đội dạy trên lớp phải ghi rõ môn để tính vào tiết của môn đó
  if (monKhaiTt99(bc.cap).length) {
    const thieuMon = nguoi.filter((n) => n.vaiTro !== 'GV' && !n.nghi && (n.tietDay ?? 0) - n.tietTheoMon.reduce((s, x) => s + (x.tiet || 0), 0) > 0.05)
    if (thieuMon.length) luuY.push(`Cán bộ quản lý, Tổng phụ trách Đội có tiết dạy chưa ghi môn: ${thieuMon.map((n) => `${tenCua(n)} (${n.tenMon}, ${r1((n.tietDay ?? 0) - n.tietTheoMon.reduce((s, x) => s + (x.tiet || 0), 0)).toLocaleString('vi-VN')} tiết)`).join(', ')}. Ghi rõ dạy môn nào để tính vào tiết của môn đó.`)
  }
  if (chuaQuyDoi) luuY.push(`Không có tiết dạy trực tiếp và chưa đủ định mức: ${chuaQuyDoi}. Trường nhập số tiết quy đổi vào cột "Quy đổi khác".`)
  if (chuaXacNhan) luuY.push(`Chưa xác nhận tiết dạy trực tiếp: ${chuaXacNhan}. Có dạy trên lớp thì tích "Có dạy trực tiếp trên lớp"; không dạy thì chuyển số tiết sang cột "Quy đổi khác", để không cộng vào tiết thực dạy của trường.`)

  const canB2 = tietMon[BUOI_2] ?? 0
  if (canB2 && tongGhiB2 < canB2) luuY.push(`Tiết buổi 2 tối thiểu ${canB2.toLocaleString('vi-VN')} tiết/tuần, trường${tongGhiB2 ? ` mới ghi ${tongGhiB2.toLocaleString('vi-VN')} tiết, còn ${r1(canB2 - tongGhiB2).toLocaleString('vi-VN')} tiết` : ''} chưa ghi ai dạy, dạy nội dung gì: ghi số tiết của từng người ở cột "Số tiết dạy tăng cường (buổi 2)" và chia nội dung ở bảng "Nội dung tiết buổi 2".`)
  if (coNguoiB2 && tongNoiDungB2 && Math.abs(tongNoiDungB2 - tongGhiB2) > 0.05) luuY.push(`Tiết buổi 2 chưa khớp: phân công cho từng người ${tongGhiB2.toLocaleString('vi-VN')} tiết, bảng "Nội dung tiết buổi 2" ghi ${tongNoiDungB2.toLocaleString('vi-VN')} tiết.`)

  // So cả trường với nhu cầu theo số lớp và với phân công hiện nay
  const tongTietQuyMo = r1(mon.reduce((s, m) => s + (m.tietMon ?? 0), 0))
  // Đã phân công cả trường tại thời điểm rà soát: tiết của người đang làm việc và tiết lớp của người nghỉ đã có người dạy thay
  const tongPhanCong = r1(nguoi.reduce((s, n) => s + (n.nghi ? n.nghi.daThay : (n.tietDay ?? 0)), 0))
  const tietNgoaiMon = r1(Math.max(0, tongPhanCong - mon.reduce((s, m) => s + m.tuDay + m.dayThay, 0)))
  const dsGv = nguoi.filter((n) => n.vaiTro === 'GV')
  const dinhMucGv = TIET_TT99[bc.cap]
  const cbqlDamNhan = r1(nguoi.filter((n) => n.vaiTro !== 'GV').reduce((s, n) => s + Math.max(0, n.dinhMuc - n.tietKhac), 0)) // phần quy đổi không phải tiết đứng lớp
  const gvCanDay = r1(Math.max(0, tongTietQuyMo - cbqlDamNhan))
  const gvNghiDs = dsGv.filter((n) => n.nghi)
  // Người nghỉ thai sản tính đủ định mức (tiết giảm chủ nhiệm, kiêm nhiệm của họ đã chuyển cho người khác)
  const gvNghi = r1(gvNghiDs.reduce((s, n) => s + n.dinhMuc, 0))
  const gvDangLam = r1(mon.reduce((s, m) => s + m.nangLuc, 0))
  const gvPhaiDay = r1(gvDangLam + gvNghi)
  const gvPhanCong = r1(mon.reduce((s, m) => s + m.phanCong, 0))
  const canDoi: CanDoiTt99 = {
    dinhMucGv, soGv: dsGv.length, daKhaiDu: nguoi.length > 0 && nguoi.every((n) => n.tietDay != null),
    nhuCau: tongTietQuyMo, cbqlDamNhan, gvCanDay, gvPhaiDay, gvPhanCong, soGvNghi: gvNghiDs.length, gvNghi,
    dangDayThay: r1(nguoi.reduce((s, n) => s + (n.nghi?.daThay ?? 0), 0)), chuaThay: nghiTruong.chuaThay,
    theoQuyMo: r1(gvPhaiDay - gvCanDay), theoPhanCong: r1(gvDangLam - gvPhanCong), chenhPhanCong: r1(tongPhanCong - tongTietQuyMo),
  }
  if (canDoi.daKhaiDu) {
    const so = (v: number) => r1(v).toLocaleString('vi-VN')
    const nguoiTd = (v: number) => so(Math.abs(v) / dinhMucGv)
    // Chưa khai đủ chủ nhiệm thì thiếu phần giảm 04 tiết/lớp, số thừa bị tính cao hơn thực tế nên chưa báo thừa
    const duChuNhiem = soChuNhiem >= bc.tongLop
    const dangBao = (v: number) => v <= -dinhMucGv || (v >= dinhMucGv && duChuNhiem)
    if (tongTietQuyMo) {
      const mucCan = bc.cap === 'TIEU_HOC' ? 'mức tối thiểu theo số lớp' : 'chương trình theo số lớp, chưa gồm buổi 2, ôn thi, bồi dưỡng'
      if (tongPhanCong > tongTietQuyMo + Math.max(0, tongGhiB2 - canB2) + 0.5) luuY.push(`Đã phân công cả trường ${so(tongPhanCong)} tiết, nhiều hơn ${so(tongPhanCong - tongTietQuyMo)} tiết so với ${so(tongTietQuyMo)} tiết (${mucCan}): trường kiểm tra có khai trùng hay không, hoặc giải trình phần tiết dạy thêm.`)
      const v = canDoi.theoQuyMo
      if (dangBao(v)) luuY.push(`Theo quy mô lớp, trường ${v > 0 ? 'thừa' : 'thiếu'} khoảng ${nguoiTd(v)} giáo viên: ${dsGv.length} giáo viên phải dạy ${so(gvPhaiDay)} tiết sau khi trừ giảm, ${v > 0 ? 'nhiều' : 'ít'} hơn ${so(Math.abs(v))} tiết so với ${so(gvCanDay)} tiết giáo viên cần đảm nhận (${so(tongTietQuyMo)} tiết theo số lớp trừ ${so(cbqlDamNhan)} tiết của cán bộ quản lý, Tổng phụ trách Đội). Tính cả ${gvNghiDs.length} người đang nghỉ thai sản.`)
    }
    const p = canDoi.theoPhanCong
    if (dangBao(p)) {
      luuY.push(p > 0
        ? `Theo phân công hiện nay, trường thừa khoảng ${nguoiTd(p)} giáo viên: giáo viên đang làm việc phải dạy ${so(gvDangLam)} tiết nhưng mới được giao ${so(gvPhanCong)} tiết (đã tính tiết dạy thay), còn ${so(p)} tiết chưa giao.`
        : `Theo phân công hiện nay, trường thiếu khoảng ${nguoiTd(p)} giáo viên: giáo viên đang làm việc được giao ${so(gvPhanCong)} tiết (đã tính tiết dạy thay), vượt ${so(-p)} tiết so với ${so(gvDangLam)} tiết phải dạy.`)
    }
    const monLech = mon.filter((m) => m.soNguoi > 0 && (m.du <= -dinhMucGv || (m.du >= dinhMucGv && duChuNhiem)))
    const ke = (ds: DongMonTt99[]) => ds.map((m) => `${m.ten} ${nguoiTd(m.du)} người (${so(Math.abs(m.du))} tiết)`).join('; ')
    const monThua = monLech.filter((m) => m.du > 0)
    const monThieu = monLech.filter((m) => m.du < 0)
    if (monThua.length) luuY.push(`Môn thừa người theo phân công (giáo viên chưa được giao đủ tiết): ${ke(monThua)}.`)
    if (monThieu.length) luuY.push(`Môn thiếu người theo phân công (giáo viên được giao vượt định mức): ${ke(monThieu)}.`)
  }
  // Khai tiết theo từng môn (THCS): một giáo viên dạy nhiều môn nên cân đối theo môn chỉ đúng khi biết tiết của từng môn
  let khaiTheoMon: KetQuaTruongTt99['khaiTheoMon']
  if (monKhaiTt99(bc.cap).length) {
    const coTiet = nguoi.filter((n) => (n.tietDay ?? 0) > 0 && !(n.nghi && !n.pc.tietDay && !n.tietTheoMon.length))
    // Giáo viên có môn chính: chưa khai gì thêm thì toàn bộ tiết là của môn chính. Chỉ người không có môn chính (cán bộ quản lý, Tổng phụ trách Đội) mới cần ghi rõ môn
    const coMonChinh = (n: NguoiTt99) => n.vaiTro === 'GV' && thuTuMon.includes(n.mon ?? '')
    const chuaMon = coTiet.filter((n) => !n.tietTheoMon.length && !coMonChinh(n))
    khaiTheoMon = !coKhaiMon ? 'KHONG' : chuaMon.length ? 'MOT_PHAN' : 'DU'
    const so = (v: number) => r1(v).toLocaleString('vi-VN')
    if (khaiTheoMon === 'KHONG' && coTiet.length) luuY.push('Chưa có giáo viên nào khai tiết dạy ở môn khác: bảng cân đối theo môn đang coi mỗi giáo viên chỉ dạy môn chính. Người dạy thêm môn khác, Giáo dục địa phương, Hoạt động trải nghiệm thì thêm môn và số tiết ở cột "Môn dạy".')
    if (khaiTheoMon === 'MOT_PHAN') luuY.push(`Còn ${chuaMon.length} người không có môn chính (cán bộ quản lý, Tổng phụ trách Đội...) chưa ghi tiết dạy thuộc môn nào: ${chuaMon.slice(0, 8).map((n) => vietHoaDauTu(`${n.vc.ho} ${n.vc.ten}`.trim())).join(', ')}${chuaMon.length > 8 ? '...' : ''}.`)
    if (khaiTheoMon === 'DU' && canDoi.daKhaiDu) {
      const coNhuCau = mon.filter((m) => m.tietMon != null && m.dayMon != null)
      const ke = (ds: DongMonTt99[], f: (m: DongMonTt99) => number) => ds.map((m) => `${m.ten.split(' - ')[0]} ${so(f(m))} tiết`).join('; ')
      const thieuMon = coNhuCau.filter((m) => m.tietMon! - m.dayMon! >= 0.5)
      const duMon = coNhuCau.filter((m) => m.dayMon! - m.tietMon! >= 0.5)
      if (thieuMon.length) luuY.push(`Môn còn tiết chưa có người dạy so với số lớp: ${ke(thieuMon, (m) => m.tietMon! - m.dayMon!)}.`)
      if (duMon.length) luuY.push(`Môn phân công nhiều hơn số tiết chương trình theo số lớp: ${ke(duMon, (m) => m.dayMon! - m.tietMon!)} - kiểm tra có khai trùng, hoặc chuyển phần tăng cường sang dòng "${TEN_NGOAI_CT}".`)
    }
  }
  // Tiết dạy thực tế trong tuần là số nguyên
  const soLe = nguoi.filter((n) => (n.pc.tietDay != null && !Number.isInteger(n.pc.tietDay)) || n.tietTheoMon.some((x) => !Number.isInteger(x.tiet)))
  if (soLe.length) luuY.push(`${soLe.length} người khai tiết dạy có số lẻ, tiết dạy thực tế phải là số nguyên: ${soLe.slice(0, 10).map((n) => `${vietHoaDauTu(`${n.vc.ho} ${n.vc.ten}`.trim())} (${String(n.tietDay).replace('.', ',')})`).join(', ')}${soLe.length > 10 ? '...' : ''}.`)
  const chiThay = nguoi.filter((n) => n.canhBao.includes('CHI_DAY_THAY'))
  if (chiThay.length) luuY.push(`${chiThay.length} giáo viên chỉ có tiết dạy thay, khi người nghỉ thai sản đi làm lại hiệu trưởng phải phân công lại: ${chiThay.map((n) => vietHoaDauTu(`${n.vc.ho} ${n.vc.ten}`.trim())).join(', ')}.`)

  const thieu = nguoi.filter((n) => n.chenh != null && n.chenh < 0)
  const vuot = nguoi.filter((n) => n.chenh != null && n.chenh > 0)
  return {
    nguoi, mon, soNguoi: nguoi.length, daKhai: nguoi.filter((n) => n.tietDay != null).length,
    soThieu: thieu.length, tietThieu: r1(thieu.reduce((s, n) => s - (n.chenh ?? 0), 0)),
    soVuot: vuot.length, tietVuot: r1(vuot.reduce((s, n) => s + (n.chenh ?? 0), 0)),
    soVuot50: nguoi.filter((n) => n.canhBao.includes('VUOT_50')).length, soQua2: nguoi.filter((n) => n.canhBao.includes('QUA_2_NHIEM_VU')).length,
    tongTietQuyMo, tongPhanCong, tietNgoaiMon, canDoi, khaiTheoMon,
    buoi2: ghiB2, buoi2TheoNguoi: coNguoiB2, quyTuVan, tuVanDaDung, soChuNhiem, luuY, soNghi: nghiTruong.nghiTs, canThay: nghiTruong.canThay, chuaThay: nghiTruong.chuaThay,
  }
}
