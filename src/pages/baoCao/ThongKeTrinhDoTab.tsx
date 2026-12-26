import { useMemo } from 'react'
import { Button, Table } from 'antd'
import { FileExcelOutlined } from '@ant-design/icons'
import type { VienChuc } from '@/types/vienChuc'
import type { DonVi } from '@/types/donVi'
import { exportToExcel } from '@/utils/exportExcel'
import { COT_TRINH_DO } from '@/utils/trinhDoCanBo'

type Dong = Record<string, string | number>

/** Thống kê trình độ LLCT, QLNN, tin học, ngoại ngữ theo đơn vị (khối Cơ quan UBND phường, Đơn vị sự nghiệp) */
export default function ThongKeTrinhDoTab({ vienChucs, donVis }: { vienChucs: VienChuc[]; donVis: DonVi[] }) {
  // Cột có danh sách chuẩn đếm từng mức; tin học, ngoại ngữ đếm người đã có
  const nhom = COT_TRINH_DO.map((c) => ({
    ten: c.ten,
    con: [
      ...(c.ds?.map((x) => ({ ma: `${c.key}_${x.key}`, ten: x.ten, dem: (v: VienChuc) => v[c.key] === x.key }))
        ?? [{ ma: `${c.key}_CO`, ten: 'Đã có', dem: (v: VienChuc) => !!v[c.key] }]),
      { ma: `${c.key}_CHUA`, ten: 'Chưa khai', dem: (v: VienChuc) => !v[c.key] },
    ],
  }))
  const data = useMemo(() => {
    const dong = (id: string, ten: string, ds: VienChuc[]): Dong => ({
      id, ten, tong: ds.length, ...Object.fromEntries(nhom.flatMap((n) => n.con.map((c) => [c.ma, ds.filter(c.dem).length]))),
    })
    const theoDv = donVis.map((d) => dong(d.id, d.ten, vienChucs.filter((v) => v.donViId === d.id))).filter((r) => r.tong)
    return theoDv.length ? [dong('TONG', 'Tổng cộng', vienChucs), ...theoDv] : []
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vienChucs, donVis])

  const so = (ma: string, ten: string) => ({
    title: ten, dataIndex: ma, key: ma, width: 84, align: 'right' as const,
    render: (v: number, r: Dong) => (r.id === 'TONG' ? <b>{v || '-'}</b> : v || '-'),
  })
  const xuat = () => exportToExcel(
    data.map((r) => ({ 'Đơn vị': r.ten, 'Tổng số': r.tong, ...Object.fromEntries(nhom.flatMap((n) => n.con.map((c) => [`${n.ten}: ${c.ten}`, r[c.ma] || '']))) })),
    'ThongKe_TrinhDo', 'Trình độ',
  )

  return (
    <>
      <Button icon={<FileExcelOutlined />} onClick={xuat} disabled={!data.length} style={{ marginBottom: 12 }}>Xuất Excel</Button>
      <Table<Dong>
        dataSource={data} rowKey="id" size="small" bordered pagination={false}
        rowClassName={(r) => (r.id === 'TONG' ? 'dash-tong-row' : '')}
        scroll={{ x: 240 + 70 + 84 * nhom.reduce((s, n) => s + n.con.length, 0) }}
        columns={[
          { title: 'Đơn vị', dataIndex: 'ten', key: 'ten', width: 240, fixed: 'left', render: (v: string, r) => (r.id === 'TONG' ? <b>{v}</b> : v) },
          { ...so('tong', 'Tổng số'), width: 70 },
          ...nhom.map((n) => ({ title: n.ten, key: n.ten, children: n.con.map((c) => so(c.ma, c.ten)) })),
        ]}
      />
    </>
  )
}
