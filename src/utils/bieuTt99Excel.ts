// Biểu in A4 (ngang) rà soát chế độ làm việc theo Thông tư 99/2026/TT-BGDĐT: trang tổng hợp toàn phường, mỗi trường một trang.
import { type O, type TrangA4, type VungGop, ganDongTong, xuatExcelA4 } from './excelA4'
import { dauVanBan, khoiKy } from './bieuTt100Excel'
import { vietHoaDauTu } from './helpers'
import { khoangThang } from './nghiThaiSanTt99'
import type { GvHopDongTt99 } from '@/types/cheDoTt99'
import { type KetQuaTruongTt99, TEN_CANH_BAO, bangThucDay, chenDongHopDong, ghiChuHopDong, giaiThichChenhTong, monKhaiTt99, tenNhiemVu } from './cheDoTt99'

export interface TruongTt99In { ten: string; tenCap: string; tinhTrang: string; vanBan: string; kq: KetQuaTruongTt99; hopDong?: GvHopDongTt99[] }

const NEN_TONG = 'FFEEF4FD'
const DO = 'FFC00000'
const XANH = 'FF1D4ED8'
/** Cộng một cột số của thân bảng (để dòng tổng khớp, ganDongTong mới đổi thành công thức SUM) */
const congCot = (than: O[][], c: number) => Math.round(than.reduce((s, d) => s + (typeof d[c] === 'number' ? (d[c] as number) : 0), 0) * 1000) / 1000
const g = (a: number, b: number, c: number, d: number): VungGop => ({ r1: a, c1: b, r2: c, c2: d })
const TIEU_DE = 'RÀ SOÁT CHẾ ĐỘ LÀM VIỆC CỦA CÁN BỘ QUẢN LÝ, GIÁO VIÊN THEO THÔNG TƯ 99/2026/TT-BGDĐT'

function trangTongHop(ds: TruongTt99In[], namHoc: string, truongPhong: string | undefined, nam: number): TrangA4 {
  const td: O[] = ['STT', 'Trường', 'Tình trạng', 'Số CBQL, giáo viên', 'Đã khai tiết dạy', 'Tiết/tuần theo quy mô lớp', 'Tiết/tuần đã phân công', 'Thừa (+) / thiếu (-) giáo viên theo quy mô lớp (người)', 'Thừa (+) / thiếu (-) giáo viên theo phân công (người)', 'Chưa đủ định mức (người)', 'Số tiết chưa đủ', 'Dạy vượt (người)', 'Số tiết vượt', 'Vượt quá 50%', 'Quá 02 kiêm nhiệm', 'Nghỉ thai sản (người)', 'Tiết chưa có người dạy thay', 'Văn bản của hiệu trưởng']
  const N = td.length
  const dau = dauVanBan(N, 9, TIEU_DE, `Tổng hợp các trường tiểu học, THCS - năm học ${namHoc} (số tiết trong 01 tuần tại thời điểm rà soát)`)
  const nguoi = (t: TruongTt99In, v: number) => (t.kq.canDoi.daKhaiDu ? Math.round((v / t.kq.canDoi.dinhMucGv) * 10) / 10 : null)
  const than = ds.map((t, i): O[] => [i + 1, t.ten, t.tinhTrang, t.kq.soNguoi, t.kq.daKhai, t.kq.tongTietQuyMo || null, t.kq.tongPhanCong || null, nguoi(t, t.kq.canDoi.theoQuyMo), nguoi(t, t.kq.canDoi.theoPhanCong), t.kq.soThieu, t.kq.tietThieu, t.kq.soVuot, t.kq.tietVuot, t.kq.soVuot50, t.kq.soQua2, t.kq.soNghi, t.kq.chuaThay, t.vanBan])
  const cotSo = Array.from({ length: 14 }, (_, k) => k + 3)
  const dong: O[][] = [...dau.dong, td, [null, 'CỘNG', null, ...cotSo.map((c) => congCot(than, c)), null], ...than]
  const bd = dau.dong.length
  const rTong = bd + 1
  ganDongTong(dong, rTong, than.map((_, i) => rTong + 1 + i), cotSo)
  const rHet = dong.length - 1
  const ghiChuR = dong.length
  dong.push(['Ghi chú: Định mức tiết dạy/tuần: giáo viên tiểu học 24, THCS 20; hiệu trưởng 02; phó hiệu trưởng 04 (03 nếu trường có phân hiệu hoặc phụ trách điểm trường); Tổng phụ trách Đội 08 (06 nếu từ 28 lớp). Kiêm nhiệm không quá 02 nhiệm vụ; dạy vượt không quá 50% định mức tuần. Người nghỉ thai sản không tính vào số chưa đủ định mức; tiết chưa có người dạy thay là thiếu tạm thời. Thừa, thiếu giáo viên chỉ tính ở trường đã khai đủ tiết dạy: theo quy mô lớp = (tiết giáo viên phải dạy sau khi trừ giảm - tiết giáo viên cần đảm nhận theo số lớp) ÷ định mức; theo phân công = (tiết phải dạy - tiết đã giao cho giáo viên) ÷ định mức.'])
  const ky = khoiKy(N, dong.length, 9, truongPhong, nam)
  dong.push(...ky.dong)
  return {
    ten: 'Tổng hợp', dong,
    gop: [...dau.gop, ...ky.gop],
    rongCot: [5, 25, 14, 8, 8, 9, 9, 11, 11, 8, 8, 8, 8, 7, 8, 8, 9, 20],
    bang: [{ tu: bd, den: rHet, soDongTieuDe: 1, soCot: N }],
    tieuDe: [0, 1, 3, 4], dam: [rTong, ...ky.dam], nghieng: [...ky.nghieng, ghiChuR], giua: ky.giua,
    cotGiua: [0, 2, ...cotSo], nen: { [rTong]: NEN_TONG }, soLe: 1, huong: 'ngang', coChu: 10,
  }
}

function trangTruong(t: TruongTt99In, namHoc: string, truongPhong: string | undefined, nam: number, tenTrang: string): TrangA4 {
  const laTh = t.kq.canDoi.dinhMucGv !== 20
  // Tiểu học: buổi 1, buổi 2, dạy thay → Tổng tiết dạy; giảm kiêm nhiệm, nuôi con nhỏ, quy đổi khác → Tổng kiêm nhiệm (vẫn đủ 13 cột)
  const td: O[] = laTh ? ['STT', 'Họ và tên', 'Vị trí, môn dạy', 'Số tiết dạy theo Chương trình (buổi 1)', 'Số tiết dạy tăng cường (buổi 2)', 'Dạy thay', 'Tổng tiết dạy', 'Kiêm nhiệm (tiết giảm)', 'Tổng kiêm nhiệm (giảm kiêm nhiệm, nuôi con, quy đổi khác)', 'Tổng', 'Định mức', 'Vượt (+) / chưa đủ (-)', 'Lưu ý']
    : ['STT', 'Họ và tên', 'Vị trí, môn dạy', 'Định mức', 'Số tiết thực dạy', 'Kiêm nhiệm (tiết giảm)', 'Giảm kiêm nhiệm', 'Giảm nuôi con nhỏ', 'Quy đổi khác', 'Dạy thay', 'Tổng', 'Vượt (+) / chưa đủ (-)', 'Lưu ý']
  const N = td.length
  const dau = dauVanBan(N, 6, TIEU_DE, `${t.ten} - năm học ${namHoc} (số tiết trong 01 tuần tại thời điểm rà soát)`)
  const dsMonKhai = monKhaiTt99(t.kq.canDoi.dinhMucGv === 20 ? 'THCS' : 'TIEU_HOC')
  const tenMonKhai = (ma: string) => dsMonKhai.find((m) => m.ma === ma)?.ten ?? ma
  const r1 = (v: number) => Math.round(v * 10) / 10
  const luuYNguoi = (n: KetQuaTruongTt99['nguoi'][number]) => [
    ...n.canhBao.map((c) => TEN_CANH_BAO[c].ten + (c === 'NGHI_TS' ? ` ${khoangThang(n.pc.nghiThaiSan!)}` : '')),
    ...n.nhanThay.map((x) => `Dạy thay ${x.nguoiNghi} ${String(x.tiet).replace('.', ',')} tiết/tuần ${khoangThang(x)}`), n.pc.ghiChu,
  ].filter(Boolean).join('; ')
  // Giáo viên hợp đồng: ghi loại hợp đồng sau họ tên
  const tenNguoi = (n: KetQuaTruongTt99['nguoi'][number]) => { const hd = ghiChuHopDong(n.vc, t.hopDong); return `${n.vc.ho} ${n.vc.ten}`.trim() + (hd ? ` (${hd})` : '') }
  const thanTh = (): O[][] => t.kq.nguoi.map((n, i): O[] => [
    i + 1, tenNguoi(n), n.tenMon + (n.nghi ? `. Nghỉ thai sản: được phân công ${String(n.nghi.canThay).replace('.', ',')} tiết, đã chuyển cho người dạy thay ${String(n.nghi.daThay).replace('.', ',')} tiết` : ''),
    // Người nghỉ: chỉ tính phần chưa có người dạy thay
    n.nghi ? n.nghi.chuaThay || null : n.tietDay == null ? null : r1(n.tietDay - (n.tietBuoi2 ?? 0)), n.nghi ? null : n.tietBuoi2 || null, n.tietThay || null,
    n.nghi ? n.nghi.chuaThay || null : n.tietDay == null ? null : r1(n.tietDay + n.tietThay),
    [...(n.pc.nhiemVu ?? []).map((x) => `${tenNhiemVu(x.ma)} (${String(x.tiet).replace('.', ',')})`), n.giamConNho ? `Nuôi con dưới 12 tháng (${n.giamConNho})` : '', n.tietKhac ? `Quy đổi khác (${String(n.tietKhac).replace('.', ',')})` : ''].filter(Boolean).join('; '),
    r1(n.giamKiem + n.giamConNho + n.tietKhac) || null, n.tong, n.dinhMuc, n.chenh, luuYNguoi(n),
  ])
  const than = laTh ? thanTh() : t.kq.nguoi.map((n, i): O[] => [
    i + 1, tenNguoi(n), n.tenMon + (n.tietTheoMon.length ? `. Dạy: ${n.tietTheoMon.map((x) => `${tenMonKhai(x.ma)} ${String(x.tiet).replace('.', ',')}`).join('; ')}` : '') + (n.nghi ? `. Nghỉ thai sản: được phân công ${String(n.nghi.canThay).replace('.', ',')} tiết, đã chuyển cho người dạy thay ${String(n.nghi.daThay).replace('.', ',')} tiết` : ''), ...(laTh ? [] : [n.dinhMuc]), n.nghi ? n.nghi.chuaThay || null : n.tietDay, ...(laTh ? [n.tietBuoi2 || null] : []),
    [...(n.pc.nhiemVu ?? []).map((x) => `${tenNhiemVu(x.ma)} (${String(x.tiet).replace('.', ',')})`), laTh && n.giamConNho ? `Nuôi con dưới 12 tháng (${n.giamConNho})` : ''].filter(Boolean).join('; '),
    ...(laTh ? [n.giamKiem + n.giamConNho || null] : [n.giamKiem || null, n.giamConNho || null]), n.tietKhac || null, n.tietThay || null, n.tong, ...(laTh ? [n.dinhMuc] : []), n.chenh,
    [
      ...n.canhBao.map((c) => TEN_CANH_BAO[c].ten + (c === 'NGHI_TS' ? ` ${khoangThang(n.pc.nghiThaiSan!)}` : '')),
      ...n.nhanThay.map((x) => `Dạy thay ${x.nguoiNghi} ${String(x.tiet).replace('.', ',')} tiết/tuần ${khoangThang(x)}`), n.pc.ghiChu,
    ].filter(Boolean).join('; '),
  ])
  const cotCong = laTh ? [3, 4, 5, 6, 8, 9, 10, 11] : [3, 4, 6, 7, 8, 9, 10, 11]
  const dongCong: O[] = [null, 'CỘNG', `${t.kq.soNguoi} người`, ...Array(N - 3).fill(null)]
  for (const c of cotCong) dongCong[c] = congCot(than, c)
  const dong: O[][] = [...dau.dong, td, dongCong, ...than]
  const bd = dau.dong.length
  const rTong = bd + 1
  if (than.length) ganDongTong(dong, rTong, than.map((_, i) => rTong + 1 + i), cotCong)
  const rHet = dong.length - 1
  // Tô nền nhóm cột bảng phân công như trên màn hình: tiết dạy (cam), kiêm nhiệm (tím), tổng và vượt (xanh lá)
  const nenO: Record<string, string> = {}
  const nhomCot: [number[], string, string][] = laTh
    ? [[[3, 4, 5, 6], 'FFFFEDD5', 'FFFFEFDB'], [[7, 8], 'FFEDE9FE', 'FFEFEAFE'], [[9, 11], 'FFDCFCE7', 'FFE6F9EC']]
    : [[[4, 9], 'FFFFEDD5', 'FFFFEFDB'], [[5, 6, 7, 8], 'FFEDE9FE', 'FFEFEAFE'], [[10, 11], 'FFDCFCE7', 'FFE6F9EC']]
  for (const [cs, dau, than_] of nhomCot) {
    for (const c of cs) {
      nenO[`${bd}:${c}`] = dau
      for (let r = rTong + 1; r <= rHet; r++) nenO[`${r}:${c}`] = than_
    }
  }
  const mauChu: Record<string, string> = {}
  for (let r = rTong + 1; r <= rHet; r++) { const v = dong[r][11]; if (typeof v === 'number' && Math.abs(v) >= 0.05) mauChu[`${r}:11`] = v > 0 ? DO : XANH }
  // Tổng hợp cân đối tiết dạy và giáo viên
  const cd = t.kq.canDoi
  const so = (v: number) => (Math.round(v * 10) / 10).toLocaleString('vi-VN')
  const tt = (v: number, dv = '') => (Math.abs(v) < 0.05 ? '0' : `${v > 0 ? 'Thừa' : 'Thiếu'} ${so(Math.abs(v))}${dv}`)
  const h4 = (v: O[]): O[] => { const r: O[] = Array(N).fill(null); [0, 1, 6, 8, 10].forEach((cot, i) => { r[cot] = v[i] }); return r }
  dong.push([])
  const rMuc0 = dong.length
  dong.push(['Tổng hợp cân đối tiết dạy và giáo viên' + (cd.daKhaiDu ? '' : ' (còn người chưa khai tiết dạy: số thừa, thiếu theo phân công chưa dùng được)')])
  const b0 = dong.length
  dong.push(h4(['STT', 'Nội dung', 'Số tiết/tuần', 'Quy ra giáo viên', 'Cách tính, ghi chú']))
  dong.push(h4([1, 'Nhu cầu tiết dạy theo quy mô lớp', cd.nhuCau, null, 'Theo số lớp từng khối']))
  dong.push(h4([2, 'Cán bộ quản lý, Tổng phụ trách Đội đảm nhận', cd.cbqlDamNhan, null, 'Định mức tiết dạy trừ tiết quy đổi khác']))
  dong.push(h4([3, 'Giáo viên cần đảm nhận (1 - 2)', cd.gvCanDay, `cần ${so(cd.gvCanDay / cd.dinhMucGv)}`, `Số tiết ÷ ${cd.dinhMucGv} tiết`]))
  dong.push(h4([4, 'Giáo viên hiện có phải dạy sau khi trừ tiết giảm', cd.gvPhaiDay, `có ${cd.soGv}`, cd.soGvNghi ? `Trong đó ${cd.soGvNghi} người nghỉ thai sản: ${so(cd.gvNghi)} tiết` : 'Định mức - tiết giảm, tiết quy đổi']))
  const r5 = dong.length
  dong.push(h4([5, 'Thừa / thiếu giáo viên theo quy mô lớp (4 - 3)', tt(cd.theoQuyMo), tt(cd.theoQuyMo / cd.dinhMucGv, ' người'), 'Thừa, thiếu lâu dài']))
  dong.push(h4([6, 'Đã giao cho giáo viên đang làm việc', cd.gvPhanCong, null, cd.dangDayThay || cd.chuaThay ? `Gồm tiết dạy thay; lớp của người nghỉ thai sản: đã chuyển ${so(cd.dangDayThay)} tiết${cd.chuaThay ? `, chưa có người dạy ${so(cd.chuaThay)} tiết` : ''}` : null]))
  const r7 = dong.length
  dong.push(h4([7, cd.soGvNghi ? 'Thừa / thiếu giáo viên theo phân công hiện nay (4 - người nghỉ - 6)' : 'Thừa / thiếu giáo viên theo phân công hiện nay (4 - 6)', tt(cd.theoPhanCong), tt(cd.theoPhanCong / cd.dinhMucGv, ' người'), 'Thừa: chưa giao đủ tiết; thiếu: giao vượt']))
  dong.push(h4([8, 'Phân công cả trường so với nhu cầu theo quy mô lớp', Math.abs(cd.chenhPhanCong) < 0.05 ? '0' : `${cd.chenhPhanCong > 0 ? '+' : '-'}${so(Math.abs(cd.chenhPhanCong))}`, null, `Đã phân công ${so(t.kq.tongPhanCong)} tiết, kể cả cán bộ quản lý`]))
  const e0 = dong.length - 1
  const gop0: VungGop[] = [g(rMuc0, 0, rMuc0, N - 1)]
  for (let r = b0; r <= e0; r++) gop0.push(g(r, 1, r, 5), g(r, 6, r, 7), g(r, 8, r, 9), g(r, 10, r, 12))
  dong.push([])
  const rMuc = dong.length
  dong.push(['Đối chiếu tiết thực dạy với tiết theo số lớp của từng môn (tiết/tuần)'])
  const b2 = dong.length
  // Như bảng trên màn hình. Tiểu học đủ 13 cột (có chương trình, nội dung và tiết buổi 2); THCS gộp bớt cột vì không có tiết buổi 2
  // Tiểu học 13 ô: STT | Môn | Số GV | (1) | (2) | A | buổi 1 (3) | buổi 2 (4) | B | (3)-(1) | (4)-(2) | B-A | Kết quả
  // THCS: STT | Môn (gộp 1-2) | Số GV (gộp 3-4) | A | Phân công gồm dạy thay (gộp 6-7) | Trong đó dạy thay (gộp 8-10) | B-A | Kết quả
  const h2 = (v: O[]): O[] => { const r: O[] = Array(N).fill(null); (laTh ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [0, 1, 3, 5, 6, 8, 11, 12]).forEach((cot, i) => { r[cot] = v[i] }); return r }
  dong.push(h2(laTh
    ? ['STT', 'Môn', 'Số giáo viên', 'Chương trình (1)', 'Buổi 2 trường ghi cho môn (2)', 'Tiết cần dạy (A) = 1 + 2', 'Thực dạy buổi 1, gồm dạy thay (3)', 'Thực dạy buổi 2 (4)', 'Tiết thực dạy (B) = 3 + 4', 'Chênh buổi 1 (3) - (1)', 'Chênh buổi 2 (4) - (2)', 'Chênh (B - A)', 'Kết quả']
    : ['STT', 'Môn', 'Số giáo viên', 'Tiết cần dạy theo số lớp (A)', 'Tiết được phân công, gồm dạy thay (B)', 'Trong đó dạy thay người nghỉ thai sản', 'Chênh (B - A)', 'Kết quả']))
  const rTong2 = dong.length
  const dsThucDay = bangThucDay(t.kq.mon, t.kq.tietNgoaiMon, laTh ? 'TIEU_HOC' : 'THCS')
  let stt2 = 0
  const rHd: number[] = []
  chenDongHopDong(dsThucDay).forEach((d) => (d.loai === 'HOP_DONG' && rHd.push(dong.length), dong.push(h2([
    d.loai === 'TONG' || d.loai === 'HOP_DONG' ? null : ++stt2, laTh && d.noiDungB2 ? `${d.ten} (buổi 2: ${d.noiDungB2})` : d.ten, d.soNguoi ? (d.nghiTs ? `${d.soNguoi} (${d.nghiTs} nghỉ TS)` : d.soNguoi) : null,
    ...(laTh
      ? [d.chuongTrinh || null, d.buoi2 ?? null, d.can ?? null, d.b1 ?? d.thucDay ?? null, d.b2 ?? null, d.thucDay ?? null, d.chenh1 ?? null, d.chenh2 ?? null]
      : [d.can ?? null, d.thucDay ?? null, d.dayThay || null]),
    d.chenh ?? null, d.ketQua || null]))))
  const e2 = dong.length - 1
  const rDoc = dong.length
  dong.push([`${giaiThichChenhTong(dsThucDay, laTh ? 'TIEU_HOC' : 'THCS').map((x) => x + ' ').join('')}(A) là số tiết cần dạy tính từ số lớp${laTh ? ', gồm tiết chương trình (1) và tiết buổi 2 bảng nội dung buổi 2 ghi cho môn (2)' : ''}; (B) là số tiết đang có người dạy, đã gồm tiết dạy thay người nghỉ thai sản${laTh ? '; buổi 1 (3) so với chương trình (1), buổi 2 (4) so với (2)' : ''}. Người đang nghỉ thai sản không tính tiết.`])
  const gop2: VungGop[] = [g(rDoc, 0, rDoc, N - 1)]
  for (let r = b2; r <= e2; r++) if (!laTh) gop2.push(g(r, 1, r, 2), g(r, 3, r, 4), g(r, 6, r, 7), g(r, 8, r, 10))
  for (let r = rTong2; r <= e2; r++) {
    for (const c of laTh ? [9, 10, 11] : [11]) { const v = dong[r][c]; if (typeof v === 'number' && Math.abs(v) >= 0.05) mauChu[`${r}:${c}`] = v > 0 ? XANH : DO }
  }
  // Quy ra số giáo viên của từng môn, đặt cạnh số giáo viên theo định mức TT 100
  const dmTiet = laTh ? 24 : 20
  dong.push([], [`Quy ra số giáo viên của từng môn so với định mức TT 100 (định mức tiết dạy ${dmTiet} tiết/tuần)`])
  const rMucGv = dong.length - 1
  const bGv = dong.length
  // 9 ô: STT | Môn (gộp 1-2) | Số giáo viên hiện có | Tiết cần dạy (A) | Tiết giảm (G) | Cần (C) | TT 100 (D) | C - D | Nhận xét (gộp 9-12)
  const hGv = (v: O[]): O[] => { const r: O[] = Array(N).fill(null); [0, 1, 3, 4, 5, 6, 7, 8, 9].forEach((cot, i) => { r[cot] = v[i] }); return r }
  dong.push(hGv(['STT', 'Môn', 'Số giáo viên hiện có', 'Tiết cần dạy (A)', 'Tiết giảm của giáo viên môn (G)', `Giáo viên cần (C) = (A + G) ÷ ${dmTiet}`, 'Theo TT 100 (D)', 'C - D', 'Nhận xét']))
  const rTongGv = dong.length
  const nhanXet = (v?: number) => (v == null ? null : Math.abs(v) < 0.5 ? 'Tương đương định mức TT 100' : v > 0 ? `Theo tiết thực tế cần nhiều hơn định mức TT 100 ${so(v)} người` : `Định mức TT 100 còn dư ${so(-v)} người so với tiết cần dạy`)
  dsThucDay.filter((d) => d.loai === 'TONG' || d.canGv != null || d.dm100 != null).forEach((d, i) => dong.push(hGv([
    i || null, d.ten, d.soNguoi ?? null, d.can ?? null, d.giam ?? null, d.canGv ?? null, d.dm100 ?? null, d.chenhGv ?? null, nhanXet(d.chenhGv)])))
  const eGv = dong.length - 1
  const rDocGv = dong.length
  dong.push([`Giáo viên của môn phải dạy đủ số tiết cần dạy (A) và còn được trừ tiết giảm (chủ nhiệm, kiêm nhiệm, nuôi con nhỏ, quy đổi khác) (G), nên số giáo viên cần (C) = (A + G) ÷ ${dmTiet}. (D) là số giáo viên của môn theo định mức TT 100, chia cho từng môn như ở biểu rà soát định mức TT 100.`])
  gop2.push(g(rMucGv, 0, rMucGv, N - 1), g(rDocGv, 0, rDocGv, N - 1))
  for (let r = bGv; r <= eGv; r++) gop2.push(g(r, 1, r, 2), g(r, 9, r, 12))
  for (let r = rTongGv; r <= eGv; r++) { const v = dong[r][8]; if (typeof v === 'number' && Math.abs(v) >= 0.05) mauChu[`${r}:8`] = v > 0 ? DO : XANH }
  // Nghỉ thai sản: mỗi người dạy thay một dòng, thông tin người nghỉ ghi ở dòng đầu
  const dsNghi = t.kq.nguoi.filter((n) => n.nghi)
  const b3 = dong.length + 2
  let e3 = -1
  if (dsNghi.length) {
    const ngay = (d: string) => d.split('-').reverse().join('/')
    // 10 ô: STT | Người nghỉ | Môn | Số tiết của người nghỉ (gộp 3-4) | Thời gian nghỉ | Người dạy thay (gộp 6-8) | Tiết dạy thay | Tổng | Chưa có người dạy | Ghi chú
    const h3 = (v: O[]): O[] => { const r: O[] = Array(N).fill(null); [0, 1, 2, 3, 5, 6, 9, 10, 11, 12].forEach((cot, i) => { r[cot] = v[i] }); return r }
    dong.push([], ['Nghỉ thai sản và người dạy thay (số tiết trong 01 tuần)'])
    dong.push(h3(['STT', 'Người nghỉ', 'Vị trí, môn dạy', 'Số tiết của người nghỉ', 'Thời gian nghỉ', 'Người dạy thay', 'Tiết dạy thay', 'Tổng tiết dạy thay', 'Chưa có người dạy', 'Ghi chú']))
    dong.push(h3([null, 'CỘNG', `${dsNghi.length} người`, t.kq.canThay, null, null, null, Math.round(dsNghi.reduce((s, n) => s + n.nghi!.daThay, 0) * 10) / 10, t.kq.chuaThay, null]))
    dsNghi.forEach((n, i) => {
      const x = n.nghi!
      const ng = x.khai.dayThay.length ? x.khai.dayThay : [{ ten: 'Chưa bố trí', tiet: 0, vcId: '' }]
      ng.forEach((d, k) => dong.push(h3([
        ...(k ? [null, null, null, null, null] : [i + 1, vietHoaDauTu(`${n.vc.ho} ${n.vc.ten}`.trim()), n.tenMon, x.canThay, `${ngay(x.khai.tu)} - ${ngay(x.khai.den)}`]),
        (d.vcId === undefined ? `${d.ten} (ngoài trường)` : d.ten) + ('mon' in d && d.mon ? ` - ${tenMonKhai(d.mon)}` : ''), d.tiet || null, k ? null : x.daThay, k ? null : x.chuaThay,
        k ? null : ([x.doiSoat.length ? `Chưa khớp: ${x.doiSoat.join('; ')}` : '', x.khai.ghiChu].filter(Boolean).join('. ') || null),
      ])))
    })
    e3 = dong.length - 1
    for (let r = b3; r <= e3; r++) gop2.push(g(r, 3, r, 4), g(r, 6, r, 8))
    gop2.push(g(b3 - 1, 0, b3 - 1, N - 1))
  }
  const luuYR = dong.length
  const luuY = [t.vanBan ? `Văn bản của hiệu trưởng quy định tiết giảm, tiết quy đổi: ${t.vanBan}.` : 'Chưa khai văn bản của hiệu trưởng quy định tiết giảm, tiết quy đổi (Điều 4 khoản 7).',
    ...(t.kq.tongTietQuyMo ? [`Tổng số tiết toàn trường theo quy mô lớp: ${t.kq.tongTietQuyMo.toLocaleString('vi-VN')} tiết/tuần (${t.kq.mon.some((m) => m.ma === 'HDTN') ? 'gồm Giáo dục địa phương 01 tiết, Hoạt động trải nghiệm, hướng nghiệp 03 tiết mỗi lớp' : 'lớp học 2 buổi/ngày tối thiểu 32 tiết/tuần'}); đã phân công cả trường, kể cả cán bộ quản lý, Tổng phụ trách Đội: ${t.kq.tongPhanCong.toLocaleString('vi-VN')} tiết/tuần.`] : []), ...t.kq.luuY]
  luuY.forEach((x) => dong.push([x]))
  const ky = khoiKy(N, dong.length, 6, truongPhong, nam)
  dong.push(...ky.dong)
  return {
    ten: tenTrang, dong,
    gop: [...dau.gop, ...gop0, g(rMuc, 0, rMuc, N - 1), ...gop2, ...ky.gop],
    rongCot: [5, 23, 18, 8, 8, 26, 8, 8, 8, 8, 8, 10, 26],
    bang: [{ tu: bd, den: rHet, soDongTieuDe: 1, soCot: N }, { tu: b0, den: e0, soDongTieuDe: 1, soCot: N }, { tu: b2, den: e2, soDongTieuDe: 1, soCot: N }, { tu: bGv, den: eGv, soDongTieuDe: 1, soCot: N }, ...(e3 > 0 ? [{ tu: b3, den: e3, soDongTieuDe: 1, soCot: N }] : [])],
    tieuDe: [0, 1, 3, 4], dam: [rTong, rMuc0, r5, r7, rMuc, rTong2, rMucGv, rTongGv, ...(e3 > 0 ? [b3 - 1, b3 + 1] : []), ...ky.dam], nghieng: [...ky.nghieng, rDoc, rDocGv, ...rHd, ...luuY.map((_, k) => luuYR + k)], giua: ky.giua,
    cotGiua: [0, 3, 4, 6, 7, 8, 9, 10, 11], nen: { [rTong]: NEN_TONG, [rTong2]: NEN_TONG, [rTongGv]: NEN_TONG, ...(e3 > 0 ? { [b3 + 1]: NEN_TONG } : {}) }, mauChu, nenO, soLe: 1, huong: 'ngang', coChu: 11,
  }
}

/** Tên trang tính không trùng, tối đa 31 ký tự, bỏ ký tự Excel cấm */
function tenTrangTinh(ds: string[]): string[] {
  const da = new Set<string>()
  return ds.map((t) => {
    let ten = t.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31)
    for (let i = 2; da.has(ten); i++) ten = `${ten.slice(0, 28)} ${i}`
    da.add(ten)
    return ten
  })
}

export function xuatExcelTt99(ds: TruongTt99In[], namHoc: string, truongPhong?: string, coTongHop = true) {
  const nam = new Date().getFullYear()
  const ten = tenTrangTinh(ds.map((t) => t.ten))
  return xuatExcelA4(`Ra-soat-che-do-lam-viec-TT99-${namHoc}`, [
    ...(coTongHop ? [trangTongHop(ds, namHoc, truongPhong, nam)] : []),
    ...ds.map((t, i) => trangTruong(t, namHoc, truongPhong, nam, ten[i])),
  ])
}
