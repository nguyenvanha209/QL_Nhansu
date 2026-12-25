// Nâng bậc lương trước thời hạn do lập thành tích xuất sắc trong thực hiện nhiệm vụ
// Căn cứ: khoản 1 Điều 3 Thông tư 08/2013/TT-BNV, sửa đổi bởi Thông tư 03/2021/TT-BNV.
//  - Chưa xếp bậc cuối; tính đến 31/12 năm xét còn thiếu từ 12 tháng trở xuống để nâng bậc thường xuyên
//  - Nâng một bậc trước thời hạn 12, 9 hoặc 6 tháng theo cấp độ thành tích cao nhất (Điều 3 Quy định kèm QĐ 1720/QĐ-UBND ngày 25/11/2025)
//  - Cán bộ quản lý: thêm điều kiện thành tích tập thể (khoản 4 Điều 3)
//  - Tỷ lệ không quá 10% tổng số người trong danh sách trả lương; cứ 10 người 1 suất, dư dưới 10 không tính
//  - Thành tích theo quyết định công nhận trong 6 năm gần nhất (chức danh yêu cầu cao đẳng trở lên) hoặc
//    4 năm gần nhất (trung cấp trở xuống), tính đến 31/12 năm xét
//  - Không thực hiện hai lần liên tiếp nâng bậc lương trước thời hạn do thành tích xuất sắc
import dayjs from 'dayjs'
import type { LanNangTruocHan, VienChuc } from '@/types/vienChuc'
import { duocTinhSoLieu, laLanhDaoQuanLy, nhanLuongTheoTien } from '@/types/vienChuc'
import type { HeSoLuong } from '@/types/luong'
import type { BacLuong, ChucDanhNgheNghiep } from '@/types/danhMuc'
import type { ChiTietDeXuat, MucNangTruocHan, ThanhTichTapThe } from '@/types/deXuat'
import { mucTheoQuyDinh } from '@/types/deXuat'

export const SO_THANG_TOI_DA = 12
/** Thời gian giữ bậc ngắn nhất để nâng bậc thường xuyên (loại B, C: 24 tháng; loại A: 36 tháng) */
export const THANG_NANG_TX_TOI_THIEU = 24

/** Danh sách trả lương của trường (căn cứ tỷ lệ 10%): người đang công tác xếp lương theo hệ số */
export function danhSachTraLuong(vienChucs: VienChuc[], heSoLuongs: HeSoLuong[], donViId: string): VienChuc[] {
  const coHeSo = new Set(heSoLuongs.filter((h) => h.isActive && h.heSo > 0).map((h) => h.vienChucId))
  return vienChucs.filter((v) => v.donViId === donViId && duocTinhSoLieu(v) && !nhanLuongTheoTien(v) && coHeSo.has(v.id))
}

/**
 * Số liệu kỳ xét của đơn vị: người trong danh sách trả lương, chưa bậc cuối, đến hạn nâng bậc thường xuyên trong kỳ xét;
 * trong đó người có bậc đang hưởng do nâng trước thời hạn (đã được nâng trong kỳ, không xét lần nữa)
 */
export function soLieuKyXet(vienChucs: VienChuc[], heSoLuongs: HeSoLuong[], bacLuongs: BacLuong[], donViId: string, nam: number): { tong: number; daNang: number; theoNam: Record<number, number> } {
  let tong = 0
  let daNang = 0
  const theoNam: Record<number, number> = {}
  for (const vc of danhSachTraLuong(vienChucs, heSoLuongs, donViId)) {
    const hs = heSoDangHuong(vc, heSoLuongs)
    if (!hs || !trongDienXet(hs.ngayNangLuongTiepTheo, nam) || !bacKeTiep(bacLuongs.filter((b) => b.chucDanhId === hs.chucDanhId), hs.bac)) continue
    tong++
    const lan = lanLienTiep(vc, hs)
    if (!lan) continue
    daNang++
    // Năm của lần nâng (thường 2 năm gần nhất; trường hợp hưởng bậc từ đầu năm sau thì rơi vào năm thứ ba); 0 = chỉ thấy trên bản lương
    const n = lan === 'BAN_LUONG' ? 0 : lan.nam
    theoNam[n] = (theoNam[n] ?? 0) + 1
  }
  return { tong, daNang, theoNam }
}

/** Số liệu kỳ xét báo cáo của đơn vị: số trường đã lưu trong hồ sơ, hồ sơ cũ chưa có thì phần mềm đếm lại; không có thành tích do trường nhập */
export function kyXetCuaHoSo(hs: { soTrongKyXet?: number; soDaNangTthTrongKy?: number; soKhongThanhTich?: number } | undefined, demLai: () => { tong: number; daNang: number }) {
  const dem = hs?.soTrongKyXet == null || hs.soDaNangTthTrongKy == null ? demLai() : undefined
  return { tong: hs?.soTrongKyXet ?? dem!.tong, daNang: hs?.soDaNangTthTrongKy ?? dem!.daNang, khong: hs?.soKhongThanhTich }
}

/** Số suất tối đa: cứ 10 người 1 suất, phần dư dưới 10 người không tính */
export const soSuatToiDa = (soNguoi: number) => Math.floor(soNguoi / 10)

/**
 * Số người được giao thêm ngoài chỉ tiêu 10% của các trường (điểm c khoản 1 Điều 3 TT 08/2013/TT-BNV, sửa đổi bởi khoản 6 Điều 1
 * TT 03/2021/TT-BNV; Điều 5 QĐ 1720/QĐ-UBND): chỉ tiêu mỗi đơn vị tính riêng (10 người được 01 người); UBND phường tổng hợp số người
 * dư dưới 10 của các đơn vị (kể cả đơn vị dưới 10 người) và số người được tăng thêm trong năm để giao thêm, cứ 10 người được 01 người.
 * Chỉ tiêu trong định mức trường không dùng hết KHÔNG chuyển cho trường khác, không cộng dồn sang năm sau (anh Hạ chốt 24/12/2026).
 */
export function soGiaoThem(truongs: { n: number; tangThem?: number }[]): { du: number; tangThem: number; soSuat: number } {
  const du = truongs.reduce((s, t) => s + (t.n % 10), 0)
  const tangThem = truongs.reduce((s, t) => s + (t.tangThem ?? 0), 0)
  return { du, tangThem, soSuat: Math.floor((du + tangThem) / 10) }
}

/**
 * Gợi ý người được giao thêm từ số dư chung. `ungVien` đã xếp theo thứ tự ưu tiên Điều 4 QĐ 1720 (toàn khối).
 * Xét lần lượt nhóm 12 tháng, 09 tháng, 06 tháng (Điều 4); trong mỗi nhóm chia theo lượt, mỗi lượt mỗi trường nhiều nhất 01 người
 * để số giao thêm không dồn vào một trường; trong lượt, đơn vị dưới 10 người trước (TT 08), rồi trường có số dư lớn hơn
 * (đóng góp nhiều hơn vào số dư chung). Người của mỗi trường lấy theo thứ tự nhà trường đã xếp (anh Hạ chốt 25/12/2026);
 * hai trường bằng nhau thì theo thứ tự ưu tiên Điều 4 của người đứng đầu mỗi trường.
 * `daGiao`: người đã ghi giao thêm, tính vào lượt của trường để gợi ý phần còn lại không dồn vào trường đã có người.
 */
export function phanBoGiaoThem<T extends { truongId: string; soThang?: number; thuTuTruong: number }>(ungVien: T[], truongs: { id: string; n: number }[], soSuat: number, daGiao: { truongId: string; soThang?: number }[] = []): T[] {
  const tt = new Map(truongs.map((t) => [t.id, t]))
  const ra: T[] = []
  const nhom = [12, 9, 6, 0]
  const cuaNhom = (u: { soThang?: number }) => (u.soThang && nhom.includes(u.soThang) ? u.soThang : 0)
  for (const st of nhom) {
    const hang = new Map<string, T[]>()
    ungVien.filter((u) => cuaNhom(u) === st).sort((a, b) => a.thuTuTruong - b.thuTuTruong).forEach((u) => hang.set(u.truongId, [...(hang.get(u.truongId) ?? []), u]))
    const luot = new Map<string, number>()
    daGiao.filter((u) => cuaNhom(u) === st).forEach((u) => luot.set(u.truongId, (luot.get(u.truongId) ?? 0) + 1))
    while (ra.length < soSuat) {
      const [chon] = [...hang.entries()].filter(([, q]) => q.length).sort(([a, qa], [b, qb]) => {
        const ta = tt.get(a)
        const tb = tt.get(b)
        const d10 = Number(!!tb && tb.n < 10) - Number(!!ta && ta.n < 10)
        return (luot.get(a) ?? 0) - (luot.get(b) ?? 0) || d10 || ((tb?.n ?? 0) % 10) - ((ta?.n ?? 0) % 10) || ungVien.indexOf(qa[0]) - ungVien.indexOf(qb[0])
      })
      if (!chon) break
      ra.push(chon[1].shift()!)
      luot.set(chon[0], (luot.get(chon[0]) ?? 0) + 1)
    }
  }
  return ra
}

export type ViTriChiTieu = 'TRONG' | 'VUOT' | 'BO_SUNG' | 'LOAI'
/**
 * Vị trí từng người so với chỉ tiêu của trường, theo thứ tự trường đề xuất. Người Phòng không đồng ý bị loại, người dự phòng
 * kế tiếp được đẩy lên; người Quản trị duyệt bổ sung không chiếm suất của trường.
 */
export function viTriChiTieu(chiTiet: ChiTietDeXuat[], toiDa: number): Map<string, ViTriChiTieu> {
  const ra = new Map<string, ViTriChiTieu>()
  let dung = 0
  for (const c of chiTiet) {
    if (c.thamDinh === 'KHONG_DONG_Y') ra.set(c.vienChucId, 'LOAI')
    else if (c.boSungChiTieu) ra.set(c.vienChucId, 'BO_SUNG')
    else if (dung < toiDa) { dung++; ra.set(c.vienChucId, 'TRONG') }
    else ra.set(c.vienChucId, 'VUOT')
  }
  return ra
}

/** Bản lương đang hưởng (ưu tiên bản hồ sơ đang trỏ tới) */
export function heSoDangHuong(vc: VienChuc, heSoLuongs: HeSoLuong[]): HeSoLuong | undefined {
  return heSoLuongs.find((h) => h.id === vc.heSoLuongHienTaiId && h.isActive && h.vienChucId === vc.id)
    ?? heSoLuongs.find((h) => h.vienChucId === vc.id && h.isActive)
}

/** Khoảng ngày đến hạn nâng bậc thường xuyên của người có thể xét trong năm: sau 31/12 năm xét đến hết 31/12 năm sau */
export const khoangDenHan = (nam: number) => ({ tu: `${nam}-12-31`, den: `${nam + 1}-12-31` })

/** Còn thiếu ≤ 12 tháng (tính đến 31/12 năm xét) để đủ điều kiện nâng bậc thường xuyên */
export function trongDienXet(ngayDenHan: string | undefined, nam: number): boolean {
  if (!ngayDenHan) return false
  const { tu, den } = khoangDenHan(nam)
  return ngayDenHan > tu && ngayDenHan <= den
}

/** Mốc hưởng bậc mới = ngày đến hạn - số tháng nâng trước */
export const mocMoiTruocHan = (ngayDenHan: string, soThang: number) =>
  dayjs(ngayDenHan).subtract(soThang, 'month').format('YYYY-MM-DD')

/** Thời gian thành tích được xét: 6 năm (chức danh cao đẳng trở lên - loại A) hoặc 4 năm (trung cấp trở xuống - loại B, C) */
export const soNamThanhTich = (bangLuong?: string) => (/^A/i.test((bangLuong ?? '').trim()) ? 6 : 4)

/** Bậc kế tiếp trong bảng lương của chức danh; null khi đã ở bậc cuối */
export function bacKeTiep(bangCua: BacLuong[], bacHienTai: number): BacLuong | null {
  const bang = [...bangCua].sort((a, b) => a.bac - b.bac)
  if (!bang.length || bacHienTai >= bang[bang.length - 1].bac) return null
  return bang.find((b) => b.bac === bacHienTai + 1) ?? null
}

/** Các lần đã nâng trước thời hạn, mới nhất trước */
export const cacLanDaNang = (vc?: Pick<VienChuc, 'nangTruocHans'>): LanNangTruocHan[] =>
  [...(vc?.nangTruocHans ?? [])].sort((a, b) => b.nam - a.nam || (b.ngayHuong ?? '').localeCompare(a.ngayHuong ?? ''))

/**
 * Căn cứ của lần nâng: "Thông báo số 229/TB-UBND ngày 11/12/2025 của UBND phường Gia Viên". Tên file nhập dạng
 * "TB 229-TB-UBND ngày 11-12-2025"; trước 01/7/2025 là UBND quận Ngô Quyền.
 */
export function canCuLanNang(l: LanNangTruocHan): string {
  if (l.soQd) return `Quyết định số ${l.soQd}${l.ngayQd ? ` ngày ${l.ngayQd.split('-').reverse().join('/')}` : ''}`
  const m = l.nguon?.match(/^TB\s+(\d+)-([A-Za-z-]+)\s+ngày\s+(\d{1,2})-(\d{1,2})-(\d{4})/)
  if (m) {
    const iso = `${m[5]}-${m[4].padStart(2, '0')}-${m[3].padStart(2, '0')}`
    return `Thông báo số ${m[1]}/${m[2]} ngày ${m[3].padStart(2, '0')}/${m[4].padStart(2, '0')}/${m[5]} của UBND ${iso < '2025-07-01' ? 'quận Ngô Quyền' : 'phường Gia Viên'}`
  }
  return l.nguon?.startsWith('Phiếu ') ? `p${l.nguon.slice(1)}` : ''
}
/** "Nâng trước 12 tháng theo Thông báo số ..." */
export function moTaLanNang(l: LanNangTruocHan): string {
  const c = canCuLanNang(l)
  return `Nâng trước ${l.soThang ?? '?'} tháng${c ? ` theo ${c}` : ''}`
}

/**
 * Bậc đang hưởng có phải do nâng trước thời hạn không (khi đó không được nâng trước thời hạn lần nữa - TT 03/2021).
 * Trả về lần nâng đó, hoặc 'BAN_LUONG' khi chính bản lương ghi lý do nâng trước hạn.
 */
export function lanLienTiep(vc: VienChuc | undefined, hs: HeSoLuong | undefined): LanNangTruocHan | 'BAN_LUONG' | undefined {
  if (!hs) return undefined
  const moc = (hs.ngayHieuLuc ?? '').slice(0, 7)
  const lan = cacLanDaNang(vc).find((l) => {
    // Trùng (hoặc sau) mốc bậc đang hưởng; mốc sau bậc đang hưởng nghĩa là hồ sơ lương chưa cập nhật lần nâng đó
    if (l.ngayHuong) {
      if (l.ngayHuong.slice(0, 7) >= moc) return true
      // Nâng thường xuyên cần ít nhất 24 tháng: mốc hiện tại (do xếp lại lương, đổi hạng) cách dưới 24 tháng thì chưa thể đã
      // có lần nâng thường xuyên → vẫn là hai lần liên tiếp (anh Hạ chốt 30/11/2026)
      if (dayjs(`${moc}-01`).diff(dayjs(`${l.ngayHuong.slice(0, 7)}-01`), 'month') < THANG_NANG_TX_TOI_THIEU) return true
      // Danh sách và hồ sơ lệch mốc ít tháng nhưng cùng bậc, cùng hệ số
      return l.bacMoi === hs.bac && l.heSoMoi != null && Math.abs(l.heSoMoi - hs.heSo) < 0.005
    }
    // Chỉ biết năm: nâng trước 6-12 tháng trong năm N cho mốc hưởng từ 01/N đến 06/N+1
    return moc >= `${l.nam}-01` && moc <= `${l.nam + 1}-06`
  })
  if (lan) return lan
  return hs.lyDo === 'NANG_TRUOC_HAN' ? 'BAN_LUONG' : undefined
}

/** So mã ngạch bỏ qua cách ghi dấu chấm, số 0 đầu nhóm: "V.07.3.28" = "V.07.03.28" = "V07.03.28" */
const cungNgach = (a?: string, b?: string) => {
  const nhom = (m?: string) => (m ?? '').toUpperCase().match(/\d+/g)?.map(Number).join('.') ?? ''
  return !!a && !!b && nhom(a) === nhom(b)
}

/**
 * Lần nâng trước thời hạn gần nhất mà sau đó KHÔNG thấy lần nâng bậc thường xuyên nào (VD đã đổi hạng, có mốc lương mới) -
 * có thể là hai lần liên tiếp. TT 03/2021 bỏ cụm "trong cùng ngạch hoặc cùng chức danh" nên đổi hạng không mặc nhiên được xét;
 * chỉ cảnh báo để Phòng VHXH xem. Trường hợp chắc chắn liên tiếp đã do lanLienTiep báo động.
 */
export function chuaThayNangThuongXuyen(vc: VienChuc | undefined, hs: HeSoLuong | undefined, luongCuaNguoi: HeSoLuong[], maNgach?: string): LanNangTruocHan | undefined {
  const lan = cacLanDaNang(vc)[0]
  if (!lan || !hs || lanLienTiep(vc, hs)) return undefined
  const sau = (lan.ngayHuong ?? `${lan.nam}-12-31`).slice(0, 7)
  // Có bản lương nâng bậc thường xuyên sau lần đó
  if (luongCuaNguoi.some((h) => h.lyDo === 'NANG_BAC' && (h.ngayHieuLuc ?? '').slice(0, 7) > sau)) return undefined
  // Cùng ngạch mà bậc đã cao hơn bậc được nâng trước thời hạn
  if (lan.bacMoi != null && hs.bac > lan.bacMoi && cungNgach(lan.maNgach, maNgach)) return undefined
  return lan
}

/**
 * Các năm phải soát khi xét năm `nam`: hai năm gần nhất (biên bản, Điều 10) và năm liền trước nữa - bậc hưởng từ 01-06/(nam-2)
 * có thể do đợt xét năm (nam-3) nâng lên, mà vẫn thuộc diện xét năm nay (36 tháng).
 */
export const cacNamSoat = (nam: number) => [nam - 1, nam - 2, nam - 3]

export interface KetQuaSoat { nam: number; lan?: LanNangTruocHan; chuaCoDuLieu: boolean }
/** Soát từng năm: đã nâng / không nâng / phần mềm chưa có danh sách năm đó */
export function soatCacDot(vc: VienChuc | undefined, nam: number, coDuLieu: Set<number>): KetQuaSoat[] {
  return cacNamSoat(nam).map((n) => {
    const lan = vc?.nangTruocHans?.find((l) => l.nam === n)
    return { nam: n, lan, chuaCoDuLieu: !lan && !coDuLieu.has(n) }
  })
}
/** Năm đã có danh sách: Phòng VHXH đã nhập, hoặc có người được ghi nhận trong phạm vi đang xem */
export const namCoDuLieu = (daNhap: number[] | undefined, vienChucs: VienChuc[]) =>
  new Set([...(daNhap ?? []), ...vienChucs.flatMap((v) => (v.nangTruocHans ?? []).map((l) => l.nam))])

/** Thành tích tập thể của cán bộ quản lý: các điều kiện chưa đạt (khoản 4 Điều 3) */
export function loiTapThe(t?: ThanhTichTapThe): string[] {
  const loi: string[] = []
  if (!t?.namHoc1?.trim() || !t.namHoc2?.trim() || !t.danhHieu1 || !t.danhHieu2) loi.push('cán bộ quản lý chưa khai đủ 02 năm danh hiệu tập thể')
  else {
    if (t.namHoc1.trim() === t.namHoc2.trim()) loi.push('02 năm của danh hiệu tập thể phải khác nhau')
    const xs = (d: string) => d === 'LDXS' || d === 'TREN_LDXS'
    const hai = [t.danhHieu1, t.danhHieu2]
    if (!hai.some(xs)) loi.push('tập thể chưa có năm nào đạt Tập thể lao động xuất sắc trở lên')
    else if (hai.includes('KHONG')) loi.push('năm còn lại tập thể chưa đạt Tập thể lao động tiên tiến trở lên')
  }
  if (!t?.toChucDang) loi.push('chưa khai xếp loại tổ chức đảng')
  else if (t.toChucDang === 'DUOI') loi.push('tổ chức đảng chưa đạt hoàn thành tốt nhiệm vụ trở lên')
  if (!t?.khongViPham) loi.push('chưa xác nhận không để xảy ra vi phạm trong lĩnh vực quản lý')
  if (!t?.soQd?.trim() || !t?.minhChung?.length) loi.push('chưa ghi quyết định, đính kèm minh chứng thành tích tập thể')
  return loi
}

// ─── Thứ tự ưu tiên (Điều 4) ────────────────────────────────────────────────
const bacChucVu = (cv?: string) => (!cv ? 0 : cv === 'TPCM' ? 1 : cv === 'TTCM' ? 2 : cv.startsWith('P.') ? 3 : 4)

/** Các tiêu chí theo đúng thứ tự Điều 4; hàm trả số âm khi a được ưu tiên trước b */
const TIEU_CHI: { ten: string; ss: (a: NguoiXet, b: NguoiXet) => number }[] = [
  { ten: 'cấp độ thành tích cao hơn', ss: (a, b) => (b.ct.soThangTruocHan ?? 0) - (a.ct.soThangTruocHan ?? 0) },
  { ten: 'nhiều thành tích hơn', ss: (a, b) => (b.ct.thanhTich?.soKhac ?? 0) - (a.ct.thanhTich?.soKhac ?? 0) },
  { ten: 'kỳ trước vượt chỉ tiêu chưa được xét', ss: (a, b) => Number(!!b.ct.vuotChiTieuKyTruoc) - Number(!!a.ct.vuotChiTieuKyTruoc) },
  { ten: 'chưa được nâng trước thời hạn', ss: (a, b) => Number(a.daNang) - Number(b.daNang) },
  { ten: 'tuổi cao hơn', ss: (a, b) => (a.vc?.ngaySinh || '9999').localeCompare(b.vc?.ngaySinh || '9999') },
  { ten: 'thâm niên công tác cao hơn', ss: (a, b) => (a.vc?.ngayVaoNganh || '9999').localeCompare(b.vc?.ngayVaoNganh || '9999') },
  { ten: 'chức vụ thấp hơn hoặc không giữ chức vụ', ss: (a, b) => bacChucVu(a.vc?.chucVu) - bacChucVu(b.vc?.chucVu) },
  { ten: 'nữ', ss: (a, b) => Number(a.vc?.gioiTinh !== 'NU') - Number(b.vc?.gioiTinh !== 'NU') },
]
interface NguoiXet { ct: ChiTietDeXuat; vc?: VienChuc; daNang: boolean; i: number }

/**
 * Thứ tự ưu tiên theo Quy định: cấp độ 12 → 9 → 6 tháng, cùng cấp độ xét lần lượt các tiêu chí khoản 2 Điều 4; bằng nhau
 * hết thì giữ thứ tự trường đang xếp (người đứng đầu quyết định). `lyDo` = tiêu chí giúp người này đứng trước người kế sau.
 */
export function xepTheoQuyDinh(chiTiet: ChiTietDeXuat[], vcTheoId: Map<string, VienChuc>, heSoLuongs: HeSoLuong[]): { ct: ChiTietDeXuat; lyDo?: string }[] {
  const daNang = new Set(heSoLuongs.filter((h) => h.lyDo === 'NANG_TRUOC_HAN').map((h) => h.vienChucId))
  const ds: NguoiXet[] = chiTiet.map((ct, i) => {
    const vc = vcTheoId.get(ct.vienChucId)
    return { ct, vc, i, daNang: !!vc?.nangTruocHans?.length || daNang.has(ct.vienChucId) }
  })
  ds.sort((a, b) => { for (const t of TIEU_CHI) { const k = t.ss(a, b); if (k) return k } return a.i - b.i })
  return ds.map((a, k) => ({ ct: a.ct, lyDo: ds[k + 1] ? TIEU_CHI.find((t) => t.ss(a, ds[k + 1]))?.ten ?? 'người đứng đầu quyết định' : undefined }))
}

/** Mô tả thành tích in trong danh sách, thông báo */
export function moTaThanhTich(ct: ChiTietDeXuat, ngayVn: (iso: string) => string, noi = '\n'): string {
  const t = ct.thanhTich
  const tt = ct.tapThe
  const ten = { TREN_LDXS: 'trên Tập thể LĐXS', LDXS: 'Tập thể LĐXS', LDTT: 'Tập thể LĐTT', KHONG: '' }
  const tapThe = tt ? [tt.danhHieu1 && ten[tt.danhHieu1] ? `${ten[tt.danhHieu1]} ${tt.namHoc1 ?? ''}` : '', tt.danhHieu2 && ten[tt.danhHieu2] ? `${ten[tt.danhHieu2]} ${tt.namHoc2 ?? ''}` : ''].filter(Boolean).join('; ') : ''
  return [
    t?.hinhThuc, t?.noiDung,
    t?.soQd ? `QĐ số ${t.soQd}${t.ngayQd ? ` ngày ${ngayVn(t.ngayQd)}` : ''}` : '',
    t?.khac ? `Thành tích khác: ${t.khac}` : '',
    tapThe ? `Tập thể: ${tapThe}${tt?.soQd ? ` (${tt.soQd})` : ''}` : '',
  ].filter(Boolean).join(noi)
}

export interface KiemTraDong {
  /** Chặn khi trình */
  loi: string[]
  /** Chỉ cảnh báo (người thẩm định lưu ý) */
  canhBao: string[]
}

/** Kiểm tra một người trong hồ sơ trước khi trình */
export function kiemTraDong(
  ct: ChiTietDeXuat, nam: number,
  ctx: { cd?: ChucDanhNgheNghiep; hs?: HeSoLuong; bacCuoi?: number; tenNguoi: string; vc?: VienChuc; mucs?: MucNangTruocHan[]; luongs?: HeSoLuong[] },
): KiemTraDong {
  const loi: string[] = []
  const canhBao: string[] = []
  const { cd, hs, bacCuoi } = ctx
  if (bacCuoi !== undefined && ct.bacCu >= bacCuoi) loi.push('đã ở bậc cuối - không nâng bậc trước thời hạn')
  const soThang = ct.soThangTruocHan ?? 0
  const tt = ct.thanhTich
  const muc = tt?.mucId ? mucTheoQuyDinh(ctx.mucs).find((m) => m.id === tt.mucId && m.active) : undefined
  if (!tt?.hinhThuc?.trim()) loi.push('chưa chọn thành tích cao nhất')
  else if (!muc) loi.push('chọn lại thành tích theo bảng cấp độ của Quy định (QĐ 1720)')
  else if (muc.soThang !== soThang) loi.push(`số tháng nâng trước phải là ${muc.soThang} theo thành tích - chọn lại thành tích`)
  if (!tt?.soQd?.trim() || !tt?.ngayQd) loi.push('chưa ghi số, ngày quyết định công nhận thành tích')
  if (!ct.minhChung?.length) loi.push('chưa đính kèm minh chứng thành tích (quyết định, giấy khen…)')
  if (tt?.ngayQd) {
    const cuoiNam = `${nam}-12-31`
    const soNam = soNamThanhTich(cd?.bangLuong)
    const somNhat = dayjs(cuoiNam).subtract(soNam, 'year').add(1, 'day').format('YYYY-MM-DD')
    if (tt.ngayQd > cuoiNam) loi.push(`quyết định công nhận thành tích sau 31/12/${nam}`)
    else if (tt.ngayQd < somNhat) canhBao.push(`thành tích ngoài ${soNam} năm gần nhất (quyết định trước ${dayjs(somNhat).format('DD/MM/YYYY')})`)
  }
  // Mức Lao động tiên tiến chỉ tính thành tích trong thời gian giữ bậc lương hiện hưởng
  if (muc && /lao động tiên tiến/i.test(muc.ten) && tt?.ngayQd && ct.ngayHieuLucCu && tt.ngayQd < ct.ngayHieuLucCu) canhBao.push('Lao động tiên tiến phải đạt trong thời gian giữ bậc lương hiện hưởng')
  if (laLanhDaoQuanLy(ctx.vc)) loi.push(...loiTapThe(ct.tapThe))
  // Thành tích có trước quyết định nâng trước thời hạn lần trước không được tính lại (điểm đ khoản 1 Điều 3 TT 08/2013)
  const lanTruoc = cacLanDaNang(ctx.vc)[0]
  if (lanTruoc && tt?.ngayQd) {
    if (lanTruoc.ngayQd && tt.ngayQd < lanTruoc.ngayQd) loi.push(`thành tích có trước quyết định nâng trước thời hạn năm ${lanTruoc.nam} - không được tính lại`)
    else if (!lanTruoc.ngayQd && tt.ngayQd <= `${lanTruoc.nam}-12-31`) canhBao.push(`đã nâng trước thời hạn năm ${lanTruoc.nam}: thành tích có trước quyết định nâng đó không được tính lại`)
  }
  const denHan = ct.ngayDenHanCu
  if (!trongDienXet(denHan, nam)) {
    canhBao.push(denHan
      ? `đến hạn nâng bậc thường xuyên ${dayjs(denHan).format('DD/MM/YYYY')} - ngoài diện còn thiếu ≤ 12 tháng tính đến 31/12/${nam}`
      : 'chưa có ngày đến hạn nâng bậc trong hồ sơ')
  }
  if (denHan && ct.ngayHieuLuc && ct.ngayHieuLuc < mocMoiTruocHan(denHan, SO_THANG_TOI_DA)) loi.push('mốc hưởng mới sớm hơn ngày đến hạn quá 12 tháng')
  const lt = lanLienTiep(ctx.vc, hs)
  // Hai lần liên tiếp: chặn trình trừ khi trường ghi lý do (VD đã có quyết định nâng thường xuyên chưa nhập) - anh Hạ chốt 23/12/2026;
  // có lý do thì vẫn báo động để Hiệu trưởng, Phòng VHXH, Lãnh đạo xem và quyết
  if (lt) {
    const bd = `BÁO ĐỘNG: lần nâng bậc gần nhất là nâng trước thời hạn${lt === 'BAN_LUONG' ? '' : ` năm ${lt.nam}`} (kể cả đã xếp lại lương sau đó) - không nâng hai lần liên tiếp (TT 03/2021)`
    if (ct.lyDoLienTiep?.trim()) canhBao.push(`${bd}. Trường giải trình: ${ct.lyDoLienTiep.trim()}`)
    else loi.push(`${bd} - ghi lý do giải trình mới trình được`)
  }
  const chua = chuaThayNangThuongXuyen(ctx.vc, hs, ctx.luongs ?? [], cd?.ma)
  if (chua) canhBao.push(`đã nâng trước thời hạn năm ${chua.nam}, sau đó chưa thấy lần nâng bậc thường xuyên nào - Phòng VHXH xem có phải hai lần liên tiếp`)
  return { loi, canhBao }
}
