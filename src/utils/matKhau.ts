// Quy tắc mật khẩu theo Quy chế an ninh mạng (Điều 10 khoản 3) - máy chủ kiểm lại cùng quy tắc (tools/sql/15, kiem_chuan_mat_khau)
export const QUY_TAC_MAT_KHAU = 'Từ 14 ký tự, đủ chữ thường, chữ hoa, chữ số và ký tự đặc biệt'

/** Lý do mật khẩu chưa đạt; null = đạt */
export function loiMatKhau(mk: string, username = ''): string | null {
  if ([...mk].length < 14) return `Tối thiểu 14 ký tự (đang có ${[...mk].length})`
  if (new TextEncoder().encode(mk).length > 72) return 'Quá dài, tối đa 72 ký tự không dấu'
  const thieu = [
    /[a-z]/.test(mk) ? '' : 'chữ thường', /[A-Z]/.test(mk) ? '' : 'chữ hoa',
    /[0-9]/.test(mk) ? '' : 'chữ số', /[^A-Za-z0-9\s]/.test(mk) ? '' : 'ký tự đặc biệt',
  ].filter(Boolean)
  if (thieu.length) return `Còn thiếu ${thieu.join(', ')}`
  if (username.length >= 4 && mk.toLowerCase().includes(username.toLowerCase())) return 'Không được chứa tên đăng nhập'
  return null
}

/** Quy tắc cho ô nhập của antd; ô để trống do quy tắc "bắt buộc" lo */
export const luatMatKhau = (layTen: () => string | undefined) => ({
  validator: (_: unknown, v?: string) => {
    const loi = v ? loiMatKhau(v, layTen() ?? '') : null
    return loi ? Promise.reject(new Error(loi)) : Promise.resolve()
  },
})
