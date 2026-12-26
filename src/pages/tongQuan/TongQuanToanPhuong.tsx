import { Card, Table, Typography } from 'antd'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useKhoiStore } from '@/store/khoiStore'
import { KHOI_DON_VI, khoiCuaLoai } from '@/types/donVi'
import type { KhoiDonVi } from '@/types/donVi'
import { laBienChe } from '@/utils/dinhMuc'
import { canNhapLuong, thieuLuong } from '@/utils/thieuHoSo'
import { useSoLieuKhoi } from './useSoLieuKhoi'

const { Text } = Typography

interface Dong {
  key: string; ten: string; khoi?: KhoiDonVi; donVi: number; coMat: number; bienChe: number
  denHan: number; thieuLuong: number; tatCaThieu: boolean; phieu: number; nghiHuu: number
}

/** Toàn phường: chỉ đối chiếu các khối; cơ cấu của mỗi khối khác nhau nên xem ở trang riêng của khối */
export default function TongQuanToanPhuong() {
  const { khoiDangXem } = usePhamVi()
  const datKhoi = useKhoiStore((s) => s.datKhoi)
  const { vienChucs, donVis, idCoLuong, alerts, phieuDangXuLy, soNghiHuu } = useSoLieuKhoi()

  const dong = (key: string, ten: string, dsKhoi: KhoiDonVi[]): Dong => {
    const dv = donVis.filter((d) => dsKhoi.includes(khoiCuaLoai(d.loai)))
    const id = new Set(dv.map((d) => d.id))
    const nguoi = vienChucs.filter((v) => id.has(v.donViId))
    const canLuong = nguoi.filter(canNhapLuong)
    const thieu = canLuong.filter((v) => thieuLuong(v, idCoLuong)).length
    return {
      key, ten, donVi: dv.length, coMat: nguoi.length, bienChe: nguoi.filter(laBienChe).length,
      denHan: alerts.filter((a) => id.has(a.donViId)).length, thieuLuong: thieu, tatCaThieu: thieu > 0 && thieu === canLuong.length,
      phieu: phieuDangXuLy.filter((p) => id.has(p.donViId)).length, nghiHuu: soNghiHuu(nguoi),
    }
  }
  const data = [dong('TONG', 'Tổng toàn phường', khoiDangXem), ...KHOI_DON_VI.filter((k) => khoiDangXem.includes(k.key)).map((k) => ({ ...dong(k.key, k.ten, [k.key]), khoi: k.key }))]

  return (
    <Card size="small" className="chart-card" title="Đối chiếu các khối" extra={<Text type="secondary" style={{ fontSize: 13 }}>Bấm vào khối để xem chi tiết</Text>}>
      <Table<Dong>
        size="small" bordered pagination={false} rowKey="key" dataSource={data} scroll={{ x: 1010 }}
        rowClassName={(r) => (r.khoi ? '' : 'dash-tong-row')}
        onRow={(r) => (r.khoi ? { onClick: () => datKhoi(r.khoi!), style: { cursor: 'pointer' } } : {})}
        columns={[
          { title: 'Khối', key: 'ten', width: 230, render: (_, r) => (r.khoi ? <a>{r.ten}</a> : r.ten) },
          { title: 'Đơn vị', dataIndex: 'donVi', key: 'dv', width: 75, align: 'center' },
          { title: 'Có mặt', dataIndex: 'coMat', key: 'cm', width: 80, align: 'center' },
          { title: 'Biên chế', dataIndex: 'bienChe', key: 'bc', width: 80, align: 'center' },
          { title: 'Hợp đồng', key: 'hd', width: 85, align: 'center', render: (_, r) => r.coMat - r.bienChe },
          {
            title: 'Đến hạn nâng lương 90 ngày', key: 'dh', width: 230, align: 'center',
            render: (_, r) => (r.tatCaThieu ? <Text type="warning">chưa nhập lương</Text>
              : <>{r.denHan}{r.thieuLuong > 0 && <Text type="warning" style={{ fontSize: 12.5 }}> ({r.thieuLuong} chưa nhập lương)</Text>}</>),
          },
          { title: 'Phiếu đang xử lý', dataIndex: 'phieu', key: 'ph', width: 110, align: 'center' },
          { title: 'Nghỉ hưu 3 năm tới', dataIndex: 'nghiHuu', key: 'nh', width: 120, align: 'center' },
        ]}
      />
      <style>{'.dash-tong-row td { background: #f0f5ff !important; font-weight: 600; }'}</style>
    </Card>
  )
}
