import { Tag, Typography } from 'antd'
import type { HeSoLuong } from '@/types/luong'
import type { VienChuc } from '@/types/vienChuc'
import { formatDate } from '@/utils/helpers'
import { chuaThayNangThuongXuyen, lanLienTiep, soatCacDot } from '@/utils/nangTruocHan'

const { Text } = Typography

/** Soát các đợt nâng lương trước thời hạn gần nhất của một người: kết luận trên cùng, từng năm bên dưới */
export default function SoatTruocHan({ vc, hs, nam, coDuLieu, luongs, maNgach }: { vc?: VienChuc; hs?: HeSoLuong; nam: number; coDuLieu: Set<number>; luongs: HeSoLuong[]; maNgach?: string }) {
  const ds = soatCacDot(vc, nam, coDuLieu)
  const lt = lanLienTiep(vc, hs)
  const chua = chuaThayNangThuongXuyen(vc, hs, vc ? luongs.filter((h) => h.vienChucId === vc.id) : [], maNgach)
  // Chỉ thiếu dữ liệu của năm có thể tạo ra bậc đang hưởng thì mới chưa kết luận được
  const moc = (hs?.ngayHieuLuc ?? '').slice(0, 7)
  const thieu = ds.filter((d) => d.chuaCoDuLieu && moc >= `${d.nam}-01` && moc <= `${d.nam + 1}-06`)
  return (
    <div style={{ lineHeight: 1.5 }}>
      {lt ? <Tag color="error" style={{ marginInlineEnd: 0 }}>Không xét - nâng liên tiếp</Tag>
        : chua ? <Tag color="warning" style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>Cần xem: sau lần nâng năm {chua.nam} chưa thấy nâng thường xuyên</Tag>
        : thieu.length ? <Tag color="warning" style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>Chưa soát được: thiếu danh sách {thieu.map((d) => d.nam).join(', ')}</Tag>
          : <Tag color="success" style={{ marginInlineEnd: 0 }}>Không nâng liên tiếp</Tag>}
      {ds.map((d) => (
        <div key={d.nam} style={{ fontSize: 12.5 }}>
          <b>{d.nam}:</b>{' '}
          {d.lan ? <Text type="danger" style={{ fontSize: 12.5 }}>nâng {d.lan.soThang ?? '?'} tháng{d.lan.ngayHuong ? `, từ ${formatDate(d.lan.ngayHuong)}` : ''}</Text>
            : <Text type="secondary" style={{ fontSize: 12.5 }}>{d.chuaCoDuLieu ? 'chưa có dữ liệu' : 'không nâng'}</Text>}
        </div>
      ))}
    </div>
  )
}
