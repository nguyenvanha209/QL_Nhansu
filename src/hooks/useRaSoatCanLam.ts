import { useMemo } from 'react'
import dayjs from 'dayjs'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useRaSoatTt100Store, dotDangMo } from '@/store/raSoatTt100Store'
import { laCapHoc } from '@/utils/dinhMuc'
import { hanTt99Cua, idXacNhan } from '@/types/raSoatTt100'
import { cauHinh9530, idBaoCao9530 } from '@/types/cv9530'

export interface ViecRaSoat {
  key: string
  so: number
  mau: 'red' | 'orange' | 'blue'
  noiDung: string
}

/** Số ngày còn lại đến hạn (âm = quá hạn); hạn dạng yyyy-mm-dd */
export const soNgayDenHan = (han: string) => dayjs(han).startOf('day').diff(dayjs().startOf('day'), 'day')

export const chuHan = (han: string) => {
  const n = soNgayDenHan(han)
  const ngay = dayjs(han).format('DD/MM/YYYY')
  return n < 0 ? `hạn ${ngay}, đã quá ${-n} ngày` : n === 0 ? `hạn hôm nay (${ngay})` : `hạn ${ngay}, còn ${n} ngày`
}

/**
 * Việc cần làm của đợt rà soát định mức TT 100 đang mở: trường chưa gửi xác nhận thì nhắc trường đó;
 * tài khoản cấp phường thấy số trường (trong phạm vi) chưa gửi.
 */
export function useRaSoatCanLam(): ViecRaSoat[] {
  const { scopeDonViId } = useAuth()
  const { trongPhamVi } = usePhamVi()
  const dots = useRaSoatTt100Store((s) => s.dots)
  const xacNhans = useRaSoatTt100Store((s) => s.xacNhans)
  const phanCongs = useRaSoatTt100Store((s) => s.phanCongTt99s)
  const baoCao9530s = useRaSoatTt100Store((s) => s.baoCao9530s)
  const cauHinh9530s = useRaSoatTt100Store((s) => s.cauHinh9530s)
  const donVis = useDanhMucStore((s) => s.donVis)

  return useMemo(() => {
    const truongs = donVis.filter((d) => d.active && laCapHoc(d.loai) && trongPhamVi(d.id))
    // Báo cáo nhân sự hỗ trợ giáo dục theo CV 9530: hạn riêng, không theo đợt rà soát
    const viec9530: ViecRaSoat[] = []
    const ch = cauHinh9530(cauHinh9530s)
    const chuaGui9530 = truongs.filter((t) => !baoCao9530s.some((b) => b.id === idBaoCao9530(t.id) && b.guiLuc))
    if (ch.dangMo && chuaGui9530.length) {
      const n = soNgayDenHan(ch.han)
      const traLai = scopeDonViId ? baoCao9530s.find((b) => b.id === idBaoCao9530(scopeDonViId))?.traLai : undefined
      viec9530.push({
        key: 'ra-soat-cv9530', so: scopeDonViId ? 1 : chuaGui9530.length, mau: n < 0 || traLai ? 'red' : n <= 3 ? 'orange' : 'blue',
        noiDung: scopeDonViId
          ? `Báo cáo nhân sự hỗ trợ giáo dục theo CV 9530 (Mẫu số 01): ${traLai ? 'Phòng VHXH trả lại, cần sửa' : 'đơn vị chưa gửi'} (${chuHan(ch.han)})`
          : `trường chưa gửi báo cáo nhân sự hỗ trợ giáo dục theo CV 9530 (${chuHan(ch.han)})`,
      })
    }
    return viec9530.concat(dotDangMo(dots).flatMap((dot): ViecRaSoat[] => {
      const n = soNgayDenHan(dot.hanHoanThanh)
      const mau = n < 0 ? 'red' : n <= 3 ? 'orange' : 'blue'
      const chuaGui = truongs.filter((t) => !xacNhans.some((x) => x.id === idXacNhan(dot.id, t.id)))
      const viec: ViecRaSoat[] = []
      if (chuaGui.length) {
        viec.push(scopeDonViId
          ? { key: `ra-soat-${dot.id}`, so: 1, mau, noiDung: `${dot.ten}: đơn vị chưa rà soát, xác nhận gửi (${chuHan(dot.hanHoanThanh)})` }
          : { key: `ra-soat-${dot.id}`, so: chuaGui.length, mau, noiDung: `trường chưa gửi rà soát định mức TT 100 - ${dot.ten} (${chuHan(dot.hanHoanThanh)})` })
      }
      // Rà soát chế độ làm việc TT 99 (cùng đợt, hạn riêng): chỉ trường tiểu học, THCS
      const han99 = hanTt99Cua(dot)
      const n99 = soNgayDenHan(han99)
      const mau99 = n99 < 0 ? 'red' : n99 <= 3 ? 'orange' : 'blue'
      const chuaGui99 = truongs.filter((t) => (t.loai === 'TIEU_HOC' || t.loai === 'THCS') && !phanCongs.some((p) => p.id === idXacNhan(dot.id, t.id) && p.guiLuc))
      if (chuaGui99.length) {
        viec.push(scopeDonViId
          ? { key: `ra-soat-tt99-${dot.id}`, so: 1, mau: mau99, noiDung: `Rà soát chế độ làm việc theo Thông tư 99: đơn vị chưa khai, xác nhận gửi (${chuHan(han99)})` }
          : { key: `ra-soat-tt99-${dot.id}`, so: chuaGui99.length, mau: mau99, noiDung: `trường chưa gửi rà soát chế độ làm việc TT 99 (${chuHan(han99)})` })
      }
      return viec
    }))
  }, [dots, xacNhans, phanCongs, baoCao9530s, cauHinh9530s, donVis, trongPhamVi, scopeDonViId])
}
