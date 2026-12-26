import { create } from 'zustand'

/** Đơn vị đang xem của tài khoản được giao theo dõi thêm đơn vị khác (VD Văn phòng theo dõi Lãnh đạo HĐND, UBND) */
export const useDonViXemStore = create<{ donViId: string | null; dat: (id: string | null) => void }>()((set) => ({
  donViId: null,
  dat: (donViId) => set({ donViId }),
}))
