// Rà soát định mức số lượng người làm việc theo Thông tư 100/2026/TT-BGDĐT (30/11/2026) theo yêu cầu của thành phố.
// Quản trị mở một đợt (đặt hạn hoàn thành); mỗi trường kiểm tra số liệu phần mềm tự tính, bổ sung các căn cứ phần mềm
// chưa có (phân hiệu, học sinh khuyết tật, bán trú) rồi xác nhận gửi; Phòng VHXH tổng hợp biểu của thành phố trong mục Báo cáo.

export interface DotRaSoat {
  id: string
  ten: string
  /** Dạng '2026-2027' - năm học lấy quy mô trường lớp */
  namHoc: string
  /** yyyy-mm-dd - hạn các trường hoàn thành */
  hanHoanThanh: string
  /** yyyy-mm-dd - hạn riêng cho rà soát chế độ làm việc TT 99 (cùng đợt); bỏ trống = theo hạn hoàn thành */
  hanTt99?: string
  ghiChu?: string
  /** false = đã đóng đợt: không nhắc việc, trường không gửi thêm */
  dangMo: boolean
  nguoiTao?: string
  createdAt: string
  updatedAt: string
}

/** Hạn của phần rà soát chế độ làm việc TT 99 trong đợt */
export const hanTt99Cua = (d: Pick<DotRaSoat, 'hanHoanThanh' | 'hanTt99'>) => d.hanTt99 || d.hanHoanThanh

/** Căn cứ trường bổ sung - phần mềm chưa có sẵn */
export interface CanCuTruong {
  /** Số phân hiệu (không tính trường chính) */
  soPhanHieu: number
  /** Số trẻ / học sinh khuyết tật học hòa nhập */
  soKhuyetTat: number
  /** Có tổ chức ăn, ở tập trung cho học sinh bán trú (tiểu học, THCS); mầm non: có tổ chức bán trú */
  coBanTru: boolean
  /** Số trẻ / học sinh bán trú (căn cứ cấp dưỡng: cứ 45 người 01 hợp đồng) */
  soBanTru: number
}

export interface XacNhanRaSoat extends CanCuTruong {
  /** `${dotId}__${donViId}` */
  id: string
  dotId: string
  donViId: string
  ghiChu?: string
  guiLuc: string
  nguoiGui?: string
  /** Ảnh chụp kết quả lúc gửi - biểu tổng hợp không đổi khi hồ sơ nhân sự đổi sau đó */
  tongDinhMuc: number
  tongCoMat: number
  dinhMucCu: number
}

export const idXacNhan = (dotId: string, donViId: string) => `${dotId}__${donViId}`
