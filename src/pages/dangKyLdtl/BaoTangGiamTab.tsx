import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Alert, App, Button, Card, DatePicker, Descriptions, Empty, Input, InputNumber, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  ArrowLeftOutlined, CheckOutlined, DeleteOutlined, FileExcelOutlined, PlusOutlined, RollbackOutlined, SaveOutlined, SendOutlined, SyncOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useDangKyLdtlStore } from '@/store/dangKyLdtlStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useLuongStore } from '@/store/luongStore'
import type { KyDangKy, LichSuDangKy } from '@/types/dangKyLdtl'
import { TEN_KY_DANG_KY, TRANG_THAI_DANG_KY, khoangKyDangKy } from '@/types/dangKyLdtl'
import type { BaoTangGiamLdtl, DongBaoTangGiam, LoaiBaoTangGiam } from '@/types/baoTangGiam'
import { TEN_LOAI_BAO, idBaoTangGiam } from '@/types/baoTangGiam'
import { isDangCongTac } from '@/types/vienChuc'
import {
  dongTuHoSo, goiYBao, heSoKhac, laTien, soThangDenHetKy, tongHeSo1Thang, tongHeSoBao, tongTien1Thang, tongTienBao, xuatExcelBaoTangGiam,
} from '@/utils/baoTangGiam'
import { laNguoiLap, laPheDuyet, laThamDinh, laThuTruong } from '@/utils/dangKyLdtlQuyTrinh'
import type { QuyenDangKy } from '@/utils/dangKyLdtlQuyTrinh'
import { soSanhTruong } from '@/utils/dinhMuc'
import { formatDate, vietHoaDauTu } from '@/utils/helpers'
import { BANG_CHUAN, cotChu, cotGiua } from '@/utils/cotBang'

const { Text, Title } = Typography
const d3 = (n?: number) => (n ? Number(n.toFixed(3)).toLocaleString('vi-VN', { maximumFractionDigits: 3 }) : '')
const tien = (n?: number) => (n ? n.toLocaleString('vi-VN') : '')
const CHUC_VU_THU_TRUONG: Record<string, string> = { HT: 'HIỆU TRƯỞNG', GD: 'GIÁM ĐỐC', TRP: 'TRƯỞNG PHÒNG', CVP: 'CHÁNH VĂN PHÒNG' }

/** Báo tăng, giảm lao động tiền lương: kế toán chọn năm, kỳ, loại; chọn người - lương, phụ cấp lấy từ hồ sơ */
export default function BaoTangGiamTab() {
  const { message } = App.useApp()
  const [params, setParams] = useSearchParams()
  const { currentUser, scopeDonViId, hasPermission } = useAuth()
  const { trongPhamVi, donVisPhamVi } = usePhamVi()
  const baos = useDangKyLdtlStore((s) => s.baoTangGiams) ?? []
  const luuBao = useDangKyLdtlStore((s) => s.luuBao)
  const xoaBao = useDangKyLdtlStore((s) => s.xoaBao)
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const donVis = useDanhMucStore((s) => s.donVis)
  const truongPhongVhxh = useDanhMucStore((s) => s.truongPhongVhxh)

  const quyen: QuyenDangKy = {
    scopeDonViId,
    coLap: hasPermission('dangKyLdtl', 'write'),
    coThuTruong: hasPermission('dangKyLdtl', 'approve'),
    coThamDinh: hasPermission('dangKyLdtl', 'thamDinh'),
    coPheDuyet: hasPermission('dangKyLdtl', 'pheDuyet'),
    trongPhamVi,
  }
  const homNay = dayjs()
  const [nam, setNam] = useState(homNay.year())
  const [ky, setKy] = useState<KyDangKy>(homNay.month() < 6 ? 'H1' : 'H2')
  const [loai, setLoai] = useState<LoaiBaoTangGiam>('TANG')
  const [donViChon, setDonViChon] = useState<string | undefined>(scopeDonViId ?? undefined)
  const banMo = baos.find((b) => b.id === params.get('bao'))
  const tenDonVi = (id: string) => donVis.find((d) => d.id === id)?.ten ?? id
  const danhSach = useMemo(() => baos.filter((b) => trongPhamVi(b.donViId))
    .sort((a, b) => b.nam - a.nam || b.ky.localeCompare(a.ky) || a.loai.localeCompare(b.loai) || a.lan - b.lan), [baos, trongPhamVi])

  const lapMoi = () => {
    const dv = scopeDonViId ?? donViChon
    if (!dv) { message.warning('Chọn đơn vị'); return }
    const lan = baos.filter((b) => b.donViId === dv && b.nam === nam && b.ky === ky && b.loai === loai).reduce((m, b) => Math.max(m, b.lan), 0) + 1
    const id = idBaoTangGiam(dv, nam, ky, loai, lan)
    luuBao({ id, donViId: dv, nam, ky, loai, lan, trangThai: 'NHAP', dong: [], nguoiLapId: currentUser?.id, nguoiLap: currentUser?.fullName, lichSu: [] }, 'LAP')
    setParams({ tab: 'bao', bao: id })
  }

  if (banMo) {
    const ht = vienChucs.find((v) => v.active && isDangCongTac(v) && v.donViId === banMo.donViId && v.chucVu && CHUC_VU_THU_TRUONG[v.chucVu])
    return (
      <ChiTietBao
        key={banMo.id}
        ban={banMo}
        thongTin={{ tenDonVi: tenDonVi(banMo.donViId), thuTruong: ht ? vietHoaDauTu(`${ht.ho} ${ht.ten}`) : undefined, chucDanhThuTruong: (ht?.chucVu && CHUC_VU_THU_TRUONG[ht.chucVu]) || 'THỦ TRƯỞNG ĐƠN VỊ', truongPhong: truongPhongVhxh }}
        coLap={laNguoiLap(banMo, quyen)} coThuTruong={laThuTruong(banMo, quyen)} coThamDinh={laThamDinh(banMo, quyen)} coPheDuyet={laPheDuyet(banMo, quyen)}
        luu={luuBao}
        xoa={() => { xoaBao(banMo.id); setParams({ tab: 'bao' }) }}
        quayLai={() => setParams({ tab: 'bao' })}
      />
    )
  }
  const dv = scopeDonViId ?? donViChon
  return (
    <>
      <Text type="secondary">Báo tăng (người mới, chuyển đến, hợp đồng bổ sung) hoặc báo giảm (chuyển đi, nghỉ hưu, thôi việc) trong kỳ. Lương, phụ cấp lấy theo hồ sơ; số tháng tính đến hết kỳ.</Text>
      <Space wrap style={{ margin: '12px 0 16px' }}>
        <InputNumber value={nam} onChange={(v) => setNam(v ?? homNay.year())} min={2020} max={2100} style={{ width: 100 }} aria-label="Năm" />
        <Select value={ky} onChange={setKy} style={{ width: 180 }} options={(['H1', 'H2'] as KyDangKy[]).map((k) => ({ value: k, label: TEN_KY_DANG_KY[k] }))} />
        <Select value={loai} onChange={setLoai} style={{ width: 130 }} options={(['TANG', 'GIAM'] as LoaiBaoTangGiam[]).map((k) => ({ value: k, label: TEN_LOAI_BAO[k] }))} />
        {!scopeDonViId && (
          <Select placeholder="Chọn đơn vị" style={{ width: 260 }} value={donViChon} onChange={setDonViChon} allowClear showSearch optionFilterProp="label"
            options={[...donVisPhamVi].sort(soSanhTruong).map((d) => ({ value: d.id, label: d.ten }))} />
        )}
        {quyen.coLap && <Button type="primary" icon={<PlusOutlined />} onClick={lapMoi} disabled={!dv}>Lập {TEN_LOAI_BAO[loai].toLowerCase()}</Button>}
      </Space>
      <Table<BaoTangGiamLdtl>
        {...BANG_CHUAN}
        dataSource={danhSach}
        rowKey="id"
        locale={{ emptyText: <Empty description="Chưa có bản báo tăng, giảm nào" /> }}
        onRow={(b) => ({ onClick: () => setParams({ tab: 'bao', bao: b.id }), style: { cursor: 'pointer' } })}
        columns={[
          ...(scopeDonViId ? [] : [cotChu<BaoTangGiamLdtl>('Đơn vị', (b) => tenDonVi(b.donViId), 230)]),
          { title: 'Kỳ', key: 'ky', width: 190, render: (_, b) => `${TEN_KY_DANG_KY[b.ky]} ${b.nam}` },
          { title: 'Loại', key: 'loai', width: 130, render: (_, b) => <Tag color={b.loai === 'TANG' ? 'green' : 'volcano'}>{TEN_LOAI_BAO[b.loai]} lần {b.lan}</Tag> },
          cotGiua<BaoTangGiamLdtl>('Số người', 'n', 90, (b) => b.dong.length || '-'),
          { title: 'Tổng hệ số', key: 'hs', width: 120, align: 'right', render: (_, b) => d3(tongHeSoBao(b.dong)) },
          { title: 'Tổng tiền (đ)', key: 'tien', width: 140, align: 'right', render: (_, b) => tien(tongTienBao(b.dong)) },
          { title: 'Trạng thái', key: 'tt', width: 210, render: (_, b) => <Tag color={TRANG_THAI_DANG_KY[b.trangThai].mau}>{TRANG_THAI_DANG_KY[b.trangThai].ten}</Tag> },
          cotGiua<BaoTangGiamLdtl>('Cập nhật', 'cn', 105, (b) => formatDate(b.updatedAt)),
        ]}
      />
    </>
  )
}

function ChiTietBao(p: {
  ban: BaoTangGiamLdtl
  thongTin: { tenDonVi: string; thuTruong?: string; chucDanhThuTruong: string; truongPhong?: string }
  coLap: boolean; coThuTruong: boolean; coThamDinh: boolean; coPheDuyet: boolean
  luu: (b: BaoTangGiamLdtl, hanhDong?: LichSuDangKy['hanhDong'], ghiChu?: string) => BaoTangGiamLdtl
  xoa: () => void
  quayLai: () => void
}) {
  const { message, modal } = App.useApp()
  const tenNguoi = useAuth().currentUser?.fullName
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const heSos = useLuongStore((s) => s.heSoLuongs)
  const phuCaps = useLuongStore((s) => s.phuCapVienChucs)
  const loaiPhuCaps = useDanhMucStore((s) => s.loaiPhuCaps)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const [ban, setBan] = useState<BaoTangGiamLdtl>(p.ban)
  const [daDoi, setDaDoi] = useState(false)
  useEffect(() => { setBan(p.ban); setDaDoi(false) }, [p.ban.updatedAt])

  const tang = ban.loai === 'TANG'
  const chu = tang ? 'tăng' : 'giảm'
  const suaDuoc = p.coLap && (ban.trangThai === 'NHAP' || ban.trangThai === 'TRA_LAI')
  const { tu, den } = khoangKyDangKy(ban.nam, ban.ky)
  const hoSo = { heSos, phuCaps, loaiPhuCaps, chucDanhs }
  const doi = (dong: DongBaoTangGiam[]) => { setBan({ ...ban, dong }); setDaDoi(true) }
  const coNguoi = new Set(ban.dong.map((x) => x.vienChucId))
  const goiY = useMemo(() => goiYBao(ban.loai, vienChucs, ban.donViId, ban.nam, ban.ky).filter((g) => !coNguoi.has(g.vc.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vienChucs, ban.dong, ban.loai])
  // Chọn thêm: báo tăng chọn người đang công tác; báo giảm chọn được cả người đã chuyển đi, nghỉ hưu, thôi việc
  const chonThem = vienChucs.filter((v) => v.active && v.donViId === ban.donViId && !coNguoi.has(v.id) && (!tang || isDangCongTac(v)))
    .sort((a, b) => a.ten.localeCompare(b.ten, 'vi'))
  const them = (vcId: string, tuNgay?: string, lyDo?: string) => {
    const v = vienChucs.find((x) => x.id === vcId)
    if (!v) return
    doi([...ban.dong, { ...dongTuHoSo(v, hoSo, ban.nam, ban.ky, tuNgay), ...(lyDo ? { lyDo } : {}) }])
  }
  const sua = (vcId: string, patch: Partial<DongBaoTangGiam>) => doi(ban.dong.map((x) => (x.vienChucId === vcId ? { ...x, ...patch } : x)))
  const capNhatTuHoSo = () => {
    doi(ban.dong.map((x) => {
      const v = vienChucs.find((y) => y.id === x.vienChucId)
      return v ? { ...dongTuHoSo(v, hoSo, ban.nam, ban.ky, x.tuNgay), soThang: x.soThang, lyDo: x.lyDo, pcTrachNhiemTien: x.pcTrachNhiemTien } : x
    }))
    message.success('Đã cập nhật lương, phụ cấp theo hồ sơ - bấm Lưu để giữ')
  }
  const ghi = (hanhDong?: LichSuDangKy['hanhDong'], patch: Partial<BaoTangGiamLdtl> = {}, ghiChu?: string) => { p.luu({ ...ban, ...patch }, hanhDong, ghiChu); setDaDoi(false) }
  const nhapYKien = (tieuDe: string, batBuoc: boolean, xong: (y: string) => void) => {
    let y = ''
    modal.confirm({
      title: tieuDe, okText: 'Xác nhận', cancelText: 'Huỷ',
      content: <Input.TextArea rows={3} placeholder={batBuoc ? 'Lý do (bắt buộc)' : 'Ý kiến (nếu có)'} onChange={(e) => { y = e.target.value }} />,
      onOk: () => { if (batBuoc && !y.trim()) { message.warning('Nhập lý do'); return Promise.reject() } xong(y.trim()) },
    })
  }
  const loiTrinh = ban.dong.filter((x) => !x.tuNgay || x.soThang <= 0).map((x) => x.hoTen)
  const tongHs = tongHeSoBao(ban.dong)
  const tongTien = tongTienBao(ban.dong)
  const nutTraLai = (
    <Button danger icon={<RollbackOutlined />} onClick={() => nhapYKien('Trả lại cho đơn vị sửa', true, (y) => { ghi('TRA_LAI', { trangThai: 'TRA_LAI', yKienDuyet: `${tenNguoi ?? ''}: ${y}` }, y); message.success('Đã trả lại') })}>Trả lại</Button>
  )

  const cotNgay = {
    title: `Thời gian ${chu}`, key: 'tu', width: 140,
    render: (_: unknown, x: DongBaoTangGiam) => (suaDuoc
      ? <DatePicker size="small" format="DD/MM/YYYY" value={x.tuNgay ? dayjs(x.tuNgay) : null} status={!x.tuNgay ? 'error' : undefined}
          onChange={(d) => { const tuNgay = d?.format('YYYY-MM-DD'); sua(x.vienChucId, { tuNgay, soThang: soThangDenHetKy(tuNgay, ban.nam, ban.ky) }) }} />
      : formatDate(x.tuNgay)),
  }
  const cotThang = {
    title: `Số tháng ${chu}`, key: 'st', width: 90, align: 'center' as const,
    render: (_: unknown, x: DongBaoTangGiam) => (suaDuoc
      ? <InputNumber size="small" min={0} max={6} precision={0} value={x.soThang} style={{ width: 60 }} onChange={(v) => sua(x.vienChucId, { soThang: v ?? 0 })} />
      : x.soThang),
  }
  const cotLyDo = {
    title: 'Lý do', key: 'ld', width: 170,
    render: (_: unknown, x: DongBaoTangGiam) => (suaDuoc ? <Input size="small" value={x.lyDo} onChange={(e) => sua(x.vienChucId, { lyDo: e.target.value || undefined })} placeholder={tang ? 'VD: tuyển dụng' : 'VD: nghỉ hưu'} /> : x.lyDo),
  }
  const cotXoa = suaDuoc ? [{ title: '', key: 'x', width: 48, align: 'center' as const, render: (_: unknown, x: DongBaoTangGiam) => <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => doi(ban.dong.filter((y) => y.vienChucId !== x.vienChucId))} /> }] : []
  const cotTen = { title: 'Họ và tên', key: 'ten', width: 190, fixed: 'left' as const, render: (_: unknown, x: DongBaoTangGiam) => <div><b>{x.hoTen}</b><div><Text type="secondary" style={{ fontSize: 12.5 }}>{formatDate(x.ngaySinh)} · {x.chucVu}</Text></div></div> }

  const nguoiHs = ban.dong.filter((x) => !laTien(x))
  const nguoiTien = ban.dong.filter(laTien)
  const colsHs: ColumnsType<DongBaoTangGiam> = [
    cotTen, cotNgay,
    cotGiua<DongBaoTangGiam>('Mã CDNN', 'ma', 105, (x) => x.maCdnn),
    cotGiua<DongBaoTangGiam>('Bậc', 'bac', 55, (x) => x.bac ?? ''),
    { title: 'Hệ số', key: 'hs', width: 70, align: 'right', render: (_, x) => d3(x.heSo) },
    { title: 'PC chức vụ', key: 'cv', width: 80, align: 'right', render: (_, x) => d3(x.pcChucVu) },
    { title: 'PC thâm niên', key: 'tn', width: 90, align: 'right', render: (_, x) => <span title={`${x.tnnPct}%`}>{d3(x.tnnHs)}</span> },
    { title: 'PC ưu đãi', key: 'ud', width: 80, align: 'right', render: (_, x) => <span title={`${x.udPct}%`}>{d3(x.udHs)}</span> },
    { title: 'Hệ số khác', key: 'khac', width: 85, align: 'right', render: (_, x) => <span title="PC TNVK, chênh lệch bảo lưu, PC trách nhiệm, công vụ">{d3(heSoKhac(x))}</span> },
    { title: 'Tổng 1 tháng', key: 't1', width: 95, align: 'right', render: (_, x) => <b>{d3(tongHeSo1Thang(x))}</b> },
    cotThang,
    { title: `Tổng hệ số ${chu}`, key: 'tg', width: 105, align: 'right', render: (_, x) => <b>{d3(tongHeSo1Thang(x) * x.soThang)}</b> },
    cotLyDo, ...cotXoa,
  ]
  const colsTien: ColumnsType<DongBaoTangGiam> = [
    cotTen, cotNgay,
    { title: 'Mức lương (đ)', key: 'ml', width: 120, align: 'right', render: (_, x) => tien(x.mucLuongTien) },
    {
      title: 'PC trách nhiệm (đ)', key: 'pctn', width: 130, align: 'right',
      render: (_, x) => (suaDuoc ? <InputNumber size="small" min={0} step={1000} value={x.pcTrachNhiemTien ?? null} style={{ width: 115 }} formatter={(v) => (v ? Number(v).toLocaleString('vi-VN') : '')} parser={(v) => Number((v ?? '').replace(/\D/g, '')) as unknown as number} onChange={(v) => sua(x.vienChucId, { pcTrachNhiemTien: v || undefined })} /> : tien(x.pcTrachNhiemTien)),
    },
    { title: 'Tổng 1 tháng (đ)', key: 't1', width: 125, align: 'right', render: (_, x) => <b>{tien(tongTien1Thang(x))}</b> },
    cotThang,
    { title: `Tổng mức lương ${chu} (đ)`, key: 'tg', width: 150, align: 'right', render: (_, x) => <b>{tien(tongTien1Thang(x) * x.soThang)}</b> },
    cotLyDo, ...cotXoa,
  ]

  return (
    <Card>
      <Space style={{ marginBottom: 12 }}><Button icon={<ArrowLeftOutlined />} onClick={p.quayLai}>Quay lại</Button></Space>
      <Title level={4} style={{ marginTop: 0 }}>{TEN_LOAI_BAO[ban.loai]} lao động tiền lương lần {ban.lan} - {TEN_KY_DANG_KY[ban.ky]} {ban.nam}</Title>
      <Descriptions size="small" bordered column={{ xs: 1, md: 2 }} style={{ marginBottom: 12 }}>
        <Descriptions.Item label="Đơn vị">{p.thongTin.tenDonVi}</Descriptions.Item>
        <Descriptions.Item label="Trạng thái"><Tag color={TRANG_THAI_DANG_KY[ban.trangThai].mau}>{TRANG_THAI_DANG_KY[ban.trangThai].ten}</Tag></Descriptions.Item>
        <Descriptions.Item label="Kỳ">Từ {formatDate(tu)} đến {formatDate(den)}</Descriptions.Item>
        <Descriptions.Item label="Tổng">{ban.dong.length} người{tongHs ? ` · hệ số ${d3(tongHs)}` : ''}{tongTien ? ` · tiền mặt ${tien(tongTien)} đ` : ''}</Descriptions.Item>
      </Descriptions>
      {ban.trangThai === 'TRA_LAI' && ban.yKienDuyet && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={`Trả lại: ${ban.yKienDuyet}`} />}

      {suaDuoc && (
        <Card size="small" title={`Chọn người báo ${chu}`} style={{ marginBottom: 12 }}
          extra={<Select showSearch optionFilterProp="label" placeholder="Chọn thêm người khác của đơn vị" style={{ width: 300 }} value={null}
            onChange={(id: string) => them(id)} options={chonThem.map((v) => ({ value: v.id, label: `${v.ho} ${v.ten} - ${formatDate(v.ngaySinh)}` }))} />}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 8, fontSize: 13 }}>
            {tang ? 'Gợi ý: người đang công tác có ngày vào đơn vị trong kỳ.' : 'Gợi ý: người chuyển đi, thôi việc (theo ngày chuyển đi) hoặc đến ngày hưởng hưu trong kỳ.'}
          </Text>
          {goiY.length
            ? <Space wrap>{goiY.map((g) => <Button key={g.vc.id} size="small" icon={<PlusOutlined />} onClick={() => them(g.vc.id, g.tuNgay, g.lyDo)}>{g.vc.ho} {g.vc.ten} <Text type="secondary" style={{ fontSize: 12 }}>· {g.lyDo} {formatDate(g.tuNgay)}</Text></Button>)}</Space>
            : <Text type="secondary">Không có gợi ý</Text>}
        </Card>
      )}

      {nguoiHs.length > 0 && <>
        <Title level={5}>Hưởng lương theo hệ số ({nguoiHs.length} người) - tổng {d3(tongHs)}</Title>
        <Table<DongBaoTangGiam> {...BANG_CHUAN} rowKey="vienChucId" dataSource={nguoiHs} columns={colsHs} pagination={false} style={{ marginBottom: 12 }} />
      </>}
      {nguoiTien.length > 0 && <>
        <Title level={5}>Hưởng lương theo mức tiền ({nguoiTien.length} người) - tổng {tien(tongTien)} đ</Title>
        <Table<DongBaoTangGiam> {...BANG_CHUAN} rowKey="vienChucId" dataSource={nguoiTien} columns={colsTien} pagination={false} style={{ marginBottom: 12 }} />
      </>}
      {!ban.dong.length && <Empty description={`Chưa chọn người báo ${chu}`} style={{ margin: '24px 0' }} />}
      {suaDuoc && loiTrinh.length > 0 && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={`Chưa có thời gian ${chu} hoặc số tháng bằng 0: ${loiTrinh.join(', ')}`} />}

      <Space wrap>
        {suaDuoc && <Button icon={<SyncOutlined />} onClick={capNhatTuHoSo} disabled={!ban.dong.length}>Cập nhật lương từ hồ sơ</Button>}
        {suaDuoc && <Button icon={<SaveOutlined />} disabled={!daDoi} onClick={() => { ghi('LAP'); message.success('Đã lưu') }}>Lưu</Button>}
        {suaDuoc && (
          <Popconfirm title="Trình Thủ trưởng đơn vị duyệt?" okText="Trình" cancelText="Huỷ" disabled={!ban.dong.length || loiTrinh.length > 0}
            onConfirm={() => { ghi('TRINH', { trangThai: 'CHO_THU_TRUONG', ngayTrinh: new Date().toISOString(), yKienDuyet: undefined }); message.success('Đã trình Thủ trưởng đơn vị') }}>
            <Button type="primary" icon={<SendOutlined />} disabled={!ban.dong.length || loiTrinh.length > 0}>Trình Thủ trưởng duyệt</Button>
          </Popconfirm>
        )}
        {p.coThuTruong && ban.trangThai === 'CHO_THU_TRUONG' && <>
          <Button type="primary" icon={<CheckOutlined />} onClick={() => nhapYKien('Duyệt, chuyển Phòng Văn hóa - Xã hội thẩm định', false, (y) => { ghi('THU_TRUONG_DUYET', { trangThai: 'CHO_THAM_DINH', ngayThuTruongDuyet: new Date().toISOString(), nguoiThuTruongDuyet: tenNguoi }, y); message.success('Đã duyệt') })}>Duyệt - chuyển VH-XH</Button>
          {nutTraLai}
        </>}
        {p.coThamDinh && ban.trangThai === 'CHO_THAM_DINH' && <>
          <Button type="primary" icon={<CheckOutlined />} onClick={() => nhapYKien('Thẩm định: đồng ý, trình Lãnh đạo Phòng phê duyệt', false, (y) => { ghi('THAM_DINH', { trangThai: 'CHO_PHE_DUYET', ngayThamDinh: new Date().toISOString(), nguoiThamDinh: tenNguoi, yKienThamDinh: y || undefined }, y); message.success('Đã trình Lãnh đạo Phòng') })}>Đồng ý - trình Lãnh đạo Phòng</Button>
          {nutTraLai}
        </>}
        {p.coPheDuyet && ban.trangThai === 'CHO_PHE_DUYET' && <>
          <Button type="primary" icon={<CheckOutlined />} onClick={() => nhapYKien(`Phê duyệt ${TEN_LOAI_BAO[ban.loai].toLowerCase()} lao động tiền lương`, false, (y) => { ghi('DUYET', { trangThai: 'DA_DUYET', ngayDuyet: new Date().toISOString(), nguoiDuyet: p.thongTin.truongPhong || tenNguoi, yKienDuyet: y || undefined }, y); message.success('Đã phê duyệt') })}>Phê duyệt</Button>
          {nutTraLai}
        </>}
        {p.coPheDuyet && ban.trangThai === 'DA_DUYET' && (
          <Popconfirm title="Mở lại để đơn vị sửa?" okText="Mở lại" cancelText="Huỷ" onConfirm={() => ghi('MO_LAI', { trangThai: 'TRA_LAI', ngayDuyet: undefined, yKienDuyet: 'Mở lại để sửa' })}>
            <Button icon={<RollbackOutlined />}>Mở lại để sửa</Button>
          </Popconfirm>
        )}
        <Button icon={<FileExcelOutlined />} disabled={!ban.dong.length} onClick={() => xuatExcelBaoTangGiam(ban, p.thongTin)}>Xuất Excel theo mẫu</Button>
        {p.coLap && ban.trangThai === 'NHAP' && (
          <Popconfirm title="Xoá bản nháp này?" okText="Xoá" okButtonProps={{ danger: true }} cancelText="Huỷ" onConfirm={p.xoa}>
            <Button danger icon={<DeleteOutlined />}>Xoá bản nháp</Button>
          </Popconfirm>
        )}
      </Space>
    </Card>
  )
}
