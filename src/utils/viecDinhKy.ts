import dayjs from 'dayjs'
import type { AnToanTaiKhoan, LanLamViec } from '@/lib/auth'

type Viec = { ma: string; ten: string; canCu: string; ky: [number, 'day' | 'month']; kyTen: string; huongDan: string; tuDong?: boolean }

/** QC: Quy chế bảo đảm an ninh mạng của thành phố, hiệu lực 04/01/2027. tuDong: ngày lấy từ máy chủ, không ghi nhận tay */
export const VIEC_DINH_KY: Viec[] = [
  { ma: 'SAO_LUU', ten: 'Tạo bản sao lưu mã hóa, cất ổ rời', canCu: 'QC Điều 13', ky: [7, 'day'], kyTen: 'Hằng tuần', huongDan: 'Chạy công cụ sao lưu (tools/sao-luu-ma-hoa.mjs, lệnh tao). Ghi tên tệp và nơi cất, không ghi mật khẩu của tệp.' },
  { ma: 'BAN_VA', ten: 'Kiểm tra bản vá, lỗ hổng phần mềm', canCu: 'QC Điều 9 khoản 2', ky: [1, 'month'], kyTen: 'Hằng tháng', huongDan: 'Xem lượt "Kiem tra ban va hang thang" ở thẻ Actions của kho mã. Có lỗ hổng mức cao thì xử lý trong 7 ngày làm việc.' },
  { ma: 'MK_QUAN_TRI', ten: 'Đổi mật khẩu tài khoản quản trị', canCu: 'QC Điều 10 khoản 3', ky: [60, 'day'], kyTen: '60 ngày', huongDan: '', tuDong: true },
  { ma: 'RA_QUYEN', ten: 'Rà soát quyền truy cập', canCu: 'QC Điều 10 khoản 6', ky: [6, 'month'], kyTen: '6 tháng', huongDan: '', tuDong: true },
  { ma: 'KHOI_PHUC', ten: 'Thử khôi phục từ bản sao lưu', canCu: 'QC Điều 13 khoản 3', ky: [6, 'month'], kyTen: '6 tháng', huongDan: 'Chạy lệnh dung-thu của công cụ sao lưu. Ghi kết quả và thời gian dựng lại.' },
  { ma: 'RA_NHAT_KY', ten: 'Rà soát nhật ký', canCu: 'QC Điều 9 khoản 3', ky: [12, 'month'], kyTen: 'Hằng năm', huongDan: 'Xem trang Nhật ký: đăng nhập sai nhiều lần, địa chỉ mạng lạ, kết xuất, xóa dữ liệu bất thường.' },
  { ma: 'TAP_HUAN', ten: 'Tuyên truyền, tập huấn người dùng', canCu: 'QC Điều 22', ky: [12, 'month'], kyTen: 'Hằng năm', huongDan: 'Ghi ngày, số người tham dự. Danh sách ký tên lưu ở hồ sơ.' },
  { ma: 'TU_DANH_GIA', ten: 'Tự đánh giá an ninh mạng', canCu: 'QC Điều 20', ky: [12, 'month'], kyTen: 'Hằng năm', huongDan: 'Do bộ phận độc lập với bộ phận vận hành thực hiện. Ghi số văn bản kết quả.' },
  { ma: 'BAO_CAO', ten: 'Báo cáo an ninh mạng năm (trước 20/12)', canCu: 'QC Điều 34', ky: [12, 'month'], kyTen: 'Hằng năm', huongDan: 'Chốt số liệu 14/12, gửi trước 20/12. Ghi số văn bản báo cáo.' },
]

export interface DongViec { ma: string; ten: string; canCu: string; kyTen: string; huongDan: string; luc?: string; nguoi?: string; ghiChu?: string; han?: dayjs.Dayjs; quaHan: boolean }

export function lapSoViec(lan: LanLamViec[], at: AnToanTaiKhoan | null, quanTri: string[], nay = dayjs()): DongViec[] {
  const theoMa = new Map(lan.map((x) => [x.ma, x]))
  // Nhiều quản trị viên: tính theo người đổi lâu nhất
  const mk = at?.ds.filter((x) => quanTri.includes(x.username)).map((x) => x.doi_luc).sort()[0]
  return VIEC_DINH_KY.map((v) => {
    const x = theoMa.get(v.ma)
    const luc = v.ma === 'MK_QUAN_TRI' ? mk : v.ma === 'RA_QUYEN' ? at?.ra_soat_cuoi ?? undefined : x?.luc
    let han = luc ? dayjs(luc).add(v.ky[0], v.ky[1]) : undefined
    // Báo cáo năm có mốc cố định: làm từ tháng 12 năm nay thì kỳ tới là 19/12 năm sau
    if (v.ma === 'BAO_CAO') {
      const moc = dayjs(`${nay.year()}-12-19`)
      const kyNay = luc && dayjs(luc).isAfter(moc.subtract(11, 'month'))
      han = kyNay || (!luc && nay.isAfter(moc, 'day')) ? moc.add(1, 'year') : moc
    }
    return {
      ma: v.ma, ten: v.ten, canCu: v.canCu, kyTen: v.kyTen, huongDan: v.huongDan,
      luc, nguoi: x?.nguoi, ghiChu: x?.ghi_chu.replace(`${v.ten}: `, ''), han, quaHan: !han || han.isBefore(nay, 'day'),
    }
  })
}
