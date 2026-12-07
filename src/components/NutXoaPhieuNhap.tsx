import { App, Button, Popconfirm } from 'antd'
import { DeleteOutlined } from '@ant-design/icons'
import { useAuth } from '@/hooks/useAuth'
import { useDeXuatStore } from '@/store/deXuatStore'
import type { DeXuatLuong } from '@/types/deXuat'

/**
 * Xoá phiếu chưa ghi gì vào hồ sơ: bản nháp, hoặc phiếu bị từ chối (Hiệu trưởng, Phòng VHXH, Lãnh đạo Phòng / Admin).
 * Người xoá: Kế toán (quyền lập phiếu) của trường đó, hoặc quản trị. Phiếu đang trình, đã phê duyệt thì không.
 */
export function duocXoaPhieu(dx: DeXuatLuong, ctx: { hasPermission: (r: any, a: any) => boolean; laQuanTri: boolean; scopeDonViId?: string | null }) {
  if (dx.trangThai !== 'NHAP' && dx.trangThai !== 'TU_CHOI') return false
  return ctx.laQuanTri || (ctx.hasPermission('deXuat', 'write') && dx.donViId === ctx.scopeDonViId)
}

/** Nút Xoá phiếu Bản nháp / phiếu bị từ chối, có hỏi xác nhận */
export default function NutXoaPhieuNhap({ dx, nho, sauKhiXoa }: { dx: DeXuatLuong; nho?: boolean; sauKhiXoa?: () => void }) {
  const { message } = App.useApp()
  const { currentUser, hasPermission, laQuanTri, scopeDonViId } = useAuth()
  if (!currentUser || !duocXoaPhieu(dx, { hasPermission, laQuanTri, scopeDonViId })) return null
  const nhan = dx.trangThai === 'NHAP' ? 'nháp' : 'bị từ chối'
  const xoa = () => {
    if (useDeXuatStore.getState().xoaDeXuatNhap(dx.id, currentUser.id, currentUser.fullName)) {
      message.success(`Đã xoá phiếu ${nhan} ${dx.ma}`)
      sauKhiXoa?.()
    } else message.error('Phiếu đang trình, đã phê duyệt hoặc không còn - không xoá được')
  }
  return (
    <Popconfirm
      title={`Xoá phiếu ${nhan} ${dx.ma}?`}
      description={<>{dx.tieuDe}<br />{dx.chiTiet.length} người - xoá xong không khôi phục được{dx.trangThai === 'TU_CHOI' ? ' (phiếu chưa ghi gì vào hồ sơ lương)' : ''}.</>}
      okText="Xoá phiếu" okButtonProps={{ danger: true }} cancelText="Không"
      onConfirm={xoa}
    >
      <Button size={nho ? 'small' : undefined} danger icon={<DeleteOutlined />}>{nho ? null : 'Xoá phiếu'}</Button>
    </Popconfirm>
  )
}
