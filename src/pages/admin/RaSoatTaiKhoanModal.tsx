import { useEffect, useMemo, useState } from 'react'
import { Alert, App, Button, DatePicker, Input, Modal, Popconfirm, Segmented, Space, Table, Tag, Typography } from 'antd'
import dayjs from 'dayjs'
import { useUserStore } from '@/store/userStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useAuth } from '@/hooks/useAuth'
import { ROLE_LABELS } from '@/types/auth'
import type { UserRole } from '@/types/auth'
import { datHanHaiLop, datHanMatKhau, goHaiLop, layAnToanTaiKhoan } from '@/lib/auth'
import type { AnToanTaiKhoan } from '@/lib/auth'
import { guiNhatKy } from '@/lib/nhatKyMayChu'
import { logAction } from '@/utils/auditLogger'
import { demQuyenRieng } from '@/utils/rbac'
import { raSoatTaiKhoan, tinhTrangMatKhau, xuatRaSoat } from '@/utils/raSoatTaiKhoan'
import type { DongRaSoat } from '@/utils/raSoatTaiKhoan'

const { Text } = Typography
type ViecCanMatKhau = { ten: string; moTa: string; lam: (mk: string) => Promise<string | null> }

/** Rà soát quyền định kỳ 6 tháng: tài khoản cần thu hồi, tình trạng mật khẩu, hai lớp; đặt ngày bắt buộc mật khẩu 14 ký tự */
export default function RaSoatTaiKhoanModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { message } = App.useApp()
  const { currentUser } = useAuth()
  const users = useUserStore((s) => s.users)
  const khoa = useUserStore((s) => s.softDelete)
  const donVis = useDanhMucStore((s) => s.donVis)
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const [at, setAt] = useState<AnToanTaiKhoan | null>(null)
  const [dangTai, setDangTai] = useState(true)
  const [loc, setLoc] = useState<'CAN' | 'TAT_CA'>('CAN')
  const [han, setHan] = useState<dayjs.Dayjs | null>(null)
  const [hanHL, setHanHL] = useState<dayjs.Dayjs | null>(null)
  const [viec, setViec] = useState<ViecCanMatKhau | null>(null)
  const [mk, setMk] = useState('')
  const [dangLam, setDangLam] = useState(false)

  const tai = () => layAnToanTaiKhoan().then((x) => { setAt(x); setHan(x?.han ? dayjs(x.han) : null); setHanHL(x?.han_hai_lop ? dayjs(x.han_hai_lop) : null); setDangTai(false) })
  useEffect(() => { if (open) void tai() }, [open])

  const ds = useMemo(() => raSoatTaiKhoan(users, donVis, vienChucs, at), [users, donVis, vienChucs, at])
  const canXem = ds.filter((r) => r.canXem.length)
  const chuaDat = ds.filter((r) => r.at && !r.at.dat_chuan).length
  const chuaBat = ds.filter((r) => r.at && !r.at.hai_lop).length
  const lanCuoi = at?.ra_soat_cuoi ? dayjs(at.ra_soat_cuoi) : null
  const denKy = !!at && (!lanCuoi || lanCuoi.add(6, 'month').isBefore(dayjs()))

  const xacNhan = async () => {
    if (!currentUser) return
    logAction(currentUser.id, currentUser.fullName, 'APPROVE', 'RaSoatQuyen', { moTa: `Đã rà soát quyền ${ds.length} tài khoản đang hoạt động, còn ${canXem.length} tài khoản có điểm cần xem` })
    await guiNhatKy()
    await tai()
    message.success('Đã ghi nhận kỳ rà soát')
  }
  const lamViec = async () => {
    if (!viec) return
    setDangLam(true)
    const loi = await viec.lam(mk)
    setDangLam(false)
    if (loi) { message.error(loi); return }
    message.success('Đã xong')
    setViec(null); setMk('')
    void tai()
  }
  const hanMoi = han?.format('YYYY-MM-DD') ?? null
  const hanHLMoi = hanHL?.format('YYYY-MM-DD') ?? null

  return (
    <Modal open={open} onCancel={onClose} title="Rà soát quyền, bảo mật tài khoản" width={1140} destroyOnHidden
      footer={<Space wrap>
        <Button onClick={onClose}>Đóng</Button>
        <Button onClick={() => xuatRaSoat(ds)}>Xuất Excel để ký</Button>
        <Popconfirm title="Ghi nhận đã rà soát xong kỳ này?" onConfirm={xacNhan} okText="Ghi nhận" cancelText="Chưa">
          <Button type="primary" disabled={!at}>Xác nhận đã rà soát</Button>
        </Popconfirm>
      </Space>}>
      {!dangTai && !at && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title="Chưa lấy được tình trạng đăng nhập, mật khẩu từ máy chủ" description="Máy chủ chưa chạy bản cập nhật bảo mật số 15 hoặc mất kết nối. Danh sách dưới đây chỉ đối chiếu với hồ sơ và đơn vị." />}
      {at && (
        <Alert type={denKy ? 'warning' : 'success'} showIcon style={{ marginBottom: 12 }}
          title={lanCuoi ? `Rà soát gần nhất: ${lanCuoi.format('DD/MM/YYYY')}. ${denKy ? 'Đã quá 6 tháng.' : `Kỳ sau trước ${lanCuoi.add(6, 'month').format('DD/MM/YYYY')}.`}` : 'Chưa có kỳ rà soát nào. Quy chế yêu cầu ít nhất 6 tháng một lần.'} />
      )}
      {at && (
        <Space wrap style={{ marginBottom: 12 }}>
          <Text>Ngày bắt buộc mật khẩu 14 ký tự:</Text>
          <DatePicker format="DD/MM/YYYY" value={han} onChange={setHan} placeholder="Chưa bắt buộc" />
          <Button disabled={hanMoi === at.han} onClick={() => setViec({
            ten: hanMoi ? `Bắt buộc từ ${han!.format('DD/MM/YYYY')}` : 'Bỏ ngày bắt buộc',
            moTa: hanMoi ? `Từ ngày này, ${chuaDat} tài khoản còn dùng mật khẩu theo quy tắc cũ phải đổi mật khẩu mới xem được dữ liệu. Tài khoản quản trị phải đổi 60 ngày một lần.` : 'Các tài khoản đang có không bị bắt đổi mật khẩu nữa.',
            lam: (m) => datHanMatKhau(currentUser?.username ?? '', m, hanMoi),
          })}>Lưu ngày</Button>
          <Text type="secondary">{ds.length - chuaDat}/{ds.length} tài khoản đã đạt chuẩn</Text>
        </Space>
      )}
      {at && at.han_hai_lop !== undefined && (
        <Space wrap style={{ marginBottom: 12 }}>
          <Text>Ngày bắt buộc xác thực hai lớp:</Text>
          <DatePicker format="DD/MM/YYYY" value={hanHL} onChange={setHanHL} placeholder="Chưa bắt buộc" />
          <Button disabled={hanHLMoi === at.han_hai_lop} onClick={() => setViec({
            ten: hanHLMoi ? `Bắt buộc hai lớp từ ${hanHL!.format('DD/MM/YYYY')}` : 'Bỏ bắt buộc hai lớp',
            moTa: hanHLMoi ? `Từ ngày này, ${chuaBat} tài khoản chưa bật phải bật hai lớp ngay khi đăng nhập mới xem được dữ liệu.` : 'Mọi người tự chọn bật hoặc tắt hai lớp.',
            lam: (m) => datHanHaiLop(currentUser?.username ?? '', m, hanHLMoi),
          })}>Lưu ngày</Button>
          <Text type="secondary">{ds.length - chuaBat}/{ds.length} tài khoản đã bật</Text>
        </Space>
      )}
      <div style={{ marginBottom: 12 }}>
        <Segmented value={loc} onChange={setLoc} options={[{ value: 'CAN', label: `Cần xem lại (${canXem.length})` }, { value: 'TAT_CA', label: `Tất cả (${ds.length})` }]} />
      </div>
      <Table<DongRaSoat> size="small" rowKey={(r) => r.user.id} loading={dangTai} dataSource={loc === 'CAN' ? canXem : ds} pagination={{ pageSize: 15 }} scroll={{ x: 1106 }}
        columns={[
          { title: 'Tài khoản', key: 'tk', width: 210, render: (_, r) => <><div>{r.user.username}</div><Text type="secondary" style={{ fontSize: 12 }}>{r.user.fullName}</Text></> },
          {
            title: 'Vai trò, phạm vi', key: 'vt', width: 210,
            render: (_, r) => <><div>{ROLE_LABELS[r.user.role as UserRole]}{demQuyenRieng(r.user.quyenRieng) > 0 && <Tag color="orange" style={{ marginInlineStart: 6 }}>Quyền riêng</Tag>}</div><Text type="secondary" style={{ fontSize: 12 }}>{r.donViTen}</Text></>,
          },
          { title: 'Đăng nhập gần nhất', key: 'dn', width: 116, render: (_, r) => (r.at?.dang_nhap_cuoi ? dayjs(r.at.dang_nhap_cuoi).format('DD/MM/YYYY') : '') },
          { title: 'Mật khẩu', key: 'mk', width: 136, render: (_, r) => tinhTrangMatKhau(r.at) },
          {
            title: 'Hai lớp', key: 'hl', width: 84,
            render: (_, r) => (r.at?.hai_lop ? <Button size="small" type="link" style={{ padding: 0 }} onClick={() => setViec({
              ten: `Gỡ hai lớp của ${r.user.username}`, moTa: 'Dùng khi người này mất hoặc đổi điện thoại. Sau khi gỡ, họ đăng nhập bằng mật khẩu rồi bật lại.',
              lam: (m) => goHaiLop(currentUser?.username ?? '', m, r.user.username),
            })}>Đã bật</Button> : r.at ? 'Chưa' : ''),
          },
          { title: 'Cần xem lại', key: 'cx', width: 250, render: (_, r) => <Space size={[4, 4]} wrap>{r.canXem.map((c) => <Tag key={c} color="gold" style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>{c}</Tag>)}</Space> },
          {
            title: 'Thu hồi', key: 'th', width: 100,
            render: (_, r) => (r.user.id === currentUser?.id ? null : (
              <Popconfirm title={`Khóa tài khoản ${r.user.username}?`} description="Mất quyền xem dữ liệu ngay. Mở lại được ở trang Tài khoản." okText="Khóa" okButtonProps={{ danger: true }} cancelText="Hủy" onConfirm={() => khoa(r.user.id)}>
                <Button size="small" danger>Khóa</Button>
              </Popconfirm>
            )),
          },
        ]} />
      <Modal open={!!viec} title={viec?.ten} onCancel={() => { setViec(null); setMk('') }} onOk={lamViec} okText="Xác nhận" cancelText="Hủy" okButtonProps={{ loading: dangLam, disabled: !mk }} destroyOnHidden>
        <p>{viec?.moTa}</p>
        <Input.Password value={mk} onChange={(e) => setMk(e.target.value)} onPressEnter={() => mk && void lamViec()} placeholder="Mật khẩu quản trị viên của bạn" autoComplete="current-password" />
      </Modal>
    </Modal>
  )
}
