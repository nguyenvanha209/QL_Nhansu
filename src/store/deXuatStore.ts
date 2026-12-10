import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { nanoid } from 'nanoid'
import type { DeXuatLuong, TrangThaiDeXuat, ChiTietDeXuat, LoaiDeXuat, KetQuaThamDinh } from '@/types/deXuat'
import { laDongVuotKhung, coDoiLuong, yKienTraLai, moTaTraLai, XOA_KET_QUA_DUYET, duocGhiHoSo } from '@/types/deXuat'
import { chonBanDangHuong, hoPhuCap, hienMucPhuCap, ngayKetThucKhiThay } from '@/utils/phuCapDangHuong'
import type { LyDoNangLuong } from '@/types/luong'
import { laDienPhuCapThamNien } from '@/utils/nhomViTri'
import { persistStorage } from '@/lib/supabase'
import { useLuongStore } from './luongStore'
import { useVienChucStore } from './vienChucStore'
import { useDanhMucStore } from './danhMucStore'
import { logAction, soSanhThayDoi } from '@/utils/auditLogger'
import { useAuthStore } from './authStore'

const nguoiThaoTac = () => {
  const u = useAuthStore.getState().currentUser
  return { id: u?.id ?? 'system', name: u?.fullName ?? 'Hệ thống' }
}

/**
 * Thời gian nâng bậc theo bảng lương của chức danh (NĐ 204/2004): loại A 3 năm, loại B, C 2 năm -
 * không theo số bậc. Ở bậc cuối, đây cũng là mốc xét PC thâm niên vượt khung (36 / 24 tháng).
 */
function thoiGianNangBac(chucDanhId: string, bac: number): 2 | 3 {
  const { bacLuongs, chucDanhs } = useDanhMucStore.getState()
  const bang = bacLuongs.filter((b) => b.chucDanhId === chucDanhId)
  const theoBac = bang.find((b) => b.bac === bac) ?? bang[0]
  if (theoBac) return theoBac.thoiGianNangLuong
  const bangLuong = chucDanhs.find((c) => c.id === chucDanhId)?.bangLuong ?? ''
  return /^[BC]/.test(bangLuong) ? 2 : 3
}

const TRANG_THAI_LABELS: Record<string, string> = {
  NHAP: 'Nháp',
  CHO_HIEU_TRUONG: 'Chờ hiệu trưởng duyệt',
  CHO_XET_DUYET: 'Chờ phường thẩm định',
  CHO_PHE_DUYET: 'Chờ Lãnh đạo Phòng phê duyệt',
  DA_PHE_DUYET: 'Đã phê duyệt',
  TU_CHOI: 'Từ chối',
}

const NHAN_TRUONG_DE_XUAT: Record<string, string> = {
  trangThai: 'Trạng thái',
  buocHienTai: 'Bước hiện tại',
  tieuDe: 'Tiêu đề',
  ghiChuXetDuyet: 'Ý kiến thẩm định',
  ghiChuPheDuyet: 'Ý kiến phê duyệt',
  ketQuaXetDuyet: 'Kết quả thẩm định',
  ketQuaPheDuyet: 'Kết quả phê duyệt',
}

interface DeXuatState {
  deXuats: DeXuatLuong[]
  setDeXuats: (v: DeXuatLuong[]) => void
  addDeXuat: (d: Omit<DeXuatLuong, 'id' | 'ma' | 'createdAt' | 'updatedAt'>) => DeXuatLuong
  updateDeXuat: (id: string, patch: Partial<DeXuatLuong>) => void
  getAll: (donViId?: string | null) => DeXuatLuong[]
  getById: (id: string) => DeXuatLuong | undefined
  getCountByStatus: (trangThai: TrangThaiDeXuat, donViId?: string | null) => number
  /** Phòng VHXH thẩm định từng người (nâng lương trước thời hạn) */
  thamDinhNguoi: (id: string, vienChucId: string, ketQua: KetQuaThamDinh | undefined, yKien?: string) => void

  /** Quản trị duyệt (hoặc bỏ) bổ sung chỉ tiêu dư cho người vượt chỉ tiêu của trường */
  duyetBoSungChiTieu: (ds: { id: string; vienChucId: string; loai?: 'CAP_HOC' | 'PHUONG' }[], actorId: string, actorName: string) => void

  submitDeXuat: (id: string, actorId: string, actorName: string) => void
  /** Xoá phiếu Bản nháp (chưa trình Hiệu trưởng); phiếu đã trình không xoá được. Trả về false nếu không xoá */
  xoaDeXuatNhap: (id: string, actorId: string, actorName: string) => boolean
  duyetHieuTruong: (id: string, ketQua: 'DONG_Y' | 'TU_CHOI' | 'YEU_CAU_BO_SUNG', ghiChu: string, actorId: string, actorName: string) => void
  xetDuyetDeXuat: (id: string, ketQua: 'DONG_Y' | 'TU_CHOI' | 'YEU_CAU_BO_SUNG', ghiChu: string, actorId: string, actorName: string) => void
  pheDuyetDeXuat: (id: string, ketQua: 'PHE_DUYET' | 'TU_CHOI', ghiChu: string, actorId: string, actorName: string) => void
}

const now = () => new Date().toISOString()
/** Tiền tố mã phiếu theo loại - 4 loại hồ sơ nâng lương (và 2 loại điều chỉnh) không trùng mã nhau */
export const TIEN_TO_MA: Record<LoaiDeXuat, string> = {
  NANG_BAC: 'NLTX', // nâng bậc lương thường xuyên
  NANG_TRUOC_HAN: 'NLTH', // nâng lương trước thời hạn
  PHU_CAP_THAM_NIEN: 'PCTN', // nâng phụ cấp thâm niên
  PCTN_LAN_DAU: 'TNLD', // xếp phụ cấp thâm niên lần đầu
  CHUYEN_NGACH: 'CDCD', // chuyển chức danh, ngạch
  DIEU_CHINH: 'DCHS', // điều chỉnh hệ số lương - phụ cấp
}
/** Mã ngắn của đơn vị ghép vào mã phiếu: mã đơn vị (chữ, số) nếu gọn, không thì 6 ký tự cuối của id */
export const maNganDonVi = (donViId: string) => {
  const ma = (useDanhMucStore.getState().donVis.find((d) => d.id === donViId)?.ma ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  return ma && ma.length <= 10 ? ma : donViId.replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase()
}
/**
 * Mã phiếu: <tiền tố loại>-<mã đơn vị>-<năm>-<số> (VD NLTX-MNSB-2026-001, PCTN-MNSB-2026-001). Số nối tiếp số lớn
 * nhất đã có của loại đó, đơn vị đó trong năm - đơn vị luôn thấy đủ phiếu của mình nên không trùng; 4 loại hồ sơ
 * có tiền tố khác nhau, các đơn vị khác mã đơn vị. Phiếu cũ giữ mã DX-...; mã đã có không cấp lại.
 */
const genMa = (ds: { ma?: string }[], loai: LoaiDeXuat, donViId: string) => {
  const nam = new Date().getFullYear()
  const dau = `${TIEN_TO_MA[loai] ?? 'DX'}-${maNganDonVi(donViId)}-${nam}-`
  const daCo = new Set(ds.map((d) => d.ma))
  let so = ds.reduce((m, d) => (d.ma?.startsWith(dau) ? Math.max(m, parseInt(d.ma.slice(dau.length), 10) || 0) : m), 0) + 1
  while (daCo.has(`${dau}${String(so).padStart(3, '0')}`)) so++
  return `${dau}${String(so).padStart(3, '0')}`
}

export const useDeXuatStore = create<DeXuatState>()(
  persist(
    (set, get) => ({
      deXuats: [],
      setDeXuats: (v) => set({ deXuats: v }),

      addDeXuat: (data) => {
        const item: DeXuatLuong = {
          ...data,
          id: nanoid(),
          ma: genMa(get().deXuats, data.loai, data.donViId),
          createdAt: now(),
          updatedAt: now(),
        }
        set((s) => ({ deXuats: [...s.deXuats, item] }))
        const { id: aId, name: aTen } = nguoiThaoTac()
        logAction(aId, aTen, 'CREATE', 'DeXuatLuong', {
          entityId: item.id,
          donViId: item.donViId,
          moTa: `Tạo đề xuất ${item.ma}: ${item.tieuDe} (${item.chiTiet?.length ?? 0} viên chức)`,
        })
        return item
      },

      updateDeXuat: (id, patch) => {
        const truoc = get().deXuats.find((d) => d.id === id)
        set((s) => ({
          deXuats: s.deXuats.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: now() } : d)),
        }))
        if (!truoc) return

        // Đổi trạng thái là mốc đáng ghi nhất của quy trình duyệt: ai chuyển hồ
        // sơ sang bước nào, lúc nào. Đây chính là phần BRS yêu cầu lưu vết.
        const { id: aId, name: aTen } = nguoiThaoTac()
        const doiTrangThai = patch.trangThai && patch.trangThai !== truoc.trangThai
        const hanhDong =
          patch.trangThai === 'DA_PHE_DUYET' ? 'APPROVE'
            : patch.trangThai === 'TU_CHOI' ? 'REJECT'
            : 'UPDATE'

        logAction(aId, aTen, hanhDong, 'DeXuatLuong', {
          entityId: id,
          donViId: truoc.donViId,
          moTa: doiTrangThai
            ? `Đề xuất ${truoc.ma}: ${TRANG_THAI_LABELS[truoc.trangThai] ?? truoc.trangThai} → ${TRANG_THAI_LABELS[patch.trangThai!] ?? patch.trangThai}`
            : `Cập nhật đề xuất ${truoc.ma}`,
          chiTiet: soSanhThayDoi(
            truoc as unknown as Record<string, unknown>,
            patch as Record<string, unknown>,
            NHAN_TRUONG_DE_XUAT,
          ),
        })
      },

      getAll: (donViId) => {
        const list = get().deXuats
        return donViId ? list.filter((d) => d.donViId === donViId) : list
      },

      getById: (id) => get().deXuats.find((d) => d.id === id),

      getCountByStatus: (trangThai, donViId) =>
        get()
          .getAll(donViId)
          .filter((d) => d.trangThai === trangThai).length,

      thamDinhNguoi: (id, vienChucId, ketQua, yKien) => {
        const dx = get().getById(id)
        if (!dx) return
        get().updateDeXuat(id, {
          chiTiet: dx.chiTiet.map((ct) => (ct.vienChucId === vienChucId ? { ...ct, thamDinh: ketQua, yKienThamDinh: yKien } : ct)),
        })
      },

      duyetBoSungChiTieu: (ds, actorId, actorName) => {
        const { addNhatKy } = useLuongStore.getState()
        for (const id of new Set(ds.map((d) => d.id))) {
          const dx = get().getById(id)
          if (!dx || dx.loai !== 'NANG_TRUOC_HAN') continue
          const cua = new Map(ds.filter((d) => d.id === id).map((d) => [d.vienChucId, d.loai]))
          get().updateDeXuat(id, { chiTiet: dx.chiTiet.map((ct) => (cua.has(ct.vienChucId) ? { ...ct, boSungChiTieu: cua.get(ct.vienChucId) } : ct)) })
          const duyet = [...cua.values()].filter(Boolean).length
          addNhatKy({ userId: actorId, userFullName: actorName, action: 'APPROVE', entity: 'DeXuatLuong', entityId: id, moTa: `Chỉ tiêu bổ sung nâng lương trước thời hạn - ${dx.ma}: duyệt ${duyet} người${cua.size - duyet ? `, bỏ ${cua.size - duyet} người` : ''}`, thoiGian: now() })
        }
      },

      submitDeXuat: (id, actorId, actorName) => {
        const cu = get().getById(id)
        // Trình lại phiếu bị từ chối / yêu cầu bổ sung: lưu lần trả lại, xoá kết quả duyệt cũ, đi lại từ Thủ trưởng đơn vị
        const tl = cu ? yKienTraLai(cu) : undefined
        get().updateDeXuat(id, {
          trangThai: 'CHO_HIEU_TRUONG_DUYET', buocHienTai: 2, ngayDeXuat: now().slice(0, 10), nguoiDeXuatId: actorId,
          ...(tl ? { ...XOA_KET_QUA_DUYET, lichSuTraLai: [...(cu!.lichSuTraLai ?? []), tl] } : {}),
        })
        const { addNhatKy } = useLuongStore.getState()
        addNhatKy({
          userId: actorId, userFullName: actorName, action: 'UPDATE', entity: 'DeXuatLuong', entityId: id,
          moTa: tl
            ? `Trình lại đề xuất ${cu!.ma} lên Thủ trưởng đơn vị (sau khi ${moTaTraLai(tl)}${tl.lyDo ? `: ${tl.lyDo}` : ''})`
            : `Trình đề xuất ${cu?.ma ?? id} lên Thủ trưởng đơn vị`,
          thoiGian: now(),
        })
      },

      // Lọc khỏi mảng: lớp đồng bộ nhận ra id bị xoá có chủ đích và không kéo lại từ máy chủ
      xoaDeXuatNhap: (id, actorId, actorName) => {
        const dx = get().deXuats.find((d) => d.id === id)
        // Chỉ xoá phiếu chưa ghi gì vào hồ sơ: bản nháp, hoặc phiếu bị từ chối (ở bất kỳ bước nào)
        if (!dx || (dx.trangThai !== 'NHAP' && dx.trangThai !== 'TU_CHOI')) return false
        set((s) => ({ deXuats: s.deXuats.filter((d) => d.id !== id) }))
        const { addNhatKy } = useLuongStore.getState()
        const lyDo = dx.ghiChuPheDuyet || dx.ghiChuXetDuyet || dx.ghiChuDuyetHT
        addNhatKy({
          userId: actorId, userFullName: actorName, action: 'DELETE', entity: 'DeXuatLuong', entityId: id,
          moTa: dx.trangThai === 'NHAP'
            ? `Xoá phiếu nháp ${dx.ma} - ${dx.tieuDe} (${dx.chiTiet.length} người)`
            : `Xoá phiếu bị từ chối ${dx.ma} - ${dx.tieuDe} (${dx.chiTiet.length} người)${lyDo ? `; lý do từ chối: ${lyDo}` : ''}`,
          thoiGian: now(),
        })
        return true
      },

      duyetHieuTruong: (id, ketQua, ghiChu, actorId, actorName) => {
        const patch: Partial<DeXuatLuong> = {
          nguoiDuyetHTId: actorId,
          ngayDuyetHT: now().slice(0, 10),
          ketQuaDuyetHT: ketQua,
          ghiChuDuyetHT: ghiChu,
        }
        if (ketQua === 'DONG_Y') {
          patch.trangThai = 'CHO_XET_DUYET'
          patch.buocHienTai = 3
        } else if (ketQua === 'TU_CHOI') {
          patch.trangThai = 'TU_CHOI'
        } else {
          patch.trangThai = 'YEU_CAU_BO_SUNG'
        }
        get().updateDeXuat(id, patch)
        const { addNhatKy } = useLuongStore.getState()
        addNhatKy({ userId: actorId, userFullName: actorName, action: ketQua === 'DONG_Y' ? 'APPROVE' : 'REJECT', entity: 'DeXuatLuong', entityId: id, moTa: `Thủ trưởng đơn vị duyệt đề xuất ${id}: ${ketQua}`, thoiGian: now() })
      },

      xetDuyetDeXuat: (id, ketQua, ghiChu, actorId, actorName) => {
        const patch: Partial<DeXuatLuong> = {
          nguoiXetDuyetId: actorId,
          ngayXetDuyet: now().slice(0, 10),
          ketQuaXetDuyet: ketQua,
          ghiChuXetDuyet: ghiChu,
        }
        if (ketQua === 'DONG_Y') {
          patch.trangThai = 'CHO_PHE_DUYET'
          patch.buocHienTai = 4
        } else if (ketQua === 'TU_CHOI') {
          patch.trangThai = 'TU_CHOI'
        } else {
          patch.trangThai = 'YEU_CAU_BO_SUNG'
        }
        get().updateDeXuat(id, patch)
        const { addNhatKy } = useLuongStore.getState()
        addNhatKy({ userId: actorId, userFullName: actorName, action: ketQua === 'DONG_Y' ? 'APPROVE' : 'REJECT', entity: 'DeXuatLuong', entityId: id, moTa: `VH-XH xét duyệt đề xuất ${id}: ${ketQua}`, thoiGian: now() })
      },

      pheDuyetDeXuat: (id, ketQua, ghiChu, actorId, actorName) => {
        const dx = get().getById(id)
        if (!dx) return
        const patch: Partial<DeXuatLuong> = {
          nguoiPheDuyetId: actorId,
          ngayPheDuyet: now().slice(0, 10),
          ketQuaPheDuyet: ketQua,
          ghiChuPheDuyet: ghiChu,
          trangThai: ketQua === 'PHE_DUYET' ? 'DA_PHE_DUYET' : 'TU_CHOI',
        }
        get().updateDeXuat(id, patch)

        if (ketQua === 'PHE_DUYET' && dx.loai === 'PCTN_LAN_DAU') {
          // Xếp phụ cấp thâm niên lần đầu: ghi mức cuối của quá trình (đang hưởng), mốc xét nâng lần sau vào hồ sơ,
          // lịch sử ghi đủ các mức truy lĩnh (VD 5% từ 01/11/2024, 6% từ 01/11/2025)
          const { addPhuCap, deactivatePhuCap, getActivePhuCaps, addLichSuBienDong, addNhatKy } = useLuongStore.getState()
          const { loaiPhuCaps, chucDanhs } = useDanhMucStore.getState()
          const loaiPctn = loaiPhuCaps.find((p) => p.ma === 'PC_THAM_NIEN')
          const { updateVienChuc, getById: getVienChuc } = useVienChucStore.getState()
          const ngayVN = (d: string) => d.split('-').reverse().join('/')

          dx.chiTiet.forEach((ct: ChiTietDeXuat) => {
            // Người Phòng VHXH không đồng ý thì không ghi hồ sơ (thống nhất cả 4 loại hồ sơ nâng lương - PCTN)
            if (!duocGhiHoSo(ct)) return
            const quaTrinh = ct.lanDau?.quaTrinh ?? []
            const cuoi = quaTrinh[quaTrinh.length - 1]
            if (!loaiPctn || !cuoi) return
            const vc = getVienChuc(ct.vienChucId)
            if (vc && !laDienPhuCapThamNien(vc, chucDanhs.find((c) => c.id === vc.chucDanhId)?.nhom)) return

            const cu = getActivePhuCaps(ct.vienChucId).find((p) => p.loaiPhuCapId === loaiPctn.id)
            if (cu) deactivatePhuCap(cu.id)
            updateVienChuc(ct.vienChucId, {
              mocHuongPctn: cuoi.mocXet,
              ...(vc && !vc.ngayVaoBienChe && ct.lanDau?.ngayTuyenDung ? { ngayVaoBienChe: ct.lanDau.ngayTuyenDung } : {}),
              // Tháng bắt đầu đóng BHXH đã khai trong phiếu → ghi vào hồ sơ nếu hồ sơ chưa có
              ...(vc && !vc.batDauBhxhGd && ct.lanDau?.batDauBhxh ? { batDauBhxhGd: ct.lanDau.batDauBhxh } : {}),
              ...(vc && vc.thangTapSu == null && ct.lanDau ? { thangTapSu: ct.lanDau.thangTapSu } : {}),
            })
            addPhuCap({
              vienChucId: ct.vienChucId,
              loaiPhuCapId: loaiPctn.id,
              giaTri: cuoi.tyLe,
              // Một mốc duy nhất để tăng hằng năm; hưởng muộn hơn thì ghi ở ghi chú (truy lĩnh tính theo phiếu)
              ngayHieuLuc: cuoi.mocXet,
              ghiChu: `Xếp lần đầu theo đề xuất ${dx.ma}${cuoi.thoiGianHuong !== cuoi.mocXet ? ` - hưởng từ ${ngayVN(cuoi.thoiGianHuong)}` : ''}`,
              isActive: true,
              createdBy: actorId,
            })
            addLichSuBienDong({
              vienChucId: ct.vienChucId,
              loai: 'PHU_CAP',
              truongThayDoi: 'Phụ cấp thâm niên (xếp lần đầu)',
              giaTriCu: cu ? `${cu.giaTri}%` : 'Chưa hưởng',
              giaTriMoi: quaTrinh.map((q) => `${q.tyLe}% từ ${ngayVN(q.thoiGianHuong)}`).join('; ') + ` - mốc xét lần sau ${ngayVN(cuoi.mocXet)}`,
              ngayThayDoi: cuoi.thoiGianHuong,
              nguoiThayDoiId: actorId,
              deXuatId: id,
            })
          })
          addNhatKy({ userId: actorId, userFullName: actorName, action: 'APPROVE', entity: 'DeXuatLuong', entityId: id, moTa: `Lãnh đạo Phòng VHXH phê duyệt xếp phụ cấp thâm niên lần đầu ${id}`, thoiGian: now() })
        } else if (ketQua === 'PHE_DUYET' && dx.loai === 'PHU_CAP_THAM_NIEN') {
          // Phiếu phụ cấp thâm niên: cập nhật PCTN vào Phụ cấp + Lịch sử biến động
          const { addPhuCap, deactivatePhuCap, getActivePhuCaps, addLichSuBienDong, addNhatKy } =
            useLuongStore.getState()
          const { loaiPhuCaps, chucDanhs } = useDanhMucStore.getState()
          const loaiPctn = loaiPhuCaps.find((p) => p.ma === 'PC_THAM_NIEN')
          const { updateVienChuc, getById: getVienChuc } = useVienChucStore.getState()

          dx.chiTiet.forEach((ct: ChiTietDeXuat) => {
            if (!duocGhiHoSo(ct)) return
            if (!loaiPctn) return
            // Chốt chặn: nhân viên không hưởng phụ cấp thâm niên, bỏ qua dù phiếu có lọt
            const vc = getVienChuc(ct.vienChucId)
            if (vc && !laDienPhuCapThamNien(vc, chucDanhs.find((c) => c.id === vc.chucDanhId)?.nhom)) return

            const cu = getActivePhuCaps(ct.vienChucId).find((p) => p.loaiPhuCapId === loaiPctn.id)
            if (cu) deactivatePhuCap(cu.id)

            // Ghi mốc hưởng PCTN mới vào hồ sơ để làm căn cứ cho kỳ đề xuất sau
            updateVienChuc(ct.vienChucId, { mocHuongPctn: ct.ngayHieuLuc })

            addPhuCap({
              vienChucId: ct.vienChucId,
              loaiPhuCapId: loaiPctn.id,
              giaTri: ct.pctnMoi ?? 0,
              ngayHieuLuc: ct.ngayHieuLuc,
              ghiChu: `Theo đề xuất ${dx.ma}`,
              isActive: true,
              createdBy: actorId,
            })

            addLichSuBienDong({
              vienChucId: ct.vienChucId,
              loai: 'PHU_CAP',
              truongThayDoi: 'Phụ cấp thâm niên',
              giaTriCu: cu ? `${cu.giaTri}%` : `${ct.pctnCu ?? 0}%`,
              giaTriMoi: `${ct.pctnMoi ?? 0}%`,
              ngayThayDoi: ct.ngayHieuLuc,
              nguoiThayDoiId: actorId,
              deXuatId: id,
            })
          })

          addNhatKy({ userId: actorId, userFullName: actorName, action: 'APPROVE', entity: 'DeXuatLuong', entityId: id, moTa: `Lãnh đạo Phòng VHXH phê duyệt đề xuất phụ cấp thâm niên ${id}`, thoiGian: now() })
        } else if (ketQua === 'PHE_DUYET') {
          const { addHeSoLuong, deactivateHeSoLuong, getActiveHeSo, addLichSuBienDong, addNhatKy } =
            useLuongStore.getState()
          const { updateVienChuc } = useVienChucStore.getState()
          const loaiTnvk = useDanhMucStore.getState().loaiPhuCaps.find((p) => p.ma === 'PC_THAM_NIEN_VK')

          dx.chiTiet.forEach((ct: ChiTietDeXuat) => {
            // Nâng trước thời hạn: người Phòng VHXH không đồng ý, người dự phòng Hội đồng không duyệt bổ sung thì không ghi hồ sơ
            if (!duocGhiHoSo(ct)) return
            // Người ở bậc cuối: giữ bản lương, ghi phụ cấp thâm niên vượt khung mới;
            // lần xét tiếp theo sau 1 năm (+1%) nên dời ngày nâng lương tiếp theo thêm 1 năm
            if (laDongVuotKhung(ct)) {
              const lg = useLuongStore.getState()
              const curHs = lg.getActiveHeSo(ct.vienChucId)
              if (curHs) {
                const tiep = new Date(ct.ngayHieuLuc)
                tiep.setFullYear(tiep.getFullYear() + 1)
                lg.updateHeSoLuong(curHs.id, { ngayNangLuongTiepTheo: tiep.toISOString().slice(0, 10) })
              }
              if (loaiTnvk) {
                const cuPc = lg.getActivePhuCaps(ct.vienChucId).find((p) => p.loaiPhuCapId === loaiTnvk.id)
                if (cuPc) lg.deactivatePhuCap(cuPc.id)
                lg.addPhuCap({
                  vienChucId: ct.vienChucId,
                  loaiPhuCapId: loaiTnvk.id,
                  giaTri: ct.tnvkMoi ?? 0,
                  ngayHieuLuc: ct.ngayHieuLuc,
                  ghiChu: `Theo đề xuất ${dx.ma}`,
                  isActive: true,
                  createdBy: actorId,
                })
              }
              addLichSuBienDong({
                vienChucId: ct.vienChucId,
                loai: 'PHU_CAP',
                truongThayDoi: 'Phụ cấp thâm niên vượt khung',
                giaTriCu: `${ct.tnvkCu ?? 0}%`,
                giaTriMoi: `${ct.tnvkMoi ?? 0}%`,
                ngayThayDoi: ct.ngayHieuLuc,
                nguoiThayDoiId: actorId,
                deXuatId: id,
              })
              return
            }
            // Phiếu Điều chỉnh = đính chính thông tin đang hưởng: sửa thẳng bản đang hưởng (hệ số, mốc lương, mức và mốc
            // từng phụ cấp), không tạo bản mới; lịch sử ghi cũ → mới. Phụ cấp chưa hưởng thì thêm mới; mức 0 = thôi hưởng.
            if (dx.loai === 'DIEU_CHINH') {
              const lg = useLuongStore.getState()
              const loais = useDanhMucStore.getState().loaiPhuCaps
              const ngayVN = (d?: string) => (d ? d.split('-').reverse().join('/') : '')
              for (const p of ct.phuCaps ?? []) {
                const ho = hoPhuCap(p.loaiPhuCapId, loais)
                const dangHuong = lg.getActivePhuCaps(ct.vienChucId).filter((x) => hoPhuCap(x.loaiPhuCapId, loais) === ho)
                const ban = chonBanDangHuong(dangHuong)
                const lMoi = loais.find((l) => l.id === p.loaiPhuCapId)
                const lCu = loais.find((l) => l.id === (ban?.loaiPhuCapId ?? p.loaiPhuCapCuId ?? p.loaiPhuCapId))
                const laPctnNghe = lMoi?.ma === 'PC_THAM_NIEN'
                if (p.giaTriMoi > 0 && ban) {
                  lg.updatePhuCap(ban.id, {
                    loaiPhuCapId: p.loaiPhuCapId, giaTri: p.giaTriMoi, ngayHieuLuc: p.ngayHieuLuc,
                    ghiChu: `${ban.ghiChu ? `${ban.ghiChu}; ` : ''}Điều chỉnh theo đề xuất ${dx.ma}`,
                  })
                  // Bản trùng họ còn lại (dữ liệu cũ) thôi hưởng để chỉ còn một bản đang hưởng
                  for (const x of dangHuong) if (x.id !== ban.id) lg.updatePhuCap(x.id, { isActive: false })
                } else if (p.giaTriMoi > 0) {
                  lg.addPhuCap({
                    vienChucId: ct.vienChucId, loaiPhuCapId: p.loaiPhuCapId, giaTri: p.giaTriMoi, ngayHieuLuc: p.ngayHieuLuc,
                    ghiChu: `Theo đề xuất ${dx.ma}`, isActive: true, createdBy: actorId,
                  })
                } else {
                  for (const x of dangHuong) lg.updatePhuCap(x.id, { isActive: false, ngayHetHan: ngayKetThucKhiThay(x.ngayHieuLuc, p.ngayHieuLuc) })
                }
                // PC thâm niên nghề: một mốc duy nhất - hồ sơ theo ngày hưởng sau điều chỉnh
                if (laPctnNghe && p.giaTriMoi > 0) updateVienChuc(ct.vienChucId, { mocHuongPctn: p.ngayHieuLuc })
                addLichSuBienDong({
                  vienChucId: ct.vienChucId,
                  loai: 'PHU_CAP',
                  truongThayDoi: `${lMoi?.ten ?? 'Phụ cấp'} (điều chỉnh)`,
                  giaTriCu: ban ? `${lCu && lCu.id !== lMoi?.id ? `${lCu.ten} ` : ''}${hienMucPhuCap(lCu, ban.giaTri)} từ ${ngayVN(ban.ngayHieuLuc)}` : 'Chưa hưởng',
                  giaTriMoi: p.giaTriMoi > 0 ? `${hienMucPhuCap(lMoi, p.giaTriMoi)} từ ${ngayVN(p.ngayHieuLuc)}` : `Thôi hưởng từ ${ngayVN(p.ngayHieuLuc)}`,
                  ngayThayDoi: p.ngayHieuLuc,
                  nguoiThayDoiId: actorId,
                  deXuatId: id,
                })
              }
              if (!coDoiLuong(ct)) return
              const curDc = getActiveHeSo(ct.vienChucId)
              if (curDc) {
                const tg = thoiGianNangBac(ct.chucDanhMoiId, ct.bacMoi)
                const keTiep = new Date(ct.ngayHieuLuc)
                keTiep.setFullYear(keTiep.getFullYear() + tg)
                lg.updateHeSoLuong(curDc.id, {
                  chucDanhId: ct.chucDanhMoiId, bac: ct.bacMoi, heSo: ct.heSoMoi, ngayHieuLuc: ct.ngayHieuLuc,
                  ngayNangLuongTiepTheo: keTiep.toISOString().slice(0, 10), deXuatId: id,
                })
                updateVienChuc(ct.vienChucId, { chucDanhId: ct.chucDanhMoiId })
                addLichSuBienDong({
                  vienChucId: ct.vienChucId,
                  loai: 'LUONG',
                  truongThayDoi: 'Hệ số lương, mốc hưởng (điều chỉnh)',
                  giaTriCu: `Bậc ${curDc.bac} - Hệ số ${curDc.heSo} từ ${ngayVN(curDc.ngayHieuLuc)}`,
                  giaTriMoi: `Bậc ${ct.bacMoi} - Hệ số ${ct.heSoMoi} từ ${ngayVN(ct.ngayHieuLuc)}`,
                  ngayThayDoi: ct.ngayHieuLuc,
                  nguoiThayDoiId: actorId,
                  deXuatId: id,
                })
                return
              }
              // Chưa có bản lương đang hưởng: tạo mới như bình thường (bên dưới)
            }
            const cur = getActiveHeSo(ct.vienChucId)
            if (cur) deactivateHeSoLuong(cur.id)

            const thoiGian = thoiGianNangBac(ct.chucDanhMoiId, ct.bacMoi)
            const ngayTiepTheo = new Date(ct.ngayHieuLuc)
            ngayTiepTheo.setFullYear(ngayTiepTheo.getFullYear() + thoiGian)

            const newHeSo = addHeSoLuong({
              vienChucId: ct.vienChucId,
              chucDanhId: ct.chucDanhMoiId,
              bac: ct.bacMoi,
              heSo: ct.heSoMoi,
              // Hệ số chênh lệch bảo lưu đi theo người khi nâng bậc - trước đây bản lương mới bỏ mất phần này
              ...(cur?.heSoBaoLuu ? { heSoBaoLuu: cur.heSoBaoLuu } : {}),
              ngayHieuLuc: ct.ngayHieuLuc,
              ngayNangLuongTiepTheo: ngayTiepTheo.toISOString().slice(0, 10),
              // Ghi đúng lý do để nhận ra "không nâng trước hạn hai lần liên tiếp" (TT 03/2021)
              lyDo: (dx.loai === 'NANG_TRUOC_HAN' ? 'NANG_TRUOC_HAN' : dx.loai === 'DIEU_CHINH' ? 'DIEU_CHINH' : 'NANG_BAC') as LyDoNangLuong,
              deXuatId: id,
              isActive: true,
              createdBy: actorId,
            })

            updateVienChuc(ct.vienChucId, {
              heSoLuongHienTaiId: newHeSo.id,
              chucDanhId: ct.chucDanhMoiId,
              // Nâng trước thời hạn: ghi vào lịch sử để kỳ sau nhận ra (không nâng hai lần liên tiếp)
              ...(dx.loai === 'NANG_TRUOC_HAN' ? {
                nangTruocHans: [
                  ...(useVienChucStore.getState().getById(ct.vienChucId)?.nangTruocHans ?? []).filter((l) => l.nam !== (dx.namXet ?? Number(dx.ngayDeXuat.slice(0, 4)))),
                  {
                    nam: dx.namXet ?? Number(dx.ngayDeXuat.slice(0, 4)), ngayHuong: ct.ngayHieuLuc, soThang: ct.soThangTruocHan,
                    bacMoi: ct.bacMoi, heSoMoi: ct.heSoMoi, thanhTich: ct.thanhTich?.hinhThuc, nguon: `Phiếu ${dx.ma}`,
                  },
                ],
              } : {}),
            })

            addLichSuBienDong({
              vienChucId: ct.vienChucId,
              loai: 'LUONG',
              truongThayDoi: dx.loai === 'NANG_TRUOC_HAN' ? 'Hệ số lương (nâng trước thời hạn)' : 'Hệ số lương',
              giaTriCu: cur ? `Bậc ${cur.bac} - Hệ số ${cur.heSo}` : '',
              giaTriMoi: `Bậc ${ct.bacMoi} - Hệ số ${ct.heSoMoi}${dx.loai === 'NANG_TRUOC_HAN' && ct.soThangTruocHan ? ` (trước ${ct.soThangTruocHan} tháng${ct.thanhTich?.hinhThuc ? ` - ${ct.thanhTich.hinhThuc}` : ''})` : ''}`,
              ngayThayDoi: ct.ngayHieuLuc,
              nguoiThayDoiId: actorId,
              deXuatId: id,
            })
          })

          addNhatKy({ userId: actorId, userFullName: actorName, action: 'APPROVE', entity: 'DeXuatLuong', entityId: id, moTa: `Lãnh đạo Phòng VHXH phê duyệt đề xuất ${id}`, thoiGian: now() })
        } else {
          const { addNhatKy } = useLuongStore.getState()
          addNhatKy({ userId: actorId, userFullName: actorName, action: 'REJECT', entity: 'DeXuatLuong', entityId: id, moTa: `Lãnh đạo Phòng VHXH từ chối đề xuất ${id}`, thoiGian: now() })
        }
      },
    }),
    { name: 'ql-de-xuat', storage: persistStorage() }
  )
)
