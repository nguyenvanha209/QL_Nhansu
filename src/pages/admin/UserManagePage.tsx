import { useState, useMemo, useEffect, useCallback } from 'react'
import {
  Card, Table, Button, Modal, Form, Input, Select, Space, Tag, Popconfirm,
  Typography, App, Row, Col, Alert, Badge, Tooltip, Checkbox, Switch, Segmented,
} from 'antd'
import {
  PlusOutlined, EditOutlined, LockOutlined, UnlockOutlined, CheckOutlined, CloseOutlined, DeleteOutlined,
} from '@ant-design/icons'
import { useUserStore } from '@/store/userStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { ROLE_LABELS } from '@/types/auth'
import type { User, UserRole } from '@/types/auth'
import {
  RESOURCES, ROLE_DESC, khoaQuyen, quyenTheoVaiTro, tinhQuyenRieng, demQuyenRieng, can, tenQuyen,
} from '@/utils/rbac'
import { KHOI_DON_VI, khoiCuaLoai } from '@/types/donVi'
import type { KhoiDonVi } from '@/types/donVi'
import { formatDate } from '@/utils/helpers'
import { useAuth } from '@/hooks/useAuth'
import { adminDatMatKhau, adminXoaMatKhau, layAnToanTaiKhoan, layViecDinhKy } from '@/lib/auth'
import { luatMatKhau, QUY_TAC_MAT_KHAU } from '@/utils/matKhau'
import { logAction } from '@/utils/auditLogger'
import { soSanhTruong, thuTuTruong } from '@/utils/dinhMuc'
import TaoTaiKhoanDonViModal from './TaoTaiKhoanDonViModal'
import RaSoatTaiKhoanModal from './RaSoatTaiKhoanModal'
import ViecDinhKyModal from './ViecDinhKyModal'
import { lapSoViec } from '@/utils/viecDinhKy'
import type { DongViec } from '@/utils/viecDinhKy'

const { Title, Text } = Typography

const ROLE_COLOR: Record<UserRole, string> = {
  ADMIN: 'red', CB_VH_XH: 'blue', LANH_DAO: 'purple', HIEU_TRUONG: 'gold', CB_TRUONG: 'green',
}

// Tài khoản quản lý tách theo khối: cấp phường (quản trị, Phòng VHXH) và từng khối đơn vị
type KhoiTaiKhoan = 'CAP_PHUONG' | KhoiDonVi
const KHOI_TAI_KHOAN: { key: KhoiTaiKhoan; ten: string }[] = [{ key: 'CAP_PHUONG', ten: 'Cấp phường' }, ...KHOI_DON_VI]
/** Chức năng chỉ có ở trường học - không hiện trong bảng quyền của tài khoản cơ quan, đơn vị sự nghiệp */
const CHUC_NANG_RIENG_TRUONG = new Set(['quyMo', 'thongTinTruong'])

// Bảng quyền: chỉ xem khi theo mặc định vai trò, tích chọn được khi bật tùy chỉnh.
// Ô nào khác mặc định của vai trò được tô màu để thấy ngay đã sửa tay chỗ nào.
function BangQuyen({
  role, chon, onDoi, choSua, khoi,
}: {
  role: UserRole
  chon: Record<string, boolean>
  onDoi: (k: string, v: boolean) => void
  choSua: boolean
  khoi?: KhoiDonVi
}) {
  return (
    <div style={{ overflowX: 'auto', marginTop: 8 }}>
      <Alert title={ROLE_DESC[role]} type="info" showIcon style={{ marginBottom: 8, fontSize: 13 }} />
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ background: '#fafafa' }}>
            <th style={{ textAlign: 'left', padding: '4px 8px', borderBottom: '1px solid #f0f0f0', width: 190 }}>Chức năng</th>
            <th style={{ textAlign: 'left', padding: '4px 8px', borderBottom: '1px solid #f0f0f0' }}>Quyền</th>
          </tr>
        </thead>
        <tbody>
          {RESOURCES.filter((r) => !khoi || khoi === 'TRUONG_HOC' || !CHUC_NANG_RIENG_TRUONG.has(r.key)).map((r) => (
            <tr key={r.key} style={{ borderBottom: '1px solid #f5f5f5' }}>
              <td style={{ padding: '4px 8px', verticalAlign: 'top' }}>{r.label}</td>
              <td style={{ padding: '2px 8px' }}>
                <Space size={[4, 2]} wrap>
                  {r.actions.map((a) => {
                    const k = khoaQuyen(r.key, a.key)
                    const macDinh = quyenTheoVaiTro(role, r.key, a.key)
                    const co = chon[k] ?? macDinh
                    const khac = co !== macDinh
                    const nen = khac ? (co ? '#f6ffed' : '#fff2f0') : undefined
                    return choSua ? (
                      <Tooltip key={a.key} title={khac ? (co ? 'Cấp thêm ngoài vai trò' : 'Đã thu hồi so với vai trò') : undefined}>
                        <Checkbox checked={co} style={{ background: nen, padding: '0 4px', borderRadius: 4 }}
                          onChange={(e: { target: { checked: boolean } }) => onDoi(k, e.target.checked)}>
                          {a.label}
                        </Checkbox>
                      </Tooltip>
                    ) : (
                      <span key={a.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, marginRight: 8, color: co ? undefined : '#bfbfbf' }}>
                        {co ? <CheckOutlined style={{ color: '#52c41a' }} /> : <CloseOutlined style={{ color: '#d9d9d9' }} />}
                        {a.label}
                      </span>
                    )
                  })}
                </Space>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── Component chính ─────────────────────────────────────────────────────────
export default function UserManagePage() {
  const { message } = App.useApp()
  const { currentUser } = useAuth()
  const { users, addUser, updateUser, softDelete, xoaTaiKhoan } = useUserStore()
  const allDonVis = useDanhMucStore((s) => s.donVis)
  const donVis = useMemo(() => allDonVis.filter((d) => d.active).sort(soSanhTruong), [allDonVis])

  const [open, setOpen] = useState(false)
  const [moTaoDonVi, setMoTaoDonVi] = useState(false)
  const [moRaSoat, setMoRaSoat] = useState(false)
  const [moViec, setMoViec] = useState(false)
  // null = máy chủ chưa có sổ việc định kỳ (tools/sql/17): không hiện nút
  const [soViec, setSoViec] = useState<DongViec[] | null>(null)
  const taiSoViec = useCallback(async () => {
    const [lan, at] = await Promise.all([layViecDinhKy(), layAnToanTaiKhoan()])
    if (!lan) return
    const quanTri = useUserStore.getState().users.filter((u) => u.active && u.role === 'ADMIN').map((u) => u.username)
    setSoViec(lapSoViec(lan, at, quanTri))
  }, [])
  useEffect(() => { void taiSoViec() }, [taiSoViec])
  const viecCanLam = soViec?.filter((v) => v.quaHan).length ?? 0
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  // Bảng tích chọn quyền; rỗng nghĩa là đang theo đúng mặc định của vai trò
  const [tuyChinhQuyen, setTuyChinhQuyen] = useState(false)
  const [chonQuyen, setChonQuyen] = useState<Record<string, boolean>>({})
  const [form] = Form.useForm()
  const [selectedRole, setSelectedRole] = useState<UserRole | undefined>()
  const donViDangChon = Form.useWatch('donViId', form) as string | undefined

  // Bộ lọc
  const [filterRole, setFilterRole] = useState<UserRole | 'ALL'>('ALL')
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'active' | 'locked'>('ALL')
  const [filterDonVi, setFilterDonVi] = useState<string>('ALL')
  const [khoiXem, setKhoiXem] = useState<KhoiTaiKhoan | 'ALL'>('ALL')
  const khoiTheoDonVi = useMemo(() => new Map(allDonVis.map((d) => [d.id, khoiCuaLoai(d.loai)])), [allDonVis])
  const khoiCua = (u: Pick<User, 'donViId' | 'role'>): KhoiTaiKhoan =>
    (u.donViId && (u.role === 'HIEU_TRUONG' || u.role === 'CB_TRUONG') ? khoiTheoDonVi.get(u.donViId) ?? 'TRUONG_HOC' : 'CAP_PHUONG')
  const donViThemDuocChon = (id?: string) => {
    const khoi = id ? khoiTheoDonVi.get(id) : undefined
    return khoi && khoi !== 'TRUONG_HOC' ? donVis.filter((d) => d.id !== id && khoiCuaLoai(d.loai) === khoi) : []
  }
  // Ô chọn đơn vị chia nhóm theo khối; đang xem một khối thì chỉ hiện đơn vị của khối đó
  const donViTheoKhoi = KHOI_DON_VI
    .filter((k) => khoiXem === 'ALL' || khoiXem === 'CAP_PHUONG' || k.key === khoiXem)
    .map((k) => ({ label: k.ten, title: k.ten, options: donVis.filter((d) => khoiCuaLoai(d.loai) === k.key).map((d) => ({ value: d.id, label: d.ten })) }))
    .filter((n) => n.options.length)

  const filtered = users.filter((u) => {
    if (khoiXem !== 'ALL' && khoiCua(u) !== khoiXem) return false
    if (filterRole !== 'ALL' && u.role !== filterRole) return false
    if (filterStatus === 'active' && !u.active) return false
    if (filterStatus === 'locked' && u.active) return false
    if (filterDonVi !== 'ALL' && u.donViId !== filterDonVi) return false
    return true
  })

  // Trải quyền riêng đã lưu thành bảng tích chọn để hiển thị
  const trai = (role: UserRole | undefined, q: User['quyenRieng']) => {
    const out: Record<string, boolean> = {}
    if (!role) return out
    for (const r of RESOURCES) {
      for (const a of r.actions) {
        const k = khoaQuyen(r.key, a.key)
        out[k] = quyenTheoVaiTro(role, r.key, a.key)
      }
    }
    q?.them?.forEach((k: string) => { out[k] = true })
    q?.bot?.forEach((k: string) => { out[k] = false })
    return out
  }

  const openCreate = () => {
    setEditing(null); setSelectedRole(undefined); form.resetFields()
    setTuyChinhQuyen(false); setChonQuyen({}); setOpen(true)
  }
  const openEdit = (r: any) => {
    setEditing(r); setSelectedRole(r.role)
    form.setFieldsValue({ ...r, password: '', matKhauAdmin: '' })
    setTuyChinhQuyen(demQuyenRieng(r.quyenRieng) > 0)
    setChonQuyen(trai(r.role, r.quyenRieng))
    setOpen(true)
  }
  const closeModal = () => {
    setOpen(false); setEditing(null); form.resetFields(); setSelectedRole(undefined)
    setTuyChinhQuyen(false); setChonQuyen({})
  }

  // Đổi vai trò thì bảng quyền phải vẽ lại theo mặc định của vai trò mới
  const doiVaiTro = (v: UserRole) => {
    setSelectedRole(v)
    setChonQuyen(trai(v, undefined))
  }

  const onSave = async (values: any) => {
    if (!currentUser) return
    const username = editing ? editing.username : values.username

    // Không bật tùy chỉnh thì xóa hẳn quyền riêng, trả tài khoản về đúng vai trò
    const quyenRieng = tuyChinhQuyen ? tinhQuyenRieng(values.role, chonQuyen) : undefined
    const soRieng = demQuyenRieng(quyenRieng)

    // Quyền đặt mật khẩu cho người khác đi theo quyền quản trị THỰC TẾ, không
    // chỉ theo vai trò. Nếu chỉ xét vai trò thì người được cấp riêng quyền quản
    // trị vào được trang này nhưng bấm lưu mật khẩu lại bị máy chủ từ chối.
    const dichLaQuanTri = can({ role: values.role, quyenRieng }, 'admin', 'admin')

    // Mật khẩu nằm trên máy chủ, không nằm trong hồ sơ tài khoản.
    // Đặt mật khẩu là thao tác đặc quyền nên admin phải xác nhận danh tính.
    if (values.password) {
      setSaving(true)
      const kq = await adminDatMatKhau(
        currentUser.username, values.matKhauAdmin,
        username, values.password, dichLaQuanTri,
      )
      setSaving(false)
      if (!kq.ok) {
        if (kq.lyDo === 'SAI_MK_ADMIN') message.error('Mật khẩu quản trị viên không đúng, hoặc tài khoản của bạn không có quyền đặt mật khẩu.')
        else if (kq.lyDo === 'CHUA_CAU_HINH') message.error('Chưa cấu hình máy chủ. Liên hệ quản trị viên.')
        // Máy chủ từ chối có lý do (tạm khoá do nhập sai nhiều lần, mật khẩu quá ngắn)
        else if (kq.lyDo === 'LOI' && /khoá|ký tự/.test(kq.thongBao)) message.error(kq.thongBao)
        else message.error('CHƯA đặt được mật khẩu - không kết nối được máy chủ. Vui lòng thử lại.')
        return
      }
      // Đặt lại mật khẩu cho người khác là thao tác đặc quyền, phải có vết
      logAction(currentUser.id, currentUser.fullName, 'PASSWORD', 'User', {
        entityId: editing?.id,
        donViId: values.donViId ?? undefined,
        moTa: editing
          ? `Đặt lại mật khẩu cho tài khoản ${username}`
          : `Cấp mật khẩu cho tài khoản mới ${username}`,
      })
    }

    // Khối phụ trách chỉ dùng cho tài khoản cấp phường (không phải quản trị, không gắn đơn vị); chọn đủ 3 khối = bỏ trống
    const capPhuong = values.role === 'CB_VH_XH' || values.role === 'LANH_DAO'
    const khoiChon: KhoiDonVi[] = capPhuong ? (values.khoiPhuTrach ?? []) : []
    const khoiPhuTrach = khoiChon.length && khoiChon.length < KHOI_DON_VI.length ? khoiChon : undefined

    // Theo dõi thêm đơn vị: chỉ tài khoản đơn vị, chỉ đơn vị cùng khối và khác đơn vị của mình
    const laDonVi = values.role === 'CB_TRUONG' || values.role === 'HIEU_TRUONG'
    const themChon: string[] = laDonVi ? donViThemDuocChon(values.donViId).map((d) => d.id).filter((id) => values.donViThem?.includes(id)) : []
    const donViThem = themChon.length ? themChon : undefined

    if (editing) {
      updateUser(editing.id, {
        role: values.role, donViId: values.donViId ?? null, fullName: values.fullName, quyenRieng, khoiPhuTrach, donViThem,
      })
      message.success(
        (values.password ? 'Đã cập nhật tài khoản và đặt lại mật khẩu' : 'Đã cập nhật tài khoản')
        + (soRieng ? ` - ${soRieng} quyền tùy chỉnh` : ''),
      )
    } else {
      addUser({
        username, fullName: values.fullName, role: values.role,
        donViId: values.donViId ?? null, active: true, quyenRieng, khoiPhuTrach, donViThem,
      })
      message.success('Đã tạo tài khoản' + (soRieng ? ` - ${soRieng} quyền tùy chỉnh` : ''))
    }
    closeModal()
  }

  const toggleActive = (r: any) => {
    if (r.active) {
      softDelete(r.id)
      message.success('Đã khóa tài khoản')
    } else {
      updateUser(r.id, { active: true })
      message.success('Đã mở lại tài khoản')
    }
  }

  // ── Xoá hẳn tài khoản: xác nhận bằng mật khẩu quản trị; xoá mật khẩu trên máy chủ (chặn đăng nhập) rồi xoá khỏi danh sách ──
  const [dangXoa, setDangXoa] = useState<User | null>(null)
  const [mkXoa, setMkXoa] = useState('')
  const [xacNhanTen, setXacNhanTen] = useState('')
  const [dangXuLyXoa, setDangXuLyXoa] = useState(false)
  const soAdminConLai = users.filter((u) => u.active && can(u, 'admin', 'admin')).length
  const lyDoKhongXoa = (r: User): string | null => {
    if (r.id === currentUser?.id) return 'Không xoá tài khoản đang đăng nhập'
    if (r.active && can(r, 'admin', 'admin') && soAdminConLai <= 1) return 'Không xoá quản trị viên cuối cùng'
    return null
  }
  const moXoa = (r: User) => { setDangXoa(r); setMkXoa(''); setXacNhanTen('') }
  const thucHienXoa = async () => {
    if (!currentUser || !dangXoa) return
    setDangXuLyXoa(true)
    const ok = await adminXoaMatKhau(currentUser.username, mkXoa, dangXoa.username)
    setDangXuLyXoa(false)
    if (!ok) {
      message.error('Mật khẩu quản trị viên không đúng hoặc không kết nối được máy chủ - CHƯA xoá tài khoản')
      return
    }
    xoaTaiKhoan(dangXoa.id)
    message.success(`Đã xoá tài khoản ${dangXoa.username}`)
    setDangXoa(null)
  }

  // Thống kê nhanh
  const stats = useMemo(() => {
    const total = users.filter((u) => u.active).length
    const byRole = Object.keys(ROLE_LABELS).map((role) => ({
      role: role as UserRole,
      count: users.filter((u) => u.active && u.role === role).length,
    }))
    return { total, byRole }
  }, [users])

  const cols = [
    { title: 'Tên đăng nhập', dataIndex: 'username', key: 'un', width: 160 },
    { title: 'Họ và tên', dataIndex: 'fullName', key: 'fn', width: 280 },
    {
      title: 'Vai trò', dataIndex: 'role', key: 'role', width: 240,
      render: (v: UserRole, r: any) => {
        const so = demQuyenRieng(r.quyenRieng)
        return (
          <Space size={4} wrap>
            <Tag color={ROLE_COLOR[v]}>{ROLE_LABELS[v]}</Tag>
            {so > 0 && (
              <Tooltip
                title={[
                  r.quyenRieng?.them?.length ? `Cấp thêm: ${r.quyenRieng.them.map(tenQuyen).join(', ')}` : '',
                  r.quyenRieng?.bot?.length ? `Thu hồi: ${r.quyenRieng.bot.map(tenQuyen).join(', ')}` : '',
                ].filter(Boolean).join(' - ')}
              >
                <Tag color="orange">Quyền riêng ({so})</Tag>
              </Tooltip>
            )}
          </Space>
        )
      },
    },
    {
      title: 'Khối', key: 'khoi', width: 150,
      render: (_: unknown, r: User) => KHOI_TAI_KHOAN.find((k) => k.key === khoiCua(r))?.ten,
    },
    {
      title: 'Phạm vi', dataIndex: 'donViId', key: 'dv',
      render: (id: string | null, r: User) => id
        ? [id, ...(r.donViThem ?? [])].map((x) => donVis.find((d) => d.id === x)?.ten ?? x).join('; ')
        : r.khoiPhuTrach?.length && r.role !== 'ADMIN'
          ? <Space size={4} wrap>{r.khoiPhuTrach.map((k) => <Tag key={k} style={{ marginInlineEnd: 0 }}>{KHOI_DON_VI.find((x) => x.key === k)?.ten ?? k}</Tag>)}</Space>
          : <Text type="secondary">Toàn phường</Text>,
    },
    {
      title: 'Trạng thái', dataIndex: 'active', key: 'ac', width: 110,
      render: (v: boolean) => <Badge status={v ? 'success' : 'default'} text={v ? 'Hoạt động' : 'Đã khóa'} />,
    },
    { title: 'Ngày tạo', dataIndex: 'createdAt', key: 'ct', width: 120, render: (v: string) => formatDate(v) },
    {
      title: 'Thao tác', key: 'act', width: 130,
      render: (_: any, r: any) => (
        <Space size="small">
          <Tooltip title="Chỉnh sửa">
            <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          </Tooltip>
          <Tooltip title={r.active ? 'Khóa tài khoản' : 'Mở lại tài khoản'}>
            <Popconfirm
              title={r.active ? 'Khóa tài khoản này?' : 'Mở lại tài khoản này?'}
              onConfirm={() => toggleActive(r)}
              okText="Xác nhận" cancelText="Hủy"
              okButtonProps={{ danger: r.active }}
            >
              <Button
                size="small"
                icon={r.active ? <LockOutlined /> : <UnlockOutlined />}
                danger={r.active}
                type={r.active ? 'default' : 'primary'}
                ghost={!r.active}
              />
            </Popconfirm>
          </Tooltip>
          <Tooltip title={lyDoKhongXoa(r) ?? 'Xoá hẳn tài khoản'}>
            <Button size="small" danger icon={<DeleteOutlined />} disabled={!!lyDoKhongXoa(r)} onClick={() => moXoa(r)} />
          </Tooltip>
        </Space>
      ),
    },
  ]

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>Quản lý tài khoản</Title>
        <Space wrap>
          {soViec && <Badge count={viecCanLam} size="small"><Button onClick={() => setMoViec(true)}>Việc bảo mật định kỳ</Button></Badge>}
          <Button onClick={() => setMoRaSoat(true)}>Rà soát quyền, bảo mật</Button>
          <Button onClick={() => setMoTaoDonVi(true)}>Tạo theo đơn vị</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>Tạo tài khoản</Button>
        </Space>
      </div>

      <div className="bang-cuon-ngang" style={{ marginBottom: 12 }}>
        <Segmented
          value={khoiXem}
          onChange={(v) => { setKhoiXem(v as KhoiTaiKhoan | 'ALL'); setFilterDonVi('ALL') }}
          options={[
            { value: 'ALL', label: `Tất cả (${users.length})` },
            ...KHOI_TAI_KHOAN.map((k) => ({ value: k.key, label: `${k.ten} (${users.filter((u) => khoiCua(u) === k.key).length})` })),
          ]}
        />
      </div>

      {/* Thống kê nhanh */}
      <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
        {stats.byRole.map(({ role, count }) => count > 0 && (
          <Col key={role}>
            <Tag color={ROLE_COLOR[role]} style={{ cursor: 'pointer', padding: '2px 10px' }}
              onClick={() => setFilterRole(filterRole === role ? 'ALL' : role)}>
              {ROLE_LABELS[role]}: <strong>{count}</strong>
            </Tag>
          </Col>
        ))}
        <Col>
          <Text type="secondary" style={{ fontSize: 13 }}>Tổng đang hoạt động: {stats.total}</Text>
        </Col>
      </Row>

      {/* Bộ lọc */}
      <Space wrap style={{ marginBottom: 12 }}>
        <Select
          value={filterRole}
          onChange={setFilterRole}
          style={{ width: 200 }}
          options={[
            { value: 'ALL', label: 'Tất cả vai trò' },
            ...Object.entries(ROLE_LABELS).map(([k, v]) => ({ value: k, label: v })),
          ]}
        />
        <Select
          value={filterStatus}
          onChange={setFilterStatus}
          style={{ width: 140 }}
          options={[
            { value: 'ALL', label: 'Tất cả trạng thái' },
            { value: 'active', label: 'Đang hoạt động' },
            { value: 'locked', label: 'Đã khóa' },
          ]}
        />
        <Select
          value={filterDonVi}
          onChange={setFilterDonVi}
          style={{ width: 200 }}
          options={[
            { value: 'ALL', label: 'Tất cả đơn vị' },
            ...donViTheoKhoi,
          ]}
        />
        {(filterRole !== 'ALL' || filterStatus !== 'ALL' || filterDonVi !== 'ALL') && (
          <Button size="small" onClick={() => { setFilterRole('ALL'); setFilterStatus('ALL'); setFilterDonVi('ALL') }}>
            Xóa bộ lọc
          </Button>
        )}
      </Space>

      <Table scroll={{ x: 'max-content' }}
        dataSource={filtered}
        columns={cols}
        rowKey="id"
        size="small"
        pagination={{ pageSize: 20 }}
        rowClassName={(r) => !r.active ? 'ant-table-row-disabled' : ''}
      />

      <RaSoatTaiKhoanModal open={moRaSoat} onClose={() => { setMoRaSoat(false); void taiSoViec() }} />
      {soViec && <ViecDinhKyModal open={moViec} onClose={() => setMoViec(false)} ds={soViec} taiLai={taiSoViec} />}
      <TaoTaiKhoanDonViModal open={moTaoDonVi} onClose={() => setMoTaoDonVi(false)} />

      <Modal
        open={!!dangXoa}
        title={`Xoá hẳn tài khoản ${dangXoa?.username ?? ''}`}
        onCancel={() => setDangXoa(null)}
        onOk={thucHienXoa}
        okText="Xoá tài khoản"
        okButtonProps={{ danger: true, loading: dangXuLyXoa, disabled: !mkXoa || xacNhanTen.trim() !== dangXoa?.username }}
        cancelText="Hủy"
        destroyOnHidden
      >
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          title="Không hoàn tác được"
          description={(
            <span>
              Tài khoản <b>{dangXoa?.fullName}</b> sẽ bị xoá khỏi danh sách và không đăng nhập được nữa (mật khẩu trên máy chủ bị xoá).
              Nhật ký, phiếu đề xuất do tài khoản này lập vẫn giữ nguyên tên người thực hiện.
              Nếu chỉ tạm ngừng sử dụng, hãy dùng nút <b>Khoá</b> thay vì xoá.
            </span>
          )}
        />
        <Form layout="vertical">
          <Form.Item label={<>Gõ lại tên đăng nhập <Text code>{dangXoa?.username}</Text> để xác nhận</>}>
            <Input value={xacNhanTen} onChange={(e) => setXacNhanTen(e.target.value)} autoComplete="off" />
          </Form.Item>
          <Form.Item label="Mật khẩu quản trị viên của bạn" style={{ marginBottom: 0 }}>
            <Input.Password value={mkXoa} onChange={(e) => setMkXoa(e.target.value)} autoComplete="current-password" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal tạo/sửa tài khoản */}
      <Modal
        open={open}
        title={editing ? `Sửa tài khoản - ${editing.username}` : 'Tạo tài khoản mới'}
        onCancel={closeModal}
        onOk={() => form.submit()}
        confirmLoading={saving}
        width={640}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={onSave}>
          {!editing && (
            <Form.Item name="username" label="Tên đăng nhập" rules={[{ required: true, message: 'Nhập tên đăng nhập' }]}>
              <Input placeholder="vd: htruong.giavien1" />
            </Form.Item>
          )}
          <Form.Item name="fullName" label="Họ và tên" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="password"
            label={editing ? 'Mật khẩu mới (để trống = không đổi)' : 'Mật khẩu'}
            extra={`${QUY_TAC_MAT_KHAU}. Người dùng phải tự đổi ở lần đăng nhập kế tiếp.`}
            rules={[...(!editing ? [{ required: true, message: 'Nhập mật khẩu' }] : []), luatMatKhau(() => editing?.username ?? form.getFieldValue('username'))]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>

          {/* Đặt mật khẩu là thao tác đặc quyền: admin phải tự xác nhận danh tính */}
          <Form.Item noStyle shouldUpdate={(a, b) => a.password !== b.password}>
            {({ getFieldValue }) =>
              getFieldValue('password') ? (
                <Form.Item
                  name="matKhauAdmin"
                  label="Mật khẩu của bạn (xác nhận)"
                  extra="Cần nhập mật khẩu quản trị viên của chính bạn để đặt mật khẩu cho tài khoản khác."
                  rules={[{ required: true, message: 'Nhập mật khẩu của bạn để xác nhận' }]}
                >
                  <Input.Password autoComplete="current-password" />
                </Form.Item>
              ) : null
            }
          </Form.Item>
          <Form.Item name="role" label="Vai trò" rules={[{ required: true }]}>
            <Select
              options={Object.entries(ROLE_LABELS).map(([k, v]) => ({ value: k, label: v }))}
              onChange={(v) => doiVaiTro(v as UserRole)}
              placeholder="Chọn vai trò"
            />
          </Form.Item>

          {/* Quyền của tài khoản: mặc định theo vai trò, có thể sửa tay khi cần */}
          {selectedRole && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
                <Text strong>Quyền của tài khoản</Text>
                <Space size={6}>
                  <Text type="secondary" style={{ fontSize: 13 }}>Tùy chỉnh riêng</Text>
                  <Switch
                    size="small"
                    checked={tuyChinhQuyen}
                    onChange={(v) => {
                      setTuyChinhQuyen(v)
                      if (!v) setChonQuyen(trai(selectedRole, undefined))
                    }}
                  />
                </Space>
              </div>
              <BangQuyen
                role={selectedRole}
                khoi={(selectedRole === 'CB_TRUONG' || selectedRole === 'HIEU_TRUONG') && donViDangChon ? khoiTheoDonVi.get(donViDangChon) : undefined}
                chon={chonQuyen}
                choSua={tuyChinhQuyen}
                onDoi={(k, v) => setChonQuyen((s) => ({ ...s, [k]: v }))}
              />
              {tuyChinhQuyen && (
                <Alert
                  type="warning"
                  showIcon
                  style={{ marginTop: 8, fontSize: 13 }}
                  title="Tài khoản này không còn theo đúng mặc định của vai trò"
                  description="Ô nền xanh là quyền cấp thêm, nền đỏ là quyền đã thu hồi. Tắt công tắc để trả về đúng vai trò."
                />
              )}
            </>
          )}

          {(selectedRole === 'CB_VH_XH' || selectedRole === 'LANH_DAO') && (
            <Form.Item name="khoiPhuTrach" label="Khối phụ trách" extra="Bỏ trống: cả ba khối" style={{ marginTop: 12 }}>
              <Checkbox.Group options={KHOI_DON_VI.map((k) => ({ value: k.key, label: k.ten }))} />
            </Form.Item>
          )}

          {(selectedRole === 'CB_TRUONG' || selectedRole === 'HIEU_TRUONG') && (
            <Form.Item name="donViId" label="Đơn vị phụ trách" rules={[{ required: true, message: 'Chọn đơn vị' }]} style={{ marginTop: 12 }}>
              <Select options={donViTheoKhoi} placeholder="Chọn đơn vị" showSearch optionFilterProp="label" />
            </Form.Item>
          )}
          {(selectedRole === 'CB_TRUONG' || selectedRole === 'HIEU_TRUONG') && donViThemDuocChon(donViDangChon).length > 0 && (
            <Form.Item name="donViThem" label="Theo dõi thêm đơn vị" extra="Bỏ trống: chỉ đơn vị phụ trách. VD Văn phòng theo dõi thêm Lãnh đạo HĐND, UBND">
              <Select mode="multiple" allowClear options={donViThemDuocChon(donViDangChon).map((d) => ({ value: d.id, label: d.ten }))} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </Card>
  )
}
