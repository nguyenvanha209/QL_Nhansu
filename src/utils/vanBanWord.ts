import { ghiKetXuat } from '@/utils/nhatKyKetXuat'
/**
 * Văn bản Word (.docx) đúng thể thức Nghị định 30/2020/NĐ-CP, theo mẫu thông báo của Phòng VHXH (anh Hạ gửi 09/12/2026):
 * - Khổ A4, lề trên 2 cm, dưới 2 cm, trái 3 cm, phải 2 cm; Times New Roman; số trang ở giữa lề trên, từ trang 2.
 * - Phần đầu là bảng 2 cột không viền (6 cm / 10 cm): tên cơ quan ban hành (in hoa, đậm, cỡ 13), số ký hiệu (cỡ 13);
 *   quốc hiệu (in hoa, đậm, cỡ 13), tiêu ngữ (đậm, cỡ 14), địa danh, ngày tháng (nghiêng, cỡ 13).
 * - Đường kẻ nét liền: dưới tên cơ quan ban hành (2,54 cm), dưới tiêu ngữ (5,64 cm, bằng dòng chữ), dưới trích yếu
 *   (4,26 cm); đặt giữa ô, giữa trang như mẫu.
 * - Tên loại văn bản, trích yếu: đậm, cỡ 14, căn giữa. Nội dung cỡ 14, căn đều hai bên, thụt đầu dòng 1 cm,
 *   cách đoạn sau 6 pt, giãn dòng 1,2.
 * - Nơi nhận: "Nơi nhận:" nghiêng đậm cỡ 12, các nơi nhận cỡ 11; quyền hạn, chức vụ người ký in hoa đậm cỡ 13, họ tên đậm.
 * File dựng tay theo chuẩn Office Open XML (không cần thư viện), nén dạng lưu trữ (không nén).
 */

export interface DoanVan {
  text: string
  /** Căn giữa, không thụt đầu dòng (VD "(Có danh sách kèm theo)") */
  giua?: boolean
  nghieng?: boolean
  dam?: boolean
  /** Đoạn nhiều kiểu chữ (VD "Điều 1." đậm, phần sau thường) - có thì thay cho `text` */
  phan?: { text: string; dam?: boolean; nghieng?: boolean }[]
  /** Cách trước đoạn (pt) - VD dòng "QUYẾT ĐỊNH:" */
  truoc?: number
  /** Cách sau đoạn (pt), mặc định 6 */
  sau?: number
  /** Giữ cùng trang với đoạn sau (VD điều cuối đi cùng phần chữ ký) */
  giuVoiSau?: boolean
  /** Co giãn khoảng cách chữ (pt, âm là co lại) - VD dòng Điều 1 co 0,4 pt cho họ tên khỏi rớt dòng như QĐ 3027/QĐ-UBND */
  nen?: number
}

/** Ô bảng: null = bị ô bên trái gộp ngang che; `doc: 'tiep'` = phần dưới của ô gộp dọc */
export type OWord = string | number | null | {
  t?: string | number
  /** Gộp ngang số cột */
  span?: number
  /** Gộp dọc: 'dau' ô trên cùng, 'tiep' các ô dưới */
  doc?: 'dau' | 'tiep'
  can?: 'left' | 'center' | 'right'
  dam?: boolean
  nghieng?: boolean
}
/** Bảng có viền trong phần nội dung (báo cáo) */
export interface BangWord {
  /** Độ rộng các cột (twip); tổng có thể rộng hơn khổ chữ một chút, bảng căn giữa trang */
  cot: number[]
  dong: OWord[][]
  /** Số dòng tiêu đề (đậm, lặp lại đầu mỗi trang) */
  tieuDe?: number
  /** Cỡ chữ (mặc định 12), tiêu đề (mặc định bằng cỡ chữ) */
  co?: number
  coTieuDe?: number
  /** Cột căn trái (còn lại căn giữa) */
  canTrai?: number[]
  /** Dòng in đậm (chỉ số trong `dong`) */
  dongDam?: number[]
  /** Màu nền dòng (hex, VD 'F1F5F9') */
  nen?: Record<number, string>
}

export interface VanBanWord {
  /** Tên cơ quan chủ quản (in hoa, không đậm) - VD 'UBND PHƯỜNG GIA VIÊN' trên văn bản của Phòng, của trường */
  coQuanChuQuan?: string
  /** Tên cơ quan ban hành, mỗi phần tử một dòng (in hoa, đậm) - VD ['ỦY BAN NHÂN DÂN', 'PHƯỜNG GIA VIÊN'] */
  coQuan: string[]
  /** Dòng số, ký hiệu - VD 'Số: 12/TB-UBND' */
  so: string
  /** Địa danh, ngày tháng - VD 'Gia Viên, ngày 09 tháng 12 năm 2026' */
  ngay: string
  /** Tên loại văn bản - VD 'THÔNG BÁO' */
  tenLoai: string
  trichYeu: string
  doan: (string | DoanVan | { bang: BangWord })[]
  noiNhan: string[]
  /** Các dòng quyền hạn, chức vụ người ký (in hoa đậm) - VD ['TM. ỦY BAN NHÂN DÂN', 'CHỦ TỊCH'] */
  ky: string[]
  nguoiKy: string
  /** Giãn dòng phần nội dung (mặc định 1,2); quyết định cá nhân theo mẫu QĐ 3025/QĐ-UBND dùng dòng đơn cho vừa 01 trang */
  gianDong?: number
  /** Khổ A4 nằm ngang (báo cáo có bảng nhiều cột) */
  ngang?: boolean
  /** Lề trên (cm), mặc định 2 cm - mẫu QĐ 3025/QĐ-UBND để 1 cm cho quyết định vừa 01 trang */
  leTren?: number
  /** Cỡ chữ phần nội dung (13 - 14 theo NĐ 30), mặc định 14 */
  coNoiDung?: number
  /** Cỡ chữ dòng địa danh, ngày tháng và họ tên người ký, mặc định 13 - quyết định chốt QĐ 3027/QĐ-UBND dùng 14 */
  coNgayKy?: number
  /** Cỡ chữ tên cơ quan ban hành (NĐ 30: 12 - 13), mặc định 13 - tên dài như "PHÒNG VĂN HÓA - XÃ HỘI" dùng 12 cho khỏi xuống dòng */
  coCoQuan?: number
}

// ── Kích thước (twip: 1/1440 inch; EMU: 1/914400 inch; 1 twip = 635 EMU) ──
const A4 = { rong: 11906, cao: 16838 }
const LE = { tren: 1134, duoi: 1134, trai: 1701, phai: 1134, dauTrang: 567, chanTrang: 709 }
const RONG_CHU = A4.rong - LE.trai - LE.phai // 9071 twip = 16 cm
// Cột trái 6 cm, cột phải 10 cm: khổ A4 hẹp hơn khổ Letter của mẫu, chia 40/60 thì quốc hiệu cỡ 13 đậm bị xuống dòng
const COT_TRAI = 3402
/** Khổ chữ khi giấy nằm ngang: 14003 twip */
export const RONG_CHU_NGANG = A4.cao - LE.trai - LE.phai
const LE_O = 15 // lề trong ô bảng (twip), như mẫu
const EMU = (twip: number) => twip * 635
/** Độ dài các đường kẻ theo mẫu (EMU) */
export const DAI_KE = { coQuan: 914400, tieuNgu: 2028825, trichYeu: 1532255 }
/** Đường kẻ cách chân dòng chữ phía trên ~2 pt như mẫu */
const KE_CACH = 25400

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

interface KieuChu { co?: number; dam?: boolean; nghieng?: boolean; nen?: number }
const rPr = ({ co = 14, dam, nghieng, nen }: KieuChu) =>
  `<w:rPr>${dam ? '<w:b/><w:bCs/>' : ''}${nghieng ? '<w:i/><w:iCs/>' : ''}${nen ? `<w:spacing w:val="${Math.round(nen * 20)}"/>` : ''}<w:sz w:val="${co * 2}"/><w:szCs w:val="${co * 2}"/></w:rPr>`
const run = (text: string, k: KieuChu) => `<w:r>${rPr(k)}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`

interface KieuDoan extends KieuChu {
  can?: 'center' | 'both' | 'left' | 'right'
  truoc?: number // pt
  sau?: number // pt
  dong?: number // giãn dòng (1 = đơn)
  thut?: number // thụt đầu dòng (twip)
  giuVoiSau?: boolean
}
const doan = (noiDung: string, k: KieuDoan) => {
  const pPr = `<w:pPr>${k.giuVoiSau ? '<w:keepNext/>' : ''}<w:spacing w:before="${(k.truoc ?? 0) * 20}" w:after="${(k.sau ?? 0) * 20}" w:line="${Math.round((k.dong ?? 1) * 240)}" w:lineRule="auto"/>${k.thut ? `<w:ind w:firstLine="${k.thut}"/>` : ''}<w:jc w:val="${k.can ?? 'left'}"/>${rPr(k)}</w:pPr>`
  return `<w:p>${pPr}${noiDung}</w:p>`
}

let soHinh = 0
/** Đường kẻ nét liền 0,75 pt, neo vào đoạn chứa nó: lệch ngang x (EMU, tính từ mép trái cột chữ), lệch dọc y (EMU) */
function duongKe(x: number, y: number, dai: number): string {
  const id = ++soHinh
  const pt = (e: number) => (e / 12700).toFixed(2)
  return `<w:r><w:rPr><w:noProof/></w:rPr><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing>`
    + `<wp:anchor distT="0" distB="0" distL="114300" distR="114300" simplePos="0" relativeHeight="${251659264 + id}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1">`
    + `<wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column"><wp:posOffset>${Math.round(x)}</wp:posOffset></wp:positionH>`
    + `<wp:positionV relativeFrom="paragraph"><wp:posOffset>${Math.round(y)}</wp:posOffset></wp:positionV>`
    + `<wp:extent cx="${dai}" cy="0"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>`
    + `<wp:docPr id="${id}" name="Đường kẻ ${id}"/><wp:cNvGraphicFramePr/>`
    + `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">`
    + `<wps:wsp><wps:cNvCnPr/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${dai}" cy="0"/></a:xfrm><a:prstGeom prst="line"><a:avLst/></a:prstGeom>`
    + `<a:ln w="9525"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln></wps:spPr><wps:bodyPr/></wps:wsp>`
    + `</a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice><mc:Fallback><w:pict>`
    + `<v:line style="position:absolute;z-index:${id};mso-position-horizontal-relative:text;mso-position-vertical-relative:text" from="${pt(x)}pt,${pt(y)}pt" to="${pt(x + dai)}pt,${pt(y)}pt" strokecolor="black" strokeweight=".75pt"/>`
    + `</w:pict></mc:Fallback></mc:AlternateContent></w:r>`
}
/** Đoạn trống chứa đường kẻ căn giữa trong cột rộng `rongCot` (twip) */
const doanKe = (rongCot: number, dai: number, k: KieuDoan, cach = KE_CACH) => doan(duongKe((EMU(rongCot) - dai) / 2, cach, dai), k)

const o = (rong: number, noiDung: string) =>
  `<w:tc><w:tcPr><w:tcW w:w="${rong}" w:type="dxa"/><w:tcMar><w:top w:w="${LE_O}" w:type="dxa"/><w:left w:w="${LE_O}" w:type="dxa"/><w:bottom w:w="${LE_O}" w:type="dxa"/><w:right w:w="${LE_O}" w:type="dxa"/></w:tcMar></w:tcPr>${noiDung}</w:tc>`
const KHONG_VIEN = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((c) => `<w:${c} w:val="nil"/>`).join('')
const bang2Cot = (rong: [number, number], trai: string, phai: string) =>
  `<w:tbl><w:tblPr><w:tblW w:w="${rong[0] + rong[1]}" w:type="dxa"/><w:tblBorders>${KHONG_VIEN}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="0000"/></w:tblPr>`
  + `<w:tblGrid><w:gridCol w:w="${rong[0]}"/><w:gridCol w:w="${rong[1]}"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>${o(rong[0], trai)}${o(rong[1], phai)}</w:tr></w:tbl>`

const VIEN = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((c) => `<w:${c} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join('')
function bangCoVien(b: BangWord): string {
  const co = b.co ?? 12
  const soTd = b.tieuDe ?? 0
  const tong = b.cot.reduce((s, x) => s + x, 0)
  const hang = b.dong.map((r, ri) => {
    const laTd = ri < soTd
    const dam = laTd || !!b.dongDam?.includes(ri)
    const nen = b.nen?.[ri]
    let o = ''
    for (let c = 0; c < b.cot.length; c++) {
      const v = r[c]
      if (v === null && c > 0) continue
      const x = v !== null && typeof v === 'object' ? v : { t: v ?? '' }
      const span = Math.max(1, x.span ?? 1)
      const rong = b.cot.slice(c, c + span).reduce((s, w) => s + w, 0)
      const can = x.can ?? (laTd ? 'center' : b.canTrai?.includes(c) ? 'left' : 'center')
      const text = x.doc === 'tiep' ? '' : String(x.t ?? '')
      const kc = { co: laTd ? (b.coTieuDe ?? co) : co, dam: x.dam ?? dam, nghieng: x.nghieng }
      o += `<w:tc><w:tcPr><w:tcW w:w="${rong}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}${x.doc === 'dau' ? '<w:vMerge w:val="restart"/>' : x.doc === 'tiep' ? '<w:vMerge/>' : ''}`
        + `${nen ? `<w:shd w:val="clear" w:color="auto" w:fill="${nen}"/>` : ''}<w:vAlign w:val="center"/></w:tcPr>`
        + text.split('\n').map((d) => doan(d ? run(d, kc) : '', { can, co: kc.co, truoc: 2, sau: 2 })).join('') + '</w:tc>'
    }
    return `<w:tr><w:trPr><w:cantSplit/>${laTd ? '<w:tblHeader/>' : ''}<w:jc w:val="center"/></w:trPr>${o}</w:tr>`
  }).join('')
  return `<w:tbl><w:tblPr><w:tblW w:w="${tong}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>${VIEN}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="57" w:type="dxa"/><w:right w:w="57" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="0000"/></w:tblPr>`
    + `<w:tblGrid>${b.cot.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${hang}</w:tbl>`
    // Đoạn ngắn tách bảng với đoạn sau
    + doan('', { co: 6, sau: 4 })
}

function noiDungVanBan(vb: VanBanWord): string {
  soHinh = 0
  const rongChu = vb.ngang ? RONG_CHU_NGANG : RONG_CHU
  // Khổ ngang: hai khối đầu văn bản giữ cân đối hai nửa trang
  const cotTrai = vb.ngang ? 5400 : COT_TRAI
  const cotPhai = rongChu - cotTrai
  const giua = (text: string, k: KieuChu, them: KieuDoan = {}) => doan(run(text, k), { can: 'center', co: k.co, ...them })
  const rongTrai = cotTrai - 2 * LE_O
  const rongPhai = cotPhai - 2 * LE_O
  // ── Phần đầu: cơ quan ban hành, số ký hiệu | quốc hiệu, tiêu ngữ, địa danh ngày tháng ──
  const trai = [
    ...(vb.coQuanChuQuan ? [giua(vb.coQuanChuQuan, { co: 13 })] : []),
    ...vb.coQuan.map((d) => giua(d, { co: vb.coCoQuan ?? 13, dam: true })),
    doanKe(rongTrai, DAI_KE.coQuan, { can: 'center', co: 13 }),
    giua(vb.so, { co: 13 }),
  ].join('')
  const phai = [
    giua('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { co: 13, dam: true }),
    giua('Độc lập - Tự do - Hạnh phúc', { co: 14, dam: true }),
    doanKe(rongPhai, DAI_KE.tieuNgu, { can: 'center', co: 13 }),
    giua(vb.ngay, { co: vb.coNgayKy ?? 13, nghieng: true }),
  ].join('')
  // ── Tên loại, trích yếu, đường kẻ dưới trích yếu ──
  const tieuDe = giua(vb.tenLoai, { co: 14, dam: true }, { truoc: 18, giuVoiSau: true })
    + vb.trichYeu.split('\n').map((d) => giua(d, { co: 14, dam: true }, { giuVoiSau: true })).join('')
    // Trích yếu hay có dấu nặng ở dòng cuối: kẻ cách thêm 2 pt cho khỏi chạm chữ
    + doanKe(rongChu, DAI_KE.trichYeu, { can: 'center', co: 4, sau: 6 }, 2 * KE_CACH)
  // ── Nội dung ──
  const coNd = vb.coNoiDung ?? 14
  const than = vb.doan.map((d0) => {
    if (typeof d0 === 'object' && 'bang' in d0) return bangCoVien(d0.bang)
    const d: DoanVan = typeof d0 === 'string' ? { text: d0 } : d0
    const noiDung = d.phan?.length ? d.phan.map((p) => run(p.text, { co: coNd, dam: p.dam ?? d.dam, nghieng: p.nghieng ?? d.nghieng, nen: d.nen })).join('') : run(d.text, { co: coNd, dam: d.dam, nghieng: d.nghieng, nen: d.nen })
    return doan(noiDung, {
      can: d.giua ? 'center' : 'both', co: coNd, sau: d.sau ?? 6, giuVoiSau: d.giuVoiSau, dong: vb.gianDong ?? 1.2, thut: d.giua ? undefined : 567, truoc: d.truoc,
    })
  }).join('')
  // ── Nơi nhận | quyền hạn, chức vụ, họ tên người ký ──
  const noiNhan = doan(run('Nơi nhận:', { co: 12, dam: true, nghieng: true }), { truoc: 12, co: 12, giuVoiSau: true })
    + vb.noiNhan.map((n) => doan(run(n, { co: 11 }), { co: 11 })).join('')
  const ky = vb.ky.map((d, i) => giua(d, { co: 13, dam: true }, { truoc: i === 0 ? 12 : 0, giuVoiSau: true })).join('')
    + Array.from({ length: 4 }, () => doan('', { co: 13, giuVoiSau: true })).join('')
    + giua(vb.nguoiKy, { co: vb.coNgayKy ?? 13, dam: true })
  const nua = Math.round(rongChu / 2)

  return bang2Cot([cotTrai, cotPhai], trai, phai) + tieuDe + than + bang2Cot([nua, rongChu - nua], noiNhan, ky)
}

const NS = 'xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:w10="urn:schemas-microsoft-com:office:word" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" mc:Ignorable="w14 wp14"'
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'

function cacTep(vb: VanBanWord): Record<string, string> {
  const document = `${XML}<w:document ${NS}><w:body>${noiDungVanBan(vb)}`
    // Đoạn cuối bắt buộc sau bảng chữ ký: cỡ 1 pt để không đẩy bảng chữ ký sang trang sau
    + '<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr></w:pPr></w:p>'
    + `<w:sectPr><w:headerReference w:type="default" r:id="rIdHeader"/>${vb.ngang ? `<w:pgSz w:w="${A4.cao}" w:h="${A4.rong}" w:orient="landscape"/>` : `<w:pgSz w:w="${A4.rong}" w:h="${A4.cao}"/>`}`
    + `<w:pgMar w:top="${vb.leTren != null ? Math.round(vb.leTren * 567) : LE.tren}" w:right="${LE.phai}" w:bottom="${LE.duoi}" w:left="${LE.trai}" w:header="${LE.dauTrang}" w:footer="${LE.chanTrang}" w:gutter="0"/>`
    + `<w:cols w:space="708"/><w:titlePg/><w:docGrid w:linePitch="360"/></w:sectPr></w:body></w:document>`
  // Số trang: giữa lề trên, chữ đứng cỡ 13, không hiện ở trang đầu (titlePg)
  const header = `${XML}<w:hdr ${NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr>`
    + `<w:r>${rPr({ co: 13 })}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${rPr({ co: 13 })}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>`
    + `<w:r>${rPr({ co: 13 })}<w:fldChar w:fldCharType="separate"/></w:r><w:r>${rPr({ co: 13 })}<w:t>2</w:t></w:r><w:r>${rPr({ co: 13 })}<w:fldChar w:fldCharType="end"/></w:r></w:p></w:hdr>`
  const styles = `${XML}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">`
    + `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="28"/><w:szCs w:val="28"/><w:lang w:val="vi-VN" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>`
    + `<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>`
    + `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>`
    + `<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>`
    + `</w:styles>`
  const settings = `${XML}<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/>`
    + `<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`
  return {
    '[Content_Types].xml': `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
      + `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>`
      + `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>`
      + `<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>`
      + `<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>`,
    '_rels/.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`
      + `<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
      + `<Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>`
      + `<Relationship Id="rIdHeader" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/></Relationships>`,
    'word/document.xml': document,
    'word/styles.xml': styles,
    'word/settings.xml': settings,
    'word/header1.xml': header,
  }
}

// ── Nén zip dạng lưu trữ (method 0) ──
const BANG_CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()
function crc32(b: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = BANG_CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
/** Gói các tệp vào một .zip (không nén, tên tệp UTF-8) */
export function nenZip(tep: Record<string, string | Uint8Array>): Uint8Array {
  const enc = new TextEncoder()
  const phan: Uint8Array[] = []
  const mucLuc: Uint8Array[] = []
  let viTri = 0
  for (const [ten, noiDung] of Object.entries(tep)) {
    const t = enc.encode(ten)
    const d = typeof noiDung === 'string' ? enc.encode(noiDung) : noiDung
    const crc = crc32(d)
    const dau = new DataView(new ArrayBuffer(30))
    dau.setUint32(0, 0x04034b50, true); dau.setUint16(4, 20, true); dau.setUint16(6, 0x0800, true) // tên tệp UTF-8
    dau.setUint16(8, 0, true); dau.setUint16(10, 0, true); dau.setUint16(12, 0x21, true)
    dau.setUint32(14, crc, true); dau.setUint32(18, d.length, true); dau.setUint32(22, d.length, true)
    dau.setUint16(26, t.length, true); dau.setUint16(28, 0, true)
    phan.push(new Uint8Array(dau.buffer), t, d)
    const ml = new DataView(new ArrayBuffer(46))
    ml.setUint32(0, 0x02014b50, true); ml.setUint16(4, 20, true); ml.setUint16(6, 20, true); ml.setUint16(8, 0x0800, true)
    ml.setUint16(10, 0, true); ml.setUint16(12, 0, true); ml.setUint16(14, 0x21, true)
    ml.setUint32(16, crc, true); ml.setUint32(20, d.length, true); ml.setUint32(24, d.length, true)
    ml.setUint16(28, t.length, true); ml.setUint32(42, viTri, true)
    mucLuc.push(new Uint8Array(ml.buffer), t)
    viTri += 30 + t.length + d.length
  }
  const coMucLuc = mucLuc.reduce((s, b) => s + b.length, 0)
  const cuoi = new DataView(new ArrayBuffer(22))
  const soTep = Object.keys(tep).length
  cuoi.setUint32(0, 0x06054b50, true); cuoi.setUint16(8, soTep, true); cuoi.setUint16(10, soTep, true)
  cuoi.setUint32(12, coMucLuc, true); cuoi.setUint32(16, viTri, true)
  const tatCa = [...phan, ...mucLuc, new Uint8Array(cuoi.buffer)]
  const ra = new Uint8Array(tatCa.reduce((s, b) => s + b.length, 0))
  let p = 0
  for (const b of tatCa) { ra.set(b, p); p += b.length }
  return ra
}

/** Dựng văn bản .docx (byte) */
export function taoDocx(vb: VanBanWord): Uint8Array {
  return nenZip(cacTep(vb))
}

export const taiBlob = (blob: Blob, tenFile: string) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = tenFile
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  ghiKetXuat(tenFile)
}
const DUOI_DOCX = (ten: string) => (ten.endsWith('.docx') ? ten : `${ten}.docx`)

/** Dựng và tải văn bản .docx về máy */
export function taiDocx(vb: VanBanWord, tenFile: string) {
  taiBlob(new Blob([taoDocx(vb) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), DUOI_DOCX(tenFile))
}

/** Tải nhiều văn bản .docx gói trong một tệp .zip (VD quyết định cho từng người) */
export function taiZipDocx(ds: { vb: VanBanWord; tenFile: string }[], tenZip: string) {
  const tep: Record<string, Uint8Array> = {}
  for (const x of ds) tep[DUOI_DOCX(x.tenFile.replace(/[\\/:*?"<>|]/g, '-'))] = taoDocx(x.vb)
  taiBlob(new Blob([nenZip(tep) as BlobPart], { type: 'application/zip' }), tenZip.endsWith('.zip') ? tenZip : `${tenZip}.zip`)
}
