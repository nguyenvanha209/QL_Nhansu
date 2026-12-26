import { Typography } from 'antd'
import ViecCanLam from '@/components/ViecCanLam'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import TongQuanDonVi from './tongQuan/TongQuanDonVi'
import TongQuanKhoi from './tongQuan/TongQuanKhoi'
import TongQuanToanPhuong from './tongQuan/TongQuanToanPhuong'
import TongQuanTruong from './tongQuan/TongQuanTruong'

const { Title, Text } = Typography

/** Tổng quan: mỗi khối một trang riêng; chưa chọn khối thì chỉ đối chiếu ba khối (anh Hạ duyệt mẫu 26/12/2026) */
export default function DashboardPage() {
  const { currentUser, scopeDonViId } = useAuth()
  const { khoi } = usePhamVi()
  const now = new Date()
  const loiChao = now.getHours() < 12 ? 'Chào buổi sáng' : now.getHours() < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'
  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <Title level={4} style={{ margin: '0 0 2px', fontWeight: 600 }}>{loiChao}, {currentUser?.fullName ?? 'bạn'}</Title>
        <Text type="secondary" style={{ fontSize: 14 }}>
          {now.toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </Text>
      </div>
      <ViecCanLam />
      {khoi === 'TRUONG_HOC' ? <TongQuanTruong />
        : !khoi ? <TongQuanToanPhuong />
        : scopeDonViId ? <TongQuanDonVi donViId={scopeDonViId} khoi={khoi} />
        : <TongQuanKhoi khoi={khoi} />}
    </div>
  )
}
