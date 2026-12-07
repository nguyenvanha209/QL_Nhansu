import { useMemo } from 'react'
import dayjs from 'dayjs'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useRaSoatTt100Store, dotDangMo } from '@/store/raSoatTt100Store'
import { laCapHoc } from '@/utils/dinhMuc'
import { idXacNhan } from '@/types/raSoatTt100'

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
  const donVis = useDanhMucStore((s) => s.donVis)

  return useMemo(() => {
    const truongs = donVis.filter((d) => d.active && laCapHoc(d.loai) && trongPhamVi(d.id))
    return dotDangMo(dots).flatMap((dot): ViecRaSoat[] => {
      const n = soNgayDenHan(dot.hanHoanThanh)
      const mau = n < 0 ? 'red' : n <= 3 ? 'orange' : 'blue'
      const chuaGui = truongs.filter((t) => !xacNhans.some((x) => x.id === idXacNhan(dot.id, t.id)))
      if (!chuaGui.length) return []
      if (scopeDonViId) {
        return [{ key: `ra-soat-${dot.id}`, so: 1, mau, noiDung: `${dot.ten}: đơn vị chưa rà soát, xác nhận gửi (${chuHan(dot.hanHoanThanh)})` }]
      }
      return [{ key: `ra-soat-${dot.id}`, so: chuaGui.length, mau, noiDung: `trường chưa gửi rà soát định mức TT 100 - ${dot.ten} (${chuHan(dot.hanHoanThanh)})` }]
    })
  }, [dots, xacNhans, donVis, trongPhamVi, scopeDonViId])
}
