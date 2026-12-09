import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Table, Card, Button, Select, Tag, Space, Typography, Badge, Collapse } from 'antd'
import { PlusOutlined, EyeOutlined } from '@ant-design/icons'
import { useDeXuatStore } from '@/store/deXuatStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useAuth } from '@/hooks/useAuth'
import { useDeXuatCanXuLy } from '@/hooks/useDeXuatCanXuLy'
import NutXoaPhieuNhap from '@/components/NutXoaPhieuNhap'
import NguoiDuyetPhieu from '@/components/NguoiDuyetPhieu'
import TongHopHoSoNangLuong from '@/components/TongHopHoSoNangLuong'
import { formatDate } from '@/utils/helpers'
import { soSanhTruong } from '@/utils/dinhMuc'
import { TRANG_THAI_LABELS, TRANG_THAI_COLORS, LOAI_DE_XUAT_LABELS, NGHIEP_VU_LOAI, TEN_CHUC_NANG_DE_XUAT, LOAI_DE_XUAT_DIEU_CHINH } from '@/types/deXuat'
import type { TrangThaiDeXuat, LoaiDeXuat } from '@/types/deXuat'

const { Title, Text } = Typography

const ALL_STATUSES: TrangThaiDeXuat[] = ['NHAP', 'CHO_HIEU_TRUONG_DUYET', 'CHO_XET_DUYET', 'CHO_PHE_DUYET', 'DA_PHE_DUYET', 'TU_CHOI', 'YEU_CAU_BO_SUNG']

/**
 * Danh sách phiếu. Không truyền `loai`: trang Đề xuất điều chỉnh (chuyển ngạch, điều chỉnh hệ số - phụ cấp).
 * Có `loai`: một thẻ của trang Lập hồ sơ nâng lương - phụ cấp thâm niên (chỉ phiếu loại đó, không khung Card).
 */
export default function DeXuatListPage({ loai }: { loai?: LoaiDeXuat } = {}) {
  const cacLoai = useMemo(() => (loai ? [loai] : LOAI_DE_XUAT_DIEU_CHINH), [loai])
  const soCho = useDeXuatCanXuLy(cacLoai)
  const navigate = useNavigate()
  const { scopeDonViId, hasPermission, isCBTruong } = useAuth()
  const { trongPhamVi } = usePhamVi()
  const allDeXuats = useDeXuatStore((s) => s.deXuats)
  const deXuats = useMemo(() => allDeXuats.filter((d) => cacLoai.includes(d.loai) && trongPhamVi(d.donViId)), [allDeXuats, trongPhamVi, cacLoai])
  const donVis = useDanhMucStore((s) => s.donVis)
  const [filterStatus, setFilterStatus] = useState<TrangThaiDeXuat | undefined>()
  const [filterDonVi, setFilterDonVi] = useState<string | undefined>(scopeDonViId ?? undefined)
  // Đổi khối ở đầu trang mà đơn vị đang chọn không thuộc khối mới → bỏ chọn đơn vị ngoài khối
  useEffect(() => { if (filterDonVi && !trongPhamVi(filterDonVi)) setFilterDonVi(undefined) }, [filterDonVi, trongPhamVi])

  const filtered = useMemo(() => {
    let list = deXuats
    if (filterStatus) list = list.filter((d) => d.trangThai === filterStatus)
    if (!scopeDonViId && filterDonVi) list = list.filter((d) => d.donViId === filterDonVi)
    return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [deXuats, filterStatus, filterDonVi, scopeDonViId])

  const canCreate = hasPermission('deXuat', 'write')

  const counts = useMemo(() => Object.fromEntries(ALL_STATUSES.map((s) => [s, deXuats.filter((d) => d.trangThai === s).length])), [deXuats])

  const columns = [
    { title: 'Mã', dataIndex: 'ma', key: 'ma', width: 130 },
    { title: 'Tiêu đề', dataIndex: 'tieuDe', key: 'td', ellipsis: true, width: 320 },
    {
      title: 'Đơn vị', dataIndex: 'donViId', key: 'dv', ellipsis: true, width: 200,
      render: (id: string) => donVis.find((d) => d.id === id)?.ten ?? id,
    },
    ...(loai ? [] : [{ title: 'Loại', dataIndex: 'loai', key: 'loai', width: 240, render: (v: string) => LOAI_DE_XUAT_LABELS[v as keyof typeof LOAI_DE_XUAT_LABELS] ?? v }]),
    { title: 'Số VC', key: 'sl', width: 70, render: (_: any, r: any) => r.chiTiet.length },
    {
      // Đủ rộng cho nhãn trạng thái dài nhất; nhãn được xuống dòng trong ô, không tràn sang cột ngày
      title: 'Trạng thái', dataIndex: 'trangThai', key: 'tt', width: 170,
      render: (v: TrangThaiDeXuat) => <Tag color={TRANG_THAI_COLORS[v]} style={{ whiteSpace: 'normal', marginInlineEnd: 0 }}>{TRANG_THAI_LABELS[v]}</Tag>,
    },
    // Ai thẩm định ở Phòng VHXH (Admin / chuyên viên), Lãnh đạo nào phê duyệt
    { title: 'Người duyệt', key: 'nd', width: 230, render: (_: any, r: any) => <NguoiDuyetPhieu dx={r} /> },
    { title: 'Ngày tạo', dataIndex: 'createdAt', key: 'ct', width: 110, render: (v: string) => formatDate(v) },
    { title: 'Cập nhật', dataIndex: 'updatedAt', key: 'upd', width: 110, render: (v: string) => formatDate(v) },
    {
      title: 'Thao tác', key: 'action', width: 110,
      render: (_: any, r: any) => (
        <Space size={4}>
          <Button size="small" icon={<EyeOutlined />} onClick={() => navigate(`/de-xuat/${r.id}`)}>Xem</Button>
          <NutXoaPhieuNhap dx={r} nho />
        </Space>
      ),
    },
  ]

  const noiDung = (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, gap: 8, flexWrap: 'wrap' }}>
        <Space size={8} wrap>
          {loai
            ? <Text type="secondary">{NGHIEP_VU_LOAI[loai].tomTat}</Text>
            : <Title level={4} style={{ margin: 0 }}>{TEN_CHUC_NANG_DE_XUAT}</Title>}
          {soCho > 0 && <Tag color="red" style={{ marginInlineEnd: 0 }}>{soCho} phiếu chờ bạn xử lý</Tag>}
        </Space>
        {canCreate && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(`/de-xuat/new?loai=${loai ?? 'DIEU_CHINH'}`)}>
            {loai ? `Lập phiếu ${LOAI_DE_XUAT_LABELS[loai].charAt(0).toLowerCase()}${LOAI_DE_XUAT_LABELS[loai].slice(1)}` : 'Tạo đề xuất'}
          </Button>
        )}
      </div>

      {/* Hướng dẫn ngắn - đặt ngay trang đầu để người lập phiếu đọc trước khi tạo */}
      <Collapse
        size="small"
        defaultActiveKey={canCreate && !loai ? ['hd'] : []}
        style={{ marginBottom: 16, background: '#f0f7ff' }}
        items={[{
          key: 'hd',
          label: <b>Hướng dẫn lập đề xuất</b>,
          children: (
            <div style={{ fontSize: 14.5 }}>
              <ol style={{ margin: '0 0 8px', paddingLeft: 18, lineHeight: 1.65 }}>
                <li><b>Tạo đề xuất</b> → chọn loại → thêm người (một phiếu gộp nhiều người cùng đợt).</li>
                <li>Kiểm tra cột <b>Nội dung điều chỉnh (cũ → mới)</b>; đính kèm minh chứng (tối đa 3 MB/file).</li>
                <li><b>Lưu &amp; Nộp</b> → Thủ trưởng đơn vị → Phòng VHXH thẩm định → Lãnh đạo Phòng phê duyệt. Bị <i>Yêu cầu bổ sung</i>: <b>Sửa &amp; trình lại</b>.</li>
              </ol>
              <table className="dx-hd-table">
                <thead><tr><th style={{ width: 200 }}>Loại</th><th>Nghiệp vụ</th><th style={{ width: 230 }}>Minh chứng</th></tr></thead>
                <tbody>
                  {cacLoai.map((k) => (
                    <tr key={k}>
                      <td><b>{LOAI_DE_XUAT_LABELS[k]}</b></td>
                      <td>{NGHIEP_VU_LOAI[k].tomTat}</td>
                      <td>{NGHIEP_VU_LOAI[k].minhChungNgan
                        ? <><Text type="danger" strong>Bắt buộc:</Text> {NGHIEP_VU_LOAI[k].minhChungNgan}</>
                        : <Text type="secondary">Không cần</Text>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ),
        }]}
      />
      <style>{`
.dx-hd-table { width: 100%; border-collapse: collapse; font-size: 13px; background: #fff; }
.dx-hd-table th, .dx-hd-table td { border: 1px solid #e2e8f0; padding: 6px 10px; vertical-align: top; text-align: left; line-height: 1.5; }
.dx-hd-table th { background: #f8fafc; color: #475569; font-weight: 600; }
@media (max-width: 700px) { .dx-hd-table { display: block; overflow-x: auto; } }
      `}</style>

      {/* Phòng VHXH, Lãnh đạo, quản trị: tổng hợp các trường theo bước xử lý và danh sách người */}
      {loai && !scopeDonViId && <TongHopHoSoNangLuong loai={loai} />}

      {/* Status badges */}
      <Space wrap style={{ marginBottom: 16 }}>
        {ALL_STATUSES.filter((s) => counts[s] > 0).map((s) => (
          <Tag
            key={s} color={TRANG_THAI_COLORS[s]} style={{ cursor: 'pointer', padding: '2px 8px' }}
            onClick={() => setFilterStatus(filterStatus === s ? undefined : s)}
          >
            {TRANG_THAI_LABELS[s]} <Badge count={counts[s]} color={filterStatus === s ? 'white' : undefined} style={{ marginLeft: 4, boxShadow: 'none' }} />
          </Tag>
        ))}
      </Space>

      <Space wrap style={{ marginBottom: 12 }}>
        <Select placeholder="Lọc trạng thái" style={{ width: 220 }} value={filterStatus} onChange={setFilterStatus} allowClear options={ALL_STATUSES.map((s) => ({ value: s, label: TRANG_THAI_LABELS[s] }))} />
        {!scopeDonViId && (
          <Select placeholder="Lọc đơn vị" style={{ width: 200 }} value={filterDonVi} onChange={setFilterDonVi} allowClear options={donVis.filter((d) => d.active && trongPhamVi(d.id)).sort(soSanhTruong).map((d) => ({ value: d.id, label: d.ten }))} />
        )}
      </Space>

      <Table dataSource={filtered} columns={columns} rowKey="id" size="small" scroll={{ x: loai ? 1450 : 1690 }} sticky={{ offsetHeader: 0 }}
        pagination={{ pageSize: 15, showTotal: (t) => `Tổng ${t} phiếu` }}
        summary={() => filtered.length ? (
          // Dòng tổng ngay dưới tiêu đề: số phiếu, số người theo từng giai đoạn của danh sách đang lọc
          <Table.Summary fixed="top">
            <Table.Summary.Row style={{ background: '#eef4fd', fontWeight: 600 }}>
              <Table.Summary.Cell index={0} colSpan={loai ? 3 : 4}>
                Tổng cộng: {filtered.length} phiếu, {filtered.reduce((t, d) => t + d.chiTiet.length, 0)} người
              </Table.Summary.Cell>
              <Table.Summary.Cell index={1}>{filtered.reduce((t, d) => t + d.chiTiet.length, 0)}</Table.Summary.Cell>
              <Table.Summary.Cell index={2} colSpan={5}>
                <span style={{ fontWeight: 400, fontSize: 12 }}>
                  {ALL_STATUSES.map((st) => {
                    const ds = filtered.filter((d) => d.trangThai === st)
                    return ds.length ? <span key={st} style={{ marginRight: 12, whiteSpace: 'nowrap' }}>{TRANG_THAI_LABELS[st]}: <b>{ds.reduce((t, d) => t + d.chiTiet.length, 0)}</b> người ({ds.length} phiếu)</span> : null
                  })}
                </span>
              </Table.Summary.Cell>
            </Table.Summary.Row>
          </Table.Summary>
        ) : null}
      />
    </>
  )
  return loai ? noiDung : <Card>{noiDung}</Card>
}
