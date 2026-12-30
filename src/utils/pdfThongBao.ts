import jsPDF from 'jspdf'
import autoTable, { type CellDef } from 'jspdf-autotable'
import type { CapHocTB, LoaiThongBaoKQ, ThongBaoKetQua } from '@/types/thongBao'
import { nhungPhongVanBan } from './phongPdf'
import { ghiKetXuat } from '@/utils/nhatKyKetXuat'
import { COT_HE_SO, dongKemTheoTb, khoiDanhSach, tenTepDanhSach, type KhoiDanhSach } from './thongBaoKetQua'

// Danh sách kèm thông báo kết quả ra PDF: cùng khối, cùng tiêu đề cột với bản Excel, A4 ngang.
// Tải riêng (import động) khi bấm xuất nên jsPDF và phông không nằm trong gói của trang thông báo.
// Phông Times New Roman, xem phongPdf.ts.

const TY_LE_COT: Record<LoaiThongBaoKQ, number[]> = {
  NANG_LUONG_TX: [8, 36, 17, 16, 18, 17, 7, 10, 7, 10, 10, 17, 9, 7, 10, 7, 10, 10, 9, 17, 20],
  NANG_TRUOC_HAN: [9, 38, 20, 18, 20, 18, 8, 12, 20, 40, 13, 8, 12, 20, 16],
  PCTN_LAN_DAU: [8, 30, 18, 30, 18, 16, 18, 15, 26, 19, 13, 18, 18, 25],
  PCTN_NANG: [9, 40, 20, 22, 28, 30, 18, 15, 20, 15, 20, 35],
}
/** Cột chữ căn trái (họ tên, đơn vị, thành tích, ghi chú); còn lại căn giữa */
const COT_TRAI: Record<LoaiThongBaoKQ, number[]> = {
  NANG_LUONG_TX: [1, 20],
  NANG_TRUOC_HAN: [1, 9, 14],
  PCTN_LAN_DAU: [1, 3, 8, 13],
  PCTN_NANG: [1, 5, 11],
}

const LE = { trai: 15, phai: 10, tren: 10, duoi: 10 }

/** Tiêu đề cột nhiều tầng của Excel (ô gộp) thành phần head của autoTable (rowSpan, colSpan) */
function dauBang(k: KhoiDanhSach): CellDef[][] {
  const gop = k.bang.merges
  return k.tieuDe.map((dong, r) => {
    const o: CellDef[] = []
    dong.forEach((v, c) => {
      const g = gop.find((m) => r >= m.s.r && r <= m.e.r && c >= m.s.c && c <= m.e.c)
      if (g && (g.s.r !== r || g.s.c !== c)) return
      o.push({ content: v ?? '', rowSpan: g ? g.e.r - g.s.r + 1 : 1, colSpan: g ? g.e.c - g.s.c + 1 : 1 })
    })
    return o
  })
}

/** Số thập phân viết dấu phẩy như bản Excel hiển thị */
const chu = (v: string | number, laHeSo = false) => (typeof v === 'number'
  ? (laHeSo && Number.isInteger(Math.round(v * 1000) / 10) ? v.toFixed(2) : String(v)).replace('.', ',') : v)

function veKhoi(doc: jsPDF, tb: ThongBaoKetQua, k: KhoiDanhSach, PHONG: string) {
  const rong = doc.internal.pageSize.getWidth()
  const vung = rong - LE.trai - LE.phai
  // Phần đầu: tên cơ quan bên trái, tên danh sách bên phải (như bản Excel)
  const xTrai = LE.trai + 40
  const xPhai = LE.trai + 80 + (vung - 80) / 2
  let y = LE.tren + 5
  doc.setFont(PHONG, 'bold').setFontSize(12)
  doc.text('ỦY BAN NHÂN DÂN', xTrai, y, { align: 'center' })
  doc.text('PHƯỜNG GIA VIÊN', xTrai, y + 5.5, { align: 'center' })
  const dai = doc.getTextWidth('PHƯỜNG GIA VIÊN') / 3
  doc.setLineWidth(0.3).line(xTrai - dai / 2, y + 7, xTrai + dai / 2, y + 7)

  doc.setFontSize(13).text('DANH SÁCH', xPhai, y, { align: 'center' })
  y += 5.5
  for (const dong of doc.splitTextToSize(k.tieuDeDs, vung - 80) as string[]) { doc.text(dong, xPhai, y, { align: 'center' }); y += 5.5 }
  doc.setFontSize(12).text(`- ${k.phamVi} -`, xPhai, y, { align: 'center' })
  y += 5.5
  doc.setFont(PHONG, 'italic').text(dongKemTheoTb(tb), xPhai, y, { align: 'center' })
  y += 5

  const tyLe = TY_LE_COT[tb.loai]
  const tong = tyLe.reduce((a, b) => a + b, 0)
  const trai = COT_TRAI[tb.loai]
  const coChu = k.bang.soCot > 15 ? 8.5 : 10
  autoTable(doc, {
    head: dauBang(k),
    body: k.than.map((r, i): CellDef[] => (k.dongTongHop?.includes(i)
      ? [{ content: String(r[0]), styles: { fontStyle: 'bold' } }, { content: String(r[1]), colSpan: r.length - 1, styles: { fontStyle: 'bold', halign: 'left' } }]
      : r.map((v, c) => ({ content: chu(v, COT_HE_SO[tb.loai].includes(c)) })))),
    startY: y,
    margin: { left: LE.trai, right: LE.phai, top: LE.tren + 4, bottom: LE.duoi },
    tableWidth: vung,
    theme: 'grid',
    rowPageBreak: 'avoid',
    styles: { font: PHONG, fontSize: coChu, cellPadding: { horizontal: 0.8, vertical: 0.7 }, overflow: 'linebreak', valign: 'middle', halign: 'center', textColor: 0, lineColor: 0, lineWidth: 0.2 },
    headStyles: { font: PHONG, fontStyle: 'bold', fillColor: false, textColor: 0 },
    columnStyles: Object.fromEntries(tyLe.map((t, c) => [c, { cellWidth: (t / tong) * vung, halign: trai.includes(c) ? 'left' : 'center' }])),
    // Dòng đánh số cột (A, B, 1, 2...) của nâng lương in nghiêng, không đậm như mẫu
    didParseCell: (d) => {
      if (d.section === 'head' && d.row.index === k.tieuDe.length - 1 && /^[A-Z0-9]{1,2}$/.test(d.cell.text.join(''))) d.cell.styles.fontStyle = 'italic'
    },
  })
  const cuoi = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
  if (k.dongTongHop) return // biểu chung đã có dòng tổng số ở đầu bảng
  let yTong = cuoi + 7
  if (yTong > doc.internal.pageSize.getHeight() - LE.duoi) { doc.addPage(); yTong = LE.tren + 5 }
  doc.setFont(PHONG, 'bold').setFontSize(12)
  doc.text(`Tổng số: ${String(k.soNguoi).padStart(2, '0')} người`, LE.trai, yTong)
}

/** Xuất danh sách kèm thông báo ra PDF (mỗi khối bắt đầu trang mới). `chiCap` để trường chỉ lấy cấp của mình. */
export async function taoPdfThongBao(tb: ThongBaoKetQua, chiCap?: CapHocTB): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const phong = await nhungPhongVanBan(doc)
  const khois = khoiDanhSach(tb, chiCap)
  khois.forEach((k, i) => {
    if (i) doc.addPage()
    veKhoi(doc, tb, k, phong)
  })
  if (!khois.length) doc.setFontSize(12).text('Không có viên chức trong danh sách', LE.trai, LE.tren + 10)
  // Số trang theo NĐ 30/2020: giữa phần lề trên, cỡ 13, không ghi ở trang thứ nhất
  for (let p = 2; p <= doc.getNumberOfPages(); p++) {
    doc.setPage(p)
    doc.setFont(phong, 'normal').setFontSize(13).text(String(p), doc.internal.pageSize.getWidth() / 2, 9, { align: 'center' })
  }
  return doc
}

export async function xuatPdfThongBao(tb: ThongBaoKetQua, chiCap?: CapHocTB): Promise<string> {
  const ten = `${tenTepDanhSach(tb, chiCap)}.pdf`
  const doc = await taoPdfThongBao(tb, chiCap)
  doc.save(ten)
  ghiKetXuat(ten)
  return doc.getFont().fontName
}
