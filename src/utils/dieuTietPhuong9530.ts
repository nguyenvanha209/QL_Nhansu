import type { DieuTiet9530 } from '@/types/cv9530'
import { type CotDieuTiet, type TongHop9530, type Truong9530, daGiaiTrinh, lam2, so2, tenViTri9530 } from './cv9530'
import { GIO_DU } from './kiemSoat9530'

// Phường đề xuất bố trí, điều tiết (mục 2 Mẫu số 02, CV 9530): kiểm tra số phường sửa cho từng trường
// và tìm nguồn trong phường theo từng vị trí việc làm.

const GIO = 8

const KHOA_DT = ['du', 'chuaDu', 'gioChuaDung', 'dieuChuyenDi', 'canHopDong', 'canDieuChuyenDen', 'gioCanDungChung'] as const
export const giongDieuTiet = (a: DieuTiet9530, b: DieuTiet9530) => KHOA_DT.every((k) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 0.01)

/** Lỗi phải sửa trước khi lưu số phường đề xuất cho một trường */
export function loiDieuTietPhuong(bienChe: number, dt: DieuTiet9530, lyDo: string): string[] {
  const loi: string[] = []
  const [du, chuaDu, di, gio] = [dt.du ?? 0, dt.chuaDu ?? 0, dt.dieuChuyenDi ?? 0, dt.gioChuaDung ?? 0]
  if (du + chuaDu + di !== bienChe) loi.push(`Cột (2) + (3) + (5) = ${du + chuaDu + di}, phải bằng ${bienChe} biên chế hiện có mặt`)
  if (chuaDu > 0 && !(gio > 0)) loi.push('Có người chưa đủ việc thì phải ghi số giờ chưa dùng hết')
  if (gio > chuaDu * GIO) loi.push(`Số giờ chưa dùng hết không quá ${chuaDu * GIO} giờ của ${chuaDu} người chưa đủ việc`)
  if (!daGiaiTrinh(lyDo)) loi.push('Ghi lý do phường đề xuất khác số trường khai')
  return loi
}

/** Cân đối nguồn và nhu cầu trong toàn phường theo số phường đề xuất */
export function canDoiPhuong(c: CotDieuTiet): string[] {
  const ra: string[] = []
  if (c.c8 > c.c5) ra.push(`Cần điều chuyển đến ${so2(c.c8)} người nhưng các trường chỉ có ${so2(c.c5)} người chuyển đi: ${so2(c.c8 - c.c5)} người phải xin từ ngoài phường, hoặc chuyển sang cột (7)`)
  if (c.c5 > c.c8) ra.push(`Có ${so2(c.c5)} người cần chuyển đi nhưng chỉ ${so2(c.c8)} chỗ nhận trong phường: ${so2(c.c5 - c.c8)} người chưa có nơi nhận`)
  if (c.c9 > c.c4) ra.push(`Cần dùng chung ${so2(c.c9 * GIO)} giờ/ngày nhưng các trường chỉ còn ${so2(c.c4 * GIO)} giờ chưa dùng hết`)
  return ra
}

export interface NguonViTri { ma: string; ranh: string[]; chuyenDi: string[]; thieu: string[]; canChung: string[]; goiY: string[] }

/**
 * Ghép nguồn và nhu cầu cùng vị trí giữa các trường đã gửi: người chuyển đi bù chỗ thiếu trước;
 * chỗ thiếu chưa đủ 7 giờ/ngày và nhu cầu dùng chung thì tìm một trường còn đủ giờ rảnh.
 */
export function nguonTheoViTri(ds: Truong9530[], th: Pick<TongHop9530, 'dong'>): NguonViTri[] {
  const gui = ds.filter((t) => t.daGui)
  return th.dong.map(({ ma }): NguonViTri => {
    const o = gui.flatMap((t) => { const v = t.kq.kiemSoat.theoViTri[ma]; return v ? [{ ten: t.dv.ten, ...v }] : [] })
    const conRanh = new Map(o.map((x) => [x.ten, x.gioRanh]))
    const conDi = new Map(o.map((x) => [x.ten, x.chuyenDi]))
    const goiY: string[] = []
    const timGio = (ten: string, gio: number) => {
      const n = o.filter((x) => x.ten !== ten && (conRanh.get(x.ten) ?? 0) >= gio).sort((a, b) => conRanh.get(a.ten)! - conRanh.get(b.ten)!)[0]
      if (n) conRanh.set(n.ten, lam2(conRanh.get(n.ten)! - gio))
      return n?.ten
    }
    for (const x of o) {
      let thieu = x.thieu
      for (const n of o) {
        const so = n.ten === x.ten ? 0 : Math.min(thieu, conDi.get(n.ten)!)
        if (so > 0) { goiY.push(`Chuyển ${so} người từ ${n.ten} sang ${x.ten}`); conDi.set(n.ten, conDi.get(n.ten)! - so); thieu -= so }
      }
      if (thieu > 0) {
        const n = x.thieu === 1 && x.gioThieu < GIO_DU ? timGio(x.ten, x.gioThieu) : undefined
        goiY.push(n ? `${x.ten} chỉ cần ${so2(x.gioThieu)} giờ/ngày: dùng chung người của ${n}` : `${x.ten} thiếu ${thieu} người, chưa có nguồn trong phường`)
      }
      if (x.gioChung > 0) {
        const n = timGio(x.ten, x.gioChung)
        goiY.push(n ? `${n} dùng chung ${so2(x.gioChung)} giờ/ngày cho ${x.ten}` : `${x.ten} cần dùng chung ${so2(x.gioChung)} giờ/ngày, chưa trường nào đủ giờ rảnh`)
      }
    }
    const ke = (k: 'gioRanh' | 'chuyenDi' | 'thieu' | 'gioChung', dv: string) => o.filter((x) => x[k] > 0).map((x) => `${x.ten}: ${so2(x[k])} ${dv}`)
    return { ma, ranh: ke('gioRanh', 'giờ'), chuyenDi: ke('chuyenDi', 'người'), thieu: ke('thieu', 'người'), canChung: ke('gioChung', 'giờ'), goiY }
  }).filter((d) => d.ranh.length + d.chuyenDi.length + d.thieu.length + d.canChung.length > 0)
}
export const tenNguon = (d: NguonViTri) => tenViTri9530(d.ma)
