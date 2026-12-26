import type { ChiTieuBienChe, OChiTieu } from '@/types/quyMo'
import type { VienChuc } from '@/types/vienChuc'
import { nguonBienChe, nhomLoaiHinh, nhomViTri } from './nhomViTri'
import type { NhomViTri } from './nhomViTri'
import type { NhomChucDanh } from '@/types/danhMuc'

// Biên chế giao cho phòng, đơn vị sự nghiệp theo NĂM DƯƠNG LỊCH (trường học giao theo năm học, xem ChiTieuBienCheCard)

export const namHienTai = () => String(new Date().getFullYear())
export const bienCheGiao = (o?: OChiTieu) => (o?.nganSach ?? 0) + (o?.suNghiep ?? 0)
export const daGiao = (o?: OChiTieu) => !!o && [o.nganSach, o.suNghiep, o.hd235].some((v) => v != null)
export const chiTieuCua = (ds: ChiTieuBienChe[] | undefined, donViId: string, nam: string) =>
  (ds ?? []).find((c) => c.donViId === donViId && c.namHoc === nam)

export interface SoCoMat {
  lanhDao: number; chuyenMon: number; hoTro: number
  nganSach: number; suNghiep: number; chuaRoNguon: number
  bienChe: number; hopDong: number; tong: number
}

/** Ba nhóm VTVL của cơ quan, đơn vị sự nghiệp */
export const nhomCoQuan = (v: VienChuc, nhomCd?: NhomChucDanh): Extract<NhomViTri, 'CBQL' | 'NV_HO_TRO' | 'NV_PHUC_VU'> => {
  const n = nhomViTri(v, nhomCd)
  return n === 'CBQL' || n === 'NV_PHUC_VU' ? n : 'NV_HO_TRO'
}

export function demCoMat(ds: VienChuc[], nhomCd: Map<string, { nhom: NhomChucDanh }>): SoCoMat {
  const s: SoCoMat = { lanhDao: 0, chuyenMon: 0, hoTro: 0, nganSach: 0, suNghiep: 0, chuaRoNguon: 0, bienChe: 0, hopDong: 0, tong: ds.length }
  for (const v of ds) {
    const n = nhomCoQuan(v, nhomCd.get(v.chucDanhId)?.nhom)
    if (n === 'CBQL') s.lanhDao++
    else if (n === 'NV_PHUC_VU') s.hoTro++
    else s.chuyenMon++
    if (nhomLoaiHinh(v.loaiLaoDong) !== 'BIEN_CHE') { s.hopDong++; continue }
    s.bienChe++
    const nguon = nguonBienChe(v)
    if (nguon === 'NGAN_SACH') s.nganSach++
    else if (nguon === 'SU_NGHIEP') s.suNghiep++
    else s.chuaRoNguon++
  }
  return s
}
