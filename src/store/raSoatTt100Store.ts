import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { nanoid } from 'nanoid'
import { persistStorage } from '@/lib/supabase'
import type { DotRaSoat, XacNhanRaSoat } from '@/types/raSoatTt100'
import { idXacNhan } from '@/types/raSoatTt100'
import type { PhanCongTt99 } from '@/types/cheDoTt99'
import { logAction } from '@/utils/auditLogger'
import { useAuthStore } from './authStore'

// Rà soát định mức theo Thông tư 100/2026/TT-BGDĐT: các đợt do Quản trị mở (đặt hạn hoàn thành) và xác nhận của từng trường.
// Một kho chung (ql-ra-soat-tt100), mỗi phần tử có id riêng để máy chủ hợp nhất khi nhiều trường gửi cùng lúc.

interface RaSoatState {
  dots: DotRaSoat[]
  xacNhans: XacNhanRaSoat[]
  /** Bản khai chế độ làm việc TT 99 của từng trường theo đợt (cùng đợt với rà soát định mức TT 100) */
  phanCongTt99s: PhanCongTt99[]
  setDots: (v: DotRaSoat[]) => void
  setXacNhans: (v: XacNhanRaSoat[]) => void
  taoDot: (d: Pick<DotRaSoat, 'ten' | 'namHoc' | 'hanHoanThanh' | 'hanTt99' | 'ghiChu'>) => DotRaSoat
  suaDot: (id: string, patch: Partial<Pick<DotRaSoat, 'ten' | 'namHoc' | 'hanHoanThanh' | 'hanTt99' | 'ghiChu' | 'dangMo'>>) => void
  xoaDot: (id: string) => void
  guiXacNhan: (x: Omit<XacNhanRaSoat, 'id' | 'guiLuc' | 'nguoiGui'>) => void
  /** Quản trị mở lại để trường rà soát, gửi lại */
  huyXacNhan: (dotId: string, donViId: string) => void
  /** Trường lưu (gui = false) hoặc xác nhận gửi (gui = true) bản khai chế độ làm việc TT 99 */
  luuPhanCongTt99: (b: Pick<PhanCongTt99, 'dotId' | 'donViId' | 'gv' | 'buoi2' | 'hopDong' | 'soVanBan' | 'ngayVanBan' | 'ghiChu'>, gui: boolean) => void
  /** Mở lại để trường sửa, gửi lại bản khai TT 99 */
  huyGuiTt99: (dotId: string, donViId: string) => void
}

const now = () => new Date().toISOString()
const nguoi = () => {
  const u = useAuthStore.getState().currentUser
  return { id: u?.id ?? 'system', ten: u?.fullName ?? 'Hệ thống' }
}

export const useRaSoatTt100Store = create<RaSoatState>()(
  persist(
    (set, get) => ({
      dots: [],
      xacNhans: [],
      phanCongTt99s: [],
      setDots: (v) => set({ dots: v }),
      setXacNhans: (v) => set({ xacNhans: v }),

      taoDot: (d) => {
        const t = now()
        const { id: uid, ten } = nguoi()
        const dot: DotRaSoat = { id: nanoid(10), ...d, dangMo: true, nguoiTao: ten, createdAt: t, updatedAt: t }
        set((s) => ({ dots: [...s.dots, dot] }))
        logAction(uid, ten, 'CREATE', 'RaSoatTt100', { entityId: dot.id, moTa: `Mở đợt rà soát định mức TT 100: ${dot.ten}, hạn ${dot.hanHoanThanh}` })
        return dot
      },

      suaDot: (id, patch) => {
        const { id: uid, ten } = nguoi()
        set((s) => ({ dots: s.dots.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: now() } : x)) }))
        logAction(uid, ten, 'UPDATE', 'RaSoatTt100', {
          entityId: id,
          moTa: `Sửa đợt rà soát định mức TT 100${patch.hanHoanThanh ? `: hạn ${patch.hanHoanThanh}` : ''}${patch.hanTt99 ? `: hạn TT 99 ${patch.hanTt99}` : ''}${patch.dangMo === false ? ': đóng đợt' : patch.dangMo ? ': mở lại đợt' : ''}`,
        })
      },

      xoaDot: (id) => {
        const { id: uid, ten } = nguoi()
        set((s) => ({ dots: s.dots.filter((x) => x.id !== id), xacNhans: s.xacNhans.filter((x) => x.dotId !== id), phanCongTt99s: s.phanCongTt99s.filter((x) => x.dotId !== id) }))
        logAction(uid, ten, 'DELETE', 'RaSoatTt100', { entityId: id, moTa: 'Xoá đợt rà soát định mức TT 100 và các xác nhận của đợt' })
      },

      guiXacNhan: (x) => {
        const { id: uid, ten } = nguoi()
        const id = idXacNhan(x.dotId, x.donViId)
        const ban: XacNhanRaSoat = { ...x, id, guiLuc: now(), nguoiGui: ten }
        const cu = get().xacNhans.some((v) => v.id === id)
        set((s) => ({ xacNhans: cu ? s.xacNhans.map((v) => (v.id === id ? ban : v)) : [...s.xacNhans, ban] }))
        logAction(uid, ten, cu ? 'UPDATE' : 'CREATE', 'RaSoatTt100', {
          entityId: id, donViId: x.donViId,
          moTa: `${cu ? 'Gửi lại' : 'Gửi'} xác nhận rà soát định mức TT 100 (định mức ${x.tongDinhMuc}, có mặt ${x.tongCoMat})`,
        })
      },

      huyXacNhan: (dotId, donViId) => {
        const { id: uid, ten } = nguoi()
        const id = idXacNhan(dotId, donViId)
        set((s) => ({ xacNhans: s.xacNhans.filter((v) => v.id !== id) }))
        logAction(uid, ten, 'UPDATE', 'RaSoatTt100', { entityId: id, donViId, moTa: 'Mở lại để trường rà soát, gửi lại' })
      },

      luuPhanCongTt99: (b, gui) => {
        const { id: uid, ten } = nguoi()
        const id = idXacNhan(b.dotId, b.donViId)
        const cu = get().phanCongTt99s.find((v) => v.id === id)
        const t = now()
        // Lưu tiếp sau khi đã gửi thì giữ nguyên mốc gửi; bấm gửi thì ghi mốc mới
        const ban: PhanCongTt99 = { ...b, id, nguoiLuu: ten, updatedAt: t, guiLuc: gui ? t : cu?.guiLuc, nguoiGui: gui ? ten : cu?.nguoiGui }
        set((s) => ({ phanCongTt99s: cu ? s.phanCongTt99s.map((v) => (v.id === id ? ban : v)) : [...s.phanCongTt99s, ban] }))
        logAction(uid, ten, cu ? 'UPDATE' : 'CREATE', 'RaSoatTt99', {
          entityId: id, donViId: b.donViId,
          moTa: `${gui ? 'Xác nhận gửi' : 'Lưu'} bản khai chế độ làm việc theo TT 99 (${Object.keys(b.gv).length} người)`,
        })
      },

      huyGuiTt99: (dotId, donViId) => {
        const { id: uid, ten } = nguoi()
        const id = idXacNhan(dotId, donViId)
        set((s) => ({ phanCongTt99s: s.phanCongTt99s.map((v) => (v.id === id ? { ...v, guiLuc: undefined, nguoiGui: undefined, updatedAt: now() } : v)) }))
        logAction(uid, ten, 'UPDATE', 'RaSoatTt99', { entityId: id, donViId, moTa: 'Mở lại để trường sửa, gửi lại bản khai chế độ làm việc TT 99' })
      },
    }),
    { name: 'ql-ra-soat-tt100', storage: persistStorage() },
  ),
)

/** Đợt đang mở có hạn gần nhất (nhắc việc, mặc định chọn) */
export const dotDangMo = (dots: DotRaSoat[]) =>
  dots.filter((d) => d.dangMo).sort((a, b) => a.hanHoanThanh.localeCompare(b.hanHoanThanh))
