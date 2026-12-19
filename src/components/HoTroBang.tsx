// Hỗ trợ dùng chung cho mọi bảng, gắn một lần ở App, không phải sửa từng bảng:
// 1. Thanh cuộn ngang nổi: bảng rộng hơn màn hình mà thanh cuộn của chính nó nằm khuất bên dưới (bảng dài) thì hiện một
//    thanh cuộn ghim ở đáy vùng đang nhìn, kéo thanh này là bảng cuộn theo.
// 2. Ghim hàng tiêu đề: cuộn dọc qua đầu bảng thì hàng tiêu đề trượt theo, luôn nằm ở mép trên vùng đang nhìn.
//    Bảng đã tự ghim (antd sticky, scroll.y) có tiêu đề nằm ngoài .ant-table-content nên không bị đụng tới.
import { useEffect, useRef } from 'react'

const VUNG_CUON = '.ant-table-content, .ant-table-body, .bang-cuon-ngang'
const CAO = 16

/** Mép dưới và mép trên của phần còn nhìn thấy (bị cắt bởi các khung cuộn bao ngoài và cửa sổ) */
function vungNhin(el: HTMLElement) {
  let tren = 0
  let duoi = window.innerHeight
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY
    if (oy !== 'auto' && oy !== 'scroll') continue
    const r = p.getBoundingClientRect()
    tren = Math.max(tren, r.top)
    duoi = Math.min(duoi, r.bottom)
  }
  return { tren, duoi }
}

/** Ghim hàng tiêu đề của các bảng đang bị cuộn qua đầu */
function ghimTieuDe() {
  for (const el of document.querySelectorAll<HTMLElement>('.ant-table-content, .bang-cuon-ngang')) {
    const dau = el.querySelector<HTMLElement>(':scope > table > thead')
    if (!dau) continue
    const r = el.getBoundingClientRect()
    let lech = 0
    if (r.height > 0) {
      const { tren, duoi } = vungNhin(el)
      const cao = dau.offsetHeight
      // Chỉ ghim khi đầu bảng đã khuất và bên dưới còn ít nhất vài dòng
      if (r.top < tren && r.bottom - tren > cao + 60 && r.top < duoi) lech = Math.round(tren - r.top)
    }
    const moi = lech ? `translateY(${lech}px)` : ''
    if (dau.style.transform !== moi) {
      dau.style.transform = moi
      dau.classList.toggle('tieu-de-ghim', !!lech)
    }
  }
}

export default function HoTroBang() {
  const thanh = useRef<HTMLDivElement>(null)
  const ruot = useRef<HTMLDivElement>(null)
  const dich = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const t = thanh.current!
    let cho = 0

    const tim = () => {
      cho = 0
      ghimTieuDe()
      let chon: HTMLElement | null = null
      let viTri = { left: 0, width: 0, top: 0 }
      for (const el of document.querySelectorAll<HTMLElement>(VUNG_CUON)) {
        if (el.scrollWidth <= el.clientWidth + 1) continue
        const r = el.getBoundingClientRect()
        if (r.width < 80 || r.height < 40) continue
        const { tren, duoi } = vungNhin(el)
        // Bảng đang nằm trong vùng nhìn nhưng mép dưới (nơi có thanh cuộn của nó) bị khuất
        if (r.top > duoi - 80 || r.bottom <= duoi + 2 || r.bottom < tren) continue
        // Bỏ qua bảng bị hộp thoại che
        const diem = document.elementFromPoint(r.left + r.width / 2, duoi - CAO - 24)
        if (diem && !el.contains(diem) && !t.contains(diem)) continue
        chon = el
        viTri = { left: r.left, width: r.width, top: duoi - CAO }
      }
      dich.current = chon
      if (!chon) { t.style.display = 'none'; return }
      t.style.display = 'block'
      t.style.left = `${viTri.left}px`
      t.style.width = `${viTri.width}px`
      t.style.top = `${viTri.top}px`
      ruot.current!.style.width = `${chon.scrollWidth}px`
      if (Math.abs(t.scrollLeft - chon.scrollLeft) > 1) t.scrollLeft = chon.scrollLeft
    }
    const hen = () => { if (!cho) cho = requestAnimationFrame(tim) }
    const khiCuon = () => { ghimTieuDe(); hen() }
    const keoThanh = () => {
      const d = dich.current
      if (d && Math.abs(d.scrollLeft - t.scrollLeft) > 1) d.scrollLeft = t.scrollLeft
    }

    t.addEventListener('scroll', keoThanh)
    document.addEventListener('scroll', khiCuon, true)
    window.addEventListener('resize', hen)
    // Dữ liệu, tab, hộp thoại đổi không phát sự kiện cuộn: soát lại định kỳ
    const dinhKy = window.setInterval(hen, 400)
    hen()
    return () => {
      t.removeEventListener('scroll', keoThanh)
      document.removeEventListener('scroll', khiCuon, true)
      window.removeEventListener('resize', hen)
      window.clearInterval(dinhKy)
      if (cho) cancelAnimationFrame(cho)
    }
  }, [])

  return (
    <div ref={thanh} className="thanh-cuon-ngang" style={{ display: 'none', height: CAO }} aria-hidden>
      <div ref={ruot} style={{ height: 1 }} />
    </div>
  )
}
