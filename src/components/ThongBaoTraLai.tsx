import { Alert } from 'antd'
import type { CSSProperties } from 'react'
import { type DeXuatLuong, moTaTraLai, yKienTraLai } from '@/types/deXuat'
import { formatDate } from '@/utils/helpers'

/**
 * Phiếu bị trả lại (từ chối ở bất kỳ bước nào, hoặc yêu cầu bổ sung): ai trả, ngày nào, lý do; Kế toán sửa rồi trình lại
 * (đi lại từ Thủ trưởng đơn vị) hoặc xoá phiếu. Kèm các lần trả lại trước nếu phiếu đã trình lại.
 */
export default function ThongBaoTraLai({ dx, style }: { dx: DeXuatLuong; style?: CSSProperties }) {
  const tl = yKienTraLai(dx)
  const truoc = dx.lichSuTraLai ?? []
  if (!tl && !truoc.length) return null
  return (
    <div style={style}>
      {tl && (
        <Alert
          type={tl.ketQua === 'TU_CHOI' ? 'error' : 'warning'} showIcon style={{ marginBottom: truoc.length ? 8 : 0 }}
          title={`${moTaTraLai(tl)}${tl.ngay ? ` ngày ${formatDate(tl.ngay)}` : ''} - Kế toán sửa, bổ sung rồi trình lại (đi lại từ Thủ trưởng đơn vị), hoặc xoá phiếu`}
          description={tl.lyDo?.trim() ? `Lý do: ${tl.lyDo}` : 'Không ghi lý do - liên hệ người trả lại để biết nội dung cần sửa.'}
        />
      )}
      {truoc.length > 0 && (
        <Alert
          type="info" showIcon
          title={`Phiếu đã bị trả lại và trình lại ${truoc.length} lần`}
          description={(
            <ul style={{ paddingLeft: 18, margin: 0 }}>
              {truoc.map((t, i) => <li key={i}>{t.ngay ? `${formatDate(t.ngay)}: ` : ''}{moTaTraLai(t)}{t.lyDo?.trim() ? ` - ${t.lyDo}` : ''}</li>)}
            </ul>
          )}
        />
      )}
    </div>
  )
}
