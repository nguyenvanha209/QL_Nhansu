import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Alert, App, Button, Card, DatePicker, Descriptions, Empty, Input, InputNumber, Modal, Popconfirm, Select, Space, Table, Tabs, Tag, Tooltip, Typography,
} from 'antd'
import { ArrowLeftOutlined, CheckOutlined, FileExcelOutlined, RollbackOutlined, SendOutlined, SyncOutlined, DeleteOutlined, SaveOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useTruyLinhStore } from '@/store/truyLinhStore'
import { useDeXuatStore } from '@/store/deXuatStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useLuongStore } from '@/store/luongStore'
import type { BangTruyLinh, DongTruyLinhLuong, DongTruyLinhPctn, KyTruyLinh, ThanhPhanLuong } from '@/types/truyLinh'
import { idBangTruyLinh, khoangKy, TEN_KY_TRUY_LINH, TRANG_THAI_TRUY_LINH } from '@/types/truyLinh'
import { isDangCongTac } from '@/types/vienChuc'
import {
  lapDongTruyLinh, tinhHeSo, chenhLechLuong, truyLinhLuong, chenhLechPctn, truyLinhPctn, tongBang, soThangTruyLinh, xuatExcelTruyLinh, docHeSo,
  khoaDongPctn, sapXepPctn, soNguoiPctn,
} from '@/utils/truyLinh'
import { soSanhTruong } from '@/utils/dinhMuc'
import { formatDate, vietHoaDauTu } from '@/utils/helpers'

const { Text, Title } = Typography

const d3 = (n?: number) => (n ? Number(n.toFixed(3)).toLocaleString('vi-VN', { maximumFractionDigits: 3 }) : '')
const pct = (n?: number) => (n ? `${n}%` : '')
const thangNam = (d?: string) => formatDate(d)
const r3 = (n: number) => Math.round(n * 1000) / 1000
const CHUC_VU_THU_TRUONG = ['HT', 'GD', 'TRP', 'CVP']

/**
 * Truy lĩnh nâng lương thường xuyên, nâng phụ cấp thâm niên nhà giáo theo kỳ 6 tháng.
 * Trường lập từ các phiếu đã phê duyệt (số tháng truy lĩnh tính đến ngày cuối kỳ, sửa được), trình Trưởng phòng
 * VHXH duyệt (xác nhận của UBND phường); xuất Excel đúng mẫu danh sách truy lĩnh.
 */
export default function TruyLinhPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { currentUser, scopeDonViId, hasPermission } = useAuth()
  const { trongPhamVi, donVisPhamVi } = usePhamVi()
  const bangs = useTruyLinhStore((s) => s.bangs)
  const luuBang = useTruyLinhStore((s) => s.luuBang)
  const xoaBang = useTruyLinhStore((s) => s.xoaBang)
  const deXuats = useDeXuatStore((s) => s.deXuats)
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const donVis = useDanhMucStore((s) => s.donVis)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const bacLuongs = useDanhMucStore((s) => s.bacLuongs)
  const loaiPhuCaps = useDanhMucStore((s) => s.loaiPhuCaps)
  const truongPhongVhxh = useDanhMucStore((s) => s.truongPhongVhxh)
  const setTruongPhongVhxh = useDanhMucStore((s) => s.setTruongPhongVhxh)
  const phuCaps = useLuongStore((s) => s.phuCapVienChucs)
  const heSoLuongs = useLuongStore((s) => s.heSoLuongs)

  // Lập, trình: quyền truyLinh write (cán bộ, thủ trưởng đơn vị). Duyệt: truyLinh approve (Lãnh đạo Phòng VHXH)
  const coLap = hasPermission('truyLinh', 'write')
  const coTrinh = coLap
  const coDuyet = hasPermission('truyLinh', 'approve')

  const homNay = dayjs()
  const [nam, setNam] = useState(homNay.year())
  const [ky, setKy] = useState<KyTruyLinh>(homNay.month() < 6 ? 'H1' : 'H2')
  const [donViChon, setDonViChon] = useState<string | undefined>(scopeDonViId ?? undefined)
  const idMo = params.get('id')
  const bangMo = bangs.find((b) => b.id === idMo)

  const tenDonVi = (id: string) => donVis.find((d) => d.id === id)?.ten ?? id
  const danhSach = useMemo(
    () => bangs.filter((b) => trongPhamVi(b.donViId))
      .sort((a, b) => b.nam - a.nam || b.ky.localeCompare(a.ky) || soSanhTruong(donVis.find((d) => d.id === a.donViId) ?? { loai: '', ten: '' }, donVis.find((d) => d.id === b.donViId) ?? { loai: '', ten: '' })),
    [bangs, trongPhamVi, donVis],
  )

  // Dòng đã nằm trong bảng truy lĩnh kỳ khác của đơn vị: không tính lại (phiếu duyệt muộn chỉ vào một kỳ)
  const daCoKyKhac = (donViId: string, idBang: string) => new Set(bangs
    .filter((b) => b.donViId === donViId && b.id !== idBang)
    .flatMap((b) => [...b.luong, ...b.pctn].map((x) => `${x.deXuatId}:${x.vienChucId}`)))
  const lapDong = (donViId: string, n: number, k: KyTruyLinh, tinhDen: string) => lapDongTruyLinh({
    donViId, nam: n, ky: k, tinhDen, deXuats, vienChucs, chucDanhs, bacLuongs, loaiPhuCaps, phuCaps, heSoLuongs,
    daCo: daCoKyKhac(donViId, idBangTruyLinh(donViId, n, k)),
  })

  const lapHoacMo = () => {
    const dv = scopeDonViId ?? donViChon
    if (!dv) { message.warning('Chọn đơn vị'); return }
    const id = idBangTruyLinh(dv, nam, ky)
    if (!bangs.some((b) => b.id === id)) {
      const tinhDen = khoangKy(nam, ky).den
      const dong = lapDong(dv, nam, ky, tinhDen)
      luuBang({
        id, donViId: dv, nam, ky, tinhDen, trangThai: 'NHAP', ...dong,
        nguoiLapId: currentUser?.id, nguoiLap: currentUser?.fullName, lichSu: [],
      }, 'LAP')
      message.success(`Đã lập bảng từ phiếu đã phê duyệt: ${dong.luong.length} người nâng lương, ${soNguoiPctn(dong.pctn)} người nâng PCTN`)
    }
    setParams({ id })
  }

  if (bangMo) {
    return (
      <ChiTietBang
        bang={bangMo}
        tenDonVi={tenDonVi(bangMo.donViId)}
        thuTruong={thuTruongDonVi(bangMo.donViId)}
        truongPhong={truongPhongVhxh}
        datTruongPhong={coDuyet || hasPermission('quyDinh', 'write') ? setTruongPhongVhxh : undefined}
        coLap={coLap && (!scopeDonViId || scopeDonViId === bangMo.donViId)}
        coTrinh={coTrinh && (!scopeDonViId || scopeDonViId === bangMo.donViId)}
        coDuyet={coDuyet && trongPhamVi(bangMo.donViId)}
        lapLai={(tinhDen) => lapDong(bangMo.donViId, bangMo.nam, bangMo.ky, tinhDen)}
        luu={(b, hd, gc) => luuBang(b, hd, gc)}
        xoa={() => { xoaBang(bangMo.id); setParams({}) }}
        quayLai={() => setParams({})}
        moPhieu={(id) => navigate(`/de-xuat/${id}`)}
      />
    )
  }

  function thuTruongDonVi(donViId: string): string | undefined {
    const ht = vienChucs.find((v) => v.active && isDangCongTac(v) && v.donViId === donViId && v.chucVu && CHUC_VU_THU_TRUONG.includes(v.chucVu))
    return ht ? vietHoaDauTu(`${ht.ho} ${ht.ten}`) : donVis.find((d) => d.id === donViId)?.hieuTruong
  }

  return (
    <Card>
      <Title level={4} style={{ marginTop: 0 }}>Truy lĩnh nâng lương, phụ cấp thâm niên</Title>
      <Text type="secondary">
        Lập từ các phiếu nâng lương, nâng phụ cấp thâm niên đã phê duyệt trong kỳ; trình Trưởng phòng Văn hóa - Xã hội duyệt.
      </Text>
      <Space wrap style={{ margin: '16px 0' }}>
        <InputNumber value={nam} onChange={(v) => setNam(v ?? homNay.year())} min={2020} max={2100} style={{ width: 100 }} />
        <Select value={ky} onChange={setKy} style={{ width: 180 }} options={(['H1', 'H2'] as KyTruyLinh[]).map((k) => ({ value: k, label: TEN_KY_TRUY_LINH[k] }))} />
        {!scopeDonViId && (
          <Select placeholder="Chọn đơn vị" style={{ width: 260 }} value={donViChon} onChange={setDonViChon} allowClear showSearch optionFilterProp="label"
            options={[...donVisPhamVi].sort(soSanhTruong).map((d) => ({ value: d.id, label: d.ten }))} />
        )}
        {(coLap || coDuyet) && (
          <Button type="primary" icon={<PlusOutlined />} onClick={lapHoacMo}>
            {bangs.some((b) => b.id === idBangTruyLinh(scopeDonViId ?? donViChon ?? '', nam, ky)) ? 'Mở bảng truy lĩnh' : 'Lập bảng truy lĩnh'}
          </Button>
        )}
      </Space>
      <Table<BangTruyLinh>
        dataSource={danhSach}
        rowKey="id"
        size="small"
        pagination={{ pageSize: 20 }}
        locale={{ emptyText: <Empty description="Chưa có bảng truy lĩnh nào" /> }}
        onRow={(b) => ({ onClick: () => setParams({ id: b.id }), style: { cursor: 'pointer' } })}
        columns={[
          ...(scopeDonViId ? [] : [{ title: 'Đơn vị', key: 'dv', render: (_: unknown, b: BangTruyLinh) => tenDonVi(b.donViId) }]),
          { title: 'Kỳ', key: 'ky', width: 190, render: (_, b) => `${TEN_KY_TRUY_LINH[b.ky]} ${b.nam}` },
          { title: 'Nâng lương', key: 'nl', width: 110, align: 'center', render: (_, b) => b.luong.length || '-' },
          { title: 'Nâng PCTN', key: 'tn', width: 110, align: 'center', render: (_, b) => soNguoiPctn(b.pctn) || '-' },
          { title: 'Tổng hệ số truy lĩnh', key: 'tong', width: 160, align: 'right', render: (_, b) => <b>{d3(tongBang(b).tong) || '0'}</b> },
          { title: 'Trạng thái', key: 'tt', width: 200, render: (_, b) => <Tag color={TRANG_THAI_TRUY_LINH[b.trangThai].mau}>{TRANG_THAI_TRUY_LINH[b.trangThai].ten}</Tag> },
          { title: 'Cập nhật', key: 'cn', width: 120, render: (_, b) => formatDate(b.updatedAt) },
        ]}
      />
    </Card>
  )
}

// ───────────────────────────── Chi tiết một bảng ─────────────────────────────

function ChiTietBang(p: {
  bang: BangTruyLinh
  tenDonVi: string
  thuTruong?: string
  truongPhong: string
  datTruongPhong?: (v: string) => void
  coLap: boolean
  coTrinh: boolean
  coDuyet: boolean
  lapLai: (tinhDen: string) => { luong: DongTruyLinhLuong[]; pctn: DongTruyLinhPctn[] }
  luu: (b: BangTruyLinh, hanhDong?: 'LAP' | 'TRINH' | 'DUYET' | 'TRA_LAI' | 'MO_LAI', ghiChu?: string) => BangTruyLinh
  xoa: () => void
  quayLai: () => void
  moPhieu: (id: string) => void
}) {
  const { message, modal } = App.useApp()
  const { bang } = p
  // Số tháng truy lĩnh không nhập tay: luôn tính từ mốc hưởng theo quy tắc ngày 15, đến "tính đến" (hoặc hết tháng nghỉ hưu).
  // Bảng đã duyệt giữ nguyên số đã duyệt; bảng chưa duyệt tự tính lại, lưu / trình / duyệt sẽ ghi số đúng.
  const thangDung = (x: DongTruyLinhLuong | DongTruyLinhPctn, tinhDen: string) => soThangTruyLinh(x.thoiGianHuong, x.huongDen && x.huongDen < tinhDen ? x.huongDen : tinhDen)
  const chuan = (b: BangTruyLinh): BangTruyLinh => (b.trangThai === 'DA_DUYET' ? b : {
    ...b,
    luong: b.luong.map((x) => ({ ...x, soThang: thangDung(x, b.tinhDen) })),
    pctn: b.pctn.map((x) => ({ ...x, soThang: thangDung(x, b.tinhDen) })),
  })
  const khacSoCu = (b: BangTruyLinh) => [...b.luong, ...b.pctn].some((x) => x.soThang !== thangDung(x, b.tinhDen))
  const [ban, setBan] = useState<BangTruyLinh>(() => chuan(bang))
  const [daDoi, setDaDoi] = useState(false)
  // Bảng chưa duyệt lập trước quy tắc ngày 15: hiện số mới ngay, bật nút Lưu để đơn vị ghi lại
  useEffect(() => { setBan(chuan(bang)); setDaDoi(bang.trangThai !== 'DA_DUYET' && khacSoCu(bang)) }, [bang.updatedAt, bang.id])

  const suaDuoc = p.coLap && (ban.trangThai === 'NHAP' || ban.trangThai === 'TRA_LAI')
  // Phiếu đã phê duyệt sau khi lập bảng mà chưa có trong bảng (VD lập bảng trước, duyệt phiếu thâm niên sau)
  const phieuMoi = useMemo(() => {
    if (ban.trangThai === 'DA_DUYET') return { luong: [] as DongTruyLinhLuong[], pctn: [] as DongTruyLinhPctn[] }
    const moi = p.lapLai(ban.tinhDen)
    const co = new Set([...ban.luong, ...ban.pctn].map((x) => `${x.deXuatId}:${x.vienChucId}`))
    return { luong: moi.luong.filter((x) => !co.has(`${x.deXuatId}:${x.vienChucId}`)), pctn: moi.pctn.filter((x) => !co.has(`${x.deXuatId}:${x.vienChucId}`)) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ban.luong, ban.pctn, ban.tinhDen, ban.trangThai, p.lapLai])
  const soPhieuMoi = phieuMoi.luong.length + phieuMoi.pctn.length
  const doi = (b: BangTruyLinh) => { setBan(chuan(b)); setDaDoi(true) }
  const tong = tongBang(ban)

  const datTinhDen = (d: string) => doi({ ...ban, tinhDen: d })

  // Bảng đã duyệt theo cách tính cũ: chỉ báo, không tự đổi số đã duyệt
  const lechDaDuyet = ban.trangThai === 'DA_DUYET' ? [...ban.luong, ...ban.pctn].filter((x) => x.soThang !== thangDung(x, ban.tinhDen)) : []

  const capNhatTuPhieu = () => {
    const moi = p.lapLai(ban.tinhDen)
    // Giữ ghi chú, thâm niên, số tháng đã sửa tay của người vẫn còn trong danh sách
    const giuLuong = new Map(ban.luong.map((x) => [`${x.deXuatId}:${x.vienChucId}`, x]))
    const giuPctn = new Map(ban.pctn.map((x) => [khoaDongPctn(x), x]))
    doi({
      ...ban,
      luong: moi.luong.map((x) => { const c = giuLuong.get(`${x.deXuatId}:${x.vienChucId}`); return c ? { ...x, ghiChu: c.ghiChu } : x }),
      pctn: moi.pctn.map((x) => { const c = giuPctn.get(khoaDongPctn(x)); return c ? { ...x, ghiChu: c.ghiChu, thamNien: c.thamNien ?? x.thamNien } : x }),
    })
    message.success(`Đã cập nhật từ phiếu đã phê duyệt: ${moi.luong.length} người nâng lương, ${soNguoiPctn(moi.pctn)} người nâng PCTN - bấm Lưu để giữ`)
  }

  const luu = (hanhDong?: 'LAP' | 'TRINH' | 'DUYET' | 'TRA_LAI' | 'MO_LAI', patch: Partial<BangTruyLinh> = {}, ghiChu?: string) => {
    p.luu({ ...ban, ...patch }, hanhDong, ghiChu)
    setDaDoi(false)
  }

  // Bảng đang chờ duyệt mà có phiếu mới phê duyệt (VD phiếu thâm niên duyệt sau khi trình bảng):
  // Trưởng phòng / Admin bổ sung thẳng vào bảng rồi duyệt; đơn vị rút về để tự cập nhật
  const sx = <T extends { thoiGianHuong: string; hoTen: string }>(a: T, b: T) => a.thoiGianHuong.localeCompare(b.thoiGianHuong) || a.hoTen.localeCompare(b.hoTen, 'vi')
  const boSungPhieuMoi = () => {
    const b = chuan({ ...ban, luong: [...ban.luong, ...phieuMoi.luong].sort(sx), pctn: sapXepPctn([...ban.pctn, ...phieuMoi.pctn]) })
    const gc = `Bổ sung từ phiếu mới phê duyệt: ${phieuMoi.luong.length ? `${phieuMoi.luong.length} người nâng lương` : ''}${phieuMoi.luong.length && phieuMoi.pctn.length ? ', ' : ''}${phieuMoi.pctn.length ? `${soNguoiPctn(phieuMoi.pctn)} người nâng PCTN` : ''}`
    p.luu(b, 'LAP', gc)
    setDaDoi(false)
    message.success(`${gc} - kiểm tra rồi bấm Duyệt`)
  }

  const nhapYKien = (tieuDe: string, batBuoc: boolean, xong: (y: string) => void) => {
    let y = ''
    modal.confirm({
      title: tieuDe,
      content: <Input.TextArea rows={3} autoFocus placeholder={batBuoc ? 'Ghi rõ nội dung cần sửa' : 'Ý kiến (không bắt buộc)'} onChange={(e) => { y = e.target.value }} />,
      okText: 'Xác nhận',
      cancelText: 'Huỷ',
      onOk: () => {
        if (batBuoc && !y.trim()) { message.warning('Nhập lý do trả lại'); return Promise.reject() }
        xong(y.trim())
      },
    })
  }

  // Excel lấy đúng số liệu đang hiện trên màn hình (số tháng đã tính theo mốc)
  const xuat = () => xuatExcelTruyLinh(ban, { tenDonVi: p.tenDonVi, thuTruong: p.thuTruong, truongPhong: p.truongPhong })

  // ── Cột bảng ──
  const cotLuong = (ten: string, k: 'cu' | 'moi') => ({
    title: ten,
    children: [
      { title: 'Mã ngạch', key: `${k}ma`, width: 92, align: 'center' as const, render: (_: unknown, d: DongTruyLinhLuong) => d[k].maNgach },
      { title: 'Bậc', key: `${k}bac`, width: 46, align: 'center' as const, render: (_: unknown, d: DongTruyLinhLuong) => d[k].bac ?? '' },
      { title: 'Hệ số', key: `${k}hs`, width: 58, align: 'right' as const, render: (_: unknown, d: DongTruyLinhLuong) => d[k].heSo.toFixed(2) },
      { title: 'PCCV', key: `${k}cv`, width: 54, align: 'right' as const, render: (_: unknown, d: DongTruyLinhLuong) => d3(d[k].pcChucVu) },
      { title: 'PC TN', key: `${k}tn`, width: 54, align: 'right' as const, render: (_: unknown, d: DongTruyLinhLuong) => d3(d[k].pcTrachNhiem) },
      { title: 'TNVK', key: `${k}vk`, width: 82, align: 'right' as const, render: (_: unknown, d: DongTruyLinhLuong) => (d[k].vkPct ? <span>{pct(d[k].vkPct)} <Text type="secondary">({d3(tinhHeSo(d[k]).vkHs)})</Text></span> : '') },
      { title: 'TN nghề', key: `${k}tnn`, width: 92, align: 'right' as const, render: (_: unknown, d: DongTruyLinhLuong) => (d[k].tnnPct ? <span>{pct(d[k].tnnPct)} <Text type="secondary">({d3(tinhHeSo(d[k]).tnnHs)})</Text></span> : '') },
      { title: 'Ưu đãi', key: `${k}ud`, width: 60, align: 'right' as const, render: (_: unknown, d: DongTruyLinhLuong) => d3(tinhHeSo(d[k]).udHs) },
      { title: 'Bảo lưu', key: `${k}bl`, width: 58, align: 'right' as const, render: (_: unknown, d: DongTruyLinhLuong) => d3(d[k].baoLuu) },
      { title: 'Tổng', key: `${k}tong`, width: 66, align: 'right' as const, render: (_: unknown, d: DongTruyLinhLuong) => <b>{d3(tinhHeSo(d[k]).tong)}</b> },
    ],
  })
  const suaDong = <T extends DongTruyLinhLuong | DongTruyLinhPctn>(loai: 'luong' | 'pctn', i: number, patch: Partial<T>) =>
    doi({ ...ban, [loai]: (ban[loai] as T[]).map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const cotSoThang = (_loai: 'luong' | 'pctn') => ({
    title: <Tooltip title="Tự tính từ mốc hưởng: mốc ngày 01-15 tính tròn tháng đó, từ ngày 16 tính từ tháng sau; đến ngày &quot;Tính đến&quot; (người nghỉ hưu: hết tháng nghỉ hưu)">Số tháng</Tooltip>,
    key: 'st', width: 78, align: 'center' as const,
    render: (_: unknown, d: DongTruyLinhLuong | DongTruyLinhPctn) => d.soThang,
  })
  const cotTen = (loai: 'luong' | 'pctn') => ({
    title: 'Họ và tên', key: 'ht', width: 190, fixed: 'left' as const,
    render: (_: unknown, d: DongTruyLinhLuong | DongTruyLinhPctn) => (
      <Space size={4} wrap>
        <span>{d.hoTen}</span>
        {loai === 'luong' && (d as DongTruyLinhLuong).loai === 'VUOT_KHUNG' && <Tag color="purple" style={{ marginInlineEnd: 0 }}>Vượt khung</Tag>}
        {loai === 'luong' && (d as DongTruyLinhLuong).loai === 'TRUOC_HAN' && <Tag color="gold" style={{ marginInlineEnd: 0 }}>Trước hạn</Tag>}
        <Tooltip title="Mở phiếu đã phê duyệt"><a onClick={() => p.moPhieu(d.deXuatId)} style={{ fontSize: 12 }}>{d.deXuatMa}</a></Tooltip>
      </Space>
    ),
  })
  const cotGhiChu = (loai: 'luong' | 'pctn') => ({
    title: 'Ghi chú', key: 'gc', width: 170,
    render: (_: unknown, d: DongTruyLinhLuong | DongTruyLinhPctn, i: number) => (suaDuoc
      ? <Input size="small" value={d.ghiChu} onChange={(e) => suaDong(loai, i, { ghiChu: e.target.value })} />
      : d.ghiChu),
  })

  const colsLuong = [
    { title: 'TT', key: 'tt', width: 42, align: 'center' as const, fixed: 'left' as const, render: (_: unknown, __: unknown, i: number) => i + 1 },
    cotTen('luong'),
    cotLuong('Lương đang hưởng', 'cu'),
    cotLuong('Lương mới', 'moi'),
    { title: 'Thời gian hưởng', key: 'tgh', width: 105, align: 'center' as const, render: (_: unknown, d: DongTruyLinhLuong) => thangNam(d.thoiGianHuong) },
    { title: 'Mốc xét lần sau', key: 'moc', width: 105, align: 'center' as const, render: (_: unknown, d: DongTruyLinhLuong) => thangNam(d.mocLanSau) },
    { title: 'HS chênh lệch', key: 'cl', width: 76, align: 'right' as const, render: (_: unknown, d: DongTruyLinhLuong) => d3(chenhLechLuong(d)) },
    cotSoThang('luong'),
    { title: 'Tổng HS truy lĩnh', key: 'tl', width: 90, align: 'right' as const, onCell: () => ({ style: { background: '#eef4fd' } }), render: (_: unknown, d: DongTruyLinhLuong) => <b>{d3(truyLinhLuong(d))}</b> },
    cotGhiChu('luong'),
  ]

  type Tn = Pick<ThanhPhanLuong, 'bac' | 'heSo' | 'vkPct' | 'pcChucVu' | 'tnnPct'>
  const cotTn = (ten: string, k: 'cu' | 'moi', moc: (d: DongTruyLinhPctn) => string | undefined, tenMoc: string) => ({
    title: ten,
    children: [
      { title: 'Bậc', key: `${k}bac`, width: 46, align: 'center' as const, render: (_: unknown, d: DongTruyLinhPctn) => d[k].bac ?? '' },
      { title: 'Hệ số', key: `${k}hs`, width: 58, align: 'right' as const, render: (_: unknown, d: DongTruyLinhPctn) => d[k].heSo.toFixed(2) },
      { title: 'TNVK', key: `${k}vk`, width: 82, align: 'right' as const, render: (_: unknown, d: DongTruyLinhPctn) => (d[k].vkPct ? <span>{pct(d[k].vkPct)} <Text type="secondary">({d3(tinhHeSo(d[k] as Tn).vkHs)})</Text></span> : '') },
      { title: 'PCCV', key: `${k}cv`, width: 54, align: 'right' as const, render: (_: unknown, d: DongTruyLinhPctn) => d3(d[k].pcChucVu) },
      { title: 'PC thâm niên', key: `${k}tn`, width: 96, align: 'right' as const, render: (_: unknown, d: DongTruyLinhPctn) => (d[k].tnnPct ? <span>{pct(d[k].tnnPct)} <Text type="secondary">({d3(tinhHeSo(d[k] as Tn).tnnHs)})</Text></span> : '') },
      { title: 'Tổng', key: `${k}tong`, width: 66, align: 'right' as const, render: (_: unknown, d: DongTruyLinhPctn) => <b>{d3(tinhHeSo(d[k] as Tn).tongTn)}</b> },
      { title: tenMoc, key: `${k}moc`, width: 105, align: 'center' as const, render: (_: unknown, d: DongTruyLinhPctn) => thangNam(moc(d)) },
    ],
  })
  // Người nâng thâm niên trước khi lên lương có hai dòng cùng TT
  const sttPctn = (i: number) => ban.pctn.slice(0, i + 1).filter((x) => x.doan !== 2).length
  const colsPctn = [
    { title: 'TT', key: 'tt', width: 42, align: 'center' as const, fixed: 'left' as const, render: (_: unknown, __: unknown, i: number) => sttPctn(i) },
    cotTen('pctn'),
    { title: 'Ngày sinh', key: 'ns', width: 92, align: 'center' as const, render: (_: unknown, d: DongTruyLinhPctn) => <span>{formatDate(d.ngaySinh)} <Text type="secondary" style={{ fontSize: 12 }}>{d.gioiTinh === 'NAM' ? 'Nam' : 'Nữ'}</Text></span> },
    {
      title: <Tooltip title={`Số năm giảng dạy có đóng BHXH đến ${formatDate(ban.tinhDen)}`}>Thâm niên GD</Tooltip>,
      key: 'tng', width: 92, align: 'center' as const,
      render: (_: unknown, d: DongTruyLinhPctn, i: number) => (suaDuoc
        ? <Input size="small" value={d.thamNien} placeholder="VD 24n1th" onChange={(e) => suaDong<DongTruyLinhPctn>('pctn', i, { thamNien: e.target.value })} />
        : d.thamNien),
    },
    { title: 'Mã CDNN', key: 'ma', width: 92, align: 'center' as const, render: (_: unknown, d: DongTruyLinhPctn) => d.maNgach },
    cotTn('Lương đã hưởng', 'cu', (d) => d.mocCu, 'Mốc hưởng'),
    cotTn('Lương được nâng', 'moi', (d) => d.mocLanSau, 'Mốc lần sau'),
    { title: 'Thời gian hưởng', key: 'tgh', width: 105, align: 'center' as const, render: (_: unknown, d: DongTruyLinhPctn) => thangNam(d.thoiGianHuong) },
    { title: 'HS chênh lệch', key: 'cl', width: 76, align: 'right' as const, render: (_: unknown, d: DongTruyLinhPctn) => d3(chenhLechPctn(d)) },
    cotSoThang('pctn'),
    { title: 'Tổng HS truy lĩnh', key: 'tl', width: 90, align: 'right' as const, onCell: () => ({ style: { background: '#eef4fd' } }), render: (_: unknown, d: DongTruyLinhPctn) => <b>{d3(truyLinhPctn(d))}</b> },
    cotGhiChu('pctn'),
  ]

  // Dòng cộng chân bảng: tổng từng cột hệ số, chênh lệch, số tháng, truy lĩnh (đúng thứ tự các cột lá của bảng)
  const cong = <T,>(ds: T[], f: (x: T) => number) => r3(ds.reduce((t, x) => t + (f(x) || 0), 0))
  // Dòng cộng ngay dưới tiêu đề (nguyên tắc chung) - bảng cần sticky để antd vẽ dòng tổng ở trên
  const oTong = (cacO: (ReactNode | null)[], soNguoi: number): ReactNode => (
    <Table.Summary fixed="top">
      <Table.Summary.Row style={{ background: '#eef4fd', fontWeight: 700 }}>
        <Table.Summary.Cell index={0} colSpan={2} align="right">Cộng ({soNguoi} người)</Table.Summary.Cell>
        {cacO.map((o, i) => <Table.Summary.Cell key={i} index={i + 1} align="right">{o}</Table.Summary.Cell>)}
      </Table.Summary.Row>
    </Table.Summary>
  )
  const tongLuong = (ds: DongTruyLinhLuong[]) => {
    const phan = (k: 'cu' | 'moi') => [null, null,
      d3(cong(ds, (d) => d[k].heSo)), d3(cong(ds, (d) => d[k].pcChucVu)), d3(cong(ds, (d) => d[k].pcTrachNhiem ?? 0)),
      d3(cong(ds, (d) => tinhHeSo(d[k]).vkHs)), d3(cong(ds, (d) => tinhHeSo(d[k]).tnnHs)), d3(cong(ds, (d) => tinhHeSo(d[k]).udHs)),
      d3(cong(ds, (d) => d[k].baoLuu ?? 0)), d3(cong(ds, (d) => tinhHeSo(d[k]).tong))]
    return oTong([...phan('cu'), ...phan('moi'), null, null, d3(cong(ds, chenhLechLuong)), cong(ds, (d) => d.soThang), d3(cong(ds, truyLinhLuong)), null], ds.length)
  }
  const tongPctn = (ds: DongTruyLinhPctn[]) => {
    const phan = (k: 'cu' | 'moi') => [null, d3(cong(ds, (d) => d[k].heSo)), d3(cong(ds, (d) => tinhHeSo(d[k] as Tn).vkHs)), d3(cong(ds, (d) => d[k].pcChucVu)),
      d3(cong(ds, (d) => tinhHeSo(d[k] as Tn).tnnHs)), d3(cong(ds, (d) => tinhHeSo(d[k] as Tn).tongTn)), null]
    return oTong([null, null, null, ...phan('cu'), ...phan('moi'), null, d3(cong(ds, chenhLechPctn)), cong(ds, (d) => d.soThang), d3(cong(ds, truyLinhPctn)), null], ds.length)
  }

  const tt = TRANG_THAI_TRUY_LINH[ban.trangThai]
  return (
    <Card>
      <Space style={{ marginBottom: 12 }} wrap>
        <Button icon={<ArrowLeftOutlined />} onClick={() => {
          if (!daDoi) { p.quayLai(); return }
          modal.confirm({ title: 'Chưa lưu thay đổi', content: 'Thoát mà không lưu?', okText: 'Thoát', cancelText: 'Ở lại', onOk: p.quayLai })
        }}>Danh sách</Button>
        <Title level={4} style={{ margin: 0 }}>Truy lĩnh {TEN_KY_TRUY_LINH[ban.ky]} {ban.nam} - {p.tenDonVi}</Title>
        <Tag color={tt.mau}>{tt.ten}</Tag>
      </Space>

      {soPhieuMoi > 0 && (
        <Alert
          type="warning" showIcon style={{ marginBottom: 12 }}
          title={`Có ${soPhieuMoi} người trong phiếu đã phê duyệt chưa có trong bảng`}
          description={<>
            {phieuMoi.luong.length > 0 && <div>Nâng lương: {phieuMoi.luong.map((x) => x.hoTen).join(', ')}</div>}
            {phieuMoi.pctn.length > 0 && <div>Phụ cấp thâm niên: {phieuMoi.pctn.map((x) => x.hoTen).join(', ')}</div>}
            {suaDuoc
              ? <div style={{ marginTop: 4 }}>Bấm <b>Cập nhật từ phiếu đã phê duyệt</b> để đưa vào bảng.</div>
              : ban.trangThai === 'CHO_DUYET' && p.coDuyet
                ? <div style={{ marginTop: 4 }}>Bảng đang chờ duyệt - bấm <b>Bổ sung vào bảng</b> để đưa vào rồi duyệt, hoặc Trả lại để đơn vị cập nhật.</div>
                : ban.trangThai === 'CHO_DUYET' && p.coTrinh
                  ? <div style={{ marginTop: 4 }}>Bảng đang chờ duyệt - bấm <b>Rút về để cập nhật</b>, cập nhật từ phiếu đã phê duyệt rồi trình lại.</div>
                  : <div style={{ marginTop: 4 }}>Bảng đang chờ duyệt - Trưởng phòng bổ sung vào bảng hoặc trả lại để đơn vị cập nhật.</div>}
          </>}
        />
      )}
      {lechDaDuyet.length > 0 && (
        <Alert type="info" showIcon style={{ marginBottom: 12 }}
          title={`Bảng đã duyệt theo cách tính số tháng trước ngày 04/12/2026 - ${lechDaDuyet.length} người khác quy tắc ngày 15`}
          description={`${lechDaDuyet.map((x) => `${x.hoTen} (mốc ${formatDate(x.thoiGianHuong)}: ${x.soThang} tháng, nay tính ${thangDung(x, ban.tinhDen)})`).join('; ')}. Cần điều chỉnh thì Trưởng phòng mở lại để đơn vị lưu và trình lại.`} />
      )}
      {ban.trangThai === 'TRA_LAI' && ban.yKienDuyet && (
        <Alert type="error" showIcon style={{ marginBottom: 12 }} title="Trưởng phòng trả lại để sửa" description={ban.yKienDuyet} />
      )}

      <Descriptions size="small" bordered column={{ xs: 1, md: 3 }} style={{ marginBottom: 12 }}>
        <Descriptions.Item label="Tính đến ngày">
          {suaDuoc
            ? <DatePicker size="small" value={dayjs(ban.tinhDen)} format="DD/MM/YYYY" allowClear={false} onChange={(d) => d && datTinhDen(d.format('YYYY-MM-DD'))} />
            : formatDate(ban.tinhDen)}
        </Descriptions.Item>
        <Descriptions.Item label="Người lập">{ban.nguoiLap ?? '-'}</Descriptions.Item>
        <Descriptions.Item label="Tổng hệ số truy lĩnh"><b>{d3(tong.tong) || '0'}</b> <Text type="secondary">(nâng lương {d3(tong.luong) || '0'} · PCTN {d3(tong.pctn) || '0'})</Text></Descriptions.Item>
        <Descriptions.Item label="Thủ trưởng đơn vị ký">{p.thuTruong ?? <Text type="warning">Chưa xác định - khai chức vụ Hiệu trưởng / Giám đốc / Trưởng phòng ở hồ sơ</Text>}</Descriptions.Item>
        <Descriptions.Item label="Trưởng phòng VHXH ký">
          {p.datTruongPhong
            ? <Input size="small" style={{ width: 220 }} defaultValue={p.truongPhong} onBlur={(e) => { const v = vietHoaDauTu(e.target.value); if (v && v !== p.truongPhong) { p.datTruongPhong!(v); message.success('Đã lưu tên Trưởng phòng ký') } }} />
            : p.truongPhong || '-'}
        </Descriptions.Item>
        <Descriptions.Item label="Duyệt">{ban.ngayDuyet ? `${ban.nguoiDuyet ?? ''} - ${formatDate(ban.ngayDuyet)}` : ban.ngayTrinh ? `Trình ngày ${formatDate(ban.ngayTrinh)}` : '-'}</Descriptions.Item>
      </Descriptions>

      <Space wrap style={{ marginBottom: 12 }}>
        {suaDuoc && <Button icon={<SyncOutlined />} onClick={capNhatTuPhieu}>Cập nhật từ phiếu đã phê duyệt</Button>}
        {suaDuoc && <Button icon={<SaveOutlined />} disabled={!daDoi} onClick={() => { luu('LAP'); message.success('Đã lưu') }}>Lưu</Button>}
        {p.coTrinh && (ban.trangThai === 'NHAP' || ban.trangThai === 'TRA_LAI') && (
          <Popconfirm title="Trình Trưởng phòng VHXH duyệt?" description={`${ban.luong.length} người nâng lương, ${soNguoiPctn(ban.pctn)} người nâng PCTN - tổng hệ số ${d3(tong.tong) || 0}`} okText="Trình" cancelText="Huỷ"
            onConfirm={() => { luu('TRINH', { trangThai: 'CHO_DUYET', ngayTrinh: new Date().toISOString(), yKienDuyet: undefined }); message.success('Đã trình Trưởng phòng duyệt') }}>
            <Button type="primary" icon={<SendOutlined />} disabled={!ban.luong.length && !ban.pctn.length}>Trình Trưởng phòng duyệt</Button>
          </Popconfirm>
        )}
        {p.coDuyet && ban.trangThai === 'CHO_DUYET' && soPhieuMoi > 0 && (
          <Popconfirm title={`Bổ sung ${soPhieuMoi} người từ phiếu mới phê duyệt vào bảng?`} okText="Bổ sung" cancelText="Huỷ" onConfirm={boSungPhieuMoi}>
            <Button icon={<SyncOutlined />}>Bổ sung vào bảng ({soPhieuMoi})</Button>
          </Popconfirm>
        )}
        {p.coTrinh && !p.coDuyet && ban.trangThai === 'CHO_DUYET' && (
          <Popconfirm title="Rút bảng về để cập nhật?" description="Bảng về Bản nháp; cập nhật xong bấm Trình lại." okText="Rút về" cancelText="Huỷ"
            onConfirm={() => { luu('MO_LAI', { trangThai: 'NHAP', ngayTrinh: undefined }, 'Đơn vị rút về để cập nhật'); message.success('Đã rút về - cập nhật rồi trình lại') }}>
            <Button icon={<RollbackOutlined />}>Rút về để cập nhật</Button>
          </Popconfirm>
        )}
        {p.coDuyet && ban.trangThai === 'CHO_DUYET' && <>
          <Button type="primary" icon={<CheckOutlined />} onClick={() => nhapYKien('Duyệt danh sách truy lĩnh', false, (y) => {
            luu('DUYET', { trangThai: 'DA_DUYET', ngayDuyet: new Date().toISOString(), nguoiDuyet: p.truongPhong || undefined, yKienDuyet: y || undefined }, y)
            message.success('Đã duyệt')
          })}>Duyệt</Button>
          <Button danger icon={<RollbackOutlined />} onClick={() => nhapYKien('Trả lại cho đơn vị sửa', true, (y) => {
            luu('TRA_LAI', { trangThai: 'TRA_LAI', yKienDuyet: y }, y)
            message.success('Đã trả lại')
          })}>Trả lại</Button>
        </>}
        {p.coDuyet && ban.trangThai === 'DA_DUYET' && (
          <Popconfirm title="Mở lại để đơn vị sửa?" okText="Mở lại" cancelText="Huỷ" onConfirm={() => luu('MO_LAI', { trangThai: 'TRA_LAI', ngayDuyet: undefined, yKienDuyet: 'Mở lại để sửa' })}>
            <Button icon={<RollbackOutlined />}>Mở lại để sửa</Button>
          </Popconfirm>
        )}
        <Button icon={<FileExcelOutlined />} onClick={xuat}>Xuất Excel theo mẫu</Button>
        {p.coLap && ban.trangThai === 'NHAP' && (
          <Popconfirm title="Xoá bản nháp này?" okText="Xoá" okButtonProps={{ danger: true }} cancelText="Huỷ" onConfirm={p.xoa}>
            <Button danger icon={<DeleteOutlined />}>Xoá bản nháp</Button>
          </Popconfirm>
        )}
      </Space>

      <Tabs
        items={[
          {
            key: 'luong',
            label: `Truy lĩnh nâng lương (${ban.luong.length})`,
            children: (
              <Table<DongTruyLinhLuong>
                dataSource={ban.luong} rowKey={(d) => `${d.deXuatId}:${d.vienChucId}`} size="small" bordered pagination={false}
                scroll={{ x: 2050 }} sticky={{ offsetHeader: 0 }} columns={colsLuong as never}
                locale={{ emptyText: `Không có phiếu nâng lương đã phê duyệt có thời gian hưởng trong ${TEN_KY_TRUY_LINH[ban.ky]} ${ban.nam}` }}
                summary={() => (ban.luong.length ? tongLuong(ban.luong) : null)}
              />
            ),
          },
          {
            key: 'pctn',
            label: `Truy lĩnh phụ cấp thâm niên (${soNguoiPctn(ban.pctn)})`,
            children: (
              <Table<DongTruyLinhPctn>
                dataSource={ban.pctn} rowKey={khoaDongPctn} size="small" bordered pagination={false}
                scroll={{ x: 1900 }} sticky={{ offsetHeader: 0 }} columns={colsPctn as never}
                locale={{ emptyText: `Không có phiếu nâng phụ cấp thâm niên đã phê duyệt có thời gian hưởng trong ${TEN_KY_TRUY_LINH[ban.ky]} ${ban.nam}` }}
                summary={() => (ban.pctn.length ? tongPctn(ban.pctn) : null)}
              />
            ),
          },
        ]}
      />
      <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
        Tổng hệ số truy lĩnh: <b>{d3(tong.tong) || '0'}</b> ({docHeSo(tong.tong)}). Số tháng tính từ tháng hưởng đến tháng của ngày "Tính đến".
      </Text>
    </Card>
  )
}
