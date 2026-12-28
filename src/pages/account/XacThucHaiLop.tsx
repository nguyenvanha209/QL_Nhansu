import { useEffect, useState } from 'react'
import { Alert, App, Button, Divider, Input, Popconfirm, Space, Tag, Typography } from 'antd'
import { SafetyOutlined } from '@ant-design/icons'
import { batDauHaiLop, hoanTatHaiLop, layTrangThaiPhien, tatHaiLop } from '@/lib/auth'
import { logAction } from '@/utils/auditLogger'
import { useAuth } from '@/hooks/useAuth'

const { Title, Text, Paragraph } = Typography

/** Bật, tắt xác thực hai lớp (mã 6 số trên điện thoại). Máy chủ chưa hỗ trợ thì không hiện */
export default function XacThucHaiLop() {
  const { message } = App.useApp()
  const { currentUser, laQuanTri } = useAuth()
  const [bat, setBat] = useState<boolean | null>(null)
  const [dangBat, setDangBat] = useState<{ id: string; qr: string; khoa: string } | null>(null)
  const [ma, setMa] = useState('')
  const [loi, setLoi] = useState('')
  const [cho, setCho] = useState(false)

  useEffect(() => {
    let bo = false
    layTrangThaiPhien().then((t) => { if (!bo && typeof t === 'object') setBat(t.hai_lop) })
    return () => { bo = true }
  }, [])

  if (bat === null || !currentUser) return null
  const ghi = (moTa: string) => logAction(currentUser.id, currentUser.fullName, 'PASSWORD', 'User', { entityId: currentUser.id, donViId: currentUser.donViId ?? undefined, moTa })

  const batDau = async () => {
    setCho(true)
    const kq = await batDauHaiLop()
    setCho(false)
    if (!kq) { message.error('Chưa bật được, máy chủ không trả lời. Thử lại sau ít phút.'); return }
    setMa(''); setLoi(''); setDangBat(kq)
  }
  const xacNhan = async (v: string) => {
    if (!dangBat || v.length !== 6) return
    setCho(true)
    const l = await hoanTatHaiLop(dangBat.id, v)
    setCho(false)
    if (l) { setLoi(l); setMa(''); return }
    setDangBat(null); setBat(true)
    ghi(`Bật xác thực hai lớp: ${currentUser.username}`)
    message.success('Đã bật. Từ lần đăng nhập sau sẽ hỏi mã 6 số trên điện thoại.')
  }
  const tat = async () => {
    setCho(true)
    const ok = await tatHaiLop()
    setCho(false)
    if (!ok) { message.error('Chưa tắt được, thử lại sau ít phút'); return }
    setBat(false)
    ghi(`Tắt xác thực hai lớp: ${currentUser.username}`)
    message.success('Đã tắt xác thực hai lớp')
  }

  return (
    <>
      <Divider />
      <Title level={5} style={{ marginBottom: 12 }}>
        <SafetyOutlined style={{ marginRight: 6 }} />
        Xác thực hai lớp <Tag color={bat ? 'green' : undefined} style={{ marginInlineStart: 8 }}>{bat ? 'Đang bật' : 'Chưa bật'}</Tag>
      </Title>
      {!dangBat && (
        <Paragraph type="secondary">
          Khi đăng nhập phải nhập thêm mã 6 số trên điện thoại, nên người khác biết mật khẩu cũng không vào được.
          {laQuanTri && !bat && <Text strong> Tài khoản quản trị phải bật theo Quy chế an ninh mạng.</Text>}
        </Paragraph>
      )}
      {bat ? (
        <Popconfirm title="Tắt xác thực hai lớp?" description="Sau khi tắt, chỉ cần mật khẩu là đăng nhập được." okText="Tắt" okButtonProps={{ danger: true }} cancelText="Giữ nguyên" onConfirm={tat}>
          <Button loading={cho}>Tắt xác thực hai lớp</Button>
        </Popconfirm>
      ) : !dangBat ? (
        <Button type="primary" loading={cho} onClick={batDau}>Bật xác thực hai lớp</Button>
      ) : (
        <Space orientation="vertical" size={12} style={{ width: '100%' }}>
          <Text>1. Cài ứng dụng <b>Google Authenticator</b> hoặc <b>Microsoft Authenticator</b> trên điện thoại.</Text>
          <Text>2. Trong ứng dụng chọn thêm tài khoản, quét mã dưới đây:</Text>
          <img src={dangBat.qr} alt="Mã QR để bật xác thực hai lớp" width={200} height={200} style={{ background: '#fff', padding: 8, border: '1px solid #e2e8f0', borderRadius: 8 }} />
          <Text type="secondary">Không quét được thì nhập khóa: <Text code copyable>{dangBat.khoa}</Text></Text>
          <Text>3. Nhập mã 6 số đang hiện trên điện thoại:</Text>
          <Input.OTP length={6} value={ma} onChange={(v) => { setMa(v); void xacNhan(v) }} disabled={cho} />
          {loi && <Alert type="error" showIcon title={loi} />}
          <Alert type="warning" showIcon title="Đổi điện thoại hoặc gỡ ứng dụng" description="Tắt xác thực hai lớp trước, rồi bật lại trên máy mới. Lỡ mất điện thoại thì báo quản trị viên gỡ giúp." />
          <Button onClick={() => setDangBat(null)} disabled={cho}>Hủy</Button>
        </Space>
      )}
    </>
  )
}
