import { useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { Form, Input, Button, Typography, Alert, Spin } from 'antd'
import { UserOutlined, LockOutlined } from '@ant-design/icons'
import { useAuthStore } from '@/store/authStore'
import { useUserStore } from '@/store/userStore'
import { logAction } from '@/utils/auditLogger'
import {
  dangNhap, dangXuatMayChu, dangXuatVaDonMay, doiMatKhau, layDangDonMay, layTrangThaiPhien, ngheDangDonMay, nhapMaHaiLop, phienConThieu,
} from '@/lib/auth'
import type { LyDoDoiMatKhau } from '@/lib/auth'
import { luatMatKhau, QUY_TAC_MAT_KHAU } from '@/utils/matKhau'
import { syncFromSupabase } from '@/lib/syncFromSupabase'
import { initSeedData } from '@/utils/seed'
import BatHaiLop from './account/BatHaiLop'

const { Title, Text } = Typography

const LY_DO_DOI: Record<LyDoDoiMatKhau, string> = {
  DUOC_CAP: 'Mật khẩu này do quản trị viên cấp. Đặt mật khẩu riêng của bạn để tiếp tục.',
  CHUA_DAT_CHUAN: 'Quy định mới yêu cầu mật khẩu từ 14 ký tự. Đặt mật khẩu mới để tiếp tục.',
  QUA_60_NGAY: 'Tài khoản quản trị phải đổi mật khẩu 60 ngày một lần.',
}

export default function LoginPage() {
  const [form] = Form.useForm()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [buoc, setBuoc] = useState<'DANG_NHAP' | 'MA' | 'BAT_HAI_LOP' | LyDoDoiMatKhau>('DANG_NHAP')
  const [ma, setMa] = useState('')
  // Giữ trong bộ nhớ tới khi vào xong: bước đổi mật khẩu cần mật khẩu vừa nhập
  const [nhap, setNhap] = useState({ username: '', password: '' })
  const vuaBatHaiLop = useRef(false)
  const login = useAuthStore((s) => s.login)
  const users = useUserStore((s) => s.users)
  const navigate = useNavigate()
  const dangDonMay = useSyncExternalStore(ngheDangDonMay, layDangDonMay)

  const onFinish = async ({ username, password }: { username: string; password: string }) => {
    setLoading(true)
    setError('')

    const kq = await dangNhap(username, password)

    if (!kq.ok) {
      if ((kq.lyDo === 'SAI' || kq.lyDo === 'KHOA') && !kq.mayChuGhi) {
        const u = users.find((x) => x.username === username)
        logAction(u?.id ?? 'unknown', u?.fullName ?? username, 'LOGIN_FAIL', 'User', {
          entityId: u?.id,
          moTa: kq.lyDo === 'KHOA'
            ? `Đăng nhập thất bại: ${username} - tài khoản đang bị tạm khóa`
            : `Đăng nhập thất bại: ${username} - sai mật khẩu (còn ${kq.conLai} lần thử)`,
          donViId: u?.donViId ?? undefined,
        })
      }
      if (kq.lyDo === 'KHOA') {
        const den = new Date(kq.khoaDen)
        setError(`Tài khoản tạm khóa do nhập sai nhiều lần. Thử lại sau ${den.toLocaleTimeString('vi-VN')}.`)
      } else if (kq.lyDo === 'CHUA_CAU_HINH') {
        setError('Chưa cấu hình máy chủ dữ liệu. Liên hệ quản trị viên.')
      } else if (kq.lyDo === 'CHUA_KICH_HOAT') {
        setError('Tài khoản chưa được kích hoạt trên máy chủ xác thực. Liên hệ quản trị viên.')
      } else if (kq.lyDo === 'LOI') {
        setError('Không kết nối được máy chủ. Kiểm tra kết nối mạng rồi thử lại.')
      } else {
        setError(`Tên đăng nhập hoặc mật khẩu không đúng. Còn ${kq.conLai} lần thử.`)
      }
      setLoading(false)
      return
    }

    setNhap({ username, password })
    await buocKeTiep(username)
  }

  /** Đã đúng mật khẩu: còn thiếu mã hai lớp, đổi mật khẩu hay chưa bật hai lớp thì hỏi tiếp, đủ rồi thì vào phần mềm */
  const buocKeTiep = async (username: string) => {
    setLoading(true)
    const tt = await layTrangThaiPhien()
    if (tt === 'LOI') {
      dangXuatMayChu()
      setBuoc('DANG_NHAP')
      setError('Không kết nối được máy chủ. Kiểm tra kết nối mạng rồi thử lại.')
      setLoading(false)
      return
    }
    if (tt !== 'CHUA_CO' && phienConThieu(tt)) {
      setMa(''); setError('')
      setBuoc(tt.can_ma ? 'MA' : tt.ly_do_doi ?? 'BAT_HAI_LOP')
      setLoading(false)
      return
    }
    await vaoPhanMem(username)
  }

  const guiMa = async (v: string) => {
    if (v.length !== 6 || loading) return
    setLoading(true); setError('')
    const loi = await nhapMaHaiLop(v)
    if (loi) { setError(loi); setMa(''); setLoading(false); return }
    await buocKeTiep(nhap.username)
  }

  const guiMatKhauMoi = async ({ moi }: { moi: string }) => {
    setLoading(true); setError('')
    const kq = await doiMatKhau(nhap.username, nhap.password, moi)
    if (!kq.ok) {
      setError(kq.lyDo === 'LOI' && /khoá|khóa|ký tự/i.test(kq.thongBao) ? kq.thongBao : 'Chưa đổi được mật khẩu, mật khẩu cũ vẫn còn hiệu lực. Kiểm tra mạng rồi thử lại.')
      setLoading(false)
      return
    }
    setNhap((s) => ({ ...s, password: moi }))
    await buocKeTiep(nhap.username)
  }

  const vaoPhanMem = async (username: string) => {
    // Đã có phiên máy chủ → mới kéo được dữ liệu về (trước khi đăng nhập máy chủ không cho đọc)
    const dongBo = await syncFromSupabase()
    if (dongBo === 'error') {
      dangXuatMayChu()
      setBuoc('DANG_NHAP')
      setError('Không tải được dữ liệu từ máy chủ. Kiểm tra kết nối mạng rồi thử lại.')
      setLoading(false)
      return
    }
    initSeedData()
    const user = useUserStore.getState().findByUsername(username)
    if (!user) {
      dangXuatMayChu()
      setBuoc('DANG_NHAP')
      setError('Tài khoản đã bị khóa hoặc không còn hiệu lực.')
      setLoading(false)
      return
    }

    login(user)
    logAction(user.id, user.fullName, 'LOGIN', 'User', {
      entityId: user.id,
      moTa: `Đăng nhập: ${user.username}`,
      donViId: user.donViId ?? undefined,
    })
    if (vuaBatHaiLop.current) {
      logAction(user.id, user.fullName, 'PASSWORD', 'User', { entityId: user.id, moTa: `Bật xác thực hai lớp: ${user.username}`, donViId: user.donViId ?? undefined })
    }
    navigate('/dashboard')
  }

  if (dangDonMay) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, background: '#f1f5f9' }}>
        <Spin size="large" />
        <Text type="secondary">Đang đăng xuất, xóa dữ liệu trên máy này...</Text>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: '#f1f5f9' }}>
      {/* Layout 2 cột */}
      <div className="login-layout" style={{ display: 'flex', width: '100%', minHeight: '100vh' }}>
        {/* Hero panel bên trái */}
        <div className="login-hero" style={{ flex: '0 0 400px', minHeight: '100vh' }}>
          <div style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>
            {/* Logo đặc trưng của phần mềm */}
            <img
              src={`${import.meta.env.BASE_URL}logo-phuong.png`}
              alt="Quản lý nhân sự lao động tiền lương - Phường Gia Viên"
              width={300}
              height={300}
              style={{
                display: 'block', width: 300, maxWidth: '80%', height: 'auto', aspectRatio: '1 / 1',
                margin: '0 auto', borderRadius: '50%',
                background: '#fff', padding: 6,
                boxShadow: '0 10px 40px rgba(15,23,42,0.28), 0 0 0 4px rgba(255,255,255,0.18)',
              }}
            />
          </div>
        </div>

        {/* Form bên phải */}
        <div className="login-form-col" style={{
          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '40px 48px', overflow: 'auto',
        }}>
          <div style={{ width: '100%', maxWidth: 520 }}>
            <Title level={3} style={{ margin: '0 0 24px', fontWeight: 600 }}>{buoc === 'DANG_NHAP' ? 'Đăng nhập' : buoc === 'MA' ? 'Nhập mã trên điện thoại' : buoc === 'BAT_HAI_LOP' ? 'Bật xác thực hai lớp' : 'Đặt mật khẩu mới'}</Title>

            {error && <Alert type="error" title={error} showIcon style={{ marginBottom: 16, borderRadius: 8 }} />}

            {buoc === 'MA' && (
              <div>
                <Text style={{ display: 'block', marginBottom: 16 }}>Mở ứng dụng xác thực (Google Authenticator hoặc Microsoft Authenticator), nhập mã 6 số của "Nhan su Gia Vien".</Text>
                <Input.OTP length={6} size="large" autoFocus value={ma} disabled={loading} onChange={(v) => { setMa(v); void guiMa(v) }} />
                <Text type="secondary" style={{ display: 'block', margin: '16px 0' }}>Mất hoặc đổi điện thoại: báo quản trị viên gỡ giúp.</Text>
                <Button onClick={dangXuatVaDonMay} disabled={loading}>Quay lại đăng nhập</Button>
              </div>
            )}

            {buoc === 'BAT_HAI_LOP' && (
              <div style={{ marginBottom: 16 }}>
                <Alert type="info" showIcon title="Mọi tài khoản phải bật xác thực hai lớp. Chỉ làm một lần, những lần sau chỉ cần nhập mã 6 số." style={{ marginBottom: 16, borderRadius: 8 }} />
                {loading ? <Spin /> : <BatHaiLop nut="Đã cài, hiện mã QR" onXong={() => { vuaBatHaiLop.current = true; void buocKeTiep(nhap.username) }} />}
                <Button style={{ marginTop: 16 }} onClick={dangXuatVaDonMay} disabled={loading}>Quay lại đăng nhập</Button>
              </div>
            )}

            {buoc !== 'MA' && buoc !== 'DANG_NHAP' && buoc !== 'BAT_HAI_LOP' && (
              <Form onFinish={guiMatKhauMoi} size="large" layout="vertical">
                <Alert type="info" showIcon title={LY_DO_DOI[buoc]} style={{ marginBottom: 16, borderRadius: 8 }} />
                <Form.Item name="moi" label="Mật khẩu mới" extra={QUY_TAC_MAT_KHAU} validateFirst rules={[
                  { required: true, message: 'Nhập mật khẩu mới' }, luatMatKhau(() => nhap.username),
                  { validator: (_, v) => (v === nhap.password ? Promise.reject(new Error('Phải khác mật khẩu đang dùng')) : Promise.resolve()) },
                ]}>
                  <Input.Password autoFocus prefix={<LockOutlined style={{ color: '#94a3b8' }} />} autoComplete="new-password" style={{ borderRadius: 8, height: 44 }} />
                </Form.Item>
                <Form.Item name="lai" label="Nhập lại mật khẩu mới" dependencies={['moi']} rules={[
                  { required: true, message: 'Nhập lại mật khẩu mới' },
                  ({ getFieldValue }) => ({ validator: (_, v) => (!v || v === getFieldValue('moi') ? Promise.resolve() : Promise.reject(new Error('Hai lần nhập không khớp'))) }),
                ]}>
                  <Input.Password prefix={<LockOutlined style={{ color: '#94a3b8' }} />} autoComplete="new-password" style={{ borderRadius: 8, height: 44 }} />
                </Form.Item>
                <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 44, borderRadius: 8, fontWeight: 600, marginBottom: 12 }}>Đổi mật khẩu và tiếp tục</Button>
                <Button block onClick={dangXuatVaDonMay} disabled={loading}>Quay lại đăng nhập</Button>
              </Form>
            )}

            {buoc === 'DANG_NHAP' && <Form form={form} onFinish={onFinish} size="large" layout="vertical">
              <Form.Item name="username" label="Tên đăng nhập" rules={[{ required: true, message: 'Nhập tên đăng nhập' }]}>
                <Input prefix={<UserOutlined style={{ color: '#94a3b8' }} />} placeholder="Nhập tên đăng nhập" autoComplete="username" style={{ borderRadius: 8, height: 44 }} />
              </Form.Item>
              <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, message: 'Nhập mật khẩu' }]}>
                <Input.Password prefix={<LockOutlined style={{ color: '#94a3b8' }} />} placeholder="Nhập mật khẩu" autoComplete="current-password" style={{ borderRadius: 8, height: 44 }} />
              </Form.Item>
              <Form.Item style={{ marginBottom: 16 }}>
                <Button type="primary" htmlType="submit" block loading={loading} size="large" style={{ height: 44, borderRadius: 8, fontWeight: 600 }}>
                  Đăng nhập
                </Button>
              </Form.Item>
            </Form>}

            {/* Không công khai danh sách tên đăng nhập (giúp kẻ xấu dò mật khẩu) - tên đăng nhập do Phòng VH-XH cấp riêng */}
            <Text type="secondary" style={{ fontSize: 13, display: 'block', textAlign: 'center' }}>
              Tài khoản do Phòng Văn hóa - Xã hội cấp.
            </Text>
          </div>
        </div>
      </div>
    </div>
  )
}
