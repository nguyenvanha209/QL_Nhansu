import dayjs from 'dayjs'
import type { LoaiPhuCap } from '@/types/danhMuc'

// Mức của một loại phụ cấp tại một ngày.
// Loại có khai "mức theo thời gian" (VD PC công vụ: tỷ lệ chung do Chính phủ quy định, thay đổi theo từng thời kỳ) thì
// mọi người cùng hưởng mức của thời kỳ chứa ngày xét - đổi tỷ lệ mới không làm thay đổi số liệu các tháng trước.
// Loại khác giữ nguyên cách cũ: mức ghi ở hồ sơ từng người, không ghi thì lấy mức mặc định của danh mục.

export const homNay = () => dayjs().format('YYYY-MM-DD')

/** Loại phụ cấp áp dụng mức chung theo thời gian (không theo mức ghi ở hồ sơ từng người) */
export const coMucTheoNgay = (loai?: Pick<LoaiPhuCap, 'mucTheoNgay'>) => !!loai?.mucTheoNgay?.length

/** Mức của danh mục tại một ngày; trước thời kỳ đầu tiên thì 0 */
export function mucDanhMuc(loai: Pick<LoaiPhuCap, 'giaTri' | 'mucTheoNgay'> | undefined, ngay = homNay()): number {
  if (!loai) return 0
  if (!coMucTheoNgay(loai)) return loai.giaTri ?? 0
  const kyDaQua = loai.mucTheoNgay!.filter((m) => m.tu <= ngay).sort((a, b) => b.tu.localeCompare(a.tu))
  return kyDaQua[0]?.giaTri ?? 0
}

/** Mức một người thực hưởng theo bản ghi phụ cấp của người đó */
export function mucThucHuong(rec: { giaTri: number } | undefined, loai: Pick<LoaiPhuCap, 'giaTri' | 'mucTheoNgay'> | undefined, ngay?: string): number {
  if (!rec) return 0
  if (coMucTheoNgay(loai)) return mucDanhMuc(loai, ngay)
  return rec.giaTri > 0 ? rec.giaTri : loai?.giaTri ?? 0
}
