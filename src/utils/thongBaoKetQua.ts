import { moTaThanhTich } from '@/utils/nangTruocHan'
import { nghiHuuSauMoc, ghiChuNghiHuu } from '@/utils/nghiHuuTrongKy'
import type * as XLSX from 'xlsx'
import { xuatExcelA4, ganCotTinh, lamTronExcel } from './excelA4'
import type { TrangA4, O } from './excelA4'
import dayjs from 'dayjs'
import type { DeXuatLuong } from '@/types/deXuat'
import { TEN_BO_SUNG, duocGhiHoSo } from '@/types/deXuat'
import type { VienChuc } from '@/types/vienChuc'
import { CHUC_VU_LABELS } from '@/types/vienChuc'
import type { DonVi } from '@/types/donVi'
import type { ChucDanhNgheNghiep } from '@/types/danhMuc'
import type { HeSoLuong } from '@/types/luong'
import {
  type CapHocTB, type DongThongBao, type KyXet, type LoaiThongBaoKQ, type ThongBaoKetQua,
  LOAI_THONG_BAO_KQ, TEN_CAP_TB, khoangKy, tenKy,
} from '@/types/thongBao'
import { CONG_VIEC_LABELS, nhomCoBan } from './nhomViTri'
import { formatDate } from './helpers'
import { taiDocx, type VanBanWord } from './vanBanWord'

const LA_CAP = (l?: string): l is CapHocTB => l === 'MAM_NON' || l === 'TIEU_HOC' || l === 'THCS'

export const tenNganTruong = (ten: string) =>
  ten.replace(/^Trường\s+/i, '').replace(/^(Mầm non|Tiểu học|THCS|Trung học cơ sở)\s+/i, '').trim()

const tenCapNgan: Record<CapHocTB, string> = { MAM_NON: 'MN', TIEU_HOC: 'TH', THCS: 'THCS' }

/** Chỉ phiếu đã được Lãnh đạo Phòng VHXH phê duyệt (hồ sơ viên chức đã cập nhật) mới đưa vào thông báo */
const PHIEU_DUA_VAO: DeXuatLuong['trangThai'][] = ['DA_PHE_DUYET']

interface NguonDuLieu {
  deXuats: DeXuatLuong[]
  vienChucs: VienChuc[]
  donVis: DonVi[]
  chucDanhs: ChucDanhNgheNghiep[]
  heSoLuongs: HeSoLuong[]
  /** Các thông báo khác (kỳ khác) cùng loại - để không đưa trùng người đã có trong thông báo trước */
  thongBaoKhac: ThongBaoKetQua[]
}

/**
 * Ghi chú "UBND phường ra QĐ": chỉ cán bộ quản lý (Hiệu trưởng, Phó Hiệu trưởng) do UBND phường ra quyết định; các
 * viên chức khác (kể cả giáo viên hạng I) do Hiệu trưởng ra quyết định theo thẩm quyền (anh Hạ chốt 09/12/2026).
 */
export const GHI_CHU_UBND_QD = 'UBND phường ra QĐ'
/** Đặt lại phần "UBND phường ra QĐ" của ghi chú theo chức vụ, giữ nguyên phần ghi chú khác */
export function ghiChuTheoThamQuyen(ghiChu: string | undefined, laCBQL: boolean): string | undefined {
  const khac = (ghiChu ?? '').split(/;\s*/).map((x) => x.trim()).filter((x) => x && x !== GHI_CHU_UBND_QD)
  const ra = [...(laCBQL ? [GHI_CHU_UBND_QD] : []), ...khac].join('; ')
  return ra || undefined
}

const truMotNam = (d?: string) => (d ? dayjs(d).subtract(1, 'year').format('YYYY-MM-DD') : undefined)

/** Tổng hợp danh sách một loại thông báo trong một kỳ từ các phiếu đề xuất đã thẩm định */
export function tongHopDanhSach(loai: LoaiThongBaoKQ, nam: number, ky: KyXet, nguon: NguonDuLieu): DongThongBao[] {
  const { tu, den } = khoangKy(ky, nam)
  const daCo = new Set(nguon.thongBaoKhac.filter((t) => t.loai === loai).flatMap((t) => t.dong.map((d) => d.key)))
  const vcTheoId = new Map(nguon.vienChucs.map((v) => [v.id, v]))
  const dvTheoId = new Map(nguon.donVis.map((d) => [d.id, d]))
  const cdTheoId = new Map(nguon.chucDanhs.map((c) => [c.id, c]))
  const ra: DongThongBao[] = []

  for (const dx of nguon.deXuats) {
    if (!PHIEU_DUA_VAO.includes(dx.trangThai)) continue
    // Lần đầu: phiếu "Xếp phụ cấp thâm niên lần đầu" (phiếu nâng PCTN cũ có mức cũ 0% cũng tính là lần đầu)
    const dungLoai = loai === 'NANG_LUONG_TX' ? dx.loai === 'NANG_BAC'
      : loai === 'NANG_TRUOC_HAN' ? dx.loai === 'NANG_TRUOC_HAN'
      : loai === 'PCTN_LAN_DAU' ? dx.loai === 'PCTN_LAN_DAU' || dx.loai === 'PHU_CAP_THAM_NIEN'
      : dx.loai === 'PHU_CAP_THAM_NIEN'
    if (!dungLoai) continue
    // Nâng trước thời hạn: theo năm xét của hồ sơ (mốc hưởng mới có thể sang năm sau)
    const laTruocHan = loai === 'NANG_TRUOC_HAN'
    if (laTruocHan && (dx.namXet ?? Number(dx.ngayDeXuat?.slice(0, 4))) !== nam) continue
    const dv = dvTheoId.get(dx.donViId)
    if (!dv || !LA_CAP(dv.loai)) continue

    for (const ct of dx.chiTiet) {
      const key = `${dx.id}__${ct.vienChucId}`
      if (daCo.has(key) || !ct.ngayHieuLuc) continue
      // Người Phòng VHXH không đồng ý thì không đưa vào thông báo (hồ sơ lương cũng không cập nhật)
      if (!duocGhiHoSo(ct)) continue
      const lanDau = dx.loai === 'PCTN_LAN_DAU' || !(ct.pctnCu && ct.pctnCu > 0)
      if (loai === 'PCTN_LAN_DAU' && !lanDau) continue
      if (loai === 'PCTN_NANG' && lanDau) continue
      // Lần đầu có thể truy lĩnh từ trước (mốc hưởng cũ hơn kỳ); hai loại còn lại theo mốc hưởng trong kỳ
      const ngayXet = ct.lanDau?.quaTrinh.length ? ct.lanDau.quaTrinh[ct.lanDau.quaTrinh.length - 1].mocXet : ct.ngayHieuLuc
      if (!laTruocHan && ngayXet > den) continue
      if (!laTruocHan && loai !== 'PCTN_LAN_DAU' && ct.ngayHieuLuc < tu) continue

      const vc = vcTheoId.get(ct.vienChucId)
      const cd = cdTheoId.get(ct.chucDanhMoiId || ct.chucDanhCuId || vc?.chucDanhId || '')
      const nhom = vc ? nhomCoBan(vc, cd?.nhom) : 'GIAO_VIEN'
      const laCBQL = vc?.chucVu === 'HT' || vc?.chucVu === 'P.HT'
      const chucVu = vc?.chucVu && CHUC_VU_LABELS[vc.chucVu] && laCBQL
        ? CHUC_VU_LABELS[vc.chucVu]
        : nhom === 'NHAN_VIEN' ? (vc?.congViec ? CONG_VIEC_LABELS[vc.congViec] : 'Nhân viên') : 'Giáo viên'
      const hs = nguon.heSoLuongs.find((h) => h.vienChucId === ct.vienChucId && h.isActive)

      const dong: DongThongBao = {
        key, deXuatId: dx.id, deXuatMa: dx.ma, daPheDuyet: dx.trangThai === 'DA_PHE_DUYET',
        vienChucId: ct.vienChucId, donViId: dv.id, donViTen: dv.ten, donViNgan: tenNganTruong(dv.ten), cap: dv.loai as CapHocTB,
        hoTen: vc ? `${vc.ho} ${vc.ten}`.trim() : ct.vienChucId,
        ngaySinh: vc?.ngaySinh, chucVu, laCBQL, nhom,
        chucDanhTen: cd?.ten ?? '', maChucDanh: cd?.ma ?? '',
        // Chỉ Hiệu trưởng, Phó Hiệu trưởng do UBND phường ra quyết định; còn lại Hiệu trưởng ra quyết định
        ghiChu: laCBQL ? GHI_CHU_UBND_QD : undefined,
      }
      if (laTruocHan) {
        Object.assign(dong, {
          bacCu: ct.bacCu, heSoCu: ct.heSoCu, mocCu: ct.ngayHieuLucCu, ngayDenHan: ct.ngayDenHanCu,
          bacMoi: ct.bacMoi, heSoMoi: ct.heSoMoi, mocMoi: ct.ngayHieuLuc, soThangTruocHan: ct.soThangTruocHan,
          thanhTich: moTaThanhTich(ct, formatDate, '; '),
          ...(ct.boSungChiTieu ? { ghiChu: [dong.ghiChu, TEN_BO_SUNG[ct.boSungChiTieu]].filter(Boolean).join('; ') } : {}),
        })
      } else if (loai === 'NANG_LUONG_TX') {
        const vuotKhung = ct.tnvkMoi != null
        Object.assign(dong, {
          laVuotKhung: vuotKhung,
          bacCu: ct.bacCu, heSoCu: ct.heSoCu, tnvkCuPct: ct.tnvkCu || undefined,
          // Dòng vượt khung đã hưởng: mốc cũ là lần nâng vượt khung trước (cách 1 năm); lần đầu thì là mốc bậc cuối
          mocCu: vuotKhung && (ct.tnvkCu ?? 0) > 0 ? truMotNam(ct.ngayHieuLuc) : ct.ngayHieuLucCu,
          baoLuu: hs?.heSoBaoLuu || undefined,
          bacMoi: ct.bacMoi, heSoMoi: ct.heSoMoi, tnvkMoiPct: ct.tnvkMoi, mocMoi: ct.ngayHieuLuc,
        })
      } else if (ct.lanDau) {
        // Khai báo của kế toán trên phiếu xếp lần đầu (đã qua thẩm định, phê duyệt)
        const k = ct.lanDau
        const cuoi = k.quaTrinh[k.quaTrinh.length - 1]
        Object.assign(dong, {
          pctnCu: 0, pctnMoi: cuoi?.tyLe ?? ct.pctnMoi ?? 0, mocMoi: cuoi?.mocXet ?? ct.ngayHieuLuc,
          quaTrinh: k.quaTrinh,
          ngayTuyenDung: k.ngayTuyenDung ?? vc?.ngayVaoBienChe,
          trinhDo: k.trinhDo ?? vc?.trinhDoChuyenMon,
          ngayTotNghiep: k.ngayTotNghiep,
          thangBatDauBhxh: k.batDauBhxh ? `${k.batDauBhxh.slice(5, 7)}/${k.batDauBhxh.slice(0, 4)}` : undefined,
        })
        if (!dong.ghiChu && ct.ghiChu) dong.ghiChu = ct.ghiChu
      } else {
        Object.assign(dong, {
          pctnCu: ct.pctnCu ?? 0, pctnMoi: ct.pctnMoi ?? 0,
          mocCu: lanDau ? undefined : truMotNam(ct.ngayHieuLuc), mocMoi: ct.ngayHieuLuc,
          ngayTuyenDung: vc?.ngayVaoBienChe,
          trinhDo: vc?.trinhDoChuyenMon,
          thangBatDauBhxh: vc?.ngayVaoNganh ? dayjs(vc.ngayVaoNganh).format('MM/YYYY') : undefined,
        })
      }
      // Người nghỉ hưu sau mốc hưởng: vẫn nâng đúng mốc, ghi chú ngày nghỉ hưu
      if (vc && ct.ngayHieuLuc && nghiHuuSauMoc(vc, ct.ngayHieuLuc) && !(dong.ghiChu ?? '').includes('Nghỉ hưu từ')) dong.ghiChu = [dong.ghiChu, ghiChuNghiHuu(vc)].filter(Boolean).join('; ')
      ra.push(dong)
    }
  }
  return loai === 'NANG_TRUOC_HAN' ? ganThuTuTruong(ra, nguon.deXuats) : sapXepDong(ra)
}

/** Đánh số từng người theo vị trí trong phiếu của trường (trường có nhiều phiếu: phiếu lập trước đứng trước) rồi xếp lại */
function ganThuTuTruong(ds: DongThongBao[], deXuats: NguonDuLieu['deXuats']): DongThongBao[] {
  const can = new Set(ds.map((d) => d.deXuatId))
  const viTri = new Map<string, number>()
  deXuats.filter((dx) => can.has(dx.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .forEach((dx, p) => dx.chiTiet.forEach((ct, i) => viTri.set(`${dx.id}__${ct.vienChucId}`, p * 1000 + i + 1)))
  // Phiếu không đọc được (tài khoản trường không thấy phiếu trường khác) thì dùng số đã lưu trong thông báo
  return sapXepDong(ds.map((d) => ({ ...d, thuTu: viTri.get(d.key) ?? d.thuTu })))
}

/** Thông báo nâng trước thời hạn lập từ trước còn xếp theo tên: đưa về đúng thứ tự trường đã trình. Loại khác giữ nguyên */
export const theoThuTuTruong = (tb: ThongBaoKetQua, deXuats: NguonDuLieu['deXuats']): ThongBaoKetQua =>
  (tb.loai === 'NANG_TRUOC_HAN' ? { ...tb, dong: ganThuTuTruong(tb.dong, deXuats) } : tb)

/**
 * Theo cấp học → trường, trong trường:
 * - Nâng trước thời hạn: đúng thứ tự trường đưa lên (anh Hạ chốt 30/12/2026)
 * - Loại khác: CBQL trước (HT, Phó HT), giáo viên, nhân viên → tên
 */
export function sapXepDong(ds: DongThongBao[]): DongThongBao[] {
  const thuTuNhom = { CBQL: 0, GIAO_VIEN: 1, NHAN_VIEN: 2 }
  const ten = (h: string) => h.split(' ').at(-1) ?? h
  return [...ds].sort((a, b) =>
    TEN_CAP_TB[a.cap].thuTu - TEN_CAP_TB[b.cap].thuTu
    || a.donViNgan.localeCompare(b.donViNgan, 'vi', { numeric: true })
    || (a.thuTu ?? 1e9) - (b.thuTu ?? 1e9)
    || (a.laCBQL === b.laCBQL ? 0 : a.laCBQL ? -1 : 1)
    || (a.chucVu === 'Hiệu trưởng' ? -1 : b.chucVu === 'Hiệu trưởng' ? 1 : 0)
    || thuTuNhom[a.nhom] - thuTuNhom[b.nhom]
    || ten(a.hoTen).localeCompare(ten(b.hoTen), 'vi')
    || a.hoTen.localeCompare(b.hoTen, 'vi'))
}

export function demTheoNhom(ds: DongThongBao[]) {
  return {
    tong: ds.length,
    cbql: ds.filter((d) => d.laCBQL).length,
    gv: ds.filter((d) => !d.laCBQL && d.nhom !== 'NHAN_VIEN').length,
    nv: ds.filter((d) => !d.laCBQL && d.nhom === 'NHAN_VIEN').length,
  }
}

// Làm tròn 3 chữ số như Excel và bảng tổng hợp lương (toFixed làm 3,65 × 17% = 0,6205 thành 0,620 thay vì 0,621)
const hs = (n?: number) => (n == null ? '' : lamTronExcel(n, 3))
const pct = (n?: number) => (n ? `${n}%` : '')
const tnvkHs = (heSo?: number, p?: number) => (heSo && p ? lamTronExcel(heSo * p / 100, 3) : '')
const ngay = (d?: string) => (d ? formatDate(d) : '')
const soTb = (tb: ThongBaoKetQua) => tb.soThongBao || '....'
const ngayTbChu = (tb: ThongBaoKetQua) => (tb.ngayThongBao ? formatDate(tb.ngayThongBao) : '..../..../.....')

/** Tiêu đề và cột từng loại, đúng thứ tự của mẫu danh sách kèm thông báo */
function cauTrucBang(loai: LoaiThongBaoKQ, cap: CapHocTB): { tieuDe: (string | null)[][]; merges: XLSX.Range[]; dong: (d: DongThongBao, i: number) => (string | number)[]; dongPhu?: (d: DongThongBao) => (string | number)[][]; soCot: number } {
  const m = (r1: number, c1: number, r2: number, c2: number): XLSX.Range => ({ s: { r: r1, c: c1 }, e: { r: r2, c: c2 } })
  if (loai === 'NANG_LUONG_TX') {
    return {
      soCot: 21,
      tieuDe: [
        ['STT', 'Họ và tên', 'Ngày sinh', 'Chức vụ', TEN_CAP_TB[cap].cot, 'Lương đang hưởng', null, null, null, null, null, null, null, 'Nâng bậc lương năm ' , null, null, null, null, null, null, 'Ghi chú'],
        [null, null, null, null, null, 'Mã chức danh nghề nghiệp', 'Bậc', 'Hệ số lương', 'Phụ cấp thâm niên vượt khung', null, 'Tổng hệ số lương', 'Thời điểm tính nâng bậc lương hoặc phụ cấp TNVK', 'Hệ số chênh lệch bảo lưu', 'Bậc', 'Hệ số lương', 'Phụ cấp thâm niên vượt khung', null, 'Tổng hệ số lương', 'Hệ số chênh lệch bảo lưu', 'Thời gian hưởng và mốc tính nâng bậc lương hoặc phụ cấp TNVK', null],
        [null, null, null, null, null, null, null, null, '%', 'Hệ số', null, null, null, null, null, '%', 'Hệ số', null, null, null, null],
        ['A', 'B', 'C', 'D', 'E', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16'],
      ],
      merges: [m(0, 0, 2, 0), m(0, 1, 2, 1), m(0, 2, 2, 2), m(0, 3, 2, 3), m(0, 4, 2, 4), m(0, 5, 0, 12), m(0, 13, 0, 19), m(0, 20, 2, 20),
        m(1, 5, 2, 5), m(1, 6, 2, 6), m(1, 7, 2, 7), m(1, 8, 1, 9), m(1, 10, 2, 10), m(1, 11, 2, 11), m(1, 12, 2, 12),
        m(1, 13, 2, 13), m(1, 14, 2, 14), m(1, 15, 1, 16), m(1, 17, 2, 17), m(1, 18, 2, 18), m(1, 19, 2, 19)],
      dong: (d, i) => {
        const tnCu = tnvkHs(d.heSoCu, d.tnvkCuPct)
        const tnMoi = tnvkHs(d.heSoMoi, d.tnvkMoiPct)
        return [i + 1, d.hoTen, ngay(d.ngaySinh), d.chucVu, d.donViNgan, d.maChucDanh, d.bacCu ?? '', hs(d.heSoCu), pct(d.tnvkCuPct), tnCu,
          hs((d.heSoCu ?? 0) + (Number(tnCu) || 0)), ngay(d.mocCu), d.baoLuu ? hs(d.baoLuu) : '',
          d.bacMoi ?? '', hs(d.heSoMoi), pct(d.tnvkMoiPct), tnMoi, hs((d.heSoMoi ?? 0) + (Number(tnMoi) || 0)), d.baoLuu ? hs(d.baoLuu) : '',
          ngay(d.mocMoi), d.ghiChu ?? '']
      },
    }
  }
  if (loai === 'NANG_TRUOC_HAN') {
    return {
      soCot: 15,
      tieuDe: [
        ['STT', 'Họ và tên', 'Ngày sinh', 'Chức vụ', TEN_CAP_TB[cap].cot, 'Lương đang hưởng', null, null, null, 'Thành tích xuất sắc (hình thức khen thưởng, số, ngày quyết định)', 'Thời gian nâng trước (tháng)', 'Nâng bậc lương trước thời hạn', null, null, 'Ghi chú'],
        [null, null, null, null, null, 'Mã chức danh nghề nghiệp', 'Bậc', 'Hệ số lương', 'Thời điểm tính nâng bậc lương', null, null, 'Bậc', 'Hệ số lương', 'Thời điểm hưởng', null],
        ['A', 'B', 'C', 'D', 'E', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      ],
      merges: [m(0, 0, 1, 0), m(0, 1, 1, 1), m(0, 2, 1, 2), m(0, 3, 1, 3), m(0, 4, 1, 4), m(0, 5, 0, 8), m(0, 9, 1, 9), m(0, 10, 1, 10), m(0, 11, 0, 13), m(0, 14, 1, 14)],
      dong: (d, i) => [i + 1, d.hoTen, ngay(d.ngaySinh), d.chucVu, d.donViNgan, d.maChucDanh, d.bacCu ?? '', hs(d.heSoCu), ngay(d.mocCu),
        d.thanhTich ?? '', d.soThangTruocHan ?? '', d.bacMoi ?? '', hs(d.heSoMoi), ngay(d.mocMoi), d.ghiChu ?? ''],
    }
  }
  if (loai === 'PCTN_LAN_DAU') {
    return {
      soCot: 14,
      tieuDe: [
        ['TT', 'Họ và tên', 'Ngày, tháng, năm sinh', 'Chức danh, đơn vị công tác', 'Ngày, tháng, năm tuyển dụng là viên chức', 'Trình độ chuyên môn', null, 'Tháng năm bắt đầu tham gia giảng dạy, giáo dục có đóng BHXH bắt buộc', 'Xếp phụ cấp thâm niên nhà giáo', null, null, null, null, 'Ghi chú'],
        [null, null, null, null, null, 'Trình độ', 'Ngày, tháng, năm tốt nghiệp', null, 'Chức danh nghề nghiệp', 'Mã số', 'Tỷ lệ % phụ cấp nhà giáo được hưởng', 'Mốc xét nâng thâm niên lần sau', 'Thời gian hưởng', null],
      ],
      merges: [m(0, 0, 1, 0), m(0, 1, 1, 1), m(0, 2, 1, 2), m(0, 3, 1, 3), m(0, 4, 1, 4), m(0, 5, 0, 6), m(0, 7, 1, 7), m(0, 8, 0, 12), m(0, 13, 1, 13)],
      dong: (d, i) => {
        const q = d.quaTrinh?.[0]
        return [i + 1, d.hoTen, ngay(d.ngaySinh), `${d.chucVu} Trường ${tenCapNgan[d.cap]} ${d.donViNgan}`, ngay(d.ngayTuyenDung),
          d.trinhDo ?? '', ngay(d.ngayTotNghiep), d.thangBatDauBhxh ?? '', d.chucDanhTen, d.maChucDanh,
          pct(q?.tyLe ?? d.pctnMoi), ngay(q?.mocXet ?? d.mocMoi), ngay(q?.thoiGianHuong ?? d.mocMoi), d.ghiChu ?? '']
      },
      // Các mức truy lĩnh tiếp theo (6%, 7%…) mỗi mức một dòng, chỉ ghi ba cột tỷ lệ - mốc xét - thời gian hưởng
      dongPhu: (d) => (d.quaTrinh ?? []).slice(1).map((q) => ['', '', '', '', '', '', '', '', '', '', pct(q.tyLe), ngay(q.mocXet), ngay(q.thoiGianHuong), '']),
    }
  }
  return {
    soCot: 12,
    tieuDe: [
      ['TT', 'Họ và tên', 'Ngày, tháng, năm sinh', 'Chức vụ, chức danh', 'Đơn vị công tác', 'Phụ cấp thâm niên nhà giáo đang hưởng', null, null, null, 'Nâng phụ cấp thâm niên nhà giáo', null, 'Ghi chú'],
      [null, null, null, null, null, 'Chức danh nghề nghiệp', 'Mã', 'Tỷ lệ % PC đang hưởng', 'Thời điểm tính PC đang hưởng', 'Tỷ lệ % PC nâng (mới)', 'Thời điểm tính PC nâng (mới)', null],
    ],
    merges: [m(0, 0, 1, 0), m(0, 1, 1, 1), m(0, 2, 1, 2), m(0, 3, 1, 3), m(0, 4, 1, 4), m(0, 5, 0, 8), m(0, 9, 0, 10), m(0, 11, 1, 11)],
    dong: (d, i) => [i + 1, d.hoTen, ngay(d.ngaySinh), d.chucVu, `${tenCapNgan[d.cap]} ${d.donViNgan}`, d.chucDanhTen, d.maChucDanh,
      pct(d.pctnCu), ngay(d.mocCu), pct(d.pctnMoi), ngay(d.mocMoi), d.ghiChu ?? ''],
  }
}

const CAP_HOC: CapHocTB[] = ['MAM_NON', 'TIEU_HOC', 'THCS']
const TEN_SHEET: Record<CapHocTB, string> = { MAM_NON: 'Mầm non', TIEU_HOC: 'Tiểu học', THCS: 'THCS' }

const SO_LA_MA = ['I', 'II', 'III']

/** Một khối danh sách kèm thông báo (một trang tính Excel, một phần của bản PDF) */
export interface KhoiDanhSach {
  ten: string
  /** Dòng "- Các trường ... -" dưới tên danh sách */
  phamVi: string
  tieuDeDs: string
  soNguoi: number
  bang: ReturnType<typeof cauTrucBang>
  tieuDe: (string | null)[][]
  than: (string | number)[][]
  /** Dòng tổng số, dòng tổng hợp từng cấp nằm trong `than` (biểu chung) - ô chữ gộp suốt các cột */
  dongTongHop?: number[]
}

/**
 * Chia danh sách kèm thông báo thành khối: mỗi cấp học một khối; riêng phụ cấp thâm niên nhà giáo lần đầu (ít người)
 * gộp các cấp vào một khối để đính kèm thông báo cho gọn. `chiCap` để trường chỉ lấy cấp của mình.
 */
export function khoiDanhSach(tb: ThongBaoKetQua, chiCap?: CapHocTB): KhoiDanhSach[] {
  const loaiInfo = LOAI_THONG_BAO_KQ[tb.loai]
  const tieuDeDs = tb.loai === 'PCTN_LAN_DAU' || tb.loai === 'NANG_TRUOC_HAN' ? `${loaiInfo.tieuDeDs} - Năm ${tb.nam}` : `${loaiInfo.tieuDeDs} ${tenKy(tb.ky, tb.nam)}`
  const capCo = CAP_HOC.filter((c) => (!chiCap || c === chiCap) && tb.dong.some((d) => d.cap === c))
  // Nâng trước thời hạn (anh Hạ chốt 30/12/2026): một biểu chung cho cả phường; dòng tổng số đứng đầu, mỗi cấp học một dòng
  // tổng hợp đứng trên người của cấp. Số thứ tự chạy suốt biểu; trường tải riêng cấp mình vẫn giữ đúng số thứ tự của biểu chung
  if (tb.loai === 'NANG_TRUOC_HAN' && capCo.length) {
    const bang = cauTrucBang(tb.loai, capCo[0])
    const tieuDe = bang.tieuDe.map((r) => r.map((c) => (c === TEN_CAP_TB[capCo[0]].cot ? 'Trường' : c)))
    const chung = sapXepDong(tb.dong)
    const stt = new Map(chung.map((d, i) => [d.key, i]))
    const dongTong = (so: string, ten: string, ds: DongThongBao[]) => {
      const n = demTheoNhom(ds)
      const coCau = [n.cbql && `${n.cbql} cán bộ quản lý`, n.gv && `${n.gv} giáo viên`, n.nv && `${n.nv} nhân viên`].filter(Boolean).join(', ')
      return [so, `${ten}: ${String(n.tong).padStart(2, '0')} người (${coCau})`, ...Array<string>(bang.soCot - 2).fill('')]
    }
    const trong = chung.filter((d) => capCo.includes(d.cap))
    const than: (string | number)[][] = []
    const dongTongHop: number[] = []
    if (capCo.length > 1) { dongTongHop.push(than.length); than.push(dongTong('', 'Tổng số', trong)) }
    capCo.forEach((cap, i) => {
      const ds = trong.filter((d) => d.cap === cap)
      dongTongHop.push(than.length)
      than.push(dongTong(capCo.length > 1 ? SO_LA_MA[i] : '', TEN_CAP_TB[cap].danhSach, ds))
      ds.forEach((d) => than.push(bang.dong(d, stt.get(d.key) ?? 0)))
    })
    const phamVi = capCo.length === 1 ? TEN_CAP_TB[capCo[0]].danhSach : `Các trường ${capCo.map((c) => TEN_CAP_TB[c].danhSach.replace('Các trường ', '')).join(', ')}`
    return [{ ten: 'Danh sách', phamVi, tieuDeDs, soNguoi: trong.length, bang, tieuDe, than, dongTongHop }]
  }
  const nhom: { ten: string; phamVi: string; cap: CapHocTB; ds: DongThongBao[] }[] = tb.loai === 'PCTN_LAN_DAU' && capCo.length > 1
    ? [{ ten: 'Danh sách', phamVi: 'Các trường mầm non, tiểu học, THCS', cap: capCo[0], ds: tb.dong.filter((d) => capCo.includes(d.cap)) }]
    : capCo.map((cap) => ({ ten: TEN_SHEET[cap], phamVi: TEN_CAP_TB[cap].danhSach, cap, ds: tb.dong.filter((d) => d.cap === cap) }))
  return nhom.map(({ ten, phamVi, cap, ds }) => {
    const bang = cauTrucBang(tb.loai, cap)
    const tieuDe = bang.tieuDe.map((r) => r.map((c) => (c === 'Nâng bậc lương năm ' ? `Nâng bậc lương năm ${tb.nam}` : c === 'Nâng phụ cấp thâm niên nhà giáo' ? `Nâng phụ cấp thâm niên nhà giáo ${tenKy(tb.ky, tb.nam).replace('6 tháng ', '')}` : c)))
    const than = ds.flatMap((d, i) => [bang.dong(d, i), ...(bang.dongPhu?.(d) ?? [])])
    return { ten, phamVi, tieuDeDs, soNguoi: ds.length, bang, tieuDe, than }
  })
}

/** Cột hệ số trong danh sách: luôn hiện ít nhất 2 số lẻ (3 → 3,00) */
export const COT_HE_SO: Record<LoaiThongBaoKQ, number[]> = {
  NANG_LUONG_TX: [7, 9, 10, 12, 14, 16, 17, 18],
  NANG_TRUOC_HAN: [7, 12],
  PCTN_LAN_DAU: [],
  PCTN_NANG: [],
}

/** Dòng "(Kèm theo Thông báo số ...)" của danh sách */
export const dongKemTheoTb = (tb: ThongBaoKetQua) => `(Kèm theo Thông báo số ${soTb(tb)}/TB-UBND ngày ${ngayTbChu(tb)} của UBND phường Gia Viên)`
export const tenTepDanhSach = (tb: ThongBaoKetQua, chiCap?: CapHocTB) =>
  `DS-TB-${(tb.soThongBao || 'nhap').replace(/[\\/:*?"<>|]/g, '-')}-${LOAI_THONG_BAO_KQ[tb.loai].tenNgan.replace(/\s+/g, '-')}-${tb.ky}-${tb.nam}${chiCap ? `-${tenCapNgan[chiCap]}` : ''}`

/** Xuất danh sách kèm thông báo theo mẫu: mỗi khối (cấp học, hoặc gộp với PCTN lần đầu) một trang tính */
/** Các trang tính của danh sách kèm thông báo (chưa dựng file) */
export function trangDanhSachThongBao(tb: ThongBaoKetQua, chiCap?: CapHocTB): TrangA4[] {
  const trangs: TrangA4[] = []
  const khois = khoiDanhSach(tb, chiCap)
  for (const { ten, phamVi, tieuDeDs, soNguoi, bang, tieuDe, than, dongTongHop } of khois) {
    const dau: (string | number | null)[][] = [
      ['ỦY BAN NHÂN DÂN', null, null, null, null, 'DANH SÁCH'],
      ['PHƯỜNG GIA VIÊN', null, null, null, null, tieuDeDs],
      [null, null, null, null, null, `- ${phamVi} -`],
      [null, null, null, null, null, dongKemTheoTb(tb)],
      [],
    ]
    const aoa: O[][] = [...dau, ...tieuDe, ...than, ...(dongTongHop ? [] : [[], [`Tổng số: ${String(soNguoi).padStart(2, '0')} người`]])]
    const lech = dau.length
    const rTongHop = (dongTongHop ?? []).map((i) => lech + tieuDe.length + i)
    // Nâng lương thường xuyên: tỷ lệ TNVK lưu dạng số (Excel hiển thị 5%), PC TNVK hệ số = hệ số × tỷ lệ,
    // tổng hệ số lương = hệ số + PC TNVK - đều bằng công thức (cũ: cột 7-10, mới: cột 14-17)
    const dinhDangO: Record<string, string> = {}
    than.forEach((_, i) => { for (const c of COT_HE_SO[tb.loai]) dinhDangO[`${lech + tieuDe.length + i}:${c}`] = '0.00#' })
    if (tb.loai === 'NANG_LUONG_TX') {
      const dongDl = than.map((_, i) => lech + tieuDe.length + i)
      for (const r of dongDl) for (const c of [8, 15]) {
        const v = aoa[r][c]
        if (typeof v === 'string' && /^\d+(\.\d+)?%$/.test(v)) { aoa[r][c] = Number(v.slice(0, -1)) / 100; dinhDangO[`${r}:${c}`] = '0%' }
      }
      for (const [cHs, cPct, cTn, cTong] of [[7, 8, 9, 10], [14, 15, 16, 17]]) {
        ganCotTinh(aoa, cTn, dongDl, (o) => `ROUND(${o(cHs)}*${o(cPct)},3)`, (so) => lamTronExcel(so(cHs) * so(cPct), 3))
        ganCotTinh(aoa, cTong, dongDl, (o) => `ROUND(${o(cHs)}+${o(cTn)},3)`, (so) => lamTronExcel(so(cHs) + so(cTn), 3))
      }
    }
    const g = (r1: number, c1: number, r2: number, c2: number) => ({ r1, c1, r2, c2 })
    trangs.push({
      ten,
      dong: aoa,
      dinhDangO,
      gop: [
        ...bang.merges.map((r) => g(r.s.r + lech, r.s.c, r.e.r + lech, r.e.c)),
        ...[0, 1, 2, 3].map((r) => g(r, 5, r, bang.soCot - 1)),
        g(0, 0, 0, 3), g(1, 0, 1, 3),
        ...rTongHop.map((r) => g(r, 1, r, bang.soCot - 1)),
      ],
      nen: Object.fromEntries(rTongHop.map((r) => [r, 'FFF1F5F9'])),
      rongCot: tb.loai === 'NANG_TRUOC_HAN'
        ? [5, 24, 11, 12, 14, 11, 5.5, 7.5, 11.5, 36, 8, 5.5, 7.5, 11.5, 14]
        : Array.from({ length: bang.soCot }, (_, c) => (c === 1 ? 24 : c === 0 ? 5 : 11)),
      bang: [{ tu: lech, den: lech + tieuDe.length + than.length - 1, soDongTieuDe: tieuDe.length, soCot: bang.soCot }],
      tieuDe: [0, 1, 2],
      giua: [3],
      nghieng: [3],
      dam: dongTongHop ? rTongHop : [aoa.length - 1],
      cotGiua: tb.loai === 'NANG_TRUOC_HAN' ? [0, 2, 5, 6, 7, 8, 10, 11, 12, 13] : [0, 2],
      huong: 'ngang',
    })
  }
  if (!khois.length) trangs.push({ ten: 'Danh sách', dong: [['Không có viên chức trong danh sách']] })
  return trangs
}

export function xuatExcelThongBao(tb: ThongBaoKetQua, chiCap?: CapHocTB) {
  return xuatExcelA4(tenTepDanhSach(tb, chiCap), trangDanhSachThongBao(tb, chiCap))
}

// Căn cứ dùng chung cho thông báo kết quả và quyết định CBQL, trích theo quyết định chốt QĐ 3027/QĐ-UBND ngày 11/12/2026:
// luật ghi tên và ngày thông qua, không ghi số hiệu
export const CAN_CU_CHUNG = [
  'Căn cứ Luật Tổ chức chính quyền địa phương ngày 16/06/2025;',
  'Căn cứ Luật Viên chức ngày 10/12/2025;',
]
export const CAN_CU_ND_204 = 'Căn cứ Nghị định số 204/2004/NĐ-CP ngày 14/12/2004 của Chính phủ về chế độ tiền lương đối với cán bộ, công chức, viên chức và lực lượng vũ trang, được sửa đổi, bổ sung bởi Nghị định số 07/2026/NĐ-CP ngày 10/01/2026 của Chính phủ;'
export const CAN_CU_LUONG = [
  CAN_CU_ND_204,
  'Căn cứ Thông tư số 08/2013/TT-BNV ngày 31/7/2013 của Bộ Nội vụ hướng dẫn thực hiện chế độ nâng bậc lương thường xuyên và nâng bậc lương trước thời hạn đối với cán bộ, công chức, viên chức và người lao động, được sửa đổi, bổ sung bởi Thông tư số 03/2021/TT-BNV ngày 29/6/2021 của Bộ Nội vụ;',
]
// Tuyển dụng, sử dụng, quản lý viên chức (thay NĐ 115/2020, 85/2023), hiệu lực 01/7/2026
export const CAN_CU_ND_259 = 'Căn cứ Nghị định số 259/2026/NĐ-CP ngày 30/6/2026 của Chính phủ quy định về tuyển dụng, sử dụng và quản lý viên chức;'
export const CAN_CU_VUOT_KHUNG = [
  CAN_CU_ND_204,
  'Căn cứ Thông tư số 04/2005/TT-BNV ngày 05/01/2005 của Bộ Nội vụ hướng dẫn thực hiện chế độ phụ cấp thâm niên vượt khung đối với cán bộ, công chức, viên chức, được sửa đổi, bổ sung bởi Thông tư số 03/2021/TT-BNV ngày 29/6/2021 của Bộ Nội vụ;',
]
export const CAN_CU_PCTN = 'Căn cứ Nghị định số 77/2021/NĐ-CP ngày 01/8/2021 của Chính phủ quy định chế độ phụ cấp thâm niên nhà giáo;'
// Quy định nâng bậc lương trước thời hạn của phường: QĐ 1720/QĐ-UBND ngày 25/11/2025, được QĐ 3112/QĐ-UBND ngày 22/12/2026 sửa đổi, bổ sung.
// Văn bản ghi ngày trước 22/12/2026 chỉ dẫn QĐ 1720 cho đúng thời điểm.
const CAN_CU_TTH_CU = 'Căn cứ Quyết định số 1720/QĐ-UBND ngày 25/11/2025 của UBND phường Gia Viên ban hành Quy định nâng bậc lương trước thời hạn đối với cán bộ, công chức, viên chức và người lao động lập thành tích xuất sắc trong thực hiện nhiệm vụ;'
const CAN_CU_TTH_MOI = CAN_CU_TTH_CU.replace(/;$/, ', được sửa đổi, bổ sung bởi Quyết định số 3112/QĐ-UBND ngày 22/12/2026 của UBND phường Gia Viên;')
export const canCuTth = (ngay?: string) => ((ngay || new Date().toISOString().slice(0, 10)) >= '2026-12-22' ? CAN_CU_TTH_MOI : CAN_CU_TTH_CU)
// Phân cấp quản lý viên chức của UBND thành phố: QĐ 101/2026/QĐ-UBND ngày 23/11/2026 (hiệu lực 01/12/2026) thay QĐ 62/2022
// và QĐ 36/2024. Thông báo ban hành trước 01/12/2026 giữ căn cứ cũ cho đúng thời điểm.
const CAN_CU_QD_HP_CU = 'Căn cứ Quyết định số 62/2022/QĐ-UBND ngày 02/11/2022 của Uỷ ban nhân dân thành phố Hải Phòng về việc ban hành quy định một số nội dung về quản lý tổ chức bộ máy, quản lý viên chức và lao động hợp đồng trong các đơn vị sự nghiệp công lập thuộc thành phố Hải Phòng, Quyết định số 36/2024/QĐ-UBND ngày 31/10/2024 của Uỷ ban nhân dân thành phố Hải Phòng sửa đổi, bổ sung một số điều của Quy định ban hành kèm theo Quyết định số 62/2022/QĐ-UBND;'
const CAN_CU_QD_HP_MOI = 'Căn cứ Quyết định số 101/2026/QĐ-UBND ngày 23/11/2026 của Ủy ban nhân dân thành phố Hải Phòng phân cấp một số nội dung về quản lý viên chức trong các cơ quan, đơn vị sự nghiệp công lập thuộc thành phố Hải Phòng;'
export const canCuQdHp = (ngay?: string) => ((ngay || new Date().toISOString().slice(0, 10)) >= '2026-12-01' ? CAN_CU_QD_HP_MOI : CAN_CU_QD_HP_CU)

/**
 * Căn cứ thực hiện của thông báo, cùng bộ căn cứ với quyết định CBQL (QĐ 3027/QĐ-UBND): luật, NĐ 259/2026 (từ 01/7/2026),
 * văn bản theo việc (NĐ 77/2021 cho PCTN; NĐ 204/2004, TT 08/2013 cho nâng lương, thêm TT 04/2005 khi có người hưởng
 * thâm niên vượt khung, thêm quy định của phường cho nâng trước hạn, xem canCuTth), phân cấp của thành phố theo ngày thông báo
 */
export function canCuThongBao(tb: ThongBaoKetQua): string[] {
  const ngay = tb.ngayThongBao || new Date().toISOString().slice(0, 10)
  const theoLoai = tb.loai === 'PCTN_LAN_DAU' || tb.loai === 'PCTN_NANG' ? [CAN_CU_PCTN]
    : tb.loai === 'NANG_TRUOC_HAN' ? [...CAN_CU_LUONG, canCuTth(ngay)]
      : tb.dong.some((d) => d.laVuotKhung) ? [...CAN_CU_LUONG, CAN_CU_VUOT_KHUNG[1]] : CAN_CU_LUONG
  return [...CAN_CU_CHUNG, ...(ngay >= '2026-07-01' ? [CAN_CU_ND_259] : []), ...theoLoai, canCuQdHp(ngay)]
}

/** Nội dung thông báo theo mẫu, điền sẵn số liệu - các đoạn văn trả về để vừa xem trước vừa xuất Word */
export function noiDungThongBao(tb: ThongBaoKetQua): { tieuDe: string; canCu: string[]; doan: string[] } {
  const d = demTheoNhom(tb.dong)
  const ky = tenKy(tb.ky, tb.nam)
  if (tb.loai === 'NANG_LUONG_TX') {
    return {
      tieuDe: `Viên chức đủ điều kiện nâng bậc lương thường xuyên ${ky}`,
      canCu: canCuThongBao(tb),
      doan: [
        `Xét đề nghị của Hiệu trưởng các trường học công lập, sau khi xem xét hồ sơ và đối chiếu với quy định; UBND phường Gia Viên thông báo viên chức đủ điều kiện nâng bậc lương thường xuyên ${ky}, cụ thể như sau:`,
        `Số viên chức đủ điều kiện nâng bậc lương thường xuyên ${ky} là ${d.tong} người (Trong đó: Cán bộ quản lý: ${d.cbql} người, Giáo viên: ${d.gv} người, Nhân viên: ${d.nv} người).`,
        '(Có danh sách kèm theo Thông báo này)',
        'Căn cứ Thông báo này, UBND phường yêu cầu:',
        '1. Hiệu trưởng các trường học công lập ban hành Quyết định nâng bậc lương thường xuyên đối với viên chức theo thẩm quyền và gửi Quyết định về UBND phường (qua Phòng Văn hóa - Xã hội) để tổng hợp, theo dõi.',
        '2. Phòng Văn hóa - Xã hội phường tham mưu, giúp Chủ tịch UBND phường ban hành Quyết định nâng bậc lương thường xuyên đối với viên chức quản lý theo thẩm quyền.',
        'UBND phường thông báo để các đơn vị, cá nhân biết, thực hiện./.',
      ],
    }
  }
  if (tb.loai === 'NANG_TRUOC_HAN') {
    return {
      tieuDe: `Viên chức được nâng bậc lương trước thời hạn do lập thành tích xuất sắc trong thực hiện nhiệm vụ năm ${tb.nam}`,
      canCu: canCuThongBao(tb),
      doan: [
        `Xét Tờ trình, Biên bản họp Hội đồng xét nâng bậc lương trước thời hạn của các trường mầm non, tiểu học, THCS thuộc phường và kết quả thẩm định hồ sơ của Phòng Văn hóa - Xã hội; UBND phường Gia Viên thông báo viên chức được nâng bậc lương trước thời hạn do lập thành tích xuất sắc trong thực hiện nhiệm vụ năm ${tb.nam}, cụ thể như sau:`,
        `Số viên chức được nâng bậc lương trước thời hạn năm ${tb.nam} là ${d.tong} người (Trong đó: Cán bộ quản lý: ${d.cbql} người, Giáo viên: ${d.gv} người, Nhân viên: ${d.nv} người).`,
        '(Có danh sách kèm theo Thông báo này)',
        'Căn cứ Thông báo này, UBND phường yêu cầu:',
        '1. Hiệu trưởng các trường học công lập ban hành Quyết định nâng bậc lương trước thời hạn đối với viên chức theo thẩm quyền và gửi Quyết định về UBND phường (qua Phòng Văn hóa - Xã hội) để tổng hợp, theo dõi.',
        '2. Phòng Văn hóa - Xã hội phường tham mưu, giúp Chủ tịch UBND phường ban hành Quyết định nâng bậc lương trước thời hạn đối với viên chức quản lý theo thẩm quyền.',
        'UBND phường thông báo để các đơn vị, cá nhân biết, thực hiện./.',
      ],
    }
  }
  if (tb.loai === 'PCTN_LAN_DAU') {
    return {
      tieuDe: `Về việc thực hiện chế độ phụ cấp thâm niên nhà giáo lần đầu năm ${tb.nam}`,
      canCu: canCuThongBao(tb),
      doan: [
        `Xét đề nghị của Hiệu trưởng các trường mầm non, tiểu học, THCS thuộc phường về việc thực hiện chế độ phụ cấp thâm niên nhà giáo lần đầu đối với viên chức giáo viên và kết quả thẩm định hồ sơ của Phòng Văn hóa - Xã hội; UBND phường Gia Viên thông báo ${d.tong} viên chức giáo viên đủ điều kiện hưởng phụ cấp thâm niên nhà giáo lần đầu năm ${tb.nam} (có danh sách kèm theo).`,
        'Căn cứ Thông báo này, Hiệu trưởng các trường mầm non, tiểu học, THCS thuộc phường ban hành quyết định thực hiện chế độ phụ cấp thâm niên nhà giáo lần đầu đối với viên chức giáo viên theo thẩm quyền và gửi 01 bản quyết định về UBND phường (qua Phòng Văn hóa - Xã hội) để tổng hợp, theo dõi./.',
      ],
    }
  }
  return {
    tieuDe: `Viên chức đủ điều kiện nâng phụ cấp thâm niên nhà giáo ${ky.replace('6 tháng', '06 tháng')}`,
    canCu: canCuThongBao(tb),
    doan: [
      `Xét đề nghị của Hiệu trưởng các trường mầm non, tiểu học, THCS thuộc phường và kết quả thẩm định hồ sơ của Phòng Văn hóa - Xã hội; UBND phường Gia Viên thông báo viên chức đủ điều kiện nâng phụ cấp thâm niên nhà giáo ${ky.replace('6 tháng', '06 tháng')}, cụ thể như sau:`,
      `Số viên chức đủ điều kiện nâng phụ cấp thâm niên nhà giáo ${ky.replace('6 tháng', '06 tháng')}: ${d.tong} người (Trong đó: Cán bộ quản lý: ${d.cbql} người, giáo viên: ${d.gv} người).`,
      '(có danh sách cụ thể kèm theo).',
      'Căn cứ Thông báo này, UBND phường yêu cầu:',
      '1. Hiệu trưởng các trường học công lập ban hành Quyết định nâng phụ cấp thâm niên nhà giáo đối với viên chức theo thẩm quyền và gửi Quyết định về UBND phường (qua Phòng Văn hóa - Xã hội) để tổng hợp, theo dõi.',
      '2. Phòng Văn hóa - Xã hội phường tham mưu, giúp Chủ tịch UBND phường ban hành Quyết định nâng phụ cấp thâm niên nhà giáo đối với viên chức quản lý theo thẩm quyền.',
      'UBND phường thông báo để các đơn vị, cá nhân có liên quan biết, thực hiện./.',
    ],
  }
}

/** Đoạn "(Có danh sách kèm theo...)" trình bày căn giữa, nghiêng như mẫu */
const laDongKemTheo = (t: string) => /^\(.*\)\.?$/.test(t.trim())

/** Tải thông báo dạng Word (.docx) đúng thể thức NĐ 30/2020/NĐ-CP theo mẫu của Phòng VHXH - mở bằng Word để chỉnh, ký số */
export function taiWordThongBao(tb: ThongBaoKetQua) {
  const { vb, tenFile } = vanBanThongBao(tb)
  taiDocx(vb, tenFile)
}

/** Văn bản thông báo và tên tệp .docx (chưa tải) - dùng lại khi gói hồ sơ */
export function vanBanThongBao(tb: ThongBaoKetQua): { vb: VanBanWord; tenFile: string } {
  const nd = noiDungThongBao(tb)
  const ngayTb = tb.ngayThongBao ? dayjs(tb.ngayThongBao) : undefined
  const vb: VanBanWord = {
    coQuan: ['ỦY BAN NHÂN DÂN', 'PHƯỜNG GIA VIÊN'],
    so: `Số: ${soTb(tb)}/TB-UBND`,
    ngay: ngayTb ? `Gia Viên, ngày ${ngayTb.format('DD')} tháng ${ngayTb.format('MM')} năm ${ngayTb.year()}` : 'Gia Viên, ngày ..... tháng ..... năm .........',
    tenLoai: 'THÔNG BÁO',
    trichYeu: nd.tieuDe,
    // Trình bày theo quyết định chốt QĐ 3027/QĐ-UBND: căn cứ in nghiêng, dòng đơn, lề trên 1,25 cm, ngày tháng và người ký cỡ 14
    // Đoạn cuối giữ cùng trang với phần chữ ký (thông báo nâng lương nhiều căn cứ sang trang 2 thì chữ ký không đứng một mình)
    doan: [
      ...nd.canCu.map((t) => ({ text: t, nghieng: true })),
      ...nd.doan.map((t, i) => (laDongKemTheo(t) ? { text: t, giua: true, nghieng: true } : { text: t, giuVoiSau: i === nd.doan.length - 1 })),
    ],
    noiNhan: ['- CT, các PCT UBND phường;', '- Các phòng: VHXH, KT;', '- Các trường học công lập;', '- Lưu: VT.'],
    ky: ['TM. ỦY BAN NHÂN DÂN', 'CHỦ TỊCH'],
    nguoiKy: tb.nguoiKy || '',
    gianDong: 1,
    leTren: 1.25,
    coNgayKy: 14,
  }
  return { vb, tenFile: `TB-${(tb.soThongBao || 'nhap').replace(/[\\/:*?"<>|]/g, '-')}-${LOAI_THONG_BAO_KQ[tb.loai].tenNgan.replace(/\s+/g, '-')}-${tb.ky}-${tb.nam}.docx` }
}
