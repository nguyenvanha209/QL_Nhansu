import { useState } from 'react'
import { Alert, App, Button, Input, Modal, Table, Tag, Typography } from 'antd'
import dayjs from 'dayjs'
import { useAuth } from '@/hooks/useAuth'
import { guiNhatKy } from '@/lib/nhatKyMayChu'
import { logAction } from '@/utils/auditLogger'
import { VIEC_DINH_KY } from '@/utils/viecDinhKy'
import type { DongViec } from '@/utils/viecDinhKy'

const { Text } = Typography

/** Sổ theo dõi việc bảo mật phải làm định kỳ theo Quy chế an ninh mạng của thành phố */
export default function ViecDinhKyModal({ open, onClose, ds, taiLai }: { open: boolean; onClose: () => void; ds: DongViec[]; taiLai: () => Promise<void> }) {
  const { message } = App.useApp()
  const { currentUser } = useAuth()
  const [ghi, setGhi] = useState<DongViec | null>(null)
  const [ketQua, setKetQua] = useState('')
  const [dangLuu, setDangLuu] = useState(false)

  const luu = async () => {
    if (!ghi || !currentUser) return
    setDangLuu(true)
    logAction(currentUser.id, currentUser.fullName, 'APPROVE', 'ViecDinhKy', { entityId: ghi.ma, moTa: `${ghi.ten}: ${ketQua.trim()}` })
    await guiNhatKy()
    await taiLai()
    setDangLuu(false)
    setGhi(null); setKetQua('')
    message.success('Đã ghi nhận vào nhật ký')
  }

  return (
    <Modal open={open} onCancel={onClose} title="Việc bảo mật định kỳ" width={1000} destroyOnHidden footer={<Button onClick={onClose}>Đóng</Button>}>
      <Alert type="info" showIcon style={{ marginBottom: 12 }} title="Làm xong việc nào thì bấm Ghi nhận, ghi ngắn kết quả. Ngày và người làm do máy chủ ghi, dùng làm minh chứng khi báo cáo, đánh giá." />
      <Table<DongViec> size="small" rowKey="ma" dataSource={ds} pagination={false} scroll={{ x: 938 }}
        columns={[
          { title: 'Việc', key: 'v', width: 320, render: (_, r) => <><div>{r.ten}</div><Text type="secondary" style={{ fontSize: 12 }}>{r.canCu}</Text></> },
          { title: 'Chu kỳ', dataIndex: 'kyTen', width: 106 },
          { title: 'Lần gần nhất', key: 'l', width: 210, render: (_, r) => (r.luc ? <><div>{dayjs(r.luc).format('DD/MM/YYYY')}{r.nguoi ? `, ${r.nguoi}` : ''}</div>{r.ghiChu && <Text type="secondary" style={{ fontSize: 12 }}>{r.ghiChu}</Text>}</> : 'Chưa làm lần nào') },
          { title: 'Hạn tới', key: 'h', width: 112, render: (_, r) => (r.han ? r.han.format('DD/MM/YYYY') : '') },
          { title: 'Tình trạng', key: 't', width: 96, render: (_, r) => (r.quaHan ? <Tag color="red">{r.luc ? 'Quá hạn' : 'Cần làm'}</Tag> : <Tag color="green">Trong hạn</Tag>) },
          { title: '', key: 'g', width: 94, render: (_, r) => (VIEC_DINH_KY.find((v) => v.ma === r.ma)?.tuDong ? null : <Button size="small" onClick={() => { setKetQua(''); setGhi(r) }}>Ghi nhận</Button>) },
        ]} />
      <Modal open={!!ghi} title={ghi?.ten} onCancel={() => setGhi(null)} onOk={luu} okText="Ghi nhận" cancelText="Hủy" okButtonProps={{ loading: dangLuu, disabled: !ketQua.trim() }} destroyOnHidden>
        <p>{ghi?.huongDan}</p>
        <Input.TextArea rows={3} maxLength={500} value={ketQua} onChange={(e) => setKetQua(e.target.value)} placeholder="Kết quả, nơi cất, người tham gia..." />
      </Modal>
    </Modal>
  )
}
