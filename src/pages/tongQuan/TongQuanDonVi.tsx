import { Card, Col, Row, Typography } from 'antd'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useDonViXemStore } from '@/store/donViXemStore'
import type { KhoiDonVi } from '@/types/donVi'
import { demCoMat } from '@/utils/bienCheGiao'
import { MUC_THIEU, canNhapLuong, thieuLuong } from '@/utils/thieuHoSo'
import { OSo, TheSapDenHan } from './ThanhPhan'
import { useSoLieuKhoi } from './useSoLieuKhoi'

const { Text } = Typography

/** Tổng quan của một phòng, một đơn vị sự nghiệp: việc của đơn vị, không so với đơn vị khác */
export default function TongQuanDonVi({ donViId, khoi }: { donViId: string; khoi: KhoiDonVi }) {
  const navigate = useNavigate()
  const { donViDuocXem } = useAuth()
  const datDonVi = useDonViXemStore((s) => s.dat)
  const tatCaDonVi = useDanhMucStore((s) => s.donVis)
  const { dangLam, vienChucs, idCoLuong, nhomCd, alerts, phieuDangXuLy, canNhacBn, chuaNhapBn } = useSoLieuKhoi()
  const cm = demCoMat(vienChucs, nhomCd)
  const theoDoiThem = donViDuocXem.filter((id) => id !== donViId)
  const canLuong = vienChucs.filter(canNhapLuong)
  const soThieu = canLuong.filter((v) => thieuLuong(v, idCoLuong)).length

  return (
    <>
      <Row gutter={[12, 12]}>
        <OSo ten="Có mặt" so={cm.tong || 'chưa có hồ sơ'} mau="#2563eb" onClick={() => navigate('/vien-chuc')} />
        <OSo ten="Lãnh đạo, quản lý" so={cm.lanhDao} mau="#6366f1" onClick={() => navigate('/vien-chuc?nhom=CBQL')} />
        <OSo ten="Chuyên môn, nghiệp vụ" so={cm.chuyenMon} mau="#0891b2" onClick={() => navigate('/vien-chuc?nhom=NV_HO_TRO')} />
        {cm.hoTro > 0 && <OSo ten="Hỗ trợ, phục vụ" so={cm.hoTro} mau="#d97706" onClick={() => navigate('/vien-chuc?nhom=NV_PHUC_VU')} />}
        {phieuDangXuLy.length > 0 && <OSo ten="Phiếu đang trình" so={phieuDangXuLy.length} mau="#f59e0b" onClick={() => navigate('/ho-so-nang-luong')} />}
        {theoDoiThem.map((id) => (
          <OSo key={id} ten={`Chuyển sang xem: ${tatCaDonVi.find((d) => d.id === id)?.ten ?? ''}`} so={dangLam.filter((v) => v.donViId === id).length} mau="#8b5cf6" onClick={() => datDonVi(id)} />
        ))}
      </Row>
      {vienChucs.length > 0 && (
        <Row gutter={[12, 12]} style={{ marginTop: 12 }}>
          <Col xs={24} lg={10}>
            <Card size="small" className="chart-card" title="Mức độ đủ hồ sơ" style={{ height: '100%' }}>
              {MUC_THIEU.map((m) => {
                const mau = m.key === 'LUONG' ? canLuong.length : vienChucs.length
                const du = mau - vienChucs.filter((v) => m.thieu(v, idCoLuong)).length
                return (
                  <div key={m.key} style={{ display: 'grid', gridTemplateColumns: '140px 1fr 60px 76px', gap: 10, alignItems: 'center', padding: '5px 0', fontSize: 13.5 }}>
                    <span>{m.ten}</span>
                    <span style={{ height: 10, background: '#eef2f7', borderRadius: 3 }}>
                      <span style={{ display: 'block', height: 10, borderRadius: 3, width: `${mau ? (du / mau) * 100 : 0}%`, background: du === mau ? '#16a34a' : '#f59e0b' }} />
                    </span>
                    <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}><b>{du}</b>/{mau}</span>
                    {du < mau ? <a onClick={() => navigate(`/vien-chuc?thieu=${m.key}`)}>Còn thiếu</a> : <Text type="secondary">Đủ</Text>}
                  </div>
                )
              })}
            </Card>
          </Col>
          <Col xs={24} lg={14}>
            <TheSapDenHan alerts={alerts} boNhiem={canNhacBn} nguois={vienChucs} khoi={khoi} tenDv={() => ''} soThieuLuong={soThieu} soQdChuaNhap={chuaNhapBn.length} />
          </Col>
        </Row>
      )}
    </>
  )
}
