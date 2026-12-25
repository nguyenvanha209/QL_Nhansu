import type { MinhChung } from '@/lib/minhChung'

export type TrangThaiDeXuat =
  | 'NHAP'
  | 'CHO_HIEU_TRUONG_DUYET'
  | 'CHO_XET_DUYET'
  | 'CHO_PHE_DUYET'
  | 'DA_PHE_DUYET'
  | 'TU_CHOI'
  | 'YEU_CAU_BO_SUNG'

export type LoaiDeXuat = 'NANG_BAC' | 'NANG_TRUOC_HAN' | 'DIEU_CHINH' | 'CHUYEN_NGACH' | 'PHU_CAP_THAM_NIEN' | 'PCTN_LAN_DAU'

/** Một mức trong quá trình hưởng phụ cấp thâm niên lần đầu (có thể truy lĩnh nhiều năm: 5%, 6%…) */
export interface DongQuaTrinhPctn {
  tyLe: number
  /** Mốc xét nâng thâm niên (ngày kỷ niệm) */
  mocXet: string
  /** Thời gian bắt đầu hưởng mức này */
  thoiGianHuong: string
}

/** Một giai đoạn giảng dạy, giáo dục có đóng BHXH bắt buộc (tính hưởng PCTN) - tháng 'YYYY-MM', `den` trống = đến nay */
export interface GiaiDoanBhxh {
  tu: string
  den?: string
  /** VD Giáo viên hợp đồng Trường MN A; Giáo viên biên chế Trường MN B */
  noiDung?: string
}

/** Kế toán khai báo để xếp phụ cấp thâm niên nhà giáo lần đầu (theo hồ sơ: bằng cấp, QĐ tuyển dụng, quá trình BHXH) */
export interface KhaiPctnLanDau {
  ngayTuyenDung?: string
  trinhDo?: string
  ngayTotNghiep?: string
  /** Tháng năm bắt đầu tham gia giảng dạy, giáo dục có đóng BHXH bắt buộc - 'YYYY-MM' */
  batDauBhxh?: string
  /**
   * Quá trình đóng BHXH tính hưởng theo nhiều giai đoạn (khi gián đoạn: không tham gia BHXH, nghỉ không lương,
   * thời gian làm nhân viên…). Có thì thay cho `batDauBhxh`; khoảng giữa các giai đoạn không được tính.
   */
  giaiDoanBhxh?: GiaiDoanBhxh[]
  /**
   * Tổng thời gian tham gia BHXH ghi trên sổ / VNeID ("Tổng thời gian tham gia: … năm … tháng") và tháng tính đến
   * (tháng in sổ, chụp màn hình) - để đối chiếu với các giai đoạn đã khai, phát hiện khai thiếu gián đoạn
   */
  tongBhxhSo?: { nam: number; thang?: number; denThang: string }
  thangTapSu: number
  /** Thời gian không tính khác (nghỉ không lương, ốm đau quá hạn, đi học quá hạn…) - số tháng */
  thangKhongTinhKhac: number
  lyDoKhongTinh?: string
  /** Ngày bắt đầu được hưởng (thường từ khi tuyển dụng) - mốc trước ngày này không được trả */
  huongTu?: string
  quaTrinh: DongQuaTrinhPctn[]
}

// Phiếu đề xuất phụ cấp thâm niên dùng các trường pctn*, phiếu nâng lương dùng bac*/heSo*
export interface ChiTietDeXuat {
  vienChucId: string
  chucDanhCuId: string
  bacCu: number
  heSoCu: number
  chucDanhMoiId: string
  bacMoi: number
  heSoMoi: number
  ngayHieuLuc: string
  lyDo: string
  ghiChu?: string
  // Phụ cấp thâm niên (%): mốc hưởng dùng chung trường ngayHieuLuc
  pctnCu?: number
  pctnMoi?: number
  /** Mốc hưởng bậc hiện tại (lúc lập phiếu) để người duyệt đối chiếu */
  ngayHieuLucCu?: string
  /** Ngày đến hạn nâng bậc theo niên hạn (lúc lập phiếu) - căn cứ kiểm tra nâng trước hạn */
  ngayDenHanCu?: string
  /** Minh chứng riêng của người này (VD giấy khen khi nâng bậc trước hạn) */
  minhChung?: MinhChung[]
  /**
   * Phụ cấp thâm niên vượt khung (%) - dòng của người đã ở bậc cuối trong phiếu nâng bậc thường xuyên:
   * giữ nguyên bậc, hưởng 5% (lần đầu) rồi mỗi năm +1% (TT 08/2013, TT 03/2021). Có tnvkMoi = dòng vượt khung.
   */
  tnvkCu?: number
  tnvkMoi?: number
  /** Phiếu xếp phụ cấp thâm niên lần đầu: phần kế toán khai báo; pctnMoi / ngayHieuLuc lấy theo mức cuối của quá trình */
  lanDau?: KhaiPctnLanDau
  /** Nâng bậc lương trước thời hạn: thành tích xuất sắc làm căn cứ (TT 08/2013, TT 03/2021) */
  thanhTich?: ThanhTichTruocHan
  /** Số tháng được nâng trước (theo Quy chế của trường, tối đa 12) */
  soThangTruocHan?: number
  /** Cán bộ quản lý: thành tích tập thể của đơn vị */
  tapThe?: ThanhTichTapThe
  /** Kỳ trước đủ điều kiện nhưng chưa được xét do vượt chỉ tiêu (điểm b khoản 2 Điều 4) */
  vuotChiTieuKyTruoc?: boolean
  /** Lần nâng bậc gần nhất là nâng trước thời hạn (hai lần liên tiếp): trường phải giải trình mới trình được (anh Hạ chốt 23/12/2026) */
  lyDoLienTiep?: string
  /** Thứ tự ưu tiên theo Quy định, phần mềm tính lúc lưu - đối chiếu với thứ tự trường đề xuất (vị trí trong chiTiet) */
  thuTuQuyChe?: number
  /** Quản trị duyệt bổ sung cho người vượt chỉ tiêu của trường: từ chỉ tiêu dư của cấp học hoặc của toàn phường */
  boSungChiTieu?: BoSungChiTieu
  /** Ghi chú của trường cho người vượt chỉ tiêu */
  ghiChuVuot?: string
  /**
   * Phòng VHXH thẩm định từng người - người không đồng ý không được ghi hồ sơ khi phê duyệt. Nâng trước thời hạn: người
   * vượt chỉ tiêu của trường đủ điều kiện thì chọn DU_PHONG (đủ điều kiện - dự phòng chỉ tiêu) để trình Hội đồng xét
   * bổ sung theo số dư; chỉ được ghi hồ sơ khi Hội đồng duyệt bổ sung (`boSungChiTieu`).
   */
  thamDinh?: KetQuaThamDinh
  yKienThamDinh?: string
  /** Phiếu Điều chỉnh: các phụ cấp điều chỉnh mức (cũ → mới) - phê duyệt xong ghi vào hồ sơ phụ cấp */
  phuCaps?: DieuChinhPhuCap[]
}

export type KetQuaThamDinh = 'DONG_Y' | 'DU_PHONG' | 'KHONG_DONG_Y'
export const TEN_THAM_DINH: Record<KetQuaThamDinh, string> = {
  DONG_Y: 'Đồng ý',
  DU_PHONG: 'Đủ điều kiện - dự phòng chỉ tiêu',
  KHONG_DONG_Y: 'Không đồng ý',
}
export const MAU_THAM_DINH: Record<KetQuaThamDinh, string> = { DONG_Y: 'success', DU_PHONG: 'orange', KHONG_DONG_Y: 'error' }

/**
 * Dòng phiếu được ghi hồ sơ, đưa vào thông báo khi phê duyệt: Phòng VHXH không chọn Không đồng ý; người dự phòng chỉ
 * tiêu chỉ được khi Hội đồng đã duyệt bổ sung theo số dư.
 */
export const duocGhiHoSo = (ct: Pick<ChiTietDeXuat, 'thamDinh' | 'boSungChiTieu'>) =>
  ct.thamDinh !== 'KHONG_DONG_Y' && !(ct.thamDinh === 'DU_PHONG' && !ct.boSungChiTieu)

/** Dòng phiếu có đổi phần lương (ngạch, bậc, hệ số, mốc hưởng) - phiếu Điều chỉnh chỉ đổi phụ cấp thì giữ nguyên bản lương */
export const coDoiLuong = (ct: ChiTietDeXuat) => ct.chucDanhMoiId !== ct.chucDanhCuId || ct.bacMoi !== ct.bacCu
  || Math.abs(Number(ct.heSoMoi) - Number(ct.heSoCu)) > 0.0005 || (ct.ngayHieuLuc || '') !== (ct.ngayHieuLucCu || '')

/** Phụ cấp đổi mức hoặc đổi loại trong họ */
export const coDoiMucPhuCap = (p: DieuChinhPhuCap) => p.loaiPhuCapId !== (p.loaiPhuCapCuId ?? p.loaiPhuCapId) || p.giaTriMoi !== (p.giaTriCu ?? 0)

/** Giữ nguyên loại và mức, chỉ sửa ngày hưởng của bản đang hưởng (VD mốc PC thâm niên nhập sai) */
export const laChiSuaNgayPhuCap = (p: DieuChinhPhuCap) => !coDoiMucPhuCap(p) && p.giaTriCu != null && p.giaTriMoi > 0
  && !!p.ngayHieuLucCu && !!p.ngayHieuLuc && p.ngayHieuLuc !== p.ngayHieuLucCu

/** Phụ cấp có thay đổi thật: đổi loại, đổi mức hoặc sửa ngày hưởng */
export const coDoiPhuCap = (p: DieuChinhPhuCap) => coDoiMucPhuCap(p) || laChiSuaNgayPhuCap(p)

/** Một phụ cấp điều chỉnh trong phiếu Điều chỉnh hệ số lương - phụ cấp */
export interface DieuChinhPhuCap {
  /** Loại phụ cấp mới (ưu đãi nghề: đổi mức = đổi loại PCUD_xx) */
  loaiPhuCapId: string
  /** Loại và mức đang hưởng lúc lập phiếu (trống = chưa hưởng) */
  loaiPhuCapCuId?: string
  giaTriCu?: number
  /** Ngày hưởng của bản đang hưởng lúc lập phiếu - để nhận ra phiếu chỉ sửa ngày hưởng */
  ngayHieuLucCu?: string
  /** Mức mới theo đơn vị của loại (%, hệ số, đồng); 0 = thôi hưởng */
  giaTriMoi: number
  ngayHieuLuc: string
}

/** Thành tích xuất sắc làm căn cứ nâng bậc lương trước thời hạn */
export interface ThanhTichTruocHan {
  /** id mức trong bảng "Mức nâng trước hạn theo thành tích" (nếu chọn từ bảng) */
  mucId?: string
  /** Hình thức khen thưởng / danh hiệu, VD "Bằng khen của Chủ tịch UBND thành phố" */
  hinhThuc: string
  soQd?: string
  ngayQd?: string
  /** Cơ quan, người ký quyết định */
  coQuan?: string
  /** Nội dung thành tích (năm học, lĩnh vực…) */
  noiDung?: string
  /** Số thành tích khác ngoài thành tích cao nhất - tiêu chí ưu tiên "nhiều thành tích hơn" (điểm a khoản 2 Điều 4) */
  soKhac?: number
  /** Liệt kê các thành tích khác */
  khac?: string
}

export type BoSungChiTieu = 'CAP_HOC' | 'PHUONG'
// CAP_HOC: cách ghi cũ (dư theo cấp học), nay giao thêm chỉ từ số dư dưới 10 người tổng hợp chung (TT 08/2013, QĐ 1720 Điều 5)
export const TEN_BO_SUNG: Record<BoSungChiTieu, string> = { CAP_HOC: 'Giao thêm từ số dư dưới 10 người', PHUONG: 'Giao thêm từ số dư dưới 10 người' }

export type DanhHieuTapThe = 'TREN_LDXS' | 'LDXS' | 'LDTT' | 'KHONG'
export const TEN_DANH_HIEU_TAP_THE: Record<DanhHieuTapThe, string> = {
  TREN_LDXS: 'Cao hơn Tập thể lao động xuất sắc (bằng khen, cờ thi đua…)',
  LDXS: 'Tập thể lao động xuất sắc',
  LDTT: 'Tập thể lao động tiên tiến',
  KHONG: 'Không đạt danh hiệu',
}
export type XepLoaiToChucDang = 'HTXSNV' | 'HTTNV' | 'DUOI' | 'KHONG_CHI_BO'
export const TEN_XEP_LOAI_DANG: Record<XepLoaiToChucDang, string> = {
  HTXSNV: 'Hoàn thành xuất sắc nhiệm vụ',
  HTTNV: 'Hoàn thành tốt nhiệm vụ',
  DUOI: 'Dưới mức hoàn thành tốt',
  KHONG_CHI_BO: 'Đơn vị không có tổ chức đảng cấp chi bộ',
}

/** Thành tích tập thể của đơn vị - điều kiện thêm khi xét cán bộ quản lý (khoản 4 Điều 3 Quy định kèm QĐ 1720/QĐ-UBND) */
export interface ThanhTichTapThe {
  namHoc1?: string
  danhHieu1?: DanhHieuTapThe
  namHoc2?: string
  danhHieu2?: DanhHieuTapThe
  toChucDang?: XepLoaiToChucDang
  /** Không để xảy ra vi phạm trong lĩnh vực quản lý */
  khongViPham?: boolean
  /** Số, ngày các quyết định công nhận */
  soQd?: string
  minhChung?: MinhChung[]
}

/** Hồ sơ chung của đợt xét nâng lương trước thời hạn */
export interface HoSoTruocHan {
  /** Tờ trình của trường */
  toTrinh?: MinhChung[]
  /** Biên bản họp Hội đồng xét nâng lương trước thời hạn của trường */
  bienBan?: MinhChung[]
  /** Quy chế nâng bậc lương trước thời hạn của trường */
  quyChe?: MinhChung[]
  /** Số người trong danh sách trả lương (xếp lương theo hệ số) lúc lập hồ sơ - căn cứ tỷ lệ 10% */
  soNguoiTraLuong?: number
  /** Tổng số viên chức nằm trong kỳ xét (danh sách trả lương, chưa bậc cuối, đến hạn nâng bậc thường xuyên trong kỳ) - phần mềm đếm lúc lưu */
  soTrongKyXet?: number
  /** Trong đó: số người đã được nâng lương trước thời hạn trong kỳ (bậc đang hưởng do nâng trước thời hạn, không xét lần nữa) - phần mềm đếm lúc lưu */
  soDaNangTthTrongKy?: number
  /** Trong đó: số người không có thành tích - trường nhập tay */
  soKhongThanhTich?: number
  /** Trường đã tự chỉnh thứ tự - phần mềm thôi tự xếp theo thứ tự ưu tiên */
  thuTuTay?: boolean
  /** Lý do trường xếp thứ tự khác thứ tự ưu tiên theo Quy định */
  lyDoThuTu?: string
}

/** Một mức trong bảng gợi ý "hình thức khen → số tháng nâng trước" (Phòng VHXH khai, trường sửa theo Quy chế) */
export interface MucNangTruocHan {
  id: string
  ten: string
  soThang: number
  thuTu: number
  active: boolean
}

/** Cấp độ thành tích theo Điều 3 Quy định nâng bậc lương trước thời hạn kèm QĐ 1720/QĐ-UBND ngày 25/11/2025 của UBND phường */
export const MUC_NANG_TRUOC_HAN_MAC_DINH: MucNangTruocHan[] = [
  { id: 'qc_12a', ten: 'Huân chương các loại', soThang: 12, thuTu: 1, active: true },
  { id: 'qc_12b', ten: 'Danh hiệu vinh dự nhà nước: Anh hùng Lao động; Nhà giáo nhân dân, Thầy thuốc nhân dân, Nghệ sĩ nhân dân, Nghệ nhân nhân dân; Nhà giáo ưu tú, Thầy thuốc ưu tú, Nghệ sĩ ưu tú, Nghệ nhân ưu tú', soThang: 12, thuTu: 2, active: true },
  { id: 'qc_12c', ten: 'Giải thưởng Hồ Chí Minh', soThang: 12, thuTu: 3, active: true },
  { id: 'qc_12d', ten: 'Giải thưởng Nhà nước', soThang: 12, thuTu: 4, active: true },
  { id: 'qc_12dd', ten: 'Chiến sĩ thi đua toàn quốc', soThang: 12, thuTu: 5, active: true },
  { id: 'qc_12e', ten: 'Bằng khen của Thủ tướng Chính phủ', soThang: 12, thuTu: 6, active: true },
  { id: 'qc_12g', ten: 'Chiến sĩ thi đua thành phố', soThang: 12, thuTu: 7, active: true },
  { id: 'qc_9a', ten: 'Bằng khen của bộ, ban, ngành, đoàn thể trung ương, Thành ủy, Chủ tịch UBND thành phố về thành tích xuất sắc trong công tác đúng với chức trách nhiệm vụ được giao và thường xuyên đảm nhiệm', soThang: 9, thuTu: 8, active: true },
  { id: 'qc_9b', ten: 'Chiến sĩ thi đua cơ sở 02 năm liên tục', soThang: 9, thuTu: 9, active: true },
  { id: 'qc_6a', ten: '01 năm đạt danh hiệu Chiến sĩ thi đua cơ sở', soThang: 6, thuTu: 10, active: true },
  { id: 'qc_6b', ten: 'Trong thời gian giữ bậc lương, 02 năm đạt danh hiệu Lao động tiên tiến, trong đó có ít nhất 01 năm xếp loại hoàn thành xuất sắc nhiệm vụ', soThang: 6, thuTu: 11, active: true },
]

/** Bảng mức đang lưu còn là bộ gợi ý cũ (mth_1..mth_4, sai số tháng so với Điều 3) → dùng bảng theo Quy định */
export const mucTheoQuyDinh = (mucs?: MucNangTruocHan[]): MucNangTruocHan[] =>
  (!mucs?.length || mucs.some((m) => /^mth_[1-4]$/.test(m.id)) ? MUC_NANG_TRUOC_HAN_MAC_DINH : mucs)

/** Dòng phụ cấp thâm niên vượt khung (người ở bậc cuối) trong phiếu nâng bậc thường xuyên */
export const laDongVuotKhung = (r: Pick<ChiTietDeXuat, 'tnvkMoi'>) => r.tnvkMoi != null

/** Hiệu trưởng từ chối: duyệt nội bộ của trường nên trả phiếu về cho Kế toán sửa, trình lại (hoặc xoá) */
export const laHtTuChoi = (dx: Pick<DeXuatLuong, 'trangThai' | 'ketQuaDuyetHT'>) => dx.trangThai === 'TU_CHOI' && dx.ketQuaDuyetHT === 'TU_CHOI'

/**
 * Phiếu trả về cho trường: bị yêu cầu bổ sung, hoặc bị từ chối ở bất kỳ bước nào (Thủ trưởng đơn vị, Phòng VHXH,
 * Lãnh đạo Phòng) - Kế toán sửa, bổ sung rồi trình lại, hoặc xoá phiếu. Phiếu từ chối chưa ghi gì vào hồ sơ.
 */
export const laTraLaiTruong = (dx: Pick<DeXuatLuong, 'trangThai' | 'ketQuaDuyetHT'>) => dx.trangThai === 'YEU_CAU_BO_SUNG' || dx.trangThai === 'TU_CHOI'

export interface LanTraLai {
  /** Bước trả lại: Thủ trưởng đơn vị / Phòng VHXH / Lãnh đạo Phòng */
  ai: string
  ketQua: 'TU_CHOI' | 'YEU_CAU_BO_SUNG'
  lyDo?: string
  nguoiId?: string
  ngay?: string
}

/** Ai trả lại phiếu (bước gần nhất có kết quả từ chối / yêu cầu bổ sung) và lý do */
export function yKienTraLai(dx: DeXuatLuong): LanTraLai | undefined {
  if (!laTraLaiTruong(dx)) return undefined
  if (dx.ketQuaPheDuyet === 'TU_CHOI') return { ai: 'Lãnh đạo Phòng', ketQua: 'TU_CHOI', lyDo: dx.ghiChuPheDuyet, nguoiId: dx.nguoiPheDuyetId, ngay: dx.ngayPheDuyet }
  if (dx.ketQuaXetDuyet === 'TU_CHOI' || dx.ketQuaXetDuyet === 'YEU_CAU_BO_SUNG') return { ai: 'Phòng VHXH', ketQua: dx.ketQuaXetDuyet, lyDo: dx.ghiChuXetDuyet, nguoiId: dx.nguoiXetDuyetId, ngay: dx.ngayXetDuyet }
  return { ai: 'Thủ trưởng đơn vị', ketQua: dx.ketQuaDuyetHT === 'YEU_CAU_BO_SUNG' || dx.trangThai === 'YEU_CAU_BO_SUNG' ? 'YEU_CAU_BO_SUNG' : 'TU_CHOI', lyDo: dx.ghiChuDuyetHT, nguoiId: dx.nguoiDuyetHTId, ngay: dx.ngayDuyetHT }
}
export const moTaTraLai = (t: LanTraLai) => `${t.ai} ${t.ketQua === 'TU_CHOI' ? 'từ chối' : 'yêu cầu bổ sung'}`

/** Trình lại phiếu bị trả: xoá kết quả các bước duyệt cũ để đi lại từ đầu (lịch sử giữ ở lichSuTraLai, nhật ký) */
export const XOA_KET_QUA_DUYET: Partial<DeXuatLuong> = {
  nguoiDuyetHTId: undefined, ngayDuyetHT: undefined, ketQuaDuyetHT: undefined, ghiChuDuyetHT: undefined,
  nguoiXetDuyetId: undefined, ngayXetDuyet: undefined, ketQuaXetDuyet: undefined, ghiChuXetDuyet: undefined,
  nguoiPheDuyetId: undefined, ngayPheDuyet: undefined, ketQuaPheDuyet: undefined, ghiChuPheDuyet: undefined,
}

/** Trường còn sửa được phiếu: bản nháp hoặc phiếu trả lại */
export const truongSuaDuoc = (dx: Pick<DeXuatLuong, 'trangThai' | 'ketQuaDuyetHT'>) => dx.trangThai === 'NHAP' || laTraLaiTruong(dx)

export function laDeXuatPhuCapThamNien(loai: LoaiDeXuat): boolean {
  return loai === 'PHU_CAP_THAM_NIEN' || loai === 'PCTN_LAN_DAU'
}

export interface DeXuatLuong {
  id: string
  ma: string
  tieuDe: string
  donViId: string
  loai: LoaiDeXuat
  chiTiet: ChiTietDeXuat[]
  trangThai: TrangThaiDeXuat
  buocHienTai: 1 | 2 | 3 | 4

  nguoiDeXuatId: string
  ngayDeXuat: string
  ghiChuDeXuat?: string
  /** Minh chứng chung của phiếu (quyết định, biên bản xét, danh sách…) */
  minhChung?: MinhChung[]
  /** Nâng lương trước thời hạn: năm xét và hồ sơ chung (tờ trình, biên bản Hội đồng, quy chế) */
  namXet?: number
  hoSoTruocHan?: HoSoTruocHan

  nguoiDuyetHTId?: string
  ngayDuyetHT?: string
  ketQuaDuyetHT?: 'DONG_Y' | 'TU_CHOI' | 'YEU_CAU_BO_SUNG'
  ghiChuDuyetHT?: string

  nguoiXetDuyetId?: string
  ngayXetDuyet?: string
  ketQuaXetDuyet?: 'DONG_Y' | 'TU_CHOI' | 'YEU_CAU_BO_SUNG'
  ghiChuXetDuyet?: string

  nguoiPheDuyetId?: string
  ngayPheDuyet?: string
  ketQuaPheDuyet?: 'PHE_DUYET' | 'TU_CHOI'
  ghiChuPheDuyet?: string

  /** Các lần bị trả lại (từ chối / yêu cầu bổ sung) trước khi trường trình lại */
  lichSuTraLai?: LanTraLai[]

  createdAt: string
  updatedAt: string
}

export const TRANG_THAI_LABELS: Record<TrangThaiDeXuat, string> = {
  NHAP: 'Bản nháp',
  CHO_HIEU_TRUONG_DUYET: 'Chờ Thủ trưởng đơn vị duyệt',
  CHO_XET_DUYET: 'Chờ VH-XH thẩm định',
  CHO_PHE_DUYET: 'Chờ Lãnh đạo Phòng phê duyệt',
  DA_PHE_DUYET: 'Đã phê duyệt',
  TU_CHOI: 'Bị từ chối',
  YEU_CAU_BO_SUNG: 'Yêu cầu bổ sung',
}

export const TRANG_THAI_COLORS: Record<TrangThaiDeXuat, string> = {
  NHAP: 'default',
  CHO_HIEU_TRUONG_DUYET: 'cyan',
  CHO_XET_DUYET: 'processing',
  CHO_PHE_DUYET: 'warning',
  DA_PHE_DUYET: 'success',
  TU_CHOI: 'error',
  YEU_CAU_BO_SUNG: 'orange',
}

/** Loại phiếu bắt buộc có minh chứng khi trình */
export const LOAI_CAN_MINH_CHUNG: LoaiDeXuat[] = ['NANG_TRUOC_HAN', 'DIEU_CHINH', 'CHUYEN_NGACH', 'PCTN_LAN_DAU']

export const TEN_CHUC_NANG_DE_XUAT = 'Đề xuất điều chỉnh hệ số lương - phụ cấp'
export const TEN_CHUC_NANG_NANG_LUONG = 'Lập hồ sơ nâng lương - phụ cấp thâm niên'
/** Bốn loại hồ sơ theo niên hạn / thành tích - gom ở trang Lập hồ sơ nâng lương - phụ cấp thâm niên */
export const LOAI_HO_SO_NANG_LUONG: LoaiDeXuat[] = ['NANG_BAC', 'PHU_CAP_THAM_NIEN', 'PCTN_LAN_DAU', 'NANG_TRUOC_HAN']
/** Hai loại còn lại ở trang Đề xuất điều chỉnh hệ số lương - phụ cấp */
export const LOAI_DE_XUAT_DIEU_CHINH: LoaiDeXuat[] = ['CHUYEN_NGACH', 'DIEU_CHINH']
export const laHoSoNangLuong = (loai: LoaiDeXuat) => LOAI_HO_SO_NANG_LUONG.includes(loai)
/** Trang danh sách chứa phiếu loại này (nút Quay lại) */
export const trangDanhSachCuaLoai = (loai: LoaiDeXuat) => (laHoSoNangLuong(loai) ? `/ho-so-nang-luong?loai=${loai}` : '/de-xuat')

export const LOAI_DE_XUAT_LABELS: Record<LoaiDeXuat, string> = {
  NANG_BAC: 'Nâng bậc lương thường xuyên',
  PHU_CAP_THAM_NIEN: 'Nâng phụ cấp thâm niên',
  PCTN_LAN_DAU: 'Xếp phụ cấp thâm niên nhà giáo lần đầu',
  NANG_TRUOC_HAN: 'Nâng bậc lương trước thời hạn',
  CHUYEN_NGACH: 'Chuyển ngạch/chức danh',
  DIEU_CHINH: 'Điều chỉnh hệ số lương - phụ cấp',
}

/**
 * Nghiệp vụ từng loại phiếu - hiện ở trang danh sách và ngay dưới ô chọn loại trong form.
 * Hai loại theo niên hạn chọn người theo thời gian, không cần minh chứng;
 * ba loại còn lại phải nêu rõ cũ → mới (ngạch, bậc, hệ số, mốc hưởng) và đính kèm minh chứng.
 */
export const NGHIEP_VU_LOAI: Record<LoaiDeXuat, { chonNguoi: string; dieuChinh: string; minhChung?: string; tomTat: string; minhChungNgan?: string }> = {
  NANG_BAC: {
    chonNguoi: 'Theo niên hạn: chọn năm, đợt 6 tháng; bảng gợi ý liệt kê người đến hạn nâng bậc trong đợt.',
    dieuChinh: 'Giữ ngạch; lên 1 bậc theo bảng lương, hệ số tự điền; mốc hưởng mới = ngày đến hạn. Người ở bậc cuối giữ bậc, hưởng phụ cấp thâm niên vượt khung: 5% lần đầu (sau 36 tháng, loại B/C 24 tháng), mỗi năm sau +1%.',
    tomTat: 'Chọn theo đợt 6 tháng; +1 bậc, mốc = ngày đến hạn',
  },
  PHU_CAP_THAM_NIEN: {
    chonNguoi: 'Theo niên hạn: bảng gợi ý liệt kê CBQL, giáo viên đến ngày kỷ niệm mốc hưởng PCTN trong đợt.',
    dieuChinh: 'PCTN mới = mức cũ + 1% (chưa hưởng thì 5%); mốc hưởng mới = ngày kỷ niệm. Nhân viên không hưởng PCTN.',
    tomTat: 'Chọn theo ngày kỷ niệm mốc PCTN; +1%/năm',
  },
  PCTN_LAN_DAU: {
    chonNguoi: 'CBQL, giáo viên chưa hưởng phụ cấp thâm niên; bảng gợi ý liệt kê người dự kiến đủ 5 năm (60 tháng, không tính thời gian tập sự) giảng dạy có đóng BHXH bắt buộc đến hết kỳ.',
    dieuChinh: 'Khai tháng bắt đầu giảng dạy có đóng BHXH và thời gian không tính (tập sự: mầm non tối đa 9 tháng, tiểu học, THCS tối đa 12 tháng; nghỉ không lương…); hệ thống tính ngày đủ 5 năm và gợi ý quá trình hưởng 5%, mỗi năm sau +1% (sửa được từng dòng). Phê duyệt xong ghi phụ cấp thâm niên và mốc xét nâng lần sau vào hồ sơ.',
    minhChung: 'Bản sao bằng cấp chuyên môn; quyết định tuyển dụng / hợp đồng lao động; quyết định lương đang hưởng; quá trình đóng BHXH và minh chứng (đính kèm riêng từng người).',
    tomTat: 'Khai BHXH, thời gian không tính; tính 5% khi đủ 60 tháng (không tính tập sự)',
    minhChungNgan: 'Bằng, QĐ tuyển dụng, QĐ lương, quá trình BHXH',
  },
  NANG_TRUOC_HAN: {
    chonNguoi: 'Chọn từng người có thành tích được xét nâng trước hạn.',
    dieuChinh: 'Giữ ngạch; lên 1 bậc; mốc hưởng mới sớm hơn ngày đến hạn, tối đa 12 tháng.',
    minhChung: 'Quyết định công nhận thành tích / khen thưởng, biên bản xét nâng lương trước hạn.',
    tomTat: '+1 bậc; mốc sớm hơn hạn tối đa 12 tháng',
    minhChungNgan: 'QĐ khen thưởng, biên bản xét',
  },
  CHUYEN_NGACH: {
    chonNguoi: 'Chọn người được bổ nhiệm ngạch / chức danh nghề nghiệp mới.',
    dieuChinh: 'Chọn ngạch mới; hệ thống xếp vào bậc có hệ số bằng hoặc cao hơn gần nhất (chọn lại được); mốc hưởng mới = ngày bổ nhiệm theo quyết định.',
    minhChung: 'Quyết định bổ nhiệm, chuyển ngạch / thay đổi chức danh nghề nghiệp.',
    tomTat: 'Chọn ngạch mới; xếp bậc có hệ số bằng/cao hơn gần nhất',
    minhChungNgan: 'QĐ bổ nhiệm ngạch',
  },
  DIEU_CHINH: {
    chonNguoi: 'Chọn người cần điều chỉnh do sai sót xếp lương hoặc theo văn bản của cấp có thẩm quyền.',
    dieuChinh: 'Sửa được ngạch, bậc, hệ số, mốc hưởng cho đúng văn bản (không đổi thì để nguyên); hệ số lệch bảng lương sẽ có cảnh báo để người duyệt lưu ý. Cột Phụ cấp điều chỉnh: thêm phụ cấp cần đổi mức (chức vụ, ưu đãi, trách nhiệm, thâm niên…), ghi mức mới và ngày hưởng; mức 0 là thôi hưởng.',
    minhChung: 'Quyết định / văn bản làm căn cứ điều chỉnh.',
    tomTat: 'Sửa ngạch, bậc, hệ số, mốc hưởng; điều chỉnh mức các loại phụ cấp theo văn bản',
    minhChungNgan: 'Văn bản căn cứ',
  },
}
