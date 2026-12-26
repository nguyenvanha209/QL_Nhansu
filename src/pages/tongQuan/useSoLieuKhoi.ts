import { useMemo } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useBoNhiem } from '@/hooks/useBoNhiem'
import { useSalaryAlerts } from '@/hooks/useSalaryAlerts'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useDeXuatStore } from '@/store/deXuatStore'
import { useLuongStore } from '@/store/luongStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { isDangCongTac } from '@/types/vienChuc'
import type { VienChuc } from '@/types/vienChuc'
import { laBienChe } from '@/utils/dinhMuc'
import { filterRetirementInYears } from '@/utils/retirement'
import { idDangCoLuong } from '@/utils/thieuHoSo'

/** Đơn vị "Lãnh đạo HĐND, UBND": thành phố ký quyết định lương, thống kê riêng, không cộng vào các phòng */
export const MA_DON_VI_LANH_DAO = 'LDP'

/** Phiếu đã lập, chưa phê duyệt xong */
const DANG_XU_LY = ['CHO_HIEU_TRUONG_DUYET', 'CHO_XET_DUYET', 'CHO_PHE_DUYET']

/** Số liệu Tổng quan trong phạm vi đang xem, dùng chung cho trang toàn phường, trang khối và trang đơn vị */
export function useSoLieuKhoi() {
  const { scopeDonViId } = useAuth()
  const { trongPhamVi, donVisPhamVi } = usePhamVi()
  const tatCaVc = useVienChucStore((s) => s.vienChucs)
  const heSoLuongs = useLuongStore((s) => s.heSoLuongs)
  const deXuats = useDeXuatStore((s) => s.deXuats)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const alertsTatCa = useSalaryAlerts(scopeDonViId, 90)
  const { canNhac: canNhacBn, chuaNhap: chuaNhapBn } = useBoNhiem(scopeDonViId)

  const dangLam = useMemo(() => tatCaVc.filter((v) => v.active && isDangCongTac(v)), [tatCaVc])
  const vienChucs = useMemo(() => dangLam.filter((v) => trongPhamVi(v.donViId)), [dangLam, trongPhamVi])
  const idCoLuong = useMemo(() => idDangCoLuong(heSoLuongs), [heSoLuongs])
  const nhomCd = useMemo(() => new Map(chucDanhs.map((c) => [c.id, c])), [chucDanhs])
  const alerts = useMemo(() => alertsTatCa.filter((a) => trongPhamVi(a.donViId)), [alertsTatCa, trongPhamVi])
  const phieuDangXuLy = useMemo(() => deXuats.filter((d) => trongPhamVi(d.donViId) && DANG_XU_LY.includes(d.trangThai)), [deXuats, trongPhamVi])

  /** Số người biên chế nghỉ hưu trong 3 năm tới - cùng cách tính với trang Dự báo nghỉ hưu */
  const soNghiHuu = (ds: VienChuc[]) => filterRetirementInYears(
    ds.filter((v) => laBienChe(v) && v.ngaySinh).map((v) => ({ id: v.id, ngaySinh: v.ngaySinh, gioiTinh: v.gioiTinh as 'NAM' | 'NU' })), 3,
  ).length

  return { dangLam, vienChucs, donVis: donVisPhamVi, idCoLuong, nhomCd, alerts, phieuDangXuLy, canNhacBn, chuaNhapBn, soNghiHuu }
}
