import type { FormInstance } from 'antd'
import { Typography } from 'antd'

type TenO = (string | number)[]
export interface MucThieu { ten: TenO; nhan: string; phan: string; loi: string; khoa: boolean }

const oNhap = (ten: TenO) => document.getElementById(ten.join('_'))
/** Chữ của nhãn, bỏ các thẻ gắn kèm như "VC biên chế", "Qua đề xuất" */
const chuNhan = (muc?: Element | null) => {
  const nhan = muc?.querySelector('label')?.cloneNode(true) as Element | undefined
  nhan?.querySelectorAll('.ant-tag').forEach((x) => x.remove())
  return nhan?.textContent?.trim() ?? ''
}

/** Đổi lỗi kiểm tra của biểu mẫu thành danh sách "mục nào, thiếu gì": tên mục, tên phần lấy đúng chữ đang hiện trên màn hình */
export function dsMucThieu(form: FormInstance, loi: { name: TenO; errors: string[] }[]): MucThieu[] {
  const phanCach = [...document.querySelectorAll('.ant-divider')]
  const viTri = (a: TenO, b: TenO) => {
    const [x, y] = [oNhap(a), oNhap(b)]
    return x && y ? (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1) : 0
  }
  return loi.filter((x) => x.errors.length).sort((a, b) => viTri(a.name, b.name)).map(({ name, errors }) => {
    const o = oNhap(name)
    // Ô lồng trong mục có nhãn (VD ngạch, bậc lương) thì nhãn nằm ở mục bao ngoài
    let muc = o?.closest('.ant-form-item')
    while (muc && !chuNhan(muc)) muc = muc.parentElement?.closest('.ant-form-item')
    const dong = name[0] === 'phuCaps' ? `Phụ cấp dòng ${Number(name[1]) + 1}` : ''
    const phan = o ? phanCach.filter((d) => d.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING).pop()?.textContent : ''
    const v = form.getFieldValue(name)
    const trong = v === undefined || v === null || v === ''
    return {
      ten: name, nhan: dong || chuNhan(muc) || String(name[0]), phan: phan?.trim() ?? '',
      loi: trong && !dong ? 'chưa khai' : errors[0], khoa: !!(o as HTMLInputElement | null)?.disabled,
    }
  })
}

export function denMuc(ten: TenO) {
  const o = oNhap(ten)
  o?.closest('.ant-form-item')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  o?.focus({ preventScroll: true })
}

export function DsThieuKhai({ ds, chon }: { ds: MucThieu[]; chon: (ten: TenO) => void }) {
  return (
    <ul style={{ paddingLeft: 18, margin: 0 }}>
      {ds.map((m) => (
        <li key={m.ten.join('_')}>
          <a onClick={() => chon(m.ten)}><b>{m.nhan}</b></a>: {m.loi}
          {m.phan && <Typography.Text type="secondary"> (phần {m.phan})</Typography.Text>}
          {m.khoa && <Typography.Text type="danger" style={{ display: 'block' }}>Ô này đang khóa với tài khoản của đơn vị: lập phiếu đề xuất hoặc liên hệ Phòng Văn hóa - Xã hội.</Typography.Text>}
        </li>
      ))}
    </ul>
  )
}
