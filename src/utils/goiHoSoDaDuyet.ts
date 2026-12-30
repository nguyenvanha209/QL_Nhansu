// Gói toàn bộ hồ sơ đã phê duyệt của một loại, một năm vào một tệp .zip cho Phòng VHXH lưu trữ:
//   00 - UBND phường/            thông báo (Word, danh sách Excel, PDF, bản ký số), quyết định cán bộ quản lý, bảng tổng hợp
//   01 - <Trường>/<Mã phiếu>/    Hồ sơ chung (tờ trình, biên bản, quy chế, minh chứng của phiếu) và thư mục từng người
// Tệp minh chứng lấy từ kho lưu trữ (bucket riêng tư) - cùng một tệp đính nhiều nơi chỉ tải một lần.
import type { MinhChung } from '@/lib/minhChung'
import { taiNoiDungMinhChung } from '@/lib/minhChung'
import type { DeXuatLuong, LoaiDeXuat } from '@/types/deXuat'
import { LOAI_DE_XUAT_LABELS, duocGhiHoSo } from '@/types/deXuat'
import type { LoaiThongBaoKQ, ThongBaoKetQua } from '@/types/thongBao'
import type { VienChuc } from '@/types/vienChuc'
import { nenZip, taiBlob, taoDocx } from './vanBanWord'
import { taoFileExcelA4, trangTuDanhSach } from './excelA4'
import { tenTepDanhSach, theoThuTuTruong, trangDanhSachThongBao, vanBanThongBao } from './thongBaoKetQua'
import { canCuMacDinh, coVuotKhung, docNhoQd, dongCbql, KY_QD, NOI_NHAN_QD, tenFileQd, vanBanQuyetDinh, type ThongTinQd } from './quyetDinhCbql'

export const LOAI_TB_CUA_PHIEU: Partial<Record<LoaiDeXuat, LoaiThongBaoKQ>> = {
  NANG_BAC: 'NANG_LUONG_TX', PHU_CAP_THAM_NIEN: 'PCTN_NANG', PCTN_LAN_DAU: 'PCTN_LAN_DAU', NANG_TRUOC_HAN: 'NANG_TRUOC_HAN',
}

export interface DauVaoGoi {
  loai: LoaiDeXuat
  nam: number
  /** Phiếu đã phê duyệt, đã xếp theo thứ tự trường */
  phieu: DeXuatLuong[]
  thongBaos: ThongBaoKetQua[]
  tenTruong: (donViId: string) => string
  vienChucs: Map<string, VienChuc>
  /** Dòng của bảng tổng hợp người đã phê duyệt (khoá = tiêu đề cột) */
  dongTongHop: Record<string, unknown>[]
  onTienDo?: (xong: number, tong: number) => void
}

export interface KetQuaGoi { soTep: number; soMinhChung: number; loi: string[]; dungLuong: number }

const DUOI: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }

/** Tên thư mục / tệp an toàn trên Windows, cắt ngắn để đường dẫn giải nén không quá dài */
const sach = (s: string, toiDa = 70) => (s.replace(/[\\/:*?"<>|\r\n\t]/g, '-').replace(/\s+/g, ' ').trim().slice(0, toiDa).replace(/[. ]+$/, '') || 'tep')

/** Tên tệp minh chứng: giữ tên gốc, đuôi theo loại thật (ảnh đã nén sang JPEG) */
function tenTep(mc: MinhChung, tienTo = ''): string {
  const m = /^(.*?)(\.[A-Za-z0-9]{1,5})?$/.exec(mc.ten) ?? []
  const duoi = DUOI[mc.loai] ?? (m[2] ?? '').slice(1) ?? 'bin'
  return `${sach(`${tienTo}${m[1] || 'tep'}`)}.${duoi || 'bin'}`
}

const soHai = (n: number) => String(n).padStart(2, '0')

export async function taiGoiHoSoDaDuyet(d: DauVaoGoi): Promise<KetQuaGoi> {
  const tep: Record<string, Uint8Array> = {}
  const them = (thuMuc: string, ten: string, nd: Uint8Array) => {
    const m = /^(.*?)(\.[^.]+)?$/.exec(ten)!
    let p = `${thuMuc}/${ten}`
    for (let i = 2; tep[p]; i++) p = `${thuMuc}/${m[1]} (${i})${m[2] ?? ''}`
    tep[p] = nd
  }
  const loi: string[] = []
  const tenLoai = LOAI_DE_XUAT_LABELS[d.loai]
  const PHUONG = '00 - UBND phường'

  // 1. Liệt kê tệp minh chứng cần tải: theo trường → phiếu → hồ sơ chung / từng người
  const viec: { thuMuc: string; ten: string; mc: MinhChung }[] = []
  const xep = (thuMuc: string, ds: MinhChung[] | undefined, tienTo = '') => ds?.forEach((mc) => viec.push({ thuMuc, ten: tenTep(mc, tienTo), mc }))
  const truongIds = [...new Set(d.phieu.map((p) => p.donViId))]
  const mucLuc: string[] = []
  truongIds.forEach((id, i) => {
    const thuMucTruong = `${soHai(i + 1)} - ${sach(d.tenTruong(id))}`
    for (const dx of d.phieu.filter((p) => p.donViId === id)) {
      const goc = `${thuMucTruong}/${sach(dx.ma)}`
      const truoc = viec.length
      const chung = `${goc}/Hồ sơ chung`
      xep(chung, dx.hoSoTruocHan?.toTrinh, 'Tờ trình - ')
      xep(chung, dx.hoSoTruocHan?.bienBan, 'Biên bản - ')
      xep(chung, dx.hoSoTruocHan?.quyChe, 'Quy chế - ')
      xep(chung, dx.minhChung)
      dx.chiTiet.forEach((ct, k) => {
        const vc = d.vienChucs.get(ct.vienChucId)
        const nguoi = `${goc}/${soHai(k + 1)} - ${sach(vc ? `${vc.ho} ${vc.ten}` : ct.vienChucId)}${duocGhiHoSo(ct) ? '' : ' (không được duyệt)'}`
        xep(nguoi, ct.minhChung)
        xep(nguoi, ct.tapThe?.minhChung, 'Thành tích tập thể - ')
      })
      mucLuc.push(`${thuMucTruong} / ${dx.ma}: ${dx.chiTiet.length} người, ${viec.length - truoc} tệp minh chứng`)
    }
  })

  // 2. Thông báo của phường có người thuộc các phiếu này
  const idPhieu = new Set(d.phieu.map((p) => p.id))
  const loaiTb = LOAI_TB_CUA_PHIEU[d.loai]
  const tbs = d.thongBaos.filter((tb) => tb.loai === loaiTb && tb.dong.some((x) => idPhieu.has(x.deXuatId)))
    .map((tb) => theoThuTuTruong(tb, d.phieu))
  const thuMucTb = (tb: ThongBaoKetQua) => `${PHUONG}/${sach(`Thông báo ${tb.trangThai === 'DA_BAN_HANH' ? `số ${tb.soThongBao || '....'}` : 'bản nháp'} - ${tb.ky} ${tb.nam}`)}`
  for (const tb of tbs) xep(thuMucTb(tb), tb.fileKySo, 'Bản ký số - ')

  // 3. Tải minh chứng: 4 tệp cùng lúc, cùng một tệp chỉ tải một lần
  const daTai = new Map<string, Promise<Uint8Array | null>>()
  let xong = 0
  d.onTienDo?.(0, viec.length)
  let tiep = 0
  const tho = async () => {
    while (tiep < viec.length) {
      const v = viec[tiep++]
      let p = daTai.get(v.mc.path)
      if (!p) {
        p = taiNoiDungMinhChung(v.mc).catch((e: Error) => { loi.push(`${v.thuMuc}/${v.ten}: ${e.message}`); return null })
        daTai.set(v.mc.path, p)
      }
      const nd = await p
      if (nd) them(v.thuMuc, v.ten, nd)
      else if (!loi.some((l) => l.startsWith(`${v.thuMuc}/${v.ten}:`))) loi.push(`${v.thuMuc}/${v.ten}: không tải được`)
      d.onTienDo?.(++xong, viec.length)
    }
  }
  await Promise.all(Array.from({ length: 4 }, tho))
  const soMinhChung = Object.keys(tep).length

  // 4. Văn bản của phường: thông báo (Word), danh sách (Excel, PDF), quyết định cán bộ quản lý (Word)
  const ghiChuQd: string[] = []
  for (const tb of tbs) {
    const tm = thuMucTb(tb)
    const { vb, tenFile } = vanBanThongBao(tb)
    them(tm, tenFile, taoDocx(vb))
    them(tm, `${tenTepDanhSach(tb)}.xlsx`, await taoFileExcelA4(trangDanhSachThongBao(tb)))
    try {
      const { taoPdfThongBao } = await import('./pdfThongBao')
      them(tm, `${tenTepDanhSach(tb)}.pdf`, new Uint8Array((await taoPdfThongBao(tb)).output('arraybuffer')))
    } catch (e) { loi.push(`${tm}/${tenTepDanhSach(tb)}.pdf: không dựng được (${(e as Error).message})`) }
    const cbql = dongCbql(tb)
    if (tb.trangThai === 'DA_BAN_HANH' && cbql.length) {
      const nho = docNhoQd(tb)
      const tt: ThongTinQd = {
        so: nho?.so ?? {}, ngay: nho?.ngay, ky: KY_QD[nho?.kieuKy ?? 'CT'], nguoiKy: nho?.nguoiKy ?? tb.nguoiKy ?? '',
        canCu: nho?.canCu?.split('\n') ?? canCuMacDinh(tb, nho?.ngay), noiNhan: NOI_NHAN_QD,
        canCuVuotKhung: coVuotKhung(tb) ? nho?.canCuVk?.split('\n') ?? canCuMacDinh(tb, nho?.ngay, true) : undefined,
      }
      for (const x of cbql) them(`${tm}/Quyết định cán bộ quản lý`, sach(tenFileQd(tb, x, tt).replace(/\.docx$/, ''), 110) + '.docx', taoDocx(vanBanQuyetDinh(tb, x, d.vienChucs.get(x.vienChucId)?.gioiTinh, tt)))
      const thieuSo = cbql.filter((x) => !tt.so[x.key]?.trim()).length
      ghiChuQd.push(`Thông báo số ${tb.soThongBao || '....'}: ${cbql.length} quyết định cán bộ quản lý (bản Word soạn từ phần mềm${thieuSo || !tt.ngay ? `; ${thieuSo ? `${thieuSo} quyết định chưa có số` : ''}${thieuSo && !tt.ngay ? ', ' : ''}${!tt.ngay ? 'chưa có ngày ký' : ''} - điền ở nút "Soạn quyết định CBQL" trên máy này rồi tải lại` : ''}).`)
    }
  }
  if (d.dongTongHop.length) {
    them(PHUONG, 'Tổng hợp hồ sơ đã phê duyệt.xlsx', await taoFileExcelA4([trangTuDanhSach(d.dongTongHop, 'Tổng hợp', {
      tieuDe: [`TỔNG HỢP HỒ SƠ ${tenLoai.toUpperCase()} ĐÃ PHÊ DUYỆT NĂM ${d.nam}`, `(${d.dongTongHop.length} người, ${d.phieu.length} phiếu, ${truongIds.length} đơn vị)`],
    })]))
  }

  // 5. Mục lục
  const dong = [
    `HỒ SƠ ${tenLoai.toUpperCase()} ĐÃ PHÊ DUYỆT NĂM ${d.nam}`,
    `Lập ngày ${new Date().toLocaleString('vi-VN')} - ${d.phieu.length} phiếu, ${truongIds.length} đơn vị, ${d.dongTongHop.length} người, ${soMinhChung} tệp minh chứng.`,
    '',
    `${PHUONG}: ${tbs.length ? `${tbs.length} thông báo (Word, danh sách Excel và PDF, bản ký số nếu đã tải lên)` : 'chưa lập thông báo kết quả cho các phiếu này'}; bảng tổng hợp người đã phê duyệt.`,
    ...ghiChuQd,
    ...tbs.filter((tb) => tb.trangThai === 'DA_BAN_HANH' && !tb.fileKySo?.length).map((tb) => `Thông báo số ${tb.soThongBao || '....'}: chưa tải bản ký số lên phần mềm.`),
    '',
    'Thư mục các đơn vị (mỗi phiếu một thư mục: "Hồ sơ chung" và thư mục từng người):',
    ...mucLuc.map((m) => `- ${m}`),
    ...(loi.length ? ['', `KHÔNG TẢI ĐƯỢC ${loi.length} TỆP:`, ...loi.map((l) => `- ${l}`)] : []),
  ]
  tep['Mục lục.txt'] = new TextEncoder().encode(`﻿${dong.join('\r\n')}\r\n`)

  const zip = nenZip(tep)
  taiBlob(new Blob([zip as BlobPart], { type: 'application/zip' }), `Hồ sơ ${tenLoai} đã phê duyệt năm ${d.nam}.zip`)
  return { soTep: Object.keys(tep).length, soMinhChung, loi, dungLuong: zip.length }
}
