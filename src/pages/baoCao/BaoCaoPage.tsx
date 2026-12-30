import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card, Tabs, Table, Button, Select, Space, Typography, Statistic, Row, Col, App } from 'antd'
import { FileExcelOutlined, FilePdfOutlined } from '@ant-design/icons'
import { useVienChucStore } from '@/store/vienChucStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useLuongStore } from '@/store/luongStore'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useAuth } from '@/hooks/useAuth'
import { useSalaryAlerts } from '@/hooks/useSalaryAlerts'
import { exportToExcel } from '@/utils/exportExcel'
import { exportToPdf } from '@/utils/exportPdf'
import { laTimesNewRoman, NHAC_CHO_PHEP_PHONG } from '@/utils/phongPdf'
import { formatDate } from '@/utils/helpers'
import { laTruongHoc } from '@/types/donVi'
import ThongKeTrinhDoTab from './ThongKeTrinhDoTab'
import { LOAI_LAO_DONG_LABELS, loaiLaoDongTheoKhoi, isDangCongTac, nhanLuongTheoTien } from '@/types/vienChuc'

const { Title } = Typography

export default function BaoCaoPage() {
  const { message } = App.useApp()
  const { scopeDonViId, laQuanTri, isVHXH, isLanhDao } = useAuth()
  const { trongPhamVi, khoi } = usePhamVi()
  // Báo cáo định mức theo cấp học: Quản trị, Phòng VHXH và Lãnh đạo (xem toàn phường)
  const [params] = useSearchParams()
  const [filterDonVi, setFilterDonVi] = useState<string | undefined>(scopeDonViId ?? undefined)
  // Đổi khối ở đầu trang mà đơn vị đang chọn không thuộc khối mới → bỏ chọn đơn vị ngoài khối
  useEffect(() => { if (filterDonVi && !trongPhamVi(filterDonVi)) setFilterDonVi(undefined) }, [filterDonVi, trongPhamVi])
  const [filterLoai, setFilterLoai] = useState<string | undefined>()
  const allVienChucs = useVienChucStore((s) => s.vienChucs)
  const vienChucs = useMemo(() => allVienChucs.filter((v) => v.active && isDangCongTac(v) && trongPhamVi(v.donViId)), [allVienChucs, trongPhamVi])
  const allDonVis = useDanhMucStore((s) => s.donVis)
  const donVis = useMemo(() => allDonVis.filter((d) => d.active && trongPhamVi(d.id)).sort((a, b) => {
    const oa = ({ MAM_NON: 1, TIEU_HOC: 2, THCS: 3, OTHER: 4 } as Record<string, number>)[a.loai] ?? 4
    const ob = ({ MAM_NON: 1, TIEU_HOC: 2, THCS: 3, OTHER: 4 } as Record<string, number>)[b.loai] ?? 4
    if (oa !== ob) return oa - ob
    return a.ten.localeCompare(b.ten, 'vi')
  }), [allDonVis, trongPhamVi])
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const heSoLuongs = useLuongStore((s) => s.heSoLuongs)
  const tatCaCanhBao = useSalaryAlerts(scopeDonViId, 90)
  const salaryAlerts = useMemo(() => tatCaCanhBao.filter((a) => trongPhamVi(a.donViId)), [tatCaCanhBao, trongPhamVi])

  const filtered = useMemo(() => vienChucs.filter((v) =>
    (!filterDonVi || v.donViId === filterDonVi) && (!filterLoai || v.loaiLaoDong === filterLoai),
  ), [vienChucs, filterDonVi, filterLoai])

  // Thống kê trình độ LLCT, QLNN, tin học, ngoại ngữ: chỉ cơ quan UBND phường và đơn vị sự nghiệp
  const donViNgoaiTruong = useMemo(() => donVis.filter((d) => !laTruongHoc(d.loai)), [donVis])
  const vcNgoaiTruong = useMemo(() => { const ids = new Set(donViNgoaiTruong.map((d) => d.id)); return filtered.filter((v) => ids.has(v.donViId)) }, [filtered, donViNgoaiTruong])

  const enriched = useMemo(() => filtered.map((vc) => {
    const dv = donVis.find((d) => d.id === vc.donViId)
    const cd = chucDanhs.find((c) => c.id === vc.chucDanhId)
    // Lương theo mức tiền: không có bậc/hệ số, hiện số tiền
    const theoTien = nhanLuongTheoTien(vc)
    const hsl = theoTien ? undefined : heSoLuongs.find((h) => h.vienChucId === vc.id && h.isActive)
    return {
      ...vc, donViTen: dv?.ten ?? '', chucDanhTen: cd?.ten ?? '',
      bac: hsl?.bac ?? '', heSo: hsl?.heSo ?? '', ngayNangTiep: hsl?.ngayNangLuongTiepTheo ?? '',
      luongTien: theoTien ? (vc.mucLuongTien ?? 0) : 0,
    }
  }), [filtered, donVis, chucDanhs, heSoLuongs])

  const khongCoTruong = donVis.length > 0 && donVis.filter((d) => !filterDonVi || d.id === filterDonVi).every((d) => !laTruongHoc(d.loai))
  const vcCols = [
    { title: 'Mã hồ sơ', dataIndex: 'ma', key: 'ma', width: 95 },
    { title: 'Họ và tên', key: 'ht', width: 175, render: (_: any, r: any) => `${r.ho} ${r.ten}` },
    { title: 'Ngày sinh', dataIndex: 'ngaySinh', key: 'ns', width: 115, render: (v: string) => formatDate(v) },
    { title: 'Giới tính', dataIndex: 'gioiTinh', key: 'gt', width: 75, render: (v: string) => v === 'NAM' ? 'Nam' : 'Nữ' },
    { title: 'Đơn vị', dataIndex: 'donViTen', key: 'dv', width: 200 },
    { title: 'Chức danh', dataIndex: 'chucDanhTen', key: 'cd', width: 215 },
    { title: 'Loại HĐ', dataIndex: 'loaiLaoDong', key: 'll', width: 195, render: (v: string) => LOAI_LAO_DONG_LABELS[v as keyof typeof LOAI_LAO_DONG_LABELS] ?? v },
    { title: 'Bậc', dataIndex: 'bac', key: 'bac', width: 65 },
    { title: 'Hệ số', dataIndex: 'heSo', key: 'hs', width: 80 },
    { title: 'Lương theo mức tiền', dataIndex: 'luongTien', key: 'lt', width: 115, render: (v: number) => (v ? `${v.toLocaleString('vi-VN')} đ` : '') },
    { title: 'Ngày nâng tiếp', dataIndex: 'ngayNangTiep', key: 'nnt', width: 125, render: (v: string) => formatDate(v) },
    // Chỉ áp dụng với trường học; xem chung nhiều khối thì để trống với cơ quan, đơn vị sự nghiệp
    ...(khongCoTruong ? [] : [{ title: 'Ngày vào ngành', dataIndex: 'ngayVaoNganh', key: 'nvn', width: 125, render: (v: string, r: any) => (laTruongHoc(donVis.find((d) => d.id === r.donViId)?.loai) ? formatDate(v) : '') }]),
  ]

  const alertCols = [
    { title: 'Họ và tên', dataIndex: 'hoTen', key: 'ht' },
    { title: 'Đơn vị', dataIndex: 'donViTen', key: 'dv' },
    { title: 'Chức danh', dataIndex: 'chucDanhTen', key: 'cd' },
    { title: 'Bậc / Hệ số', key: 'bh', render: (_: any, r: any) => `Bậc ${r.bac} / ${r.heSoHienTai}` },
    { title: 'Ngày nâng lương', dataIndex: 'ngayNangLuongTiepTheo', key: 'nnt', width: 130, render: (v: string) => formatDate(v) },
    { title: 'Còn lại', dataIndex: 'daysLeft', key: 'days', render: (v: number) => `${v > 0 ? v + ' ngày' : 'Quá hạn ' + (-v) + ' ngày'}` },
  ]

  const exportVCExcel = () => {
    const rows = enriched.map((r) => ({ 'Mã hồ sơ': r.ma, 'Họ tên': `${r.ho} ${r.ten}`, 'Ngày sinh': formatDate(r.ngaySinh), 'Giới tính': r.gioiTinh === 'NAM' ? 'Nam' : 'Nữ', 'Đơn vị': r.donViTen, 'Chức danh': r.chucDanhTen, 'Loại HĐ': LOAI_LAO_DONG_LABELS[r.loaiLaoDong as keyof typeof LOAI_LAO_DONG_LABELS] ?? r.loaiLaoDong, 'Bậc': r.bac, 'Hệ số': r.heSo, 'Lương theo mức tiền (đ)': r.luongTien || '', 'Ngày nâng tiếp': formatDate(r.ngayNangTiep) }))
    exportToExcel(rows, 'BaoCao_VienChuc', 'Viên chức')
  }

  const [dangXuatPdf, setDangXuatPdf] = useState(false)

  // Phông tiếng Việt nặng ~500KB, tải lần đầu mất vài giây - phải khoá nút và
  // báo lỗi rõ, tránh người dùng bấm nhiều lần rồi tưởng hỏng.
  const exportVCPdf = async () => {
    setDangXuatPdf(true)
    try {
      const phong = await exportToPdf(
        'BÁO CÁO TỔNG HỢP NHÂN SỰ',
        ['Mã hồ sơ', 'Họ và tên', 'Ngày sinh', 'Giới tính', 'Đơn vị', 'Chức danh', 'Bậc', 'Hệ số'],
        enriched.map((r) => [
          r.ma, `${r.ho} ${r.ten}`, formatDate(r.ngaySinh), r.gioiTinh === 'NAM' ? 'Nam' : 'Nữ',
          r.donViTen, r.chucDanhTen, r.bac, r.heSo,
        ]),
        'BaoCao_NhanSu',
        `${filterDonVi ? donVis.find((d) => d.id === filterDonVi)?.ten ?? '' : 'Toàn phường'} - ${enriched.length} người`,
      )
      if (!laTimesNewRoman(phong)) message.info(NHAC_CHO_PHEP_PHONG, 8)
    } catch (e) {
      message.warning(e instanceof Error ? e.message : 'Xuất PDF gặp sự cố')
    } finally {
      setDangXuatPdf(false)
    }
  }

  return (
    <Card>
      <Title level={4} style={{ marginBottom: 16 }}>Báo cáo & Thống kê</Title>

      <Space wrap style={{ marginBottom: 16 }}>
        {!scopeDonViId && (
          <Select placeholder="Lọc theo đơn vị" style={{ width: 220 }} value={filterDonVi} onChange={setFilterDonVi} allowClear options={donVis.map((d) => ({ value: d.id, label: d.ten }))} />
        )}
        <Select placeholder="Loại hình lao động" style={{ width: 220 }} value={filterLoai} onChange={setFilterLoai} allowClear options={loaiLaoDongTheoKhoi(khoi ?? undefined).map((k) => ({ value: k, label: LOAI_LAO_DONG_LABELS[k] }))} />
      </Space>

      <Tabs defaultActiveKey={params.get('tab') ?? undefined} items={[
        {
          key: '1', label: `Tổng hợp nhân sự (${enriched.length})`,
          children: (
            <>
              <Space style={{ marginBottom: 12 }}>
                <Button icon={<FileExcelOutlined />} onClick={exportVCExcel}>Xuất Excel</Button>
                <Button icon={<FilePdfOutlined />} onClick={exportVCPdf} loading={dangXuatPdf}>Xuất PDF</Button>
              </Space>
              <Table dataSource={enriched} columns={vcCols} rowKey="id" size="small" scroll={{ x: khongCoTruong ? 1455 : 1580 }} pagination={{ pageSize: 20 }} />
            </>
          ),
        },
        {
          key: '2', label: `Sắp đến kỳ nâng lương (${salaryAlerts.length})`,
          children: (
            <>
              <Space style={{ marginBottom: 12 }}>
                <Button icon={<FileExcelOutlined />} onClick={() => {
                  const rows = salaryAlerts.map((r) => ({ 'Họ tên': r.hoTen, 'Đơn vị': r.donViTen, 'Chức danh': r.chucDanhTen, 'Bậc': r.bac, 'Hệ số': r.heSoHienTai, 'Ngày nâng lương': formatDate(r.ngayNangLuongTiepTheo), 'Còn lại (ngày)': r.daysLeft }))
                  exportToExcel(rows, 'DanhSach_SapNangLuong')
                }}>Xuất Excel</Button>
              </Space>
              <Table dataSource={salaryAlerts} columns={alertCols} rowKey="vienChucId" size="small" scroll={{ x: 700 }} pagination={{ pageSize: 20 }} />
            </>
          ),
        },
        {
          key: '3', label: 'Thống kê theo đơn vị',
          children: (
            <Row gutter={[16, 16]}>
              {donVis.map((dv) => {
                const count = vienChucs.filter((v) => v.donViId === dv.id).length
                return count > 0 ? (
                  <Col key={dv.id} xs={24} sm={12} md={8}>
                    <Card size="small">
                      <Statistic title={dv.ten} value={count} suffix="người" />
                    </Card>
                  </Col>
                ) : null
              })}
            </Row>
          ),
        },
        ...(khoi !== 'TRUONG_HOC' && vcNgoaiTruong.length ? [{
          key: 'trinh-do', label: 'Trình độ LLCT, QLNN, tin học, ngoại ngữ',
          children: <ThongKeTrinhDoTab vienChucs={vcNgoaiTruong} donVis={donViNgoaiTruong} />,
        }] : []),
      ]} />
    </Card>
  )
}
