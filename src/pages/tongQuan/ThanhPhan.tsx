import type { ReactNode } from 'react'
import { Card, Col, Table, Tag, Typography } from 'antd'
import { useNavigate } from 'react-router-dom'
import type { SalaryAlert } from '@/hooks/useSalaryAlerts'
import type { TinhTrangBoNhiem } from '@/utils/boNhiem'
import { moTaConLai } from '@/utils/boNhiem'
import { formatDate } from '@/utils/helpers'
import { nguoiKyQdLuong } from '@/utils/chucNangKhoi'
import type { KhoiDonVi } from '@/types/donVi'
import type { VienChuc } from '@/types/vienChuc'

const { Text } = Typography

/** Ô số ở đầu trang. Số chưa xác định được thì truyền chữ (VD "chưa nhập lương"), không hiện 0 */
export function OSo({ ten, so, mau, onClick }: { ten: string; so: number | string; mau: string; onClick?: () => void }) {
  const laChu = typeof so === 'string'
  return (
    <Col flex="1 1 165px">
      <Card size="small" className="kpi-card" hoverable={!!onClick} onClick={onClick} style={{ borderTop: `3px solid ${mau}`, height: '100%' }}>
        <div style={{ fontSize: 13, color: '#64748b', marginBottom: 4 }}>{ten}</div>
        <div style={{ fontSize: laChu ? 15 : 24, fontWeight: 700, color: laChu ? '#cf1322' : mau, fontVariantNumeric: 'tabular-nums' }}>{so}</div>
      </Card>
    </Col>
  )
}

export interface DongThanh { ten: string; so: number; chuaKhai?: boolean; onClick?: () => void }

/** Thẻ cơ cấu bằng thanh ngang: mỗi mức một dòng, "Chưa khai" màu cam ở cuối */
export function TheCoCau({ ten, dongs, tong }: { ten: string; dongs: DongThanh[]; tong: number }) {
  return (
    <Card size="small" className="chart-card" title={ten} style={{ height: '100%' }}>
      {dongs.filter((d) => d.so > 0).map((d) => (
        <div key={d.ten} style={{ display: 'grid', gridTemplateColumns: '150px 1fr 84px', gap: 10, alignItems: 'center', padding: '4px 0', fontSize: 13.5 }}>
          <span style={{ color: d.chuaKhai ? '#d97706' : undefined }}>{d.ten}</span>
          <span style={{ height: 10, background: '#eef2f7', borderRadius: 3 }}>
            <span style={{ display: 'block', height: 10, borderRadius: 3, width: `${tong ? (d.so / tong) * 100 : 0}%`, background: d.chuaKhai ? '#f59e0b' : '#2563eb' }} />
          </span>
          <span style={{ textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
            {d.onClick ? <a onClick={d.onClick}><b>{d.so}</b></a> : <b>{d.so}</b>}
            <Text type="secondary" style={{ fontSize: 12.5 }}> ({Math.round(tong ? (d.so / tong) * 100 : 0)}%)</Text>
          </span>
        </div>
      ))}
    </Card>
  )
}

interface DongHan { key: string; vcId: string; hoTen: string; donVi: string; viec: ReactNode; ngay?: string; nguoiKy?: string; conLai: string; soNgay: number }

/** Người đến hạn nâng lương (90 ngày) và lãnh đạo sắp hết nhiệm kỳ, xếp theo ngày gần nhất */
export function TheSapDenHan({ alerts, boNhiem, nguois, khoi, tenDv, hienDonVi, soThieuLuong, soQdChuaNhap }: {
  alerts: SalaryAlert[]; boNhiem: TinhTrangBoNhiem[]; nguois: VienChuc[]; khoi: KhoiDonVi; tenDv: (id: string) => string; hienDonVi?: boolean
  soThieuLuong: number; soQdChuaNhap: number
}) {
  const navigate = useNavigate()
  const ds: DongHan[] = [
    ...alerts.map((a) => ({
      key: `l-${a.vienChucId}`, vcId: a.vienChucId, hoTen: a.hoTen, donVi: a.donViTen, viec: <Tag color="orange">Nâng bậc lương</Tag>,
      nguoiKy: nguoiKyQdLuong(nguois.find((v) => v.id === a.vienChucId) ?? {}, khoi), ngay: a.ngayNangLuongTiepTheo, conLai: moTaConLai(a.daysLeft), soNgay: a.daysLeft,
    })),
    ...boNhiem.map((t) => ({
      key: `b-${t.vc.id}`, vcId: t.vc.id, hoTen: `${t.vc.ho} ${t.vc.ten}`, donVi: tenDv(t.vc.donViId), viec: <Tag color="purple">Hết nhiệm kỳ</Tag>,
      ngay: t.ngayHet, conLai: moTaConLai(t.soNgayCon), soNgay: t.soNgayCon ?? 0,
    })),
  ].sort((a, b) => a.soNgay - b.soNgay)
  // Thiếu dữ liệu thì nói rõ là chưa xác định được, tránh hiểu nhầm là không có ai đến hạn
  const chuaRo = [
    soThieuLuong > 0 && `${soThieuLuong} người chưa nhập lương nên chưa tính được hạn nâng bậc`,
    soQdChuaNhap > 0 && `${soQdChuaNhap} lãnh đạo chưa nhập quyết định bổ nhiệm nên chưa tính được nhiệm kỳ`,
  ].filter(Boolean) as string[]
  return (
    <Card size="small" className="chart-card" title={`Sắp đến hạn (${ds.length})`} style={{ height: '100%' }}>
      {chuaRo.map((c) => <div key={c} style={{ color: '#d97706', fontSize: 13.5, marginBottom: 6 }}>{c}.</div>)}
      {(ds.length > 0 || !chuaRo.length) && (
        <Table<DongHan>
          size="small" pagination={{ pageSize: 10, hideOnSinglePage: true }} rowKey="key" dataSource={ds} scroll={{ x: hienDonVi ? 880 : 680 }}
          locale={{ emptyText: 'Không có người đến hạn' }}
          columns={[
            { title: 'Họ và tên', key: 'ht', width: 180, render: (_, r) => <a onClick={() => navigate(`/vien-chuc/${r.vcId}`)}>{r.hoTen}</a> },
            ...(hienDonVi ? [{ title: 'Đơn vị', dataIndex: 'donVi', key: 'dv', width: 200 }] : []),
            { title: 'Việc', dataIndex: 'viec', key: 'viec', width: 130 },
            { title: 'Ngày', key: 'ngay', width: 100, render: (_, r) => formatDate(r.ngay) },
            { title: 'Người ký QĐ lương', dataIndex: 'nguoiKy', key: 'nk', width: 160 },
            { title: 'Còn lại', dataIndex: 'conLai', key: 'cl', width: 110 },
          ]}
        />
      )}
    </Card>
  )
}
