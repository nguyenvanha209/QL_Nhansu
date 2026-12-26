import { useMemo } from 'react'
import { useVienChucStore } from '@/store/vienChucStore'
import { usePhamVi } from '@/hooks/usePhamVi'
import { danhSachBoNhiem, MUC_CAN_NHAC } from '@/utils/boNhiem'

/** Lãnh đạo, quản lý theo nhiệm kỳ bổ nhiệm (cả ba khối) kèm tình trạng nhiệm kỳ trong phạm vi tài khoản và khối đang xem; `canNhac` = các trường hợp đến mốc nhắc */
export function useBoNhiem(scopeDonViId?: string | null) {
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const { trongPhamVi } = usePhamVi()
  return useMemo(() => {
    const tatCa = danhSachBoNhiem(vienChucs, scopeDonViId).filter((t) => trongPhamVi(t.vc.donViId))
    return {
      tatCa,
      canNhac: tatCa.filter((t) => MUC_CAN_NHAC.includes(t.muc)),
      chuaNhap: tatCa.filter((t) => t.muc === 'CHUA_NHAP'),
    }
  }, [vienChucs, scopeDonViId, trongPhamVi])
}
