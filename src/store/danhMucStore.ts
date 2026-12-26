import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { nanoid } from 'nanoid'
import { persistStorage } from '@/lib/supabase'
import type {
  ChucDanhNgheNghiep,
  ViTriViecLam,
  BacLuong,
  MucLuongCoso,
  LoaiPhuCap,
  VtvlDanhMuc,
  ChucVuDanhMuc,
} from '@/types/danhMuc'
import type { DonVi } from '@/types/donVi'
import type { MucNangTruocHan } from '@/types/deXuat'
import { MUC_NANG_TRUOC_HAN_MAC_DINH } from '@/types/deXuat'
import type { QuyMoTruong, QuyMoLichSu, ChiTieuBienChe, ChiTieuLichSu } from '@/types/quyMo'
import { layNoiDung, giongNhau } from '@/utils/quyMoLichSu'
import { QUY_DINH_KE_TOAN_MAC_DINH } from '@/utils/chuyenDoiKeToan'
import type { QuyDinhChuyenDoiKeToan } from '@/utils/chuyenDoiKeToan'
import { bacLuongTheoBang, bacLuongKhopBang } from '@/utils/bangLuongChuan'

interface DanhMucState {
  donVis: DonVi[]
  quyMoTruongs: QuyMoTruong[]
  /** Mỗi lần lưu quy mô để lại một bản, giữ tối đa SO_BAN_LICH_SU_QUY_MO bản gần nhất cho mỗi trường và năm học */
  quyMoLichSu: QuyMoLichSu[]
  /** Chỉ tiêu biên chế, hợp đồng giao theo trường và năm học (Phòng VHXH, quản trị giao) */
  chiTieuBienChes: ChiTieuBienChe[]
  chiTieuLichSu: ChiTieuLichSu[]
  chucDanhs: ChucDanhNgheNghiep[]
  viTriViecLams: ViTriViecLam[]
  bacLuongs: BacLuong[]
  mucLuongCosos: MucLuongCoso[]
  loaiPhuCaps: LoaiPhuCap[]
  vtvls: VtvlDanhMuc[]
  chucVus: ChucVuDanhMuc[]
  /** Bảng gợi ý hình thức khen → số tháng nâng lương trước thời hạn (Phòng VHXH khai; trường sửa theo Quy chế) */
  mucNangTruocHans: MucNangTruocHan[]
  /** Các năm đã nhập danh sách nâng lương trước thời hạn - phân biệt "không nâng" với "chưa có dữ liệu" khi soát */
  namDaNhapTruocHan: number[]
  setNamDaNhapTruocHan: (v: number[]) => void
  /** Thời hạn định kỳ chuyển đổi vị trí kế toán (tháng) - sửa được theo văn bản áp dụng */
  quyDinhKeToan: QuyDinhChuyenDoiKeToan
  /** Họ tên Trưởng phòng Văn hóa - Xã hội - ký xác nhận (TUQ. Chủ tịch UBND phường) trên các danh sách truy lĩnh */
  truongPhongVhxh: string
  setTruongPhongVhxh: (v: string) => void
  setQuyDinhKeToan: (v: QuyDinhChuyenDoiKeToan) => void

  setDonVis: (v: DonVi[]) => void
  addDonVi: (d: Omit<DonVi, 'id' | 'createdAt'>) => DonVi
  updateDonVi: (id: string, patch: Partial<DonVi>) => void

  /** Ghi đè theo id (một bản ghi cho mỗi trường, mỗi năm học) */
  luuQuyMo: (qm: Omit<QuyMoTruong, 'createdAt' | 'updatedAt'>) => void
  /** Ghi đè theo id, mỗi lần lưu thêm một bản lịch sử */
  luuChiTieu: (ct: Omit<ChiTieuBienChe, 'createdAt' | 'updatedAt'>) => void

  setChucDanhs: (v: ChucDanhNgheNghiep[]) => void
  addChucDanh: (d: Omit<ChucDanhNgheNghiep, 'id'>) => ChucDanhNgheNghiep
  updateChucDanh: (id: string, patch: Partial<ChucDanhNgheNghiep>) => void

  setViTriViecLams: (v: ViTriViecLam[]) => void
  addViTriViecLam: (d: Omit<ViTriViecLam, 'id'>) => ViTriViecLam
  updateViTriViecLam: (id: string, patch: Partial<ViTriViecLam>) => void

  setBacLuongs: (v: BacLuong[]) => void
  addBacLuong: (d: Omit<BacLuong, 'id'>) => BacLuong
  updateBacLuong: (id: string, patch: Partial<BacLuong>) => void

  setMucLuongCosos: (v: MucLuongCoso[]) => void
  addMucLuongCoso: (d: Omit<MucLuongCoso, 'id'>) => MucLuongCoso
  updateMucLuongCoso: (id: string, patch: Partial<MucLuongCoso>) => void

  setLoaiPhuCaps: (v: LoaiPhuCap[]) => void
  addLoaiPhuCap: (d: Omit<LoaiPhuCap, 'id'>) => LoaiPhuCap
  updateLoaiPhuCap: (id: string, patch: Partial<LoaiPhuCap>) => void

  setVtvls: (v: VtvlDanhMuc[]) => void
  setMucNangTruocHans: (v: MucNangTruocHan[]) => void
  addVtvl: (d: Omit<VtvlDanhMuc, 'id'>) => VtvlDanhMuc
  updateVtvl: (id: string, patch: Partial<VtvlDanhMuc>) => void

  setChucVus: (v: ChucVuDanhMuc[]) => void
  addChucVu: (d: Omit<ChucVuDanhMuc, 'id'>) => ChucVuDanhMuc
  updateChucVu: (id: string, patch: Partial<ChucVuDanhMuc>) => void

  getActiveMucLuongCoso: (date?: string) => MucLuongCoso | undefined
  getBacLuongsForChucDanh: (chucDanhId: string) => BacLuong[]
}

const now = () => new Date().toISOString()

const SO_BAN_LICH_SU_QUY_MO = 30

export const useDanhMucStore = create<DanhMucState>()(
  persist(
    (set, get) => ({
      donVis: [],
      quyMoTruongs: [],
      quyMoLichSu: [],
      chiTieuBienChes: [],
      chiTieuLichSu: [],
      chucDanhs: [],
      viTriViecLams: [],
      bacLuongs: [],
      mucLuongCosos: [],
      loaiPhuCaps: [],
      vtvls: [],
      mucNangTruocHans: MUC_NANG_TRUOC_HAN_MAC_DINH,
      namDaNhapTruocHan: [],
      setNamDaNhapTruocHan: (v) => set({ namDaNhapTruocHan: v }),
      quyDinhKeToan: QUY_DINH_KE_TOAN_MAC_DINH,
      setQuyDinhKeToan: (v) => set({ quyDinhKeToan: v }),
      // Theo mẫu danh sách truy lĩnh 2026 của Phòng VHXH; Phòng VHXH sửa được ở trang Truy lĩnh
      truongPhongVhxh: 'Phạm Văn Quân',
      setTruongPhongVhxh: (v) => set({ truongPhongVhxh: v }),
      chucVus: [],

      setDonVis: (v) => set({ donVis: v }),
      addDonVi: (d) => {
        const item: DonVi = { ...d, id: nanoid(), createdAt: now() }
        set((s) => ({ donVis: [...s.donVis, item] }))
        return item
      },
      updateDonVi: (id, patch) =>
        set((s) => ({ donVis: s.donVis.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),

      luuQuyMo: (qm) =>
        set((s) => {
          const cu = s.quyMoTruongs.find((q) => q.id === qm.id)
          const t = now()
          const ban: QuyMoTruong = { ...qm, createdAt: cu?.createdAt ?? t, updatedAt: t }
          const quyMoTruongs = cu ? s.quyMoTruongs.map((q) => (q.id === qm.id ? ban : q)) : [...s.quyMoTruongs, ban]

          // Lịch sử: lần đầu có lịch sử thì lưu cả bản đang có làm mốc, rồi bản vừa lưu (bỏ qua nếu y hệt bản trước)
          const lichSuCu = s.quyMoLichSu ?? []
          const cuaBan = lichSuCu.filter((l) => l.quyMoId === qm.id).sort((a, b) => a.thoiGian.localeCompare(b.thoiGian))
          const moi: QuyMoLichSu[] = []
          if (cu && !cuaBan.length) {
            moi.push({
              id: nanoid(), quyMoId: qm.id, donViId: qm.donViId, namHoc: qm.namHoc, thoiGian: cu.updatedAt || t,
              nguoiId: cu.nguoiCapNhatId, nguoiTen: cu.nguoiCapNhat, noiDung: layNoiDung(cu), ghiChuBan: 'Bản có sẵn trước khi có lịch sử',
            })
          }
          const noiDungMoi = layNoiDung(ban)
          const truoc = moi.at(-1)?.noiDung ?? cuaBan.at(-1)?.noiDung
          if (!truoc || !giongNhau(truoc, noiDungMoi)) {
            moi.push({
              id: nanoid(), quyMoId: qm.id, donViId: qm.donViId, namHoc: qm.namHoc, thoiGian: t,
              nguoiId: qm.nguoiCapNhatId, nguoiTen: qm.nguoiCapNhat, noiDung: noiDungMoi,
            })
          }
          if (!moi.length) return { quyMoTruongs }
          const giu = new Set([...cuaBan, ...moi].sort((a, b) => b.thoiGian.localeCompare(a.thoiGian)).slice(0, SO_BAN_LICH_SU_QUY_MO).map((l) => l.id))
          const quyMoLichSu = [...lichSuCu, ...moi].filter((l) => l.quyMoId !== qm.id || giu.has(l.id))
          return { quyMoTruongs, quyMoLichSu }
        }),

      luuChiTieu: (ct) =>
        set((s) => {
          const ds = s.chiTieuBienChes ?? []
          const cu = ds.find((x) => x.id === ct.id)
          const t = now()
          const ban: ChiTieuBienChe = { ...ct, createdAt: cu?.createdAt ?? t, updatedAt: t }
          const ls: ChiTieuLichSu = {
            id: nanoid(), chiTieuId: ct.id, donViId: ct.donViId, namHoc: ct.namHoc, thoiGian: t,
            nguoiId: ct.nguoiCapNhatId, nguoiTen: ct.nguoiCapNhat,
            noiDung: { nhom: ct.nhom, ...(ct.tong ? { tong: ct.tong } : {}), soQuyetDinh: ct.soQuyetDinh, ngayQuyetDinh: ct.ngayQuyetDinh, ghiChu: ct.ghiChu },
          }
          const lichSu = [...(s.chiTieuLichSu ?? []), ls]
          const cuaBan = lichSu.filter((l) => l.chiTieuId === ct.id).sort((a, b) => b.thoiGian.localeCompare(a.thoiGian))
          const bo = new Set(cuaBan.slice(SO_BAN_LICH_SU_QUY_MO).map((l) => l.id))
          return {
            chiTieuBienChes: cu ? ds.map((x) => (x.id === ct.id ? ban : x)) : [...ds, ban],
            chiTieuLichSu: lichSu.filter((l) => !bo.has(l.id)),
          }
        }),

      setChucDanhs: (v) => set({ chucDanhs: v }),
      // Thêm chức danh / đổi bảng lương thì sinh luôn bảng bậc, hệ số chuẩn để hồ sơ chọn được bậc
      addChucDanh: (d) => {
        const item: ChucDanhNgheNghiep = { ...d, id: nanoid() }
        const bac = bacLuongTheoBang(item.id, item.bangLuong) ?? []
        set((s) => ({ chucDanhs: [...s.chucDanhs, item], bacLuongs: [...s.bacLuongs, ...bac] }))
        return item
      },
      updateChucDanh: (id, patch) =>
        set((s) => {
          const chucDanhs = s.chucDanhs.map((i) => (i.id === id ? { ...i, ...patch } : i))
          const cu = s.chucDanhs.find((i) => i.id === id)
          const chuan = patch.bangLuong ? bacLuongTheoBang(id, patch.bangLuong) : undefined
          const hienCo = s.bacLuongs.filter((b) => b.chucDanhId === id)
          if (!chuan || (cu?.bangLuong === patch.bangLuong && hienCo.length) || bacLuongKhopBang(hienCo, chuan)) return { chucDanhs }
          return { chucDanhs, bacLuongs: [...s.bacLuongs.filter((b) => b.chucDanhId !== id), ...chuan] }
        }),

      setViTriViecLams: (v) => set({ viTriViecLams: v }),
      addViTriViecLam: (d) => {
        const item: ViTriViecLam = { ...d, id: nanoid() }
        set((s) => ({ viTriViecLams: [...s.viTriViecLams, item] }))
        return item
      },
      updateViTriViecLam: (id, patch) =>
        set((s) => ({
          viTriViecLams: s.viTriViecLams.map((i) => (i.id === id ? { ...i, ...patch } : i)),
        })),

      setBacLuongs: (v) => set({ bacLuongs: v }),
      addBacLuong: (d) => {
        const item: BacLuong = { ...d, id: nanoid() }
        set((s) => ({ bacLuongs: [...s.bacLuongs, item] }))
        return item
      },
      updateBacLuong: (id, patch) =>
        set((s) => ({ bacLuongs: s.bacLuongs.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),

      setMucLuongCosos: (v) => set({ mucLuongCosos: v }),
      addMucLuongCoso: (d) => {
        const item: MucLuongCoso = { ...d, id: nanoid() }
        set((s) => ({ mucLuongCosos: [...s.mucLuongCosos, item] }))
        return item
      },
      updateMucLuongCoso: (id, patch) =>
        set((s) => ({
          mucLuongCosos: s.mucLuongCosos.map((i) => (i.id === id ? { ...i, ...patch } : i)),
        })),

      setLoaiPhuCaps: (v) => set({ loaiPhuCaps: v }),
      addLoaiPhuCap: (d) => {
        const item: LoaiPhuCap = { ...d, id: nanoid() }
        set((s) => ({ loaiPhuCaps: [...s.loaiPhuCaps, item] }))
        return item
      },
      updateLoaiPhuCap: (id, patch) =>
        set((s) => ({
          loaiPhuCaps: s.loaiPhuCaps.map((i) => (i.id === id ? { ...i, ...patch } : i)),
        })),

      setVtvls: (v) => set({ vtvls: v }),
      setMucNangTruocHans: (v) => set({ mucNangTruocHans: v }),
      addVtvl: (d) => {
        const item: VtvlDanhMuc = { ...d, id: nanoid() }
        set((s) => ({ vtvls: [...s.vtvls, item] }))
        return item
      },
      updateVtvl: (id, patch) =>
        set((s) => ({ vtvls: s.vtvls.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),

      setChucVus: (v) => set({ chucVus: v }),
      addChucVu: (d) => {
        const item: ChucVuDanhMuc = { ...d, id: nanoid() }
        set((s) => ({ chucVus: [...s.chucVus, item] }))
        return item
      },
      updateChucVu: (id, patch) =>
        set((s) => ({ chucVus: s.chucVus.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),

      getActiveMucLuongCoso: (date = new Date().toISOString().slice(0, 10)) => {
        return get()
          .mucLuongCosos.filter((m) => m.hieuLucTu <= date && (!m.hieuLucDen || m.hieuLucDen >= date))
          .sort((a, b) => b.hieuLucTu.localeCompare(a.hieuLucTu))[0]
      },

      getBacLuongsForChucDanh: (chucDanhId) =>
        get()
          .bacLuongs.filter((b) => b.chucDanhId === chucDanhId)
          .sort((a, b) => a.bac - b.bac),
    }),
    { name: 'ql-danh-muc', storage: persistStorage() }
  )
)
