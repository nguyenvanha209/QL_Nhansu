import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { App, Button, Card, DatePicker, Input, InputNumber, Select, Space, Table, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { FileExcelOutlined, SaveOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { CHUC_VU_CAP_PHONG, CHUC_VU_HDND_UBND, CHUC_VU_LABELS, isDangCongTac } from '@/types/vienChuc'
import { khoiCuaLoai } from '@/types/donVi'
import type { DonVi, KhoiDonVi } from '@/types/donVi'
import type { OChiTieu } from '@/types/quyMo'
import { bienCheGiao, chiTieuCua, daGiao, demCoMat, namHienTai, nhomCoQuan } from '@/utils/bienCheGiao'
import type { SoCoMat } from '@/utils/bienCheGiao'
import { idQuyMo, soSanhTruong } from '@/utils/dinhMuc'
import { nhomLoaiHinh, NHOM_VI_TRI_CO_QUAN } from '@/utils/nhomViTri'
import { logAction } from '@/utils/auditLogger'
import { exportToExcel } from '@/utils/exportExcel'
import { formatDate, formatDatetime } from '@/utils/helpers'

const { Title, Text } = Typography

function Lech({ v }: { v: number }) {
  if (v === 0) return <span style={{ color: '#16a34a', fontWeight: 600 }}>0</span>
  return <b style={{ color: v > 0 ? '#cf1322' : '#1d4ed8' }}>{v > 0 ? `+${v}` : `-${-v}`}</b>
}

interface Dong { key: string; ten: string; dv?: DonVi; giao?: OChiTieu; cm: SoCoMat }

const congO = (ds: (OChiTieu | undefined)[]): OChiTieu | undefined => {
  const co = ds.filter(daGiao) as OChiTieu[]
  if (!co.length) return undefined
  const s = (k: keyof OChiTieu) => co.reduce((t, o) => t + (o[k] ?? 0), 0)
  return { nganSach: s('nganSach'), suNghiep: s('suNghiep'), hd235: s('hd235') }
}
const khac = (a?: OChiTieu, b?: OChiTieu) => (['nganSach', 'suNghiep', 'hd235'] as const).some((k) => (a?.[k] ?? null) !== (b?.[k] ?? null))

/**
 * Cơ cấu VTVL và biên chế của khối Cơ quan UBND phường, Đơn vị sự nghiệp: biên chế giao từng đơn vị theo năm, đối chiếu
 * số có mặt. Hai khối này không có định mức theo lớp, học sinh như trường. Phòng VHXH, quản trị nhập; đơn vị xem.
 */
export default function CoCauBienChe({ khoi }: { khoi: KhoiDonVi }) {
  const { message } = App.useApp()
  const { currentUser, scopeDonViId, hasPermission } = useAuth()
  const { donVisPhamVi } = usePhamVi()
  const navigate = useNavigate()
  const chiTieus = useDanhMucStore((s) => s.chiTieuBienChes)
  const luuChiTieu = useDanhMucStore((s) => s.luuChiTieu)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const laDvsn = khoi === 'DVSN'
  const nhapDuoc = hasPermission('quyMo', 'write') && !scopeDonViId

  const [nam, setNam] = useState(namHienTai)
  const [nhap, setNhap] = useState<Record<string, OChiTieu>>({})
  const [soQd, setSoQd] = useState<string>()
  const [ngayQd, setNgayQd] = useState<string | null>()
  useEffect(() => { setNhap({}); setSoQd(undefined); setNgayQd(undefined) }, [nam])

  const donVis = useMemo(() => donVisPhamVi.filter((d) => khoiCuaLoai(d.loai) === khoi).sort(soSanhTruong), [donVisPhamVi, khoi])
  const cds = useMemo(() => new Map(chucDanhs.map((c) => [c.id, c])), [chucDanhs])
  const nguoi = useMemo(() => {
    const id = new Set(donVis.map((d) => d.id))
    return vienChucs.filter((v) => v.active && isDangCongTac(v) && id.has(v.donViId))
  }, [vienChucs, donVis])

  const daLuu = donVis.map((d) => chiTieuCua(chiTieus, d.id, nam))
  const moiNhat = daLuu.filter((c) => c != null).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
  const soQdHien = soQd ?? moiNhat?.soQuyetDinh ?? ''
  const ngayQdHien = ngayQd === undefined ? moiNhat?.ngayQuyetDinh : ngayQd ?? undefined

  const dongs: Dong[] = donVis.map((d, i) => ({
    key: d.id, ten: d.ten, dv: d, giao: nhap[d.id] ?? daLuu[i]?.tong, cm: demCoMat(nguoi.filter((v) => v.donViId === d.id), cds),
  }))
  const tong: Dong = { key: 'TONG', ten: laDvsn ? 'Tổng khối Đơn vị sự nghiệp' : 'Tổng khối Cơ quan', giao: congO(dongs.map((d) => d.giao)), cm: demCoMat(nguoi, cds) }
  const data = scopeDonViId ? dongs : [tong, ...dongs]

  const doiQd = (soQd !== undefined && soQd.trim() !== (moiNhat?.soQuyetDinh ?? '')) || (ngayQd !== undefined && (ngayQd ?? undefined) !== moiNhat?.ngayQuyetDinh)
  // Đổi số, ngày quyết định thì ghi lại cho mọi đơn vị đã có số giao
  const canLuu = dongs.filter((d, i) => khac(d.giao, daLuu[i]?.tong) || (doiQd && daGiao(d.giao)))

  const luu = () => {
    for (const d of canLuu) {
      luuChiTieu({
        id: idQuyMo(d.key, nam), donViId: d.key, namHoc: nam, nhom: {}, tong: d.giao ?? {},
        soQuyetDinh: soQdHien.trim() || undefined, ngayQuyetDinh: ngayQdHien,
        nguoiCapNhatId: currentUser?.id, nguoiCapNhat: currentUser?.fullName,
      })
      logAction(currentUser?.id ?? 'system', currentUser?.fullName ?? 'Hệ thống', 'UPDATE', 'ChiTieuBienChe',
        { entityId: idQuyMo(d.key, nam), donViId: d.key, moTa: `Biên chế giao năm ${nam} - ${d.ten}: biên chế ${bienCheGiao(d.giao)}, hợp đồng ${d.giao?.hd235 ?? 0}${soQdHien ? ` (QĐ ${soQdHien.trim()})` : ''}` })
    }
    setNhap({}); setSoQd(undefined); setNgayQd(undefined)
    message.success(`Đã lưu biên chế giao năm ${nam} cho ${canLuu.length} đơn vị`)
  }

  const oGiao = (r: Dong, k: keyof OChiTieu) => (r.dv && nhapDuoc
    ? <InputNumber size="small" min={0} precision={0} value={r.giao?.[k]} style={{ width: 60 }}
        onChange={(v) => setNhap((cu) => ({ ...cu, [r.key]: { ...(cu[r.key] ?? r.giao), [k]: v ?? undefined } }))} />
    : r.giao?.[k] ?? <Text type="secondary">-</Text>)
  const so = (v: number, mo?: string) => (v && mo ? <a onClick={() => navigate(mo)}>{v}</a> : v)
  const cot = (title: string, key: string, render: (r: Dong) => React.ReactNode, width = 72) =>
    ({ title, key, width, align: 'center' as const, render: (_: unknown, r: Dong) => render(r) })
  const ds = (r: Dong, q = '') => (r.dv ? `/vien-chuc?donVi=${r.key}${q}` : undefined)

  const columns: ColumnsType<Dong> = [
    ...(scopeDonViId ? [] : [{ title: 'STT', key: 'stt', width: 48, align: 'center' as const, render: (_: unknown, r: Dong, i: number) => (r.dv ? i : '') }]),
    { title: 'Đơn vị', key: 'ten', width: 250, render: (_, r) => (r.dv ? r.ten : <b>{r.ten}</b>) },
    {
      title: `Giao năm ${nam}`, children: [
        ...(laDvsn ? [cot('Hưởng ngân sách', 'gns', (r) => oGiao(r, 'nganSach'), 82), cot('Hưởng nguồn thu', 'gsn', (r) => oGiao(r, 'suNghiep'), 82)] : [cot('Biên chế', 'gbc', (r) => oGiao(r, 'nganSach'), 78)]),
        cot('Hợp đồng', 'ghd', (r) => oGiao(r, 'hd235'), 78),
      ],
    },
    {
      title: 'Có mặt theo vị trí việc làm', children: [
        cot('Lãnh đạo, quản lý', 'ld', (r) => so(r.cm.lanhDao, ds(r, '&nhom=CBQL')), 80),
        cot('Chuyên môn', 'cm', (r) => so(r.cm.chuyenMon, ds(r, '&nhom=NV_HO_TRO')), 76),
        cot('Hỗ trợ, phục vụ', 'ht', (r) => so(r.cm.hoTro, ds(r, '&nhom=NV_PHUC_VU')), 76),
        cot('Tổng', 'tcm', (r) => <b>{r.cm.tong ? so(r.cm.tong, ds(r)) : r.dv ? <Text type="warning">chưa có hồ sơ</Text> : 0}</b>, 76),
      ],
    },
    {
      title: 'Có mặt theo loại hình', children: [
        ...(laDvsn ? [cot('Hưởng ngân sách', 'cns', (r) => r.cm.nganSach, 80), cot('Hưởng nguồn thu', 'csn', (r) => r.cm.suNghiep, 80), cot('Chưa ghi nguồn', 'ccr', (r) => (r.cm.chuaRoNguon ? <Text type="warning">{r.cm.chuaRoNguon}</Text> : 0), 76)] : []),
        cot('Biên chế', 'cbc', (r) => <b>{r.cm.bienChe}</b>),
        cot('Hợp đồng', 'chd', (r) => r.cm.hopDong),
      ],
    },
    {
      // Dòng tổng chỉ so được khi mọi đơn vị đã có số giao, nếu không sẽ báo thừa oan
      title: 'So với giao', children: [
        cot('Biên chế', 'lbc', (r) => (soDuoc(r) ? <Lech v={r.cm.bienChe - bienCheGiao(r.giao)} /> : <Text type="secondary">-</Text>)),
        cot('Hợp đồng', 'lhd', (r) => (soDuoc(r) ? <Lech v={r.cm.hopDong - (r.giao?.hd235 ?? 0)} /> : <Text type="secondary">-</Text>)),
      ],
    },
  ]
  const duSoGiao = dongs.every((d) => daGiao(d.giao))
  function soDuoc(r: Dong) { return r.dv ? daGiao(r.giao) : duSoGiao }

  const xuat = () => exportToExcel(data.map((r, i) => ({
    'STT': r.dv ? (scopeDonViId ? i + 1 : i) : '', 'Đơn vị': r.ten,
    ...(laDvsn ? { 'Giao - hưởng ngân sách': r.giao?.nganSach ?? '', 'Giao - hưởng nguồn thu': r.giao?.suNghiep ?? '' } : { 'Giao - biên chế': r.giao?.nganSach ?? '' }),
    'Giao - hợp đồng': r.giao?.hd235 ?? '',
    'Lãnh đạo, quản lý': r.cm.lanhDao, 'Chuyên môn, nghiệp vụ': r.cm.chuyenMon, 'Hỗ trợ, phục vụ': r.cm.hoTro, 'Tổng có mặt': r.cm.tong,
    ...(laDvsn ? { 'Có mặt - hưởng ngân sách': r.cm.nganSach, 'Có mặt - hưởng nguồn thu': r.cm.suNghiep, 'Có mặt - chưa ghi nguồn': r.cm.chuaRoNguon } : {}),
    'Có mặt - biên chế': r.cm.bienChe, 'Có mặt - hợp đồng': r.cm.hopDong,
    'So với giao - biên chế': soDuoc(r) ? r.cm.bienChe - bienCheGiao(r.giao) : '',
    'So với giao - hợp đồng': soDuoc(r) ? r.cm.hopDong - (r.giao?.hd235 ?? 0) : '',
  })), `Co_cau_VTVL_bien_che_${nam}`, 'Cơ cấu VTVL', [`CƠ CẤU VỊ TRÍ VIỆC LÀM VÀ BIÊN CHẾ NĂM ${nam}`, laDvsn ? 'Khối Đơn vị sự nghiệp' : 'Khối Cơ quan UBND phường'])

  // Chi tiết vị trí: lãnh đạo theo chức vụ, chuyên môn và hỗ trợ theo ngạch / chức danh
  type DongVt = { key: string; ten: string; nhom?: boolean; bienChe: number; hopDong: number }
  const chiTiet = useMemo<DongVt[]>(() => {
    const thuTuCv = [...CHUC_VU_HDND_UBND, ...CHUC_VU_CAP_PHONG]
    const dem = (l: typeof nguoi) => { const bc = l.filter((v) => nhomLoaiHinh(v.loaiLaoDong) === 'BIEN_CHE').length; return { bienChe: bc, hopDong: l.length - bc } }
    const ra: DongVt[] = [{ key: 'TONG', ten: 'Tổng', nhom: true, ...dem(nguoi) }]
    NHOM_VI_TRI_CO_QUAN.forEach((n, i) => {
      const l = nguoi.filter((v) => nhomCoQuan(v, cds.get(v.chucDanhId)?.nhom) === n.key)
      ra.push({ key: n.key, ten: `${['I', 'II', 'III'][i]}. ${n.ten}`, nhom: true, ...dem(l) })
      const theo = new Map<string, typeof nguoi>()
      for (const v of l) {
        const cd = cds.get(v.chucDanhId)
        const k = n.key === 'CBQL' ? v.chucVu ?? '' : cd?.id ?? ''
        theo.set(k, [...(theo.get(k) ?? []), v])
      }
      const ten = (k: string) => (n.key === 'CBQL' ? CHUC_VU_LABELS[k] ?? 'Chưa ghi chức vụ' : k ? `${cds.get(k)?.ten} (${cds.get(k)?.ma})` : 'Chưa ghi ngạch, chức danh')
      ;[...theo.entries()]
        .sort((a, b) => (n.key === 'CBQL' ? thuTuCv.indexOf(a[0]) - thuTuCv.indexOf(b[0]) : b[1].length - a[1].length))
        .forEach(([k, x]) => ra.push({ key: `${n.key}-${k}`, ten: ten(k), ...dem(x) }))
    })
    return ra
  }, [nguoi, cds])

  const namNay = Number(namHienTai())
  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <div>
          <Title level={4} style={{ margin: 0 }}>Cơ cấu VTVL và biên chế</Title>
          <Text type="secondary">Đối chiếu số có mặt với biên chế, hợp đồng được giao trong năm</Text>
        </div>
        <Space wrap>
          <Select value={nam} onChange={setNam} style={{ width: 120 }} options={[namNay - 1, namNay, namNay + 1].map((n) => ({ value: String(n), label: `Năm ${n}` }))} />
          <Button icon={<FileExcelOutlined />} onClick={xuat}>Xuất Excel</Button>
          {nhapDuoc && <Button type="primary" icon={<SaveOutlined />} disabled={!canLuu.length} onClick={luu}>Lưu số giao</Button>}
        </Space>
      </div>
      <Space wrap size={12} style={{ marginBottom: 10 }}>
        <span><Text type="secondary">Quyết định giao số </Text>{nhapDuoc
          ? <Input size="small" style={{ width: 170 }} value={soQdHien} onChange={(e) => setSoQd(e.target.value)} placeholder="VD: 120/QĐ-UBND" />
          : <b>{soQdHien || '-'}</b>}</span>
        <span><Text type="secondary">ngày </Text>{nhapDuoc
          ? <DatePicker size="small" format="DD/MM/YYYY" value={ngayQdHien ? dayjs(ngayQdHien) : null} onChange={(d) => setNgayQd(d ? d.format('YYYY-MM-DD') : null)} />
          : <b>{formatDate(ngayQdHien) || '-'}</b>}</span>
        {moiNhat && <Text type="secondary" style={{ fontSize: 13 }}>Cập nhật {formatDatetime(moiNhat.updatedAt)}{moiNhat.nguoiCapNhat ? ` - ${moiNhat.nguoiCapNhat}` : ''}</Text>}
      </Space>
      {!nhapDuoc && !daLuu.some((c) => daGiao(c?.tong)) && <div style={{ color: '#d97706', marginBottom: 8 }}>Phòng VHXH chưa nhập biên chế giao năm {nam}.</div>}
      <Table<Dong>
        size="small" bordered pagination={false} rowKey="key" dataSource={data} columns={columns} scroll={{ x: laDvsn ? 1310 : 990 }}
        className="bang-ke-ro" rowClassName={(r) => (r.dv ? '' : 'cc-tong')}
      />
      <Title level={5} style={{ margin: '20px 0 8px' }}>Chi tiết theo vị trí, chức vụ, ngạch</Title>
      <Table<DongVt>
        size="small" bordered pagination={false} rowKey="key" dataSource={chiTiet} scroll={{ x: 620 }} style={{ maxWidth: 680 }}
        rowClassName={(r) => (r.key === 'TONG' ? 'cc-tong' : r.nhom ? 'cc-nhom' : '')}
        columns={[
          { title: 'Vị trí việc làm', key: 'ten', width: 380, render: (_, r) => <span style={{ paddingLeft: r.nhom ? 0 : 18 }}>{r.ten}</span> },
          { title: 'Biên chế', dataIndex: 'bienChe', key: 'bc', width: 80, align: 'center' },
          { title: 'Hợp đồng', dataIndex: 'hopDong', key: 'hd', width: 80, align: 'center' },
          { title: 'Tổng', key: 't', width: 80, align: 'center', render: (_, r) => r.bienChe + r.hopDong },
        ]}
      />
      <style>{'.cc-tong td { background: #eef2ff !important; font-weight: 600; } .cc-nhom td { background: #f8fafc !important; font-weight: 600; }'}</style>
    </Card>
  )
}
