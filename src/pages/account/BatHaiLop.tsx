import { useState } from 'react'
import { Alert, Button, Input, Space, Typography } from 'antd'
import { batDauHaiLop, hoanTatHaiLop } from '@/lib/auth'

const { Text } = Typography

/** Các bước bật xác thực hai lớp: cài ứng dụng → quét mã QR → nhập mã 6 số. Dùng ở trang tài khoản và lúc đăng nhập (khi bắt buộc) */
export default function BatHaiLop({ onXong, nut }: { onXong: () => void; nut: string }) {
  const [dangBat, setDangBat] = useState<{ id: string; qr: string; khoa: string } | null>(null)
  const [ma, setMa] = useState('')
  const [loi, setLoi] = useState('')
  const [cho, setCho] = useState(false)

  const batDau = async () => {
    setCho(true); setLoi('')
    const kq = await batDauHaiLop()
    setCho(false)
    if (!kq) { setLoi('Chưa lấy được mã QR, máy chủ không trả lời. Thử lại sau ít phút.'); return }
    setMa(''); setDangBat(kq)
  }
  const xacNhan = async (v: string) => {
    if (!dangBat || v.length !== 6 || cho) return
    setCho(true); setLoi('')
    const l = await hoanTatHaiLop(dangBat.id, v)
    setCho(false)
    if (l) { setLoi(l); setMa(''); return }
    onXong()
  }

  return (
    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
      <Text>1. Cài ứng dụng <b>Google Authenticator</b> hoặc <b>Microsoft Authenticator</b> trên điện thoại (tải miễn phí ở CH Play, App Store).</Text>
      {!dangBat ? <Button type="primary" loading={cho} onClick={batDau}>{nut}</Button> : (
        <>
          <Text>2. Trong ứng dụng chọn thêm tài khoản, quét mã dưới đây:</Text>
          <img src={dangBat.qr} alt="Mã QR để bật xác thực hai lớp" width={200} height={200} style={{ background: '#fff', padding: 8, border: '1px solid #e2e8f0', borderRadius: 8 }} />
          <Text type="secondary">Không quét được thì nhập khóa: <Text code copyable>{dangBat.khoa}</Text></Text>
          <Text>3. Nhập mã 6 số đang hiện trên điện thoại:</Text>
          <Input.OTP length={6} value={ma} onChange={(v) => { setMa(v); void xacNhan(v) }} disabled={cho} />
          <Text type="secondary">Không gỡ ứng dụng sau khi bật: mỗi lần đăng nhập đều cần mã. Mất điện thoại thì báo quản trị viên gỡ giúp.</Text>
        </>
      )}
      {loi && <Alert type="error" showIcon title={loi} />}
    </Space>
  )
}
