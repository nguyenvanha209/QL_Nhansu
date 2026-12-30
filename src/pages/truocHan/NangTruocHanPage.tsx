import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Alert, App, Button, Card, Input, InputNumber, Select, Space, Switch, Table, Tabs, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PlusOutlined, SaveOutlined, DeleteOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { nanoid } from 'nanoid'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useDeXuatCanXuLy } from '@/hooks/useDeXuatCanXuLy'
import { useDeXuatStore } from '@/store/deXuatStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useLuongStore } from '@/store/luongStore'
import { TRANG_THAI_COLORS, TRANG_THAI_LABELS, mucTheoQuyDinh } from '@/types/deXuat'
import type { DeXuatLuong, LoaiDeXuat, MucNangTruocHan } from '@/types/deXuat'
import { formatDate } from '@/utils/helpers'
import { BANG_CHUAN, cotSTT, cotChu, cotGiua } from '@/utils/cotBang'
import { danhSachTraLuong, kyXetCuaHoSo, soLieuKyXet, soSuatToiDa } from '@/utils/nangTruocHan'
import { logAction } from '@/utils/auditLogger'
import ChiTieuBoSungTab from '@/components/ChiTieuBoSungTab'
import DaNangTruocHanTab from '@/components/DaNangTruocHanTab'
import NutXoaPhieuNhap from '@/components/NutXoaPhieuNhap'
import TongHopHoSoNangLuong from '@/components/TongHopHoSoNangLuong'
import NguoiDuyetPhieu from '@/components/NguoiDuyetPhieu'
import { soSanhTruong } from '@/utils/dinhMuc'

const { Title, Text } = Typography

export const TEN_CHUC_NANG_TRUOC_HAN = 'Nâng lương trước thời hạn'
const LOAI_TRUOC_HAN: LoaiDeXuat[] = ['NANG_TRUOC_HAN']

/** Danh sách hồ sơ nâng bậc lương trước thời hạn theo năm (mỗi trường một hồ sơ / năm) */
export default function NangTruocHanPage({ nhung }: { nhung?: boolean } = {}) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { scopeDonViId, hasPermission, laQuanTri } = useAuth()
  const { trongPhamVi } = usePhamVi()
  const soCho = useDeXuatCanXuLy(LOAI_TRUOC_HAN)
  const deXuats = useDeXuatStore((s) => s.deXuats)
  const donVis = useDanhMucStore((s) => s.donVis)
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const heSoLuongs = useLuongStore((s) => s.heSoLuongs)
  const bacLuongs = useDanhMucStore((s) => s.bacLuongs)
  const [nam, setNam] = useState(dayjs().year())
  const [the, setThe] = useState(['muc', 'da-nang', 'bo-sung'].includes(params.get('tab') ?? '') ? params.get('tab')! : 'ho-so')

  const truongs = useMemo(() => donVis.filter((d) => d.active && d.loai !== 'OTHER' && trongPhamVi(d.id)).sort(soSanhTruong), [donVis, trongPhamVi])
  const hoSoNam = useMemo(() => deXuats.filter((d) => d.loai === 'NANG_TRUOC_HAN' && (d.namXet ?? Number(d.ngayDeXuat?.slice(0, 4))) === nam && trongPhamVi(d.donViId)), [deXuats, nam, trongPhamVi])

  // Mỗi trường một dòng: hồ sơ (nếu có), số người đề nghị, tỷ lệ
  type Dong = { key: string; ten: string; dx?: DeXuatLuong; soTraLuong: number; toiDa: number; kx: { tong: number; daNang: number; khong?: number } }
  const dongs = useMemo<Dong[]>(() => truongs.map((t) => {
    const n = danhSachTraLuong(vienChucs, heSoLuongs, t.id).length
    const dx = hoSoNam.filter((d) => d.donViId === t.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    const kx = kyXetCuaHoSo(dx?.hoSoTruocHan, () => soLieuKyXet(vienChucs, heSoLuongs, bacLuongs, t.id, nam))
    return { key: t.id, ten: t.ten, dx, soTraLuong: n, toiDa: soSuatToiDa(n), kx }
  }), [truongs, hoSoNam, vienChucs, heSoLuongs, bacLuongs, nam])

  // Trường lập hồ sơ của mình; quản trị lập thay được cho trường bất kỳ
  const coLap = (hasPermission('deXuat', 'write') && !!scopeDonViId) || laQuanTri
  const columns: ColumnsType<Dong> = [
    cotSTT<Dong>(),
    cotChu<Dong>('Đơn vị', (r) => r.ten, 200),
    cotGiua<Dong>('Danh sách trả lương', 'tl', 110, (r) => r.soTraLuong),
    cotGiua<Dong>('Tối đa (10%)', 'td', 95, (r) => r.toiDa),
    {
      title: 'Viên chức trong kỳ xét', key: 'kx', children: [
        cotGiua<Dong>('Tổng số', 'kxt', 70, (r) => r.kx.tong),
        cotGiua<Dong>('Đã nâng TTH trong kỳ', 'kxd', 90, (r) => r.kx.daNang || '-'),
        cotGiua<Dong>('Không có thành tích', 'kxk', 90, (r) => (r.kx.khong ?? (r.dx ? <Text type="warning">Chưa nhập</Text> : '-'))),
      ],
    },
    cotGiua<Dong>('Đề nghị', 'dn', 80, (r) => (r.dx ? <Text strong type={r.dx.chiTiet.length > r.toiDa ? 'danger' : undefined}>{r.dx.chiTiet.length}</Text> : '-')),
    cotGiua<Dong>('VHXH đồng ý', 'dy', 95, (r) => (r.dx ? r.dx.chiTiet.filter((c) => c.thamDinh === 'DONG_Y').length || '-' : '-')),
    cotGiua<Dong>('Trạng thái', 'tt', 170, (r) => (r.dx ? <Tag color={TRANG_THAI_COLORS[r.dx.trangThai]} style={{ marginInlineEnd: 0 }}>{TRANG_THAI_LABELS[r.dx.trangThai]}</Tag> : <Tag style={{ marginInlineEnd: 0 }}>Chưa lập</Tag>)),
    { title: 'Người duyệt', key: 'nd', width: 220, render: (_, r) => (r.dx ? <NguoiDuyetPhieu dx={r.dx} /> : null) },
    cotGiua<Dong>('Ngày trình', 'nt', 100, (r) => (r.dx && r.dx.trangThai !== 'NHAP' ? formatDate(r.dx.ngayDeXuat) : '')),
    {
      title: '', key: 'mo', width: 150, align: 'center',
      render: (_, r) => (r.dx
        ? <Space size={4}><Button size="small" onClick={() => navigate(`/nang-truoc-han/${r.dx!.id}`)}>Xem hồ sơ</Button><NutXoaPhieuNhap dx={r.dx} nho /></Space>
        : coLap ? <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => navigate(`/nang-truoc-han/new?nam=${nam}&truong=${r.key}`)}>Lập hồ sơ</Button> : null),
    },
  ]

  const hoSo = (
    <>
      <Space wrap style={{ marginBottom: 12 }}>
        <Text>Năm xét:</Text>
        <Select value={nam} onChange={setNam} style={{ width: 110 }} options={[-2, -1, 0, 1].map((x) => dayjs().year() + x).map((n) => ({ value: n, label: n }))} />
        {soCho > 0 && <Tag color="red">{soCho} hồ sơ chờ bạn xử lý</Tag>}
      </Space>
      <Table<Dong> {...BANG_CHUAN} rowKey="key" dataSource={dongs} columns={columns} pagination={false}
        summary={() => {
          // Dòng tổng ngay dưới tiêu đề: số đơn vị có hồ sơ theo giai đoạn, tổng người đề nghị / VHXH đồng ý
          const co = dongs.filter((r) => r.dx)
          const sum = (f: (r: Dong) => number) => dongs.reduce((t, r) => t + f(r), 0)
          const giaiDoan = Object.entries(co.reduce<Record<string, number>>((m, r) => ({ ...m, [r.dx!.trangThai]: (m[r.dx!.trangThai] ?? 0) + 1 }), {}))
          return (
            <Table.Summary fixed="top">
              <Table.Summary.Row style={{ background: '#eef4fd', fontWeight: 700 }}>
                <Table.Summary.Cell index={0} colSpan={2}>Tổng cộng ({co.length}/{dongs.length} đơn vị có hồ sơ)</Table.Summary.Cell>
                <Table.Summary.Cell index={2} align="center">{sum((r) => r.soTraLuong)}</Table.Summary.Cell>
                <Table.Summary.Cell index={3} align="center">{sum((r) => r.toiDa)}</Table.Summary.Cell>
                <Table.Summary.Cell index={4} align="center">{sum((r) => r.kx.tong)}</Table.Summary.Cell>
                <Table.Summary.Cell index={5} align="center">{sum((r) => r.kx.daNang)}</Table.Summary.Cell>
                <Table.Summary.Cell index={6} align="center">{sum((r) => r.kx.khong ?? 0)}</Table.Summary.Cell>
                <Table.Summary.Cell index={7} align="center">{sum((r) => r.dx?.chiTiet.length ?? 0)}</Table.Summary.Cell>
                <Table.Summary.Cell index={8} align="center">{sum((r) => r.dx?.chiTiet.filter((c) => c.thamDinh === 'DONG_Y').length ?? 0)}</Table.Summary.Cell>
                <Table.Summary.Cell index={9} colSpan={4}>
                  <span style={{ fontWeight: 400, fontSize: 12 }}>
                    {giaiDoan.map(([tt, n]) => <span key={tt} style={{ marginRight: 12, whiteSpace: 'nowrap' }}>{TRANG_THAI_LABELS[tt as keyof typeof TRANG_THAI_LABELS]}: <b>{n}</b> hồ sơ</span>)}
                  </span>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            </Table.Summary>
          )
        }}
      />
      {!scopeDonViId && <div style={{ marginTop: 16 }}><TongHopHoSoNangLuong loai="NANG_TRUOC_HAN" nam={nam} anBangTruong /></div>}
      <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
        Quy trình: Cán bộ đơn vị lập hồ sơ (tờ trình, biên bản họp xét, minh chứng từng người) → Thủ trưởng đơn vị trình → Phòng VHXH thẩm định từng người
        → Lãnh đạo Phòng VHXH phê duyệt → Thông báo kết quả.
      </Text>
    </>
  )

  const noiDung = (
    <>
      {!nhung && <Title level={4} style={{ marginBottom: 0 }}>{TEN_CHUC_NANG_TRUOC_HAN}</Title>}
      <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
        Nâng bậc lương trước thời hạn do lập thành tích xuất sắc trong thực hiện nhiệm vụ - Thông tư 08/2013/TT-BNV, Thông tư 03/2021/TT-BNV; Quy định kèm Quyết định 1720/QĐ-UBND ngày 25/11/2025 của UBND phường, được sửa đổi, bổ sung bởi Quyết định 3112/QĐ-UBND ngày 22/12/2026.
      </Text>
      <Tabs
        activeKey={the}
        onChange={setThe}
        size={nhung ? 'small' : undefined}
        items={[
          { key: 'ho-so', label: 'Hồ sơ các đơn vị', children: hoSo },
          ...(!scopeDonViId ? [{ key: 'bo-sung', label: 'Sơ duyệt trình Hội đồng - Chỉ tiêu bổ sung', children: <ChiTieuBoSungTab nam={nam} datNam={setNam} /> }] : []),
          { key: 'da-nang', label: 'Đã nâng trước thời hạn', children: <DaNangTruocHanTab /> },
          { key: 'muc', label: 'Mức nâng theo thành tích', children: <BangMuc suaDuoc={hasPermission('quyDinh', 'write')} /> },
        ]}
      />
    </>
  )
  return nhung ? noiDung : <Card>{noiDung}</Card>
}

/** Bảng cấp độ thành tích → số tháng nâng trước theo Quy định của phường (Phòng VHXH sửa khi Quy định thay đổi) */
function BangMuc({ suaDuoc }: { suaDuoc: boolean }) {
  const { message } = App.useApp()
  const { currentUser } = useAuth()
  const mucs = useDanhMucStore((s) => s.mucNangTruocHans)
  const setMucs = useDanhMucStore((s) => s.setMucNangTruocHans)
  const [nhap, setNhap] = useState<MucNangTruocHan[] | null>(null)
  const ds = (nhap ?? mucTheoQuyDinh(mucs)).slice().sort((a, b) => a.thuTu - b.thuTu)
  const doi = (id: string, patch: Partial<MucNangTruocHan>) => setNhap(ds.map((m) => (m.id === id ? { ...m, ...patch } : m)))
  const luu = () => {
    if (!nhap || !currentUser) return
    if (nhap.some((m) => !m.ten.trim() || m.soThang < 1 || m.soThang > 12)) { message.error('Mỗi dòng cần tên hình thức và số tháng từ 1 đến 12'); return }
    setMucs(nhap.map((m, i) => ({ ...m, ten: m.ten.trim(), thuTu: i + 1 })))
    logAction(currentUser.id, currentUser.fullName, 'UPDATE', 'DanhMuc', { moTa: 'Cập nhật bảng mức nâng lương trước thời hạn theo thành tích' })
    setNhap(null)
    message.success('Đã lưu bảng mức')
  }
  return (
    <>
      <Alert
        type="info" showIcon style={{ marginBottom: 12 }}
        title="Cấp độ thành tích theo Điều 3 Quy định nâng bậc lương trước thời hạn kèm Quyết định 1720/QĐ-UBND ngày 25/11/2025 của UBND phường. Mỗi người xét theo một thành tích cao nhất."
      />
      <Table<MucNangTruocHan>
        {...BANG_CHUAN}
        rowKey="id"
        dataSource={ds}
        pagination={false}
        columns={[
          cotSTT<MucNangTruocHan>(),
          { title: 'Hình thức khen thưởng / danh hiệu', key: 'ten', width: 520, render: (_, m) => (suaDuoc ? <Input value={m.ten} onChange={(e) => doi(m.id, { ten: e.target.value })} /> : m.ten) },
          cotGiua<MucNangTruocHan>('Số tháng nâng trước', 'st', 130, (m) => (suaDuoc ? <InputNumber min={1} max={12} precision={0} value={m.soThang} onChange={(v) => doi(m.id, { soThang: v ?? 1 })} /> : m.soThang)),
          cotGiua<MucNangTruocHan>('Đang dùng', 'ac', 90, (m) => (suaDuoc ? <Switch checked={m.active} onChange={(v) => doi(m.id, { active: v })} /> : m.active ? 'Có' : 'Không')),
          ...(suaDuoc ? [cotGiua<MucNangTruocHan>('', 'xoa', 60, (m) => <Button type="text" danger icon={<DeleteOutlined />} onClick={() => setNhap(ds.filter((x) => x.id !== m.id))} />)] : []),
        ]}
      />
      {suaDuoc && (
        <Space style={{ marginTop: 12 }}>
          <Button icon={<PlusOutlined />} onClick={() => setNhap([...ds, { id: `mth_${nanoid(6)}`, ten: '', soThang: 6, thuTu: ds.length + 1, active: true }])}>Thêm dòng</Button>
          <Button type="primary" icon={<SaveOutlined />} disabled={!nhap} onClick={luu}>Lưu bảng mức</Button>
          {nhap && <Button onClick={() => setNhap(null)}>Hủy thay đổi</Button>}
        </Space>
      )}
    </>
  )
}
