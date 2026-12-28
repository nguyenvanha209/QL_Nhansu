import { supabase, coPhienDangNhap } from './supabase'
import { useNhatKyStore } from '@/store/nhatKyStore'
import type { NhatKyThaoTac } from '@/types/luong'

// Nhật ký gửi thẳng vào bảng riêng trên máy chủ (tools/sql/15): người thực hiện, giờ, địa chỉ mạng do máy chủ ghi,
// người dùng không đọc, không sửa được. Máy chủ chưa chạy tệp 15 thì ghi vào kho ql-nhat-ky như trước.

const CACH_THU_LAI_MS = 15_000
let cho: NhatKyThaoTac[] = []
let dangGui: Promise<void> | null = null
let hen: number | undefined

const chuaCoHam = (e: { code?: string }) => e.code === 'PGRST202' || e.code === '42883'

async function guiHet() {
  while (cho.length && supabase) {
    const lo = cho.slice(0, 200)
    const { error } = await supabase.rpc('ghi_nhat_ky', { p_dong: lo })
    if (error && chuaCoHam(error)) {
      const { them } = useNhatKyStore.getState()
      lo.forEach((n) => them(n))
    } else if (error && !error.code) {
      // Mất mạng: giữ lại, thử tiếp sau (mã bản ghi không đổi nên gửi trùng cũng không ghi hai lần)
      window.clearTimeout(hen)
      hen = window.setTimeout(guiNhatKy, CACH_THU_LAI_MS)
      return
    } else if (error) {
      console.warn('[Nhật ký] Máy chủ từ chối', lo.length, 'dòng -', error.message)
    }
    const daGui = new Set(lo.map((n) => n.id))
    cho = cho.filter((n) => !daGui.has(n.id))
  }
}

/** Gửi mọi dòng nhật ký đang chờ (đăng xuất gọi hàm này và chờ xong rồi mới bỏ phiên) */
export function guiNhatKy(): Promise<void> {
  dangGui ??= guiHet().catch((e) => console.warn('[Nhật ký]', e)).finally(() => { dangGui = null })
  return dangGui
}

export function themNhatKy(n: NhatKyThaoTac) {
  if (!supabase || !coPhienDangNhap()) {
    useNhatKyStore.getState().them(n)
    return
  }
  cho.push(n)
  // Đang gửi dở: vòng lặp trong guiHet tự lấy tiếp dòng vừa thêm
  void guiNhatKy()
}

/** Quản trị viên đọc nhật ký theo khoảng ngày; null = máy chủ chưa có bảng nhật ký riêng */
export async function docNhatKy(tu: Date, den: Date): Promise<NhatKyThaoTac[] | null> {
  if (!supabase) return null
  await guiNhatKy()
  const { data, error } = await supabase.rpc('doc_nhat_ky', { p_tu: tu.toISOString(), p_den: den.toISOString(), p_toi_da: 20000 })
  if (error) {
    if (chuaCoHam(error)) return null
    throw new Error(error.message)
  }
  return data as NhatKyThaoTac[]
}
