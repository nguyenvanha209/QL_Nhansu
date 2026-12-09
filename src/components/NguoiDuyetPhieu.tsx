import { Tooltip } from 'antd'
import { useUserStore } from '@/store/userStore'
import type { DeXuatLuong } from '@/types/deXuat'
import type { UserRole } from '@/types/auth'
import { ROLE_LABELS } from '@/types/auth'
import { formatDate } from '@/utils/helpers'

/** Vai trò viết tắt cạnh tên người duyệt (Lãnh đạo không ghi - nhãn LĐ đã rõ) */
const VAI_TRO_NGAN: Partial<Record<UserRole, string>> = { ADMIN: 'Admin', CB_VH_XH: 'Chuyên viên' }

const KET_QUA: Record<string, { chu: string; mau: string }> = {
  DONG_Y: { chu: 'đồng ý', mau: '#389e0d' },
  PHE_DUYET: { chu: 'phê duyệt', mau: '#389e0d' },
  TU_CHOI: { chu: 'từ chối', mau: '#cf1322' },
  YEU_CAU_BO_SUNG: { chu: 'yêu cầu bổ sung', mau: '#d46b08' },
}

/**
 * Người duyệt từng bước ở Phòng VHXH (thẩm định) và Lãnh đạo Phòng (phê duyệt), chữ nhỏ:
 * "VHXH: Nguyễn Văn A (Chuyên viên) 10/12". Bước chưa ai duyệt thì không hiện.
 */
export default function NguoiDuyetPhieu({ dx }: { dx: DeXuatLuong }) {
  const users = useUserStore((s) => s.users)
  const buoc = [
    { nhan: 'VHXH', id: dx.nguoiXetDuyetId, ngay: dx.ngayXetDuyet, kq: dx.ketQuaXetDuyet, buoc: 'Phòng VHXH thẩm định' },
    { nhan: 'LĐ', id: dx.nguoiPheDuyetId, ngay: dx.ngayPheDuyet, kq: dx.ketQuaPheDuyet, buoc: 'Lãnh đạo Phòng phê duyệt' },
  ].filter((b) => b.id)
  if (!buoc.length) return <span style={{ color: '#bfbfbf', fontSize: 12 }}>-</span>
  return (
    <div style={{ fontSize: 12, lineHeight: 1.45 }}>
      {buoc.map((b) => {
        const u = users.find((x) => x.id === b.id)
        const kq = b.kq ? KET_QUA[b.kq] : undefined
        return (
          <Tooltip key={b.nhan} title={`${b.buoc}: ${u?.fullName ?? b.id}${u ? ` - ${ROLE_LABELS[u.role]}` : ''}${kq ? `, ${kq.chu}` : ''}${b.ngay ? ` ngày ${formatDate(b.ngay)}` : ''}`}>
            <div style={{ whiteSpace: 'nowrap' }}>
              <span style={{ color: '#8c8c8c' }}>{b.nhan}:</span> {u?.fullName ?? 'Tài khoản đã xoá'}
              {u && VAI_TRO_NGAN[u.role] && <span style={{ color: '#8c8c8c' }}> ({VAI_TRO_NGAN[u.role]})</span>}
              {b.ngay && <span style={{ color: kq?.mau ?? '#8c8c8c' }}> {formatDate(b.ngay).slice(0, 5)}</span>}
            </div>
          </Tooltip>
        )
      })}
    </div>
  )
}
