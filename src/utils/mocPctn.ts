// Mốc tăng phụ cấp thâm niên hằng năm - MỘT mốc duy nhất: ngày ghi ở dòng PC thâm niên đang hưởng (anh Hạ chốt 01/12/2026).
// Trước đây có thêm VienChuc.mocHuongPctn nên hai nơi lệch nhau; trường đó nay chỉ còn là bản lưu đi kèm, không dùng để xét.
import dayjs from 'dayjs'
import type { PhuCapVienChuc } from '@/types/luong'
import type { LoaiPhuCap } from '@/types/danhMuc'
import type { VienChuc } from '@/types/vienChuc'
import { chonBanDangHuong } from '@/utils/phuCapDangHuong'

type Loai = Pick<LoaiPhuCap, 'id' | 'ma'>

/** Bản PC thâm niên đang hưởng của một người */
export function pctnDangHuong(vcId: string, phuCaps: PhuCapVienChuc[], loais: Loai[]): PhuCapVienChuc | undefined {
  const id = loais.find((l) => l.ma === 'PC_THAM_NIEN')?.id
  return id ? chonBanDangHuong(phuCaps.filter((p) => p.vienChucId === vcId && p.isActive && p.loaiPhuCapId === id && p.giaTri > 0)) : undefined
}

/** Mốc tăng PCTN hằng năm ('YYYY-MM-DD'); chưa hưởng thì không có */
export const mocPctnCua = (vcId: string, phuCaps: PhuCapVienChuc[], loais: Loai[]): string | undefined =>
  pctnDangHuong(vcId, phuCaps, loais)?.ngayHieuLuc || undefined

export interface LechMocPctn {
  vc: VienChuc
  pc: PhuCapVienChuc
  mocHoSo: string
  ngayPc: string
  /** Giá trị gợi ý khi gộp */
  goiY: string
  lyDo: string
  /** Lệch tháng (hoặc ngày): phải xem quyết định */
  canXem: boolean
}

/** Các hồ sơ còn hai mốc khác nhau (dữ liệu cũ) - Quản trị chọn một rồi gộp */
export function dsLechMocPctn(vienChucs: VienChuc[], phuCaps: PhuCapVienChuc[], loais: Loai[]): LechMocPctn[] {
  const id = loais.find((l) => l.ma === 'PC_THAM_NIEN')?.id
  if (!id) return []
  const theoVc = new Map<string, PhuCapVienChuc[]>()
  for (const p of phuCaps) if (p.isActive && p.loaiPhuCapId === id && p.giaTri > 0) theoVc.set(p.vienChucId, [...(theoVc.get(p.vienChucId) ?? []), p])
  const ra: LechMocPctn[] = []
  for (const vc of vienChucs) {
    const pc = chonBanDangHuong(theoVc.get(vc.id) ?? [])
    const m = vc.mocHuongPctn
    if (!vc.active || !pc || !m || !pc.ngayHieuLuc || m === pc.ngayHieuLuc) continue
    const b = pc.ngayHieuLuc
    const ngayNhap = !!pc.createdAt && dayjs(pc.createdAt).format('YYYY-MM-DD') === b && dayjs(b).date() !== 1
    const cungNgay = m.slice(5) === b.slice(5)
    const layPc = cungNgay && b > m
    ra.push({
      vc, pc, mocHoSo: m, ngayPc: b, goiY: layPc ? b : m, canXem: !cungNgay && !ngayNhap,
      lyDo: ngayNhap ? 'Ngày ở phụ cấp là ngày nhập liệu' : layPc ? 'Phụ cấp đã cập nhật năm mới hơn' : cungNgay ? 'Ngày ở phụ cấp là năm hưởng trước đây' : 'Khác tháng - xem quyết định',
    })
  }
  return ra
}
