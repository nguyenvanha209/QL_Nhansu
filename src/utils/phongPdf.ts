import type jsPDF from 'jspdf'

// Phông cho tệp PDF: Times New Roman theo thể thức văn bản hành chính (NĐ 30/2020/NĐ-CP).
//
// Tệp phông Times New Roman của Windows không được phép đưa lên web, nên lấy ngay từ máy người dùng (Chrome, Edge trên
// máy tính cho trang web đọc phông đã cài khi người dùng đồng ý) rồi nhúng phần chữ đã dùng vào PDF.
// Trình duyệt không hỗ trợ hoặc người dùng không cho phép thì dùng Tinos (SIL OFL 1.1, trong public/fonts): cùng kiểu
// chữ, cùng độ rộng từng chữ với Times New Roman nên bố cục trang không đổi.
// Phông có sẵn của jsPDF (Helvetica, Times) không có chữ Việt, không dùng được.

type Kieu = 'normal' | 'bold' | 'italic'
type BoPhong = { ten: string; tep: Record<Kieu, string> }

const TIMES = 'Times New Roman'
const TIMES_PS: Record<Kieu, string> = { normal: 'TimesNewRomanPSMT', bold: 'TimesNewRomanPS-BoldMT', italic: 'TimesNewRomanPS-ItalicMT' }
const TINOS: Record<Kieu, string> = { normal: 'Tinos-Regular.ttf', bold: 'Tinos-Bold.ttf', italic: 'Tinos-Italic.ttf' }
const CAC_KIEU: Kieu[] = ['normal', 'bold', 'italic']

type PhongMay = { postscriptName: string; blob: () => Promise<Blob> }
type CuaSoCoPhong = Window & { queryLocalFonts?: (o?: { postscriptNames?: string[] }) => Promise<PhongMay[]> }

function sangBase64(bytes: Uint8Array): string {
  let nhiPhan = ''
  // Theo từng đoạn - đưa thẳng cả tệp vào String.fromCharCode sẽ tràn ngăn xếp
  const DOAN = 0x8000
  for (let i = 0; i < bytes.length; i += DOAN) nhiPhan += String.fromCharCode(...bytes.subarray(i, i + DOAN))
  return btoa(nhiPhan)
}

const moiKieu = async (lay: (k: Kieu) => Promise<string>): Promise<Record<Kieu, string>> => {
  const [normal, bold, italic] = await Promise.all(CAC_KIEU.map(lay))
  return { normal, bold, italic }
}

async function layTimesTuMay(): Promise<BoPhong | null> {
  const hoi = (window as CuaSoCoPhong).queryLocalFonts
  if (!hoi) return null
  try {
    const ds = await hoi.call(window, { postscriptNames: Object.values(TIMES_PS) })
    const theoTen = new Map(ds.map((f) => [f.postscriptName, f]))
    if (CAC_KIEU.some((k) => !theoTen.has(TIMES_PS[k]))) return null
    return { ten: TIMES, tep: await moiKieu(async (k) => sangBase64(new Uint8Array(await (await theoTen.get(TIMES_PS[k])!.blob()).arrayBuffer()))) }
  } catch {
    return null // không được phép, hoặc trang không ở trạng thái vừa bấm chuột
  }
}

const layTinos = async (): Promise<BoPhong> => ({
  ten: 'Tinos',
  tep: await moiKieu(async (k) => {
    const res = await fetch(`${import.meta.env.BASE_URL}fonts/${TINOS[k]}`)
    if (!res.ok) throw new Error(`Không tải được phông ${TINOS[k]} (HTTP ${res.status})`)
    return sangBase64(new Uint8Array(await res.arrayBuffer()))
  }),
})

let daCoTimes: BoPhong | null = null
let daCoTinos: BoPhong | null = null

/** Nhúng phông văn bản hành chính vào PDF, trả về tên phông để đặt cho chữ và bảng */
export async function nhungPhongVanBan(doc: jsPDF): Promise<string> {
  daCoTimes ??= await layTimesTuMay()
  const bo = daCoTimes ?? (daCoTinos ??= await layTinos())
  for (const k of CAC_KIEU) {
    const tep = `${bo.ten.replace(/\s/g, '')}-${k}.ttf`
    doc.addFileToVFS(tep, bo.tep[k])
    doc.addFont(tep, bo.ten, k)
  }
  doc.setFont(bo.ten, 'normal')
  return bo.ten
}

export const laTimesNewRoman = (phong: string) => phong === TIMES
export const NHAC_CHO_PHEP_PHONG = 'PDF đang dùng phông Tinos (cùng kiểu chữ, cùng độ rộng). Muốn đúng Times New Roman: mở bằng Chrome hoặc Edge trên máy tính và bấm "Cho phép" khi trình duyệt hỏi quyền dùng phông chữ.'
