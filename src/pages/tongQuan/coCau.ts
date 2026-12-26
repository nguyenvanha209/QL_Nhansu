import dayjs from 'dayjs'
import type { VienChuc } from '@/types/vienChuc'
import { LY_LUAN_CHINH_TRI, QUAN_LY_NHA_NUOC } from '@/utils/trinhDoCanBo'
import type { DongThanh } from './ThanhPhan'

const theoMuc = (ds: VienChuc[], muc: { key: string; ten: string }[], lay: (v: VienChuc) => string | undefined): DongThanh[] => [
  ...[...muc].reverse().map((m) => ({ ten: m.ten, so: ds.filter((v) => lay(v) === m.key).length })),
  { ten: 'Chưa khai', so: ds.filter((v) => !muc.some((m) => m.key === lay(v))).length, chuaKhai: true },
]
export const coCauLlct = (ds: VienChuc[]) => theoMuc(ds, LY_LUAN_CHINH_TRI, (v) => v.lyLuanChinhTri)
export const coCauQlnn = (ds: VienChuc[]) => theoMuc(ds, QUAN_LY_NHA_NUOC, (v) => v.quanLyNhaNuoc)

export function coCauTuoi(ds: VienChuc[]): DongThanh[] {
  const tuoi = ds.map((v) => (v.ngaySinh && dayjs(v.ngaySinh).isValid() ? dayjs().diff(dayjs(v.ngaySinh), 'year') : null))
  const dem = (tu: number, den: number) => tuoi.filter((t) => t != null && t >= tu && t <= den).length
  return [
    { ten: 'Đến 30 tuổi', so: dem(0, 30) }, { ten: '31 - 40', so: dem(31, 40) }, { ten: '41 - 50', so: dem(41, 50) }, { ten: 'Trên 50', so: dem(51, 200) },
    { ten: 'Chưa khai', so: tuoi.filter((t) => t == null).length, chuaKhai: true },
  ]
}

export function coCauNgach(ds: VienChuc[], cds: Map<string, { ten: string; ma: string }>): DongThanh[] {
  const dem = new Map<string, number>()
  for (const v of ds) { const c = cds.get(v.chucDanhId); const k = c ? `${c.ten}` : ''; dem.set(k, (dem.get(k) ?? 0) + 1) }
  return [
    ...[...dem].filter(([k]) => k).sort((a, b) => b[1] - a[1]).map(([ten, so]) => ({ ten, so })),
    { ten: 'Chưa khai', so: dem.get('') ?? 0, chuaKhai: true },
  ]
}
