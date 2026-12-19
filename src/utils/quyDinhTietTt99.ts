// Quy định tiết giảm, tiết quy đổi của Thông tư 99/2026/TT-BGDĐT hiển thị theo cấp học của trường.
// Điều 4 khoản 7 (các nhiệm vụ hiệu trưởng quyết định bằng văn bản) áp dụng chung; tiểu học và THCS chỉ khác ở
// định mức tiết dạy (24 / 20), tiết giảm nuôi con dưới 12 tháng (04 / 03) và vài nhiệm vụ chỉ có ở một cấp.
import type { CapPhoThong } from './cheDoTt99'

export interface DongQuyDinh { ma: string; ten: string; muc: string; canCu: string }

const hai = (v: number) => String(v).padStart(2, '0')

/** Nhiệm vụ phải có văn bản của hiệu trưởng mới được giảm, quy đổi */
export function hieuTruongQuyetDinh(cap: CapPhoThong, quyTuVan: number, soPhanHieu: number): DongQuyDinh[] {
  const traiNghiem = cap === 'TIEU_HOC' ? 'hoạt động trải nghiệm' : 'hoạt động trải nghiệm, hướng nghiệp'
  return [
    { ma: 'tv', ten: 'Tư vấn học sinh', muc: soPhanHieu ? 'Trường chính và từng phân hiệu tính riêng: từ 28 lớp không quá 08 tiết/tuần, dưới 28 lớp không quá 04 tiết/tuần' : `Cả trường không quá ${hai(quyTuVan)} tiết/tuần`, canCu: 'Điều 10 khoản 7' },
    { ma: 'mh', ten: 'Dạy minh họa tại buổi sinh hoạt chuyên môn', muc: '01 tiết = 1,5 tiết; đủ 01 buổi không quá 05 tiết', canCu: 'Điều 13 khoản 5' },
    { ma: 'bc', ten: 'Báo cáo viên tập huấn, bồi dưỡng giáo viên', muc: '01 tiết = 1,5 tiết; đủ 01 buổi không quá 05 tiết', canCu: 'Điều 13 khoản 6' },
    { ma: 'nn', ten: 'Dạy môn không phải ngoại ngữ bằng tiếng nước ngoài (từ 25% nội dung)', muc: '01 tiết không quá 02 tiết', canCu: 'Điều 13 khoản 7' },
    { ma: 'bd', ten: 'Bồi dưỡng học sinh giỏi, học sinh dự Hội khỏe Phù Đổng, hướng dẫn học sinh dự cuộc thi theo quy định của Bộ', muc: '01 tiết không quá 02 tiết', canCu: 'Điều 13 khoản 8' },
    { ma: 'kt', ten: 'Dạy tại lớp dành cho người khuyết tật trong trường', muc: '01 tiết không quá 02 tiết', canCu: 'Điều 13 khoản 13' },
    { ma: 'ql', ten: `Hiệu trưởng, phó hiệu trưởng trực tiếp tổ chức ${traiNghiem}, làm báo cáo viên, dạy minh họa, chủ trì sinh hoạt chuyên môn, biên soạn tài liệu`, muc: 'Tổng tiết quy đổi không quá 50% định mức cả năm', canCu: 'Điều 9 khoản 5' },
    { ma: 'kh', ten: 'Nhiệm vụ khác thông tư không quy định số tiết, kể cả kiêm vị trí hỗ trợ', muc: 'Theo tính chất, khối lượng công việc', canCu: 'Điều 4 khoản 7, khoản 8' },
  ]
}

/** Mức thông tư đã ấn định - áp dụng thẳng, văn bản của hiệu trưởng không quyết định lại số tiết */
export function thongTuAnDinh(cap: CapPhoThong): DongQuyDinh[] {
  const th = cap === 'TIEU_HOC'
  return [
    { ma: 'cn', ten: 'Chủ nhiệm lớp', muc: 'Giảm 04 tiết/tuần', canCu: 'Điều 10 khoản 1' },
    { ma: 'tt', ten: 'Tổ trưởng, tổ phó chuyên môn', muc: 'Giảm 03 tiết/tuần, 01 tiết/tuần', canCu: 'Điều 10 khoản 3' },
    { ma: 'tb', ten: 'Phụ trách phòng học bộ môn, phòng thiết bị (khi chưa có người làm thiết bị, thí nghiệm)', muc: 'Giảm 03 tiết/môn/tuần, 03 tiết/tuần', canCu: 'Điều 10 khoản 5' },
    { ma: 'tin', ten: 'Phụ trách phòng tin học, công nghệ thông tin (khi chưa có người làm vị trí này)', muc: 'Giảm 03 tiết/tuần', canCu: 'Điều 10 khoản 6' },
    { ma: 'con', ten: 'Giáo viên nữ nuôi con dưới 12 tháng', muc: `Giảm ${th ? '04' : '03'} tiết/tuần`, canCu: `Điều 12 khoản 1 điểm ${th ? 'b' : 'a'}` },
    ...(th ? [] : [{ ma: 'on', ten: 'Dạy học sinh ôn thi tuyển sinh', muc: '01 tiết = 01 tiết', canCu: 'Điều 13 khoản 2' }]),
    { ma: 'pd', ten: 'Dạy hoạt động giáo dục tăng cường, dạy phụ đạo học sinh', muc: '01 tiết = 01 tiết', canCu: 'Điều 13 khoản 3, khoản 4' },
    ...(th ? [{ ma: 'tv1', ten: 'Dạy tiếng Việt cho trẻ em dân tộc thiểu số trước khi vào lớp Một', muc: 'Trong hè: 01 tiết = 1,5 tiết; thời gian khác: 01 tiết = 01 tiết', canCu: 'Điều 13 khoản 9' }] : []),
    { ma: 'tn', ten: `Báo cáo viên hoạt động ngoại khóa, dạy ${th ? 'hoạt động trải nghiệm' : 'hoạt động trải nghiệm, hướng nghiệp'} quy mô khối, trường`, muc: '01 tiết = 1,5 tiết', canCu: 'Điều 13 khoản 11' },
  ]
}
