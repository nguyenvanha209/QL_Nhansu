import { useMemo } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useDeXuatStore } from '@/store/deXuatStore'
import { LOAI_DE_XUAT_DIEU_CHINH, laHtTuChoi } from '@/types/deXuat'
import type { LoaiDeXuat } from '@/types/deXuat'

/**
 * Số phiếu đề xuất đang chờ CHÍNH người dùng này xử lý (số nhỏ trên menu) - cùng quy tắc với nút duyệt ở
 * trang chi tiết phiếu: hiệu trưởng duyệt phiếu của trường, Phòng VHXH thẩm định, Lãnh đạo Phòng VHXH phê duyệt cuối;
 * người lập phiếu (trường) còn phải trình bản nháp của mình và sửa phiếu bị yêu cầu bổ sung.
 * `loais`: các loại phiếu được đếm; mặc định là hai loại của trang Đề xuất điều chỉnh (chuyển ngạch, điều chỉnh).
 */
export function useDeXuatCanXuLy(loais: LoaiDeXuat[] = LOAI_DE_XUAT_DIEU_CHINH): number {
  const deXuats = useDeXuatStore((s) => s.deXuats)
  const { currentUser, scopeDonViId, hasPermission, laQuanTri } = useAuth()
  // Tài khoản toàn phường đang xem một khối: chỉ đếm phiếu của đơn vị thuộc khối đó
  const { trongPhamVi } = usePhamVi()

  return useMemo(() => {
    if (!currentUser || !hasPermission('deXuat', 'read')) return 0
    const coDuyetHT = hasPermission('deXuat', 'approve') && !!scopeDonViId
    const coThamDinh = hasPermission('deXuat', 'thamDinh') && !scopeDonViId
    const coPheDuyet = hasPermission('deXuat', 'pheDuyet') && !scopeDonViId
    const coQuyenLap = hasPermission('deXuat', 'write')
    return deXuats.filter((d) => {
      if (!loais.includes(d.loai) || !trongPhamVi(d.donViId)) return false
      switch (d.trangThai) {
        case 'CHO_HIEU_TRUONG_DUYET':
          return laQuanTri || (coDuyetHT && d.donViId === scopeDonViId)
        case 'CHO_XET_DUYET':
          return laQuanTri || coThamDinh
        case 'CHO_PHE_DUYET':
          return laQuanTri || coPheDuyet
        case 'NHAP':
          return d.nguoiDeXuatId === currentUser.id
        case 'YEU_CAU_BO_SUNG':
          // Trường lập phiếu sửa lại rồi trình lại (Admin không tính để số trên menu chỉ gồm việc chờ duyệt)
          return !!scopeDonViId && d.donViId === scopeDonViId && (coQuyenLap || coDuyetHT)
        case 'TU_CHOI':
          // Hiệu trưởng từ chối: trả về Kế toán sửa, trình lại hoặc xoá
          return laHtTuChoi(d) && !!scopeDonViId && d.donViId === scopeDonViId && coQuyenLap
        default:
          return false
      }
    }).length
  }, [deXuats, currentUser, scopeDonViId, hasPermission, laQuanTri, loais.join(), trongPhamVi])
}

/**
 * Tổng số phiếu các đơn vị đang trong quy trình (kế toán đã lập, chưa phê duyệt xong / chưa bị từ chối) - số nhỏ màu xanh
 * trên menu cho Phòng VHXH, Lãnh đạo, quản trị nắm khối lượng, tránh quên. Tài khoản trường trả về 0,
 * trừ khi `caDonVi` = true: khi đó trường thấy số phiếu của trường mình đang trong quy trình (nhắc cán bộ không quên).
 */
export function useDeXuatDangXuLy(loais: LoaiDeXuat[] = LOAI_DE_XUAT_DIEU_CHINH, caDonVi = false): number {
  const deXuats = useDeXuatStore((s) => s.deXuats)
  const { currentUser, scopeDonViId, hasPermission } = useAuth()
  const { trongPhamVi } = usePhamVi()
  return useMemo(() => {
    if (!currentUser || (scopeDonViId && !caDonVi) || !hasPermission('deXuat', 'read')) return 0
    return deXuats.filter((d) => loais.includes(d.loai) && (scopeDonViId ? d.donViId === scopeDonViId : trongPhamVi(d.donViId))
      && d.trangThai !== 'DA_PHE_DUYET' && d.trangThai !== 'TU_CHOI').length
  }, [deXuats, currentUser, scopeDonViId, hasPermission, loais.join(), trongPhamVi, caDonVi])
}
