import type { BaoCao9530, DieuTiet9530, DieuTietPhuong9530, KhaiViTri9530, PhuongAn9530, SoNguoi9530, Viec9530 } from '@/types/cv9530'
import type { DonVi } from '@/types/donVi'
import type { VienChuc } from '@/types/vienChuc'
import { duocTinhSoLieu, laVienChucBienChe } from '@/types/vienChuc'
import type { CapHoc, ChucDanhTra } from './dinhMuc'
import { type KiemSoat9530, NGUOI_KIEM_KHAC, kiemSoat9530 } from './kiemSoat9530'
import { doanCongViec, nhomCoBan } from './nhomViTri'

// Công văn 9530/BGDĐT-NGCBQLGD ngày 24/12/2026: danh mục vị trí, gợi ý nhiệm vụ, phép tính và kiểm tra của Mẫu số 01, 02.

const GIO_NGAY = 8
export const lam2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100
export const so2 = (v: number | undefined) => lam2(v ?? 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 })

// ── Loại hình cơ sở giáo dục (mục 1.1) ──
export interface LoaiHinh9530 { key: string; cap: string; phanHieu?: string; dang?: string }
const CO = 'Có phân hiệu'
const KHONG = 'Không có phân hiệu'
const bon = (ma: string, cap: string, dacBiet: string, thuong: string): LoaiHinh9530[] => [
  { key: `${ma}_PH_DB`, cap, phanHieu: CO, dang: dacBiet },
  { key: `${ma}_PH`, cap, phanHieu: CO, dang: thuong },
  { key: `${ma}_KPH_DB`, cap, phanHieu: KHONG, dang: dacBiet },
  { key: `${ma}_KPH`, cap, phanHieu: KHONG, dang: thuong },
]
export const LOAI_HINH_9530: LoaiHinh9530[] = [
  { key: 'MAM_NON_PH', cap: 'Trường mầm non', phanHieu: CO },
  { key: 'MAM_NON_KPH', cap: 'Trường mầm non', phanHieu: KHONG },
  ...bon('TIEU_HOC', 'Trường tiểu học', 'Là trường phổ thông dân tộc bán trú', 'Không phải là trường phổ thông dân tộc bán trú'),
  ...bon('THCS', 'Trường trung học cơ sở hoặc trường phổ thông nhiều cấp học có cấp học cao nhất là cấp trung học cơ sở',
    'Là trường phổ thông dân tộc bán trú hoặc dân tộc nội trú hoặc phổ thông nội trú', 'Là trường thường'),
  ...bon('THPT', 'Trường trung học phổ thông hoặc trường phổ thông nhiều cấp học có cấp học cao nhất là cấp trung học phổ thông',
    'Là trường phổ thông dân tộc nội trú hoặc phổ thông nội trú', 'Là trường thường'),
  { key: 'KHUYET_TAT', cap: 'Trường dành cho người khuyết tật' },
  { key: 'GDTX', cap: 'Trung tâm giáo dục thường xuyên hoặc trung tâm giáo dục nghề nghiệp - giáo dục thường xuyên' },
]
/** Phường không có trường dân tộc bán trú, nội trú nên chỉ phân biệt theo phân hiệu */
export const loaiHinhCua = (cap: CapHoc, soPhanHieu: number) => `${cap}_${soPhanHieu > 0 ? 'PH' : 'KPH'}`
export const tenLoaiHinh = (key: string) => {
  const x = LOAI_HINH_9530.find((l) => l.key === key)
  const cap = key.startsWith('THCS') ? 'Trường trung học cơ sở' : x?.cap
  return [cap, x?.phanHieu?.toLowerCase()].filter(Boolean).join(', ')
}

// ── Danh mục vị trí việc làm hỗ trợ giáo dục theo TT 100 ──
const TEN_VI_TRI: Record<string, string> = {
  KE_TOAN: 'Kế toán', VAN_THU: 'Văn thư', THU_QUY: 'Thủ quỹ', THU_VIEN: 'Thư viện', GIAO_VU: 'Giáo vụ', THIET_BI: 'Thiết bị, thí nghiệm',
  TU_VAN: 'Tư vấn học sinh', HO_TRO_KT: 'Hỗ trợ giáo dục người khuyết tật', CNTT_CDS: 'Ứng dụng công nghệ thông tin và chuyển đổi số',
  Y_TE: 'Y tế trường học', NAU_AN: 'Cấp dưỡng', HT_HDGD: 'Hỗ trợ tổ chức hoạt động giáo dục', QLHS: 'Quản lý học sinh',
  LUU_TRU: 'Lưu trữ', QUAN_TRI_CS: 'Quản trị công sở', TCCB_TDKT: 'Tổ chức cán bộ, thi đua khen thưởng', KHAC: 'Chưa rõ công việc',
}
const THU_TU = Object.keys(TEN_VI_TRI)
const VI_TRI_CAP: Record<CapHoc, string[]> = {
  MAM_NON: ['KE_TOAN', 'VAN_THU', 'THU_QUY', 'THU_VIEN', 'HO_TRO_KT', 'CNTT_CDS', 'Y_TE', 'NAU_AN', 'HT_HDGD'],
  TIEU_HOC: ['KE_TOAN', 'VAN_THU', 'THU_QUY', 'THU_VIEN', 'GIAO_VU', 'TU_VAN', 'HO_TRO_KT', 'CNTT_CDS', 'Y_TE', 'NAU_AN', 'QLHS'],
  THCS: ['KE_TOAN', 'VAN_THU', 'THU_QUY', 'THU_VIEN', 'GIAO_VU', 'THIET_BI', 'TU_VAN', 'HO_TRO_KT', 'CNTT_CDS', 'Y_TE', 'NAU_AN', 'QLHS'],
}
/** Vị trí TT 100 không quy định cho cấp học mà vẫn có người làm: mã thêm tiền tố, đứng dòng riêng (anh Hạ chốt 26/12/2026) */
const NGOAI = 'K_'
export const laNgoaiTt100 = (ma: string) => ma.startsWith(NGOAI)
const maGoc = (ma: string) => (laNgoaiTt100(ma) ? ma.slice(NGOAI.length) : ma)
export const tenViTriNgan = (ma: string) => TEN_VI_TRI[maGoc(ma)] ?? maGoc(ma)
export const tenViTri9530 = (ma: string) => (laNgoaiTt100(ma) ? `Vị trí khác TT 100 không quy định: ${tenViTriNgan(ma)}` : tenViTriNgan(ma))
const thuTu = (ma: string) => (laNgoaiTt100(ma) ? 100 : 0) + THU_TU.indexOf(maGoc(ma))
const sapViTri = (ds: Iterable<string>) => [...new Set(ds)].sort((a, b) => thuTu(a) - thuTu(b))

/** Số người hỗ trợ giáo dục đang công tác theo hồ sơ (bảo vệ, lao công, phục vụ không thuộc diện báo cáo) */
export function soNguoiHoTro(cap: CapHoc, nhanSu: VienChuc[], layCd: (id?: string) => ChucDanhTra | undefined): Record<string, SoNguoi9530> {
  const ra: Record<string, SoNguoi9530> = {}
  for (const v of nhanSu) {
    const cd = layCd(v.chucDanhId)
    if (!duocTinhSoLieu(v) || nhomCoBan(v, cd?.nhom) !== 'NHAN_VIEN') continue
    const cv = v.congViec ?? doanCongViec(v.nhiemVuChinh, cd?.ten) ?? 'KHAC'
    if (cv === 'BAO_VE' || cv === 'LAO_CONG') continue
    const ma = VI_TRI_CAP[cap].includes(cv) ? cv : NGOAI + cv
    const o = (ra[ma] ??= { bienChe: 0, hopDong: 0 })
    if (laVienChucBienChe(v.loaiLaoDong)) o.bienChe++
    else o.hopDong++
  }
  return ra
}
export const dsViTri = (cap: CapHoc, so: Record<string, SoNguoi9530>) =>
  sapViTri([...VI_TRI_CAP[cap], ...Object.keys(so).filter((m) => so[m].bienChe + so[m].hopDong > 0)])

// ── Gợi ý nhiệm vụ: chỉ gợi ý tên việc, số giờ để trống cho trường tự khai (anh Hạ chốt 26/12/2026) ──
const GOI_Y: Record<string, [string[], string[]]> = {
  KE_TOAN: [
    ['Lập, kiểm tra chứng từ thu, chi; ghi sổ và hạch toán trên phần mềm kế toán', 'Tính, chi trả lương, phụ cấp và các khoản đóng góp theo lương', 'Theo dõi các khoản thu, giao dịch với kho bạc, ngân hàng', 'Quản lý hồ sơ, sổ sách tài sản, công cụ, dụng cụ'],
    ['Lập dự toán, quyết toán, báo cáo tài chính theo kỳ', 'Phục vụ thanh tra, kiểm tra, kiểm kê tài sản, mua sắm, sửa chữa'],
  ],
  VAN_THU: [
    ['Tiếp nhận, đăng ký, chuyển giao văn bản đến trên hệ thống quản lý văn bản', 'Kiểm tra thể thức, đăng ký, phát hành văn bản đi; quản lý con dấu', 'Tiếp nhận hồ sơ, cấp giấy xác nhận cho học sinh, phụ huynh, viên chức', 'Sắp xếp, lưu giữ hồ sơ, tài liệu của trường'],
    ['Phục vụ hội họp, tuyển sinh, chuyển trường', 'Lập hồ sơ lưu trữ, nộp lưu cuối năm'],
  ],
  THU_QUY: [
    ['Thu, chi, bảo quản tiền mặt; ghi sổ quỹ', 'Đối chiếu quỹ với kế toán, nộp và rút tiền tại ngân hàng, kho bạc'],
    ['Kiểm kê quỹ định kỳ, đột xuất'],
  ],
  THU_VIEN: [
    ['Phục vụ đọc, mượn, trả sách tại thư viện', 'Xử lý nghiệp vụ, sắp xếp, bảo quản sách, tài liệu', 'Tổ chức tiết đọc, giới thiệu sách', 'Cập nhật sổ sách, phần mềm thư viện'],
    ['Tổ chức ngày hội đọc sách, sự kiện của thư viện', 'Kiểm kê, thanh lý, bổ sung sách; phục vụ sách giáo khoa đầu năm'],
  ],
  GIAO_VU: [
    ['Quản lý hồ sơ học sinh, cập nhật cơ sở dữ liệu ngành, học bạ', 'Theo dõi chuyên cần, thời khóa biểu, phân công dạy thay', 'Tổng hợp số liệu, báo cáo về học sinh, chuyên môn', 'Tiếp nhận, giải quyết yêu cầu của học sinh, phụ huynh về hồ sơ'],
    ['Tuyển sinh, chuyển trường, xét hoàn thành chương trình, tốt nghiệp', 'Phục vụ kiểm tra định kỳ, thi, tổng kết'],
  ],
  THIET_BI: [
    ['Chuẩn bị, cho mượn, thu hồi thiết bị dạy học theo kế hoạch của giáo viên', 'Chuẩn bị, hỗ trợ giờ thực hành, thí nghiệm; vệ sinh phòng bộ môn', 'Bảo quản thiết bị, hóa chất; ghi sổ theo dõi'],
    ['Kiểm kê, sửa chữa, đề xuất mua sắm, thanh lý thiết bị', 'Phục vụ hội giảng, thi thí nghiệm thực hành'],
  ],
  TU_VAN: [
    ['Tiếp nhận, tư vấn trực tiếp cho học sinh', 'Theo dõi, hỗ trợ học sinh có khó khăn tâm lý; phối hợp giáo viên chủ nhiệm, phụ huynh', 'Ghi chép, quản lý hồ sơ tư vấn'],
    ['Tổ chức chuyên đề, truyền thông về tâm lý, phòng chống bạo lực học đường', 'Xử lý tình huống khẩn cấp, chuyển tuyến'],
  ],
  HO_TRO_KT: [
    ['Hỗ trợ người học khuyết tật trong giờ học, sinh hoạt', 'Phối hợp giáo viên lập, thực hiện kế hoạch giáo dục cá nhân', 'Theo dõi sự tiến bộ, trao đổi với gia đình'],
    ['Đánh giá định kỳ, lập hồ sơ người học khuyết tật'],
  ],
  CNTT_CDS: [
    ['Vận hành, khắc phục sự cố máy tính, mạng, màn hình, phòng máy', 'Quản trị cổng thông tin, tài khoản và các phần mềm của trường', 'Hỗ trợ giáo viên, nhân viên dùng phần mềm, học liệu số', 'Bảo đảm an toàn, sao lưu dữ liệu'],
    ['Phục vụ họp, dạy học, thi trực tuyến', 'Triển khai phần mềm mới, tập huấn'],
  ],
  Y_TE: [
    ['Trực, sơ cứu, chăm sóc sức khỏe ban đầu tại trường', 'Kiểm tra vệ sinh trường lớp, an toàn thực phẩm, nước uống', 'Theo dõi sức khỏe, cập nhật hồ sơ y tế', 'Quản lý thuốc, vật tư y tế'],
    ['Phối hợp khám sức khỏe, tiêm chủng, phòng chống dịch', 'Truyền thông, báo cáo y tế trường học, bảo hiểm y tế'],
  ],
  NAU_AN: [
    ['Tiếp nhận, kiểm tra, sơ chế thực phẩm', 'Chế biến, chia bữa ăn', 'Lưu mẫu thức ăn, ghi sổ kiểm thực', 'Vệ sinh bếp, dụng cụ ăn uống'],
    ['Tổng vệ sinh bếp, phục vụ kiểm tra, ngày hội'],
  ],
  HT_HDGD: [
    ['Hỗ trợ đón, trả trẻ; hỗ trợ giờ ăn, giờ ngủ, vệ sinh', 'Hỗ trợ chuẩn bị đồ dùng, môi trường hoạt động'],
    ['Hỗ trợ hoạt động ngoại khóa, lễ hội'],
  ],
  QLHS: [
    ['Quản lý, giám sát học sinh giờ ăn, giờ nghỉ trưa và ngoài giờ học', 'Theo dõi nền nếp, phối hợp giáo viên chủ nhiệm, phụ huynh'],
    ['Xử lý tình huống phát sinh, hỗ trợ hoạt động tập thể'],
  ],
  LUU_TRU: [['Thu thập, chỉnh lý, bảo quản, phục vụ khai thác hồ sơ lưu trữ'], ['Lập danh mục, nộp lưu, tiêu hủy tài liệu hết giá trị']],
  QUAN_TRI_CS: [['Quản lý, vận hành cơ sở vật chất, điện, nước', 'Theo dõi sửa chữa, bảo dưỡng'], ['Phục vụ sự kiện, hội họp']],
  TCCB_TDKT: [
    ['Quản lý, cập nhật hồ sơ viên chức, người lao động', 'Theo dõi nâng lương, phụ cấp, chế độ chính sách', 'Theo dõi thi đua, khen thưởng'],
    ['Lập hồ sơ xét nâng lương, đánh giá, xếp loại, thi đua cuối năm học'],
  ],
}
const viecGoiY = (ds: string[] | undefined): Viec9530[] => (ds ?? []).map((ten) => ({ ten }))
/** Bản khai cũ ghi vị trí kiêm bằng lời: nhận ra tên vị trí trong câu */
const CHU_KIEM: [RegExp, string][] = [
  [/kế toán/i, 'KE_TOAN'], [/văn thư/i, 'VAN_THU'], [/thủ quỹ/i, 'THU_QUY'], [/thư viện/i, 'THU_VIEN'], [/giáo vụ/i, 'GIAO_VU'], [/thiết bị/i, 'THIET_BI'],
  [/y tế/i, 'Y_TE'], [/giáo viên|\bGV|tổng phụ trách/i, 'GIAO_VIEN'], [/hiệu trưởng|hiệu phó|quản lý trường/i, 'CBQL'],
]
const doanKiemBoi = (chu = '') => CHU_KIEM.filter(([mau]) => mau.test(chu)).map(([, ma]) => ma)
export const tenNguoiKiem = (ma: string) => NGUOI_KIEM_KHAC[ma] ?? tenViTriNgan(ma)
const ghiKiem = (k: KhaiViTri9530) => (k.ghiKiemNhiem?.trim() || (k.kiemBoi ?? []).map(tenNguoiKiem).join(', '))
/** Phần khai của một vị trí; việc chưa khai lần nào thì hiện gợi ý */
export const khaiCua = (b: Pick<BaoCao9530, 'viTri'>, ma: string): KhaiViTri9530 & Required<Pick<KhaiViTri9530, 'thuongXuyen' | 'phatSinh' | 'kiemBoi'>> => {
  const k = b.viTri[ma] ?? {}
  const g = GOI_Y[maGoc(ma)]
  return { ...k, thuongXuyen: k.thuongXuyen ?? viecGoiY(g?.[0]), phatSinh: k.phatSinh ?? viecGoiY(g?.[1]), kiemBoi: k.kiemBoi ?? doanKiemBoi(k.ghiKiemNhiem).filter((m) => m !== ma) }
}

export const PHUONG_AN_9530: { key: PhuongAn9530; ten: string }[] = [
  { key: 'CHUYEN_TRACH', ten: 'Bố trí người chuyên trách' },
  { key: 'KIEM_NHIEM', ten: 'Kiêm nhiệm tại trường' },
  { key: 'DUNG_CHUNG', ten: 'Dùng chung với trường lân cận' },
  { key: 'KHONG', ten: 'Không phát sinh công việc' },
]

const tongGio = (ds: Viec9530[]) => lam2(ds.reduce((t, v) => t + (v.gio ?? 0), 0))
/** Chưa chọn phương án (hoặc đã bỏ chọn) thì chưa tính giờ; giờ đã ghi vẫn giữ để chọn lại là hiện */
export const gioViTri = (k: KhaiViTri9530) => (!k.phuongAn || k.phuongAn === 'KHONG' ? 0 : lam2(tongGio(k.thuongXuyen ?? []) + tongGio(k.phatSinh ?? [])))

/** Các cột (1) - (9) của mục 3 Mẫu số 01 */
export interface CotDieuTiet { c1: number; c2: number; c3: number; c4: number; c5: number; c6: number; c7: number; c8: number; c9: number }
export const COT_0: CotDieuTiet = { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0, c6: 0, c7: 0, c8: 0, c9: 0 }
export const TEN_COT_DIEU_TIET: Record<keyof CotDieuTiet, string> = {
  c1: 'Tổng số hiện có mặt', c2: 'Số đã bố trí đủ khối lượng công việc', c3: 'Số người chưa bố trí đủ khối lượng công việc',
  c4: 'Số giờ trong 01 ngày chưa dùng hết (của những người chưa bố trí đủ khối lượng công việc) có thể bố trí dùng chung ở đơn vị khác / 8 giờ',
  c5: 'Số thừa hoặc không thể bố trí vị trí việc làm và có nhu cầu điều chuyển sang đơn vị khác', c6: 'Tổng số còn thiếu',
  c7: 'Cần hợp đồng lao động để làm việc chuyên trách tại đơn vị', c8: 'Cần điều chuyển từ đơn vị khác để làm việc chuyên trách tại đơn vị',
  c9: 'Số giờ lao động trong 01 ngày cần đơn vị khác bố trí dùng chung / 8 giờ',
}
export const congCot = (a: CotDieuTiet, b: CotDieuTiet): CotDieuTiet =>
  Object.fromEntries((Object.keys(COT_0) as (keyof CotDieuTiet)[]).map((k) => [k, lam2(a[k] + b[k])])) as unknown as CotDieuTiet

/** Đổi phần khai mục 3 (giờ/ngày) thành các cột lên biểu (chia 8) */
export function cotTuDieuTiet(bienChe: number, dt: DieuTiet9530): CotDieuTiet {
  const c7 = dt.canHopDong ?? 0
  const c8 = dt.canDieuChuyenDen ?? 0
  const c9 = lam2((dt.gioCanDungChung ?? 0) / GIO_NGAY)
  return { c1: bienChe, c2: dt.du ?? 0, c3: dt.chuaDu ?? 0, c4: lam2((dt.gioChuaDung ?? 0) / GIO_NGAY), c5: dt.dieuChuyenDi ?? 0, c6: lam2(c7 + c8 + c9), c7, c8, c9 }
}

export interface DongViTri { ma: string; bienChe: number; hopDong: number; dichVu: number; tong: number; chungCuaTruong: number; chungNoiKhac: number; kiemNhiem: string; gio: number; khai: ReturnType<typeof khaiCua> }
export interface KetQua9530 { dong: DongViTri[]; tong: Omit<DongViTri, 'ma' | 'khai' | 'kiemNhiem'>; B: number; C: number; cot: CotDieuTiet; dieuTiet: DieuTiet9530; loi: string[]; luuY: string[]; kiemSoat: KiemSoat9530 }

/** Lý do phải là một câu có nội dung, không chỉ vài ký tự */
export const daGiaiTrinh = (chu?: string) => (chu ?? '').trim().length >= 10

export function tinh9530(cap: CapHoc, so: Record<string, SoNguoi9530>, bao: Pick<BaoCao9530, 'viTri' | 'dieuTiet' | 'giaiTrinh'>): KetQua9530 {
  const dong = dsViTri(cap, so).map((ma): DongViTri => {
    const khai = khaiCua(bao, ma)
    const { bienChe, hopDong } = so[ma] ?? { bienChe: 0, hopDong: 0 }
    const dichVu = khai.hdDichVu ?? 0
    return {
      ma, khai, bienChe, hopDong, dichVu, tong: bienChe + hopDong + dichVu, chungCuaTruong: khai.chungCuaTruong ?? 0, chungNoiKhac: khai.chungNoiKhac ?? 0,
      kiemNhiem: khai.soKiemNhiem ? [`${khai.soKiemNhiem} người`, ghiKiem(bao.viTri[ma] ?? {})].filter(Boolean).join(': ') : '', gio: gioViTri(khai),
    }
  })
  const cong = (k: 'bienChe' | 'hopDong' | 'dichVu' | 'tong' | 'chungCuaTruong' | 'chungNoiKhac' | 'gio') => lam2(dong.reduce((t, d) => t + d[k], 0))
  const tong = { bienChe: cong('bienChe'), hopDong: cong('hopDong'), dichVu: cong('dichVu'), tong: cong('tong'), chungCuaTruong: cong('chungCuaTruong'), chungNoiKhac: cong('chungNoiKhac'), gio: cong('gio') }
  const B = tong.gio
  const C = lam2(B / GIO_NGAY)
  // Vị trí đang do hợp đồng lao động đảm nhiệm tính vào cột (7) (anh Hạ chốt 26/12/2026); trường sửa được
  const dt: DieuTiet9530 = { ...bao.dieuTiet, canHopDong: bao.dieuTiet.canHopDong ?? tong.hopDong }
  const cot = cotTuDieuTiet(tong.bienChe, dt)

  const loi: string[] = []
  const luuY: string[] = []
  const thieu = (loc: (d: DongViTri) => boolean) => dong.filter(loc).map((d) => tenViTriNgan(d.ma)).join('; ')
  const them = (chu: string, ds: string) => { if (ds) loi.push(`${chu}: ${ds}`) }
  const coViec = (d: DongViTri) => d.khai.phuongAn !== undefined && d.khai.phuongAn !== 'KHONG'
  const viec = (d: DongViTri) => [...d.khai.thuongXuyen, ...d.khai.phatSinh]
  them('Chưa chọn phương án bố trí', thieu((d) => !d.khai.phuongAn))
  them('Chưa liệt kê nhiệm vụ', thieu((d) => coViec(d) && !viec(d).length))
  them('Còn nhiệm vụ chưa ghi tên hoặc số giờ (việc không có ở trường thì xóa dòng)', thieu((d) => coViec(d) && viec(d).some((v) => !v.ten.trim() || !((v.gio ?? 0) > 0))))
  them('Có người giao kiêm nhiệm nhưng chưa ghi vị trí nào kiêm nhiệm', thieu((d) => d.khai.phuongAn !== 'KIEM_NHIEM' && !!d.khai.soKiemNhiem && !d.khai.kiemBoi.length))
  // Giáo viên, nhân viên của trường kiêm việc ngay tại trường thì ghi cột (8); nhiều trường ghi nhầm sang cột (6)
  const nhamCot6 = (d: DongViTri) => d.chungCuaTruong > d.bienChe && d.khai.phuongAn === 'KIEM_NHIEM'
  them('Ghi nhầm cột: người của trường kiêm việc tại trường thì xóa số ở cột (6), ghi số người vào cột (8)', thieu(nhamCot6))
  them('Cột (6) nhiều hơn biên chế của vị trí. Cột này chỉ ghi người của trường đang làm thêm cho trường khác', thieu((d) => d.chungCuaTruong > d.bienChe && !nhamCot6(d)))
  const kiemSoat = kiemSoat9530(dong, dt, tenNguoiKiem)
  loi.push(...kiemSoat.loi)
  const chuaNeuLyDo = kiemSoat.giaiTrinh.filter((g) => !daGiaiTrinh(bao.giaiTrinh?.[g.ma])).length
  if (chuaNeuLyDo) loi.push(`Mục 3: còn ${chuaNeuLyDo} nội dung chưa ghi lý do`)
  luuY.push(...kiemSoat.luuY)

  const coNguoiKhongViec = thieu((d) => d.khai.phuongAn === 'KHONG' && d.tong > 0)
  if (coNguoiKhongViec) luuY.push(`Đang có người nhưng chọn không phát sinh công việc: ${coNguoiKhongViec}`)
  const chuaRo = so[`${NGOAI}KHAC`]
  if (chuaRo) luuY.push(`${chuaRo.bienChe + chuaRo.hopDong} nhân viên chưa rõ công việc: chọn "Công việc cụ thể" trong hồ sơ để đếm đúng vị trí`)
  return { dong, tong, B, C, cot, dieuTiet: dt, loi, luuY, kiemSoat }
}

/** Ba dòng đề xuất cuối mục 2 Mẫu số 01 */
export const viTriTheoPhuongAn = (kq: KetQua9530, pa: PhuongAn9530) => kq.dong.filter((d) => d.khai.phuongAn === pa).map((d) => tenViTriNgan(d.ma))

// ── Mẫu số 02 ──
export interface Truong9530 {
  dv: DonVi
  cap: CapHoc
  loaiHinh: string
  bao?: BaoCao9530
  daGui: boolean
  so: Record<string, SoNguoi9530>
  kq: KetQua9530
  /** Phường đề xuất khác số trường khai */
  phuong?: DieuTietPhuong9530
}
/** Đề xuất của phường còn dùng được: đúng bản trường đang gửi */
export const phuongConDung = (t: Truong9530) => (t.daGui && t.phuong?.dieuTiet && t.phuong.theoBan === t.bao?.guiLuc ? t.phuong : undefined)
/** Các cột lên Mẫu số 02 của một trường: số phường đề xuất, chưa có thì số trường khai */
export const cotPhuong = (t: Truong9530): CotDieuTiet => { const p = phuongConDung(t); return p ? cotTuDieuTiet(t.kq.cot.c1, p.dieuTiet!) : t.kq.cot }
export interface NhomLoaiHinh9530 { key: string; truongs: Truong9530[]; daGui: number; cot: CotDieuTiet; chuyenTrach: string; kiemNhiem: string; dungChung: string }
export interface DongPhuong { ma: string; tong: number; bienChe: number; hopDong: number; dichVu: number; chung: number; kiemNhiem: string }
/** `tongKhai`: cộng số trường khai; `tongCot` và cột của từng nhóm: số lên Mẫu số 02, đã theo đề xuất của phường */
export interface TongHop9530 { nhom: NhomLoaiHinh9530[]; tongKhai: CotDieuTiet; tongCot: CotDieuTiet; dong: DongPhuong[]; tong: Omit<DongPhuong, 'ma' | 'kiemNhiem'>; soTruong: number; daGui: number }

/** Chỉ cộng phần khai của trường đã gửi; trường chưa gửi mới có số biên chế, hợp đồng theo hồ sơ ở mục 1.2 */
export function tongHop9530(ds: Truong9530[]): TongHop9530 {
  const nhom = LOAI_HINH_9530.map((l): NhomLoaiHinh9530 => {
    const truongs = ds.filter((t) => t.loaiHinh === l.key)
    const gui = truongs.filter((t) => t.daGui)
    const chu = (pa: PhuongAn9530) => {
      const dem = new Map<string, number>()
      gui.forEach((t) => t.kq.dong.filter((d) => d.khai.phuongAn === pa).forEach((d) => dem.set(d.ma, (dem.get(d.ma) ?? 0) + 1)))
      return sapViTri(dem.keys()).map((ma) => `${tenViTriNgan(ma)}${dem.get(ma)! < gui.length ? ` (${dem.get(ma)}/${gui.length} trường)` : ''}`).join('; ')
    }
    return {
      key: l.key, truongs, daGui: gui.length, cot: gui.reduce((t, x) => congCot(t, cotPhuong(x)), COT_0),
      chuyenTrach: chu('CHUYEN_TRACH'), kiemNhiem: chu('KIEM_NHIEM'), dungChung: chu('DUNG_CHUNG'),
    }
  })
  const dong = sapViTri(ds.flatMap((t) => t.kq.dong.map((d) => d.ma))).map((ma): DongPhuong => {
    const o: DongPhuong = { ma, tong: 0, bienChe: 0, hopDong: 0, dichVu: 0, chung: 0, kiemNhiem: '' }
    const kn: string[] = []
    let soKn = 0
    for (const t of ds) {
      const d = t.kq.dong.find((x) => x.ma === ma)
      if (!d) continue
      o.bienChe += d.bienChe
      o.hopDong += d.hopDong
      if (!t.daGui) continue
      o.dichVu += d.dichVu
      o.chung += d.chungCuaTruong
      if (d.khai.soKiemNhiem) { soKn += d.khai.soKiemNhiem; kn.push(`${t.dv.ten}: ${d.kiemNhiem.replace(/: (.*)$/s, ' ($1)')}`) }
    }
    o.tong = o.bienChe + o.hopDong + o.dichVu
    o.kiemNhiem = soKn ? `Tổng ${soKn} người\n${kn.join('\n')}` : ''
    return o
  })
  const cong = (k: 'tong' | 'bienChe' | 'hopDong' | 'dichVu' | 'chung') => dong.reduce((t, d) => t + d[k], 0)
  return {
    nhom, dong, tongKhai: ds.filter((t) => t.daGui).reduce((t, x) => congCot(t, x.kq.cot), COT_0), tongCot: nhom.reduce((t, n) => congCot(t, n.cot), COT_0), soTruong: ds.length, daGui: ds.filter((t) => t.daGui).length,
    tong: { tong: cong('tong'), bienChe: cong('bienChe'), hopDong: cong('hopDong'), dichVu: cong('dichVu'), chung: cong('chung') },
  }
}
