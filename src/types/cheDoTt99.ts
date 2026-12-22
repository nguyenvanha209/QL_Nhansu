// Rà soát chế độ làm việc của giáo viên phổ thông theo Thông tư 99/2026/TT-BGDĐT (thay TT 05/2025) - Công văn 8740/SGDĐT-TCCB mục 2.
// Mỗi trường tiểu học, THCS khai phân công của từng người (tiết dạy, kiêm nhiệm, tiết quy đổi) trong đợt rà soát;
// phần mềm đối chiếu định mức tiết dạy, cảnh báo kiêm nhiệm quá 02 nhiệm vụ, dạy vượt quá 50%.

/** Người dạy thay: trong trường thì có `vcId`; ngoài trường (dạy liên trường, hợp đồng) chỉ ghi tên */
export interface NguoiDayThay { vcId?: string; ten: string; tiet: number; /** Môn dạy thay (THCS, khi người nghỉ được phân công nhiều môn) */ mon?: string }

/** Nghỉ thai sản và người dạy thay */
export interface NghiThaiSan {
  /** 'YYYY-MM-DD' */
  tu: string
  den: string
  /** Số tuần dạy trong thời gian nghỉ - trường sửa theo kế hoạch năm học; trống = phần mềm ước tính */
  soTuan?: number
  /** Số tiết/tuần cần người dạy thay */
  tietCanThay: number
  /** Một hoặc nhiều người, cộng lại đủ `tietCanThay` */
  dayThay: NguoiDayThay[]
  ghiChu?: string
}

/** Phân công của một người trong tuần (tiết trung bình/tuần) */
export interface PhanCongGv {
  /** Số tiết thực dạy trung bình 01 tuần, không gồm tiết dạy thay người nghỉ thai sản; chưa khai = undefined */
  tietDay?: number
  /** Tiểu học: trong tietDay có bao nhiêu tiết buổi 2 (đã nằm trong tietDay, không cộng thêm) */
  tietBuoi2?: number
  /** Các môn người này dạy và số tiết/tuần từng môn (THCS: một giáo viên có thể dạy nhiều môn, cả Giáo dục địa phương, HĐTN-HN). Có khai thì `tietDay` = tổng các môn */
  tietTheoMon?: { ma: string; tiet: number }[]
  /** Nhiệm vụ kiêm nhiệm được giảm định mức (Điều 10, Điều 11, kiêm vị trí hỗ trợ) và số tiết giảm/tuần */
  nhiemVu?: { ma: string; tiet: number }[]
  /** Giáo viên nữ nuôi con dưới 12 tháng tuổi (Điều 12 khoản 1) */
  conNho?: boolean
  /** Tiết quy đổi khác trung bình/tuần (Điều 13: bồi dưỡng học sinh giỏi, dạy minh họa, báo cáo viên..., dạy liên trường) */
  tietKhac?: number
  /** Tiểu học: trường xác nhận cán bộ quản lý, Tổng phụ trách Đội dạy trực tiếp trên lớp số tiết đã ghi ở Tiết dạy */
  dayTrucTiep?: boolean
  /** Phó hiệu trưởng được phân công phụ trách điểm trường (Điều 9 khoản 3 điểm b) */
  diemTruong?: boolean
  nghiThaiSan?: NghiThaiSan
  ghiChu?: string
}

export interface TietBuoi2 { ma: string; tiet: number }

/** Loại hợp đồng của giáo viên ngoài hồ sơ nhân sự */
export type LoaiHopDongTt99 = 'HOP_DONG_TRUONG' | 'HOP_DONG_235' | 'THINH_GIANG' | 'LIEN_KET'
export const LOAI_HOP_DONG_TT99: Record<LoaiHopDongTt99, string> = {
  HOP_DONG_TRUONG: 'Hợp đồng trường tự ký',
  HOP_DONG_235: 'Hợp đồng NĐ 235/2026',
  THINH_GIANG: 'Thỉnh giảng',
  LIEN_KET: 'Liên kết (trung tâm, đơn vị ngoài)',
}

/** Giáo viên hợp đồng chưa có trong hồ sơ nhân sự, trường thêm thẳng vào bản khai TT 99. Phân công lưu ở `gv` theo id `hd_...` */
export interface GvHopDongTt99 {
  id: string
  hoTen: string
  /** Mã môn dạy chính (MON_GIANG_DAY) */
  mon?: string
  loai: LoaiHopDongTt99
  ghiChu?: string
}

/** Bản khai của một trường trong một đợt: vừa là bản đang nhập (lưu), vừa là bản đã gửi (có guiLuc) */
export interface PhanCongTt99 {
  /** `${dotId}__${donViId}` */
  id: string
  dotId: string
  donViId: string
  /** Theo id viên chức */
  gv: Record<string, PhanCongGv>
  /** Tiểu học: tiết buổi 2 của cả trường dạy những nội dung nào (mã ở NOI_DUNG_BUOI_2) và số tiết/tuần */
  buoi2?: TietBuoi2[]
  /** Giáo viên hợp đồng ngoài hồ sơ nhân sự (thỉnh giảng, liên kết, hợp đồng trường chưa nhập hồ sơ) */
  hopDong?: GvHopDongTt99[]
  /** Văn bản của hiệu trưởng quy định tiết giảm, tiết quy đổi (Điều 4 khoản 7 - phải gửi cơ quan quản lý trực tiếp) */
  soVanBan?: string
  ngayVanBan?: string
  ghiChu?: string
  nguoiLuu?: string
  updatedAt: string
  guiLuc?: string
  nguoiGui?: string
}
