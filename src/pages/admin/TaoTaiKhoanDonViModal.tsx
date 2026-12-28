import { useMemo, useState } from 'react'
import { Alert, App, Form, Input, Modal, Space, Table, Tag } from 'antd'
import { useUserStore } from '@/store/userStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useAuth } from '@/hooks/useAuth'
import { adminDatMatKhau } from '@/lib/auth'
import { logAction } from '@/utils/auditLogger'
import { loiMatKhau, QUY_TAC_MAT_KHAU } from '@/utils/matKhau'
import { ROLE_LABELS } from '@/types/auth'
import { KHOI_DON_VI, khoiCuaLoai } from '@/types/donVi'
import type { DonVi } from '@/types/donVi'
import { DON_VI_KHONG_TAI_KHOAN, donViTheoDoiThem, taiKhoanCuaDonVi, vietTatDonVi } from '@/utils/taiKhoanDonVi'

/** Tạo một lượt tài khoản cho phòng, đơn vị sự nghiệp: 1 người đứng đầu và 2 chuyên viên mỗi đơn vị */
export default function TaoTaiKhoanDonViModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { message } = App.useApp()
  const { currentUser } = useAuth()
  const { users, addUser } = useUserStore()
  const allDonVis = useDanhMucStore((s) => s.donVis)
  const donVis = useMemo(
    () => allDonVis
      .filter((d) => d.active && khoiCuaLoai(d.loai) !== 'TRUONG_HOC' && !DON_VI_KHONG_TAI_KHOAN.has(d.ma))
      .sort((a, b) => khoiCuaLoai(a.loai).localeCompare(khoiCuaLoai(b.loai))),
    [allDonVis],
  )
  // Chưa chỉnh thì chọn sẵn khối Cơ quan; đơn vị sự nghiệp tích thêm khi cần
  const [chonTay, setChonTay] = useState<string[] | null>(null)
  const chon = chonTay ?? donVis.filter((d) => khoiCuaLoai(d.loai) === 'CO_QUAN').map((d) => d.id)
  const [vietTatTay, setVietTatTay] = useState<Record<string, string>>({})
  const [matKhau, setMatKhau] = useState('')
  const [mkAdmin, setMkAdmin] = useState('')
  const [dangTao, setDangTao] = useState(false)

  const vietTat = (d: DonVi) => vietTatTay[d.id] ?? vietTatDonVi(d)
  const daCo = new Set(users.map((u) => u.username.toLowerCase()))
  const dsChon = donVis.filter((d) => chon.includes(d.id))
  const canTao = dsChon.flatMap((d) =>
    taiKhoanCuaDonVi(d, vietTat(d)).filter((t) => !daCo.has(t.username)).map((t) => ({ ...t, donViId: d.id, donViThem: donViTheoDoiThem(d, allDonVis) })))
  const tatCaVietTat = dsChon.map(vietTat)
  const loiVietTat = tatCaVietTat.some((v) => !/^[a-z0-9]+$/.test(v)) || new Set(tatCaVietTat).size !== tatCaVietTat.length

  const dong = () => {
    if (dangTao) return
    setMatKhau(''); setMkAdmin(''); setChonTay(null); setVietTatTay({}); onClose()
  }

  const tao = async () => {
    if (!currentUser) return
    setDangTao(true)
    let soXong = 0
    let loi = ''
    for (const t of canTao) {
      // Đặt mật khẩu trên máy chủ trước; được mới ghi tài khoản vào danh sách
      const kq = await adminDatMatKhau(currentUser.username, mkAdmin, t.username, matKhau, false)
      if (!kq.ok) {
        loi = kq.lyDo === 'SAI_MK_ADMIN' ? 'Mật khẩu quản trị viên không đúng'
          : kq.lyDo === 'LOI' && /khoá|khóa|ký tự/i.test(kq.thongBao) ? kq.thongBao
            : 'Không kết nối được máy chủ'
        loi += ` (dừng ở ${t.username})`
        break
      }
      addUser({ ...t, active: true })
      logAction(currentUser.id, currentUser.fullName, 'PASSWORD', 'User', {
        donViId: t.donViId, moTa: `Cấp mật khẩu cho tài khoản mới ${t.username}`,
      })
      soXong++
    }
    setDangTao(false)
    if (loi) {
      message.error(`${loi}. Đã tạo ${soXong}/${canTao.length} tài khoản, bấm Tạo lại để làm tiếp phần còn thiếu.`, 8)
      return
    }
    message.success(`Đã tạo ${soXong} tài khoản`)
    setMatKhau(''); setMkAdmin(''); setChonTay(null); setVietTatTay({}); onClose()
  }

  return (
    <Modal
      open={open}
      title="Tạo tài khoản theo đơn vị"
      width={860}
      onCancel={dong}
      onOk={tao}
      okText={`Tạo ${canTao.length} tài khoản`}
      cancelText="Hủy"
      confirmLoading={dangTao}
      okButtonProps={{ disabled: !canTao.length || loiVietTat || !!loiMatKhau(matKhau) || !mkAdmin }}
      destroyOnHidden
    >
      <Table<DonVi>
        size="small"
        rowKey="id"
        dataSource={donVis}
        pagination={false}
        scroll={{ x: 800 }}
        rowSelection={{ selectedRowKeys: chon, onChange: (k) => setChonTay(k as string[]), columnWidth: 40, getCheckboxProps: () => ({ disabled: dangTao }) }}
        columns={[
          { title: 'Đơn vị', dataIndex: 'ten', width: 240 },
          { title: 'Khối', key: 'khoi', width: 130, render: (_, d) => KHOI_DON_VI.find((k) => k.key === khoiCuaLoai(d.loai))?.tenNgan },
          {
            title: 'Viết tắt', key: 'vt', width: 110,
            render: (_, d) => (
              <Input size="small" value={vietTat(d)} disabled={dangTao}
                status={/^[a-z0-9]+$/.test(vietTat(d)) ? undefined : 'error'}
                onChange={(e) => setVietTatTay((s) => ({ ...s, [d.id]: e.target.value.trim().toLowerCase() }))} />
            ),
          },
          {
            title: 'Tài khoản', key: 'tk', width: 280,
            render: (_, d) => (
              <Space size={[4, 4]} wrap>
                {taiKhoanCuaDonVi(d, vietTat(d)).map((t) => (
                  <Tag key={t.username} color={daCo.has(t.username) ? undefined : t.role === 'HIEU_TRUONG' ? 'gold' : 'green'} style={{ marginInlineEnd: 0 }}>
                    {t.username}{daCo.has(t.username) ? ' (đã có)' : ''}
                  </Tag>
                ))}
              </Space>
            ),
          },
        ]}
      />
      <Alert
        type="info" showIcon style={{ margin: '12px 0' }}
        title={`Vàng: ${ROLE_LABELS.HIEU_TRUONG} (duyệt). Xanh: ${ROLE_LABELS.CB_TRUONG} (nhập, lập hồ sơ).`}
        description="Mỗi tài khoản chỉ gắn với đơn vị của mình; riêng Văn phòng theo dõi thêm Lãnh đạo HĐND, UBND. Tài khoản đã có được bỏ qua, không đổi mật khẩu. Mỗi người phải tự đổi mật khẩu ở lần đăng nhập đầu."
      />
      {loiVietTat && <Alert type="error" showIcon style={{ marginBottom: 12 }} title="Viết tắt chỉ gồm chữ thường không dấu và số, không trùng nhau giữa các đơn vị" />}
      <Form layout="vertical">
        <Form.Item label="Mật khẩu ban đầu cho các tài khoản này" extra={QUY_TAC_MAT_KHAU} validateStatus={matKhau && loiMatKhau(matKhau) ? 'error' : undefined} help={matKhau ? loiMatKhau(matKhau) ?? undefined : undefined}>
          <Input.Password value={matKhau} onChange={(e) => setMatKhau(e.target.value)} autoComplete="new-password" disabled={dangTao} />
        </Form.Item>
        <Form.Item label="Mật khẩu quản trị viên của bạn (xác nhận)" style={{ marginBottom: 0 }}>
          <Input.Password value={mkAdmin} onChange={(e) => setMkAdmin(e.target.value)} autoComplete="current-password" disabled={dangTao} />
        </Form.Item>
      </Form>
    </Modal>
  )
}
