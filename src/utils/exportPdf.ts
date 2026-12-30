import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { ghiKetXuat } from '@/utils/nhatKyKetXuat'
import { nhungPhongVanBan } from './phongPdf'

export async function exportToPdf(
  title: string,
  headers: string[],
  rows: (string | number)[][],
  filename: string,
  ghiChu?: string,
): Promise<string> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const font = await nhungPhongVanBan(doc)

  doc.setFont(font, 'bold')
  doc.setFontSize(14)
  doc.text(title, 14, 16)

  doc.setFont(font, 'normal')
  doc.setFontSize(11)
  doc.text(`Ngày xuất: ${new Date().toLocaleString('vi-VN')}`, 14, 22)
  if (ghiChu) doc.text(ghiChu, 14, 27)

  autoTable(doc, {
    head: [headers],
    body: rows.map((r) => r.map((o) => (o === null || o === undefined ? '' : String(o)))),
    startY: ghiChu ? 32 : 28,
    styles: { font, fontSize: 10, cellPadding: 1.2, overflow: 'linebreak', valign: 'middle', textColor: 0, lineColor: 0, lineWidth: 0.2 },
    headStyles: { font, fontStyle: 'bold', fillColor: [241, 245, 249], textColor: 0, halign: 'center' },
    theme: 'grid',
    margin: { left: 10, right: 10 },
    tableWidth: 'auto',
    didDrawPage: (d) => {
      // Số trang ở chân mỗi trang, để bản in nhiều trang không bị lẫn
      const trang = doc.getNumberOfPages()
      doc.setFont(font, 'normal')
      doc.setFontSize(10)
      doc.text(
        `Trang ${d.pageNumber}/${trang}`,
        doc.internal.pageSize.getWidth() - 10,
        doc.internal.pageSize.getHeight() - 6,
        { align: 'right' },
      )
    },
  })

  doc.save(`${filename}.pdf`)
  ghiKetXuat(`${filename}.pdf`)
  return font
}
