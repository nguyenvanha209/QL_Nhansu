import type { DongThongBao, ThongBaoKetQua } from '@/types/thongBao'
import { CAN_CU_CHUNG, CAN_CU_LUONG, CAN_CU_ND_259, CAN_CU_PCTN, CAN_CU_VUOT_KHUNG, canCuQdHp, canCuTth, noiDungThongBao } from './thongBaoKetQua'
import { taiDocx, taiZipDocx, type DoanVan, type VanBanWord } from './vanBanWord'
import { vietHoaDauTu } from './helpers'

/**
 * Quyết định của Chủ tịch UBND phường nâng lương, phụ cấp thâm niên cho cán bộ quản lý (Hiệu trưởng, Phó Hiệu trưởng)
 * trình bày theo quyết định chốt QĐ 3027/QĐ-UBND ngày 11/12/2026 (nâng PCTN nhà giáo): lề trên 1,25 cm, dòng đơn,
 * cách đoạn 6 pt; ngày tháng, họ tên người ký cỡ 14; trích luật không ghi số hiệu; Điều 2 tách dòng
 * "Quyết định này có hiệu lực kể từ ngày ký./.";
 * dữ liệu trộn từ danh sách của thông báo kết quả cùng loại đã ban hành. Căn cứ theo từng việc:
 * - Nâng PCTN nhà giáo, PCTN lần đầu: NĐ 77/2021.
 * - Nâng bậc lương thường xuyên: NĐ 204/2004 (sửa đổi NĐ 07/2026), TT 08/2013 (sửa đổi TT 03/2021).
 * - Phụ cấp thâm niên vượt khung: NĐ 204/2004 (sửa đổi NĐ 07/2026), TT 04/2005 (sửa đổi TT 03/2021).
 * - Nâng bậc lương trước thời hạn: như nâng bậc thường xuyên và Quy định của UBND phường (QĐ 1720/QĐ-UBND, sửa đổi tại QĐ 3112/QĐ-UBND).
 * Căn cứ cập nhật văn bản còn hiệu lực: phân cấp quản lý viên chức theo QĐ 101/2026/QĐ-UBND của UBND thành phố
 * (thay QĐ 62/2022, QĐ 36/2024 từ 01/12/2026); Luật Tổ chức chính quyền địa phương 2025, Luật Viên chức 2025.
 */

export interface ThongTinQd {
  /** Số quyết định theo từng người (key dòng → số), trống thì để chỗ điền */
  so: Record<string, string>
  /** Ngày ký 'YYYY-MM-DD' (trống: để chỗ điền) */
  ngay?: string
  /** Quyền hạn, chức vụ người ký - VD ['CHỦ TỊCH'] hoặc ['KT. CHỦ TỊCH', 'PHÓ CHỦ TỊCH'] */
  ky: string[]
  nguoiKy: string
  /** Các dòng căn cứ (sửa được trước khi tải) */
  canCu: string[]
  /** Căn cứ riêng cho người hưởng phụ cấp thâm niên vượt khung trong thông báo nâng lương thường xuyên */
  canCuVuotKhung?: string[]
  noiNhan: string[]
}

const ngayVn = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso ?? '')
const hs = (v?: number) => (v == null ? '' : Number(v).toFixed(2).replace('.', ','))
export const NOI_NHAN_QD = ['- Như Điều 2;', '- CT, các PCT UBND phường;', '- Lưu: VT, VHXH.']
export const KY_QD = { CT: ['CHỦ TỊCH'], PCT: ['KT. CHỦ TỊCH', 'PHÓ CHỦ TỊCH'] }

// Số quyết định, ngày, người ký nhớ theo từng thông báo trên máy này để lần sau mở lại không phải gõ
export const khoaNhoQd = (tb: ThongBaoKetQua) => `qd-cbql::${tb.id}@${tb.banHanhLuc ?? ''}`
export interface DaNhoQd { so: Record<string, string>; ngay?: string; kieuKy: keyof typeof KY_QD; nguoiKy: string; canCu?: string; canCuVk?: string }
export function docNhoQd(tb: ThongBaoKetQua): DaNhoQd | undefined {
  try { return JSON.parse(localStorage.getItem(khoaNhoQd(tb)) ?? 'null') ?? undefined } catch { return undefined }
}

/**
 * Căn cứ mặc định theo loại việc; căn cứ phân cấp của thành phố theo ngày ký quyết định.
 * `vuotKhung`: người hưởng phụ cấp thâm niên vượt khung trong thông báo nâng lương thường xuyên.
 */
export function canCuMacDinh(tb: ThongBaoKetQua, ngayQd?: string, vuotKhung = false): string[] {
  const tieuDe = noiDungThongBao(tb).tieuDe.replace(/^Về\s+/i, '')
  const veViec = tieuDe.charAt(0).toLowerCase() + tieuDe.slice(1)
  const theoLoai = tb.loai === 'PCTN_LAN_DAU' || tb.loai === 'PCTN_NANG' ? [CAN_CU_PCTN] : tb.loai === 'NANG_TRUOC_HAN' ? [...CAN_CU_LUONG, canCuTth(ngayQd)] : vuotKhung ? CAN_CU_VUOT_KHUNG : CAN_CU_LUONG
  return [
    ...CAN_CU_CHUNG,
    CAN_CU_ND_259,
    ...theoLoai,
    canCuQdHp(ngayQd),
    `Căn cứ Thông báo số ${tb.soThongBao || '.....'}/TB-UBND ngày ${ngayVn(tb.ngayThongBao) || '.....'} của UBND phường Gia Viên về ${veViec};`,
    'Theo đề nghị của Trưởng phòng Phòng Văn hóa - Xã hội phường.',
  ]
}

/** Thông báo nâng lương thường xuyên có cán bộ quản lý hưởng phụ cấp thâm niên vượt khung (cần bộ căn cứ riêng) */
export const coVuotKhung = (tb: ThongBaoKetQua) => tb.loai === 'NANG_LUONG_TX' && tb.dong.some((d) => d.laCBQL && d.laVuotKhung)

/** Người được ra quyết định của UBND phường: Hiệu trưởng, Phó Hiệu trưởng trong danh sách thông báo */
export const dongCbql = (tb: ThongBaoKetQua) => tb.dong.filter((d) => d.laCBQL)

const truong = (d: DongThongBao) => (/^trường\b/i.test(d.donViTen) ? d.donViTen : `Trường ${d.donViTen}`)

/** Trích yếu và nội dung Điều 1 theo loại */
function dieu1(tb: ThongBaoKetQua, d: DongThongBao, xung: string): { trichYeu: string; mo: string; dong: string[] } {
  const chucVu = `Chức vụ, đơn vị công tác: ${d.chucVu} ${truong(d)}.`
  const cdnn = `Đang giữ chức danh nghề nghiệp: ${d.chucDanhTen}; Mã số: ${d.maChucDanh};`
  const nam = tb.nam
  if (tb.loai === 'PCTN_NANG') {
    return {
      trichYeu: `Về việc nâng phụ cấp thâm niên đối với nhà giáo năm ${nam}`,
      mo: `Nâng phụ cấp thâm niên nhà giáo năm ${nam} đối với ${xung}: `,
      dong: [chucVu, `Đang hưởng phụ cấp thâm niên nhà giáo: ${d.pctnCu ?? 0}%.`, `Nay nâng phụ cấp thâm niên nhà giáo lên: ${d.pctnMoi ?? 0}%.`,
        `Thời gian hưởng và mốc xét nâng phụ cấp thâm niên nhà giáo lần sau kể từ ngày ${ngayVn(d.mocMoi)}.`],
    }
  }
  if (tb.loai === 'PCTN_LAN_DAU') {
    const q = d.quaTrinh?.length ? d.quaTrinh : [{ tyLe: d.pctnMoi ?? 5, mocXet: d.mocMoi ?? '', thoiGianHuong: d.mocMoi ?? '' }]
    const cuoi = q[q.length - 1]
    return {
      trichYeu: `Về việc thực hiện chế độ phụ cấp thâm niên nhà giáo lần đầu năm ${nam}`,
      mo: `Thực hiện chế độ phụ cấp thâm niên nhà giáo lần đầu đối với ${xung}: `,
      dong: [chucVu,
        ...(d.ngayTuyenDung ? [`Ngày tuyển dụng: ${ngayVn(d.ngayTuyenDung)}${d.thangBatDauBhxh ? `; tháng bắt đầu đóng bảo hiểm xã hội bắt buộc trong ngành: ${d.thangBatDauBhxh}` : ''}.`] : []),
        ...q.map((x) => `Hưởng phụ cấp thâm niên nhà giáo ${x.tyLe}% (mốc xét ${ngayVn(x.mocXet)}) kể từ ngày ${ngayVn(x.thoiGianHuong)};`),
        `Mốc xét nâng phụ cấp thâm niên nhà giáo lần sau kể từ ngày ${ngayVn(cuoi.mocXet)}.`],
    }
  }
  if (tb.loai === 'NANG_TRUOC_HAN') {
    return {
      trichYeu: `Về việc nâng bậc lương trước thời hạn đối với viên chức năm ${nam}`,
      mo: `Nâng bậc lương trước thời hạn ${d.soThangTruocHan ?? ''} tháng do lập thành tích xuất sắc trong thực hiện nhiệm vụ năm ${nam} đối với ${xung}: `,
      dong: [chucVu, cdnn,
        ...(d.thanhTich ? [`Thành tích: ${d.thanhTich};`] : []),
        `Từ bậc ${d.bacCu}; Hệ số ${hs(d.heSoCu)}; mốc hưởng: ${ngayVn(d.mocCu)};`,
        `Nâng lên bậc ${d.bacMoi}; Hệ số ${hs(d.heSoMoi)};`,
        `Thời gian hưởng lương mới và mốc xét nâng bậc lương lần sau kể từ ngày ${ngayVn(d.mocMoi)}.`],
    }
  }
  if (d.laVuotKhung) {
    const lanDau = !d.tnvkCuPct
    return {
      trichYeu: `Về việc ${lanDau ? 'hưởng' : 'nâng'} phụ cấp thâm niên vượt khung đối với viên chức năm ${nam}`,
      mo: `${lanDau ? 'Hưởng' : 'Nâng'} phụ cấp thâm niên vượt khung năm ${nam} đối với ${xung}: `,
      dong: [chucVu, cdnn,
        `Đang hưởng bậc ${d.bacCu}; Hệ số ${hs(d.heSoCu)}${lanDau ? '' : `; phụ cấp thâm niên vượt khung: ${d.tnvkCuPct}%`};`,
        `${lanDau ? 'Được hưởng' : 'Nay nâng'} phụ cấp thâm niên vượt khung${lanDau ? '' : ' lên'}: ${d.tnvkMoiPct}%;`,
        `Thời gian hưởng và mốc xét nâng phụ cấp thâm niên vượt khung lần sau kể từ ngày ${ngayVn(d.mocMoi)}.`],
    }
  }
  return {
    trichYeu: `Về việc nâng bậc lương viên chức năm ${nam}`,
    mo: `Nâng bậc lương năm ${nam} đối với ${xung}: `,
    dong: [chucVu, cdnn,
      `Từ bậc ${d.bacCu}; Hệ số ${hs(d.heSoCu)}${d.baoLuu ? `; hệ số chênh lệch bảo lưu ${hs(d.baoLuu)}` : ''};`,
      `Nâng lên bậc ${d.bacMoi}; Hệ số ${hs(d.heSoMoi)};`,
      `Thời gian hưởng lương mới và mốc xét nâng bậc lương lần sau kể từ ngày ${ngayVn(d.mocMoi)}.`],
  }
}

/** Văn bản quyết định cho một người (ông/bà theo giới tính trong hồ sơ) */
export function vanBanQuyetDinh(tb: ThongBaoKetQua, d: DongThongBao, gioiTinh: 'NAM' | 'NU' | undefined, tt: ThongTinQd): VanBanWord {
  const xung = gioiTinh === 'NAM' ? 'ông' : 'bà'
  const ten = vietHoaDauTu(d.hoTen)
  const n = dieu1(tb, d, xung)
  const laQdLuong = tb.loai === 'NANG_LUONG_TX' || tb.loai === 'NANG_TRUOC_HAN'
  // Cách đoạn (pt): mẫu 6 pt; quyết định lương (nhiều căn cứ, thêm dòng hiệu lực theo QĐ 3027) căn cứ 2 pt, Điều 1, Điều 2 3 pt cho vừa 01 trang
  const tth = tb.loai === 'NANG_TRUOC_HAN'
  const cachCanCu = laQdLuong ? 2 : 6
  const cachDoan = laQdLuong ? 3 : 6
  const ngay = tt.ngay ? `Gia Viên, ngày ${tt.ngay.slice(8, 10)} tháng ${Number(tt.ngay.slice(5, 7))} năm ${tt.ngay.slice(0, 4)}` : `Gia Viên, ngày ..... tháng ..... năm ${tb.nam}`
  const doan: DoanVan[] = [
    { text: 'CHỦ TỊCH ỦY BAN NHÂN DÂN PHƯỜNG GIA VIÊN', giua: true, dam: true },
    ...(d.laVuotKhung && tb.loai === 'NANG_LUONG_TX' && tt.canCuVuotKhung ? tt.canCuVuotKhung : tt.canCu)
      // Quyết định lương có căn cứ dài: cách đoạn 3 pt ở phần căn cứ cho vừa 01 trang
      .filter((c) => c.trim()).map((c) => ({ text: c.trim(), nghieng: true, sau: cachCanCu })),
    { text: 'QUYẾT ĐỊNH:', giua: true, dam: true, truoc: 6 },
    { text: '', sau: cachDoan, nen: -0.4, phan: [{ text: 'Điều 1. ', dam: true }, { text: n.mo }, { text: ten, dam: true }] },
    ...n.dong.map((t) => ({ text: t, sau: cachDoan })),
    { text: '', sau: cachDoan, giuVoiSau: true, phan: [{ text: 'Điều 2. ', dam: true }, { text: `Thủ trưởng các phòng ban, cơ quan, đơn vị: Văn phòng HĐND và UBND phường, Phòng Văn hóa - Xã hội phường, Phòng Kinh tế phường, ${truong(d)} và ${xung} ${ten} căn cứ Quyết định thi hành.` }] },
    { text: 'Quyết định này có hiệu lực kể từ ngày ký./.', giuVoiSau: true },
  ]
  return {
    coQuan: ['ỦY BAN NHÂN DÂN', 'PHƯỜNG GIA VIÊN'],
    so: `Số: ${tt.so[d.key]?.trim() || '       '}/QĐ-UBND`,
    ngay,
    tenLoai: 'QUYẾT ĐỊNH',
    trichYeu: n.trichYeu,
    doan,
    noiNhan: tt.noiNhan,
    ky: tt.ky,
    nguoiKy: vietHoaDauTu(tt.nguoiKy) || '',
    gianDong: 1,
    // Lề trên 1,25 cm, ngày tháng và họ tên người ký cỡ 14 theo quyết định chốt QĐ 3027/QĐ-UBND
    leTren: 1.25,
    coNgayKy: 14,
    // Quyết định lương nhiều căn cứ hơn quyết định phụ cấp thâm niên: cỡ 13 (NĐ 30 cho phép 13 - 14) cho vừa 01 trang
    coNoiDung: laQdLuong ? 13 : 14,
  }
}

export const tenFileQd = (tb: ThongBaoKetQua, d: DongThongBao, tt: ThongTinQd) => {
  const loai = { NANG_LUONG_TX: d.laVuotKhung ? 'PCTN-vuot-khung' : 'Nang-bac-luong', NANG_TRUOC_HAN: 'Nang-luong-truoc-han', PCTN_LAN_DAU: 'PCTN-lan-dau', PCTN_NANG: 'Nang-PCTN' }[tb.loai]
  return `QD${tt.so[d.key]?.trim() ? `-${tt.so[d.key].trim()}` : ''}-${loai}-${tb.nam}-${vietHoaDauTu(d.hoTen)}-${d.donViNgan}.docx`
}

export function taiQuyetDinh(tb: ThongBaoKetQua, d: DongThongBao, gioiTinh: 'NAM' | 'NU' | undefined, tt: ThongTinQd) {
  taiDocx(vanBanQuyetDinh(tb, d, gioiTinh, tt), tenFileQd(tb, d, tt))
}

export function taiTatCaQuyetDinh(tb: ThongBaoKetQua, ds: { d: DongThongBao; gioiTinh: 'NAM' | 'NU' | undefined }[], tt: ThongTinQd) {
  taiZipDocx(ds.map((x) => ({ vb: vanBanQuyetDinh(tb, x.d, x.gioiTinh, tt), tenFile: tenFileQd(tb, x.d, tt) })), `QD-CBQL-TB-${(tb.soThongBao || 'nhap').replace(/[\\/:*?"<>|]/g, '-')}-${tb.nam}.zip`)
}
