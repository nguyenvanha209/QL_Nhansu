import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { Alert, Button, Card, Empty, Select, Space, Table, Tag, Tooltip, Typography } from 'antd'
import { FileExcelOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useRaSoatTt100Store, dotDangMo } from '@/store/raSoatTt100Store'
import { type CapHoc, type ChucDanhTra, KHOI, TEN_CAP, fmt, idQuyMo, laCapHoc, soSanhTruong, tinhDinhMuc } from '@/utils/dinhMuc'
import { type KetQuaTt100, CAN_CU_MAC_DINH, phanHieuMacDinh, tinhDinhMucTt100 } from '@/utils/dinhMucTt100'
import { type CapPhoThong, type KetQuaTruongTt99, nhanSuTt99, phanCongMacDinh, tinhTruongTt99 } from '@/utils/cheDoTt99'
import { tietMonTheoQuyMo } from '@/utils/tietTheoQuyMo'
import { type CapDoiChieu, type DemMuc, type DongDoiChieu, type SoDoiChieu, type TruongDoiChieu, TEN_MUC_DOI_CHIEU, THU_TU_MUC, congDem, congSo, doiChieuCap } from '@/utils/doiChieuHaiThongTu'
import { xuatExcelTongHopRaSoat } from '@/utils/bieuTongHopRaSoatExcel'
import { type CanCuTruong, hanTt99Cua, idXacNhan } from '@/types/raSoatTt100'
import type { PhanCongGv } from '@/types/cheDoTt99'
import type { DonVi } from '@/types/donVi'
import type { QuyMoTruong } from '@/types/quyMo'
import { formatDate } from '@/utils/helpers'

const { Text } = Typography
const MAU_THUA = '#cf1322'
const MAU_THIEU = '#1d4ed8'

const oChenh = (v: number) => {
  if (Math.abs(v) < 0.05) return '0'
  return <b style={{ color: v > 0 ? MAU_THUA : MAU_THIEU }}>{v > 0 ? '+' : '-'}{fmt(Math.abs(v))}</b>
}
/** Độ lệch giữa hai thông tư: tô đậm khi từ 01 người */
const oLech = (v: number) => (Math.abs(v) < 0.05 ? '0' : <span style={Math.abs(v) >= 1 ? { fontWeight: 700, color: '#b45309' } : undefined}>{v > 0 ? '+' : '-'}{fmt(Math.abs(v))}</span>)
const so = (v: number) => (v ? fmt(v) : '')

interface TruongHaiTt { dv: DonVi; cap: CapHoc; kq100: KetQuaTt100; kq99?: KetQuaTruongTt99; guiTt100?: string; guiTt99?: string }

/** Độ rộng các cột số: có cột tiết (A, G) hay không, có cột thiếu tạm thời hay không */
const rongSo = (coTiet: boolean, coTam: boolean) => 60 + 56 + 70 + (coTiet ? 60 + 52 : 0) + 60 + 70 + 64 + 52 + 52 + (coTam ? 60 : 0)

/**
 * Các cột số (tính bằng người) dùng chung cho bảng theo trường và bảng theo môn. Bảng theo trường bỏ cột tiết (A, G) cho vừa
 * màn hình - xem ở bảng từng môn; bảng theo môn bỏ cột thiếu tạm thời - đã ghi ở nhận xét.
 */
function cotSo<T>(lay: (r: T) => SoDoiChieu | undefined, coTiet: boolean, coTam: boolean): ColumnsType<T> {
  const o = (f: (s: SoDoiChieu) => React.ReactNode) => (_: unknown, r: T) => { const s = lay(r); return s ? f(s) : '' }
  return [
    { title: <Tooltip title="Giáo viên hiện có theo hồ sơ, kể cả người nghỉ thai sản"><span>Hiện có<div>(1)</div></span></Tooltip>, key: 'cm', width: 60, align: 'center', className: 'cm-dau', render: o((s) => fmt(s.cm)) },
    {
      title: 'Thông tư 100', className: 'cm-nhucau cm-dau', children: [
        { title: <span>Cần<div>(2)</div></span>, key: 'dm', width: 56, align: 'center', className: 'cm-nhucau cm-dau', render: o((s) => fmt(s.dm)) },
        { title: <span>Thừa/ thiếu<div>(1)-(2)</div></span>, key: 'cl100', width: 70, align: 'center', className: 'cm-nhucau', render: o((s) => oChenh(s.cl100)) },
      ],
    },
    {
      title: <Tooltip title="Giáo viên cần để dạy hết số tiết theo số lớp: (tiết cần dạy A + tiết giảm G) ÷ định mức tiết (24 tiểu học, 20 THCS)"><span>Thông tư 99</span></Tooltip>, className: 'cm-giao cm-dau', children: [
        ...(coTiet ? [
          { title: <Tooltip title="Tiết/tuần cần dạy theo số lớp, kể cả tiết buổi 2 (tiểu học), Giáo dục địa phương, HĐTN-HN (THCS) chia về môn"><span>Tiết cần dạy<div>(A)</div></span></Tooltip>, key: 'a', width: 60, align: 'center' as const, className: 'cm-giao cm-dau', render: o((s) => so(s.tietCan)) },
          { title: <Tooltip title="Tiết giảm chủ nhiệm, kiêm nhiệm, nuôi con nhỏ, quy đổi khác của giáo viên đang làm việc"><span>Tiết giảm<div>(G)</div></span></Tooltip>, key: 'g', width: 52, align: 'center' as const, className: 'cm-giao', render: o((s) => so(s.giam)) },
        ] : []),
        { title: <Tooltip title="(A + G) ÷ định mức tiết"><span>Cần<div>(3)</div></span></Tooltip>, key: 'can', width: 60, align: 'center', className: coTiet ? 'cm-giao' : 'cm-giao cm-dau', render: o((s) => fmt(s.can)) },
        { title: <span>Thừa/ thiếu<div>(1)-(3)</div></span>, key: 'cl99', width: 70, align: 'center', className: 'cm-giao', render: o((s) => oChenh(s.cl99)) },
      ],
    },
    { title: <Tooltip title="Độ lệch hai thông tư. Dương: theo tiết thực tế cần nhiều giáo viên hơn định mức TT 100; âm: định mức TT 100 nhiều hơn"><span>Lệch<div>(3)-(2)</div></span></Tooltip>, key: 'lech', width: 64, align: 'center', className: 'cm-kq cm-dau', render: o((s) => oLech(s.lech)) },
    {
      title: <Tooltip title="Chỉ chốt khi hai thông tư cùng thừa hoặc cùng thiếu, lấy mức nhỏ hơn; không bù trừ giữa các môn"><span>Chốt (người)</span></Tooltip>, className: 'cm-nguoi cm-dau', children: [
        { title: 'Thừa', key: 'thua', width: 52, align: 'center', className: 'cm-nguoi cm-dau', render: o((s) => (s.thua ? <b style={{ color: MAU_THUA }}>{fmt(s.thua)}</b> : '')) },
        { title: 'Thiếu', key: 'thieu', width: 52, align: 'center', className: 'cm-nguoi', render: o((s) => (s.thieu ? <b style={{ color: MAU_THIEU }}>{fmt(s.thieu)}</b> : '')) },
      ],
    },
    ...(coTam ? [{ title: <Tooltip title="Tiết/tuần của người nghỉ thai sản chưa có người dạy thay - không tính vào thừa, thiếu"><span>Thiếu tạm (tiết)</span></Tooltip>, key: 'tt', width: 60, align: 'center' as const, render: o((s) => (s.tamThieu ? <b style={{ color: MAU_THIEU }}>{fmt(s.tamThieu)}</b> : '')) }] : []),
  ]
}

/** Bảng đối chiếu từng môn của một trường; `coHuong` chỉ bật ở tài khoản Phòng Văn hóa - Xã hội */
function BangMonDoiChieu({ t, coHuong }: { t: TruongDoiChieu; coHuong: boolean }) {
  type Dong = { k: string; laTong: true } | (DongDoiChieu & { k: string; laTong?: false })
  const rongNx = coHuong ? 330 : 280
  const cot: ColumnsType<Dong> = [
    { title: 'Môn', key: 'ten', width: 150, render: (_, d) => (d.laTong ? <b>CỘNG CẢ TRƯỜNG</b> : d.ten.replace(/^Giáo viên /, '')) },
    ...cotSo<Dong>((d) => (d.laTong ? t.tong : d), true, false),
    { title: 'Đối chiếu', key: 'muc', width: 86, align: 'center', render: (_, d) => (d.laTong ? '' : <Tag color={TEN_MUC_DOI_CHIEU[d.muc].mau} style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>{TEN_MUC_DOI_CHIEU[d.muc].ngan}</Tag>) },
    {
      title: coHuong ? 'Nhận xét, hướng xử lý' : 'Nhận xét', key: 'nx', width: rongNx,
      render: (_, d) => (d.laTong ? '' : (
        <>
          <div>{d.nhanXet}</div>
          {coHuong && d.huong.length > 0 && <div style={{ color: '#1d4ed8', marginTop: 2 }}>→ {d.huong.join('; ')}</div>}
        </>
      )),
    },
  ]
  return (
    <Table<Dong>
      className="bang-mon bang-gon" size="small" bordered pagination={false} rowKey="k" scroll={{ x: 150 + rongSo(true, false) + 86 + rongNx }}
      rowClassName={(d) => (d.laTong ? 'rs-tong' : '')}
      dataSource={[{ k: 'tong', laTong: true }, ...t.dong.map((d) => ({ ...d, k: d.key }))]}
      columns={cot}
    />
  )
}

/** Giải thích cách đọc: số nào lấy từ đâu, thế nào là khớp, cùng chiều, ngược chiều */
const CachDoc = ({ tiet }: { tiet: string }) => (
  <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
    (1) Giáo viên hiện có theo hồ sơ (kể cả người nghỉ thai sản). (2) Định mức giáo viên của môn theo TT 100. (3) Giáo viên cần để dạy hết số tiết theo số lớp: (tiết cần dạy A + tiết giảm G) ÷ định mức tiết ({tiet}).
    {' '}<b>Khớp</b>: hai thông tư chênh nhau dưới 01 người và không ngược chiều. <b>Khác mức</b>: không ngược chiều nhưng hai thông tư chênh nhau từ 01 người (cùng thừa, cùng thiếu, hoặc một thông tư đủ). <b>Ngược chiều</b>: một thông tư thừa, một thông tư thiếu - rà lại hồ sơ, phân công trước khi kết luận.
    {' '}<b>Kết luận chốt</b>: lấy mức nhỏ hơn khi hai thông tư cùng chiều, từ 0,5 người; thừa, thiếu tính riêng từng môn, không bù trừ.
  </Text>
)

/** Nhãn gửi ngắn cho bảng tổng hợp: ngày gửi xem khi rê chuột */
const nhanGuiGon = (ten: string, luc?: string) => <Tooltip title={luc ? `Đã gửi ${formatDate(luc)}` : 'Chưa gửi'}><Tag color={luc ? 'success' : 'warning'} style={{ marginInlineEnd: 0 }}>{ten} {luc ? '✓' : '✗'}</Tag></Tooltip>
const nhanGui = (ten: string, luc?: string) => <Tag color={luc ? 'success' : 'warning'} style={{ marginInlineEnd: 0 }}>{ten}: {luc ? `đã gửi ${formatDate(luc)}` : 'chưa gửi'}</Tag>

/**
 * Tổng hợp rà soát hai thông tư (Công văn 8740/SGDĐT-TCCB): đặt số người theo TT 100 cạnh số tiết thực dạy theo TT 99
 * của từng trường, từng môn. Hướng xử lý (điều động, dạy liên trường, hợp đồng) chỉ hiện ở tài khoản Phòng VHXH và Quản trị.
 */
export default function TongHopRaSoatTab() {
  const { scopeDonViId, laQuanTri, isVHXH } = useAuth()
  const { trongPhamVi } = usePhamVi()
  const donVis = useDanhMucStore((s) => s.donVis)
  const quyMos = useDanhMucStore((s) => s.quyMoTruongs)
  const truongPhongVhxh = useDanhMucStore((s) => s.truongPhongVhxh)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const dots = useRaSoatTt100Store((s) => s.dots)
  const xacNhans = useRaSoatTt100Store((s) => s.xacNhans)
  const phanCongs = useRaSoatTt100Store((s) => s.phanCongTt99s)

  const dsDot = useMemo(() => [...dots].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [dots])
  const [dotId, setDotId] = useState<string | undefined>()
  const dot = dsDot.find((d) => d.id === dotId) ?? dotDangMo(dots)[0] ?? dsDot[0]
  const [dangXuat, setDangXuat] = useState(false)
  const capPhuong = laQuanTri || !scopeDonViId
  /** Hướng xử lý: chỉ Phòng Văn hóa - Xã hội (và Quản trị) */
  const coHuong = laQuanTri || isVHXH

  const layCd = useMemo(() => {
    const m = new Map(chucDanhs.map((c) => [c.id, c]))
    return (id?: string): ChucDanhTra | undefined => (id ? m.get(id) : undefined)
  }, [chucDanhs])

  const truongs = useMemo(
    () => donVis.filter((d) => d.active && laCapHoc(d.loai) && trongPhamVi(d.id)).sort(soSanhTruong),
    [donVis, trongPhamVi],
  )

  /** Kết quả hai thông tư của từng trường, theo số liệu trường đã lưu / đã gửi (cùng cách tính với hai thẻ rà soát) */
  const ketQua = useMemo<TruongHaiTt[]>(() => {
    if (!dot) return []
    return truongs.map((dv) => {
      const cap = dv.loai as CapHoc
      const qmLuu = quyMos.find((q) => q.id === idQuyMo(dv.id, dot.namHoc))
      const qm: QuyMoTruong = qmLuu ?? { id: idQuyMo(dv.id, dot.namHoc), donViId: dv.id, namHoc: dot.namHoc, khoi: {}, createdAt: '', updatedAt: '' }
      const soPhanHieu = phanHieuMacDinh(qmLuu)
      const xn = xacNhans.find((x) => x.id === idXacNhan(dot.id, dv.id))
      const canCu: CanCuTruong = { ...(xn
        ? { soPhanHieu: 0, soKhuyetTat: xn.soKhuyetTat, coBanTru: xn.coBanTru, soBanTru: xn.soBanTru }
        : cap === 'MAM_NON'
          ? { ...CAN_CU_MAC_DINH, coBanTru: true, soBanTru: Object.values(qm.khoi).reduce((t, k) => t + (k?.soHocSinh || 0), 0) }
          : CAN_CU_MAC_DINH), soPhanHieu }
      const nhanSu = vienChucs.filter((v) => v.donViId === dv.id)
      const kqCu = tinhDinhMuc(cap, qm, nhanSu, layCd)
      const kq100 = tinhDinhMucTt100(cap, qm, canCu, kqCu)
      if (cap === 'MAM_NON') return { dv, cap, kq100, guiTt100: xn?.guiLuc }
      const tongLop = KHOI[cap].reduce((s, k) => s + (qm.khoi[k.ma]?.soLop ?? 0), 0)
      const tietMon = tietMonTheoQuyMo(cap, qm, kq100)
      const coMat = (ma: string) => kqCu.dong.find((d) => d.ma === ma)?.coMat ?? 0
      const ban = phanCongs.find((p) => p.id === idXacNhan(dot.id, dv.id))
      const ns99 = nhanSuTt99(nhanSu, dv.id, ban?.hopDong)
      const khai: Record<string, PhanCongGv> = {}
      for (const v of ns99) khai[v.id] = ban?.gv?.[v.id] ?? phanCongMacDinh(v)
      const gv100 = Object.fromEntries(kq100.dong.filter((d) => d.cha === 'GV' && d.key.startsWith('GV__') && !d.dmChung).map((d) => [d.key.slice(4), d.dm]))
      const kq99 = tinhTruongTt99({ cap, tongLop, soPhanHieu, namHoc: dot.namHoc }, ns99, layCd, khai, tietMon, { thietBi: coMat('THIET_BI'), cntt: coMat('CNTT_CDS') }, ban?.buoi2, gv100)
      return { dv, cap, kq100, kq99, guiTt100: xn?.guiLuc, guiTt99: ban?.guiLuc }
    })
  }, [dot, truongs, quyMos, vienChucs, xacNhans, phanCongs, layCd])

  const caps = useMemo<CapDoiChieu[]>(() => (['TIEU_HOC', 'THCS'] as CapPhoThong[])
    .map((cap) => ({ cap, ds: ketQua.filter((t) => t.cap === cap && t.kq99) }))
    .filter((x) => x.ds.length)
    .map((x) => doiChieuCap(x.cap, x.ds.map((t) => ({ id: t.dv.id, ten: t.dv.ten, kq100: t.kq100, kq99: t.kq99!, guiTt100: !!t.guiTt100, guiTt99: !!t.guiTt99 })))),
  [ketQua])

  if (!dsDot.length || !dot) {
    return <Empty description={capPhuong ? 'Chưa có đợt rà soát. Mở đợt ở thẻ "Rà soát định mức TT 100" - đợt dùng chung cho cả hai thông tư.' : 'Chưa có đợt rà soát nào được mở.'} />
  }

  const guiCua = (id: string) => {
    const t = ketQua.find((x) => x.dv.id === id)
    return [t?.guiTt100 ? '' : 'chưa xác nhận TT 100', t?.guiTt99 ? '' : 'chưa gửi TT 99'].filter(Boolean).join(', ') || 'Đã gửi cả hai'
  }
  const xuat = async () => {
    setDangXuat(true)
    try {
      await xuatExcelTongHopRaSoat(caps.map((c) => ({ ...c, tenCap: TEN_CAP[c.cap] })), guiCua, dot.namHoc, truongPhongVhxh, capPhuong, coHuong)
    } finally {
      setDangXuat(false)
    }
  }

  const chonDot = (
    <Space wrap style={{ marginBottom: 12 }}>
      <Text strong>Đợt rà soát:</Text>
      <Select style={{ minWidth: 420 }} value={dot.id} onChange={setDotId} options={dsDot.map((d) => ({ value: d.id, label: `${d.ten} - năm học ${d.namHoc}${d.dangMo ? '' : ' (đã đóng)'}` }))} />
      <Tag color={dot.dangMo ? 'processing' : 'default'}>{dot.dangMo ? `Hạn TT 100: ${dayjs(dot.hanHoanThanh).format('DD/MM/YYYY')} - TT 99: ${dayjs(hanTt99Cua(dot)).format('DD/MM/YYYY')}` : 'Đã đóng'}</Tag>
      <Button type="primary" icon={<FileExcelOutlined />} loading={dangXuat} onClick={xuat} disabled={!caps.length}>Xuất Excel (in A4)</Button>
    </Space>
  )
  const gioiThieu = (
    <Alert
      type="info" showIcon style={{ marginBottom: 12 }}
      title="Thừa, thiếu giáo viên qua rà soát Thông tư 100 và Thông tư 99 (Công văn 8740/SGDĐT-TCCB) - mọi số tính bằng người"
      description={<>
        Mỗi môn có ba con số: giáo viên <b>hiện có</b> (1), giáo viên <b>cần theo TT 100</b> (2) - định mức của môn, và giáo viên <b>cần theo TT 99</b> (3) - số người phải có để dạy hết số tiết theo số lớp, đã cộng tiết giảm chủ nhiệm, kiêm nhiệm.
        Từ đó có thừa, thiếu theo từng thông tư, <b>độ lệch</b> giữa hai thông tư (3) - (2), và <b>kết luận chốt</b> khi hai thông tư cùng chiều. Môn ngược chiều (một thông tư thừa, một thông tư thiếu) phải rà lại hồ sơ, phân công trước khi kết luận.
        Số liệu lấy theo bản trường đã lưu; trường mầm non không thuộc Thông tư 99 nên chỉ có ở thẻ "Rà soát định mức TT 100".
      </>}
    />
  )

  // Tài khoản trường: chỉ bảng đối chiếu của trường mình, không có hướng xử lý
  if (!capPhuong) {
    const c = caps.find((x) => x.truong.some((y) => y.id === scopeDonViId))
    const t = c?.truong.find((x) => x.id === scopeDonViId)
    const goc = ketQua.find((x) => x.dv.id === scopeDonViId)
    if (!t || !goc || !c) return <>{chonDot}<Alert type="warning" showIcon title="Đơn vị của tài khoản không phải trường tiểu học, THCS nên không có phần đối chiếu với Thông tư 99." /></>
    return (
      <>
        {chonDot}
        {gioiThieu}
        <Card size="small" title={`${t.ten} - thừa, thiếu giáo viên theo từng môn`} extra={<Space size={4}>{nhanGui('TT 100', goc.guiTt100)}{nhanGui('TT 99', goc.guiTt99)}</Space>}>
          <TomTat s={t.tong} dem={t.dem} />
          <BangMonDoiChieu t={t} coHuong={false} />
          <CachDoc tiet={`${c.tiet} tiết`} />
          <Text type="secondary" style={{ display: 'block', marginTop: 4, fontSize: 13 }}>
            Môn ngược chiều thì trường kiểm tra môn dạy của từng giáo viên ở thẻ "Phân công môn giảng dạy", tiết giảm và tiết dạy đã khai ở thẻ "Rà soát chế độ làm việc TT 99", sửa cho đúng rồi gửi lại.
          </Text>
        </Card>
      </>
    )
  }

  // Tài khoản phường: một bảng - tổng chung, từng cấp, từng trường (bấm + xem từng môn)
  type DongTruong = { k: string; loai: 'TONG' | 'CAP'; ten: string; s: SoDoiChieu; dem: DemMuc } | (TruongDoiChieu & { k: string; loai: 'TRUONG'; stt: number })
  const laTruong = (t: DongTruong): t is TruongDoiChieu & { k: string; loai: 'TRUONG'; stt: number } => t.loai === 'TRUONG'
  const tongPhuong = congSo(caps.map((c) => c.tong))
  const demPhuong = congDem(caps.map((c) => c.dem))
  const ds: DongTruong[] = [
    { k: 'tong', loai: 'TONG', ten: 'CỘNG TOÀN PHƯỜNG', s: tongPhuong, dem: demPhuong },
    ...caps.flatMap((c, i): DongTruong[] => [
      { k: c.cap, loai: 'CAP', ten: `${['I', 'II'][i]}. ${TEN_CAP[c.cap].toUpperCase()} (${c.truong.length} trường, ${c.tiet} tiết/tuần)`, s: c.tong, dem: c.dem },
      ...c.truong.map((t, k) => ({ ...t, k: t.id, loai: 'TRUONG' as const, stt: k + 1 })),
    ]),
  ]
  const demCua = (t: DongTruong) => (laTruong(t) ? t.dem : t.dem)
  const cot: ColumnsType<DongTruong> = [
    { title: 'STT', key: 'stt', width: 40, align: 'center', render: (_, t) => (laTruong(t) ? t.stt : '') },
    { title: 'Trường', key: 'ten', width: 180, render: (_, t) => (laTruong(t) ? t.ten : <b>{t.ten}</b>) },
    ...cotSo<DongTruong>((t) => (laTruong(t) ? t.tong : t.s), false, true),
    {
      title: 'Số môn', children: THU_TU_MUC.map((m) => ({
        title: TEN_MUC_DOI_CHIEU[m].ngan, key: m, width: 46, align: 'center' as const,
        render: (_: unknown, t: DongTruong) => { const v = demCua(t)[m]; return v ? (m === 'KHOP' ? v : <Tag color={TEN_MUC_DOI_CHIEU[m].mau} style={{ marginInlineEnd: 0 }}>{v}</Tag>) : '' },
      })),
    },
    { title: 'Đã gửi', key: 'gui', width: 96, render: (_, t) => (laTruong(t) ? <Space direction="vertical" size={2}>{nhanGuiGon('TT 100', ketQua.find((x) => x.dv.id === t.id)?.guiTt100)}{nhanGuiGon('TT 99', ketQua.find((x) => x.dv.id === t.id)?.guiTt99)}</Space> : '') },
  ]
  return (
    <>
      {chonDot}
      {gioiThieu}
      {!caps.length ? <Empty description="Chưa có trường tiểu học, THCS trong phạm vi." /> : (
        <>
          <TomTat s={tongPhuong} dem={demPhuong} />
          <Table<DongTruong>
            className="bang-mon bang-gon" size="small" bordered pagination={false} rowKey="k" scroll={{ x: 48 + 40 + 180 + rongSo(false, true) + 46 * 4 + 96 }}
            rowClassName={(t) => (t.loai === 'TONG' ? 'rs-tong' : t.loai === 'CAP' ? 'rs-nhom' : '')}
            dataSource={ds}
            columns={cot}
            expandable={{ rowExpandable: (t) => laTruong(t), expandedRowRender: (t) => (laTruong(t) ? <BangMonDoiChieu t={t} coHuong={coHuong} /> : null) }}
          />
          <CachDoc tiet={caps.map((c) => `${TEN_CAP[c.cap].toLowerCase()} ${c.tiet} tiết`).join(', ')} />
          <Text type="secondary" style={{ display: 'block', marginTop: 4, fontSize: 13 }}>
            Bấm dấu + đầu dòng trường để xem từng môn{coHuong ? ' và hướng xử lý. Hướng xử lý là gợi ý số học theo mục 3c Công văn 8740 (điều động, biệt phái, dạy liên trường; còn thiếu thì hợp đồng), chỉ tính trên số đã chốt và chỉ hiện ở tài khoản Phòng Văn hóa - Xã hội' : ''}.
          </Text>
        </>
      )}
    </>
  )
}

/** Dòng tóm tắt bằng chữ: hiện có, cần theo hai thông tư, chốt thừa thiếu, số môn phải rà lại */
function TomTat({ s, dem }: { s: SoDoiChieu; dem: DemMuc }) {
  return (
    <Space size={[8, 8]} wrap style={{ marginBottom: 8 }}>
      <Tag>Hiện có <b>{fmt(s.cm)}</b> giáo viên</Tag>
      <Tag color="blue">Theo TT 100 cần {fmt(s.dm)}: {Math.abs(s.cl100) < 0.05 ? 'đủ' : `${s.cl100 > 0 ? 'thừa' : 'thiếu'} ${fmt(Math.abs(s.cl100))}`}</Tag>
      <Tag color="orange">Theo TT 99 cần {fmt(s.can)}: {Math.abs(s.cl99) < 0.05 ? 'đủ' : `${s.cl99 > 0 ? 'thừa' : 'thiếu'} ${fmt(Math.abs(s.cl99))}`}</Tag>
      <Tag color={Math.abs(s.lech) >= 1 ? 'gold' : 'default'}>Hai thông tư lệch nhau {fmt(Math.abs(s.lech))} người</Tag>
      <Tag color="purple">Chốt: thừa <b>{fmt(s.thua)}</b>, thiếu <b>{fmt(s.thieu)}</b> người</Tag>
      {dem.LECH ? <Tag color="error">{dem.LECH} môn ngược chiều phải rà lại</Tag> : null}
      {dem.CHUA_DU ? <Tag color="warning">{dem.CHUA_DU} môn chưa đủ số liệu</Tag> : null}
    </Space>
  )
}
