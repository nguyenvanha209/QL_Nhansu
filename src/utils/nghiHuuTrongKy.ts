import dayjs from 'dayjs'
import type { VienChuc } from '@/types/vienChuc'
import { isDangCongTac } from '@/types/vienChuc'
import { calcPensionStartDate } from '@/utils/retirement'

/**
 * Người nghỉ hưu có mốc nâng lương trong kỳ (anh Hạ chốt 29/11/2026, VD cô Phạm Thị Thanh Hiền - LHP_TH005):
 *  - vẫn lập phiếu, ra quyết định nâng lương với thời gian hưởng đúng mốc (VD vượt khung từ 01/7/2026);
 *  - ghi chú "Nghỉ hưu từ <ngày hưởng chế độ hưu trí>";
 *  - truy lĩnh chỉ đến hết tháng nghỉ hưu (tháng cuối còn hưởng lương), VD 07 - 10/2026 = 4 tháng.
 * Ngày nghỉ hưu tính theo lộ trình NĐ 135/2020 từ ngày sinh, giới tính.
 */

/** Ngày bắt đầu hưởng chế độ hưu trí (ngày 01 tháng liền kề sau tháng đủ tuổi), 'YYYY-MM-DD' */
export function ngayHuongHuu(vc: Pick<VienChuc, 'ngaySinh' | 'gioiTinh'>): string | undefined {
  if (!vc.ngaySinh) return undefined
  return dayjs(calcPensionStartDate(vc.ngaySinh, vc.gioiTinh)).format('YYYY-MM-DD')
}

/** Ngày cuối cùng còn hưởng lương (hết tháng nghỉ hưu), 'YYYY-MM-DD' */
export function ngayCuoiHuongLuong(vc: Pick<VienChuc, 'ngaySinh' | 'gioiTinh'>): string | undefined {
  const h = ngayHuongHuu(vc)
  return h ? dayjs(h).subtract(1, 'day').format('YYYY-MM-DD') : undefined
}

const ngayVn = (iso: string) => iso.split('-').reverse().join('/')

/** "Nghỉ hưu từ 01/11/2026" */
export function ghiChuNghiHuu(vc: Pick<VienChuc, 'ngaySinh' | 'gioiTinh'>): string | undefined {
  const h = ngayHuongHuu(vc)
  return h ? `Nghỉ hưu từ ${ngayVn(h)}` : undefined
}

/**
 * Nghỉ hưu sau mốc hưởng nhưng trong cùng năm (hoặc đã nghỉ hưu) - phiếu cần ghi chú nghỉ hưu.
 * Mốc hưởng từ ngày nghỉ hưu trở đi thì không còn được nâng (trả về false, phiếu không nên có người này).
 */
export function nghiHuuSauMoc(vc: Pick<VienChuc, 'ngaySinh' | 'gioiTinh' | 'trangThai'>, mocHuong: string): boolean {
  const h = ngayHuongHuu(vc)
  if (!h || !mocHuong || h <= mocHuong) return false
  return vc.trangThai === 'NGHI_HUU' || h <= `${mocHuong.slice(0, 4)}-12-31`
}

/** Mốc hưởng còn trước ngày nghỉ hưu (được xét nâng) */
export function conTruocNghiHuu(vc: Pick<VienChuc, 'ngaySinh' | 'gioiTinh'>, mocHuong: string): boolean {
  const h = ngayHuongHuu(vc)
  return !h || !mocHuong || mocHuong < h
}

/** Ngày đầu kỳ 6 tháng hiện tại (01/01 hoặc 01/7) */
export function batDauKyHienTai(homNay = dayjs().format('YYYY-MM-DD')): string {
  return `${homNay.slice(0, 4)}-${Number(homNay.slice(5, 7)) <= 6 ? '01' : '07'}-01`
}

/** Đã nghỉ hưu (hồ sơ ghi Nghỉ hưu hoặc đã qua ngày hưởng chế độ hưu trí) */
export function daNghiHuu(vc: Pick<VienChuc, 'ngaySinh' | 'gioiTinh' | 'trangThai'>, homNay = dayjs().format('YYYY-MM-DD')): boolean {
  if (vc.trangThai === 'NGHI_HUU') return true
  const h = ngayHuongHuu(vc)
  return !!h && h <= homNay
}

/**
 * Còn được lập phiếu: đang công tác; hoặc đã nghỉ hưu trong kỳ hiện tại (nghỉ sau ngày đầu kỳ) - chỉ xét mốc nâng lương
 * trong kỳ này. Người nghỉ hưu từ kỳ trước đã xét ở kỳ trước, không tìm lại (anh Hạ chốt 29/11/2026).
 */
export function duocLapPhieu(vc: VienChuc, homNay = dayjs().format('YYYY-MM-DD')): boolean {
  if (isDangCongTac(vc)) return true
  if (vc.trangThai !== 'NGHI_HUU') return false
  const h = ngayHuongHuu(vc)
  return !!h && h > batDauKyHienTai(homNay)
}

/**
 * Mốc hưởng được xét: trước ngày nghỉ hưu; người đã nghỉ hưu thì mốc phải thuộc kỳ hiện tại (không tìm lại mốc kỳ trước).
 */
export function mocDuocXet(vc: Pick<VienChuc, 'ngaySinh' | 'gioiTinh' | 'trangThai'>, mocHuong: string, homNay = dayjs().format('YYYY-MM-DD')): boolean {
  if (!conTruocNghiHuu(vc, mocHuong)) return false
  return !daNghiHuu(vc, homNay) || !mocHuong || mocHuong >= batDauKyHienTai(homNay)
}

/** Nối thêm ghi chú nghỉ hưu nếu chưa có */
export function themGhiChuNghiHuu(ghiChu: string | undefined, vc: Pick<VienChuc, 'ngaySinh' | 'gioiTinh' | 'trangThai'>, mocHuong: string): string | undefined {
  if (!nghiHuuSauMoc(vc, mocHuong)) return ghiChu
  const g = ghiChuNghiHuu(vc)!
  if (ghiChu?.includes('Nghỉ hưu từ')) return ghiChu
  return ghiChu ? `${ghiChu}; ${g}` : g
}
