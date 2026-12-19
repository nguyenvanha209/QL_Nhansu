import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { Alert, Button, Card, Empty, Select, Space, Table, Tabs, Tag, Typography } from 'antd'
import { FileExcelOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useRaSoatTt100Store, dotDangMo } from '@/store/raSoatTt100Store'
import { type CapHoc, type ChucDanhTra, KHOI, TEN_CAP, fmt, idQuyMo, laCapHoc, soSanhTruong, tinhDinhMuc } from '@/utils/dinhMuc'
import { type KetQuaTt100, CAN_CU_MAC_DINH, phanHieuMacDinh, tinhDinhMucTt100 } from '@/utils/dinhMucTt100'
import { type CapPhoThong, type KetQuaTruongTt99, phanCongMacDinh, tinhTruongTt99 } from '@/utils/cheDoTt99'
import { type CapDoiChieu, type DongDoiChieu, type SoDoiChieu, type TruongDoiChieu, TEN_MUC_DOI_CHIEU, doiChieuCap } from '@/utils/doiChieuHaiThongTu'
import { type TruongTongHopIn, xuatExcelTongHopRaSoat } from '@/utils/bieuTongHopRaSoatExcel'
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
const so = (v: number) => (v ? fmt(v) : '')

interface TruongHaiTt { dv: DonVi; cap: CapHoc; kq100: KetQuaTt100; kq99?: KetQuaTruongTt99; guiTt100?: string; guiTt99?: string }

/** Các cột số dùng chung cho bảng theo trường và bảng theo môn */
function cotSo<T>(lay: (r: T) => SoDoiChieu | undefined): ColumnsType<T> {
  const o = (f: (s: SoDoiChieu) => React.ReactNode) => (_: unknown, r: T) => { const s = lay(r); return s ? f(s) : '' }
  return [
    {
      title: 'Thông tư 100 (người)', children: [
        { title: 'Giáo viên cần', key: 'dm', width: 80, align: 'center', render: o((s) => so(s.dm)) },
        { title: 'Có mặt', key: 'cm', width: 70, align: 'center', render: o((s) => so(s.cm)) },
        { title: 'Thừa (+) / thiếu (-)', key: 'cl', width: 90, align: 'center', render: o((s) => oChenh(s.cl)) },
      ],
    },
    {
      title: 'Thông tư 99 (tiết/tuần)', children: [
        { title: 'Tiết của môn', key: 'tm', width: 80, align: 'center', render: o((s) => so(s.tietMon)) },
        { title: 'Tiết phải dạy sau khi trừ giảm', key: 'nl', width: 100, align: 'center', render: o((s) => so(s.nangLuc)) },
        { title: 'Tiết đã phân công', key: 'pc', width: 90, align: 'center', render: o((s) => so(s.phanCong)) },
        { title: 'Còn dư (+) / dạy vượt (-)', key: 'du', width: 100, align: 'center', render: o((s) => oChenh(s.du)) },
        { title: 'Quy ra người', key: 'dn', width: 80, align: 'center', render: o((s) => oChenh(s.duNguoi)) },
        { title: 'Thiếu tạm thời (nghỉ thai sản)', key: 'tt', width: 110, align: 'center', render: o((s) => (s.tamThieu ? <b style={{ color: MAU_THIEU }}>{fmt(s.tamThieu)}</b> : '')) },
      ],
    },
  ]
}

/** Bảng đối chiếu từng môn của một trường; `coHuong` chỉ bật ở tài khoản Phòng Văn hóa - Xã hội */
function BangMonDoiChieu({ t, coHuong }: { t: TruongDoiChieu; coHuong: boolean }) {
  type Dong = { k: string; laTong: true } | (DongDoiChieu & { k: string; laTong?: false })
  const cot: ColumnsType<Dong> = [
    { title: 'Môn', key: 'ten', width: 220, fixed: 'left', render: (_, d) => (d.laTong ? <b>CỘNG</b> : d.ten) },
    ...cotSo<Dong>((d) => (d.laTong ? t.tong : d)),
    { title: 'Đối chiếu', key: 'muc', width: 140, align: 'center', render: (_, d) => (d.laTong ? '' : <Tag color={TEN_MUC_DOI_CHIEU[d.muc].mau} style={{ marginInlineEnd: 0 }}>{TEN_MUC_DOI_CHIEU[d.muc].ten}</Tag>) },
    { title: 'Nhận xét', key: 'nx', width: 320, render: (_, d) => (d.laTong ? '' : d.nhanXet) },
    ...(coHuong ? [{ title: 'Hướng xử lý', key: 'huong', width: 340, render: (_: unknown, d: Dong) => (d.laTong ? '' : d.huong.map((h) => <div key={h}>{h}</div>)) }] : []),
  ]
  return (
    <Table<Dong>
      size="small" bordered pagination={false} rowKey="k" scroll={{ x: 'max-content' }}
      rowClassName={(d) => (d.laTong ? 'rs-tong' : '')}
      dataSource={[{ k: 'tong', laTong: true }, ...t.dong.map((d) => ({ ...d, k: d.key }))]}
      columns={cot}
    />
  )
}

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
      const tietMon: Record<string, number | undefined> = {}
      for (const d of kq100.dong) if (d.key.startsWith('GV__')) tietMon[d.key.slice(4)] = d.tietTuan
      const coMat = (ma: string) => kqCu.dong.find((d) => d.ma === ma)?.coMat ?? 0
      const ban = phanCongs.find((p) => p.id === idXacNhan(dot.id, dv.id))
      const khai: Record<string, PhanCongGv> = {}
      for (const v of nhanSu) khai[v.id] = ban?.gv?.[v.id] ?? phanCongMacDinh(v)
      const kq99 = tinhTruongTt99({ cap, tongLop, soPhanHieu, namHoc: dot.namHoc }, nhanSu, layCd, khai, tietMon, { thietBi: coMat('THIET_BI'), cntt: coMat('CNTT_CDS') })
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

  const xuat = async () => {
    setDangXuat(true)
    try {
      const gui = (luc?: string) => (luc ? `Đã gửi ${formatDate(luc)}` : 'Chưa gửi')
      const tongHop: TruongTongHopIn[] | undefined = capPhuong ? ketQua.map((t) => {
        const dc = caps.find((c) => c.cap === t.cap)?.truong.find((x) => x.id === t.dv.id)
        return {
          ten: t.dv.ten, tenCap: TEN_CAP[t.cap], dm: t.kq100.tong.dm, cm: t.kq100.tong.cm, cl: t.kq100.tong.cl, guiTt100: gui(t.guiTt100),
          tt99: t.kq99 && dc ? {
            soNguoi: t.kq99.soNguoi, soThieu: t.kq99.soThieu, tietThieu: t.kq99.tietThieu, soVuot: t.kq99.soVuot, tietVuot: t.kq99.tietVuot, gui: gui(t.guiTt99),
            soKhop: dc.dong.filter((d) => d.muc === 'KHOP').length, soLech: dc.soLech, soChuaDu: dc.soChuaDu,
          } : undefined,
        }
      }) : undefined
      await xuatExcelTongHopRaSoat(tongHop, caps.map((c) => ({ ...c, tenCap: TEN_CAP[c.cap] })), dot.namHoc, truongPhongVhxh, coHuong)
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
      title="Đối chiếu kết quả rà soát Thông tư 100 và Thông tư 99 theo từng môn (Công văn 8740/SGDĐT-TCCB)"
      description={<>
        Thông tư 100 cho biết trường <b>cần</b> bao nhiêu giáo viên của môn (tổng tiết của môn ÷ định mức tiết); Thông tư 99 cho biết giáo viên của môn <b>đang dạy</b> bao nhiêu tiết so với số tiết phải dạy.
        Hai kết quả cùng chiều thì ghi <b>Khớp</b>. Ghi <b>Lệch</b> khi giáo viên của môn đang dạy nhiều hơn hoặc ít hơn số tiết của môn quá 04 tiết (hoặc 10%), hoặc Thông tư 100 cho kết quả thừa mà thực dạy lại vượt giờ (và ngược lại) - khi đó cần rà lại môn dạy ghi trong hồ sơ và bảng phân công.
        Số liệu lấy theo bản trường đã lưu; trường mầm non không thuộc Thông tư 99 nên chỉ có ở thẻ "Rà soát định mức TT 100".
      </>}
    />
  )

  // Tài khoản trường: chỉ bảng đối chiếu của trường mình, không có hướng xử lý
  if (!capPhuong) {
    const t = caps.flatMap((c) => c.truong).find((x) => x.id === scopeDonViId)
    const goc = ketQua.find((x) => x.dv.id === scopeDonViId)
    if (!t || !goc) return <>{chonDot}<Alert type="warning" showIcon title="Đơn vị của tài khoản không phải trường tiểu học, THCS nên không có phần đối chiếu với Thông tư 99." /></>
    return (
      <>
        {chonDot}
        {gioiThieu}
        <Card size="small" title={`${t.ten} - đối chiếu theo từng môn`} extra={<Space size={4}>{nhanGui('TT 100', goc.guiTt100)}{nhanGui('TT 99', goc.guiTt99)}</Space>}>
          <BangMonDoiChieu t={t} coHuong={false} />
          <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
            Môn ghi "Lệch" thì trường kiểm tra môn dạy của từng giáo viên ở thẻ "Phân công môn giảng dạy" và tiết dạy đã khai ở thẻ "Rà soát chế độ làm việc TT 99", sửa cho đúng rồi gửi lại.
          </Text>
        </Card>
      </>
    )
  }

  type DongTruong = { k: string; laTong: true } | (TruongDoiChieu & { k: string; laTong?: false })
  return (
    <>
      {chonDot}
      {gioiThieu}
      {!caps.length ? <Empty description="Chưa có trường tiểu học, THCS trong phạm vi." /> : (
        <Tabs items={caps.map((c) => {
          const goc = (id: string) => ketQua.find((x) => x.dv.id === id)
          const cot: ColumnsType<DongTruong> = [
            { title: 'Trường', key: 'ten', width: 220, fixed: 'left', render: (_, t) => (t.laTong ? <b>CỘNG ({c.truong.length} trường)</b> : t.ten) },
            { title: 'Tình trạng gửi', key: 'gui', width: 190, render: (_, t) => (t.laTong ? '' : <Space direction="vertical" size={2}>{nhanGui('TT 100', goc(t.id)?.guiTt100)}{nhanGui('TT 99', goc(t.id)?.guiTt99)}</Space>) },
            ...cotSo<DongTruong>((t) => (t.laTong ? c.tong : t.tong)),
            {
              title: 'Đối chiếu theo môn', children: [
                { title: 'Khớp', key: 'k', width: 70, align: 'center', render: (_, t) => (t.laTong ? c.truong.reduce((s, x) => s + x.dong.filter((d) => d.muc === 'KHOP').length, 0) : t.dong.filter((d) => d.muc === 'KHOP').length) || '' },
                { title: 'Lệch', key: 'l', width: 70, align: 'center', render: (_, t) => { const v = t.laTong ? c.soLech : t.soLech; return v ? <Tag color="error" style={{ marginInlineEnd: 0 }}>{v}</Tag> : '' } },
                { title: 'Chưa đủ số liệu', key: 'cd', width: 90, align: 'center', render: (_, t) => { const v = t.laTong ? c.soChuaDu : t.soChuaDu; return v ? <Tag color="warning" style={{ marginInlineEnd: 0 }}>{v}</Tag> : '' } },
              ],
            },
          ]
          return {
            key: c.cap, label: `${TEN_CAP[c.cap]} (định mức ${c.tiet} tiết/tuần)`,
            children: (
              <>
                <Table<DongTruong>
                  size="small" bordered pagination={false} rowKey="k" scroll={{ x: 'max-content' }}
                  rowClassName={(t) => (t.laTong ? 'rs-tong' : '')}
                  dataSource={[{ k: 'tong', laTong: true }, ...c.truong.map((t) => ({ ...t, k: t.id }))]}
                  columns={cot}
                  expandable={{ rowExpandable: (t) => !t.laTong, expandedRowRender: (t) => (t.laTong ? null : <BangMonDoiChieu t={t} coHuong={coHuong} />) }}
                />
                <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
                  Bấm dấu + đầu dòng để xem từng môn của trường{coHuong ? ' và hướng xử lý. Hướng xử lý là gợi ý số học theo mục 3c Công văn 8740 (điều động, biệt phái, dạy liên trường; còn thiếu thì hợp đồng), chỉ hiện ở tài khoản Phòng Văn hóa - Xã hội; dòng lệch chưa đưa vào phương án điều tiết' : ''}.
                </Text>
              </>
            ),
          }
        })} />
      )}
    </>
  )
}
