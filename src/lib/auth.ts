import { supabase, napPhienDangNhap, dayGhiNgay, choGhiXong } from './supabase'
import { guiNhatKy } from './nhatKyMayChu'
import { conDuLieuTrenMay, xoaDuLieuTrenMay } from './khoCucBo'

// Mật khẩu không còn nằm trong ql-users. Chúng được băm bcrypt và lưu ở bảng
// mat_khau trên Supabase - bảng này bật RLS và không có policy nào, nên không
// đọc trực tiếp được kể cả khi có khóa anon. Mọi thao tác đi qua các hàm
// security definer khai báo ở tools/sql/01-tao-bang-mat-khau.sql.

/** Email nội bộ của tài khoản trong Supabase Auth - cùng quy tắc với public.email_dang_nhap (tools/sql/04) */
export const emailDangNhap = (username: string) =>
  `${username.trim().replace(/[^A-Za-z0-9._-]/g, '-').toLowerCase()}@ql-nhansu.ngoquyen.edu.vn`

/** Đăng xuất phiên máy chủ (không chờ - mất mạng vẫn đăng xuất được ở máy) */
export function dangXuatMayChu() {
  // Lệnh ghi đang chờ gom (VD nhật ký đăng xuất) phải gửi trước khi mất phiên
  dayGhiNgay()
  supabase?.auth.signOut().catch(() => {})
}

const toiDa = (viec: Promise<unknown>, ms: number) =>
  Promise.race([viec.catch(() => {}), new Promise((r) => setTimeout(r, ms))])

const KHOA_DA_DON = 'ql-da-don-may'
let dangDon = false
const ngheDangDon = new Set<() => void>()
/** Đang đăng xuất và xoá dữ liệu trên máy (màn hình đăng nhập chờ xong mới cho nhập) */
export const layDangDonMay = () => dangDon
export function ngheDangDonMay(fn: () => void) {
  ngheDangDon.add(fn)
  return () => { ngheDangDon.delete(fn) }
}

/**
 * Đăng xuất: gửi nốt thay đổi lên máy chủ → bỏ phiên → xoá dữ liệu cất trên máy → tải lại trang (xoá cả bộ nhớ).
 * Chạy chung cho tự đăng xuất, bấm đăng xuất, phiên bị thu hồi và tab khác vừa đăng xuất; gọi nhiều lần chỉ chạy một.
 * Bản chạy thử không có máy chủ: dữ liệu chỉ nằm trên máy nên không xoá.
 */
export function dangXuatVaDonMay() {
  if (!supabase || dangDon) return
  dangDon = true
  ngheDangDon.forEach((fn) => fn())
  const may = supabase
  void (async () => {
    await toiDa(Promise.all([guiNhatKy(), choGhiXong()]), 8000)
    await toiDa(may.auth.signOut(), 4000)
    // Mất mạng thì signOut không bỏ phiên trên máy: tự bỏ
    try {
      for (const k of Object.keys(localStorage)) if (/^sb-.+-auth-token/.test(k)) localStorage.removeItem(k)
    } catch { /* trình duyệt chặn localStorage */ }
    await toiDa(xoaDuLieuTrenMay(), 4000)
    // Chỉ ghi dấu khi đã dọn xong: trang bị đóng giữa chừng thì lần mở sau còn dọn nốt
    try { sessionStorage.setItem(KHOA_DA_DON, String(Date.now())) } catch { /* bỏ qua */ }
    window.location.reload()
  })()
}

/**
 * Mở trang mà không ai đang đăng nhập nhưng máy còn phiên hoặc còn dữ liệu: lần đăng xuất trước bị đứt giữa chừng
 * (tắt trình duyệt đúng lúc), phiên hết hạn, hoặc đăng xuất từ bản phần mềm cũ → dọn nốt.
 * Vừa dọn trong 30 giây mà vẫn còn (trình duyệt không cho xoá) thì thôi, tránh tải lại trang mãi.
 */
export function donNotNeuCon(conPhien: boolean): boolean {
  if (!supabase || (!conPhien && !conDuLieuTrenMay())) return false
  let lanTruoc = 0
  try { lanTruoc = Number(sessionStorage.getItem(KHOA_DA_DON)) } catch { /* bỏ qua */ }
  if (Date.now() - lanTruoc < 30_000) return false
  dangXuatVaDonMay()
  return true
}

export type KetQuaDangNhap =
  | { ok: true }
  | { ok: false; lyDo: 'CHUA_KICH_HOAT' }
  /** mayChuGhi: máy chủ đã tự ghi nhật ký lần sai này (tools/sql/15), phần mềm khỏi ghi */
  | { ok: false; lyDo: 'SAI'; conLai: number; mayChuGhi: boolean }
  | { ok: false; lyDo: 'KHOA'; khoaDen: string; mayChuGhi: boolean }
  | { ok: false; lyDo: 'CHUA_CAU_HINH' }
  | { ok: false; lyDo: 'LOI' }

export async function dangNhap(username: string, password: string): Promise<KetQuaDangNhap> {
  if (!supabase) return { ok: false, lyDo: 'CHUA_CAU_HINH' }

  const { data, error } = await supabase.rpc('dang_nhap', {
    p_username: username,
    p_password: password,
  })

  if (error) {
    console.error('[dang_nhap]', error.message)
    return { ok: false, lyDo: 'LOI' }
  }
  if (data?.ok) {
    // Mật khẩu đúng → lấy phiên có chữ ký của máy chủ; dữ liệu chỉ mở cho phiên này
    const { error: e2 } = await supabase.auth.signInWithPassword({ email: emailDangNhap(username), password })
    if (e2) {
      console.error('[dang_nhap] Supabase Auth:', e2.message)
      return /invalid login credentials|not found|banned/i.test(e2.message) ? { ok: false, lyDo: 'CHUA_KICH_HOAT' } : { ok: false, lyDo: 'LOI' }
    }
    await napPhienDangNhap()
    return { ok: true }
  }
  if (data?.ly_do === 'KHOA') return { ok: false, lyDo: 'KHOA', khoaDen: data.khoa_den, mayChuGhi: !!data.may_chu_ghi }
  return { ok: false, lyDo: 'SAI', conLai: data?.con_lai ?? 0, mayChuGhi: !!data?.may_chu_ghi }
}

// Phân biệt rõ "sai mật khẩu cũ" với "không gọi được máy chủ". Gộp chung thành
// false khiến người dùng mất mạng bị báo là gõ sai mật khẩu, tưởng đã đổi xong
// trong khi máy chủ chưa ghi nhận gì.
export type KetQuaDoiMatKhau =
  | { ok: true }
  | { ok: false; lyDo: 'SAI_MK_CU' }
  | { ok: false; lyDo: 'CHUA_CAU_HINH' }
  | { ok: false; lyDo: 'LOI'; thongBao: string }

export async function doiMatKhau(username: string, cu: string, moi: string): Promise<KetQuaDoiMatKhau> {
  if (!supabase) return { ok: false, lyDo: 'CHUA_CAU_HINH' }

  const { data, error } = await supabase.rpc('doi_mat_khau', {
    p_username: username,
    p_cu: cu,
    p_moi: moi,
  })

  if (error) {
    console.error('[doi_mat_khau]', error.message)
    return { ok: false, lyDo: 'LOI', thongBao: error.message }
  }
  return data === true ? { ok: true } : { ok: false, lyDo: 'SAI_MK_CU' }
}

export type KetQuaDatMatKhau =
  | { ok: true }
  | { ok: false; lyDo: 'SAI_MK_ADMIN' }
  | { ok: false; lyDo: 'CHUA_CAU_HINH' }
  | { ok: false; lyDo: 'LOI'; thongBao: string }

// Admin phải nhập lại mật khẩu của chính mình cho mỗi lần cấp/đặt lại mật khẩu.
export async function adminDatMatKhau(
  adminUsername: string,
  adminPassword: string,
  username: string,
  matKhauMoi: string,
  laAdmin = false,
): Promise<KetQuaDatMatKhau> {
  if (!supabase) return { ok: false, lyDo: 'CHUA_CAU_HINH' }

  const { data, error } = await supabase.rpc('admin_dat_mat_khau', {
    p_admin: adminUsername,
    p_admin_pass: adminPassword,
    p_username: username,
    p_moi: matKhauMoi,
    p_la_admin: laAdmin,
  })

  if (error) {
    console.error('[admin_dat_mat_khau]', error.message)
    return { ok: false, lyDo: 'LOI', thongBao: error.message }
  }
  return data === true ? { ok: true } : { ok: false, lyDo: 'SAI_MK_ADMIN' }
}

export async function adminXoaMatKhau(
  adminUsername: string,
  adminPassword: string,
  username: string,
): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('admin_xoa_mat_khau', {
    p_admin: adminUsername,
    p_admin_pass: adminPassword,
    p_username: username,
  })
  if (error) { console.error('[admin_xoa_mat_khau]', error.message); return false }
  return data === true
}

// ────────────────────────────────────────────────────────────────────────
// Điều kiện của phiên: mã xác thực hai lớp, mật khẩu phải đổi (tools/sql/15).
// Máy chủ tự chặn dữ liệu khi phiên chưa đủ điều kiện; phần này chỉ để hỏi đúng thứ còn thiếu.
// ────────────────────────────────────────────────────────────────────────

export type LyDoDoiMatKhau = 'DUOC_CAP' | 'CHUA_DAT_CHUAN' | 'QUA_60_NGAY'
export interface TrangThaiPhien {
  can_ma: boolean
  hai_lop: boolean
  /** Đã tới ngày bắt buộc mà chưa bật hai lớp (tools/sql/16; máy chủ chưa chạy thì không có) */
  phai_bat?: boolean
  han_hai_lop?: string | null
  ly_do_doi: LyDoDoiMatKhau | null
  dat_chuan: boolean
  la_admin: boolean
  doi_luc: string | null
  /** Ngày bắt buộc mật khẩu đạt chuẩn (YYYY-MM-DD); null = chưa bắt buộc */
  han: string | null
}

/** Phiên còn thiếu một bước (nhập mã, đổi mật khẩu, bật hai lớp): máy chủ đang không cho xem, sửa dữ liệu */
export const phienConThieu = (t: TrangThaiPhien | 'CHUA_CO' | 'LOI') => typeof t === 'object' && !!(t.can_ma || t.ly_do_doi || t.phai_bat)

const chuaCoHam = (e: { code?: string }) => e.code === 'PGRST202' || e.code === '42883'

/** 'CHUA_CO': máy chủ chưa chạy tệp 15 (dùng như trước); 'LOI': không hỏi được máy chủ */
export async function layTrangThaiPhien(): Promise<TrangThaiPhien | 'CHUA_CO' | 'LOI'> {
  if (!supabase) return 'CHUA_CO'
  const { data, error } = await supabase.rpc('trang_thai_phien')
  if (error) return chuaCoHam(error) ? 'CHUA_CO' : 'LOI'
  return data as TrangThaiPhien
}

/** Nhập mã 6 số lúc đăng nhập. Trả về null khi đúng, câu báo lỗi khi sai */
export async function nhapMaHaiLop(ma: string): Promise<string | null> {
  if (!supabase) return 'Chưa cấu hình máy chủ'
  const { data, error } = await supabase.auth.mfa.listFactors()
  const yt = data?.totp[0]
  if (error || !yt) return 'Không kết nối được máy chủ, thử lại'
  return xacNhanMa(yt.id, ma)
}

async function xacNhanMa(factorId: string, code: string): Promise<string | null> {
  const { error } = await supabase!.auth.mfa.challengeAndVerify({ factorId, code })
  if (!error) return null
  console.warn('[hai lop]', error.code, error.message)
  if (error.code === 'mfa_verification_failed' || /invalid/i.test(error.message)) return 'Mã không đúng hoặc đã hết hạn. Đợi mã mới trên điện thoại rồi nhập lại; giờ trên điện thoại phải để tự động.'
  if (error.status === 429) return 'Nhập sai quá nhiều lần, chờ ít phút rồi thử lại'
  return 'Không kết nối được máy chủ, thử lại'
}

/** Bắt đầu bật hai lớp: trả về ảnh mã QR và khóa nhập tay */
export async function batDauHaiLop(): Promise<{ id: string; qr: string; khoa: string } | null> {
  if (!supabase) return null
  // Lần bật trước bỏ dở để lại yếu tố chưa xác nhận: gỡ đi
  const { data: ds } = await supabase.auth.mfa.listFactors()
  for (const f of ds?.all ?? []) if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'Nhan su Gia Vien', friendlyName: `Dien thoai ${Date.now()}` })
  if (error) { console.warn('[hai lop]', error.message); return null }
  const svg = data.totp.qr_code.replace(/^data:image\/svg\+xml;utf-8,/, '')
  return { id: data.id, qr: `data:image/svg+xml;utf-8,${encodeURIComponent(svg)}`, khoa: data.totp.secret }
}

export const hoanTatHaiLop = (id: string, ma: string) => xacNhanMa(id, ma)

export async function tatHaiLop(): Promise<boolean> {
  if (!supabase) return false
  const { data } = await supabase.auth.mfa.listFactors()
  for (const f of data?.totp ?? []) if ((await supabase.auth.mfa.unenroll({ factorId: f.id })).error) return false
  await supabase.auth.refreshSession()
  return !!data
}

export interface AnToanTaiKhoan {
  han: string | null
  /** undefined = máy chủ chưa chạy tools/sql/16 */
  han_hai_lop?: string | null
  ra_soat_cuoi: string | null
  ds: {
    username: string; dang_nhap_cuoi: string | null; doi_luc: string; phai_doi: boolean
    dat_chuan: boolean; khoa_den: string | null; hai_lop: boolean
  }[]
}

/** Bảng rà soát tài khoản (chỉ quản trị viên); null = máy chủ chưa chạy tệp 15 hoặc không kết nối được */
export async function layAnToanTaiKhoan(): Promise<AnToanTaiKhoan | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('an_toan_tai_khoan')
  if (error) { console.warn('[an_toan_tai_khoan]', error.message); return null }
  return data as AnToanTaiKhoan
}

export interface LanLamViec { ma: string; luc: string; nguoi: string; ghi_chu: string }

/** Lần làm gần nhất của từng việc bảo mật định kỳ (chỉ quản trị viên); null = máy chủ chưa chạy tools/sql/17 */
export async function layViecDinhKy(): Promise<LanLamViec[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('viec_dinh_ky')
  return error ? null : (data as LanLamViec[])
}

async function thaoTacQuanTri(ham: string, thamSo: Record<string, unknown>): Promise<string | null> {
  if (!supabase) return 'Chưa cấu hình máy chủ'
  const { data, error } = await supabase.rpc(ham, thamSo)
  if (error) return error.code === 'P0001' ? error.message : 'Không kết nối được máy chủ'
  return data === true ? null : 'Mật khẩu quản trị viên không đúng'
}

/** Đặt ngày bắt buộc mật khẩu đạt chuẩn (null = bỏ). Trả về null khi xong, câu báo lỗi khi không được */
export const datHanMatKhau = (admin: string, mkAdmin: string, han: string | null) =>
  thaoTacQuanTri('admin_dat_han_mat_khau', { p_admin: admin, p_admin_pass: mkAdmin, p_han: han })

/** Đặt ngày mọi tài khoản phải bật hai lớp (null = bỏ) */
export const datHanHaiLop = (admin: string, mkAdmin: string, han: string | null) =>
  thaoTacQuanTri('admin_dat_han_hai_lop', { p_admin: admin, p_admin_pass: mkAdmin, p_han: han })

/** Gỡ hai lớp cho người mất điện thoại */
export const goHaiLop = (admin: string, mkAdmin: string, username: string) =>
  thaoTacQuanTri('admin_go_hai_lop', { p_admin: admin, p_admin_pass: mkAdmin, p_username: username })
