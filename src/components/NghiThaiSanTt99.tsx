import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { Alert, Button, DatePicker, Input, InputNumber, Modal, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd'
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { NghiThaiSan, NguoiDayThay } from '@/types/cheDoTt99'
import { type CapPhoThong, type NguoiTt99, monKhaiTt99 } from '@/utils/cheDoTt99'
import { denMacDinh, dinhMucConLai, khoangThang, soTuanNghi, uocTinhTuanDay } from '@/utils/nghiThaiSanTt99'
import { fmt } from '@/utils/dinhMuc'
import { vietHoaDauTu } from '@/utils/helpers'

const { Text } = Typography
const hoTen = (n: NguoiTt99) => vietHoaDauTu(`${n.vc.ho} ${n.vc.ten}`.trim())
const tenMonChung = (ma: string) => monKhaiTt99('THCS').find((m) => m.ma === ma)?.ten ?? ma

/** Khai thời gian nghỉ thai sản của một người và một hoặc nhiều người dạy thay */
export function ModalNghiThaiSan({ nguoi, banDau, cap, namHoc, onLuu, onClose }: {
  nguoi: NguoiTt99[]
  /** id người đang sửa; trống = khai mới, chọn người trong danh sách */
  banDau?: string
  cap: CapPhoThong
  namHoc: string
  onLuu: (vcId: string, n: NghiThaiSan) => void
  onClose: () => void
}) {
  const [id, setId] = useState<string | undefined>(banDau)
  const n = nguoi.find((x) => x.vc.id === id)
  const cu = nguoi.find((x) => x.vc.id === banDau)?.pc.nghiThaiSan
  const [tu, setTu] = useState<string | undefined>(cu?.tu)
  const [den, setDen] = useState<string | undefined>(cu?.den)
  const [soTuan, setSoTuan] = useState<number | undefined>(cu?.soTuan)
  const [canThay, setCanThay] = useState<number | undefined>(cu?.tietCanThay)
  const [ds, setDs] = useState<NguoiDayThay[]>(cu?.dayThay ?? [])
  const [ghiChu, setGhiChu] = useState(cu?.ghiChu ?? '')

  const chuaNghi = useMemo(() => nguoi.filter((x) => x.vc.gioiTinh === 'NU' && !x.pc.nghiThaiSan), [nguoi])
  // Cùng môn lên trước; bỏ chính người nghỉ và người cũng nghỉ thai sản trùng thời gian
  const chonThay = useMemo(() => nguoi
    .filter((x) => x.vc.id !== id && !(x.pc.nghiThaiSan && tu && den && x.pc.nghiThaiSan.tu <= den && x.pc.nghiThaiSan.den >= tu))
    .sort((a, b) => Number(b.mon === n?.mon) - Number(a.mon === n?.mon))
    .map((x) => ({ value: x.vc.id, label: `${hoTen(x)} - ${x.tenMon}${x.tietDay == null ? '' : ` (đang dạy ${fmt(x.tietDay)} tiết)`}` })), [nguoi, id, tu, den, n?.mon])

  const uocTinh = tu && den ? uocTinhTuanDay(namHoc, tu, den) : 0
  // Số tiết cần chuyển cho người dạy thay = số tiết người nghỉ được phân công (theo từng môn nếu đã khai); chưa khai thì nhập ở đây
  const monNghi = (n?.pc.tietTheoMon ?? []).filter((x) => x.ma)
  const tietGiao = monNghi.length ? Math.round(monNghi.reduce((s, x) => s + (x.tiet || 0), 0) * 10) / 10 : n?.pc.tietDay
  const can = tietGiao || canThay || 0
  const tenMon = (ma: string) => monKhaiTt99(cap).find((m) => m.ma === ma)?.ten ?? ma
  const nhieuMon = monNghi.length > 1
  const thayMon = (ma: string) => Math.round(ds.filter((x) => x.mon === ma).reduce((s, x) => s + (x.tiet || 0), 0) * 10) / 10
  const tongThay = Math.round(ds.reduce((s, x) => s + (x.tiet || 0), 0) * 10) / 10
  const con = Math.round((can - tongThay) * 10) / 10
  const khai: NghiThaiSan | undefined = tu && den ? { tu, den, soTuan, tietCanThay: can, dayThay: ds, ghiChu: ghiChu.trim() || undefined } : undefined
  const laCbql = n?.vaiTro === 'HT' || n?.vaiTro === 'PHT'
  const cl = khai && n ? dinhMucConLai(khai, namHoc, n.dinhMuc - n.giamKiem, laCbql ? 0 : cap === 'TIEU_HOC' ? 4 : 3) : undefined
  const loi = !n ? 'Chọn người nghỉ thai sản'
    : !tu || !den ? 'Nhập thời gian nghỉ'
      : den < tu ? 'Ngày kết thúc phải sau ngày bắt đầu'
        : !can ? 'Nhập số tiết cần dạy thay'
          : ds.some((x) => !x.tiet || !(x.vcId || x.ten.trim())) ? 'Mỗi người dạy thay phải có tên và số tiết'
            : nhieuMon && ds.some((x) => !monNghi.some((m) => m.ma === x.mon)) ? 'Chọn môn dạy thay cho từng người'
            : new Set(ds.filter((x) => x.vcId).map((x) => x.vcId)).size < ds.filter((x) => x.vcId).length ? 'Một người dạy thay bị chọn hai lần' : ''
  const doi = (i: number, patch: Partial<NguoiDayThay>) => setDs(ds.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const them = (trong: boolean) => {
    // Nhiều môn: gợi ý môn còn thiếu tiết đầu tiên và đúng số tiết còn thiếu của môn đó
    const thieu = nhieuMon ? monNghi.find((m) => m.tiet - thayMon(m.ma) > 0) : undefined
    setDs([...ds, { vcId: trong ? '' : undefined, ten: '', tiet: thieu ? thieu.tiet - thayMon(thieu.ma) : Math.max(0, con), mon: thieu?.ma }])
  }

  return (
    <Modal
      open width={860} title={n && banDau ? `Nghỉ thai sản - ${hoTen(n)}` : 'Khai nghỉ thai sản và người dạy thay'} okText="Ghi vào bản khai" cancelText="Hủy" onCancel={onClose}
      okButtonProps={{ disabled: !!loi, title: loi }} onOk={() => { if (!loi && khai && id) { onLuu(id, khai); onClose() } }}
    >
      <Space orientation="vertical" size={12} style={{ width: '100%' }}>
        {!banDau && (
          <div>
            <Text strong>Người nghỉ thai sản</Text>
            <Select
              showSearch optionFilterProp="label" style={{ width: '100%' }} placeholder="Chọn cán bộ quản lý, giáo viên nữ" value={id}
              onChange={(v) => { setId(v); setDs(ds.filter((x) => x.vcId !== v)) }} options={chuaNghi.map((x) => ({ value: x.vc.id, label: `${hoTen(x)} - ${x.tenMon}` }))}
            />
          </div>
        )}
        <Space wrap size={[16, 8]} align="end">
          <span>Nghỉ từ ngày:<br />
            <DatePicker format="DD/MM/YYYY" value={tu ? dayjs(tu) : null} onChange={(d) => { const v = d?.format('YYYY-MM-DD'); setTu(v); setSoTuan(undefined); if (v && (!den || (tu && den === denMacDinh(tu)))) setDen(denMacDinh(v)) }} />
          </span>
          <span>Đến ngày:<br /><DatePicker format="DD/MM/YYYY" value={den ? dayjs(den) : null} onChange={(d) => { setDen(d?.format('YYYY-MM-DD')); setSoTuan(undefined) }} /></span>
          <span>Số tuần dạy trong thời gian nghỉ:<br />
            <InputNumber min={0} max={35} precision={0} style={{ width: 130 }} value={soTuan ?? (tu && den ? uocTinh : undefined)} onChange={(v) => setSoTuan(v ?? undefined)} addonAfter="tuần" />
          </span>
          <span>Số tiết được phân công, cần dạy thay:<br />
            <InputNumber min={0} max={40} step={1} precision={0} style={{ width: 150 }} value={can || undefined} onChange={(v) => setCanThay(v ?? 0)} addonAfter="tiết/tuần" disabled={!!tietGiao} title={tietGiao ? 'Lấy từ ô Tiết dạy / Môn dạy của người nghỉ ở bảng phân công' : undefined} />
          </span>
        </Space>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Ngày kết thúc điền sẵn theo 06 tháng, sửa được. Số tuần dạy do phần mềm ước tính (không tính nghỉ hè, nghỉ Tết) - trường sửa theo kế hoạch thời gian năm học.
        </Text>
        {khai && den! >= tu! && (
          <Alert
            type="info" showIcon title={`Ghi chú: nghỉ thai sản ${khoangThang(khai)}`}
            description={cl && (cl.nghi ? `Nghỉ ${cl.nghi} tuần dạy, làm việc ${cl.lam} tuần${cl.conNho ? ` (trong đó ${cl.conNho} tuần được giảm do nuôi con dưới 12 tháng)` : ''}; cả năm còn phải dạy ${fmt(cl.tiet)} tiết.`
              : `Thời gian nghỉ không trùng tuần dạy nào của năm học ${namHoc}: không cần dạy thay, không ảnh hưởng định mức.`)}
          />
        )}
        <div>
          <Text strong style={{ display: 'block' }}>Người dạy thay</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            Chuyển đủ số tiết được phân công của người nghỉ cho người dạy thay; chuyển đủ thì tổng tiết của người nghỉ về 0, không cộng hai lần. Lớp chủ nhiệm của người nghỉ giao cho người khác bằng cách tích "Chủ nhiệm lớp" ở người đó.
          </Text>
          {nhieuMon && (
            <div style={{ marginTop: 6 }}>
              {monNghi.map((m) => { const t = thayMon(m.ma); return <Tag key={m.ma} color={t === m.tiet ? 'success' : t > m.tiet ? 'warning' : 'error'}>{tenMon(m.ma)}: {fmt(t)}/{fmt(m.tiet)} tiết</Tag> })}
            </div>
          )}
          {ds.map((x, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              {x.vcId !== undefined
                ? <Select showSearch optionFilterProp="label" style={{ flex: 1, minWidth: 0 }} placeholder="Chọn giáo viên trong trường" value={x.vcId || undefined} options={chonThay}
                  onChange={(v) => { const p = nguoi.find((y) => y.vc.id === v); doi(i, { vcId: v, ten: p ? hoTen(p) : '' }) }} />
                : <Input style={{ flex: 1, minWidth: 0 }} placeholder="Họ tên, ghi rõ trường khác cử sang hoặc hợp đồng" value={x.ten} onChange={(e) => doi(i, { ten: e.target.value })} />}
              {nhieuMon && <Select style={{ width: 150 }} placeholder="Môn dạy thay" value={monNghi.some((m) => m.ma === x.mon) ? x.mon : undefined} options={monNghi.map((m) => ({ value: m.ma, label: tenMon(m.ma) }))} onChange={(v) => doi(i, { mon: v })} />}
              <InputNumber min={0} max={40} step={1} precision={0} style={{ width: 140 }} value={x.tiet || undefined} onChange={(v) => doi(i, { tiet: v ?? 0 })} addonAfter="tiết/tuần" />
              <Button icon={<DeleteOutlined />} aria-label="Bỏ người dạy thay" onClick={() => setDs(ds.filter((_, k) => k !== i))} />
            </div>
          ))}
          <Space wrap style={{ marginTop: 8 }}>
            <Button size="small" icon={<PlusOutlined />} onClick={() => them(true)}>Giáo viên trong trường</Button>
            <Button size="small" icon={<PlusOutlined />} onClick={() => them(false)}>Người ngoài trường</Button>
            {can > 0 && <Tag color={con > 0 ? 'error' : con < 0 ? 'warning' : 'success'}>Đã bố trí {fmt(tongThay)}/{fmt(can)} tiết{con > 0 ? `, còn ${fmt(con)} tiết chưa có người dạy` : con < 0 ? `, thừa ${fmt(-con)} tiết` : ''}</Tag>}
          </Space>
        </div>
        <Input.TextArea rows={2} placeholder="Ghi chú thêm (không bắt buộc)" value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />
        {loi && <Text type="warning">{loi}.</Text>}
      </Space>
    </Modal>
  )
}

export interface DongNghi { k: string; truong?: string; n: NguoiTt99 }

/** Danh sách người nghỉ thai sản và người dạy thay; `onSua`, `onXoa` chỉ có ở bản khai của trường */
export function BangNghiThaiSan({ ds, namHoc, onSua, onXoa }: { ds: DongNghi[]; namHoc: string; onSua?: (id: string) => void; onXoa?: (id: string) => void }) {
  type Dong = { k: string; tong: true } | (DongNghi & { tong?: false })
  const cong = (f: (n: NguoiTt99) => number) => Math.round(ds.reduce((s, d) => s + f(d.n), 0) * 10) / 10
  const coTruong = ds.some((d) => d.truong)
  const cot: ColumnsType<Dong> = [
    { title: 'Người nghỉ', key: 'ten', width: 190, render: (_, d) => (d.tong ? <b>CỘNG ({ds.length} người)</b> : <>{hoTen(d.n)}<div><Text type="secondary" style={{ fontSize: 12 }}>{d.n.tenMon}</Text></div></>) },
    ...(coTruong ? [{ title: 'Trường', key: 'tr', width: 170, render: (_: unknown, d: Dong) => (d.tong ? '' : d.truong) }] : []),
    {
      title: 'Thời gian nghỉ', key: 'tg', width: 210, render: (_, d) => {
        if (d.tong) return ''
        const t = d.n.pc.nghiThaiSan!
        return <>Nghỉ {khoangThang(t)}<div><Text type="secondary" style={{ fontSize: 12 }}>{dayjs(t.tu).format('DD/MM/YYYY')} - {dayjs(t.den).format('DD/MM/YYYY')}</Text></div></>
      },
    },
    { title: 'Số tuần dạy', key: 'tuan', width: 80, align: 'center', render: (_, d) => (d.tong ? '' : soTuanNghi(d.n.pc.nghiThaiSan!, namHoc)) },
    { title: 'Được phân công, cần dạy thay (tiết/tuần)', key: 'can', width: 110, align: 'center', render: (_, d) => fmt(d.tong ? cong((n) => n.nghi?.canThay ?? 0) : d.n.nghi?.canThay ?? 0) },
    {
      title: 'Người dạy thay (tiết/tuần)', key: 'thay', width: 280, render: (_, d) => (d.tong ? `${fmt(cong((n) => n.nghi?.daThay ?? 0))} tiết` : (
        d.n.pc.nghiThaiSan!.dayThay.length ? d.n.pc.nghiThaiSan!.dayThay.map((x, i) => <div key={i}>{x.ten}{x.vcId ? '' : ' (ngoài trường)'}: {fmt(x.tiet)} tiết{x.mon ? ` ${tenMonChung(x.mon)}` : ''}</div>) : <Text type="secondary">chưa bố trí</Text>)),
    },
    { title: 'Chưa có người dạy', key: 'con', width: 90, align: 'center', render: (_, d) => { const v = d.tong ? cong((n) => n.nghi?.chuaThay ?? 0) : d.n.nghi?.chuaThay ?? 0; return v ? <b style={{ color: '#cf1322' }}>{fmt(v)}</b> : '0' } },
    { title: 'Cả năm còn phải dạy (tiết)', key: 'nam', width: 110, align: 'center', render: (_, d) => (d.tong ? '' : d.n.nghi ? fmt(d.n.nghi.tietNam) : '') },
    { title: 'Ghi chú', key: 'gc', width: 200, render: (_, d) => (d.tong ? '' : d.n.nghi ? <>{d.n.nghi.doiSoat.length > 0 && <div style={{ color: '#cf1322' }}>Chưa khớp: {d.n.nghi.doiSoat.join('; ')}</div>}{d.n.pc.nghiThaiSan!.ghiChu}</> : ['Không trùng tuần dạy', d.n.pc.nghiThaiSan!.ghiChu].filter(Boolean).join('; ')) },
    ...(onSua ? [{
      title: '', key: 'tac', width: 110, render: (_: unknown, d: Dong) => (d.tong ? '' : (
        <Space size={4}>
          <Button size="small" onClick={() => onSua(d.n.vc.id)}>Sửa</Button>
          <Popconfirm title="Bỏ khai nghỉ thai sản của người này?" okText="Bỏ" cancelText="Hủy" onConfirm={() => onXoa?.(d.n.vc.id)}><Button size="small" icon={<DeleteOutlined />} aria-label="Bỏ khai" /></Popconfirm>
        </Space>
      )),
    }] : []),
  ]
  return (
    <Table<Dong>
      size="small" bordered pagination={false} rowKey="k" scroll={{ x: 1150 }} rowClassName={(d) => (d.tong ? 'rs-tong' : '')}
      dataSource={[{ k: 'tong', tong: true as const }, ...ds]} columns={cot}
    />
  )
}
