import type { VienChuc } from '@/types/vienChuc'

// Trình độ lý luận chính trị, quản lý nhà nước, tin học, ngoại ngữ - chỉ khai ở khối Cơ quan UBND phường và Đơn vị
// sự nghiệp (anh Hạ yêu cầu 26/12/2026); khối Trường học vẫn dùng ô "Trình độ khác".
// LLCT, QLNN chọn theo danh sách để thống kê; tin học, ngoại ngữ có gợi ý, gõ được giá trị khác.

export const LY_LUAN_CHINH_TRI: { key: string; ten: string }[] = [
  { key: 'SC', ten: 'Sơ cấp' }, { key: 'TC', ten: 'Trung cấp' }, { key: 'CC', ten: 'Cao cấp' }, { key: 'CN', ten: 'Cử nhân' },
]
export const QUAN_LY_NHA_NUOC: { key: string; ten: string }[] = [
  { key: 'CS', ten: 'Cán sự' }, { key: 'CV', ten: 'Chuyên viên' }, { key: 'CVC', ten: 'Chuyên viên chính' }, { key: 'CVCC', ten: 'Chuyên viên cao cấp' },
]
export const GOI_Y_TIN_HOC = [
  'Ứng dụng CNTT cơ bản', 'Ứng dụng CNTT nâng cao', 'Chứng chỉ A', 'Chứng chỉ B', 'Chứng chỉ C', 'Trung cấp', 'Cao đẳng', 'Đại học trở lên',
]
export const GOI_Y_NGOAI_NGU = [
  ...['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'chứng chỉ A', 'chứng chỉ B', 'chứng chỉ C'].map((b) => `Tiếng Anh ${b}`), 'Đại học tiếng Anh',
]

export type TruongTrinhDo = 'lyLuanChinhTri' | 'quanLyNhaNuoc' | 'tinHoc' | 'ngoaiNgu'
export const COT_TRINH_DO: { key: TruongTrinhDo; ten: string; rong: number; ds?: { key: string; ten: string }[]; goiY?: string[] }[] = [
  { key: 'lyLuanChinhTri', ten: 'Lý luận chính trị', rong: 130, ds: LY_LUAN_CHINH_TRI },
  { key: 'quanLyNhaNuoc', ten: 'Quản lý nhà nước', rong: 150, ds: QUAN_LY_NHA_NUOC },
  { key: 'tinHoc', ten: 'Tin học', rong: 150, goiY: GOI_Y_TIN_HOC },
  { key: 'ngoaiNgu', ten: 'Ngoại ngữ', rong: 150, goiY: GOI_Y_NGOAI_NGU },
]

/** Tên hiển thị của giá trị trình độ; chưa khai trả về rỗng */
export function tenTrinhDo(cot: TruongTrinhDo, giaTri?: string): string {
  if (!giaTri) return ''
  return COT_TRINH_DO.find((c) => c.key === cot)?.ds?.find((x) => x.key === giaTri)?.ten ?? giaTri
}

/** Đọc chữ trong ô Excel: nhận cả tên đầy đủ và viết tắt (TC, CVC); không nhận ra ở cột có danh sách thì undefined */
export function docTrinhDo(cot: TruongTrinhDo, chu: string): string | undefined {
  const t = chu.trim()
  const ds = COT_TRINH_DO.find((c) => c.key === cot)?.ds
  if (!t || !ds) return t || undefined
  const s = t.toLocaleLowerCase('vi')
  return ds.find((x) => x.key.toLowerCase() === s || x.ten.toLocaleLowerCase('vi') === s)?.key
}

export const CHUA_KHAI = '__CHUA_KHAI'

/** Bộ lọc của cột: các giá trị đang có, theo thứ tự danh sách, thêm "Chưa khai" */
export function locTrinhDo(cot: TruongTrinhDo, ds: Pick<VienChuc, TruongTrinhDo>[]) {
  const co = new Set(ds.map((v) => v[cot]).filter(Boolean) as string[])
  const chuan = COT_TRINH_DO.find((c) => c.key === cot)?.ds
  const giaTri = chuan ? chuan.filter((x) => co.has(x.key)).map((x) => x.key) : [...co].sort((a, b) => a.localeCompare(b, 'vi'))
  return [...giaTri.map((g) => ({ text: tenTrinhDo(cot, g), value: g })), { text: 'Chưa khai', value: CHUA_KHAI }]
}
