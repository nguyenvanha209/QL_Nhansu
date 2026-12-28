// Sao lưu toàn bộ dữ liệu ra MỘT tệp mã hóa, để cất ở nơi khác máy chủ (USB, ổ cứng rời, máy khác)
//
//   node tools/sao-luu-ma-hoa.mjs tao <thư mục>                 Tải dữ liệu, tệp minh chứng, nhật ký → tệp .qlns đã mã hóa
//   node tools/sao-luu-ma-hoa.mjs kiem-tra <tệp.qlns>           Mở thử, đối chiếu từng tệp, KHÔNG ghi gì ra đĩa
//   node tools/sao-luu-ma-hoa.mjs khoi-phuc <tệp.qlns> <thư mục trống>   Giải mã ra thư mục (không ghi lên máy chủ)
//   node tools/sao-luu-ma-hoa.mjs dung-thu <tệp.qlns>           Thử khôi phục: dựng lại hệ thống trong bộ nhớ máy này, ghi biên bản cạnh tệp
//
// Mật khẩu của tệp được hỏi trên màn hình (từ 14 ký tự), không lưu ở đâu cả: QUÊN LÀ KHÔNG MỞ LẠI ĐƯỢC. Cất riêng với tệp.
// Thư mục khôi phục chứa dữ liệu cá nhân chưa mã hóa: dùng xong phải xóa.
// Không sao lưu mật khẩu đăng nhập của người dùng; khôi phục sang máy chủ mới thì quản trị viên cấp lại mật khẩu.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const DAU = Buffer.from('QLNS1')
const BUCKET = 'minh-chung'
const SCRYPT = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }
const bam = (b) => crypto.createHash('sha256').update(b).digest('hex')

function hoiMatKhau(cau) {
  return new Promise((xong, loi) => {
    if (!process.stdin.isTTY) return loi(new Error('Chạy lệnh trong cửa sổ PowerShell để nhập mật khẩu'))
    process.stdout.write(cau)
    let s = ''
    const nghe = (chu) => {
      for (const c of chu) {
        if (c === '\r' || c === '\n') { ket(); process.stdout.write('\n'); return xong(s) }
        if (c === '\u0003') { ket(); process.stdout.write('\n'); return loi(new Error('Đã hủy')) }
        if (c === '\b' || c === '\u007f') s = s.slice(0, -1)
        else if (c >= ' ') s += c
      }
    }
    const ket = () => { process.stdin.off('data', nghe); process.stdin.setRawMode(false); process.stdin.pause() }
    process.stdin.setRawMode(true)
    process.stdin.setEncoding('utf8')
    process.stdin.resume()
    process.stdin.on('data', nghe)
  })
}

export function maHoa(goi, matKhau) {
  const muoi = crypto.randomBytes(16)
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', crypto.scryptSync(matKhau, muoi, 32, SCRYPT), iv)
  c.setAAD(DAU)
  const than = Buffer.concat([c.update(zlib.gzipSync(Buffer.from(JSON.stringify(goi)))), c.final()])
  return Buffer.concat([DAU, muoi, iv, c.getAuthTag(), than])
}

export function giaiMa(tep, matKhau) {
  if (!tep.subarray(0, 5).equals(DAU) || tep.length < 50) throw new Error('Không phải tệp sao lưu của phần mềm')
  const d = crypto.createDecipheriv('aes-256-gcm', crypto.scryptSync(matKhau, tep.subarray(5, 21), 32, SCRYPT), tep.subarray(21, 33))
  d.setAAD(DAU)
  d.setAuthTag(tep.subarray(33, 49))
  let nen
  try {
    nen = Buffer.concat([d.update(tep.subarray(49)), d.final()])
  } catch {
    throw new Error('Sai mật khẩu hoặc tệp đã bị hỏng, bị sửa')
  }
  return JSON.parse(zlib.gunzipSync(nen).toString('utf8'))
}

/** Đối chiếu nội dung gói với bản kê lúc tạo; trả về câu tóm tắt, sai thì báo lỗi */
export function kiemGoi(g) {
  const khoa = new Set(g.app_state.map((r) => r.key))
  for (const k of ['ql-users', 'ql-danh-muc']) if (!khoa.has(k)) throw new Error(`Bản sao lưu thiếu ô dữ liệu ${k}`)
  if (g.app_state.length !== g.ke.app_state || g.nhat_ky.length !== g.ke.nhat_ky || g.tep.length !== g.ke.tep) throw new Error('Số lượng không khớp bản kê')
  for (const t of g.tep) if (bam(Buffer.from(t.noi_dung, 'base64')) !== t.sha256) throw new Error(`Tệp minh chứng hỏng: ${t.path}`)
  return `Tạo lúc ${new Date(g.luc).toLocaleString('vi-VN')}: ${g.app_state.length} ô dữ liệu, ${g.nhat_ky.length} dòng nhật ký, ${g.tep.length} tệp minh chứng`
}

async function taiVe() {
  const env = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8')
  const goc = env.match(/^VITE_SUPABASE_URL=(.+)$/m)?.[1].trim()
  const khoa = env.match(/^SUPABASE_SERVICE_ROLE_KEY=(.+)$/m)?.[1].trim()
  if (!goc || !khoa) throw new Error('Tệp .env.local thiếu SUPABASE_SERVICE_ROLE_KEY')
  const goi = async (duong, o = {}) => {
    const res = await fetch(`${goc}${duong}`, { ...o, headers: { apikey: khoa, Authorization: `Bearer ${khoa}`, 'Content-Type': 'application/json' } })
    if (!res.ok) throw Object.assign(new Error(`Máy chủ trả lỗi ${res.status} khi đọc ${duong.split('?')[0]}`), { status: res.status })
    return res
  }
  const docHet = async (bang, cot, sap) => {
    const kq = []
    for (;;) {
      const lo = await (await goi(`/rest/v1/${bang}?select=${cot}&order=${sap}&limit=500&offset=${kq.length}`)).json()
      kq.push(...lo)
      if (!lo.length) return kq
    }
  }
  const app_state = await docHet('app_state', 'key,value,updated_at', 'key')
  let nhat_ky = []
  try {
    nhat_ky = await docHet('nhat_ky_he_thong', '*', 'luc,id')
  } catch (e) {
    if (e.status !== 404) throw e
    console.log('Máy chủ chưa có bảng nhật ký riêng (tệp 15): nhật ký cũ nằm trong ô ql-nhat-ky, vẫn được sao lưu.')
  }
  const duong = []
  const quet = async (tienTo) => {
    for (let offset = 0; ; offset += 100) {
      const lo = await (await goi(`/storage/v1/object/list/${BUCKET}`, {
        method: 'POST', body: JSON.stringify({ prefix: tienTo, limit: 100, offset, sortBy: { column: 'name', order: 'asc' } }),
      })).json()
      for (const x of lo) {
        if (x.id) duong.push(tienTo + x.name)
        else await quet(`${tienTo}${x.name}/`)
      }
      if (lo.length < 100) return
    }
  }
  await quet('')
  const tep = []
  for (const p of duong) {
    const b = Buffer.from(await (await goi(`/storage/v1/object/${BUCKET}/${p.split('/').map(encodeURIComponent).join('/')}`)).arrayBuffer())
    tep.push({ path: p, sha256: bam(b), noi_dung: b.toString('base64') })
  }
  return { luc: new Date().toISOString(), ke: { app_state: app_state.length, nhat_ky: nhat_ky.length, tep: tep.length }, app_state, nhat_ky, tep }
}

export async function taoTep(thuMuc, matKhau) {
  const g = await taiVe()
  kiemGoi(g)
  const d = new Date()
  const so = (n) => String(n).padStart(2, '0')
  const f = path.join(thuMuc, `sao-luu-${d.getFullYear()}${so(d.getMonth() + 1)}${so(d.getDate())}-${so(d.getHours())}${so(d.getMinutes())}${so(d.getSeconds())}.qlns`)
  fs.writeFileSync(f, maHoa(g, matKhau), { flag: 'wx' })
  // Đọc lại từ đĩa và mở thử ngay: tệp ghi hỏng thì biết liền, không đợi tới lúc cần
  const tomTat = kiemGoi(giaiMa(fs.readFileSync(f), matKhau))
  return { f, tomTat }
}

export function khoiPhuc(tep, thuMuc, matKhau) {
  const g = giaiMa(fs.readFileSync(tep), matKhau)
  const tomTat = kiemGoi(g)
  const dich = path.resolve(thuMuc)
  if (fs.existsSync(dich) && fs.readdirSync(dich).length) throw new Error('Thư mục khôi phục phải trống')
  fs.mkdirSync(dich, { recursive: true })
  fs.writeFileSync(path.join(dich, 'app_state.json'), JSON.stringify(g.app_state, null, 2))
  fs.writeFileSync(path.join(dich, 'nhat_ky.json'), JSON.stringify(g.nhat_ky, null, 2))
  for (const t of g.tep) {
    const p = path.resolve(dich, BUCKET, t.path)
    if (!p.startsWith(path.join(dich, BUCKET) + path.sep)) throw new Error(`Đường dẫn tệp không hợp lệ: ${t.path}`)
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, Buffer.from(t.noi_dung, 'base64'))
  }
  return tomTat
}

/** Dựng thử và ghi kết quả cạnh tệp sao lưu (chỉ có số lượng, không có dữ liệu cá nhân) */
export async function thuKhoiPhuc(tep, g, tomTat) {
  const { dungThu } = await import('./dung-thu.mjs')
  const { dong, giay } = await dungThu(g)
  const hong = dong.filter((d) => !d.dat).length
  const noiDung = [
    'KẾT QUẢ THỬ KHÔI PHỤC PHẦN MỀM QUẢN LÝ NHÂN SỰ',
    `Thời điểm thử: ${new Date().toLocaleString('vi-VN')}`,
    `Tệp sao lưu: ${path.basename(tep)}`,
    tomTat,
    `Thời gian dựng lại: ${String(giay).replace('.', ',')} giây (chưa tính thời gian lập máy chủ mới và cấp lại mật khẩu)`,
    '',
    ...dong.map((d) => `${d.dat ? '[ĐẠT]     ' : '[KHÔNG ĐẠT]'} ${d.ten}${d.chiTiet ? ` (${d.chiTiet})` : ''}`),
    '',
    `Kết luận: ${hong ? `KHÔNG ĐẠT ${hong} nội dung` : 'khôi phục được'}`,
  ].join('\n')
  const f = `${tep.replace(/\.qlns$/, '')}-thu-khoi-phuc-${Date.now()}.txt`
  fs.writeFileSync(f, `\uFEFF${noiDung}\n`, { flag: 'wx' })
  return { f, noiDung, hong }
}

async function main() {
  const [, , lenh, a, b] = process.argv
  if (lenh === 'tao' && a) {
    const dich = path.resolve(a)
    if (!fs.existsSync(dich)) throw new Error(`Không thấy thư mục ${a}`)
    if (dich === ROOT || dich.startsWith(ROOT + path.sep)) throw new Error('Chọn thư mục ngoài mã nguồn phần mềm, tốt nhất là ổ rời')
    const mk = await hoiMatKhau('Đặt mật khẩu cho tệp sao lưu (từ 14 ký tự): ')
    if ([...mk].length < 14) throw new Error('Mật khẩu phải từ 14 ký tự')
    if (mk !== await hoiMatKhau('Nhập lại: ')) throw new Error('Hai lần nhập không khớp')
    console.log('Đang tải dữ liệu...')
    const { f, tomTat } = await taoTep(dich, mk)
    console.log(`Đã tạo và mở thử được: ${f}\n${tomTat}`)
  } else if (lenh === 'kiem-tra' && a) {
    console.log(`Tệp tốt. ${kiemGoi(giaiMa(fs.readFileSync(a), await hoiMatKhau('Mật khẩu của tệp: ')))}`)
  } else if (lenh === 'dung-thu' && a) {
    const g = giaiMa(fs.readFileSync(a), await hoiMatKhau('Mật khẩu của tệp: '))
    const tomTat = kiemGoi(g)
    console.log('Đang dựng lại, khoảng một phút...')
    const { f, noiDung } = await thuKhoiPhuc(a, g, tomTat)
    console.log(`${noiDung}\nĐã ghi kết quả: ${f}`)
  } else if (lenh === 'khoi-phuc' && a && b) {
    console.log(`${khoiPhuc(a, b, await hoiMatKhau('Mật khẩu của tệp: '))}\nĐã giải mã vào ${path.resolve(b)}. Dữ liệu ở đây chưa mã hóa, dùng xong phải xóa.`)
  } else {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'))
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error('Lỗi:', e.message); process.exit(1) })
}
