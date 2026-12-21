import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { Alert, App, Button, Card, DatePicker, Descriptions, Drawer, Form, Input, InputNumber, Modal, Popconfirm, Progress, Select, Space, Steps, Switch, Table, Tabs, Tag, Tooltip, Typography } from 'antd'
import { FileExcelOutlined, PlusOutlined, SendOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { chuHan, soNgayDenHan } from '@/hooks/useRaSoatCanLam'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useRaSoatTt100Store, dotDangMo } from '@/store/raSoatTt100Store'
import { type CapHoc, CO_HAI_BUOI, KHOI, TEN_CAP, dsNamHoc, fmt, idQuyMo, laCapHoc, namHocHienHanh, soSanhTruong, tinhDinhMuc } from '@/utils/dinhMuc'
import type { ChucDanhTra } from '@/utils/dinhMuc'
import {
  CAN_CU_MAC_DINH, TEN_NHOM_TT100, phanHieuMacDinh, tinhDinhMucTt100,
  type DongTt100, type KetQuaTt100, type NhomTt100,
} from '@/utils/dinhMucTt100'
import { type CanCuTruong, type DotRaSoat, type XacNhanRaSoat, idXacNhan } from '@/types/raSoatTt100'
import type { DonVi } from '@/types/donVi'
import type { QuyMoTruong } from '@/types/quyMo'
import { exportToExcel } from '@/utils/exportExcel'
import { type TongHopCap, tongHopTheoCap, xuatExcelDieuTietTt100, xuatExcelTongHopCapTt100 } from '@/utils/bieuTt100Excel'
import { type DieuTietCap, type TruongLech, type ViTriDieuTiet, TEN_HINH_THUC, phuongAnDieuTiet } from '@/utils/dieuTietTt100'
import { formatDate } from '@/utils/helpers'

const { Text } = Typography
const MAU_THUA = '#cf1322'
const MAU_THIEU = '#1d4ed8'
const TEN_DOT_MAC_DINH = 'Rà soát định mức số lượng người làm việc theo Thông tư 100/2026/TT-BGDĐT'

const oChenhLech = (v: number | null) => {
  if (v == null) return <Text type="secondary">-</Text>
  if (Math.abs(v) < 0.05) return '0'
  return <b style={{ color: v > 0 ? MAU_THUA : MAU_THIEU }}>{v > 0 ? '+' : '-'}{fmt(Math.abs(v))}</b>
}

const lam1 = (v: number) => Math.round(v * 10) / 10

const oToanTruong = (t: { cmToanTruong: number; cmVC: number; cmHD: number }) => (
  <span>{fmt(t.cmToanTruong)}<br /><Text type="secondary" style={{ fontSize: 12 }}>BC {fmt(t.cmVC)} · HĐ {fmt(t.cmHD)}</Text></span>
)


interface DongHien extends Partial<DongTt100> { k: string; laNhom?: boolean }

/** Bảng chi tiết định mức TT 100 của một trường, chia ba nhóm */
function BangChiTiet({ kq }: { kq: KetQuaTt100 }) {
  const rows: DongHien[] = []
  const nhomDs = (nhom: NhomTt100) => {
    const ds = kq.dong.filter((d) => d.nhom === nhom)
    if (!ds.length) return
    rows.push({ k: `n-${nhom}`, laNhom: true, ten: TEN_NHOM_TT100[nhom] })
    ds.forEach((d) => rows.push({ ...d, k: d.key }))
  }
  // Dòng tổng đứng đầu bảng (nguyên tắc chung)
  rows.push({ k: 'toan', laNhom: true, ten: 'TỔNG SỐ NGƯỜI HIỆN CÓ TOÀN TRƯỜNG', cm: kq.tong.cmToanTruong, cmVC: kq.tong.cmVC, cmHD: kq.tong.cmHD, cl: null, nhom: 'NGOAI' })
  rows.push({ k: 'tong', laNhom: true, ten: 'CỘNG (I + II + III)', dm: kq.tong.dm, dmCu: kq.tong.dmCu, cm: kq.tong.cm, cl: kq.tong.cl })
  ;(['QUAN_LY', 'GIAO_VIEN', 'HO_TRO', 'NGOAI'] as NhomTt100[]).forEach(nhomDs)
  const columns: ColumnsType<DongHien> = [
    { title: 'Vị trí', dataIndex: 'ten', width: 220, render: (v, d) => (d.laNhom ? <b>{v}</b> : d.cha && !d.danhSo ? <span className="rs-con">{v}</span> : v) },
    { title: 'Định mức TT 100', dataIndex: 'dm', width: 64, align: 'center', render: (v, d) => (d.laNhom && d.k !== 'tong' ? '' : d.nhom === 'NGOAI' || d.dmChung ? '-' : d.cha ? fmt(v) : <b>{fmt(v)}</b>) },
    { title: 'Định mức cũ', dataIndex: 'dmCu', width: 60, align: 'center', render: (v, d) => (d.laNhom && d.k !== 'tong' ? '' : v == null ? '-' : fmt(v)) },
    {
      title: 'Có mặt', dataIndex: 'cm', width: 76, align: 'center',
      render: (v, d) => (d.laNhom && d.k !== 'tong' && d.k !== 'toan' ? '' : v == null ? '-' : <span>{fmt(v)}{d.cmVC != null && d.cm != null && d.cm > 0 && <><br /><Text type="secondary" style={{ fontSize: 11 }}>BC {fmt(d.cmVC)} · HĐ {fmt(d.cmHD)}</Text></>}</span>),
    },
    { title: 'Thừa (+) / thiếu (-)', dataIndex: 'cl', width: 70, align: 'center', render: (v, d) => (d.laNhom && d.k !== 'tong' ? '' : oChenhLech(v ?? null)) },
    {
      title: 'Căn cứ', dataIndex: 'canCu',
      render: (v, d) => (d.laNhom ? '' : <span>{v}{d.luuY && <><br /><Text type="warning" style={{ fontSize: 12 }}>{d.luuY}</Text></>}</span>),
    },
  ]
  return (
    <>
      <Table<DongHien> className="bang-gon" size="small" bordered pagination={false} rowKey="k" dataSource={rows} columns={columns} scroll={{ x: 790 }}
        rowClassName={(d) => (d.laNhom ? 'rs-nhom' : '')} />
      {kq.ghiChu.map((g, i) => <Text key={i} type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 4 }}>* {g}</Text>)}
      
    </>
  )
}

interface KetQuaTruong {
  dv: DonVi
  cap: CapHoc
  quyMo?: QuyMoTruong
  daKhaiQuyMo: boolean
  xacNhan?: XacNhanRaSoat
  canCu: CanCuTruong
  kq: KetQuaTt100
}

/** Biểu tổng hợp toàn phường theo từng cấp học (Phòng VHXH, Quản trị): bảng theo cấp + bảng từng vị trí của mỗi cấp */
function BieuTongHopCap({ ds }: { ds: TongHopCap[] }) {
  const tongPhuong = ds.reduce((t, c) => ({
    dm: t.dm + c.tong.dm, dmCu: t.dmCu + c.tong.dmCu, cm: t.cm + c.tong.cm,
    cmNgoai: t.cmNgoai + c.tong.cmNgoai, cmToanTruong: t.cmToanTruong + c.tong.cmToanTruong, cmVC: t.cmVC + c.tong.cmVC, cmHD: t.cmHD + c.tong.cmHD,
  }), { dm: 0, dmCu: 0, cm: 0, cmNgoai: 0, cmToanTruong: 0, cmVC: 0, cmHD: 0 })
  const cotSo = (title: string, key: string, w = 95) => ({ title, key, width: w, align: 'center' as const })
  const bangCap: ColumnsType<TongHopCap | { cap: 'TONG' }> = [
    { title: 'Cấp học', key: 'cap', width: 140, render: (_, c) => ('soTruong' in c ? TEN_CAP[c.cap] : <b>Toàn phường</b>) },
    { ...cotSo('Số trường', 'st'), render: (_, c) => ('soTruong' in c ? c.soTruong : ds.reduce((t, x) => t + x.soTruong, 0)) },
    { ...cotSo('Đã gửi', 'dg'), render: (_, c) => ('soTruong' in c ? c.daGui : ds.reduce((t, x) => t + x.daGui, 0)) },
    { ...cotSo('Định mức TT 100', 'dm', 110), render: (_, c) => <b>{fmt('soTruong' in c ? c.tong.dm : lam1(tongPhuong.dm))}</b> },
    { ...cotSo('Định mức cũ', 'dmcu'), render: (_, c) => fmt('soTruong' in c ? c.tong.dmCu : lam1(tongPhuong.dmCu)) },
    { ...cotSo('Có mặt', 'cm'), render: (_, c) => fmt('soTruong' in c ? c.tong.cm : lam1(tongPhuong.cm)) },
    { ...cotSo('Thừa (+) / thiếu (-)', 'cl', 120), render: (_, c) => oChenhLech('soTruong' in c ? c.tong.cl : lam1(tongPhuong.cm - tongPhuong.dm)) },
    { ...cotSo('Ngoài định mức (BV, PV...)', 'ngoai', 110), render: (_, c) => fmt('soTruong' in c ? c.tong.cmNgoai : tongPhuong.cmNgoai) },
    { ...cotSo('Tổng số người hiện có', 'toan', 130), render: (_, c) => oToanTruong('soTruong' in c ? c.tong : tongPhuong) },
  ]
  const bangViTri = (c: TongHopCap) => {
    // Cột "Toàn cấp" đứng trước, sau đó từng trường của cấp
    const theoNhom = (n: NhomTt100): DongHien[] => {
      const ct = c.dong.filter((d) => d.nhom === n)
      return ct.length ? [{ k: 'nhom-' + n, laNhom: true, ten: TEN_NHOM_TT100[n] } as DongHien, ...ct.map((d) => ({ ...d, k: d.k }))] : []
    }
    const dong: DongHien[] = [
      { k: 'toan', ten: 'TỔNG SỐ NGƯỜI HIỆN CÓ', nhom: 'NGOAI', cm: c.tong.cmToanTruong, cmVC: c.tong.cmVC, cmHD: c.tong.cmHD, cl: null },
      { k: 'tong', ten: 'CỘNG (I + II + III)', dm: c.tong.dm, dmCu: c.tong.dmCu, cm: c.tong.cm, cl: c.tong.cl },
      ...(['QUAN_LY', 'GIAO_VIEN', 'HO_TRO', 'NGOAI'] as NhomTt100[]).flatMap(theoNhom),
    ]
    // Từng trường: định mức, có mặt, thừa / thiếu của đúng dòng đó (dòng tổng lấy tổng của trường)
    const theoTruong = c.truongs.map((t) => ({ ten: t.ten, tong: t.kq.tong, m: new Map(t.kq.dong.map((d) => [d.key, d])) }))
    const oTruong = (t: (typeof theoTruong)[number], d: DongHien, cot: 'dm' | 'cm' | 'cl') => {
      if (d.laNhom) return ''
      if (d.k === 'toan') return cot === 'cm' ? fmt(t.tong.cmToanTruong) : ''
      if (d.k === 'tong') return cot === 'cl' ? oChenhLech(t.tong.cl) : <b>{fmt(t.tong[cot])}</b>
      const x = t.m.get(d.k)
      if (!x) return ''
      if (cot === 'dm') return x.nhom === 'NGOAI' || x.dmChung ? '-' : fmt(x.dm)
      if (cot === 'cm') return x.cm == null ? '-' : x.cm ? fmt(x.cm) : <Text type="secondary">0</Text>
      return oChenhLech(x.cl)
    }
    return (
      <Table<DongHien>
        className="bang-gon" size="small" bordered pagination={false} rowKey="k" dataSource={dong} scroll={{ x: 490 + theoTruong.length * 144 }} sticky={{ offsetHeader: 0 }}
        rowClassName={(d) => (d.laNhom ? 'rs-nhom' : d.k === 'tong' || d.k === 'toan' ? 'rs-tong' : '')}
        columns={[
          { title: 'Vị trí', dataIndex: 'ten', width: 220, fixed: 'left', render: (v, d) => (d.laNhom || d.k === 'tong' || d.k === 'toan' ? <b>{v}</b> : d.cha && !d.danhSo ? <span className="rs-con">{v}</span> : v) },
          {
            title: `Toàn cấp (${c.soTruong} trường)`, key: 'toanCap', align: 'center' as const, className: 'cm-nhucau cm-dau',
            children: [
              { title: 'Định mức TT 100', dataIndex: 'dm', width: 64, align: 'center', className: 'cm-nhucau cm-dau', render: (v, d) => (d.laNhom ? '' : d.nhom === 'NGOAI' || d.dmChung ? '-' : d.cha ? fmt(v) : <b>{fmt(v)}</b>) },
              { title: 'Định mức cũ', dataIndex: 'dmCu', width: 60, align: 'center', className: 'cm-nhucau', render: (v, d) => (d.laNhom ? '' : v == null ? '-' : fmt(v)) },
              {
                title: 'Có mặt', dataIndex: 'cm', width: 76, align: 'center', className: 'cm-nhucau',
                render: (v, d) => (d.laNhom ? '' : v == null ? '-' : <span>{fmt(v)}{d.cmVC != null && v > 0 && <><br /><Text type="secondary" style={{ fontSize: 11 }}>BC {fmt(d.cmVC)} · HĐ {fmt(d.cmHD)}</Text></>}</span>),
              },
              { title: 'Thừa / thiếu', dataIndex: 'cl', width: 70, align: 'center', className: 'cm-nhucau', render: (v, d) => (d.laNhom ? '' : oChenhLech(v ?? null)) },
            ],
          },
          ...theoTruong.map((t, i) => ({
            title: <Tooltip title={t.ten}><span>{tenGon(t.ten)}</span></Tooltip>, key: 't' + i, align: 'center' as const, className: 'cm-dau',
            children: [
              { title: 'ĐM', key: `t${i}dm`, width: 46, align: 'center' as const, className: 'cm-dau', render: (_: unknown, d: DongHien) => oTruong(t, d, 'dm') },
              { title: 'Có mặt', key: `t${i}cm`, width: 48, align: 'center' as const, render: (_: unknown, d: DongHien) => oTruong(t, d, 'cm') },
              { title: '±', key: `t${i}cl`, width: 50, align: 'center' as const, render: (_: unknown, d: DongHien) => oTruong(t, d, 'cl') },
            ],
          })),
        ]}
      />
    )
  }
  return (
    <Tabs
      items={[
        { key: 'tong', label: 'Toàn phường', children: <Table size="small" bordered pagination={false} rowKey={(c) => ('soTruong' in c ? c.cap : 'TONG')} dataSource={[{ cap: 'TONG' as const }, ...ds]} columns={bangCap} scroll={{ x: 950 }} className="bang-gon" /> },
        ...ds.map((c) => ({ key: c.cap, label: TEN_CAP[c.cap], children: bangViTri(c) })),
      ]}
    />
  )
}

/** Tên trường rút gọn cho tiêu đề cột hẹp: bỏ chữ "Trường", viết tắt mầm non, tiểu học; tên đầy đủ xem khi rê chuột */
const tenGon = (ten: string) => ten.replace(/^Trường\s+/i, '').replace(/^Mầm non\s+/i, 'MN ').replace(/^Tiểu học\s+/i, 'TH ')

const lietKeTruong = (ds: TruongLech[], mau: string) => (ds.length
  ? ds.map((x, i) => <span key={x.ten}>{i > 0 && '; '}{x.ten} <b style={{ color: mau }}>({fmt(x.so)})</b></span>)
  : <Text type="secondary">-</Text>)

/**
 * Cân đối thừa, thiếu từng vị trí, từng môn giữa các trường cùng cấp và gợi ý điều tiết, biệt phái, dạy liên trường
 * (nhiệm vụ của UBND phường tại Công văn 8740/SGDĐT-TCCB, mục 3c)
 */
function BangDieuTiet({ ds }: { ds: DieuTietCap[] }) {
  const cotViTri: ColumnsType<ViTriDieuTiet | { key: 'tong' }> = [
    { title: 'Vị trí, môn', key: 'ten', width: 170, render: (_, v) => ('ten' in v ? v.ten : <b>CỘNG</b>) },
    { title: 'Định mức TT 100', key: 'dm', width: 64, align: 'center', render: (_, v) => ('ten' in v ? fmt(v.dm) : '') },
    { title: 'Có mặt', key: 'cm', width: 56, align: 'center', render: (_, v) => ('ten' in v ? fmt(v.cm) : '') },
  ]
  return (
    <Tabs
      items={ds.map((c) => ({
        key: c.cap,
        label: `${TEN_CAP[c.cap]}${c.viTri.length ? ` (${c.viTri.length})` : ''}`,
        children: !c.viTri.length ? <Alert type="success" showIcon title="Không có vị trí nào thừa hoặc thiếu từ 0,5 người trở lên." /> : (
          <>
            <Table<ViTriDieuTiet | { key: 'tong' }>
              className="bang-gon" size="small" bordered pagination={false} rowKey="key" scroll={{ x: 1002 }} style={{ marginBottom: 12 }}
              rowClassName={(v) => ('ten' in v ? '' : 'rs-tong')}
              dataSource={[{ key: 'tong' as const }, ...c.viTri]}
              columns={[
                ...cotViTri,
                { title: 'Thừa', key: 'thua', width: 56, align: 'center', render: (_, v) => { const x = 'ten' in v ? v.tongThua : c.tongThua; return x ? <b style={{ color: MAU_THUA }}>+{fmt(x)}</b> : '' } },
                { title: 'Trường thừa', key: 'dsThua', width: 200, render: (_, v) => ('ten' in v ? lietKeTruong(v.thua, MAU_THUA) : '') },
                { title: 'Thiếu', key: 'thieu', width: 56, align: 'center', render: (_, v) => { const x = 'ten' in v ? v.tongThieu : c.tongThieu; return x ? <b style={{ color: MAU_THIEU }}>-{fmt(x)}</b> : '' } },
                { title: 'Trường thiếu', key: 'dsThieu', width: 200, render: (_, v) => ('ten' in v ? lietKeTruong(v.thieu, MAU_THIEU) : '') },
                {
                  title: 'Sau điều tiết còn thiếu (cần hợp đồng, tuyển)', key: 'hd', width: 200,
                  render: (_, v) => ('ten' in v
                    ? (v.canHopDong ? <span><b>{v.canHopDong}</b> người: {lietKeTruong(v.conThieu, MAU_THIEU)}</span> : <Text type="secondary">-</Text>)
                    : <b>{c.canHopDong} người</b>),
                },
              ]}
            />
            <Typography.Title level={5} style={{ marginTop: 0 }}>Gợi ý phương án điều tiết</Typography.Title>
            {c.buoc.length ? (
              <Table
                size="small" bordered pagination={false} rowKey={(b) => `${b.viTri}|${b.tu}|${b.den}|${b.hinhThuc}`} scroll={{ x: 860 }} dataSource={c.buoc} className="bang-gon"
                columns={[
                  { title: 'Vị trí, môn', dataIndex: 'viTri', width: 170 },
                  { title: 'Từ trường (đang thừa)', dataIndex: 'tu', width: 220 },
                  { title: 'Đến trường (đang thiếu)', dataIndex: 'den', width: 220 },
                  { title: 'Hình thức', dataIndex: 'hinhThuc', width: 150, render: (h: keyof typeof TEN_HINH_THUC) => <Tag color={h === 'DIEU_DONG' ? 'blue' : 'gold'} style={{ marginInlineEnd: 0 }}>{TEN_HINH_THUC[h]}</Tag> },
                  { title: 'Số người', dataIndex: 'so', width: 64, align: 'center', render: (v: number) => fmt(v) },
                  { title: 'Tiết/tuần', dataIndex: 'tiet', width: 64, align: 'center', render: (v?: number) => v ?? '' },
                ]}
              />
            ) : <Text type="secondary">Không có vị trí nào vừa có trường thừa vừa có trường thiếu để điều tiết.</Text>}
          </>
        ),
      }))}
    />
  )
}

/** Bảng quy mô lớp, học sinh của trường trong năm học rà soát (lấy từ Quy mô, định mức) */
function BangQuyMo({ cap, quyMo }: { cap: CapHoc; quyMo?: QuyMoTruong }) {
  const khois = KHOI[cap].map((kh) => {
    const o = quyMo?.khoi[kh.ma]
    const lop = o?.soLop ?? 0
    const hs = o?.soHocSinh ?? 0
    return { ma: kh.ma, ten: kh.ten, lop, hs, lop2: Math.min(o?.soLop2Buoi ?? 0, lop), bq: lop ? hs / lop : 0 }
  })
  const tongLop = khois.reduce((s, x) => s + x.lop, 0)
  const tongHs = khois.reduce((s, x) => s + x.hs, 0)
  return (
    <Table size="small" bordered pagination={false} rowKey="ma" scroll={{ x: 520 }}
      dataSource={[{ ma: 'tong', ten: 'Cộng', lop: tongLop, hs: tongHs, lop2: khois.reduce((s, x) => s + x.lop2, 0), bq: tongLop ? tongHs / tongLop : 0 }, ...khois]}
      rowClassName={(r) => (r.ma === 'tong' ? 'rs-tong' : '')}
      columns={[
        { title: cap === 'MAM_NON' ? 'Nhóm, lớp' : 'Khối', dataIndex: 'ten' },
        { title: 'Số lớp', dataIndex: 'lop', align: 'center', width: 80 },
        { title: cap === 'MAM_NON' ? 'Số trẻ' : 'Số học sinh', dataIndex: 'hs', align: 'center', width: 100 },
        ...(CO_HAI_BUOI[cap] ? [{ title: 'Lớp 2 buổi/ngày', dataIndex: 'lop2', align: 'center' as const, width: 120 }] : []),
        { title: 'Bình quân/lớp', dataIndex: 'bq', align: 'center', width: 110, render: (v: number) => fmt(v) },
      ]}
    />
  )
}

/** Chi tiết một trường cho Phòng VHXH, Quản trị: quy mô lấy từ Thông tin trường, căn cứ xác nhận, từng vị trí kèm diễn giải */
function ChiTietTruong({ k, dot }: { k: KetQuaTruong; dot: DotRaSoat }) {
  const { kq } = k
  const khois = KHOI[k.cap].map((kh) => {
    const o = k.quyMo?.khoi[kh.ma]
    const lop = o?.soLop ?? 0
    const hs = o?.soHocSinh ?? 0
    return { ma: kh.ma, ten: kh.ten, lop, hs, lop2: Math.min(o?.soLop2Buoi ?? 0, lop), bq: lop ? hs / lop : 0 }
  })
  const tongLop = khois.reduce((s, x) => s + x.lop, 0)
  const tongHs = khois.reduce((s, x) => s + x.hs, 0)
  const tongLop2 = khois.reduce((s, x) => s + x.lop2, 0)
  const nhom = (n: NhomTt100) => {
    const ds = kq.dong.filter((d) => d.nhom === n && !d.cha)
    return { dm: ds.reduce((s, d) => s + d.dm, 0), cm: ds.reduce((s, d) => s + (d.cm ?? 0), 0), dmCu: ds.reduce((s, d) => s + (d.dmCu ?? 0), 0) }
  }
  const ql = nhom('QUAN_LY'), gv = nhom('GIAO_VIEN'), ht = nhom('HO_TRO')
  const doi = kq.dong.filter((d) => !d.cha && d.dmCu != null && Math.abs(d.dm - (d.dmCu ?? 0)) >= 0.5)
    .sort((a, b) => Math.abs(b.dm - (b.dmCu ?? 0)) - Math.abs(a.dm - (a.dmCu ?? 0))).slice(0, 4)
  const thieu = kq.dong.filter((d) => d.cl != null && d.cl <= -0.5)
  const thua = kq.dong.filter((d) => d.cl != null && d.cl >= 0.5)
  return (
    <>
      {!k.daKhaiQuyMo && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title="Trường chưa khai báo quy mô năm học này ở Thông tin trường - định mức giáo viên chưa có căn cứ." />}
      <Descriptions size="small" bordered column={2} style={{ marginBottom: 12 }}
        items={[
          { key: 'cap', label: 'Cấp học', children: TEN_CAP[k.cap] },
          { key: 'nh', label: 'Năm học (quy mô)', children: dot.namHoc },
          { key: 'ph', label: 'Số phân hiệu', children: `${k.canCu.soPhanHieu} (điểm trường ${k.canCu.soPhanHieu + 1}) - theo Thông tin trường` },
          { key: 'tt', label: 'Tình trạng', children: nhanTrangThaiXacNhan(k, dot) },
          { key: 'kt', label: `${k.cap === 'MAM_NON' ? 'Trẻ' : 'Học sinh'} khuyết tật hòa nhập`, children: k.xacNhan ? k.canCu.soKhuyetTat : <Text type="secondary">chưa xác nhận</Text> },
          { key: 'bt', label: 'Bán trú', children: k.xacNhan ? (k.cap === 'MAM_NON' || k.canCu.coBanTru ? `${k.canCu.soBanTru} ${k.cap === 'MAM_NON' ? 'trẻ' : 'học sinh'}` : 'Không') : <Text type="secondary">chưa xác nhận</Text> },
          ...(k.xacNhan?.nguoiGui ? [{ key: 'ng', label: 'Người gửi', children: `${k.xacNhan.nguoiGui} - ${formatDate(k.xacNhan.guiLuc)}` }] : []),
          ...(k.xacNhan?.ghiChu ? [{ key: 'gc', label: 'Ý kiến của trường', span: 2, children: k.xacNhan.ghiChu }] : []),
        ]}
      />
      <Typography.Title level={5}>1. Quy mô (Thông tin trường)</Typography.Title>
      <Table size="small" bordered pagination={false} rowKey="ma" style={{ marginBottom: 16 }} scroll={{ x: 520 }}
        dataSource={[{ ma: 'tong', ten: 'Cộng', lop: tongLop, hs: tongHs, lop2: tongLop2, bq: tongLop ? tongHs / tongLop : 0 }, ...khois]}
        columns={[
          { title: k.cap === 'MAM_NON' ? 'Nhóm, lớp' : 'Khối', dataIndex: 'ten' },
          { title: 'Số lớp', dataIndex: 'lop', align: 'center', width: 80 },
          { title: k.cap === 'MAM_NON' ? 'Số trẻ' : 'Số học sinh', dataIndex: 'hs', align: 'center', width: 100 },
          ...(CO_HAI_BUOI[k.cap] ? [{ title: 'Lớp 2 buổi/ngày', dataIndex: 'lop2', align: 'center' as const, width: 120 }] : []),
          { title: 'Bình quân/lớp', dataIndex: 'bq', align: 'center', width: 110, render: (v: number) => fmt(v) },
        ]}
      />
      <Typography.Title level={5}>2. Định mức từng vị trí theo TT 100 và diễn giải</Typography.Title>
      <BangChiTiet kq={kq} />
      <Typography.Title level={5} style={{ marginTop: 16 }}>3. Diễn giải kết quả</Typography.Title>
      <ul style={{ paddingLeft: 20, margin: 0 }}>
        <li>Định mức theo TT 100 là <b>{fmt(kq.tong.dm)}</b> người = cán bộ quản lý {fmt(ql.dm)} + giáo viên {fmt(gv.dm)} + nhân sự hỗ trợ {fmt(ht.dm)}. Định mức cũ (TT 19/20) là {fmt(kq.tong.dmCu)}, {kq.tong.dm >= kq.tong.dmCu ? 'tăng' : 'giảm'} {fmt(Math.abs(kq.tong.dm - kq.tong.dmCu))}.</li>
        {doi.length > 0 && <li>Thay đổi lớn nhất so với định mức cũ: {doi.map((d) => `${d.ten} (${fmt(d.dmCu)} → ${fmt(d.dm)})`).join('; ')}.</li>}
        <li>Có mặt hiện tại {fmt(kq.tong.cm)} người (cán bộ quản lý {fmt(ql.cm)}, giáo viên {fmt(gv.cm)}, hỗ trợ {fmt(ht.cm)}): <b>{Math.abs(kq.tong.cl) < 0.05 ? 'đúng định mức' : kq.tong.cl > 0 ? `thừa ${fmt(kq.tong.cl)}` : `thiếu ${fmt(-kq.tong.cl)}`}</b>.</li>
        {thieu.length > 0 && <li>Vị trí còn thiếu: {thieu.map((d) => `${d.ten} (${fmt(d.cl)})`).join('; ')}.</li>}
        {thua.length > 0 && <li>Vị trí đang thừa: {thua.map((d) => `${d.ten} (+${fmt(d.cl)})`).join('; ')}.</li>}
        <li>Số có mặt lấy từ hồ sơ nhân sự đang công tác tại trường (biên chế và hợp đồng, kể cả hợp đồng lao động theo Nghị định 235/2026); vị trí chưa có trong khung của phần mềm thì để trống.</li>
      </ul>
    </>
  )
}

const nhanTrangThaiXacNhan = (k: KetQuaTruong, dot: DotRaSoat) =>
  k.xacNhan ? <Tag color="success">Đã gửi {formatDate(k.xacNhan.guiLuc)}</Tag>
    : soNgayDenHan(dot.hanHoanThanh) < 0 ? <Tag color="error">Quá hạn, chưa gửi</Tag> : <Tag color="warning">Chưa gửi - số liệu mặc định</Tag>

function ModalDot({ mo, dot, dong }: { mo: boolean; dot?: DotRaSoat; dong: () => void }) {
  const [form] = Form.useForm()
  const taoDot = useRaSoatTt100Store((s) => s.taoDot)
  const suaDot = useRaSoatTt100Store((s) => s.suaDot)
  return (
    <Modal
      open={mo} onCancel={dong} destroyOnHidden title={dot ? 'Sửa đợt rà soát' : 'Mở đợt rà soát định mức theo TT 100'}
      okText={dot ? 'Lưu' : 'Mở đợt'} cancelText="Hủy" onOk={() => form.submit()}
    >
      <Form
        form={form} layout="vertical"
        initialValues={dot
          ? { ten: dot.ten, namHoc: dot.namHoc, han: dayjs(dot.hanHoanThanh), hanTt99: dot.hanTt99 ? dayjs(dot.hanTt99) : undefined, ghiChu: dot.ghiChu }
          : { ten: TEN_DOT_MAC_DINH, namHoc: namHocHienHanh(), han: dayjs().add(7, 'day') }}
        onFinish={(v) => {
          const gt = { ten: String(v.ten).trim(), namHoc: v.namHoc as string, hanHoanThanh: (v.han as dayjs.Dayjs).format('YYYY-MM-DD'), hanTt99: v.hanTt99 ? (v.hanTt99 as dayjs.Dayjs).format('YYYY-MM-DD') : undefined, ghiChu: v.ghiChu?.trim() || undefined }
          if (dot) suaDot(dot.id, gt); else taoDot(gt)
          dong()
        }}
      >
        <Form.Item name="ten" label="Tên đợt" rules={[{ required: true, message: 'Nhập tên đợt' }]}><Input /></Form.Item>
        <Form.Item name="namHoc" label="Năm học lấy quy mô trường lớp" rules={[{ required: true }]}>
          <Select options={dsNamHoc().map((n) => ({ value: n, label: n }))} />
        </Form.Item>
        <Form.Item name="han" label="Hạn hoàn thành của các trường (rà soát định mức TT 100)" rules={[{ required: true, message: 'Chọn hạn hoàn thành' }]}>
          <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="hanTt99" label="Hạn rà soát chế độ làm việc TT 99 (bỏ trống = cùng hạn trên)">
          <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="ghiChu" label="Ghi chú / yêu cầu của thành phố (nếu có)"><Input.TextArea rows={3} /></Form.Item>
      </Form>
    </Modal>
  )
}

/**
 * Rà soát định mức số lượng người làm việc theo Thông tư 100/2026/TT-BGDĐT theo yêu cầu của thành phố.
 * Quản trị mở đợt và đặt hạn; trường kiểm tra, bổ sung căn cứ, xác nhận gửi; Phòng VHXH tổng hợp, xuất Excel.
 */
export default function RaSoatTt100Tab() {
  const { message } = App.useApp()
  const { scopeDonViId, laQuanTri } = useAuth()
  const { trongPhamVi } = usePhamVi()
  const donVis = useDanhMucStore((s) => s.donVis)
  const quyMos = useDanhMucStore((s) => s.quyMoTruongs)
  const truongPhongVhxh = useDanhMucStore((s) => s.truongPhongVhxh)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const dots = useRaSoatTt100Store((s) => s.dots)
  const xacNhans = useRaSoatTt100Store((s) => s.xacNhans)
  const suaDot = useRaSoatTt100Store((s) => s.suaDot)
  const xoaDot = useRaSoatTt100Store((s) => s.xoaDot)
  const guiXacNhan = useRaSoatTt100Store((s) => s.guiXacNhan)
  const huyXacNhan = useRaSoatTt100Store((s) => s.huyXacNhan)

  const dsDot = useMemo(() => [...dots].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [dots])
  const [dotId, setDotId] = useState<string | undefined>()
  const dot = dsDot.find((d) => d.id === dotId) ?? dotDangMo(dots)[0] ?? dsDot[0]
  const [moModal, setMoModal] = useState<'tao' | 'sua' | null>(null)
  const [nhap, setNhap] = useState<{ dotId: string; v: CanCuTruong; ghiChu: string } | undefined>()
  const [dangXuat, setDangXuat] = useState(false)
  const [chiTiet, setChiTiet] = useState<string | undefined>()
  // Tài khoản cấp phường (Phòng VHXH, Lãnh đạo) và Quản trị: cùng một giao diện tổng hợp, xem chi tiết, xuất Excel
  const coQuyenQuanLy = laQuanTri || !scopeDonViId

  const layCd = useMemo(() => {
    const m = new Map(chucDanhs.map((c) => [c.id, c]))
    return (id?: string): ChucDanhTra | undefined => (id ? m.get(id) : undefined)
  }, [chucDanhs])

  const truongs = useMemo(
    () => donVis.filter((d) => d.active && laCapHoc(d.loai) && trongPhamVi(d.id)).sort(soSanhTruong),
    [donVis, trongPhamVi],
  )

  /** Kết quả từng trường: dùng căn cứ đã xác nhận; chưa gửi thì dùng bản đang nhập (trường mình) hoặc mặc định */
  const ketQua = useMemo<KetQuaTruong[]>(() => {
    if (!dot) return []
    return truongs.map((dv) => {
      const cap = dv.loai as CapHoc
      const qmLuu = quyMos.find((q) => q.id === idQuyMo(dv.id, dot.namHoc))
      const qm: QuyMoTruong = qmLuu ?? { id: idQuyMo(dv.id, dot.namHoc), donViId: dv.id, namHoc: dot.namHoc, khoi: {}, createdAt: '', updatedAt: '' }
      const xn = xacNhans.find((x) => x.id === idXacNhan(dot.id, dv.id))
      const dangNhap = nhap && nhap.dotId === dot.id && dv.id === scopeDonViId ? nhap.v : undefined
      // Số phân hiệu lấy từ trang Thông tin trường (không nhập lại ở đây); khuyết tật, bán trú do trường xác nhận
      const phanHieu = phanHieuMacDinh(qmLuu)
      const canCu: CanCuTruong = { ...(dangNhap ?? (xn
        ? { soPhanHieu: 0, soKhuyetTat: xn.soKhuyetTat, coBanTru: xn.coBanTru, soBanTru: xn.soBanTru }
        : cap === 'MAM_NON'
          // Mầm non đều có bếp, tổ chức bán trú: chưa xác nhận thì tạm lấy toàn bộ số trẻ trong quy mô, trường chỉnh lại khi xác nhận
          ? { ...CAN_CU_MAC_DINH, coBanTru: true, soBanTru: Object.values(qm.khoi).reduce((t, k) => t + (k?.soHocSinh || 0), 0) }
          : CAN_CU_MAC_DINH)), soPhanHieu: phanHieu }
      const nhanSu = vienChucs.filter((v) => v.donViId === dv.id)
      const kqCu = tinhDinhMuc(cap, qm, nhanSu, layCd)
      return { dv, cap, quyMo: qmLuu, daKhaiQuyMo: !!qmLuu, xacNhan: xn, canCu, kq: tinhDinhMucTt100(cap, qm, canCu, kqCu) }
    })
  }, [dot, truongs, quyMos, vienChucs, xacNhans, layCd, nhap, scopeDonViId])

  const daGui = ketQua.filter((k) => k.xacNhan).length
  const nhanTrangThai = (k: KetQuaTruong) => {
    if (k.xacNhan) return <Tag color="success">Đã gửi {formatDate(k.xacNhan.guiLuc)}</Tag>
    if (dot && soNgayDenHan(dot.hanHoanThanh) < 0) return <Tag color="error">Quá hạn, chưa gửi</Tag>
    return <Tag color="warning">Chưa gửi</Tag>
  }

  const xuatExcel = async () => {
    if (!dot) return
    setDangXuat(true)
    try {
      const rows: Record<string, string | number>[] = []
      for (const k of ketQua) {
        rows.push({
          'Trường': k.dv.ten, 'Cấp học': TEN_CAP[k.cap], 'Nhóm': '', 'Vị trí': `CỘNG (có định mức); tổng số người hiện có ${k.kq.tong.cmToanTruong}`,
          'Định mức TT 100': k.kq.tong.dm, 'Định mức cũ': k.kq.tong.dmCu, 'Có mặt': k.kq.tong.cm,
          'Biên chế': k.kq.tong.cmVC, 'Hợp đồng': k.kq.tong.cmHD, 'Thừa (+)/thiếu (-)': k.kq.tong.cl,
          'Căn cứ': '', 'Tình trạng': k.xacNhan ? `Đã gửi ${formatDate(k.xacNhan.guiLuc)}` : 'Chưa xác nhận',
        })
        for (const d of k.kq.dong) {
          rows.push({
            'Trường': k.dv.ten, 'Cấp học': TEN_CAP[k.cap], 'Nhóm': TEN_NHOM_TT100[d.nhom], 'Vị trí': d.ten,
            'Định mức TT 100': d.nhom === 'NGOAI' || d.dmChung ? '' : d.dm, 'Định mức cũ': d.dmCu ?? '', 'Có mặt': d.cm ?? '',
            'Biên chế': d.cmVC ?? '', 'Hợp đồng': d.cmHD ?? '', 'Thừa (+)/thiếu (-)': d.cl ?? '',
            'Căn cứ': d.canCu, 'Tình trạng': k.xacNhan ? `Đã gửi ${formatDate(k.xacNhan.guiLuc)}` : 'Chưa xác nhận',
          })
        }
      }
      await exportToExcel(rows, `Ra-soat-dinh-muc-TT100-${dot.namHoc}`, 'Rà soát TT 100', [
        'RÀ SOÁT ĐỊNH MỨC SỐ LƯỢNG NGƯỜI LÀM VIỆC THEO THÔNG TƯ 100/2026/TT-BGDĐT',
        `Năm học ${dot.namHoc} - hạn hoàn thành ${dayjs(dot.hanHoanThanh).format('DD/MM/YYYY')}`,
      ])
    } finally {
      setDangXuat(false)
    }
  }

  /** Biểu tổng hợp: mỗi trường một dòng, đúng các cột đang hiển thị trên bảng tổng hợp */
  const xuatExcelTongHop = async () => {
    if (!dot) return
    setDangXuat(true)
    try {
      const tinhTrang = (k: KetQuaTruong) => k.xacNhan ? `Đã gửi ${formatDate(k.xacNhan.guiLuc)}` : soNgayDenHan(dot.hanHoanThanh) < 0 ? 'Quá hạn, chưa gửi' : 'Chưa gửi'
      const rows: Record<string, string | number>[] = ketQua.map((k, i) => ({
        'STT': i + 1, 'Trường': k.dv.ten, 'Cấp học': TEN_CAP[k.cap], 'Tình trạng': tinhTrang(k),
        'Định mức TT 100': k.kq.tong.dm, 'Định mức cũ': k.kq.tong.dmCu, 'Có mặt': k.kq.tong.cm, 'Thừa (+)/thiếu (-)': k.kq.tong.cl ?? '',
        'Ngoài định mức': k.kq.tong.cmNgoai, 'Tổng số người hiện có': k.kq.tong.cmToanTruong, 'Biên chế': k.kq.tong.cmVC, 'Hợp đồng': k.kq.tong.cmHD,
      }))
      const t = ketQua.reduce((x, k) => ({
        dm: x.dm + k.kq.tong.dm, dmCu: x.dmCu + k.kq.tong.dmCu, cm: x.cm + k.kq.tong.cm,
        ng: x.ng + k.kq.tong.cmNgoai, toan: x.toan + k.kq.tong.cmToanTruong, vc: x.vc + k.kq.tong.cmVC, hd: x.hd + k.kq.tong.cmHD,
      }), { dm: 0, dmCu: 0, cm: 0, ng: 0, toan: 0, vc: 0, hd: 0 })
      rows.unshift({
        'STT': '', 'Trường': 'CỘNG TOÀN PHƯỜNG', 'Cấp học': '', 'Tình trạng': `Đã gửi ${daGui}/${ketQua.length} trường`,
        'Định mức TT 100': Math.round(t.dm * 10) / 10, 'Định mức cũ': Math.round(t.dmCu * 10) / 10, 'Có mặt': Math.round(t.cm * 10) / 10,
        'Thừa (+)/thiếu (-)': Math.round((t.cm - t.dm) * 10) / 10,
        'Ngoài định mức': t.ng, 'Tổng số người hiện có': t.toan, 'Biên chế': t.vc, 'Hợp đồng': t.hd,
      })
      await exportToExcel(rows, `Tong-hop-ra-soat-TT100-${dot.namHoc}`, 'Tổng hợp', [
        'TỔNG HỢP RÀ SOÁT ĐỊNH MỨC SỐ LƯỢNG NGƯỜI LÀM VIỆC THEO THÔNG TƯ 100/2026/TT-BGDĐT',
        `Năm học ${dot.namHoc} - hạn hoàn thành ${dayjs(dot.hanHoanThanh).format('DD/MM/YYYY')}`,
      ])
    } finally {
      setDangXuat(false)
    }
  }

  /** Biểu in A4 ngang: trang toàn phường theo cấp, mỗi cấp một trang - từng vị trí, toàn cấp và từng trường */
  const xuatExcelTheoCap = async () => {
    if (!dot) return
    setDangXuat(true)
    try {
      await xuatExcelTongHopCapTt100(tongHopTheoCap(ketQua).map((c) => ({ ...c, tenCap: TEN_CAP[c.cap] })), dot.namHoc, truongPhongVhxh)
    } finally {
      setDangXuat(false)
    }
  }

  /** Cân đối thừa, thiếu từng vị trí giữa các trường cùng cấp */
  const dieuTiet = useMemo(() => tongHopTheoCap(ketQua).map((c) => phuongAnDieuTiet(c.cap, c.truongs)), [ketQua])
  const xuatExcelDieuTiet = async () => {
    if (!dot) return
    setDangXuat(true)
    try {
      await xuatExcelDieuTietTt100(dieuTiet.map((c) => ({ ...c, tenCap: TEN_CAP[c.cap] })), dot.namHoc, truongPhongVhxh)
    } finally {
      setDangXuat(false)
    }
  }

  const khungDot = (
    <Space wrap style={{ marginBottom: 12 }}>
      <Select
        style={{ minWidth: 340 }} placeholder="Chưa có đợt rà soát" value={dot?.id} onChange={setDotId}
        options={dsDot.map((d) => ({ value: d.id, label: `${d.ten}${d.dangMo ? '' : ' (đã đóng)'}` }))}
      />
      {laQuanTri && <Button type="primary" icon={<PlusOutlined />} onClick={() => setMoModal('tao')}>Mở đợt rà soát</Button>}
      {laQuanTri && dot && <Button onClick={() => setMoModal('sua')}>Sửa hạn, nội dung</Button>}
      {laQuanTri && dot && (
        <Button onClick={() => suaDot(dot.id, { dangMo: !dot.dangMo })}>{dot.dangMo ? 'Đóng đợt' : 'Mở lại đợt'}</Button>
      )}
      {laQuanTri && dot && (
        <Popconfirm title="Xoá đợt rà soát?" description="Xoá luôn các xác nhận của trường trong đợt này." okText="Xoá" cancelText="Hủy" onConfirm={() => { xoaDot(dot.id); setDotId(undefined) }}>
          <Button danger>Xoá đợt</Button>
        </Popconfirm>
      )}
    </Space>
  )

  if (!dot) {
    return (
      <>
        {khungDot}
        <Alert
          type="info" showIcon
          title="Chưa có đợt rà soát định mức theo Thông tư 100/2026/TT-BGDĐT"
          description={laQuanTri ? 'Bấm "Mở đợt rà soát" để đặt hạn hoàn thành; các trường sẽ thấy việc cần làm ở trang Tổng quan.' : 'Quản trị sẽ mở đợt và đặt hạn hoàn thành khi thành phố yêu cầu.'}
        />
        {moModal && <ModalDot mo dot={undefined} dong={() => setMoModal(null)} />}
      </>
    )
  }

  const thongTinDot = (
    <Alert
      style={{ marginBottom: 12 }} showIcon
      type={!dot.dangMo ? 'info' : soNgayDenHan(dot.hanHoanThanh) < 0 ? 'error' : soNgayDenHan(dot.hanHoanThanh) <= 3 ? 'warning' : 'info'}
      title={<span>{dot.ten} - năm học {dot.namHoc} - <b>{dot.dangMo ? chuHan(dot.hanHoanThanh) : 'đợt đã đóng'}</b></span>}
      description={dot.ghiChu}
    />
  )

  // ── Tài khoản trường: rà soát và xác nhận của trường mình ──
  if (scopeDonViId) {
    const k = ketQua.find((x) => x.dv.id === scopeDonViId)
    if (!k) return <>{khungDot}<Alert type="warning" showIcon title="Đơn vị của tài khoản không thuộc khối trường học nên không thuộc phạm vi rà soát." /></>
    const cap = k.cap
    const cc = nhap && nhap.dotId === dot.id ? nhap.v : k.canCu
    const ghiChu = nhap && nhap.dotId === dot.id ? nhap.ghiChu : (k.xacNhan?.ghiChu ?? '')
    const dat = (p: Partial<CanCuTruong>, g = ghiChu) => setNhap({ dotId: dot.id, v: { ...cc, ...p }, ghiChu: g })
    const gui = () => {
      guiXacNhan({
        dotId: dot.id, donViId: k.dv.id, ...cc, ghiChu: ghiChu.trim() || undefined,
        tongDinhMuc: k.kq.tong.dm, tongCoMat: k.kq.tong.cm, dinhMucCu: k.kq.tong.dmCu,
      })
      setNhap(undefined)
      message.success('Đã gửi xác nhận rà soát về Phòng Văn hóa - Xã hội')
    }
    return (
      <>
        {khungDot}
        {thongTinDot}
        {!k.daKhaiQuyMo && (
          <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={`Đơn vị chưa khai báo quy mô năm học ${dot.namHoc}`} description='Vào mục "Quy mô, định mức" khai báo số lớp, số học sinh trước khi gửi rà soát để định mức giáo viên được tính đúng.' />
        )}
        <Steps
          size="small" style={{ marginBottom: 12 }} current={k.xacNhan ? 3 : k.daKhaiQuyMo ? 1 : 0}
          items={[{ title: 'Quy mô và căn cứ' }, { title: 'Đối chiếu định mức' }, { title: k.xacNhan ? `Đã gửi ${formatDate(k.xacNhan.guiLuc)}` : 'Xác nhận gửi' }]}
        />
        <Card size="small" title={`Bước 1. Quy mô và căn cứ của ${k.dv.ten} (${TEN_CAP[cap]})`} style={{ marginBottom: 12 }}>
          <BangQuyMo cap={cap} quyMo={k.quyMo} />
          <Text type="secondary" style={{ display: 'block', fontSize: 12, margin: '4px 0 12px' }}>Số lớp, số học sinh năm học {dot.namHoc} lấy từ thẻ "Định mức, chỉ tiêu & cơ cấu VTVL" - sai thì sửa ở đó, không nhập lại ở đây.</Text>
          <Space wrap size={[24, 12]} align="start">
            <span>Số phân hiệu (theo Thông tin trường):<br /><b>{cc.soPhanHieu}</b> <Text type="secondary" style={{ fontSize: 12 }}>(điểm trường {cc.soPhanHieu + 1}) - sửa ở mục Thông tin trường</Text></span>
            <span>Số {cap === 'MAM_NON' ? 'trẻ' : 'học sinh'} khuyết tật học hòa nhập:<br /><InputNumber min={0} value={cc.soKhuyetTat} onChange={(v) => dat({ soKhuyetTat: v ?? 0 })} disabled={!dot.dangMo} /></span>
            {cap !== 'MAM_NON' && (
              <span>Có ăn, ở tập trung cho học sinh bán trú:<br /><Switch checked={cc.coBanTru} onChange={(v) => dat({ coBanTru: v })} disabled={!dot.dangMo} /></span>
            )}
            <span>Số {cap === 'MAM_NON' ? 'trẻ ăn bán trú buổi trưa' : 'học sinh bán trú'}:<br /><InputNumber min={0} value={cc.soBanTru} onChange={(v) => dat({ soBanTru: v ?? 0 })} disabled={!dot.dangMo || (cap !== 'MAM_NON' && !cc.coBanTru)} /></span>
          </Space>
        </Card>
        <Card size="small" title="Bước 2. Đối chiếu định mức mới (TT 100) - định mức cũ (TT 19, TT 20) - có mặt" style={{ marginBottom: 12 }}>
          <BangChiTiet kq={k.kq} />
        </Card>
        <Card size="small" title="Bước 3. Ý kiến của đơn vị và xác nhận gửi"
          extra={k.xacNhan ? <Tag color="success">Đã gửi {formatDate(k.xacNhan.guiLuc)}</Tag> : <Tag color="warning">Chưa gửi</Tag>}>
          <Text type="secondary">Ý kiến, đề xuất của đơn vị (vị trí thừa, thiếu; đề nghị điều động, hợp đồng...):</Text>
          <Input.TextArea rows={2} value={ghiChu} onChange={(e) => dat({}, e.target.value)} disabled={!dot.dangMo} style={{ marginTop: 4 }} />
          <Space style={{ marginTop: 12 }}>
            <Popconfirm title={k.xacNhan ? 'Gửi lại xác nhận rà soát?' : 'Xác nhận số liệu rà soát và gửi về Phòng VHXH?'} okText="Gửi" cancelText="Hủy" onConfirm={gui} disabled={!dot.dangMo}>
              <Button type="primary" icon={<SendOutlined />} disabled={!dot.dangMo}>{k.xacNhan ? 'Gửi lại xác nhận' : 'Xác nhận và gửi'}</Button>
            </Popconfirm>
            {!dot.dangMo && <Text type="secondary">Đợt đã đóng - không gửi thêm.</Text>}
          </Space>
        </Card>
      </>
    )
  }

  // ── Tài khoản cấp phường: tổng hợp các trường ──
  const columns: ColumnsType<KetQuaTruong> = [
    { title: 'Trường', key: 'ten', width: 250, render: (_, k) => k.dv.ten },
    { title: 'Cấp học', key: 'cap', width: 90, render: (_, k) => TEN_CAP[k.cap] },
    { title: 'Tình trạng', key: 'tt', width: 170, render: (_, k) => nhanTrangThai(k) },
    { title: 'Định mức TT 100', key: 'dm', width: 105, align: 'center', render: (_, k) => <b>{fmt(k.kq.tong.dm)}</b> },
    { title: 'Định mức cũ', key: 'dmcu', width: 90, align: 'center', render: (_, k) => fmt(k.kq.tong.dmCu) },
    { title: 'Có mặt', key: 'cm', width: 80, align: 'center', render: (_, k) => fmt(k.kq.tong.cm) },
    { title: 'Thừa (+) / thiếu (-)', key: 'cl', width: 115, align: 'center', render: (_, k) => oChenhLech(k.kq.tong.cl) },
    { title: 'Ngoài định mức (BV, PV...)', key: 'ngoai', width: 110, align: 'center', render: (_, k) => fmt(k.kq.tong.cmNgoai) },
    { title: 'Tổng số người hiện có', key: 'toan', width: 125, align: 'center', render: (_, k) => oToanTruong(k.kq.tong) },
    {
      title: '', key: 'thaoTac', width: 170,
      render: (_, k) => (coQuyenQuanLy
        ? (
          <Space size={4}>
            <Button size="small" type="primary" ghost onClick={() => setChiTiet(k.dv.id)}>Chi tiết</Button>
            {k.xacNhan && dot.dangMo && <Popconfirm title="Mở lại để trường rà soát, gửi lại?" okText="Mở lại" cancelText="Hủy" onConfirm={() => huyXacNhan(dot.id, k.dv.id)}><Button size="small">Mở lại</Button></Popconfirm>}
          </Space>
        )
        : null),
    },
  ]
  const tongHop = ketQua.reduce((s, k) => ({ dm: s.dm + k.kq.tong.dm, dmCu: s.dmCu + k.kq.tong.dmCu, cm: s.cm + k.kq.tong.cm }), { dm: 0, dmCu: 0, cm: 0 })
  const chuaKhai = ketQua.filter((k) => !k.daKhaiQuyMo)

  return (
    <>
      {khungDot}
      {thongTinDot}
      <Space wrap size={24} style={{ marginBottom: 12 }}>
        <span><Text type="secondary">Đã gửi: </Text><b>{daGui}/{ketQua.length}</b> trường</span>
        <Progress percent={ketQua.length ? Math.round((daGui / ketQua.length) * 100) : 0} style={{ width: 200 }} size="small" />
        <span><Text type="secondary">Cộng toàn phường: </Text>định mức TT 100 <b>{fmt(tongHop.dm)}</b>, định mức cũ {fmt(tongHop.dmCu)}, có mặt {fmt(tongHop.cm)}, chênh lệch {oChenhLech(Math.round((tongHop.cm - tongHop.dm) * 10) / 10)}</span>
        {coQuyenQuanLy && <Button type="primary" icon={<FileExcelOutlined />} loading={dangXuat} onClick={xuatExcel}>Xuất Excel chi tiết từng vị trí</Button>}
        {coQuyenQuanLy && <Button icon={<FileExcelOutlined />} loading={dangXuat} onClick={xuatExcelTongHop}>Xuất biểu tổng hợp</Button>}
        {coQuyenQuanLy && <Button icon={<FileExcelOutlined />} loading={dangXuat} onClick={xuatExcelTheoCap}>Xuất tổng hợp theo cấp (in A4)</Button>}
      </Space>
      {chuaKhai.length > 0 && (
        <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={`${chuaKhai.length} trường chưa khai báo quy mô năm học ${dot.namHoc}: ${chuaKhai.map((c) => c.dv.ten).join(', ')}`} description="Định mức giáo viên của các trường này tính bằng 0 cho đến khi khai báo quy mô." />
      )}
      <Table<KetQuaTruong>
        size="small" bordered pagination={false} rowKey={(k) => k.dv.id} dataSource={ketQua} columns={columns} scroll={{ x: 1000 }}
        expandable={coQuyenQuanLy ? undefined : { expandedRowRender: (k) => <BangChiTiet kq={k.kq} /> }}
      />
      {coQuyenQuanLy && (
        <Card size="small" title="Tổng hợp toàn phường theo từng cấp" style={{ marginTop: 16 }}>
          <BieuTongHopCap ds={tongHopTheoCap(ketQua)} />
        </Card>
      )}
      {coQuyenQuanLy && (
        <Card
          size="small" style={{ marginTop: 16 }}
          title="Cân đối thừa, thiếu và gợi ý điều tiết giữa các trường (Công văn 8740/SGDĐT-TCCB, mục 3c)"
          extra={<Button icon={<FileExcelOutlined />} loading={dangXuat} onClick={xuatExcelDieuTiet}>Xuất Excel (in A4)</Button>}
        >
          <BangDieuTiet ds={dieuTiet} />
          <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
            Thừa, thiếu từ 0,5 người trở lên mới đưa vào cân đối. Điều động, biệt phái tính nguyên người; phần lẻ của giáo viên gợi ý dạy liên trường, quy ra tiết/tuần theo định mức tiết của Thông tư 99 (tiểu học 24, THCS 20). Phần còn thiếu sau điều tiết là nhu cầu hợp đồng theo Nghị định 235/2026, Nghị định 406/2026 hoặc tuyển dụng. Đây là gợi ý số học, người cụ thể do Phòng VHXH và các trường xem xét.
          </Text>
        </Card>
      )}
      <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
        Định mức tính theo Thông tư 100/2026/TT-BGDĐT từ quy mô trường lớp và căn cứ do trường xác nhận; giáo viên từng môn theo định mức tiết dạy của Thông tư 99/2026/TT-BGDĐT (tiểu học 24, THCS 20 tiết/tuần); số có mặt lấy từ hồ sơ (biên chế và hợp đồng). Trường chưa gửi được tính theo số liệu mặc định (chưa xác nhận). Vị trí bảo vệ, phục vụ do Hiệu trưởng tự xác định nên không tính định mức.
      </Text>
      {moModal && <ModalDot mo dot={moModal === 'sua' ? dot : undefined} dong={() => setMoModal(null)} />}
      <Drawer
        open={!!chiTiet} onClose={() => setChiTiet(undefined)} size="min(1000px, 96vw)" destroyOnHidden
        title={ketQua.find((x) => x.dv.id === chiTiet)?.dv.ten}
      >
        {(() => { const k = ketQua.find((x) => x.dv.id === chiTiet); return k ? <ChiTietTruong k={k} dot={dot} /> : null })()}
      </Drawer>
    </>
  )
}
