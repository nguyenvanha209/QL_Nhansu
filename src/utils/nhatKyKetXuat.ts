import { useAuthStore } from '@/store/authStore'
import { logAction } from './auditLogger'

/** Ghi nhật ký mỗi lần tải tệp dữ liệu về máy (Excel, Word, PDF, zip): ai tải, tệp gì, lúc nào */
export function ghiKetXuat(tenFile: string) {
  const u = useAuthStore.getState().currentUser
  if (!u) return
  logAction(u.id, u.fullName, 'EXPORT', 'TepKetXuat', { donViId: u.donViId ?? undefined, moTa: `Tải tệp về máy: ${tenFile}` })
}
