import { useMemo, useState } from 'react'
import { Alert, App, Button, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Segmented, Select, Space, Table, Tag, Tooltip, Typography, Upload } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { DeleteOutlined, DownloadOutlined, EditOutlined, FileExcelOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import * as XLSX from 'xlsx'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useVienChucStore } from '@/store/vienChucStore'
import { useLuongStore } from '@/store/luongStore'
import { canCuLanNang, heSoDangHuong } from '@/utils/nangTruocHan'
import { useDanhMucStore } from '@/store/danhMucStore'
import { lamMoiNgay } from '@/lib/supabase'
import type { LanNangTruocHan, VienChuc } from '@/types/vienChuc'
import { formatDate, normalize, vietHoaDauTu } from '@/utils/helpers'
import { trangTuDanhSach, xuatExcelA4 } from '@/utils/excelA4'
import { BANG_CHUAN, cotChu, cotGiua, cotSTT, phanTrang } from '@/utils/cotBang'
import { docTrangDaNang, ghepLan, khopHoSo } from '@/utils/docDanhSachTruocHan'
import type { DongDaNang, KetQuaKhop } from '@/utils/docDanhSachTruocHan'

const { Text } = Typography
interface Dong { key: string; vc: VienChuc; lan: LanNangTruocHan }
interface GiaTriForm { vcId: string; nam: number; ngayHuong?: dayjs.Dayjs; soThang?: number; bacMoi?: number; heSoMoi?: number; thanhTich?: string; soQd?: string; ngayQd?: dayjs.Dayjs }
const hs2 = (n?: number) => (n == null ? '' : n.toFixed(2).replace('.', ','))
/** Căn cứ rút gọn cho bảng: "QĐ 12/QĐ-UBND, 05/01/2025", "TB 45/TB-UBND, 12/03/2024"; đầy đủ ở chú thích khi rê chuột */
const canCuNgan = (l: LanNangTruocHan) => {
  const day = canCuLanNang(l) || l.nguon || ''
  const m = day.match(/^(Quyết định|Thông báo) số (\S+)(?: ngày (\d{2}\/\d{2}\/\d{4}))?/)
  return m ? `${m[1] === 'Quyết định' ? 'QĐ' : 'TB'} ${m[2]}${m[3] ? `, ${m[3]}` : ''}` : day
}

/** Danh sách viên chức đã được nâng lương trước thời hạn các năm: Phòng VHXH nhập Excel, thêm, sửa; đơn vị xem */
export default function DaNangTruocHanTab() {
  const { message } = App.useApp()
  const { currentUser, scopeDonViId, isScopedToDonVi, hasPermission, isAdmin } = useAuth()
  const { trongPhamVi } = usePhamVi()
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const donVis = useDanhMucStore((s) => s.donVis)
  const heSoLuongs = useLuongStore((s) => s.heSoLuongs)
  const [nam, setNam] = useState<number | 'ALL'>('ALL')
  const [tim, setTim] = useState('')
  const [khop, setKhop] = useState<KetQuaKhop[] | null>(null)
  const [chon, setChon] = useState<Record<number, string | undefined>>({})
  const [namNhap, setNamNhap] = useState<number>(dayjs().year() - 1)
  const [suaDong, setSuaDong] = useState<Dong | 'MOI' | null>(null)
  const [form] = Form.useForm<GiaTriForm>()
  // Đơn vị (kế toán, thủ trưởng) chỉ xem; Phòng VHXH và Quản trị mới nhập, sửa, xóa (Admin luôn được - anh Hạ chốt 24/12/2026)
  const duocSua = isAdmin || (!isScopedToDonVi && hasPermission('vienChuc', 'write'))

  const trongPv = useMemo(() => vienChucs.filter((v) => v.active && trongPhamVi(v.donViId) && (!scopeDonViId || v.donViId === scopeDonViId)), [vienChucs, trongPhamVi, scopeDonViId])
  const tenDv = useMemo(() => new Map(donVis.map((d) => [d.id, d.ten])), [donVis])
  const tatCa = useMemo<Dong[]>(() => trongPv.flatMap((vc) => (vc.nangTruocHans ?? []).map((lan) => ({ key: `${vc.id}|${lan.nam}`, vc, lan })))
    .sort((a, b) => b.lan.nam - a.lan.nam || (tenDv.get(a.vc.donViId) ?? '').localeCompare(tenDv.get(b.vc.donViId) ?? '', 'vi') || a.vc.ten.localeCompare(b.vc.ten, 'vi')), [trongPv, tenDv])
  const cacNam = [...new Set(tatCa.map((d) => d.lan.nam))].sort((a, b) => b - a)
  const demNam = new Map<number, number>()
  tatCa.forEach((d) => demNam.set(d.lan.nam, (demNam.get(d.lan.nam) ?? 0) + 1))
  const ds = tatCa.filter((d) => (nam === 'ALL' || d.lan.nam === nam) && (!tim || normalize(`${d.vc.ho} ${d.vc.ten} ${tenDv.get(d.vc.donViId) ?? ''}`).includes(normalize(tim))))

  const docFile = async (file: File) => {
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
      const dong: DongDaNang[] = wb.SheetNames.flatMap((n) => docTrangDaNang(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true }) as unknown[][], file.name, namNhap))
      if (!dong.length) { message.error('Không đọc được người nào: cần cột Họ và tên, Ngày sinh, Số tháng / Hệ số mới'); return false }
      setChon({})
      setKhop(khopHoSo(dong, trongPv, { tenDonVi: (id) => tenDv.get(id), luong: (v) => heSoLuongs.filter((h) => h.vienChucId === v.id) }))
    } catch { message.error('Không đọc được file Excel') }
    return false
  }
  const hoSoChon = (k: KetQuaKhop, i: number) => trongPv.find((v) => v.id === (chon[i] ?? k.khop?.id))
  const luuNhap = async () => {
    if (!khop || !currentUser) return
    await lamMoiNgay()
    const moiNhat = new Map(useVienChucStore.getState().vienChucs.map((v) => [v.id, v]))
    const patch = new Map<string, LanNangTruocHan[]>()
    khop.forEach((k, i) => {
      const id = chon[i] ?? k.khop?.id
      const vc = id ? moiNhat.get(id) : undefined
      if (vc) patch.set(vc.id, ghepLan(patch.get(vc.id) ?? vc.nangTruocHans, k.dong.lan))
    })
    if (!patch.size) { message.warning('Chưa có người nào khớp hồ sơ'); return }
    useVienChucStore.getState().capNhatNhieu([...patch].map(([id, l]) => ({ id, patch: { nangTruocHans: l } })), currentUser.id, currentUser.fullName, `Nhập danh sách đã nâng lương trước thời hạn: ${patch.size} người`)
    const dm = useDanhMucStore.getState()
    dm.setNamDaNhapTruocHan([...new Set([...(dm.namDaNhapTruocHan ?? []), ...khop.map((k) => k.dong.lan.nam)])].sort())
    message.success(`Đã ghi ${patch.size} người`)
    setKhop(null)
  }
  const ghi = (vcId: string, lans: LanNangTruocHan[], moTa: string) => {
    if (!currentUser) return
    useVienChucStore.getState().capNhatNhieu([{ id: vcId, patch: { nangTruocHans: lans } }], currentUser.id, currentUser.fullName, moTa)
  }
  const moForm = (d: Dong | 'MOI') => {
    form.resetFields()
    if (d !== 'MOI') form.setFieldsValue({ vcId: d.vc.id, nam: d.lan.nam, soThang: d.lan.soThang, bacMoi: d.lan.bacMoi, heSoMoi: d.lan.heSoMoi, thanhTich: d.lan.thanhTich, soQd: d.lan.soQd, ngayHuong: d.lan.ngayHuong ? dayjs(d.lan.ngayHuong) : undefined, ngayQd: d.lan.ngayQd ? dayjs(d.lan.ngayQd) : undefined })
    setSuaDong(d)
  }
  const luuForm = async () => {
    const v = await form.validateFields().catch(() => null)
    if (!v) return
    const vc = useVienChucStore.getState().getById(v.vcId)
    if (!vc) return
    const cu = suaDong !== 'MOI' && suaDong ? suaDong.lan : undefined
    const lan: LanNangTruocHan = { ...cu, nam: v.nam, soThang: v.soThang ?? undefined, bacMoi: v.bacMoi ?? undefined, heSoMoi: v.heSoMoi ?? undefined, thanhTich: v.thanhTich || undefined, soQd: v.soQd || undefined, ngayHuong: v.ngayHuong?.format('YYYY-MM-DD'), ngayQd: v.ngayQd?.format('YYYY-MM-DD'), nguon: cu?.nguon ?? 'Nhập tay' }
    ghi(vc.id, ghepLan((vc.nangTruocHans ?? []).filter((l) => !cu || l.nam !== cu.nam), lan), `Ghi lần nâng lương trước thời hạn năm ${lan.nam}: ${vc.ho} ${vc.ten}`)
    setSuaDong(null)
  }

  const COT_MAU = ['Năm xét', 'Họ và tên', 'Ngày sinh', 'Đơn vị', 'Mã số', 'Bậc', 'Hệ số lương', 'Thời gian hưởng', 'Số tháng', 'Thành tích', 'Số QĐ', 'Ngày QĐ']
  const xuat = (mau: boolean) => {
    const data = mau
      ? [Object.fromEntries(COT_MAU.map((c) => [c, '']))]
      : ds.map(({ vc, lan }) => ({ 'Năm xét': lan.nam, 'Họ và tên': vietHoaDauTu(`${vc.ho} ${vc.ten}`), 'Ngày sinh': formatDate(vc.ngaySinh), 'Đơn vị': tenDv.get(vc.donViId) ?? '', 'Mã số': lan.maNgach ?? '', 'Bậc': lan.bacMoi ?? '', 'Hệ số lương': lan.heSoMoi ?? '', 'Thời gian hưởng': formatDate(lan.ngayHuong ?? ''), 'Số tháng': lan.soThang ?? '', 'Thành tích': lan.thanhTich ?? '', 'Số QĐ': lan.soQd ?? '', 'Ngày QĐ': formatDate(lan.ngayQd ?? '') }))
    xuatExcelA4(mau ? 'Mau-da-nang-luong-truoc-han' : `Da-nang-luong-truoc-han${nam === 'ALL' ? '' : `-${nam}`}`, [trangTuDanhSach(data, 'Da nang TTH', { rongCot: [8, 24, 12, 24, 13, 6, 9, 13, 8, 40, 16, 12], cotGiua: [0, 2, 4, 5, 6, 7, 8, 11] })])
  }

  const columns: ColumnsType<Dong> = [
    cotSTT<Dong>(),
    cotGiua<Dong>('Năm', 'nam', 58, (r) => <b>{r.lan.nam}</b>),
    { title: 'Họ và tên', key: 'ten', width: 180, fixed: 'left', render: (_, r) => `${r.vc.ho} ${r.vc.ten}` },
    cotGiua<Dong>('Ngày sinh', 'ns', 92, (r) => formatDate(r.vc.ngaySinh)),
    cotChu<Dong>('Đơn vị hiện nay', (r) => tenDv.get(r.vc.donViId) ?? '', 170),
    cotGiua<Dong>('Số tháng', 'st', 64, (r) => r.lan.soThang ?? ''),
    cotGiua<Dong>('Bậc mới', 'bm', 80, (r) => (r.lan.bacMoi ? `${r.lan.bacMoi} - ${hs2(r.lan.heSoMoi)}` : '')),
    cotGiua<Dong>('Hưởng từ', 'hg', 92, (r) => formatDate(r.lan.ngayHuong ?? '')),
    cotChu<Dong>('Thành tích', (r) => r.lan.thanhTich ?? '', 150),
    {
      title: 'Căn cứ', key: 'cc', width: 190, ellipsis: { showTitle: false },
      render: (_, r) => { const n = canCuNgan(r.lan); return n ? <Tooltip title={canCuLanNang(r.lan) || r.lan.nguon} placement="topLeft"><span>{n}</span></Tooltip> : <Text type="secondary">-</Text> },
    },
    ...(duocSua ? [{
      title: '', key: 'sua', width: 64, align: 'center' as const,
      render: (_: unknown, r: Dong) => (
        <Space size={0}>
          <Button type="text" size="small" icon={<EditOutlined />} onClick={() => moForm(r)} aria-label="Sửa" />
          <Popconfirm title="Xóa lần nâng này?" okText="Xóa" cancelText="Không" onConfirm={() => ghi(r.vc.id, (r.vc.nangTruocHans ?? []).filter((l) => l.nam !== r.lan.nam), `Xóa lần nâng lương trước thời hạn năm ${r.lan.nam}: ${r.vc.ho} ${r.vc.ten}`)}>
            <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label="Xóa" />
          </Popconfirm>
        </Space>
      ),
    }] : []),
  ]
  const optVc = useMemo(() => trongPv.map((v) => ({ value: v.id, label: `${v.ho} ${v.ten} - ${formatDate(v.ngaySinh)} - ${tenDv.get(v.donViId) ?? ''}` })), [trongPv, tenDv])
  const soKhop = khop?.filter((k, i) => hoSoChon(k, i)).length ?? 0

  return (
    <>
      <Space wrap style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }}>
        <Space wrap>
          <Segmented<number | 'ALL'> value={nam} onChange={setNam} options={[{ value: 'ALL', label: `Tất cả (${tatCa.length})` }, ...cacNam.map((n) => ({ value: n, label: `${n} (${demNam.get(n)})` }))]} />
          <Input.Search allowClear placeholder="Tìm họ tên, đơn vị" style={{ width: 220 }} onChange={(e) => setTim(e.target.value)} />
        </Space>
        <Space wrap>
          <Button icon={<FileExcelOutlined />} onClick={() => xuat(false)}>Xuất Excel</Button>
          {duocSua && <>
            <Button icon={<DownloadOutlined />} onClick={() => xuat(true)}>Tải mẫu</Button>
            <Space.Compact>
              <InputNumber value={namNhap} min={2015} max={dayjs().year()} controls={false} onChange={(v) => v && setNamNhap(v)} style={{ width: 70 }} title="Năm xét, dùng khi file không ghi năm" />
              <Upload accept=".xlsx,.xls" showUploadList={false} beforeUpload={docFile}><Button icon={<UploadOutlined />}>Nhập Excel</Button></Upload>
            </Space.Compact>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => moForm('MOI')}>Thêm</Button>
          </>}
        </Space>
      </Space>
      <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>{duocSua ? 'Dữ liệu lưu trong hồ sơ từng người; đây là bảng gộp để tra cứu, nhập Excel.' : 'Danh sách do Phòng VHXH cập nhật; đơn vị xem để soát, nếu sai báo Phòng VHXH.'}</Text>
      <Table<Dong> {...BANG_CHUAN} tableLayout="fixed" scroll={{ x: columns.reduce((t, c) => t + (Number(c.width) || 0), 0) }} rowKey="key" dataSource={ds} columns={columns} pagination={phanTrang('lượt')} />
      <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
        Căn cứ không nâng bậc lương trước thời hạn hai lần liên tiếp (Thông tư 03/2021/TT-BNV) và ưu tiên người chưa được nâng (Điều 4 Quy định của phường). Phiếu được phê duyệt tự ghi vào danh sách này.
      </Text>

      <Modal open={!!khop} width={1100} title="Xem trước danh sách nhập" okText={`Ghi ${soKhop} người`} cancelText="Hủy" okButtonProps={{ disabled: !soKhop }} onOk={luuNhap} onCancel={() => setKhop(null)}>
        {khop && <>
          <Alert style={{ marginBottom: 12 }} type={soKhop === khop.length ? 'success' : 'warning'} showIcon title={`Đọc ${khop.length} người: khớp ${soKhop}${khop.some((k) => k.chuyenTruong) ? ` (${khop.filter((k) => k.chuyenTruong).length} người khác trường)` : ''}, chưa khớp ${khop.length - soKhop} (bỏ qua nếu không chọn hồ sơ - người đã chuyển đi, đơn vị ngoài phường)`} />
          <Table<KetQuaKhop & { i: number }>
            {...BANG_CHUAN} rowKey="i" pagination={false} scroll={{ x: 'max-content', y: 460 }}
            dataSource={khop.map((k, i) => ({ ...k, i })).sort((a, b) => Number(!!a.khop) - Number(!!b.khop) || a.i - b.i)}
            columns={[
              cotGiua<KetQuaKhop & { i: number }>('Năm', 'n', 60, (k) => k.dong.lan.nam),
              { title: 'Trong danh sách', key: 'ds', width: 260, render: (_, k) => <div style={{ lineHeight: 1.4 }}><b>{k.dong.hoTen}</b> · {(k.dong.ngaySinh ?? '').split('-').reverse().join('/')}<br /><Text type="secondary" style={{ fontSize: 13 }}>{k.dong.lan.donVi}</Text></div> },
              { title: 'Nâng trước', key: 'st', width: 200, render: (_, k) => `${k.dong.lan.soThang ?? '?'} tháng → bậc ${k.dong.lan.bacMoi ?? '?'} (${hs2(k.dong.lan.heSoMoi)}), từ ${formatDate(k.dong.lan.ngayHuong ?? '')}` },
              {
                title: 'Hồ sơ trên phần mềm', key: 'hs', width: 420,
                render: (_, k) => {
                  const v = hoSoChon(k, k.i)
                  return <div>
                    {k.ghiChu && <Text type="warning" style={{ display: 'block', fontSize: 13 }}>{k.ghiChu}</Text>}
                    {/* Cho thấy đơn vị, bậc đang hưởng của hồ sơ cùng tên để người nhập xác định đúng người */}
                    {!k.khop && k.ungVien.map((u) => {
                      const h = heSoDangHuong(u, heSoLuongs)
                      const trung = !!h && h.bac === k.dong.lan.bacMoi && Math.abs(h.heSo - (k.dong.lan.heSoMoi ?? 0)) < 0.005
                      return <Text key={u.id} type={trung ? 'success' : 'secondary'} style={{ display: 'block', fontSize: 13 }}>{formatDate(u.ngaySinh)} - {tenDv.get(u.donViId)} - bậc {h?.bac} ({hs2(h?.heSo)}) từ {formatDate(h?.ngayHieuLuc ?? '')}{trung ? ' - trùng bậc, hệ số' : ''}</Text>
                    })}
                    {k.khop && !chon[k.i]
                      ? <><Tag color="success">Khớp</Tag>{k.chuyenTruong && <Tag color="orange">Khác trường</Tag>}{v?.ho} {v?.ten} - {formatDate(v?.ngaySinh)} - {tenDv.get(v?.donViId ?? '')}{(() => { const h = v && heSoDangHuong(v, heSoLuongs); return h ? ` - bậc ${h.bac} (${hs2(h.heSo)}) từ ${formatDate(h.ngayHieuLuc)}` : '' })()}</>
                      : <Select allowClear showSearch optionFilterProp="label" style={{ width: 400 }} placeholder="Chọn hồ sơ (bỏ trống = bỏ qua)" value={chon[k.i]} onChange={(x) => setChon((c) => ({ ...c, [k.i]: x }))} options={k.ungVien.length ? [...optVc.filter((o) => k.ungVien.some((u) => u.id === o.value)), ...optVc.filter((o) => !k.ungVien.some((u) => u.id === o.value))] : optVc} />}
                  </div>
                },
              },
            ]}
          />
        </>}
      </Modal>

      <Modal open={!!suaDong} title={suaDong === 'MOI' ? 'Thêm lần nâng lương trước thời hạn' : 'Sửa lần nâng lương trước thời hạn'} okText="Lưu" cancelText="Hủy" onOk={luuForm} onCancel={() => setSuaDong(null)} forceRender>
        <Form form={form} layout="vertical">
          <Form.Item name="vcId" label="Nhân sự" rules={[{ required: true, message: 'Chọn nhân sự' }]}><Select showSearch optionFilterProp="label" options={optVc} disabled={suaDong !== 'MOI'} /></Form.Item>
          <Space wrap>
            <Form.Item name="nam" label="Năm xét" rules={[{ required: true, message: 'Nhập năm' }]}><InputNumber min={2000} max={dayjs().year()} /></Form.Item>
            <Form.Item name="soThang" label="Số tháng"><InputNumber min={1} max={12} /></Form.Item>
            <Form.Item name="bacMoi" label="Bậc mới"><InputNumber min={1} max={12} /></Form.Item>
            <Form.Item name="heSoMoi" label="Hệ số mới"><InputNumber min={1} max={10} step={0.01} decimalSeparator="," /></Form.Item>
            <Form.Item name="ngayHuong" label="Hưởng từ"><DatePicker format="DD/MM/YYYY" /></Form.Item>
          </Space>
          <Form.Item name="thanhTich" label="Thành tích"><Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} /></Form.Item>
          <Space wrap>
            <Form.Item name="soQd" label="Số quyết định nâng"><Input /></Form.Item>
            <Form.Item name="ngayQd" label="Ngày quyết định nâng"><DatePicker format="DD/MM/YYYY" /></Form.Item>
          </Space>
        </Form>
      </Modal>
    </>
  )
}
