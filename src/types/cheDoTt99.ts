// Rà soát chế độ làm việc của giáo viên phổ thông theo Thông tư 99/2026/TT-BGDĐT (thay TT 05/2025) - Công văn 8740/SGDĐT-TCCB mục 2.
// Mỗi trường tiểu học, THCS khai phân công của từng người (tiết dạy, kiêm nhiệm, tiết quy đổi) trong đợt rà soát;
// phần mềm đối chiếu định mức tiết dạy, cảnh báo kiêm nhiệm quá 02 nhiệm vụ, dạy vượt quá 50%.

/** Phân công của một người trong tuần (tiết trung bình/tuần) */
export interface PhanCongGv {
  /** Số tiết thực dạy trung bình 01 tuần; chưa khai = undefined */
  tietDay?: number
  /** Nhiệm vụ kiêm nhiệm được giảm định mức (Điều 10, Điều 11, kiêm vị trí hỗ trợ) và số tiết giảm/tuần */
  nhiemVu?: { ma: string; tiet: number }[]
  /** Giáo viên nữ nuôi con dưới 12 tháng tuổi (Điều 12 khoản 1) */
  conNho?: boolean
  /** Tiết quy đổi khác trung bình/tuần (Điều 13: bồi dưỡng học sinh giỏi, dạy minh họa, báo cáo viên..., dạy liên trường) */
  tietKhac?: number
  /** Phó hiệu trưởng được phân công phụ trách điểm trường (Điều 9 khoản 3 điểm b) */
  diemTruong?: boolean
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
  /** Văn bản của hiệu trưởng quy định tiết giảm, tiết quy đổi (Điều 4 khoản 7 - phải gửi cơ quan quản lý trực tiếp) */
  soVanBan?: string
  ngayVanBan?: string
  ghiChu?: string
  nguoiLuu?: string
  updatedAt: string
  guiLuc?: string
  nguoiGui?: string
}
