import GopMocPctnModal from '@/components/GopMocPctnModal'
import { useEffect, useState, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Table, Button, Input, Select, Space, Tag, Typography, Card, Tooltip, Popconfirm, App } from 'antd'
import { PlusOutlined, SearchOutlined, EditOutlined, EyeOutlined, DeleteOutlined, UploadOutlined } from '@ant-design/icons'
import { useVienChucStore } from '@/store/vienChucStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useAuth } from '@/hooks/useAuth'
import { matchSearch, formatDate, soSanhVienChuc } from '@/utils/helpers'
import { LOAI_LAO_DONG_LABELS, loaiLaoDongTheoKhoi, VTVL_LABELS, TRANG_THAI_CONG_TAC_LABELS, isDangCongTac } from '@/types/vienChuc'
import type { TrangThaiCongTac } from '@/types/vienChuc'
import ImportVienChucModal, { ExportExcelButton } from './ImportVienChucModal'
import { NHOM_LOAI_HINH, NGUON_BIEN_CHE, nguonBienChe, nhomViTri, nhomLoaiHinh, nhomViTriTheoKhoi } from '@/utils/nhomViTri'
import { MUC_THIEU, idDangCoLuong } from '@/utils/thieuHoSo'
import { useLuongStore } from '@/store/luongStore'
import { soSanhTruong, thuTuTruong } from '@/utils/dinhMuc'
import { laTruongHoc } from '@/types/donVi'
import { CHUA_KHAI, COT_TRINH_DO, locTrinhDo, tenTrinhDo } from '@/utils/trinhDoCanBo'

const TRANG_THAI_COLORS: Record<TrangThaiCongTac, string> = {
  DANG_LAM_VIEC: 'green',
  CHUYEN_DEN: 'blue',
  CHUYEN_DI: 'orange',
  NGHI_HUU: 'purple',
  THOI_VIEC: 'default',
}

const { Title } = Typography
const LOC_DANG_CONG_TAC = '__DANG_CONG_TAC'
const LOC_TAT_CA = '__TAT_CA'

export default function VienChucListPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const { scopeDonViId, isScopedToDonVi, hasPermission, currentUser } = useAuth()
  const { trongPhamVi, khoi } = usePhamVi()
  const allVienChucs = useVienChucStore((s) => s.vienChucs)
  const softDelete = useVienChucStore((s) => s.softDelete)
  const allDonVis = useDanhMucStore((s) => s.donVis)
  const donVis = useMemo(
    () => allDonVis.filter((d) => d.active && trongPhamVi(d.id)).sort(soSanhTruong),
    [allDonVis, trongPhamVi]
  )
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const vtvls = useDanhMucStore((s) => s.vtvls)

  const [search, setSearch] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const [filterDonVi, setFilterDonVi] = useState<string | undefined>(scopeDonViId ?? searchParams.get('donVi') ?? undefined)
  // Đổi khối ở đầu trang mà đơn vị đang chọn không thuộc khối mới → bỏ chọn đơn vị ngoài khối
  useEffect(() => { if (filterDonVi && !trongPhamVi(filterDonVi)) setFilterDonVi(undefined) }, [filterDonVi, trongPhamVi])
  const [filterLoai, setFilterLoai] = useState<string | undefined>()
  // Mặc định chỉ hiện người đang công tác; hồ sơ Chuyển đi / Nghỉ hưu / Thôi việc xem qua bộ lọc
  const [filterTrangThai, setFilterTrangThai] = useState<string>(LOC_DANG_CONG_TAC)
  const [importOpen, setImportOpen] = useState(false)
  // Bộ lọc mở từ Bảng cơ cấu trên Tổng quan: ?nhom=…&loaiHinh=…&capHoc=…&donVi=…
  const locNhom = searchParams.get('nhom')
  const locLoaiHinh = searchParams.get('loaiHinh')
  const locCapHoc = searchParams.get('capHoc')
  const locNguon = searchParams.get('nguon')
  // ?thieu=… : người khối cơ quan, ĐVSN còn thiếu một mục hồ sơ
  const locThieu = MUC_THIEU.find((m) => m.key === searchParams.get('thieu'))
  const heSoLuongs = useLuongStore((s) => s.heSoLuongs)
  const loaiTruong = useMemo(() => new Map(allDonVis.map((d) => [d.id, d.loai])), [allDonVis])

  const data = useMemo(() => {
    let list = allVienChucs.filter((v) => v.active && trongPhamVi(v.donViId))
    if (filterDonVi) list = list.filter((v) => v.donViId === filterDonVi)
    if (filterLoai) list = list.filter((v) => v.loaiLaoDong === filterLoai)
    if (filterTrangThai === LOC_DANG_CONG_TAC) list = list.filter(isDangCongTac)
    else if (filterTrangThai !== LOC_TAT_CA) list = list.filter((v) => (v.trangThai ?? 'DANG_LAM_VIEC') === filterTrangThai)
    if (locCapHoc) list = list.filter((v) => loaiTruong.get(v.donViId) === locCapHoc)
    if (locLoaiHinh) list = list.filter((v) => nhomLoaiHinh(v.loaiLaoDong) === locLoaiHinh)
    if (locNguon) list = list.filter((v) => nhomLoaiHinh(v.loaiLaoDong) === 'BIEN_CHE' && nguonBienChe(v) === locNguon)
    if (locNhom) list = list.filter((v) => nhomViTri(v, chucDanhs.find((c) => c.id === v.chucDanhId)?.nhom) === locNhom)
    if (locThieu) {
      const idCoLuong = idDangCoLuong(heSoLuongs)
      list = list.filter((v) => !laTruongHoc(loaiTruong.get(v.donViId)) && locThieu.thieu(v, idCoLuong))
    }
    if (search) list = list.filter((v) => matchSearch(`${v.ho} ${v.ten} ${v.ma}`, search))
    // Thứ tự chuẩn: CBQL → Giáo viên → Nhân viên
    const nhomCua = (v: (typeof list)[number]) => chucDanhs.find((c) => c.id === v.chucDanhId)?.nhom
    return [...list].sort(soSanhVienChuc(nhomCua))
  }, [allVienChucs, trongPhamVi, filterDonVi, filterLoai, filterTrangThai, search, chucDanhs, locNhom, locLoaiHinh, locCapHoc, locNguon, loaiTruong, locThieu, heSoLuongs])

  const canWrite = hasPermission('vienChuc', 'write')
  // Xóa hồ sơ: chỉ Phòng VHXH và Quản trị (đơn vị xóa rồi khai lại sẽ né được khóa lương, mốc hưởng)
  const duocXoa = canWrite && !isScopedToDonVi

  const dvNameMap = useMemo(() => new Map(donVis.map((d) => [d.id, d.ten])), [donVis])
  const thuTu = useMemo(() => thuTuTruong(allDonVis), [allDonVis])
  const cdNameMap = useMemo(() => new Map(chucDanhs.map((c) => [c.id, c.ten])), [chucDanhs])

  // Cơ quan UBND phường, đơn vị sự nghiệp: thêm cột trình độ, lọc được ngay ở tiêu đề cột
  const loaiDvLoc = filterDonVi ? loaiTruong.get(filterDonVi) : undefined
  const coCotTrinhDo = loaiDvLoc ? !laTruongHoc(loaiDvLoc) : !!khoi && khoi !== 'TRUONG_HOC'
  const cotTrinhDo = !coCotTrinhDo ? [] : [
    { title: 'Trình độ chuyên môn', dataIndex: 'trinhDoChuyenMon', key: 'tdcm', width: 260, render: (v?: string) => v || '-' },
    ...COT_TRINH_DO.map((c) => ({
      title: c.ten, dataIndex: c.key, key: c.key, width: c.rong + 20,
      render: (v?: string) => tenTrinhDo(c.key, v) || <Typography.Text type="secondary">-</Typography.Text>,
      filters: locTrinhDo(c.key, data),
      onFilter: (g: unknown, r: any) => (g === CHUA_KHAI ? !r[c.key] : r[c.key] === g),
      sorter: (a: any, b: any) => {
        const vt = (x?: string) => (x ? (c.ds ? c.ds.findIndex((d) => d.key === x) + 1 : 1) : 0)
        return vt(a[c.key]) - vt(b[c.key]) || (a[c.key] ?? '').localeCompare(b[c.key] ?? '', 'vi')
      },
    })),
  ]

  const columns = [
    {
      title: 'Mã hồ sơ', dataIndex: 'ma', key: 'ma', width: 110,
      render: (v: string) => <Tag>{v}</Tag>,
      sorter: (a: any, b: any) => a.ma.localeCompare(b.ma),
    },
    {
      title: 'Họ và tên', key: 'hoTen', width: 200,
      render: (_: any, r: any) => (
        <Button
          type="link"
          onClick={() => navigate(`/vien-chuc/${r.id}`)}
          style={{ padding: 0, height: 'auto', whiteSpace: 'normal', textAlign: 'left' }}
        >
          {`${r.ho} ${r.ten}`.trim()}
        </Button>
      ),
      sorter: (a: any, b: any) => `${a.ho} ${a.ten}`.localeCompare(`${b.ho} ${b.ten}`, 'vi'),
    },
    {
      title: 'Ngày sinh', dataIndex: 'ngaySinh', key: 'ns', width: 115,
      render: (v: string) => formatDate(v),
      sorter: (a: any, b: any) => (a.ngaySinh ?? '').localeCompare(b.ngaySinh ?? ''),
    },
    { title: 'Giới tính', dataIndex: 'gioiTinh', key: 'gt', width: 85, render: (v: string) => v === 'NAM' ? 'Nam' : 'Nữ', sorter: (a: any, b: any) => a.gioiTinh.localeCompare(b.gioiTinh) },
    {
      title: 'Đơn vị', dataIndex: 'donViId', key: 'dv', width: 240,
      render: (id: string) => dvNameMap.get(id) ?? id,
      sorter: (a: any, b: any) => (thuTu.get(a.donViId) ?? 999) - (thuTu.get(b.donViId) ?? 999),
    },
    {
      title: 'Chức danh', dataIndex: 'chucDanhId', key: 'cd', width: 235,
      render: (id: string) => cdNameMap.get(id) ?? id,
      sorter: (a: any, b: any) => (cdNameMap.get(a.chucDanhId) ?? '').localeCompare(cdNameMap.get(b.chucDanhId) ?? '', 'vi'),
    },
    {
      // Không đặt width thì cột này nuốt hết phần dư của bảng, kéo tiêu đề rộng
      // ra trong khi nội dung chỉ là một thẻ ngắn.
      title: 'Loại hình LĐ', dataIndex: 'loaiLaoDong', key: 'll', width: 190,
      render: (v: string) => <Tag color={v === 'VIEN_CHUC' || v === 'CONG_CHUC' ? 'blue' : v === 'CAN_BO' ? 'purple' : v === 'TAP_SU' ? 'cyan' : 'default'}>{LOAI_LAO_DONG_LABELS[v as keyof typeof LOAI_LAO_DONG_LABELS] ?? v}</Tag>,
      sorter: (a: any, b: any) => a.loaiLaoDong.localeCompare(b.loaiLaoDong),
    },
    {
      title: 'VTVL', dataIndex: 'vtvl', key: 'vtvl', width: coCotTrinhDo ? 175 : 130,
      render: (v?: string) => v ? <Tag color={v === 'CBQL' ? 'gold' : v === 'GIAO_VIEN' ? 'blue' : 'default'}>{vtvls.find((x) => x.ma === v)?.ten ?? VTVL_LABELS[v as keyof typeof VTVL_LABELS] ?? v}</Tag> : '-',
      sorter: (a: any, b: any) => (a.vtvl ?? '').localeCompare(b.vtvl ?? ''),
    },
    ...cotTrinhDo,
    {
      title: 'Trạng thái', dataIndex: 'trangThai', key: 'trangThai', width: 140,
      render: (v?: TrangThaiCongTac) => {
        const key = v ?? 'DANG_LAM_VIEC'
        return <Tag color={TRANG_THAI_COLORS[key]}>{TRANG_THAI_CONG_TAC_LABELS[key]}</Tag>
      },
      sorter: (a: any, b: any) => (a.trangThai ?? '').localeCompare(b.trangThai ?? ''),
    },
    {
      title: 'Thao tác', key: 'action', width: 110,
      render: (_: any, r: any) => (
        <Space size="small">
          <Tooltip title="Xem chi tiết">
            <Button size="small" icon={<EyeOutlined />} onClick={() => navigate(`/vien-chuc/${r.id}`)} />
          </Tooltip>
          {canWrite && (
            <Tooltip title="Chỉnh sửa">
              <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/vien-chuc/${r.id}/edit`)} />
            </Tooltip>
          )}
          {duocXoa && (
            <Popconfirm title="Xác nhận xóa?" onConfirm={() => { softDelete(r.id, currentUser?.id, currentUser?.fullName); message.success('Đã xóa') }}>
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>Danh sách nhân sự ({data.length})</Title>
        <Space>
          <ExportExcelButton vienChucs={data} />
          {canWrite && (
            <Button icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>
              Nhập từ Excel
            </Button>
          )}
          {canWrite && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/vien-chuc/new')}>
              Thêm hồ sơ nhân sự
            </Button>
          )}
        </Space>
      </div>

      {(locNhom || locLoaiHinh || locCapHoc || locNguon || locThieu) && (
        <Space wrap style={{ marginBottom: 12 }}>
          <Typography.Text type="secondary">Lọc từ Tổng quan:</Typography.Text>
          {locNhom && <Tag color="blue">{nhomViTriTheoKhoi(khoi).find((n) => n.key === locNhom)?.ten ?? locNhom}</Tag>}
          {locThieu && <Tag color="orange">Chưa có: {locThieu.ten}</Tag>}
          {locLoaiHinh && !locNguon && <Tag color="cyan">{NHOM_LOAI_HINH.find((n) => n.key === locLoaiHinh)?.ten ?? locLoaiHinh}</Tag>}
          {locNguon && <Tag color="cyan">{NGUON_BIEN_CHE.find((n) => n.key === locNguon)?.ten ?? locNguon}</Tag>}
          {locCapHoc && <Tag>{({ MAM_NON: 'Mầm non', TIEU_HOC: 'Tiểu học', THCS: 'THCS' } as Record<string, string>)[locCapHoc] ?? locCapHoc}</Tag>}
          <Button size="small" type="link" onClick={() => setSearchParams({})}>Bỏ lọc</Button>
        </Space>
      )}
      <Space wrap style={{ marginBottom: 16 }}>
        <Input
          prefix={<SearchOutlined />}
          placeholder="Tìm họ tên, mã hồ sơ..."
          style={{ width: 240 }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          allowClear
        />
        {!scopeDonViId && (
          <Select
            placeholder="Chọn đơn vị"
            style={{ width: 200 }}
            value={filterDonVi}
            onChange={setFilterDonVi}
            allowClear
            options={donVis.map((d) => ({ value: d.id, label: d.ten }))}
          />
        )}
        <Select
          placeholder="Loại hình lao động"
          style={{ width: 180 }}
          value={filterLoai}
          onChange={setFilterLoai}
          allowClear
          options={loaiLaoDongTheoKhoi(khoi ?? undefined).map((k) => ({ value: k, label: LOAI_LAO_DONG_LABELS[k] }))}
        />
        <Select
          placeholder="Trạng thái"
          style={{ width: 200 }}
          value={filterTrangThai}
          onChange={setFilterTrangThai}
          options={[
            { value: LOC_DANG_CONG_TAC, label: 'Đang công tác' },
            ...Object.entries(TRANG_THAI_CONG_TAC_LABELS).map(([k, v]) => ({ value: k, label: v })),
            { value: LOC_TAT_CA, label: 'Tất cả trạng thái' },
          ]}
        />
      </Space>

      <GopMocPctnModal />

      <Table
        dataSource={data}
        columns={columns}
        rowKey="id"
        size="small"
        scroll={{ x: 1555 + (coCotTrinhDo ? 45 : 0) + cotTrinhDo.reduce((s, c) => s + c.width, 0), y: 'calc(100vh - 290px)' }}
        pagination={{ pageSize: 50, showSizeChanger: true, pageSizeOptions: [20, 50, 100], showTotal: (t) => `Tổng ${t} bản ghi` }}
      />

      <ImportVienChucModal open={importOpen} onClose={() => setImportOpen(false)} />
    </Card>
  )
}
