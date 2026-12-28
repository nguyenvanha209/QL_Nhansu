import { useEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { Alert, App, Button, Card, Collapse, DatePicker, Drawer, Empty, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag, Typography } from 'antd'
import { DeleteOutlined, FileWordOutlined, PlusOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { soNgayDenHan } from '@/hooks/useRaSoatCanLam'
import { useAuthStore } from '@/store/authStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useRaSoatTt100Store } from '@/store/raSoatTt100Store'
import { useVienChucStore } from '@/store/vienChucStore'
import { type BaoCao9530, type DeXuatPhuong9530, type DieuTiet9530, type DieuTietPhuong9530, type KhaiViTri9530, type Viec9530, cauHinh9530, idBaoCao9530 } from '@/types/cv9530'
import { duocTinhSoLieu } from '@/types/vienChuc'
import {
  type CotDieuTiet, type DongPhuong, type DongViTri, type NhomLoaiHinh9530, type Truong9530,
  LOAI_HINH_9530, PHUONG_AN_9530, TEN_COT_DIEU_TIET, cotPhuong, cotTuDieuTiet, daGiaiTrinh, laNgoaiTt100, loaiHinhCua, phuongConDung, so2, soNguoiHoTro, tenLoaiHinh, tenNguoiKiem, tenViTri9530, tenViTriNgan, tinh9530, tongHop9530, viTriTheoPhuongAn,
} from '@/utils/cv9530'
import { loiDeXuat, taiMau01, taiMau02 } from '@/utils/cv9530Word'
import { canDoiPhuong, giongDieuTiet, loiDieuTietPhuong, nguonTheoViTri, tenNguon } from '@/utils/dieuTietPhuong9530'
import { type CapHoc, type ChucDanhTra, idQuyMo, laCapHoc, namHocHienHanh, soSanhTruong } from '@/utils/dinhMuc'
import { phanHieuMacDinh } from '@/utils/dinhMucTt100'
import { formatDatetime, vietHoaDauTu } from '@/utils/helpers'
import { NGUOI_KIEM_KHAC } from '@/utils/kiemSoat9530'

const { Text } = Typography
type NoiDung = Pick<BaoCao9530, 'viTri' | 'dieuTiet' | 'giaiTrinh'>
const TRONG: NoiDung = { viTri: {}, dieuTiet: {} }
const COT = Object.keys(TEN_COT_DIEU_TIET) as (keyof CotDieuTiet)[]

/** Ô nhập số; để trống = 0. Chế độ xem chỉ hiện số */
function OSo({ v, doi, xem, le, max }: { v?: number; doi: (v?: number) => void; xem: boolean; le?: boolean; max?: number }) {
  if (xem) return <>{so2(v)}</>
  return <InputNumber size="small" min={0} max={max} precision={le ? 2 : 0} decimalSeparator="," controls={false} value={v} onChange={(x) => doi(x ?? undefined)} style={{ width: '100%' }} />
}

function DsViec({ ten, ds, doi, xem }: { ten: string; ds: Viec9530[]; doi: (ds: Viec9530[]) => void; xem: boolean }) {
  const sua = (i: number, p: Partial<Viec9530>) => doi(ds.map((v, j) => (j === i ? { ...v, ...p } : v)))
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><Text strong>{ten}</Text><Text type="secondary" style={{ fontSize: 12 }}>giờ/ngày</Text></div>
      {ds.map((v, i) => (
        <div key={i} style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'flex-start' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            {xem ? `- ${v.ten}` : <Input.TextArea size="small" autoSize aria-label="Tên nhiệm vụ" value={v.ten} onChange={(e) => sua(i, { ten: e.target.value })} status={v.ten.trim() ? undefined : 'warning'} />}
          </div>
          <div style={{ width: 70, textAlign: 'right' }}><OSo xem={xem} le v={v.gio} doi={(gio) => sua(i, { gio })} /></div>
          {!xem && <Button size="small" type="text" danger aria-label="Xóa nhiệm vụ" icon={<DeleteOutlined />} onClick={() => doi(ds.filter((_, j) => j !== i))} />}
        </div>
      ))}
      {!xem && <Button size="small" type="link" icon={<PlusOutlined />} onClick={() => doi([...ds, { ten: '' }])}>Thêm nhiệm vụ</Button>}
    </div>
  )
}

const daKhaiViec = (d: DongViTri) => [...d.khai.thuongXuyen, ...d.khai.phatSinh].some((v) => v.gio)

/** Nội dung Mẫu số 01 của một trường: nhập (tài khoản trường) hoặc xem */
function Mau01({ t, xem, doiViTri, doiDieuTiet, giaiTrinh, doiGiaiTrinh }: {
  t: Truong9530; xem: boolean; doiViTri: (ma: string, p: Partial<KhaiViTri9530>) => void; doiDieuTiet: (p: Partial<DieuTiet9530>) => void
  giaiTrinh?: Record<string, string>; doiGiaiTrinh?: (ma: string, chu: string) => void
}) {
  const { kq } = t
  const cot = (title: string, key: string, width: number, render: (d: DongViTri) => React.ReactNode) => ({ title, key, width, align: 'center' as const, render: (_: unknown, d: DongViTri) => render(d) })
  const columns: ColumnsType<DongViTri> = [
    { title: 'Vị trí việc làm', key: 'ten', width: 220, render: (_, d) => tenViTri9530(d.ma) },
    cot('Tổng (2)', 'tong', 64, (d) => <b>{d.tong}</b>),
    cot('Biên chế (3)', 'bc', 64, (d) => d.bienChe),
    cot('HĐ lao động (4)', 'hd', 70, (d) => d.hopDong),
    cot('HĐ dịch vụ (5)', 'dv', 70, (d) => <OSo xem={xem} v={d.khai.hdDichVu} doi={(v) => doiViTri(d.ma, { hdDichVu: v })} />),
    cot('Người trường mình làm thêm ở trường khác (6)', 'c6', 96, (d) => <OSo xem={xem} v={d.khai.chungCuaTruong} doi={(v) => doiViTri(d.ma, { chungCuaTruong: v })} />),
    cot('Người trường khác đến làm chung (7)', 'c7', 96, (d) => <OSo xem={xem} v={d.khai.chungNoiKhac} doi={(v) => doiViTri(d.ma, { chungNoiKhac: v })} />),
    {
      title: 'Giao kiêm nhiệm (8): số người, vị trí nào kiêm', key: 'kn', width: xem ? 220 : 320,
      render: (_, d) => (xem ? d.kiemNhiem : (
        <Space.Compact style={{ width: '100%' }}>
          <InputNumber size="small" min={0} precision={0} controls={false} style={{ width: 84 }} placeholder="Số người" status={d.khai.kiemBoi.length && !d.khai.soKiemNhiem ? 'error' : undefined} aria-label="Số người kiêm nhiệm" value={d.khai.soKiemNhiem} onChange={(v) => doiViTri(d.ma, { soKiemNhiem: v ?? undefined })} />
          <Select
            size="small" mode="multiple" style={{ flex: 1, minWidth: 0 }} placeholder="Ai kiêm việc này" aria-label="Vị trí kiêm việc này" value={d.khai.kiemBoi} onChange={(v) => doiViTri(d.ma, { kiemBoi: v, ghiKiemNhiem: undefined, soKiemNhiem: d.khai.soKiemNhiem ?? (v.length || undefined) })} popupMatchSelectWidth={260}
            options={[...Object.keys(NGUOI_KIEM_KHAC), ...kq.dong.filter((x) => x.ma !== d.ma && (x.tong > 0 || x.khai.phuongAn === 'CHUYEN_TRACH')).map((x) => x.ma)].map((value) => ({ value, label: tenNguoiKiem(value) }))}
          />
        </Space.Compact>
      )),
    },
  ]
  const tong = [kq.tong.tong, kq.tong.bienChe, kq.tong.hopDong, kq.tong.dichVu, kq.tong.chungCuaTruong, kq.tong.chungNoiKhac]
  const dt = kq.dieuTiet
  const { xong, tinh, giaiTrinh: canLyDo, tach } = kq.kiemSoat
  // Cột "Theo mục 1, 2": số phần mềm tính lại; khác số khai thì tô màu
  const soTinh: Record<string, number> = {
    '(1)': kq.cot.c1, '(2)': tinh.du, '(3)': tinh.chuaDu, '(4)': xem ? tinh.gioChuaDung / 8 : tinh.gioChuaDung, '(5)': tinh.dieuChuyenDi,
    '(6)': tinh.can + tinh.gioCanDungChung / 8, '(9)': xem ? tinh.gioCanDungChung / 8 : tinh.gioCanDungChung,
  }
  const soKhai: Record<string, number> = {
    '(1)': kq.cot.c1, '(2)': kq.cot.c2, '(3)': kq.cot.c3, '(4)': xem ? kq.cot.c4 : dt.gioChuaDung ?? 0, '(5)': kq.cot.c5, '(6)': kq.cot.c6, '(9)': xem ? kq.cot.c9 : dt.gioCanDungChung ?? 0,
  }
  const oTinh = (so: string) => {
    if (!xong) return { children: '-', props: {} }
    if (so === '(7)' || so === '(8)') {
      return so === '(7)' ? { children: <Text type={tinh.can !== kq.cot.c7 + kq.cot.c8 ? 'danger' : undefined}>{so2(tinh.can)}</Text>, props: { rowSpan: 2 } } : { children: null, props: { rowSpan: 0 } }
    }
    return { children: <Text type={Math.abs(soTinh[so] - soKhai[so]) >= 0.01 ? 'danger' : undefined}>{so2(soTinh[so])}</Text>, props: {} }
  }
  // Giữ cách chia cột (7), (8) trường đã khai nếu tổng đã đúng
  const dienTheoTinh = () => doiDieuTiet({
    du: tinh.du, chuaDu: tinh.chuaDu, gioChuaDung: tinh.gioChuaDung, dieuChuyenDi: tinh.dieuChuyenDi, gioCanDungChung: tinh.gioCanDungChung,
    ...(kq.cot.c7 + kq.cot.c8 === tinh.can ? {} : { canHopDong: tinh.can, canDieuChuyenDen: 0 }),
  })
  const dongDt = (nhan: string, so: string, o: React.ReactNode, ghi?: string) => ({ key: so, nhan, so, o, ghi })
  const nguoi = (k: keyof DieuTiet9530) => <OSo xem={xem} v={dt[k]} doi={(v) => doiDieuTiet({ [k]: v ?? 0 })} />
  const gio = (k: keyof DieuTiet9530, quy: number) => (xem ? so2(quy) : <OSo xem={false} le v={dt[k]} doi={(v) => doiDieuTiet({ [k]: v ?? 0 })} />)
  const cacDong = [
    dongDt('Tổng số hiện có mặt (chỉ tính biên chế)', '(1)', <b>{kq.cot.c1}</b>, 'Phần mềm lấy từ hồ sơ'),
    dongDt('Số đã bố trí đủ khối lượng công việc', '(2)', nguoi('du')),
    dongDt('Số người chưa bố trí đủ khối lượng công việc', '(3)', nguoi('chuaDu')),
    dongDt(xem ? 'Số giờ chưa dùng hết / 8' : 'Số giờ trong 01 ngày chưa dùng hết của những người ở cột (3)', '(4)', gio('gioChuaDung', kq.cot.c4), xem ? undefined : `Nhập số giờ/ngày; lên biểu là ${so2(kq.cot.c4)} (chia 8)`),
    dongDt('Số thừa hoặc không bố trí được, cần điều chuyển đi', '(5)', nguoi('dieuChuyenDi')),
    dongDt('Tổng số còn thiếu', '(6)', <b>{so2(kq.cot.c6)}</b>, 'Bằng (7) + (8) + (9)'),
    dongDt('Cần hợp đồng lao động để làm việc chuyên trách', '(7)', nguoi('canHopDong'), `Gồm cả vị trí đang do hợp đồng đảm nhiệm (trường đang có ${kq.tong.hopDong} người)`),
    dongDt('Cần điều chuyển từ đơn vị khác đến làm chuyên trách', '(8)', nguoi('canDieuChuyenDen')),
    dongDt(xem ? 'Số giờ cần đơn vị khác dùng chung / 8' : 'Số giờ trong 01 ngày cần đơn vị khác bố trí dùng chung', '(9)', gio('gioCanDungChung', kq.cot.c9), xem ? undefined : `Nhập số giờ/ngày; lên biểu là ${so2(kq.cot.c9)} (chia 8)`),
  ]
  return (
    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
      <Card size="small" title="1. Thực trạng nhân sự hỗ trợ giáo dục" extra={<Tag>{tenLoaiHinh(t.loaiHinh)}</Tag>}>
        <Table<DongViTri>
          className="bang-gon" size="small" bordered pagination={false} rowKey="ma" dataSource={kq.dong} columns={columns} scroll={{ x: xem ? 900 : 1000 }} sticky={{ offsetHeader: 0 }}
          summary={() => (
            <Table.Summary fixed="top">
              <Table.Summary.Row className="rs-tong">
                <Table.Summary.Cell index={0}>Tổng cộng</Table.Summary.Cell>
                {tong.map((v, i) => <Table.Summary.Cell key={i} index={i + 1} align="center">{so2(v)}</Table.Summary.Cell>)}
                <Table.Summary.Cell index={7} />
              </Table.Summary.Row>
            </Table.Summary>
          )}
        />
        {!xem && <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 6 }}>Biên chế, hợp đồng lao động lấy từ hồ sơ; sai thì sửa ở hồ sơ viên chức. Không tính bảo vệ, lao công, phục vụ. Số phân hiệu sửa ở trang Thông tin trường.</Text>}
      </Card>
      <Card size="small" title="2. Mô tả công việc của từng vị trí" extra={<Text strong>Tổng {so2(kq.B)} giờ/ngày, tương đương {so2(kq.C)} người</Text>}>
        {!xem && <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>Mở từng vị trí, chọn phương án (bấm nhầm thì bấm lại lần nữa để bỏ chọn), sửa nhiệm vụ cho đúng thực tế rồi ghi số giờ. Vị trí đã có người làm riêng việc đó, dù biên chế hay hợp đồng, vẫn chọn "Bố trí người chuyên trách"; số còn thiếu khai ở mục 3. Số giờ là trung bình một ngày của tất cả người cùng làm việc đó. Việc không có ở trường thì xóa; không ghi việc của người kiêm nhiệm ở vị trí khác.</Text>}
        <Collapse
          size="small"
          items={kq.dong.map((d) => {
            const pa = PHUONG_AN_9530.find((p) => p.key === d.khai.phuongAn)
            return {
              key: d.ma,
              label: <span>{tenViTri9530(d.ma)}{laNgoaiTt100(d.ma) ? '' : <Text type="secondary"> · đang có {d.tong} người</Text>}</span>,
              extra: <Space size={8}><Tag color={pa ? 'processing' : 'warning'}>{pa?.ten ?? 'Chưa chọn phương án'}</Tag><Text strong style={{ whiteSpace: 'nowrap' }}>{so2(d.gio)} giờ</Text></Space>,
              children: (
                <>
                  {!xem && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {PHUONG_AN_9530.map((p) => {
                        const chon = d.khai.phuongAn === p.key
                        return <Button key={p.key} size="small" type={chon ? 'primary' : 'default'} aria-pressed={chon} title={chon ? 'Bấm lại để bỏ chọn' : undefined} onClick={() => doiViTri(d.ma, { phuongAn: chon ? undefined : p.key })}>{p.ten}</Button>
                      })}
                      {(d.khai.phuongAn || daKhaiViec(d)) && (
                        <Popconfirm
                          title={`Xóa phần khai của vị trí ${tenViTriNgan(d.ma)}?`} description="Bỏ phương án, số giờ và nhiệm vụ đã sửa; trở về gợi ý ban đầu." okText="Xóa" cancelText="Không" okButtonProps={{ danger: true }}
                          onConfirm={() => doiViTri(d.ma, { phuongAn: undefined, thuongXuyen: undefined, phatSinh: undefined })}
                        >
                          <Button size="small" type="text" danger icon={<DeleteOutlined />}>Xóa khai vị trí này</Button>
                        </Popconfirm>
                      )}
                    </div>
                  )}
                  {!d.khai.phuongAn && <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>{daKhaiViec(d) ? 'Chưa chọn phương án nên chưa tính giờ. Nhiệm vụ và số giờ đã ghi vẫn được giữ, chọn phương án để hiện lại.' : 'Chọn phương án để hiện bảng nhiệm vụ.'}</Text>}
                  {d.khai.phuongAn && d.khai.phuongAn !== 'KHONG' && (
                    <>
                      <DsViec ten="Nhiệm vụ thường xuyên" xem={xem} ds={d.khai.thuongXuyen} doi={(v) => doiViTri(d.ma, { thuongXuyen: v })} />
                      <DsViec ten="Nhiệm vụ phát sinh" xem={xem} ds={d.khai.phatSinh} doi={(v) => doiViTri(d.ma, { phatSinh: v })} />
                    </>
                  )}
                </>
              ),
            }
          })}
        />
        <div style={{ marginTop: 10 }}>
          {PHUONG_AN_9530.filter((p) => p.key !== 'KHONG').map((p) => <div key={p.key}><Text strong>{p.ten}:</Text> {viTriTheoPhuongAn(kq, p.key).join('; ') || '-'}</div>)}
        </div>
      </Card>
      <Card
        size="small" title="3. Đề xuất bố trí, điều tiết (người)"
        extra={!xem && <Button size="small" disabled={!xong} title={xong ? undefined : 'Khai xong mục 2 trước'} onClick={dienTheoTinh}>Điền theo số phần mềm tính</Button>}
      >
        {!xem && <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>Khai xong mục 1, 2 rồi mới làm mục này. Phần mềm tính lại từ số người, số giờ: từ 7 giờ/ngày là đủ việc; vị trí chuyên trách chưa có người là còn thiếu. Khai khác số tính thì phải ghi lý do.</Text>}
        <Table
          className="bang-gon" size="small" bordered pagination={false} dataSource={cacDong} scroll={{ x: 860 }}
          columns={[
            { title: 'Cột', dataIndex: 'so', width: 48, align: 'center' }, { title: 'Nội dung', dataIndex: 'nhan', width: 330 },
            { title: xem ? 'Số người' : 'Số khai', dataIndex: 'o', width: 90, align: 'center' },
            { title: 'Theo mục 1, 2', key: 'tinh', width: 90, align: 'center', onCell: (d) => oTinh(d.so).props, render: (_, d) => oTinh(d.so).children }, { title: 'Ghi chú', dataIndex: 'ghi', width: 300 },
          ]}
        />
        <Text style={{ display: 'block', marginTop: 8 }}>Cột (7) + (8) gồm: {tach.dangHopDong} người đang hợp đồng lao động, {tach.thayDichVu} thay hợp đồng dịch vụ, <b>{tach.tangThem} tăng thêm</b>.</Text>
        {canLyDo.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <Text strong>Nội dung cần ghi lý do</Text>
            {canLyDo.map((g) => (
              <div key={g.ma} style={{ marginTop: 8 }}>
                <div>{g.chu}</div>
                {xem ? <Text type={daGiaiTrinh(giaiTrinh?.[g.ma]) ? 'secondary' : 'danger'}>Lý do: {giaiTrinh?.[g.ma]?.trim() || 'trường chưa ghi'}</Text> : (
                  <Input.TextArea
                    autoSize aria-label={`Lý do: ${g.chu}`} placeholder="Ghi lý do, hoặc sửa số cho khớp" value={giaiTrinh?.[g.ma]} status={daGiaiTrinh(giaiTrinh?.[g.ma]) ? undefined : 'warning'}
                    onChange={(e) => doiGiaiTrinh?.(g.ma, e.target.value)}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </Space>
  )
}

function SuaDeXuat({ n, ban, dong }: { n: NhomLoaiHinh9530; ban?: DeXuatPhuong9530; dong: () => void }) {
  const luu = useRaSoatTt100Store((s) => s.luuDeXuat9530)
  const [v, setV] = useState(() => loiDeXuat(n, ban))
  // Ô nào giống số tự tổng hợp thì không lưu riêng, để còn đổi theo khi trường gửi thêm
  const rieng = (k: keyof typeof v) => (v[k].trim() === n[k] ? undefined : v[k].trim())
  return (
    <Modal
      open title={`Đề xuất phương án: ${tenLoaiHinh(n.key)}`} okText="Lưu" cancelText="Hủy" onCancel={dong} width={640}
      onOk={() => { luu(n.key, { chuyenTrach: rieng('chuyenTrach'), kiemNhiem: rieng('kiemNhiem'), dungChung: rieng('dungChung') }); dong() }}
    >
      {([['chuyenTrach', 'Cần người chuyên trách'], ['kiemNhiem', 'Có thể kiêm nhiệm tại đơn vị'], ['dungChung', 'Có thể dùng chung giữa các đơn vị lân cận']] as const).map(([k, ten]) => (
        <div key={k} style={{ marginBottom: 10 }}><Text strong>{ten}</Text><Input.TextArea autoSize={{ minRows: 2 }} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></div>
      ))}
      <Button size="small" onClick={() => setV(loiDeXuat(n))}>Lấy lại theo số tự tổng hợp</Button>
    </Modal>
  )
}

/** Phường sửa số điều tiết của một trường, đặt cạnh số trường khai và số phần mềm tính */
function SuaDieuTietPhuong({ t, dong }: { t: Truong9530; dong: () => void }) {
  const { message } = App.useApp()
  const luu = useRaSoatTt100Store((s) => s.luuDieuTietPhuong9530)
  const dang = phuongConDung(t)
  const khai = t.kq.dieuTiet
  const { tinh, xong } = t.kq.kiemSoat
  const [v, setV] = useState<DieuTiet9530>(() => dang?.dieuTiet ?? khai)
  const [lyDo, setLyDo] = useState(t.phuong?.dieuTiet ? t.phuong.lyDo : '')
  const giong = giongDieuTiet(v, khai)
  const loi = giong ? [] : loiDieuTietPhuong(t.kq.cot.c1, v, lyDo)
  const c = cotTuDieuTiet(t.kq.cot.c1, v)
  const theoBan = t.bao!.guiLuc!
  const ghi = () => {
    if (!giong) luu(t.dv.id, { dieuTiet: v, lyDo: lyDo.trim(), theoBan })
    else if (t.phuong?.dieuTiet) luu(t.dv.id, { lyDo: '', theoBan })
    message.success(giong ? 'Dùng số trường khai' : 'Đã lưu đề xuất của phường')
    dong()
  }
  const dongSo = (so: string, ten: string, k: keyof DieuTiet9530, tinhLa: number | null, le = false) => ({ so, ten, k, tinhLa, le })
  const cac = [
    dongSo('(2)', 'Đã bố trí đủ việc (người)', 'du', tinh.du), dongSo('(3)', 'Chưa đủ việc (người)', 'chuaDu', tinh.chuaDu),
    dongSo('(4)', 'Giờ/ngày chưa dùng hết của người ở cột (3)', 'gioChuaDung', tinh.gioChuaDung, true), dongSo('(5)', 'Cần điều chuyển đi (người)', 'dieuChuyenDi', tinh.dieuChuyenDi),
    dongSo('(7)', 'Cần hợp đồng lao động (người)', 'canHopDong', tinh.can), dongSo('(8)', 'Cần điều chuyển đến (người)', 'canDieuChuyenDen', null),
    dongSo('(9)', 'Giờ/ngày cần trường khác dùng chung', 'gioCanDungChung', tinh.gioCanDungChung, true),
  ]
  return (
    <Modal open title={`Phường đề xuất điều tiết: ${t.dv.ten}`} okText="Lưu" cancelText="Hủy" onCancel={dong} onOk={ghi} okButtonProps={{ disabled: loi.length > 0 }} width={720}>
      <Space wrap style={{ marginBottom: 8 }}>
        <Button size="small" onClick={() => setV(khai)}>Lấy số trường khai</Button>
        <Button size="small" disabled={!xong} onClick={() => setV({ du: tinh.du, chuaDu: tinh.chuaDu, gioChuaDung: tinh.gioChuaDung, dieuChuyenDi: tinh.dieuChuyenDi, canHopDong: tinh.can, canDieuChuyenDen: 0, gioCanDungChung: tinh.gioCanDungChung })}>Lấy số phần mềm tính</Button>
        <Text type="secondary">{t.kq.cot.c1} biên chế, {t.kq.tong.hopDong} hợp đồng lao động đang có mặt</Text>
      </Space>
      <Table
        className="bang-gon" size="small" bordered pagination={false} rowKey="so" dataSource={cac} scroll={{ x: 620 }}
        columns={[
          { title: 'Cột', dataIndex: 'so', width: 48, align: 'center' }, { title: 'Nội dung', dataIndex: 'ten', width: 290 },
          { title: 'Trường khai', key: 'khai', width: 90, align: 'center', render: (_, d) => so2(khai[d.k]) },
          { title: 'Phần mềm tính', key: 'tinh', width: 90, align: 'center', render: (_, d) => (!xong ? '-' : d.tinhLa === null ? 'gộp ở (7)' : so2(d.tinhLa)) },
          { title: 'Phường đề xuất', key: 'p', width: 100, align: 'center', render: (_, d) => <OSo xem={false} le={d.le} v={v[d.k]} doi={(x) => setV({ ...v, [d.k]: x ?? 0 })} /> },
        ]}
      />
      <Text style={{ display: 'block', margin: '8px 0' }}>Lên Mẫu số 02: tổng số còn thiếu {so2(c.c6)} (trường khai {so2(t.kq.cot.c6)}); giờ chưa dùng hết {so2(c.c4)}; giờ cần dùng chung {so2(c.c9)} (chia 8).</Text>
      {!giong && <Input.TextArea autoSize={{ minRows: 2 }} aria-label="Lý do của phường" placeholder="Lý do phường đề xuất khác số trường khai" value={lyDo} onChange={(e) => setLyDo(e.target.value)} />}
      {loi.map((x) => <Text key={x} type="danger" style={{ display: 'block', marginTop: 4 }}>{x}</Text>)}
    </Modal>
  )
}

function DieuTietPhuong({ ds, th, coSua }: { ds: Truong9530[]; th: ReturnType<typeof tongHop9530>; coSua: boolean }) {
  const [suaId, setSuaId] = useState<string>()
  const gui = ds.filter((t) => t.daGui)
  const dangSua = gui.find((t) => t.dv.id === suaId)
  const nguon = useMemo(() => nguonTheoViTri(ds, th), [ds, th])
  const canDoi = canDoiPhuong(th.tongCot)
  const trangThai = (t: Truong9530) => (phuongConDung(t) ? <Tag color="processing">Phường đã sửa</Tag> : t.phuong?.dieuTiet ? <Tag color="warning">Trường gửi lại, xem lại</Tag> : <Tag>Theo trường khai</Tag>)
  const bang = { className: 'bang-gon', size: 'small' as const, bordered: true, pagination: false as const, sticky: { offsetHeader: 0 } }
  const nhieuDong = (x: string[]) => (x.length ? <span style={{ whiteSpace: 'pre-line' }}>{x.join('\n')}</span> : '-')
  if (!gui.length) return null
  return (
    <>
      <Card size="small" title="Nguồn và nhu cầu theo vị trí giữa các trường đã gửi">
        <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>Phần mềm tính từ mục 1, 2 của các trường. Gợi ý chỉ so cùng vị trí và số giờ, chưa xét khoảng cách, chuyên môn của từng người.</Text>
        <Table
          {...bang} rowKey="ma" dataSource={nguon} scroll={{ x: 1130 }} locale={{ emptyText: 'Không có vị trí nào thừa hoặc thiếu' }}
          columns={[
            { title: 'Vị trí việc làm', key: 'ten', width: 160, fixed: 'left', render: (_, d) => tenNguon(d) },
            { title: 'Còn giờ rảnh', key: 'r', width: 170, render: (_, d) => nhieuDong(d.ranh) }, { title: 'Cần chuyển đi', key: 'di', width: 150, render: (_, d) => nhieuDong(d.chuyenDi) },
            { title: 'Thiếu người (chưa kể hợp đồng đang có)', key: 'th', width: 170, render: (_, d) => nhieuDong(d.thieu) }, { title: 'Cần dùng chung', key: 'c', width: 150, render: (_, d) => nhieuDong(d.canChung) },
            { title: 'Gợi ý', key: 'g', width: 330, render: (_, d) => nhieuDong(d.goiY) },
          ]}
        />
      </Card>
      <Card size="small" title="Phường đề xuất bố trí, điều tiết từng trường (người)">
        {canDoi.map((x) => <Alert key={x} type="warning" showIcon style={{ marginBottom: 8 }} title={x} />)}
        <Table<Truong9530>
          {...bang} rowKey={(t) => t.dv.id} dataSource={gui} scroll={{ x: 1500 }}
          columns={[
            { title: 'Trường', key: 'ten', width: 170, fixed: 'left', render: (_, t) => t.dv.ten },
            { title: 'Số dùng', key: 'tt', width: 160, render: (_, t) => trangThai(t) },
            ...COT.map((k, i) => ({
              title: `${TEN_COT_DIEU_TIET[k]} (${i + 1})`, key: k, width: k === 'c4' ? 130 : 92, align: 'center' as const,
              render: (_: unknown, t: Truong9530) => {
                const p = cotPhuong(t)[k]
                return Math.abs(p - t.kq.cot[k]) < 0.005 ? so2(p) : <><b>{so2(p)}</b><Text type="secondary" style={{ display: 'block', fontSize: 12 }}>khai {so2(t.kq.cot[k])}</Text></>
              },
            })),
            { title: 'Lý do của phường', key: 'ld', width: 240, render: (_, t) => phuongConDung(t)?.lyDo ?? '' },
            ...(coSua ? [{ title: '', key: 'sua', width: 60, fixed: 'right' as const, render: (_: unknown, t: Truong9530) => <Button size="small" onClick={() => setSuaId(t.dv.id)}>Sửa</Button> }] : []),
          ]}
          summary={() => (
            <Table.Summary fixed="top">
              <Table.Summary.Row className="rs-tong">
                <Table.Summary.Cell index={0} colSpan={2}>Tổng cộng (trường đã gửi)</Table.Summary.Cell>
                {COT.map((k, i) => <Table.Summary.Cell key={k} index={i + 2} align="center">{so2(th.tongCot[k])}{Math.abs(th.tongCot[k] - th.tongKhai[k]) >= 0.005 && <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>khai {so2(th.tongKhai[k])}</Text>}</Table.Summary.Cell>)}
                <Table.Summary.Cell index={11} colSpan={coSua ? 2 : 1} />
              </Table.Summary.Row>
            </Table.Summary>
          )}
        />
        <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 6 }}>Số ở bảng này lên mục 2 Mẫu số 02. Tài khoản trường không hiện phần này; báo cáo của trường giữ nguyên.</Text>
      </Card>
      {dangSua && <SuaDieuTietPhuong key={dangSua.dv.id} t={dangSua} dong={() => setSuaId(undefined)} />}
    </>
  )
}

function TongHopPhuong9530({ ds, nguoiKy }: { ds: Truong9530[]; nguoiKy: (donViId: string) => string }) {
  const { message } = App.useApp()
  const { laQuanTri, isVHXH } = useAuth()
  const coSua = laQuanTri || isVHXH
  const ch = cauHinh9530(useRaSoatTt100Store((s) => s.cauHinh9530s))
  const datCauHinh = useRaSoatTt100Store((s) => s.datCauHinh9530)
  const moLai = useRaSoatTt100Store((s) => s.moLai9530)
  const deXuat = useRaSoatTt100Store((s) => s.deXuat9530s)
  const [xemId, setXemId] = useState<string>()
  const [tra, setTra] = useState<{ t: Truong9530; lyDo: string }>()
  const [sua, setSua] = useState<string>()
  const th = useMemo(() => tongHop9530(ds), [ds])
  const nhom = th.nhom.filter((n) => n.truongs.length)
  const tachPhuong = ds.filter((t) => t.daGui).reduce((s, { kq: { kiemSoat: { tach } } }) => ({
    dangHopDong: s.dangHopDong + tach.dangHopDong, thayDichVu: s.thayDichVu + tach.thayDichVu, tangThem: s.tangThem + tach.tangThem,
  }), { dangHopDong: 0, thayDichVu: 0, tangThem: 0 })
  const canTraLai = ds.filter((t) => t.daGui && t.kq.kiemSoat.loi.length)
  const xem = ds.find((t) => t.dv.id === xemId)
  const nhomSua = th.nhom.find((n) => n.key === sua)
  const quaHan = soNgayDenHan(ch.han) < 0
  const oC = (v: number | string) => (typeof v === 'number' ? so2(v) : v)
  const cotDt = <T,>(lay: (d: T) => CotDieuTiet | undefined): ColumnsType<T> => COT.map((k, i) => ({
    title: `${TEN_COT_DIEU_TIET[k]} (${i + 1})`, key: k, width: k === 'c4' ? 130 : 92, align: 'center', render: (_, d) => { const c = lay(d); return c ? so2(c[k]) : '-' },
  }))
  const tongDt = (tu: number, c: CotDieuTiet) => COT.map((k, i) => <Table.Summary.Cell key={k} index={tu + i} align="center">{so2(c[k])}</Table.Summary.Cell>)
  const dongTong = (o: React.ReactNode) => <Table.Summary fixed="top"><Table.Summary.Row className="rs-tong">{o}</Table.Summary.Row></Table.Summary>
  const bang = { className: 'bang-gon', size: 'small' as const, bordered: true, pagination: false as const, sticky: { offsetHeader: 0 } }

  return (
    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
      <Space wrap>
        <Tag color={!ch.dangMo ? 'default' : quaHan ? 'error' : 'processing'}>{ch.dangMo ? `Hạn các trường nộp ${dayjs(ch.han).format('DD/MM/YYYY')}` : 'Đã đóng nhận báo cáo'}</Tag>
        <Tag color={th.daGui === th.soTruong ? 'success' : 'warning'}>Đã gửi {th.daGui}/{th.soTruong} trường</Tag>
        {coSua && <DatePicker format="DD/MM/YYYY" allowClear={false} value={dayjs(ch.han)} onChange={(d) => d && datCauHinh({ han: d.format('YYYY-MM-DD') })} />}
        {coSua && <Switch checked={ch.dangMo} checkedChildren="Đang nhận" unCheckedChildren="Đã đóng" onChange={(v) => datCauHinh({ dangMo: v })} />}
        <Button type="primary" icon={<FileWordOutlined />} onClick={() => taiMau02(th, deXuat)}>Xuất Word Mẫu số 02</Button>
      </Space>
      {th.daGui < th.soTruong && <Alert type="warning" showIcon title={`Còn ${th.soTruong - th.daGui} trường chưa gửi: biểu mới có số biên chế, hợp đồng theo hồ sơ của các trường này, chưa có phần trường khai.`} />}
      {canTraLai.length > 0 && <Alert type="error" showIcon title={`Mục 3 còn mâu thuẫn, cần trả lại để sửa: ${canTraLai.map((t) => t.dv.ten).join('; ')}. Bấm tên trường để xem chỗ sai.`} />}
      <Card size="small" title="Tình hình nộp và đề xuất của từng trường" extra={<Text>Cột (7) + (8): {tachPhuong.dangHopDong} đang hợp đồng lao động, {tachPhuong.thayDichVu} thay hợp đồng dịch vụ, <b>{tachPhuong.tangThem} tăng thêm</b></Text>}>
        <Table<Truong9530>
          {...bang} rowKey={(t) => t.dv.id} dataSource={ds} scroll={{ x: 1650 }}
          columns={[
            { title: 'Trường', key: 'ten', width: 170, fixed: 'left', render: (_, t) => <a onClick={() => setXemId(t.dv.id)}>{t.dv.ten}</a> },
            {
              title: 'Tình trạng', key: 'tt', width: 150,
              render: (_, t) => (t.daGui ? <Tag color="success">Đã gửi {dayjs(t.bao!.guiLuc!).format('HH:mm DD/MM')}</Tag> : t.bao?.traLai ? <Tag color="error">Đã trả lại</Tag> : <Tag color={quaHan ? 'error' : 'warning'}>{t.bao ? 'Đang khai' : 'Chưa khai'}</Tag>),
            },
            { title: 'Số người theo giờ (B/8)', key: 'C', width: 80, align: 'center', render: (_, t) => (t.daGui ? so2(t.kq.C) : '-') },
            {
              title: 'Kiểm tra mục 3', key: 'kt', width: 120,
              render: (_, t) => {
                if (!t.daGui) return '-'
                const { loi, giaiTrinh } = t.kq.kiemSoat
                return loi.length ? <Tag color="error">{loi.length} chỗ sai</Tag> : giaiTrinh.length ? <Tag color="warning">{giaiTrinh.length} giải trình</Tag> : <Tag color="success">Khớp</Tag>
              },
            },
            ...cotDt<Truong9530>((t) => (t.daGui ? t.kq.cot : undefined)),
            { title: 'Trong (7) + (8): tăng thêm', key: 'tang', width: 84, align: 'center', render: (_, t) => (t.daGui ? t.kq.kiemSoat.tach.tangThem : '-') },
            {
              title: '', key: 'nut', width: 180,
              render: (_, t) => (
                <Space size={4}>
                  <Button size="small" icon={<FileWordOutlined />} onClick={() => taiMau01(t, nguoiKy(t.dv.id))}>Mẫu 01</Button>
                  {coSua && t.daGui && <Button size="small" danger onClick={() => setTra({ t, lyDo: t.kq.kiemSoat.loi.join('\n') })}>Trả lại</Button>}
                </Space>
              ),
            },
          ]}
          summary={() => dongTong(<><Table.Summary.Cell index={0} colSpan={2}>Tổng cộng (trường đã gửi)</Table.Summary.Cell><Table.Summary.Cell index={2} align="center">{so2(ds.reduce((s, t) => s + (t.daGui ? t.kq.C : 0), 0))}</Table.Summary.Cell><Table.Summary.Cell index={3} />{tongDt(4, th.tongKhai)}<Table.Summary.Cell index={13} align="center">{tachPhuong.tangThem}</Table.Summary.Cell><Table.Summary.Cell index={14} /></>)}
        />
      </Card>
      <Card size="small" title="Mẫu số 02, mục 1.1. Đề xuất phương án theo loại hình">
        <Table<NhomLoaiHinh9530>
          {...bang} rowKey="key" dataSource={nhom} scroll={{ x: 980 }}
          columns={[
            { title: 'Cấp học, loại hình', key: 'ten', width: 190, render: (_, n) => tenLoaiHinh(n.key) },
            { title: 'Số trường', key: 'so', width: 64, align: 'center', render: (_, n) => n.truongs.length },
            ...([['chuyenTrach', 'Cần người chuyên trách'], ['kiemNhiem', 'Kiêm nhiệm tại đơn vị'], ['dungChung', 'Dùng chung với đơn vị lân cận']] as const).map(([k, title]) => ({
              title, key: k, width: 220, render: (_: unknown, n: NhomLoaiHinh9530) => {
                const ban = deXuat.find((d) => d.id === n.key)
                return <>{loiDeXuat(n, ban)[k] || '-'}{ban?.[k] !== undefined && <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>Phòng VHXH đã sửa</Text>}</>
              },
            })),
            ...(coSua ? [{ title: '', key: 'sua', width: 60, render: (_: unknown, n: NhomLoaiHinh9530) => <Button size="small" onClick={() => setSua(n.key)}>Sửa</Button> }] : []),
          ]}
          summary={() => dongTong(<><Table.Summary.Cell index={0}>Tổng cộng</Table.Summary.Cell><Table.Summary.Cell index={1} align="center">{th.soTruong}</Table.Summary.Cell><Table.Summary.Cell index={2} colSpan={coSua ? 4 : 3} /></>)}
        />
      </Card>
      <Card size="small" title="Mẫu số 02, mục 1.2. Thực trạng nhân sự hỗ trợ giáo dục">
        <Table<DongPhuong>
          {...bang} rowKey="ma" dataSource={th.dong} scroll={{ x: 980 }}
          columns={[
            { title: 'Vị trí việc làm', key: 'ten', width: 280, render: (_, d) => tenViTri9530(d.ma) },
            ...([['tong', 'Tổng (2)'], ['bienChe', 'Biên chế (3)'], ['hopDong', 'HĐ lao động (4)'], ['dichVu', 'HĐ dịch vụ (5)'], ['chung', 'Dùng chung (6)']] as const).map(([k, title]) => ({
              title, key: k, width: 78, align: 'center' as const, render: (_: unknown, d: DongPhuong) => oC(d[k]),
            })),
            { title: 'Giao kiêm nhiệm (7)', key: 'kn', width: 310, render: (_, d) => <span style={{ whiteSpace: 'pre-line' }}>{d.kiemNhiem}</span> },
          ]}
          summary={() => dongTong(<><Table.Summary.Cell index={0}>Tổng cộng</Table.Summary.Cell>{([th.tong.tong, th.tong.bienChe, th.tong.hopDong, th.tong.dichVu, th.tong.chung]).map((v, i) => <Table.Summary.Cell key={i} index={i + 1} align="center">{so2(v)}</Table.Summary.Cell>)}<Table.Summary.Cell index={6} /></>)}
        />
      </Card>
      <DieuTietPhuong ds={ds} th={th} coSua={coSua} />
      <Card size="small" title="Mẫu số 02, mục 2. Đề xuất bố trí, điều tiết theo loại hình (người)">
        <Table<NhomLoaiHinh9530>
          {...bang} rowKey="key" dataSource={nhom} scroll={{ x: 1056 }}
          columns={[{ title: 'Cấp học, loại hình', key: 'ten', width: 190, fixed: 'left', render: (_, n) => tenLoaiHinh(n.key) }, ...cotDt<NhomLoaiHinh9530>((n) => (n.daGui ? n.cot : undefined))]}
          summary={() => dongTong(<><Table.Summary.Cell index={0}>Tổng cộng</Table.Summary.Cell>{tongDt(1, th.tongCot)}</>)}
        />
        <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 6 }}>Tiêu đề cột lấy theo mục 3 Mẫu số 01, vì Mẫu số 02 bản ký in nhầm bốn cột cùng là "Tổng số còn thiếu". File Word xuất đủ {LOAI_HINH_9530.length} dòng loại hình của mẫu.</Text>
      </Card>

      <Drawer open={!!xem} onClose={() => setXemId(undefined)} size={1060} title={xem ? `Mẫu số 01: ${xem.dv.ten}` : ''}>
        {xem && (
          <>
            {!xem.daGui && <Alert type="info" showIcon style={{ marginBottom: 12 }} title="Trường chưa gửi: đây là bản đang khai." />}
            {xem.kq.kiemSoat.loi.map((x) => <Alert key={x} type="error" showIcon style={{ marginBottom: 8 }} title={x} />)}
            {xem.kq.luuY.map((x) => <Alert key={x} type="warning" showIcon style={{ marginBottom: 8 }} title={x} />)}
            <Mau01 t={xem} xem doiViTri={() => {}} doiDieuTiet={() => {}} giaiTrinh={xem.bao?.giaiTrinh} />
          </>
        )}
      </Drawer>
      <Modal
        open={!!tra} title={`Trả lại báo cáo của ${tra?.t.dv.ten ?? ''}`} okText="Trả lại" cancelText="Hủy" okButtonProps={{ danger: true, disabled: !tra?.lyDo.trim() }} onCancel={() => setTra(undefined)}
        onOk={() => { if (tra) { moLai(tra.t.dv.id, tra.lyDo.trim()); message.success('Đã trả lại để trường sửa'); setTra(undefined) } }}
      >
        <Input.TextArea autoSize={{ minRows: 3 }} placeholder="Nội dung trường cần sửa" value={tra?.lyDo} onChange={(e) => tra && setTra({ ...tra, lyDo: e.target.value })} />
      </Modal>
      {nhomSua && <SuaDeXuat key={nhomSua.key} n={nhomSua} ban={deXuat.find((d) => d.id === nhomSua.key)} dong={() => setSua(undefined)} />}
    </Space>
  )
}

/**
 * Báo cáo nhân sự hỗ trợ giáo dục theo Công văn 9530/BGDĐT-NGCBQLGD: tài khoản trường khai Mẫu số 01,
 * cấp phường xem tổng hợp Mẫu số 02.
 */
export default function HoTroCv9530Tab() {
  const { message } = App.useApp()
  const { scopeDonViId } = useAuth()
  const { trongPhamVi } = usePhamVi()
  const donVis = useDanhMucStore((s) => s.donVis)
  const quyMos = useDanhMucStore((s) => s.quyMoTruongs)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const baoCaos = useRaSoatTt100Store((s) => s.baoCao9530s)
  const ch = cauHinh9530(useRaSoatTt100Store((s) => s.cauHinh9530s))
  const dtPhuong = useRaSoatTt100Store((s) => s.dieuTietPhuong9530s)
  const luu = useRaSoatTt100Store((s) => s.luu9530)
  const moLai = useRaSoatTt100Store((s) => s.moLai9530)
  /** Bản đang sửa, chưa lưu */
  const [nhap, setNhap] = useState<NoiDung & { donViId: string }>()

  const ds = useMemo<Truong9530[]>(() => {
    const cd = new Map(chucDanhs.map((c) => [c.id, c]))
    const layCd = (id?: string): ChucDanhTra | undefined => (id ? cd.get(id) : undefined)
    return donVis.filter((d) => d.active && laCapHoc(d.loai) && trongPhamVi(d.id)).sort(soSanhTruong).map((dv) => {
      const cap = dv.loai as CapHoc
      const bao = baoCaos.find((b) => b.id === idBaoCao9530(dv.id))
      const daGui = !!bao?.guiLuc
      const so = (daGui && bao.soLieuGui) || soNguoiHoTro(cap, vienChucs.filter((v) => v.donViId === dv.id), layCd)
      const loaiHinh = (daGui && bao.loaiHinhGui) || loaiHinhCua(cap, phanHieuMacDinh(quyMos.find((q) => q.id === idQuyMo(dv.id, namHocHienHanh()))))
      const nd = !daGui && nhap?.donViId === dv.id ? nhap : bao ?? TRONG
      const phuong = dtPhuong.find((p: DieuTietPhuong9530) => p.id === `dtp9530__${dv.id}`)
      return { dv, cap, bao, daGui, so, loaiHinh, phuong, kq: tinh9530(cap, so, nd) }
    })
  }, [donVis, quyMos, chucDanhs, vienChucs, baoCaos, dtPhuong, nhap, trongPhamVi])

  // Rời trang khi chưa bấm lưu: tự lưu tạm để không mất công khai
  const choLuu = useRef<typeof nhap>(undefined)
  useEffect(() => { choLuu.current = nhap }, [nhap])
  useEffect(() => () => { if (choLuu.current && useAuthStore.getState().currentUser) luu(choLuu.current) }, [luu])

  const nguoiKy = (donViId: string) => {
    const ht = vienChucs.find((v) => v.donViId === donViId && v.chucVu === 'HT' && duocTinhSoLieu(v))
    return ht ? vietHoaDauTu(`${ht.ho} ${ht.ten}`) : ''
  }

  if (!scopeDonViId) return ds.length ? <TongHopPhuong9530 ds={ds} nguoiKy={nguoiKy} /> : <Empty description="Không có trường trong phạm vi theo dõi" />
  const t = ds.find((x) => x.dv.id === scopeDonViId)
  if (!t) return <Empty description="Báo cáo chỉ áp dụng cho trường mầm non, tiểu học, THCS" />

  const hienTai: NoiDung = nhap?.donViId === scopeDonViId ? nhap : t.bao ?? TRONG
  const doi = (p: Partial<NoiDung>) => setNhap({ viTri: hienTai.viTri, dieuTiet: hienTai.dieuTiet, giaiTrinh: hienTai.giaiTrinh, ...p, donViId: scopeDonViId })
  const khoa = t.daGui || !ch.dangMo
  const chuaLuu = !khoa && nhap?.donViId === scopeDonViId
  const luuTam = () => { luu({ donViId: scopeDonViId, viTri: hienTai.viTri, dieuTiet: hienTai.dieuTiet, giaiTrinh: hienTai.giaiTrinh }); setNhap(undefined); message.success('Đã lưu tạm') }
  const gui = () => {
    // Gửi thì ghi đủ mọi vị trí (cả phần gợi ý đang hiện) để bản gửi không đổi theo phần mềm
    const viTri = Object.fromEntries(t.kq.dong.map((d) => [d.ma, d.khai]))
    // Lý do của nội dung nay đã khớp thì bỏ
    const giaiTrinh = Object.fromEntries(t.kq.kiemSoat.giaiTrinh.map((g) => [g.ma, hienTai.giaiTrinh?.[g.ma]?.trim() ?? '']))
    luu({ donViId: scopeDonViId, viTri, dieuTiet: t.kq.dieuTiet, giaiTrinh }, { soLieuGui: t.so, loaiHinhGui: t.loaiHinh })
    setNhap(undefined)
    message.success('Đã gửi báo cáo về Phòng Văn hóa - Xã hội')
  }
  const quaHan = soNgayDenHan(ch.han) < 0

  return (
    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
      <Alert type="info" showIcon title="Báo cáo mô tả công việc, xác định số lượng và phương án bố trí nhân sự hỗ trợ giáo dục (Mẫu số 01, Công văn 9530/BGDĐT-NGCBQLGD ngày 24/12/2026)" />
      <Space wrap>
        <Tag color={!ch.dangMo ? 'default' : quaHan ? 'error' : 'processing'}>{ch.dangMo ? `Hạn nộp ${dayjs(ch.han).format('DD/MM/YYYY')}` : 'Đã đóng nhận báo cáo'}</Tag>
        {t.daGui ? <Tag color="success">Đã gửi {formatDatetime(t.bao!.guiLuc!)}</Tag> : <Tag color="warning">Chưa gửi</Tag>}
        {chuaLuu && <Tag color="orange">Có thay đổi chưa lưu</Tag>}
        {!khoa && <Button icon={<SaveOutlined />} onClick={luuTam} disabled={!chuaLuu}>Lưu tạm</Button>}
        {!khoa && (
          <Popconfirm title="Gửi báo cáo về Phòng Văn hóa - Xã hội?" okText="Gửi" cancelText="Hủy" onConfirm={gui} disabled={t.kq.loi.length > 0}>
            <Button type="primary" icon={<SendOutlined />} disabled={t.kq.loi.length > 0}>Gửi báo cáo</Button>
          </Popconfirm>
        )}
        {t.daGui && ch.dangMo && (
          <Popconfirm title="Rút báo cáo về để sửa?" description="Sửa xong phải gửi lại." okText="Rút về" cancelText="Hủy" onConfirm={() => moLai(scopeDonViId)}><Button>Rút về để sửa</Button></Popconfirm>
        )}
        <Button icon={<FileWordOutlined />} onClick={() => taiMau01(t, nguoiKy(scopeDonViId))}>Xuất Word Mẫu số 01</Button>
      </Space>
      {t.bao?.traLai && !t.daGui && <Alert type="error" showIcon title={`Phòng VHXH trả lại: ${t.bao.traLai.lyDo}`} />}
      {!khoa && t.kq.loi.length > 0 && (
        <Alert type="warning" showIcon title="Cần hoàn thành trước khi gửi" description={<ul style={{ margin: 0, paddingInlineStart: 18 }}>{t.kq.loi.map((x) => <li key={x}>{x}</li>)}</ul>} />
      )}
      {t.kq.luuY.map((x) => <Alert key={x} type="warning" showIcon title={x} />)}
      <Mau01
        t={t} xem={khoa}
        doiViTri={(ma, p) => doi({ viTri: { ...hienTai.viTri, [ma]: { ...hienTai.viTri[ma], ...p } } })}
        doiDieuTiet={(p) => doi({ dieuTiet: { ...hienTai.dieuTiet, ...p } })}
        giaiTrinh={hienTai.giaiTrinh} doiGiaiTrinh={(ma, chu) => doi({ giaiTrinh: { ...hienTai.giaiTrinh, [ma]: chu } })}
      />
    </Space>
  )
}
