import type { ReactNode } from 'react'
import { useMemo } from 'react'
import { Table, Typography } from 'antd'
import type { VienChuc } from '@/types/vienChuc'
import { NHOM_VI_TRI, NGUON_BIEN_CHE, nguonBienChe, nhomLoaiHinhTheoKhoi, nhomViTriTheoKhoi } from '@/utils/nhomViTri'
import type { NguonBienChe, NhomLoaiHinh, NhomViTri } from '@/utils/nhomViTri'

const { Text } = Typography

export interface NhanSuCoCau { v: VienChuc; nhom: NhomViTri; loaiHinh: NhomLoaiHinh }

/** Đếm nhân sự theo nhóm vị trí × loại hình; biên chế tách theo nguồn trả lương */
export function demCoCau(nhanSu: NhanSuCoCau[]) {
  const coCau = {} as Record<NhomViTri, Record<NhomLoaiHinh, number>>
  const theoNguon = {} as Record<NhomViTri, Record<NguonBienChe, number>>
  for (const n of NHOM_VI_TRI) {
    coCau[n.key] = { BIEN_CHE: 0, HD_235: 0, HD_TRUONG: 0, HD_KHAC: 0 }
    theoNguon[n.key] = { NGAN_SACH: 0, SU_NGHIEP: 0, CHUA: 0 }
  }
  for (const x of nhanSu) {
    coCau[x.nhom][x.loaiHinh]++
    if (x.loaiHinh === 'BIEN_CHE') theoNguon[x.nhom][nguonBienChe(x.v)]++
  }
  return { coCau, theoNguon }
}

/** Bảng cơ cấu nhóm vị trí × loại hình (toàn khối hoặc một đơn vị); bấm số mở danh sách hồ sơ tương ứng */
export default function BangCoCau({ nhanSu, khoi, onMo }: {
  nhanSu: NhanSuCoCau[]
  khoi?: string | null
  onMo: (nhom?: NhomViTri, loaiHinh?: NhomLoaiHinh, nguon?: NguonBienChe) => void
}) {
  const dsNhom = nhomViTriTheoKhoi(khoi)
  const dsLoaiHinh = nhomLoaiHinhTheoKhoi(khoi)
  const { coCau, theoNguon } = useMemo(() => demCoCau(nhanSu), [nhanSu])
  const tongNguon = (g: NguonBienChe) => dsNhom.reduce((s, n) => s + theoNguon[n.key][g], 0)
  const dsNguon = NGUON_BIEN_CHE.filter((g) => g.key !== 'CHUA' || tongNguon('CHUA') > 0)
  const tongNhom = (n: NhomViTri) => dsLoaiHinh.reduce((s, l) => s + coCau[n][l.key], 0)
  const tongLoaiHinh = (l: NhomLoaiHinh) => dsNhom.reduce((s, n) => s + coCau[n.key][l], 0)
  const nhomCua = (r: { key: string }) => (r.key === 'TONG' ? undefined : (r.key as NhomViTri))

  return (
    <Table<{ key: string; ten: string; mau: string }>
      size="small"
      pagination={false}
      bordered
      scroll={{ x: 600 }}
      rowKey="key"
      dataSource={[{ key: 'TONG', ten: 'Tổng cộng', mau: '' }, ...dsNhom.map((n) => ({ key: n.key, ten: n.ten, mau: n.mau }))]}
      rowClassName={(r) => (r.key === 'TONG' ? 'dash-tong-row' : '')}
      columns={[
        {
          title: 'Nhóm vị trí', dataIndex: 'ten', key: 'ten', width: 210, onCell: () => ({ style: { whiteSpace: 'nowrap' } }),
          render: (v: string, r) => r.key === 'TONG'
            ? <b>{v}</b>
            : <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: r.mau, marginRight: 6 }} />{v}</span>,
        },
        ...dsLoaiHinh.map((l) => {
          const cot = (key: string, tieuDe: ReactNode, ten: string, dem: (r: { key: string }) => number, dam: boolean, nguon?: NguonBienChe) => ({
            title: <span title={ten} style={{ whiteSpace: 'nowrap' }}>{tieuDe}</span>, key, align: 'right' as const,
            render: (_: unknown, r: { key: string }) => {
              const so = dem(r)
              if (!so) return <Text type="secondary">-</Text>
              const a = <a onClick={() => onMo(nhomCua(r), l.key, nguon)}>{so}</a>
              return dam ? <b>{a}</b> : a
            },
          })
          const demLh = (r: { key: string }) => (r.key === 'TONG' ? tongLoaiHinh(l.key) : coCau[r.key as NhomViTri][l.key])
          // Biên chế: tách theo nguồn trả lương, thêm cột cộng
          if (l.key === 'BIEN_CHE') {
            return {
              title: l.tenNgan, key: l.key, align: 'center' as const,
              children: [
                ...dsNguon.map((g) => cot(`BC_${g.key}`, g.tenNgan, g.ten, (r) => (r.key === 'TONG' ? tongNguon(g.key) : theoNguon[r.key as NhomViTri][g.key]), false, g.key)),
                cot(l.key, 'Cộng', 'Tổng biên chế', demLh, true),
              ],
            }
          }
          return cot(l.key, l.tenNgan, l.ten, demLh, false)
        }),
        {
          title: 'Tổng', key: 'tong', align: 'right' as const,
          render: (_: unknown, r: { key: string }) => (
            <a onClick={() => onMo(nhomCua(r))}><b>{r.key === 'TONG' ? nhanSu.length : tongNhom(r.key as NhomViTri)}</b></a>
          ),
        },
      ]}
    />
  )
}
