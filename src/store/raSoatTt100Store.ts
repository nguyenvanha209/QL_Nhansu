import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { nanoid } from 'nanoid'
import { persistStorage } from '@/lib/supabase'
import type { DotRaSoat, XacNhanRaSoat } from '@/types/raSoatTt100'
import { idXacNhan } from '@/types/raSoatTt100'
import type { PhanCongTt99 } from '@/types/cheDoTt99'
import { type BaoCao9530, type CauHinh9530, type DeXuatPhuong9530, type DieuTietPhuong9530, cauHinh9530, idBaoCao9530 } from '@/types/cv9530'
import { logAction } from '@/utils/auditLogger'
import { useAuthStore } from './authStore'

// Rà soát định mức theo Thông tư 100/2026/TT-BGDĐT: các đợt do Quản trị mở (đặt hạn hoàn thành) và xác nhận của từng trường.
// Một kho chung (ql-ra-soat-tt100), mỗi phần tử có id riêng để máy chủ hợp nhất khi nhiều trường gửi cùng lúc.

interface RaSoatState {
  dots: DotRaSoat[]
  xacNhans: XacNhanRaSoat[]
  /** Bản khai chế độ làm việc TT 99 của từng trường theo đợt (cùng đợt với rà soát định mức TT 100) */
  phanCongTt99s: PhanCongTt99[]
  /** Báo cáo nhân sự hỗ trợ giáo dục theo CV 9530 của từng trường (Mẫu số 01); không theo đợt */
  baoCao9530s: BaoCao9530[]
  cauHinh9530s: CauHinh9530[]
  /** Lời văn mục 1.1 Mẫu số 02 do Phòng VHXH sửa */
  deXuat9530s: DeXuatPhuong9530[]
  /** Phường đề xuất điều tiết từng trường (mục 2 Mẫu số 02) */
  dieuTietPhuong9530s: DieuTietPhuong9530[]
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
  /** Trường lưu tạm (gui = undefined) hoặc gửi kèm số người theo hồ sơ lúc gửi */
  luu9530: (b: Pick<BaoCao9530, 'donViId' | 'viTri' | 'dieuTiet' | 'giaiTrinh'>, gui?: Pick<BaoCao9530, 'soLieuGui' | 'loaiHinhGui'>) => void
  /** Mở lại để trường sửa: trường tự rút về (không lý do) hoặc Phòng VHXH trả lại kèm lý do */
  moLai9530: (donViId: string, lyDo?: string) => void
  datCauHinh9530: (patch: Partial<Pick<CauHinh9530, 'han' | 'dangMo'>>) => void
  luuDeXuat9530: (loaiHinh: string, v: Pick<DeXuatPhuong9530, 'chuyenTrach' | 'kiemNhiem' | 'dungChung'>) => void
  /** Bỏ đề xuất thì không truyền `dieuTiet` */
  luuDieuTietPhuong9530: (donViId: string, v: Pick<DieuTietPhuong9530, 'dieuTiet' | 'lyDo' | 'theoBan'>) => void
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
      baoCao9530s: [],
      cauHinh9530s: [],
      deXuat9530s: [],
      dieuTietPhuong9530s: [],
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

      luu9530: (b, gui) => {
        const { id: uid, ten } = nguoi()
        const id = idBaoCao9530(b.donViId)
        const cu = get().baoCao9530s.find((v) => v.id === id)
        const t = now()
        const ban: BaoCao9530 = gui
          ? { ...b, ...gui, id, nguoiLuu: ten, updatedAt: t, guiLuc: t, nguoiGui: ten }
          : { ...b, id, nguoiLuu: ten, updatedAt: t, traLai: cu?.traLai }
        set((s) => ({ baoCao9530s: cu ? s.baoCao9530s.map((v) => (v.id === id ? ban : v)) : [...s.baoCao9530s, ban] }))
        logAction(uid, ten, cu ? 'UPDATE' : 'CREATE', 'BaoCao9530', { entityId: id, donViId: b.donViId, moTa: `${gui ? 'Gửi' : 'Lưu tạm'} báo cáo nhân sự hỗ trợ giáo dục theo CV 9530` })
      },

      moLai9530: (donViId, lyDo) => {
        const { id: uid, ten } = nguoi()
        const id = idBaoCao9530(donViId)
        const t = now()
        set((s) => ({
          baoCao9530s: s.baoCao9530s.map((v) => (v.id !== id ? v : {
            ...v, guiLuc: undefined, nguoiGui: undefined, soLieuGui: undefined, loaiHinhGui: undefined, updatedAt: t,
            traLai: lyDo ? { lyDo, luc: t, nguoi: ten } : undefined,
          })),
        }))
        logAction(uid, ten, 'UPDATE', 'BaoCao9530', { entityId: id, donViId, moTa: lyDo ? `Trả lại báo cáo CV 9530: ${lyDo}` : 'Rút báo cáo CV 9530 về để sửa' })
      },

      datCauHinh9530: (patch) => {
        const { id: uid, ten } = nguoi()
        const moi = { ...cauHinh9530(get().cauHinh9530s), ...patch, updatedAt: now() }
        set((s) => ({ cauHinh9530s: [...s.cauHinh9530s.filter((x) => x.id !== moi.id), moi] }))
        logAction(uid, ten, 'UPDATE', 'BaoCao9530', { entityId: moi.id, moTa: `Báo cáo CV 9530: hạn ${moi.han}, ${moi.dangMo ? 'đang nhận' : 'đã đóng'}` })
      },

      luuDeXuat9530: (loaiHinh, v) => {
        const { id: uid, ten } = nguoi()
        set((s) => ({ deXuat9530s: [...s.deXuat9530s.filter((x) => x.id !== loaiHinh), { ...v, id: loaiHinh, updatedAt: now() }] }))
        logAction(uid, ten, 'UPDATE', 'BaoCao9530', { entityId: loaiHinh, moTa: 'Sửa lời đề xuất mục 1.1 biểu tổng hợp CV 9530' })
      },

      luuDieuTietPhuong9530: (donViId, v) => {
        const { id: uid, ten } = nguoi()
        const id = `dtp9530__${donViId}`
        set((s) => ({ dieuTietPhuong9530s: [...s.dieuTietPhuong9530s.filter((x) => x.id !== id), { ...v, id, nguoi: ten, updatedAt: now() }] }))
        logAction(uid, ten, 'UPDATE', 'BaoCao9530', { entityId: id, donViId, moTa: v.dieuTiet ? `Phường đề xuất điều tiết CV 9530: ${v.lyDo}` : 'Bỏ đề xuất điều tiết của phường CV 9530' })
      },
    }),
    { name: 'ql-ra-soat-tt100', storage: persistStorage() },
  ),
)

/** Đợt đang mở có hạn gần nhất (nhắc việc, mặc định chọn) */
export const dotDangMo = (dots: DotRaSoat[]) =>
  dots.filter((d) => d.dangMo).sort((a, b) => a.hanHoanThanh.localeCompare(b.hanHoanThanh))
