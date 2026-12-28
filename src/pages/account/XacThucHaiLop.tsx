import { useEffect, useState } from 'react'
import { App, Button, Divider, Popconfirm, Tag, Typography } from 'antd'
import { SafetyOutlined } from '@ant-design/icons'
import { dangXuatVaDonMay, layTrangThaiPhien, tatHaiLop } from '@/lib/auth'
import { choGhiXong } from '@/lib/supabase'
import { logAction } from '@/utils/auditLogger'
import { useAuth } from '@/hooks/useAuth'
import BatHaiLop from './BatHaiLop'

const { Title, Text, Paragraph } = Typography

/** Bật, tắt xác thực hai lớp (mã 6 số trên điện thoại). Máy chủ chưa hỗ trợ thì không hiện */
export default function XacThucHaiLop() {
  const { message } = App.useApp()
  const { currentUser, laQuanTri } = useAuth()
  const [bat, setBat] = useState<boolean | null>(null)
  const [batBuoc, setBatBuoc] = useState(false)
  const [mo, setMo] = useState(false)
  const [cho, setCho] = useState(false)

  useEffect(() => {
    let bo = false
    layTrangThaiPhien().then((t) => {
      if (bo || typeof t !== 'object') return
      setBat(t.hai_lop); setBatBuoc(!!t.han_hai_lop)
    })
    return () => { bo = true }
  }, [])

  if (bat === null || !currentUser) return null
  const ghi = (moTa: string) => logAction(currentUser.id, currentUser.fullName, 'PASSWORD', 'User', { entityId: currentUser.id, donViId: currentUser.donViId ?? undefined, moTa })

  const xong = () => {
    setMo(false); setBat(true)
    ghi(`Bật xác thực hai lớp: ${currentUser.username}`)
    message.success('Đã bật. Từ lần đăng nhập sau sẽ hỏi mã 6 số trên điện thoại.')
  }
  const tat = async () => {
    setCho(true)
    // Gỡ xong là máy chủ ngừng nhận dữ liệu của phiên này: gửi nốt thay đổi đang chờ trước
    if (batBuoc) await choGhiXong()
    const ok = await tatHaiLop()
    setCho(false)
    if (!ok) { message.error('Chưa gỡ được, thử lại sau ít phút'); return }
    ghi(`${batBuoc ? 'Đổi điện thoại, gỡ' : 'Tắt'} xác thực hai lớp: ${currentUser.username}`)
    if (batBuoc) { dangXuatVaDonMay(); return }
    setBat(false)
    message.success('Đã tắt xác thực hai lớp')
  }

  return (
    <>
      <Divider />
      <Title level={5} style={{ marginBottom: 12 }}>
        <SafetyOutlined style={{ marginRight: 6 }} />
        Xác thực hai lớp <Tag color={bat ? 'green' : undefined} style={{ marginInlineStart: 8 }}>{bat ? 'Đang bật' : 'Chưa bật'}</Tag>
      </Title>
      {!mo && (
        <Paragraph type="secondary">
          Khi đăng nhập phải nhập thêm mã 6 số trên điện thoại, nên người khác biết mật khẩu cũng không vào được.
          {!bat && (batBuoc || laQuanTri) && <Text strong> {batBuoc ? 'Mọi tài khoản đều phải bật.' : 'Tài khoản quản trị phải bật theo Quy chế an ninh mạng.'}</Text>}
        </Paragraph>
      )}
      {bat ? (
        <Popconfirm
          title={batBuoc ? 'Chuyển sang điện thoại khác?' : 'Tắt xác thực hai lớp?'}
          description={batBuoc ? 'Phần mềm sẽ đăng xuất. Đăng nhập lại rồi quét mã QR mới bằng điện thoại mới.' : 'Sau khi tắt, chỉ cần mật khẩu là đăng nhập được.'}
          okText={batBuoc ? 'Đổi điện thoại' : 'Tắt'} okButtonProps={{ danger: true }} cancelText="Giữ nguyên" onConfirm={tat}>
          <Button loading={cho}>{batBuoc ? 'Đổi điện thoại' : 'Tắt xác thực hai lớp'}</Button>
        </Popconfirm>
      ) : !mo ? (
        <Button type="primary" onClick={() => setMo(true)}>Bật xác thực hai lớp</Button>
      ) : (
        <>
          <BatHaiLop onXong={xong} nut="Đã cài, hiện mã QR" />
          <Button style={{ marginTop: 12 }} onClick={() => setMo(false)}>Hủy</Button>
        </>
      )}
    </>
  )
}
