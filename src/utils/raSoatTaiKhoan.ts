import dayjs from 'dayjs'
import type { User } from '@/types/auth'
import { ROLE_LABELS } from '@/types/auth'
import type { DonVi } from '@/types/donVi'
import type { VienChuc } from '@/types/vienChuc'
import { isDangCongTac } from '@/types/vienChuc'
import type { AnToanTaiKhoan } from '@/lib/auth'
import type { O } from './excelA4'
import { can, demQuyenRieng } from './rbac'

export interface DongRaSoat {
  user: User
  donViTen: string
  at?: AnToanTaiKhoan['ds'][number]
  /** Việc cần xem lại; rỗng = ổn */
  canXem: string[]
}

const SO_NGAY_BO_KHONG = 90
const chuanTen = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi')

/** Đối chiếu danh sách tài khoản với hồ sơ nhân sự, đơn vị và tình trạng đăng nhập để tìm tài khoản cần thu hồi, chỉnh quyền */
export function raSoatTaiKhoan(users: User[], donVis: DonVi[], vienChucs: VienChuc[], at: AnToanTaiKhoan | null): DongRaSoat[] {
  const dv = new Map(donVis.map((d) => [d.id, d]))
  const theoTen = new Map(at?.ds.map((x) => [x.username, x]))
  const dangLam = new Set<string>()
  const daRoi = new Set<string>()
  for (const v of vienChucs) {
    const k = `${chuanTen(`${v.ho} ${v.ten}`)}|${v.donViId}`
    ;(v.active !== false && isDangCongTac(v) ? dangLam : daRoi).add(k)
  }
  return users.filter((u) => u.active).map((u) => {
    const x = theoTen.get(u.username)
    const canXem: string[] = []
    const d = u.donViId ? dv.get(u.donViId) : undefined
    if (u.donViId && !d?.active) canXem.push('Đơn vị đã ngừng hoạt động')
    const k = `${chuanTen(u.fullName)}|${u.donViId}`
    if (daRoi.has(k) && !dangLam.has(k)) canXem.push('Người đứng tên đã chuyển hoặc nghỉ')
    if (at && !x) canXem.push('Chưa có mật khẩu trên máy chủ')
    if (x && !x.dang_nhap_cuoi) canXem.push('Chưa đăng nhập lần nào')
    else if (x?.dang_nhap_cuoi && dayjs().diff(x.dang_nhap_cuoi, 'day') > SO_NGAY_BO_KHONG) canXem.push(`Hơn ${SO_NGAY_BO_KHONG} ngày không đăng nhập`)
    if (x && !x.hai_lop) {
      if (at?.han_hai_lop) canXem.push('Chưa bật hai lớp')
      else if (can(u, 'admin', 'admin')) canXem.push('Quản trị chưa bật hai lớp')
    }
    return { user: u, donViTen: u.donViId ? d?.ten ?? u.donViId : 'Toàn phường', at: x, canXem }
  }).sort((a, b) => Number(b.canXem.length > 0) - Number(a.canXem.length > 0))
}

export const tinhTrangMatKhau = (x?: AnToanTaiKhoan['ds'][number]) =>
  !x ? '' : x.phai_doi ? 'Chờ tự đổi' : x.dat_chuan ? 'Đạt chuẩn' : 'Theo quy tắc cũ'

/** Danh sách tài khoản để lãnh đạo ký xác nhận kỳ rà soát */
export async function xuatRaSoat(ds: DongRaSoat[]) {
  const { xuatExcelA4 } = await import('./excelA4')
  const n = 9
  const h = (o: Record<number, O>): O[] => Array.from({ length: n }, (_, i) => o[i] ?? null)
  const ngay = dayjs()
  const than = ds.map((r, i): O[] => [
    i + 1, r.user.username, r.user.fullName, ROLE_LABELS[r.user.role], r.donViTen,
    demQuyenRieng(r.user.quyenRieng) ? `${demQuyenRieng(r.user.quyenRieng)} quyền riêng` : 'Theo vai trò',
    r.at?.dang_nhap_cuoi ? dayjs(r.at.dang_nhap_cuoi).format('DD/MM/YYYY') : '', r.canXem.join('; '), '',
  ])
  const dau: O[][] = [
    h({ 0: 'UBND PHƯỜNG GIA VIÊN', 4: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM' }),
    h({ 0: 'PHÒNG VĂN HÓA - XÃ HỘI', 4: 'Độc lập - Tự do - Hạnh phúc' }),
    [],
    h({ 0: 'DANH SÁCH RÀ SOÁT TÀI KHOẢN, QUYỀN TRUY CẬP' }),
    h({ 0: `Phần mềm Quản lý nhân sự, thời điểm ${ngay.format('HH:mm [ngày] DD/MM/YYYY')}` }),
    [],
  ]
  const r0 = dau.length
  const het = r0 + than.length
  const k = het + 2
  await xuatExcelA4(`Ra-soat-tai-khoan-${ngay.format('YYYYMMDD')}`, [{
    ten: 'Ra soat tai khoan', huong: 'ngang', coChu: 11,
    dong: [
      ...dau,
      ['STT', 'Tên đăng nhập', 'Họ và tên', 'Vai trò', 'Phạm vi', 'Quyền', 'Đăng nhập gần nhất', 'Cần xem lại', 'Kết luận (giữ, sửa quyền, khóa)'],
      ...than, [],
      h({ 5: `Gia Viên, ngày ${ngay.format('DD')} tháng ${ngay.format('MM')} năm ${ngay.year()}` }),
      h({ 0: 'NGƯỜI RÀ SOÁT', 5: 'LÃNH ĐẠO PHÒNG' }),
    ],
    gop: [
      { r1: 0, c1: 0, r2: 0, c2: 3 }, { r1: 0, c1: 4, r2: 0, c2: 8 }, { r1: 1, c1: 0, r2: 1, c2: 3 }, { r1: 1, c1: 4, r2: 1, c2: 8 },
      { r1: 3, c1: 0, r2: 3, c2: 8 }, { r1: 4, c1: 0, r2: 4, c2: 8 },
      { r1: k, c1: 5, r2: k, c2: 8 }, { r1: k + 1, c1: 0, r2: k + 1, c2: 3 }, { r1: k + 1, c1: 5, r2: k + 1, c2: 8 },
    ],
    rongCot: [5, 17, 25, 19, 22, 12, 12, 20, 14],
    bang: [{ tu: r0, den: het, soDongTieuDe: 1, soCot: n }],
    tieuDe: [0, 1, 3, k + 1], nghieng: [4, k], giua: [4, k], cotGiua: [0, 6],
  }])
}
