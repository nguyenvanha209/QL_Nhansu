import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Col, DatePicker, Input, Modal, Row, Select, Space, Table, Typography } from 'antd'
import { DownloadOutlined, FileWordOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { DongThongBao, ThongBaoKetQua } from '@/types/thongBao'
import { LOAI_THONG_BAO_KQ, tenKy } from '@/types/thongBao'
import { useVienChucStore } from '@/store/vienChucStore'
import { canCuMacDinh, coVuotKhung, dongCbql, NOI_NHAN_QD, taiQuyetDinh, taiTatCaQuyetDinh, type ThongTinQd } from '@/utils/quyetDinhCbql'
import { formatDate, vietHoaDauTu } from '@/utils/helpers'

const { Text } = Typography
const KY = { CT: ['CHỦ TỊCH'], PCT: ['KT. CHỦ TỊCH', 'PHÓ CHỦ TỊCH'] }

// Số quyết định, ngày, người ký nhớ theo từng thông báo trên máy này để lần sau mở lại không phải gõ
const khoaNho = (tb: ThongBaoKetQua) => `qd-cbql::${tb.id}@${tb.banHanhLuc ?? ''}`
interface DaNho { so: Record<string, string>; ngay?: string; kieuKy: keyof typeof KY; nguoiKy: string; canCu?: string; canCuVk?: string }

/**
 * Soạn quyết định của Chủ tịch UBND phường cho cán bộ quản lý (Hiệu trưởng, Phó Hiệu trưởng) trong thông báo đã ban hành:
 * mỗi người một quyết định theo mẫu, căn cứ điền sẵn (sửa được), tải từng file hoặc cả gói .zip.
 */
export default function QuyetDinhCbqlModal({ tb, onClose }: { tb: ThongBaoKetQua; onClose: () => void }) {
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const ds = useMemo(() => dongCbql(tb), [tb])
  const nho = useMemo<DaNho | undefined>(() => { try { return JSON.parse(localStorage.getItem(khoaNho(tb)) ?? 'null') ?? undefined } catch { return undefined } }, [tb])
  const [so, setSo] = useState<Record<string, string>>(nho?.so ?? {})
  const [ngay, setNgay] = useState<string | undefined>(nho?.ngay)
  const [kieuKy, setKieuKy] = useState<keyof typeof KY>(nho?.kieuKy ?? 'CT')
  const [nguoiKy, setNguoiKy] = useState(nho?.nguoiKy ?? tb.nguoiKy ?? '')
  // Căn cứ: mặc định theo loại và ngày ký (đổi ngày thì căn cứ phân cấp của thành phố đổi theo) - sửa tay thì giữ bản sửa
  const macDinh = canCuMacDinh(tb, ngay).join('\n')
  const [canCu, setCanCu] = useState<string | undefined>(nho?.canCu)
  // Thông báo nâng lương thường xuyên có người hưởng phụ cấp thâm niên vượt khung: căn cứ riêng (TT 04/2005 thay TT 08/2013)
  const coVk = coVuotKhung(tb)
  const macDinhVk = canCuMacDinh(tb, ngay, true).join('\n')
  const [canCuVk, setCanCuVk] = useState<string | undefined>(nho?.canCuVk)
  useEffect(() => {
    localStorage.setItem(khoaNho(tb), JSON.stringify({ so, ngay, kieuKy, nguoiKy, canCu, canCuVk } satisfies DaNho))
  }, [tb, so, ngay, kieuKy, nguoiKy, canCu, canCuVk])

  const tt: ThongTinQd = {
    so, ngay, ky: KY[kieuKy], nguoiKy, canCu: (canCu ?? macDinh).split('\n'), noiNhan: NOI_NHAN_QD,
    canCuVuotKhung: coVk ? (canCuVk ?? macDinhVk).split('\n') : undefined,
  }
  const gioiTinh = (d: DongThongBao) => vienChucs.find((v) => v.id === d.vienChucId)?.gioiTinh
  const noiDung = (d: DongThongBao) => {
    if (tb.loai === 'PCTN_NANG') return `PCTN ${d.pctnCu ?? 0}% → ${d.pctnMoi ?? 0}% từ ${formatDate(d.mocMoi ?? '')}`
    if (tb.loai === 'PCTN_LAN_DAU') return `PCTN lần đầu ${d.pctnMoi ?? ''}% (${(d.quaTrinh ?? []).map((q) => `${q.tyLe}% từ ${formatDate(q.thoiGianHuong)}`).join('; ')})`
    if (d.laVuotKhung) return `Vượt khung ${d.tnvkCuPct ?? 0}% → ${d.tnvkMoiPct}% từ ${formatDate(d.mocMoi ?? '')}`
    return `Bậc ${d.bacCu} (${d.heSoCu}) → bậc ${d.bacMoi} (${d.heSoMoi}) từ ${formatDate(d.mocMoi ?? '')}${d.soThangTruocHan ? ` - trước hạn ${d.soThangTruocHan} tháng` : ''}`
  }

  return (
    <Modal open width={980} title={`Soạn quyết định cho cán bộ quản lý - ${LOAI_THONG_BAO_KQ[tb.loai].tenNgan} ${tenKy(tb.ky, tb.nam)}`} onCancel={onClose} footer={[
      <Button key="d" onClick={onClose}>Đóng</Button>,
      <Button key="z" type="primary" icon={<DownloadOutlined />} disabled={!ds.length} onClick={() => taiTatCaQuyetDinh(tb, ds.map((d) => ({ d, gioiTinh: gioiTinh(d) })), tt)}>Tải tất cả ({ds.length} quyết định, .zip)</Button>,
    ]}>
      <Alert type="info" showIcon style={{ marginBottom: 12 }}
        title={`Dữ liệu trộn từ danh sách kèm Thông báo số ${tb.soThongBao}/TB-UBND ngày ${formatDate(tb.ngayThongBao)} (đã ban hành): Hiệu trưởng, Phó Hiệu trưởng - UBND phường ra quyết định.`} />
      <Row gutter={[12, 8]} style={{ marginBottom: 8 }}>
        <Col xs={24} sm={6}><Text type="secondary" style={{ fontSize: 13 }}>Ngày ký</Text><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} placeholder="Để trống" value={ngay ? dayjs(ngay) : null} onChange={(v) => setNgay(v?.format('YYYY-MM-DD'))} /></Col>
        <Col xs={24} sm={8}><Text type="secondary" style={{ fontSize: 13 }}>Thẩm quyền ký</Text><Select style={{ width: '100%' }} value={kieuKy} onChange={setKieuKy} options={[{ value: 'CT', label: 'CHỦ TỊCH' }, { value: 'PCT', label: 'KT. CHỦ TỊCH - PHÓ CHỦ TỊCH' }]} /></Col>
        <Col xs={24} sm={10}><Text type="secondary" style={{ fontSize: 13 }}>Người ký</Text><Input value={nguoiKy} onChange={(e) => setNguoiKy(e.target.value)} placeholder="Họ và tên người ký" /></Col>
        <Col span={24}>
          <Space style={{ width: '100%', justifyContent: 'space-between' }}>
            <Text type="secondary" style={{ fontSize: 13 }}>{coVk ? 'Căn cứ quyết định nâng bậc lương' : 'Căn cứ'} (mỗi dòng một căn cứ)</Text>
            {canCu != null && canCu !== macDinh && <Button size="small" type="link" onClick={() => setCanCu(undefined)}>Dùng căn cứ mặc định</Button>}
          </Space>
          <Input.TextArea autoSize={{ minRows: 4, maxRows: 10 }} value={canCu ?? macDinh} onChange={(e) => setCanCu(e.target.value)} style={{ fontSize: 13 }} />
        </Col>
        {coVk && (
          <Col span={24}>
            <Space style={{ width: '100%', justifyContent: 'space-between' }}>
              <Text type="secondary" style={{ fontSize: 13 }}>Căn cứ quyết định phụ cấp thâm niên vượt khung (mỗi dòng một căn cứ)</Text>
              {canCuVk != null && canCuVk !== macDinhVk && <Button size="small" type="link" onClick={() => setCanCuVk(undefined)}>Dùng căn cứ mặc định</Button>}
            </Space>
            <Input.TextArea autoSize={{ minRows: 4, maxRows: 10 }} value={canCuVk ?? macDinhVk} onChange={(e) => setCanCuVk(e.target.value)} style={{ fontSize: 13 }} />
          </Col>
        )}
      </Row>
      <Table<DongThongBao>
        size="small" bordered pagination={false} rowKey="key" dataSource={ds}
        locale={{ emptyText: 'Thông báo này không có Hiệu trưởng, Phó Hiệu trưởng' }}
        columns={[
          { title: 'TT', key: 'tt', width: 44, align: 'center', render: (_, __, i) => i + 1 },
          { title: 'Họ và tên', key: 'ten', width: 190, render: (_, d) => <div><b>{vietHoaDauTu(d.hoTen)}</b><div style={{ fontSize: 12.5 }}>{d.chucVu} - {d.donViNgan}</div></div> },
          { title: 'Nội dung', key: 'nd', render: (_, d) => <span style={{ fontSize: 13 }}>{noiDung(d)}</span> },
          { title: 'Số quyết định', key: 'so', width: 130, render: (_, d) => <Input size="small" value={so[d.key]} onChange={(e) => setSo((x) => ({ ...x, [d.key]: e.target.value }))} placeholder="VD 1495" suffix={<Text type="secondary" style={{ fontSize: 12 }}>/QĐ</Text>} /> },
          { title: '', key: 'tai', width: 110, render: (_, d) => <Button size="small" icon={<FileWordOutlined />} onClick={() => taiQuyetDinh(tb, d, gioiTinh(d), tt)}>Tải Word</Button> },
        ]}
      />
    </Modal>
  )
}
