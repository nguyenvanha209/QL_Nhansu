import type { QuyMoTruong } from '@/types/quyMo'
import type { CanCuTruong } from '@/types/raSoatTt100'
import { type CapHoc, type KetQuaDinhMuc, KHOI, THAM_SO, chiaTheoTyLe, lamTron1 } from './dinhMuc'

// Định mức số lượng người làm việc theo Thông tư 100/2026/TT-BGDĐT ngày 30/11/2026 (thay TT 19, 20/2023).
// Mầm non: Chương II (Điều 5-8); Tiểu học: Chương III (Điều 9-12); THCS: Chương IV (Điều 13-16).
// Hợp đồng bảo vệ, phục vụ do Hiệu trưởng tự xác định (Điều 8, 12, 16) nên không tính định mức.

/**
 * Định mức tiết dạy trung bình trong 01 tuần theo Thông tư 99/2026/TT-BGDĐT (Điều 7 khoản 2), thay TT 05/2025 (23 và 19 tiết).
 * TT 100 (Điều 10 khoản 3, Điều 14 khoản 3): giáo viên tối thiểu của một môn = tổng số tiết dạy của môn trong năm học
 * ÷ định mức tiết dạy của 01 giáo viên trong năm học - cùng số tuần nên bằng tiết/tuần của môn ÷ định mức tiết/tuần.
 */
export const TIET_TT99: Record<Exclude<CapHoc, 'MAM_NON'>, number> = { TIEU_HOC: 24, THCS: 20 }

export type NhomTt100 = 'QUAN_LY' | 'GIAO_VIEN' | 'HO_TRO' | 'NGOAI'
export const TEN_NHOM_TT100: Record<NhomTt100, string> = {
  QUAN_LY: 'I. Vị trí việc làm lãnh đạo, quản lý',
  GIAO_VIEN: 'II. Vị trí việc làm chuyên môn nghiệp vụ (giáo viên)',
  HO_TRO: 'III. Vị trí việc làm hỗ trợ',
  NGOAI: 'IV. Bảo vệ, phục vụ, chưa rõ công việc - ngoài định mức',
}

export interface DongTt100 {
  key: string
  nhom: NhomTt100
  ten: string
  /** Định mức theo TT 100 */
  dm: number
  /** Có mặt hiện tại (biên chế + hợp đồng) lấy từ hồ sơ; null = phần mềm chưa có vị trí tương ứng */
  cm: number | null
  /** Có mặt − định mức: dương là thừa, âm là thiếu */
  cl: number | null
  /** Mã vị trí hiện có trong phần mềm dùng làm số có mặt - để tách biên chế / hợp đồng */
  ma?: string[]
  cmVC?: number | null
  cmHD?: number | null
  /** Định mức cũ (TT 19/20 - bản phần mềm đang dùng), để thấy mức thay đổi */
  dmCu: number | null
  canCu: string
  /** Định mức là mức tối đa được bố trí / còn cần trường xác định thêm */
  luuY?: string
  /**
   * Dòng chi tiết của một mục (VD Kế toán trong "Kế toán, văn thư, thủ quỹ"; từng môn trong giáo viên):
   * key của dòng mục. Không cộng vào tổng - số đã nằm trong dòng mục.
   */
  cha?: string
  /** Dòng chi tiết dùng chung định mức của mục (không có định mức riêng): hiện "-", không tính thừa / thiếu */
  dmChung?: boolean
  /** Dòng môn: số tiết/tuần của môn toàn trường và số giáo viên tối thiểu = tiết/tuần ÷ định mức tiết TT 99 */
  tietTuan?: number
  toiThieu?: number
  /** Dòng theo dõi (không cộng vào tổng như dòng chi tiết) nhưng vẫn đánh số theo danh mục - VD tổ trưởng, tổ phó */
  danhSo?: boolean
}

// Thứ tự, tên vị trí theo "Định hướng danh mục VTVL đơn vị sự nghiệp cấp xã" của Sở Nội vụ (Phụ lục 1A mầm non,
// 1B tiểu học, 1C THCS). Định mức vẫn theo TT 100: mục TT 100 gộp nhiều vị trí (kế toán, văn thư, thủ quỹ...) đứng ở
// chỗ vị trí đầu tiên của mục, các vị trí thành phần là dòng chi tiết. Vị trí TT 100 có mà danh mục không có để cuối nhóm.
const THU_TU_HO_TRO: Record<CapHoc, string[]> = {
  MAM_NON: ['KE_VT_TQ_TV', 'HTKT', 'YTE', 'CAP_DUONG', 'VTVL_LUU_TRU', 'VTVL_TCCB_TDKT', 'CNTT'],
  TIEU_HOC: ['KE_VT_TQ', 'HTKT', 'YTE', 'GIAO_VU', 'TU_VAN', 'VTVL_LUU_TRU', 'TV_CNTT', 'VTVL_QUAN_TRI_CS', 'VTVL_TCCB_TDKT'],
  THCS: ['KE_VT_TQ', 'HTKT', 'YTE', 'GIAO_VU', 'TU_VAN', 'THIET_BI', 'VTVL_LUU_TRU', 'TV_CNTT', 'VTVL_QUAN_TRI_CS', 'VTVL_TCCB_TDKT'],
}
/** Ghi chú của danh mục Sở Nội vụ theo mã vị trí */
const GHI_CHU_SO_NV: Record<string, string> = {
  THU_QUY: 'Danh mục Sở Nội vụ: kiêm nhiệm',
  LUU_TRU: 'Danh mục Sở Nội vụ: kiêm nhiệm',
  QUAN_TRI_CS: 'Danh mục Sở Nội vụ: kiêm nhiệm',
  NAU_AN: 'Danh mục Sở Nội vụ: lao động hợp đồng',
  Y_TE: 'Danh mục Sở Nội vụ: bố trí đối với các trường khu vực phía Tây Hải Phòng',
}
const NGOAI_DANH_MUC = 'Vị trí theo TT 100, không có trong danh mục VTVL gợi ý của Sở Nội vụ'

export interface KetQuaTt100 {
  dong: DongTt100[]
  /** dm, cm, cl, dmCu: các vị trí có định mức (nhóm I-III); cmNgoai: người ở nhóm IV; cmVC, cmHD, cmToanTruong: toàn trường */
  tong: { dm: number; cm: number; cl: number; dmCu: number; cmNgoai: number; cmToanTruong: number; cmVC: number; cmHD: number }
  /** Các căn cứ phần mềm chưa chắc chắn - hiện cho người rà soát đối chiếu */
  ghiChu: string[]
}

export const CAN_CU_MAC_DINH: CanCuTruong = { soPhanHieu: 0, soKhuyetTat: 0, coBanTru: false, soBanTru: 0 }

export const phanHieuMacDinh = (quyMo: QuyMoTruong | undefined) => Math.max(0, (quyMo?.soDiemTruong ?? 1) - 1)

/**
 * Tính định mức TT 100 của một trường. `kq` là kết quả định mức cũ (có số có mặt theo từng vị trí).
 * Quy mô lấy từ khai báo của trường; căn cứ bổ sung (phân hiệu, khuyết tật, bán trú) do trường nhập khi rà soát.
 */
export function tinhDinhMucTt100(cap: CapHoc, quyMo: QuyMoTruong | undefined, cc: CanCuTruong, kq: KetQuaDinhMuc): KetQuaTt100 {
  const lop = (ma: string) => quyMo?.khoi[ma]?.soLop ?? 0
  const tongLop = KHOI[cap].reduce((s, k) => s + lop(k.ma), 0)
  const tongLop2B = cap === 'MAM_NON' ? 0 : Math.min(tongLop, KHOI[cap].reduce((s, k) => s + Math.min(quyMo?.khoi[k.ma]?.soLop2Buoi ?? 0, lop(k.ma)), 0))
  const ph = Math.max(0, Math.floor(cc.soPhanHieu || 0))
  /** Trường chính + các phân hiệu */
  const coSo = 1 + ph
  const ghiChu: string[] = []
  const dong: DongTt100[] = []

  const cuaMa = (ma: string) => kq.dong.find((d) => d.ma === ma)
  const cmCua = (...ma: string[]) => {
    const ds = ma.map(cuaMa).filter((d): d is NonNullable<typeof d> => !!d)
    return ds.length ? ds.reduce((s, d) => s + d.coMat, 0) : null
  }
  const dmCuCua = (...ma: string[]) => {
    const ds = ma.map(cuaMa).filter((d): d is NonNullable<typeof d> => !!d)
    return ds.length ? ds.reduce((s, d) => s + (d.dinhMuc ?? 0), 0) : null
  }
  const them = (d: Omit<DongTt100, 'cl' | 'cmVC' | 'cmHD'>) => {
    const ds = (d.ma ?? []).map(cuaMa).filter((x): x is NonNullable<typeof x> => !!x)
    dong.push({ ...d, cl: d.cm == null ? null : lamTron1(d.cm - d.dm), cmVC: d.ma ? ds.reduce((a, x) => a + x.coMatVC, 0) : null, cmHD: d.ma ? ds.reduce((a, x) => a + x.coMatHD, 0) : null })
  }

  // ── I. Cán bộ quản lý ──
  them({ key: 'HT', nhom: 'QUAN_LY', ten: 'Hiệu trưởng', dm: 1, cm: cmCua('HT'), ma: ['HT'], dmCu: dmCuCua('HT'), canCu: 'Mỗi trường 01 hiệu trưởng' })
  if (ph > 0) {
    them({ key: 'PHT', nhom: 'QUAN_LY', ten: 'Phó hiệu trưởng', dm: coSo, cm: cmCua('PHT'), ma: ['PHT'], dmCu: dmCuCua('PHT'), canCu: `Trường có phân hiệu: trường chính 01 + mỗi phân hiệu 01 (${ph} phân hiệu)` })
  } else {
    // Trường không phân hiệu: số phó hiệu trưởng theo Nghị định 299/2026/NĐ-CP - phần mềm chưa có bảng này
    const dmCu = dmCuCua('PHT')
    them({
      key: 'PHT', nhom: 'QUAN_LY', ten: 'Phó hiệu trưởng', dm: dmCu ?? 1, cm: cmCua('PHT'), ma: ['PHT'], dmCu,
      canCu: 'Theo Nghị định 299/2026/NĐ-CP (Điều ' + (cap === 'MAM_NON' ? '5' : cap === 'TIEU_HOC' ? '9' : '13') + ' TT 100 dẫn chiếu)',
      luuY: 'Tạm lấy theo hạng trường hiện hành - đối chiếu Nghị định 299/2026/NĐ-CP',
    })
    ghiChu.push('Số phó hiệu trưởng của trường không có phân hiệu tạm theo hạng trường; đối chiếu Nghị định 299/2026/NĐ-CP.')
  }

  // ── II. Giáo viên ──
  // Tổng phụ trách Đội có dòng riêng bên dưới (ngoài định mức giáo viên) nên phải trừ khỏi số có mặt, định mức cũ của dòng giáo viên, tránh tính hai lần
  const tpt = cuaMa('TONG_PHU_TRACH')
  const gvCm = kq.gvCoMat - (tpt?.coMat ?? 0)
  const gvDmCu = kq.gvDinhMuc - (tpt?.dinhMuc ?? 0)
  if (cap === 'MAM_NON') {
    const nhaTre = lop('NHA_TRE')
    const mauGiao = lop('MG3') + lop('MG4') + lop('MG5')
    them({
      key: 'GV', nhom: 'GIAO_VIEN', ten: 'Giáo viên mầm non', dm: nhaTre * 2.5 + mauGiao * 2.2, cm: gvCm, ma: kq.dong.filter((x) => x.laGiaoVien && x.ma !== 'TONG_PHU_TRACH').map((x) => x.ma), dmCu: gvDmCu,
      canCu: `${nhaTre} nhóm trẻ × 2,5 + ${mauGiao} lớp mẫu giáo × 2,2 (Điều 6)`,
    })
  } else if (cap === 'TIEU_HOC') {
    const lop1B = tongLop - tongLop2B
    them({
      key: 'GV', nhom: 'GIAO_VIEN', ten: 'Giáo viên tiểu học (kể cả giáo viên dạy các môn)', dm: tongLop2B * 1.5 + lop1B * 1.2, cm: gvCm, ma: kq.dong.filter((x) => x.laGiaoVien && x.ma !== 'TONG_PHU_TRACH').map((x) => x.ma), dmCu: gvDmCu,
      canCu: `${tongLop2B} lớp 2 buổi/ngày × 1,5 + ${lop1B} lớp 1 buổi/ngày × 1,2 (Điều 10.1)`,
      luuY: 'Phải bảo đảm đủ giáo viên từng môn (Thể chất, Nghệ thuật, Ngoại ngữ, Tin học và Công nghệ...): tổng số tiết của môn ÷ 24 tiết (TT 99)',
    })
    them({
      key: 'DOI', nhom: 'GIAO_VIEN', ten: 'Giáo viên Tổng phụ trách Đội', dm: coSo, cm: cmCua('TONG_PHU_TRACH'), ma: ['TONG_PHU_TRACH'], dmCu: dmCuCua('TONG_PHU_TRACH'),
      canCu: 'Ngoài định mức giáo viên: 01 Tổng phụ trách Đội; trường có phân hiệu: trường chính 01 + mỗi phân hiệu 01 (Điều 10.2)',
    })
  } else {
    them({
      key: 'GV', nhom: 'GIAO_VIEN', ten: 'Giáo viên trung học cơ sở', dm: tongLop * 1.8, cm: gvCm, ma: kq.dong.filter((x) => x.laGiaoVien && x.ma !== 'TONG_PHU_TRACH').map((x) => x.ma), dmCu: gvDmCu,
      canCu: `${tongLop} lớp × 1,8 giáo viên/lớp (Điều 14.1)`,
      luuY: 'Phải bảo đảm đủ giáo viên từng môn: tổng số tiết của môn ÷ 20 tiết (TT 99)',
    })
    them({
      key: 'DOI', nhom: 'GIAO_VIEN', ten: 'Giáo viên Tổng phụ trách Đội', dm: coSo, cm: cmCua('TONG_PHU_TRACH'), ma: ['TONG_PHU_TRACH'], dmCu: dmCuCua('TONG_PHU_TRACH'),
      canCu: 'Ngoài định mức giáo viên: 01 Tổng phụ trách Đội; trường có phân hiệu: trường chính 01 + mỗi phân hiệu 01 (Điều 14.2)',
    })
  }

  // ── III. Nhân sự hỗ trợ giáo dục ──
  const dieu = cap === 'MAM_NON' ? 7 : cap === 'TIEU_HOC' ? 11 : 15
  const canCuHs = (khoan: string) => `${khoan} Điều ${dieu}`
  // Phần cứng của cấp học: 'moi cơ sở 01 người' cho vị trí nào cũng như nhau
  const moiCoSo = (key: string, ten: string, ma: string[] | null, khoan: string) =>
    them({ key, nhom: 'HO_TRO', ten, dm: coSo, cm: ma ? cmCua(...ma) : null, ma: ma ?? undefined, dmCu: ma ? dmCuCua(...ma) : null, canCu: `01 người${ph ? ` tại trường chính và mỗi phân hiệu (${coSo})` : ''} - ${canCuHs(khoan)}` })

  const khuyetTat = (() => {
    const n = Math.max(0, Math.floor(cc.soKhuyetTat || 0))
    if (n === 0) return { dm: 0, tx: 'Chưa có trẻ, học sinh khuyết tật học hòa nhập' }
    if (ph > 0) return { dm: coSo, tx: `01 người tại trường chính và mỗi phân hiệu có đối tượng - tối đa ${coSo}` }
    return n < 20 ? { dm: 1, tx: `${n} (dưới 20) khuyết tật học hòa nhập: 01 người` } : { dm: 2, tx: `${n} (từ 20 trở lên) khuyết tật học hòa nhập: tối đa 02 người` }
  })()
  const capDuong = (() => {
    const bt = Math.max(0, Math.floor(cc.soBanTru || 0))
    const co = cap === 'MAM_NON' ? true : cc.coBanTru
    if (!co) return { dm: 0, luuY: undefined as string | undefined, tx: 'Không tổ chức ăn, ở tập trung cho học sinh bán trú' }
    const them45 = Math.floor(bt / 45)
    const luuY = bt === 0 ? 'Chưa có số ' + (cap === 'MAM_NON' ? 'trẻ' : 'học sinh') + ' bán trú: trường xác nhận để tính thêm hợp đồng (cứ 45 người 01 hợp đồng)' : 'Hợp đồng lao động / dịch vụ'
    return { dm: coSo + them45, luuY, tx: `01 người${ph ? ` mỗi cơ sở (${coSo})` : ''} + cứ 45 ${cap === 'MAM_NON' ? 'trẻ bán trú buổi trưa' : 'học sinh bán trú'} thêm 01 hợp đồng (${bt} → ${them45})` }
  })()

  if (cap === 'MAM_NON') {
    const nhomLop = tongLop
    const nhieu = ph + 1 >= 5 || nhomLop >= 15
    if (ph > 0) {
      const ke = 1
      const thuVien = coSo
      const tong = 1 + 1 + ke + thuVien
      them({
        key: 'KE_VT_TQ_TV', nhom: 'HO_TRO', ten: 'Kế toán, văn thư, thủ quỹ, thư viện viên', dm: tong,
        cm: cmCua('KE_TOAN', 'VAN_THU', 'THU_QUY', 'THU_VIEN'), ma: ['KE_TOAN', 'VAN_THU', 'THU_QUY', 'THU_VIEN'], dmCu: dmCuCua('KE_TOAN', 'VAN_THU', 'THU_QUY', 'THU_VIEN'),
        canCu: `Có phân hiệu: văn thư 01, thủ quỹ 01, kế toán 01 (tối đa 02 nếu bán trú từ 40 nhóm, lớp), thư viện 01 tại trường chính và mỗi phân hiệu (${coSo}) - ${canCuHs('khoản 1')}`,
        luuY: nhomLop >= 40 && cc.coBanTru ? 'Trường bán trú từ 40 nhóm, lớp: kế toán được bố trí tối đa 02' : undefined,
      })
    } else {
      them({
        key: 'KE_VT_TQ_TV', nhom: 'HO_TRO', ten: 'Kế toán, văn thư, thủ quỹ, thư viện viên', dm: nhieu ? 3 : 2,
        cm: cmCua('KE_TOAN', 'VAN_THU', 'THU_QUY', 'THU_VIEN'), ma: ['KE_TOAN', 'VAN_THU', 'THU_QUY', 'THU_VIEN'], dmCu: dmCuCua('KE_TOAN', 'VAN_THU', 'THU_QUY', 'THU_VIEN'),
        canCu: nhieu ? `Từ 05 điểm trường hoặc từ 15 nhóm, lớp: 03 người (${nhomLop} nhóm, lớp) - ${canCuHs('khoản 1a')}` : `Không phân hiệu: 02 người (${nhomLop} nhóm, lớp, dưới 15) - ${canCuHs('khoản 1a')}`,
      })
    }
    them({ key: 'HTKT', nhom: 'HO_TRO', ten: 'Hỗ trợ giáo dục người khuyết tật', dm: khuyetTat.dm, cm: cmCua('HO_TRO_KT'), ma: ['HO_TRO_KT'], dmCu: dmCuCua('HO_TRO_KT'), canCu: `${khuyetTat.tx} - Điều 7.2` })
    moiCoSo('CNTT', 'Ứng dụng công nghệ thông tin và chuyển đổi số', ['CNTT_CDS'], 'khoản 3')
    moiCoSo('YTE', 'Y tế trường học', ['Y_TE'], 'khoản 4')
    them({ key: 'CAP_DUONG', nhom: 'HO_TRO', ten: 'Cấp dưỡng', dm: capDuong.dm, cm: cmCua('NAU_AN'), ma: ['NAU_AN'], dmCu: null, canCu: `${capDuong.tx} - Điều 7.5`, luuY: capDuong.luuY })
    moiCoSo('HT_HDGD', 'Hỗ trợ tổ chức hoạt động giáo dục', null, 'khoản 6')
  } else {
    const laTH = cap === 'TIEU_HOC'
    const banTruNhieu = cc.coBanTru && tongLop >= 40
    const hoc200 = cap === 'THCS' && cc.coBanTru && cc.soBanTru > 200
    // Kế toán, văn thư, thủ quỹ
    if (ph > 0) {
      const ke = banTruNhieu ? 2 : 1
      them({
        key: 'KE_VT_TQ', nhom: 'HO_TRO', ten: 'Kế toán, văn thư, thủ quỹ', dm: 2 + ke,
        cm: cmCua('KE_TOAN', 'VAN_THU', 'THU_QUY'), ma: ['KE_TOAN', 'VAN_THU', 'THU_QUY'], dmCu: dmCuCua('KE_TOAN', 'VAN_THU', 'THU_QUY'),
        canCu: `Có phân hiệu: văn thư 01, thủ quỹ 01 dùng chung; kế toán ${ke} - ${canCuHs('khoản 1b')}`,
      })
    } else {
      const toiDa = laTH ? 2 : (tongLop >= 40 || hoc200 ? 3 : 2)
      them({
        key: 'KE_VT_TQ', nhom: 'HO_TRO', ten: 'Kế toán, văn thư, thủ quỹ', dm: toiDa,
        cm: cmCua('KE_TOAN', 'VAN_THU', 'THU_QUY'), ma: ['KE_TOAN', 'VAN_THU', 'THU_QUY'], dmCu: dmCuCua('KE_TOAN', 'VAN_THU', 'THU_QUY'),
        canCu: `Không phân hiệu: tối đa ${toiDa} người${!laTH && toiDa === 3 ? ' (từ 40 lớp hoặc trên 200 học sinh bán trú)' : ''} - ${canCuHs('khoản 1a')}`,
        luuY: 'Là mức tối đa được bố trí',
      })
    }
    if (!laTH) moiCoSo('THIET_BI', 'Thiết bị, thí nghiệm', ['THIET_BI'], 'khoản 2')
    moiCoSo('GIAO_VU', 'Giáo vụ', ['GIAO_VU'], laTH ? 'khoản 2' : 'khoản 3')
    moiCoSo('TU_VAN', 'Tư vấn học sinh', ['TU_VAN'], laTH ? 'khoản 3' : 'khoản 4')
    them({ key: 'HTKT', nhom: 'HO_TRO', ten: 'Hỗ trợ giáo dục người khuyết tật', dm: khuyetTat.dm, cm: cmCua('HO_TRO_KT'), ma: ['HO_TRO_KT'], dmCu: dmCuCua('HO_TRO_KT'), canCu: `${khuyetTat.tx} - ${canCuHs(laTH ? 'khoản 4' : 'khoản 5')}` })
    // Thư viện + ứng dụng CNTT và chuyển đổi số
    const tvCntt = ph > 0 ? 2 * coSo : (tongLop >= 28 ? 2 : 1)
    them({
      key: 'TV_CNTT', nhom: 'HO_TRO', ten: 'Thư viện viên, ứng dụng công nghệ thông tin và chuyển đổi số', dm: tvCntt,
      cm: cmCua('THU_VIEN', 'CNTT_CDS'), ma: ['THU_VIEN', 'CNTT_CDS'], dmCu: dmCuCua('THU_VIEN', 'CNTT_CDS'),
      canCu: ph > 0 ? `Mỗi vị trí 01 người tại trường chính và mỗi phân hiệu (2 × ${coSo}) - ${canCuHs(laTH ? 'khoản 5b' : 'khoản 6b')}` : `${tongLop >= 28 ? 'Từ 28 lớp: tối đa 02' : 'Còn lại: 01'} người (${tongLop} lớp) - ${canCuHs(laTH ? 'khoản 5a' : 'khoản 6a')}`,
    })
    moiCoSo('YTE', 'Y tế trường học', ['Y_TE'], laTH ? 'khoản 6' : 'khoản 7')
    them({ key: 'CAP_DUONG', nhom: 'HO_TRO', ten: 'Cấp dưỡng', dm: capDuong.dm, cm: cmCua('NAU_AN'), ma: ['NAU_AN'], dmCu: null, canCu: `${capDuong.tx} - ${canCuHs(laTH ? 'khoản 7' : 'khoản 8')}`, luuY: capDuong.luuY })
    moiCoSo('QLHS', 'Quản lý học sinh', null, laTH ? 'khoản 8' : 'khoản 9')
  }

  // ── Các vị trí còn lại của khung vị trí việc làm (NĐ 232 - biểu Cơ cấu VTVL): lưu trữ, quản trị công sở, tổ chức cán bộ...
  // đứng cuối nhóm III, luôn liệt kê đủ; TT 100 không có định mức riêng (định mức 0) nên người đang làm là thừa so với TT 100.
  // ── IV. Bảo vệ, phục vụ (Hiệu trưởng tự xác định), nhân viên chưa rõ công việc: đếm có mặt cho đủ toàn trường, không tính định mức
  const daDem = new Set(dong.flatMap((d) => d.ma ?? []))
  for (const x of kq.dong) {
    if (x.trongGv || daDem.has(x.ma) || x.laGiaoVien || (x.dongPhu && x.coMat <= 0)) continue
    const bvpv = ['BAO_VE', 'PHUC_VU', 'LAO_CONG'].includes(x.ma)
    if (!bvpv && !x.dongPhu) {
      them({
        key: 'VTVL_' + x.ma, nhom: 'HO_TRO', ten: `${x.ten} (NĐ 232)`, dm: 0, cm: x.coMat, ma: [x.ma], dmCu: x.dinhMuc,
        canCu: 'Vị trí trong khung VTVL theo NĐ 232; TT 100 không quy định định mức riêng - bố trí kiêm nhiệm hoặc rà soát lại',
      })
      continue
    }
    them({
      key: 'NGOAI_' + x.ma, nhom: 'NGOAI', ten: x.ten, dm: 0, cm: x.coMat, ma: [x.ma], dmCu: null,
      canCu: bvpv ? `Hợp đồng bảo vệ, phục vụ do Hiệu trưởng tự xác định, không tính định mức (Điều ${cap === 'MAM_NON' ? 8 : cap === 'TIEU_HOC' ? 12 : 16})`
        : 'Chưa rõ công việc - khai "Công việc cụ thể" trong hồ sơ nhân viên',
    })
    dong[dong.length - 1].cl = null
  }

  // ── Sắp lại theo danh mục VTVL của Sở Nội vụ; tổ trưởng, tổ phó (kiêm nhiệm từ giáo viên) theo dõi ở nhóm I
  const coThuTu = THU_TU_HO_TRO[cap]
  const viTriHt = (d: DongTt100) => { const i = coThuTu.indexOf(d.key); return i < 0 ? coThuTu.length : i }
  const thuTuNhom: NhomTt100[] = ['QUAN_LY', 'GIAO_VIEN', 'HO_TRO', 'NGOAI']
  const sap = dong.map((d, i) => ({ d, i })).sort((a, b) => {
    const n = thuTuNhom.indexOf(a.d.nhom) - thuTuNhom.indexOf(b.d.nhom)
    if (n) return n
    if (a.d.nhom === 'HO_TRO') return viTriHt(a.d) - viTriHt(b.d) || a.i - b.i
    return a.i - b.i
  }).map((x) => x.d)
  for (const d of sap) {
    if (d.nhom !== 'HO_TRO') continue
    const ngoaiDm = viTriHt(d) === coThuTu.length
    const ghi = !ngoaiDm && (d.ma ?? []).length === 1 ? GHI_CHU_SO_NV[d.ma![0]] : undefined
    // Vị trí trong danh mục: tên theo danh mục (bỏ đuôi "(NĐ 232)"); ngoài danh mục: ghi rõ nguồn
    if (!ngoaiDm) d.ten = d.ten.replace(/ \(NĐ 232\)$/, '')
    const ngoai = !ngoaiDm ? undefined : d.key.startsWith('VTVL_') ? 'Không có trong danh mục VTVL gợi ý của Sở Nội vụ và TT 100 - bố trí kiêm nhiệm' : NGOAI_DANH_MUC
    const them2 = [ngoai, ghi].filter(Boolean).join('; ')
    if (them2) d.luuY = [d.luuY, them2].filter(Boolean).join('; ')
  }
  const iPht = sap.findIndex((d) => d.key === 'PHT')
  const toCm = ['TO_TRUONG', 'TO_PHO'].map(cuaMa).filter((x): x is NonNullable<typeof x> => !!x).map((x): DongTt100 => ({
    key: x.ma, cha: 'GV', danhSo: true, dmChung: true, nhom: 'QUAN_LY', ten: x.ten, dm: 0, cl: null,
    cm: x.coMat, cmVC: x.coMatVC, cmHD: x.coMatHD, ma: [x.ma], dmCu: null,
    canCu: 'Kiêm nhiệm từ giáo viên - thuộc định mức giáo viên, chỉ theo dõi số người giữ chức vụ',
  }))
  sap.splice(iPht + 1, 0, ...toCm)
  dong.splice(0, dong.length, ...sap)

  // ── Dòng chi tiết từng vị trí, từng môn dưới mỗi mục (không cộng vào tổng)
  const cuaKq = (ma: string) => kq.dong.find((d) => d.ma === ma)
  const chiTiet: DongTt100[] = []
  for (const d of dong) {
    chiTiet.push(d)
    if (d.nhom === 'HO_TRO' && (d.ma?.length ?? 0) > 1) {
      for (const ma of d.ma!) {
        const x = cuaKq(ma)
        chiTiet.push({
          key: `${d.key}__${ma}`, cha: d.key, dmChung: true, nhom: d.nhom, ten: x?.ten ?? ma, dm: 0, cl: null,
          cm: x?.coMat ?? 0, cmVC: x?.coMatVC ?? 0, cmHD: x?.coMatHD ?? 0, ma: [ma], dmCu: x?.dinhMuc ?? null,
          canCu: 'Trong định mức chung của mục', luuY: GHI_CHU_SO_NV[ma],
        })
      }
    }
    if (d.key === 'GV' && cap !== 'MAM_NON') {
      const mons = kq.dong.filter((x) => x.laGiaoVien && x.ma !== 'TONG_PHU_TRACH' && !x.dongPhu)
      // Trọng số chia định mức TT 100 cho từng môn - cùng cách tính của biểu Cơ cấu VTVL và định mức VC
      let w: number[]
      let moTa: (i: number) => string
      // Số tiết/tuần của môn và giáo viên tối thiểu = tiết ÷ định mức tiết TT 99 (24 tiểu học, 20 THCS)
      const chuan = TIET_TT99[cap]
      const so = (v: number) => lamTron1(v).toLocaleString('vi-VN')
      let tiet: (number | undefined)[]
      if (cap === 'TIEU_HOC') {
        // Định mức cũ của môn có giáo viên dạy riêng = tiết/tuần ÷ 23 (TT 05/2025) → quy lại số tiết
        tiet = mons.map((x) => (x.ma === 'VAN_HOA' || x.dinhMucTinh == null ? undefined : Math.round(x.dinhMucTinh * THAM_SO.TIEU_HOC.tietChuan)))
        const chuyen = tiet.map((t) => (t == null ? 0 : t / chuan))
        const conLai = Math.max(0, d.dm - chuyen.reduce((a, b) => a + b, 0))
        w = mons.map((x, i) => (x.ma === 'VAN_HOA' ? conLai : chuyen[i]))
        moTa = (i) => (tiet[i] == null ? 'Định mức giáo viên TT 100 trừ giáo viên các môn có giáo viên dạy riêng'
          : `${tiet[i]} tiết/tuần ÷ ${chuan} tiết (TT 99) = tối thiểu ${so(chuyen[i])} giáo viên (Điều 10.3)`)
      } else {
        const pb = kq.phanBoKiem?.dong ?? []
        tiet = mons.map((x) => pb.find((p) => p.ma === x.ma)?.tietTuan)
        const dungLop = tiet.map((t) => (t ?? 0) / chuan)
        const tyLe = mons.map((x, i) => pb.find((p) => p.ma === x.ma)?.apDung ?? dungLop[i])
        const kiem = chiaTheoTyLe(Math.max(0, lamTron1(d.dm - dungLop.reduce((a, b) => a + b, 0))), tyLe.some((v) => v > 0) ? tyLe : dungLop)
        w = mons.map((_, i) => dungLop[i] + kiem[i])
        moTa = (i) => `${tiet[i] ?? 0} tiết/tuần ÷ ${chuan} tiết (TT 99) = tối thiểu ${so(dungLop[i])} (Điều 14.3) + kiêm nhiệm ${kiem[i].toLocaleString('vi-VN')} (chia theo phân bổ ở biểu Cơ cấu VTVL)`
      }
      const dm = chiaTheoTyLe(d.dm, w)
      mons.forEach((x, i) => chiTiet.push({
        key: `GV__${x.ma}`, cha: 'GV', nhom: 'GIAO_VIEN', ten: x.ten, dm: dm[i], cm: x.coMat, cmVC: x.coMatVC, cmHD: x.coMatHD,
        cl: lamTron1(x.coMat - dm[i]), ma: [x.ma], dmCu: x.dinhMuc, canCu: moTa(i),
        tietTuan: tiet[i], toiThieu: tiet[i] == null ? undefined : tiet[i]! / chuan,
      }))
      const tongToiThieu = tiet.reduce<number>((a, t) => a + (t ?? 0) / chuan, 0)
      ghiChu.push(`Giáo viên từng môn tính theo định mức tiết dạy của Thông tư 99/2026/TT-BGDĐT (${chuan} tiết/tuần, thay ${THAM_SO[cap].tietChuan} tiết của TT 05/2025): tối thiểu = tổng số tiết của môn ÷ ${chuan}${cap === 'THCS' ? `; cộng các môn ${so(tongToiThieu)} giáo viên đứng lớp, phần còn lại của định mức ${so(d.dm)} dành cho dạy kiêm, chủ nhiệm, kiêm nhiệm` : ''}.`)
      const cpm = kq.dong.find((x) => x.laGiaoVien && x.dongPhu && x.coMat > 0)
      if (cpm) chiTiet.push({ key: 'GV__' + cpm.ma, cha: 'GV', dmChung: true, nhom: 'GIAO_VIEN', ten: cpm.ten, dm: 0, cl: null, cm: cpm.coMat, cmVC: cpm.coMatVC, cmHD: cpm.coMatHD, ma: [cpm.ma], dmCu: null, canCu: cpm.canCu })
    }
  }
  // Đánh số mục trong từng nhóm, dòng chi tiết gạch đầu dòng
  const stt: Partial<Record<NhomTt100, number>> = {}
  for (const d of chiTiet) d.ten = d.cha && !d.danhSo ? `- ${d.ten}` : `${(stt[d.nhom] = (stt[d.nhom] ?? 0) + 1)}. ${d.ten}`
  dong.splice(0, dong.length, ...chiTiet)

  const trongDm = dong.filter((d) => d.nhom !== 'NGOAI' && !d.cha)
  const cmNgoai = dong.filter((d) => d.nhom === 'NGOAI' && !d.cha).reduce((a, d) => a + (d.cm ?? 0), 0)
  const tong = trongDm.reduce((s, d) => ({ ...s, dm: s.dm + d.dm, cm: s.cm + (d.cm ?? 0), dmCu: s.dmCu + (d.dmCu ?? 0) }), { dm: 0, cm: 0, cl: 0, dmCu: 0, cmNgoai, cmToanTruong: 0, cmVC: 0, cmHD: 0 })
  tong.dm = lamTron1(tong.dm); tong.cm = lamTron1(tong.cm); tong.dmCu = lamTron1(tong.dmCu)
  tong.cl = lamTron1(tong.cm - tong.dm)
  tong.cmToanTruong = lamTron1(tong.cm + cmNgoai)
  // Biên chế / hợp đồng toàn trường: theo người (dòng nào cũng đếm đúng một lần mỗi người)
  tong.cmVC = kq.toanTruong.coMatVC; tong.cmHD = kq.toanTruong.coMatHD
  if (dong.some((d) => d.cm == null)) ghiChu.push('Vị trí chưa có trong khung vị trí việc làm của phần mềm (hỗ trợ tổ chức hoạt động giáo dục, quản lý học sinh) tính có mặt bằng 0 - đơn vị đối chiếu thực tế.')
  return { dong, tong, ghiChu }
}
