import type { DeXuatPhuong9530 } from '@/types/cv9530'
import {
  type CotDieuTiet, type KetQua9530, type NhomLoaiHinh9530, type TongHop9530, type Truong9530,
  LOAI_HINH_9530, TEN_COT_DIEU_TIET, so2, tenViTri9530, viTriTheoPhuongAn,
} from './cv9530'
import { tenDonViIn } from './helpers'
import { type BangWord, type OWord, type VanBanWord, RONG_CHU_NGANG, taiDocx } from './vanBanWord'

// Xuất Word Mẫu số 01 (trường) và Mẫu số 02 (phường) kèm Công văn 9530/BGDĐT-NGCBQLGD ngày 24/12/2026.
// Mục 2 Mẫu số 02 bản ký của Bộ in nhầm tiêu đề cột (bốn ô cùng ghi "Tổng số còn thiếu"): dùng tiêu đề đúng ở mục 3 Mẫu số 01.

const TT100 = 'Tên vị trí việc làm nhân sự hỗ trợ giáo dục theo quy định tại Thông tư 100/2026/TT-BGDĐT'
const PA = {
  chuyenTrach: '- Các vị trí việc làm cần bố trí người làm việc chuyên trách: ',
  kiemNhiem: '- Các vị trí việc làm có thể bố trí người kiêm nhiệm tại đơn vị: ',
  dungChung: '- Các vị trí việc làm có thể quy định dùng chung giữa các đơn vị lân cận: ',
}
const dau = (t: string): OWord => ({ t, doc: 'dau' })
const TIEP: OWord = { doc: 'tiep' }
const muc = (text: string, truoc = 6) => ({ text, dam: true, truoc, giuVoiSau: true })
const cotCuoi = (cot: number[]) => { cot[cot.length - 1] += RONG_CHU_NGANG - cot.reduce((a, b) => a + b, 0); return cot }

/** Ba ô cấp học / phân hiệu / dạng trường của dòng thứ i, gộp dọc các ô trùng nhau */
function oLoaiHinh(i: number): OWord[] {
  const l = LOAI_HINH_9530[i]
  const truoc = LOAI_HINH_9530[i - 1]
  const cungCap = truoc?.cap === l.cap
  if (!l.phanHieu) return [{ t: l.cap, span: 3, can: 'left' }, null, null]
  const cap: OWord = cungCap ? TIEP : { t: l.cap, doc: 'dau', can: 'left' }
  if (!l.dang) return [cap, { t: l.phanHieu, span: 2, can: 'left' }, null]
  return [cap, cungCap && truoc?.phanHieu === l.phanHieu ? TIEP : { t: l.phanHieu, doc: 'dau', can: 'left' }, { t: l.dang, can: 'left' }]
}

const C = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9'] as (keyof CotDieuTiet)[]
const giaTri = (c: CotDieuTiet): OWord[] => C.map((k) => so2(c[k]))
/** 4 dòng tiêu đề của bảng điều tiết; `n` cột đầu gộp thành một ô */
function tieuDeDieuTiet(ten: string, n: number): OWord[][] {
  const trong = Array.from({ length: n - 1 }, () => null)
  const t = TEN_COT_DIEU_TIET
  const dauCot: OWord[] = [{ t: ten, doc: 'dau', span: n }, ...trong]
  const tiep: OWord[] = [{ doc: 'tiep', span: n }, ...trong]
  return [
    [...dauCot, { t: 'Số nhân sự hỗ trợ giáo dục hiện có mặt (chỉ tính biên chế, không tính người đang hợp đồng lao động)', span: 5 }, null, null, null, null,
      { t: 'Số còn thiếu so với nhu cầu thực tế (bảo đảm phù hợp với phân tích yêu cầu công việc thực tế)', span: 4 }, null, null, null],
    [...tiep, dau(t.c1), dau(t.c2), { t: 'Số chưa bố trí đủ khối lượng công việc', span: 2 }, null, dau(t.c5), dau(t.c6), dau(t.c7), dau(t.c8), dau(t.c9)],
    [...tiep, TIEP, TIEP, t.c3, t.c4, TIEP, TIEP, TIEP, TIEP, TIEP],
    [{ t: '', span: n }, ...trong, '(1)', '(2)', '(3)', '(4)', '(5)', '(6)=(7)+\n(8)+(9)', '(7)', '(8)', '(9)'],
  ]
}

export function mau01(t: Truong9530, hieuTruong: string): VanBanWord {
  const kq: KetQua9530 = t.kq
  const nam = new Date().getFullYear()
  const bang11: BangWord = {
    cot: cotCuoi([4600, 2400, 5000, 0]), tieuDe: 1, co: 11, canTrai: [0, 1, 2],
    dong: [
      [{ t: 'Cấp học, loại hình cơ sở giáo dục', span: 3 }, null, null, 'Đánh dấu (x) vào ô tương ứng'],
      ...LOAI_HINH_9530.map((l, i): OWord[] => [...oLoaiHinh(i), { t: l.key === t.loaiHinh ? 'x' : '', dam: true }]),
    ],
  }
  const bang12: BangWord = {
    cot: cotCuoi([600, 3500, 900, 1000, 1100, 1100, 1300, 1300, 0]), tieuDe: 3, co: 11, canTrai: [1, 8], dongDam: [3],
    dong: [
      [dau('Stt'), dau(TT100), { t: 'Tổng số người có mặt', span: 4 }, null, null, null, { t: 'Số lượng dùng chung với cơ sở giáo dục khác', span: 2 }, null, dau('Số lượng giao kiêm nhiệm (Ghi rõ bao nhiêu người và giao vị trí nào kiêm nhiệm)')],
      [TIEP, TIEP, 'Tổng', 'Biên chế', 'Hợp đồng lao động', 'Hợp đồng dịch vụ', 'Thuộc biên chế của cơ sở giáo dục', 'Thuộc biên chế của cơ sở giáo dục khác', TIEP],
      ['', '(1)', '(2)=(3)+\n(4)+(5)', '(3)', '(4)', '(5)', '(6)', '(7)', '(8)'],
      ['', 'Tổng cộng', so2(kq.tong.tong), so2(kq.tong.bienChe), so2(kq.tong.hopDong), so2(kq.tong.dichVu), so2(kq.tong.chungCuaTruong), so2(kq.tong.chungNoiKhac), ''],
      ...kq.dong.map((d, i): OWord[] => [i + 1, tenViTri9530(d.ma), d.tong, d.bienChe, d.hopDong, d.dichVu, d.chungCuaTruong, d.chungNoiKhac, d.kiemNhiem]),
    ],
  }
  const dong2: OWord[][] = []
  kq.dong.filter((d) => d.khai.phuongAn !== 'KHONG').forEach((d, i) => {
    let dauTien = true
    for (const [ten, ds] of [['- Nhiệm vụ thường xuyên theo yêu cầu vị trí việc làm:', d.khai.thuongXuyen], ['- Nhiệm vụ phát sinh:', d.khai.phatSinh]] as const) {
      const viec = ds.length ? ds : [{ ten: '' }]
      viec.forEach((v, j) => {
        dong2.push([
          dauTien ? dau(String(i + 1)) : TIEP, dauTien ? { t: tenViTri9530(d.ma), doc: 'dau', can: 'left' } : TIEP,
          j === 0 ? { t: ten, doc: 'dau', can: 'left' } : TIEP, v.ten, 'gio' in v && v.gio ? so2(v.gio) : '',
        ])
        dauTien = false
      })
    }
    dong2.push([TIEP, TIEP, { t: 'Tổng thời gian trung bình làm việc của 01 ngày:', span: 2, dam: true, can: 'left' }, null, { t: so2(d.gio), dam: true }])
  })
  const bang2: BangWord = {
    cot: cotCuoi([600, 2400, 2500, 6900, 0]), tieuDe: 2, co: 11, canTrai: [1, 2, 3],
    dong: [
      ['STT', `${TT100} (không tính bảo vệ, phục vụ)`, 'Nhóm nhiệm vụ', 'Liệt kê chi tiết nhiệm vụ thực tế (không liệt kê nhiệm vụ kiêm nhiệm; liệt kê cả vị trí việc làm hiện chưa có người chuyên trách)', 'Thời gian trung bình thực hiện (giờ/ngày; làm tròn 02 chữ số thập phân)'],
      ['', '(1)', '(2)', '(3)', '(4)'],
      [{ t: 'A', dam: true }, { t: 'Mô tả nhiệm vụ theo từng vị trí việc làm', span: 4, dam: true, can: 'left' }, null, null, null],
      ...dong2,
      [{ t: 'B', dam: true }, { t: 'Tổng thời gian để thực hiện đủ khối lượng công việc hỗ trợ giáo dục theo chức năng, nhiệm vụ của đơn vị (tổng số giờ tại cột (4))', span: 3, dam: true, can: 'left' }, null, null, { t: so2(kq.B), dam: true }],
      [{ t: 'C', dam: true }, { t: 'Tổng số lượng người làm việc cần có để thực hiện đủ khối lượng công việc hỗ trợ giáo dục (bằng B/8)\n(Lưu ý: Số này không đồng nghĩa với số người cần có thực tế do còn có yêu cầu khác nhau về tính chất công việc, chuyên môn, nghiệp vụ, nhưng là căn cứ để đề xuất số nhân sự hỗ trợ giáo dục bảo đảm tiết kiệm nguồn nhân lực)', span: 3, can: 'left' }, null, null, { t: so2(kq.C), dam: true }],
    ],
  }
  const pa = (k: Parameters<typeof viTriTheoPhuongAn>[1]) => `${viTriTheoPhuongAn(kq, k).join('; ') || 'Không có'}.`
  return {
    ngang: true, coQuanChuQuan: 'UBND PHƯỜNG GIA VIÊN', coQuan: [tenDonViIn(t.dv.ten)], so: 'Số:        /BC-', ngay: `Gia Viên, ngày      tháng      năm ${nam}`,
    tenLoai: 'BÁO CÁO', trichYeu: 'Mô tả công việc, xác định số lượng và đề xuất phương án bố trí\nđối với nhân sự hỗ trợ giáo dục', coNoiDung: 13, gianDong: 1.1,
    doan: [
      muc('1. Thông tin chung'), muc('1.1. Thông tin về cấp học, loại hình cơ sở giáo dục', 0), { bang: bang11 },
      muc('1.2. Thông tin về thực trạng số lượng nhân sự hỗ trợ giáo dục'), { bang: bang12 },
      muc('2. Mô tả công việc, nhiệm vụ thực tế của từng vị trí việc làm nhân sự hỗ trợ giáo dục'), { text: 'Đơn vị tính: 01 ngày.', nghieng: true, giuVoiSau: true }, { bang: bang2 },
      muc('Đề xuất phương án quy định số lượng người làm việc:'),
      PA.chuyenTrach + pa('CHUYEN_TRACH'), PA.kiemNhiem + pa('KIEM_NHIEM'), PA.dungChung + pa('DUNG_CHUNG'),
      muc('3. Đề xuất bố trí, điều tiết đối với nhân sự hỗ trợ giáo dục'), { text: '(Đơn vị tính: người)', nghieng: true, giuVoiSau: true },
      { bang: { cot: cotCuoi([2300, 1100, 1200, 1200, 2100, 1400, 1150, 1200, 1200, 0]), tieuDe: 4, co: 11, coTieuDe: 10, canTrai: [0], dong: [...tieuDeDieuTiet('Tên trường', 1), [t.dv.ten, ...giaTri(kq.cot)]] } },
    ],
    noiNhan: ['- UBND phường (qua Phòng VHXH);', '- Lưu: VT.'], ky: ['HIỆU TRƯỞNG'], nguoiKy: hieuTruong,
  }
}

/** Lời đề xuất của một loại hình: bản Phòng VHXH sửa, chưa sửa thì theo số tự tổng hợp */
export const loiDeXuat = (n: NhomLoaiHinh9530, sua?: DeXuatPhuong9530) => ({
  chuyenTrach: sua?.chuyenTrach ?? n.chuyenTrach, kiemNhiem: sua?.kiemNhiem ?? n.kiemNhiem, dungChung: sua?.dungChung ?? n.dungChung,
})

export function mau02(th: TongHop9530, deXuat: DeXuatPhuong9530[]): VanBanWord {
  const nam = new Date().getFullYear()
  const bang11: BangWord = {
    cot: cotCuoi([2700, 1400, 2700, 1200, 0]), tieuDe: 1, co: 11, canTrai: [0, 1, 2, 4], dongDam: [1],
    dong: [
      [{ t: 'Cấp học, loại hình cơ sở giáo dục', span: 3 }, null, null, 'Tổng số cơ sở giáo dục thuộc thẩm quyền', 'Đề xuất phương án quy định số lượng người làm việc đối với từng vị trí nhân sự hỗ trợ giáo dục quy định tại Thông tư 100/2026/TT-BGDĐT'],
      [{ t: 'Tổng cộng', span: 3, can: 'left' }, null, null, th.soTruong, ''],
      ...th.nhom.map((n, i): OWord[] => {
        const l = loiDeXuat(n, deXuat.find((d) => d.id === n.key))
        const chu = n.truongs.length ? (['chuyenTrach', 'kiemNhiem', 'dungChung'] as const).map((k) => `${PA[k]}${l[k].trim() || 'Không có'}`).join('\n') : ''
        return [...oLoaiHinh(i), n.truongs.length, chu]
      }),
    ],
  }
  const bang12: BangWord = {
    cot: cotCuoi([600, 3000, 950, 850, 1000, 1000, 1900, 0]), tieuDe: 3, co: 11, canTrai: [1, 7], dongDam: [3],
    dong: [
      [dau('Stt'), dau(TT100), { t: 'Tổng số người có mặt', span: 4 }, null, null, null, dau('Số lượng dùng chung giữa các cơ sở giáo dục (tổng hợp theo số báo cáo tại cột (6) mục 1.2 Mẫu số 01)'), dau('Số lượng giao kiêm nhiệm (Ghi rõ bao nhiêu người và giao vị trí nào kiêm nhiệm)')],
      [TIEP, TIEP, 'Tổng', 'Biên chế', 'Hợp đồng lao động', 'Hợp đồng dịch vụ', TIEP, TIEP],
      ['', '(1)', '(2)=(3)+\n(4)+(5)', '(3)', '(4)', '(5)', '(6)', '(7)'],
      ['', 'Tổng cộng', th.tong.tong, th.tong.bienChe, th.tong.hopDong, th.tong.dichVu, th.tong.chung, ''],
      ...th.dong.map((d, i): OWord[] => [i + 1, tenViTri9530(d.ma), d.tong, d.bienChe, d.hopDong, d.dichVu, d.chung, d.kiemNhiem]),
    ],
  }
  const bang2: BangWord = {
    cot: cotCuoi([1900, 1150, 1650, 850, 950, 1000, 1550, 1050, 950, 900, 950, 0]), tieuDe: 4, co: 11, coTieuDe: 10, dongDam: [4],
    dong: [
      ...tieuDeDieuTiet('Cấp học, loại hình trường (phân loại theo mục 1.1)', 3),
      [{ t: 'Tổng cộng', span: 3, can: 'left' }, null, null, ...giaTri(th.tongCot)],
      ...th.nhom.map((n, i): OWord[] => [...oLoaiHinh(i), ...(n.truongs.length ? giaTri(n.cot) : C.map(() => ''))]),
    ],
  }
  return {
    ngang: true, coQuan: ['ỦY BAN NHÂN DÂN', 'PHƯỜNG GIA VIÊN'], so: 'Số:        /BC-UBND', ngay: `Gia Viên, ngày      tháng      năm ${nam}`,
    tenLoai: 'BÁO CÁO', trichYeu: 'Đề xuất phương án bố trí đối với nhân sự hỗ trợ giáo dục', coNoiDung: 13, gianDong: 1.1,
    doan: [
      muc('1. Đề xuất phương án quy định số lượng người làm việc (theo cơ sở giáo dục thuộc phạm vi quản lý)'),
      muc('1.1. Thông tin về cấp học, loại hình cơ sở giáo dục', 0), { bang: bang11 },
      muc('1.2. Thông tin về thực trạng số lượng nhân sự hỗ trợ giáo dục'), { bang: bang12 },
      muc('2. Đề xuất phương án bố trí, điều tiết đối với nhân sự hỗ trợ giáo dục'), { text: '(Đơn vị tính: người)', nghieng: true, giuVoiSau: true }, { bang: bang2 },
    ],
    noiNhan: ['- Sở Giáo dục và Đào tạo;', '- CT, các PCT UBND phường;', '- Lưu: VT, VHXH.'],
    ky: ['TM. ỦY BAN NHÂN DÂN', 'KT. CHỦ TỊCH', 'PHÓ CHỦ TỊCH'], nguoiKy: 'Nguyễn Chiến Vương',
  }
}

export const taiMau01 = (t: Truong9530, hieuTruong: string) => taiDocx(mau01(t, hieuTruong), `Mau 01 CV 9530 - ${t.dv.ten}`)
export const taiMau02 = (th: TongHop9530, deXuat: DeXuatPhuong9530[]) => taiDocx(mau02(th, deXuat), 'Mau 02 CV 9530 - UBND phuong Gia Vien')
