import { Card, Col, Row, Table, Typography } from 'antd'
import { useNavigate } from 'react-router-dom'
import { useDanhMucStore } from '@/store/danhMucStore'
import type { DonVi, KhoiDonVi } from '@/types/donVi'
import type { VienChuc } from '@/types/vienChuc'
import { bienCheGiao, chiTieuCua, daGiao, demCoMat, namHienTai } from '@/utils/bienCheGiao'
import type { SoCoMat } from '@/utils/bienCheGiao'
import { soSanhTruong } from '@/utils/dinhMuc'
import { nguonBienChe } from '@/utils/nhomViTri'
import { canNhapLuong, thieuLuong } from '@/utils/thieuHoSo'
import { coCauLlct, coCauNgach, coCauQlnn, coCauTuoi } from './coCau'
import { OSo, TheCoCau, TheSapDenHan } from './ThanhPhan'
import { MA_DON_VI_LANH_DAO, useSoLieuKhoi } from './useSoLieuKhoi'

const { Text } = Typography

interface Dong { key: string; ten: string; dv?: DonVi; giao: number | null; cm: SoCoMat; congChuc: number; vienChuc: number; canLuong: number; coLuong: number }

/** Tổng quan khối Cơ quan UBND phường hoặc khối Đơn vị sự nghiệp (tài khoản cấp phường) */
export default function TongQuanKhoi({ khoi }: { khoi: KhoiDonVi }) {
  const navigate = useNavigate()
  const { vienChucs, donVis, idCoLuong, nhomCd, alerts, canNhacBn, chuaNhapBn } = useSoLieuKhoi()
  const chiTieus = useDanhMucStore((s) => s.chiTieuBienChes)
  const laDvsn = khoi === 'DVSN'
  const nam = namHienTai()

  const dvLanhDao = donVis.find((d) => d.ma === MA_DON_VI_LANH_DAO)
  const lanhDao = vienChucs.filter((v) => v.donViId === dvLanhDao?.id)
  const nguoi = vienChucs.filter((v) => v.donViId !== dvLanhDao?.id)
  const cacPhong = donVis.filter((d) => d.id !== dvLanhDao?.id).sort(soSanhTruong)
  const tenDv = (id: string) => donVis.find((d) => d.id === id)?.ten ?? ''
  const demLuong = (ds: VienChuc[]) => {
    const can = ds.filter(canNhapLuong)
    return { canLuong: can.length, coLuong: can.filter((v) => !thieuLuong(v, idCoLuong)).length }
  }
  const luong = demLuong(vienChucs)
  const soThieu = luong.canLuong - luong.coLuong

  const dong = (key: string, ten: string, ds: VienChuc[], giao: number | null, dv?: DonVi): Dong => ({
    key, ten, dv, giao, cm: demCoMat(ds, nhomCd), ...demLuong(ds),
    congChuc: ds.filter((v) => v.loaiLaoDong === 'CONG_CHUC').length,
    vienChuc: ds.filter((v) => v.loaiLaoDong === 'VIEN_CHUC' || v.loaiLaoDong === 'TAP_SU').length,
  })
  const giaoCua = (d: DonVi) => { const t = chiTieuCua(chiTieus, d.id, nam)?.tong; return daGiao(t) ? bienCheGiao(t) : null }
  const dongs = cacPhong.map((d) => dong(d.id, d.ten, nguoi.filter((v) => v.donViId === d.id), giaoCua(d), d))
  // Chưa đủ số giao của mọi đơn vị thì không cộng, tránh so tổng thiếu với số có mặt
  const duSoGiao = dongs.length > 0 && dongs.every((d) => d.giao != null)
  const data = [dong('TONG', laDvsn ? 'Tổng khối' : 'Tổng các phòng', nguoi, duSoGiao ? dongs.reduce((s, d) => s + (d.giao ?? 0), 0) : null), ...dongs]
  const gach = <Text type="secondary">-</Text>
  const cotSo = (title: string, key: string, lay: (r: Dong) => React.ReactNode, width = 80) =>
    ({ title, key, width, align: 'center' as const, render: (_: unknown, r: Dong) => (r.dv && !r.cm.tong && key !== 'giao' && key !== 'cm' ? gach : lay(r)) })

  const nguonDongs = [
    { ten: 'Ngân sách', so: nguoi.filter((v) => demCoMat([v], nhomCd).bienChe && nguonBienChe(v) === 'NGAN_SACH').length },
    { ten: 'Nguồn thu sự nghiệp', so: nguoi.filter((v) => demCoMat([v], nhomCd).bienChe && nguonBienChe(v) === 'SU_NGHIEP').length },
    { ten: 'Hợp đồng', so: data[0].cm.hopDong },
    { ten: 'Chưa ghi nguồn', so: data[0].cm.chuaRoNguon, chuaKhai: true },
  ]

  return (
    <>
      <Row gutter={[12, 12]}>
        <OSo ten={laDvsn ? 'Người làm việc tại các đơn vị' : 'Cán bộ, công chức các phòng'} so={nguoi.length} mau="#2563eb" onClick={() => navigate('/vien-chuc')} />
        {!laDvsn && dvLanhDao && <OSo ten="Lãnh đạo HĐND, UBND" so={lanhDao.length} mau="#6366f1" onClick={() => navigate(`/vien-chuc?donVi=${dvLanhDao.id}`)} />}
        <OSo ten="Đến hạn nâng lương 90 ngày" so={luong.canLuong > 0 && luong.coLuong === 0 ? 'chưa nhập lương' : alerts.length} mau="#d97706" onClick={() => navigate('/bang-tong-hop-luong')} />
        <OSo ten="Lãnh đạo chưa nhập QĐ bổ nhiệm" so={chuaNhapBn.length} mau="#8b5cf6" onClick={() => navigate('/bo-nhiem?loc=CHUA_NHAP')} />
      </Row>

      <Row gutter={[12, 12]} style={{ marginTop: 12 }}>
        <Col xs={24} xl={14}>
          <Card size="small" className="chart-card" title={laDvsn ? 'Nhân sự theo đơn vị' : 'Nhân sự theo phòng'} style={{ height: '100%' }}>
            <Table<Dong>
              size="small" bordered pagination={false} rowKey="key" dataSource={data} scroll={{ x: laDvsn ? 700 : 630 }}
              rowClassName={(r) => (r.dv ? '' : 'dash-tong-row')}
              columns={[
                { title: laDvsn ? 'Đơn vị' : 'Phòng', key: 'ten', width: 190, render: (_, r) => (r.dv ? <a onClick={() => navigate(`/vien-chuc?donVi=${r.key}`)}>{r.ten}</a> : r.ten) },
                cotSo('Biên chế giao', 'giao', (r) => r.giao ?? gach),
                cotSo('Có mặt', 'cm', (r) => (r.cm.tong || !r.dv ? <b>{r.cm.tong}</b> : <Text type="warning">chưa có hồ sơ</Text>), 95),
                ...(laDvsn
                  ? [cotSo('Công chức', 'cc', (r) => r.congChuc), cotSo('Viên chức', 'vc', (r) => r.vienChuc), cotSo('Hợp đồng', 'hd', (r) => r.cm.hopDong)]
                  : [cotSo('Lãnh đạo', 'ld', (r) => r.cm.lanhDao), cotSo('Chuyên môn', 'cmon', (r) => r.cm.chuyenMon + r.cm.hoTro, 90)]),
                cotSo('Đã có lương', 'luong', (r) => <span style={{ color: r.coLuong < r.canLuong ? '#d97706' : '#16a34a' }}>{r.coLuong}/{r.canLuong}</span>, 95),
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} xl={10}>
          <TheSapDenHan alerts={alerts} boNhiem={canNhacBn} nguois={vienChucs} khoi={khoi} tenDv={tenDv} hienDonVi soThieuLuong={soThieu} soQdChuaNhap={chuaNhapBn.length} />
        </Col>
      </Row>

      <Row gutter={[12, 12]} style={{ marginTop: 12 }}>
        <Col xs={24} lg={12}><TheCoCau ten={laDvsn ? 'Nguồn trả lương' : 'Ngạch công chức'} tong={nguoi.length} dongs={laDvsn ? nguonDongs : coCauNgach(nguoi, nhomCd)} /></Col>
        <Col xs={24} lg={12}><TheCoCau ten="Độ tuổi" tong={nguoi.length} dongs={coCauTuoi(nguoi)} /></Col>
        <Col xs={24} lg={12}><TheCoCau ten="Lý luận chính trị" tong={nguoi.length} dongs={coCauLlct(nguoi)} /></Col>
        <Col xs={24} lg={12}><TheCoCau ten="Quản lý nhà nước" tong={nguoi.length} dongs={coCauQlnn(nguoi)} /></Col>
      </Row>

      {!laDvsn && dvLanhDao && lanhDao.length > 0 && (
        <Card size="small" className="chart-card" title={`Lãnh đạo HĐND, UBND (${lanhDao.length} người)`} style={{ marginTop: 12 }}
          extra={<a onClick={() => navigate(`/vien-chuc?donVi=${dvLanhDao.id}`)}>Xem danh sách</a>}>
          Quyết định lương do thành phố ký, phường trả lương và nhắc hạn. Đã nhập lương {demLuong(lanhDao).coLuong}/{demLuong(lanhDao).canLuong}
          {lanhDao.some((v) => !canNhapLuong(v)) && '; Chủ tịch HĐND chỉ hưởng phụ cấp'}.
        </Card>
      )}
      <style>{'.dash-tong-row td { background: #f0f5ff !important; font-weight: 600; }'}</style>
    </>
  )
}
