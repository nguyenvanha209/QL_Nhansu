import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { Row, Col, Card, Statistic, Table, Tag, Select, Typography, Space, Badge, Segmented } from 'antd'
import { TeamOutlined, FileTextOutlined, ClockCircleOutlined, WarningOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, LabelList } from 'recharts'
import { useVienChucStore } from '@/store/vienChucStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useDeXuatStore } from '@/store/deXuatStore'
import { useSalaryAlerts } from '@/hooks/useSalaryAlerts'
import DanhSachNangLuongModal from '@/components/DanhSachNangLuongModal'
import ViecCanLam from '@/components/ViecCanLam'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useAuth } from '@/hooks/useAuth'
import { filterRetirementInYears } from '@/utils/retirement'
import { laBienChe } from '@/utils/dinhMuc'
import { getReviewUrgencyColor } from '@/utils/calculations'
import { formatDate } from '@/utils/helpers'
import { TRANG_THAI_LABELS, TRANG_THAI_COLORS } from '@/types/deXuat'
import { isDangCongTac, CHUC_VU_LABELS } from '@/types/vienChuc'
import { useBoNhiem } from '@/hooks/useBoNhiem'
import { moTaConLai } from '@/utils/boNhiem'
import type { TinhTrangBoNhiem } from '@/utils/boNhiem'
import { TagKeoDai, TagMucBoNhiem } from '@/components/BoNhiemTags'
import { NHOM_VI_TRI, NGUON_BIEN_CHE, nguonBienChe, nhomViTri, nhomLoaiHinh, nhomViTriTheoKhoi, nhomLoaiHinhTheoKhoi } from '@/utils/nhomViTri'
import type { NguonBienChe, NhomViTri, NhomLoaiHinh } from '@/utils/nhomViTri'

const { Title, Text } = Typography
const LOAI_ORDER: Record<string, number> = { MAM_NON: 1, TIEU_HOC: 2, THCS: 3, OTHER: 4 }

const CAP_HOC = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'MAM_NON', label: 'Mầm non' },
  { value: 'TIEU_HOC', label: 'Tiểu học' },
  { value: 'THCS', label: 'THCS' },
]

export default function DashboardPage() {
  const { currentUser, scopeDonViId } = useAuth()
  const { trongPhamVi, khoi } = usePhamVi()
  // Khối cơ quan, ĐVSN: nhóm Lãnh đạo / Chuyên môn / Hỗ trợ; không có giáo viên, nhân viên nuôi dưỡng, HĐ trường
  const dsNhom = nhomViTriTheoKhoi(khoi)
  const dsLoaiHinh = nhomLoaiHinhTheoKhoi(khoi)
  const laKhoiTruong = !khoi || khoi === 'TRUONG_HOC'
  const navigate = useNavigate()
  const [capHoc, setCapHoc] = useState('ALL')
  // Lọc cấp học chỉ có nghĩa ở khối trường: chuyển sang khối khác thì trả về Tất cả
  useEffect(() => { if (!laKhoiTruong) setCapHoc('ALL') }, [laKhoiTruong])
  const allVienChucs = useVienChucStore((s) => s.vienChucs)
  const vienChucs = useMemo(() => allVienChucs.filter((v) => v.active && isDangCongTac(v) && trongPhamVi(v.donViId)), [allVienChucs, trongPhamVi])
  const allDonVis = useDanhMucStore((s) => s.donVis)
  const donVis = useMemo(() => allDonVis.filter((d) => d.active && trongPhamVi(d.id)), [allDonVis, trongPhamVi])
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const allDeXuats = useDeXuatStore((s) => s.deXuats)
  const deXuats = useMemo(() => allDeXuats.filter((d) => trongPhamVi(d.donViId)), [allDeXuats, trongPhamVi])
  const tatCaCanhBao = useSalaryAlerts(scopeDonViId, 90)
  const salaryAlerts = useMemo(() => tatCaCanhBao.filter((a) => trongPhamVi(a.donViId)), [tatCaCanhBao, trongPhamVi])
  const boNhiemTatCa = useBoNhiem(scopeDonViId)
  const boNhiem = useMemo(() => ({
    tatCa: boNhiemTatCa.tatCa.filter((t) => trongPhamVi(t.vc.donViId)),
    canNhac: boNhiemTatCa.canNhac.filter((t) => trongPhamVi(t.vc.donViId)),
    chuaNhap: boNhiemTatCa.chuaNhap.filter((t) => trongPhamVi(t.vc.donViId)),
  }), [boNhiemTatCa, trongPhamVi])
  const [moNangLuong, setMoNangLuong] = useState(false)
  const [retireYears, setRetireYears] = useState(3)

  // Chia 2 chiều: nhóm vị trí (hàng) × nhóm loại hình (cột). Tài khoản trường chỉ có một cấp học nên không cần lọc.
  const loaiTruong = useMemo(() => new Map(allDonVis.map((d) => [d.id, d.loai])), [allDonVis])
  const nhomCd = useMemo(() => new Map(chucDanhs.map((c) => [c.id, c.nhom])), [chucDanhs])
  const nhanSu = useMemo(
    () => (capHoc === 'ALL' || scopeDonViId ? vienChucs : vienChucs.filter((v) => loaiTruong.get(v.donViId) === capHoc))
      .map((v) => ({ v, nhom: nhomViTri(v, nhomCd.get(v.chucDanhId)), loaiHinh: nhomLoaiHinh(v.loaiLaoDong) })),
    [vienChucs, capHoc, scopeDonViId, loaiTruong, nhomCd],
  )

  const coCau = useMemo(() => {
    const dem = {} as Record<NhomViTri, Record<NhomLoaiHinh, number>>
    for (const n of NHOM_VI_TRI) dem[n.key] = { BIEN_CHE: 0, HD_235: 0, HD_TRUONG: 0, HD_KHAC: 0 }
    for (const x of nhanSu) dem[x.nhom][x.loaiHinh]++
    return dem
  }, [nhanSu])
  // Biên chế tách theo nguồn trả lương: ngân sách, nguồn thu sự nghiệp (chưa ghi nguồn đứng riêng để kế toán bổ sung)
  const theoNguon = useMemo(() => {
    const dem = {} as Record<NhomViTri, Record<NguonBienChe, number>>
    for (const n of NHOM_VI_TRI) dem[n.key] = { NGAN_SACH: 0, SU_NGHIEP: 0, CHUA: 0 }
    for (const x of nhanSu) if (x.loaiHinh === 'BIEN_CHE') dem[x.nhom][nguonBienChe(x.v)]++
    return dem
  }, [nhanSu])
  const tongNguon = (g: NguonBienChe) => dsNhom.reduce((s, n) => s + theoNguon[n.key][g], 0)
  const dsNguon = NGUON_BIEN_CHE.filter((g) => g.key !== 'CHUA' || tongNguon('CHUA') > 0)
  const tongNhom = (n: NhomViTri) => dsLoaiHinh.reduce((s, l) => s + coCau[n][l.key], 0)
  const tongLoaiHinh = (l: NhomLoaiHinh) => dsNhom.reduce((s, n) => s + coCau[n.key][l], 0)

  // Mở danh sách hồ sơ đúng ô vừa bấm
  const moDanhSach = (nhom?: NhomViTri, loaiHinh?: NhomLoaiHinh, nguon?: NguonBienChe) => {
    const q = new URLSearchParams()
    if (nhom) q.set('nhom', nhom)
    if (loaiHinh) q.set('loaiHinh', loaiHinh)
    if (nguon) q.set('nguon', nguon)
    if (capHoc !== 'ALL' && !scopeDonViId) q.set('capHoc', capHoc)
    navigate(`/vien-chuc?${q.toString()}`)
  }

  const bySchoolData = useMemo(() => {
    const sorted = [...donVis]
      .filter((d) => capHoc === 'ALL' || d.loai === capHoc)
      .sort((a, b) => {
        const oa = LOAI_ORDER[a.loai] ?? 99
        const ob = LOAI_ORDER[b.loai] ?? 99
        if (oa !== ob) return oa - ob
        return a.ten.localeCompare(b.ten, 'vi')
      })
    return sorted.map((dv) => {
      // Tên ngắn trên trục (MN / TH / THCS) để mỗi trường một dòng; tên đầy đủ hiện khi rê chuột
      const tenDu = dv.ten.replace(/^Trường\s+/i, '')
      const name = tenDu.replace(/^Mầm non\s+/i, 'MN ').replace(/^Tiểu học\s+/i, 'TH ').replace(/^Trung học cơ sở\s+/i, 'THCS ')
      const row: Record<string, string | number> = { name, tenDu }
      let total = 0
      for (const n of dsNhom) {
        const c = nhanSu.filter((x) => x.v.donViId === dv.id && x.nhom === n.key).length
        row[n.key] = c
        total += c
      }
      row.total = total
      row.nhanTong = 0.001 // cột vô hình nằm cuối cùng để mang nhãn tổng
      return row
    }).filter((d) => (d.total as number) > 0)
  }, [donVis, nhanSu, capHoc])

  // Độ rộng trục tên trường theo tên dài nhất (~7px/ký tự ở cỡ 12.5), để tên không xuống dòng
  const doRongTruc = useMemo(() => Math.min(190, Math.max(90, 12 + 7 * Math.max(0, ...bySchoolData.map((d) => String(d.name).length)))), [bySchoolData])

  const statusCounts = useMemo(() => {
    const statuses = ['CHO_HIEU_TRUONG_DUYET', 'CHO_XET_DUYET', 'CHO_PHE_DUYET', 'DA_PHE_DUYET', 'TU_CHOI'] as const
    return statuses.map((s) => ({ status: s, count: deXuats.filter((d) => d.trangThai === s).length }))
  }, [deXuats])

  // Cùng phạm vi với trang Dự báo nghỉ hưu: chỉ viên chức biên chế (lao động hợp đồng không tính) - tránh hai nơi ra hai số
  const retireIds = useMemo(() => filterRetirementInYears(vienChucs.filter(laBienChe).map((v) => ({ id: v.id, ngaySinh: v.ngaySinh, gioiTinh: v.gioiTinh as 'NAM' | 'NU' })), retireYears), [vienChucs, retireYears])

  const deXuatDangXL = deXuats.filter((d) => d.trangThai === 'CHO_HIEU_TRUONG_DUYET' || d.trangThai === 'CHO_XET_DUYET' || d.trangThai === 'CHO_PHE_DUYET').length

  const now = new Date()
  const greeting = now.getHours() < 12 ? 'Chào buổi sáng' : now.getHours() < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'
  const dateStr = now.toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })

  return (
    <div>
      {/* Greeting */}
      <div style={{ marginBottom: 20 }}>
        <Title level={4} style={{ margin: '0 0 2px', fontWeight: 600 }}>
          {greeting}, {currentUser?.fullName ?? 'bạn'}
        </Title>
        <Text type="secondary" style={{ fontSize: 14 }}>{dateStr}</Text>
      </div>

      <ViecCanLam />

      {/* KPI row - 4 thẻ ngang */}
      <Row gutter={[12, 12]}>
        <Col xs={12} sm={6}>
          <Card className="kpi-card" style={{ borderTop: '3px solid #2563eb' }}>
            <Statistic
              title="Tổng lao động"
              value={vienChucs.length}
              prefix={<TeamOutlined style={{ color: '#2563eb' }} />}
              styles={{ content: { color: '#2563eb', fontWeight: 700 } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="kpi-card" style={{ borderTop: '3px solid #f59e0b' }}>
            <Statistic
              title="Đề xuất đang xử lý"
              value={deXuatDangXL}
              prefix={<FileTextOutlined style={{ color: '#f59e0b' }} />}
              styles={{ content: { color: '#f59e0b', fontWeight: 700 } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="kpi-card" style={{ borderTop: '3px solid #ef4444' }}>
            <Statistic
              title="Sắp nâng lương"
              value={salaryAlerts.length}
              prefix={<WarningOutlined style={{ color: '#ef4444' }} />}
              styles={{ content: { color: salaryAlerts.length > 0 ? '#ef4444' : '#16a34a', fontWeight: 700 } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="kpi-card" style={{ borderTop: '3px solid #8b5cf6' }}>
            <Statistic
              title={`Nghỉ hưu ${retireYears} năm tới`}
              value={retireIds.length}
              prefix={<ClockCircleOutlined style={{ color: '#8b5cf6' }} />}
              styles={{ content: { color: '#8b5cf6', fontWeight: 700 } }}
              suffix={
                <Select size="small" value={retireYears} onChange={setRetireYears} style={{ marginLeft: 4, width: 72 }} variant="borderless">
                  <Select.Option value={1}>1 năm</Select.Option>
                  <Select.Option value={3}>3 năm</Select.Option>
                  <Select.Option value={5}>5 năm</Select.Option>
                </Select>
              }
            />
          </Card>
        </Col>
      </Row>

      {/* Cơ cấu nhân sự theo nhóm vị trí - 5 nhóm không trùng nhau, cộng lại bằng tổng lao động */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '20px 0 8px', flexWrap: 'wrap', gap: 8 }}>
        <Text strong style={{ fontSize: 15 }}>
          Cơ cấu nhân sự{capHoc !== 'ALL' && !scopeDonViId ? ` - ${CAP_HOC.find((c) => c.value === capHoc)?.label}` : ''}
          <Text type="secondary" style={{ fontWeight: 400, fontSize: 14 }}> ({nhanSu.length} người)</Text>
        </Text>
        {!scopeDonViId && laKhoiTruong && <Segmented size="small" options={CAP_HOC} value={capHoc} onChange={(v) => setCapHoc(String(v))} />}
      </div>
      <Row gutter={[12, 12]}>
        {dsNhom.map((n) => {
          const tong = tongNhom(n.key)
          const bienChe = coCau[n.key].BIEN_CHE
          return (
            <Col key={n.key} flex="1 1 170px">
              <Card
                size="small"
                className="kpi-card"
                hoverable
                onClick={() => moDanhSach(n.key)}
                style={{ borderTop: `3px solid ${n.mau}`, height: '100%' }}
              >
                <div style={{ fontSize: 13, color: '#64748b', marginBottom: 4 }}>{n.ten}</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: n.mau, fontVariantNumeric: 'tabular-nums' }}>{tong}</div>
                <div style={{ fontSize: 12.5, color: '#64748b' }}>Biên chế {bienChe} · Hợp đồng {tong - bienChe}</div>
                {bienChe > 0 && (
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    Ngân sách {theoNguon[n.key].NGAN_SACH} · Nguồn thu SN {theoNguon[n.key].SU_NGHIEP}
                    {theoNguon[n.key].CHUA > 0 && <span style={{ color: '#d97706' }}> · Chưa ghi nguồn {theoNguon[n.key].CHUA}</span>}
                  </div>
                )}
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{n.moTa}</div>
              </Card>
            </Col>
          )
        })}
      </Row>

      <Row gutter={[12, 12]} style={{ marginTop: 12 }}>
        <Col xs={24} lg={12}>
          <Card title="Bảng cơ cấu: nhóm vị trí × loại hình" size="small" className="chart-card">
            <Table<{ key: string; ten: string; mau: string }>
              size="small"
              pagination={false}
              bordered
              scroll={{ x: 600 }}
              rowKey="key"
              dataSource={[{ key: 'TONG', ten: 'Tổng cộng', mau: '' }, ...dsNhom.map((n) => ({ key: n.key, ten: n.ten, mau: n.mau }))]}
              rowClassName={(r) => (r.key === 'TONG' ? 'dash-tong-row' : '')}
              columns={[
                {
                  title: 'Nhóm vị trí', dataIndex: 'ten', key: 'ten', width: 210, onCell: () => ({ style: { whiteSpace: 'nowrap' } }),
                  render: (v: string, r) => r.key === 'TONG'
                    ? <b>{v}</b>
                    : <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: r.mau, marginRight: 6 }} />{v}</span>,
                },
                ...dsLoaiHinh.map((l) => {
                  const cot = (key: string, tieuDe: ReactNode, ten: string, dem: (r: { key: string }) => number, nguon?: NguonBienChe) => ({
                    title: <span title={ten} style={{ whiteSpace: 'nowrap' }}>{tieuDe}</span>, key, align: 'right' as const,
                    render: (_: unknown, r: { key: string }) => {
                      const so = dem(r)
                      if (!so) return <Text type="secondary">-</Text>
                      const a = <a onClick={() => moDanhSach(r.key === 'TONG' ? undefined : (r.key as NhomViTri), l.key, nguon)}>{so}</a>
                      return nguon ? a : <b>{a}</b>
                    },
                  })
                  const demLh = (r: { key: string }) => (r.key === 'TONG' ? tongLoaiHinh(l.key) : coCau[r.key as NhomViTri][l.key])
                  // Biên chế: tách theo nguồn trả lương, thêm cột cộng
                  if (l.key === 'BIEN_CHE') {
                    return {
                      title: l.tenNgan, key: l.key, align: 'center' as const,
                      children: [
                        ...dsNguon.map((g) => cot(`BC_${g.key}`, g.tenNgan, g.ten, (r) => (r.key === 'TONG' ? tongNguon(g.key) : theoNguon[r.key as NhomViTri][g.key]), g.key)),
                        cot(l.key, 'Cộng', 'Tổng biên chế', demLh),
                      ],
                    }
                  }
                  return { ...cot(l.key, l.tenNgan, l.ten, demLh), render: (_: unknown, r: { key: string }) => { const so = demLh(r); return so ? <a onClick={() => moDanhSach(r.key === 'TONG' ? undefined : (r.key as NhomViTri), l.key)}>{so}</a> : <Text type="secondary">-</Text> } }
                }),
                {
                  title: 'Tổng', key: 'tong', align: 'right' as const,
                  render: (_: unknown, r: { key: string }) => {
                    const so = r.key === 'TONG' ? nhanSu.length : tongNhom(r.key as NhomViTri)
                    return <a onClick={() => moDanhSach(r.key === 'TONG' ? undefined : (r.key as NhomViTri))}><b>{so}</b></a>
                  },
                },
              ]}
            />
            <Text type="secondary" style={{ fontSize: 13, display: 'block', marginTop: 8 }}>
              Nhân viên chia nhóm theo ô <i>Công việc cụ thể</i>.
            </Text>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Nhân sự theo đơn vị" size="small" className="chart-card">
            <ResponsiveContainer width="100%" height={Math.max(260, bySchoolData.length * 30 + 60)}>
              <BarChart data={bySchoolData} layout="vertical" margin={{ top: 0, right: 36, left: 0, bottom: 0 }}>
                <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis type="category" dataKey="name" width={doRongTruc} interval={0} tick={{ fontSize: 12.5, fill: '#334155' }} tickLine={false} />
                <Tooltip
                  labelFormatter={(_, p) => (p?.[0]?.payload?.tenDu as string) ?? ''}
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}
                  cursor={{ fill: 'rgba(37,99,235,0.06)' }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} iconSize={9} />
                {dsNhom.map((n, i) => (
                  <Bar
                    key={n.key}
                    dataKey={n.key}
                    name={n.ten}
                    stackId="nhom"
                    fill={n.mau}
                    radius={i === dsNhom.length - 1 ? [0, 3, 3, 0] : undefined}
                  />
                ))}
                {/* Tổng nhân sự của trường ghi ở cuối cột. Nhóm xếp cuối có thể bằng 0 (không vẽ ra, không có nhãn)
                    nên dùng một cột vô hình mỏng nằm sau cùng để mang nhãn */}
                <Bar dataKey="nhanTong" stackId="nhom" fill="transparent" legendType="none" tooltipType="none" isAnimationActive={false}>
                  <LabelList dataKey="total" position="right" style={{ fontSize: 13, fontWeight: 700, fill: '#1e293b' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>
      </Row>

      <Row gutter={[12, 12]} style={{ marginTop: 12 }}>
        <Col xs={24} lg={10}>
          <Card title="Trạng thái đề xuất điều chỉnh hệ số lương - phụ cấp" size="small" className="chart-card">
            <Space orientation="vertical" style={{ width: '100%' }}>
              {statusCounts.map(({ status, count }) => (
                <div key={status} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0' }}>
                  <Tag color={TRANG_THAI_COLORS[status]}>{TRANG_THAI_LABELS[status]}</Tag>
                  <Badge count={count} showZero color={count > 0 ? '#2563eb' : '#d9d9d9'} />
                </div>
              ))}
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Card
            title={(
              <>
                Cảnh báo sắp đến kỳ nâng lương{' '}
                <Tag color="orange" title="Bấm để xem danh sách đầy đủ" style={{ cursor: 'pointer' }} onClick={() => setMoNangLuong(true)}>{salaryAlerts.length}</Tag>
              </>
            )}
            extra={salaryAlerts.length > 5 && (
              <a onClick={() => setMoNangLuong(true)}>Xem tất cả {salaryAlerts.length} người</a>
            )}
            size="small" className="chart-card"
          >
            <Table scroll={{ x: 'max-content' }}
              size="small"
              dataSource={salaryAlerts.slice(0, 5)}
              rowKey="vienChucId"
              pagination={false}
              columns={[
                { title: 'Viên chức', dataIndex: 'hoTen', key: 'hoTen', ellipsis: true },
                { title: 'Đơn vị', dataIndex: 'donViTen', key: 'donViTen', ellipsis: true, responsive: ['lg'] },
                {
                  title: 'Ngày nâng lương', dataIndex: 'ngayNangLuongTiepTheo', key: 'ngay',
                  render: (v: any, row: any) => (
                    <Text style={{ color: getReviewUrgencyColor(row.daysLeft) }}>
                      {formatDate(v)} ({row.daysLeft > 0 ? `còn ${row.daysLeft} ngày` : 'đã quá hạn'})
                    </Text>
                  ),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>
      <Card
        size="small" className="chart-card" style={{ marginTop: 12 }}
        title={(
          <Space size={8} wrap>
            <span>Nhắc việc bổ nhiệm cán bộ quản lý</span>
            <Tag color={boNhiem.canNhac.length ? 'red' : 'green'} style={{ cursor: 'pointer' }} onClick={() => navigate('/bo-nhiem')}>{boNhiem.canNhac.length}</Tag>
            {boNhiem.chuaNhap.length > 0 && (
              <a style={{ fontWeight: 400, fontSize: 14 }} onClick={() => navigate('/bo-nhiem?loc=CHUA_NHAP')}>{boNhiem.chuaNhap.length} người chưa nhập QĐ bổ nhiệm</a>
            )}
          </Space>
        )}
        extra={<a onClick={() => navigate('/bo-nhiem')}>Mở trang theo dõi</a>}
      >
        <Table<TinhTrangBoNhiem>
          size="small" pagination={false} scroll={{ x: 'max-content' }}
          rowKey={(t) => t.vc.id}
          dataSource={boNhiem.canNhac.slice(0, 5)}
          locale={{ emptyText: 'Không có cán bộ quản lý nào sắp hết nhiệm kỳ trong 6 tháng tới' }}
          columns={[
            { title: 'Họ và tên', key: 'ht', render: (_: unknown, t) => <a onClick={() => navigate(`/vien-chuc/${t.vc.id}?tab=bo-nhiem`)}>{t.vc.ho} {t.vc.ten}</a> },
            ...(scopeDonViId ? [] : [{ title: 'Đơn vị', key: 'dv', render: (_: unknown, t: TinhTrangBoNhiem) => allDonVis.find((d) => d.id === t.vc.donViId)?.ten ?? '' }]),
            { title: 'Chức vụ', key: 'cv', render: (_: unknown, t) => CHUC_VU_LABELS[t.vc.chucVu ?? ''] ?? t.vc.chucVu },
            { title: 'Hết nhiệm kỳ', key: 'het', render: (_: unknown, t) => <span><b>{formatDate(t.ngayHet)}</b> <Text type="secondary">({moTaConLai(t.soNgayCon)})</Text></span> },
            { title: 'Tình trạng', key: 'muc', render: (_: unknown, t) => <Space size={4}><TagMucBoNhiem muc={t.muc} />{t.xemXetKeoDai && <TagKeoDai ngayNghiHuu={t.ngayNghiHuu} />}</Space> },
          ]}
        />
      </Card>
      <DanhSachNangLuongModal open={moNangLuong} onClose={() => setMoNangLuong(false)} alerts={salaryAlerts} />
      <style>{`.dash-tong-row td { background: #f0f5ff !important; font-weight: 600; }`}</style>
    </div>
  )
}
