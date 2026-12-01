import { useMemo, useState } from 'react'
import { Alert, App, Button, DatePicker, Modal, Radio, Space, Table, Tag, Typography } from 'antd'
import dayjs from 'dayjs'
import { useAuth } from '@/hooks/useAuth'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useLuongStore } from '@/store/luongStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { lamMoiNgay } from '@/lib/supabase'
import { formatDate } from '@/utils/helpers'
import { BANG_CHUAN, cotChu, cotGiua, cotSTT } from '@/utils/cotBang'
import { soSanhTruong } from '@/utils/dinhMuc'
import { dsLechMocPctn } from '@/utils/mocPctn'
import type { LechMocPctn } from '@/utils/mocPctn'

/** Quản trị gộp các hồ sơ cũ còn hai mốc PCTN khác nhau thành một mốc; hết hồ sơ lệch thì không hiện nữa */
export default function GopMocPctnModal() {
  const { message } = App.useApp()
  const { currentUser, laQuanTri } = useAuth()
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const phuCaps = useLuongStore((s) => s.phuCapVienChucs)
  const loais = useDanhMucStore((s) => s.loaiPhuCaps)
  const donVis = useDanhMucStore((s) => s.donVis)
  const [mo, setMo] = useState(false)
  const [dangLuu, setDangLuu] = useState(false)
  const [chon, setChon] = useState<Record<string, string | undefined>>({})
  const [tich, setTich] = useState<React.Key[] | null>(null)

  const dv = useMemo(() => new Map(donVis.map((d) => [d.id, d])), [donVis])
  const ds = useMemo(() => (laQuanTri ? dsLechMocPctn(vienChucs, phuCaps, loais) : []).sort((a, b) => {
    const x = dv.get(a.vc.donViId), y = dv.get(b.vc.donViId)
    return Number(b.canXem) - Number(a.canXem) || (x && y ? soSanhTruong(x, y) : 0) || a.vc.ten.localeCompare(b.vc.ten, 'vi')
  }), [laQuanTri, vienChucs, phuCaps, loais, dv])
  if (!ds.length) return null

  // Mặc định tích người đã rõ; người lệch tháng phải tự chọn sau khi xem quyết định
  const keys = tich ?? ds.filter((d) => !d.canXem).map((d) => d.vc.id)
  const gt = (d: LechMocPctn): string | undefined => chon[d.vc.id] ?? (d.canXem ? undefined : d.goiY)
  const luu = async () => {
    if (!currentUser) return
    setDangLuu(true)
    try {
      await lamMoiNgay()
      const st = useLuongStore.getState()
      // Đọc lại bản mới nhất: ai vừa được sửa (không còn lệch, hoặc giá trị đã khác lúc xem) thì bỏ qua
      const moi = new Map(dsLechMocPctn(useVienChucStore.getState().vienChucs, st.phuCapVienChucs, loais).map((d) => [d.vc.id, d]))
      let n = 0, boQua = 0
      const vcPatch: { id: string; patch: { mocHuongPctn: string } }[] = []
      for (const d of ds.filter((x) => keys.includes(x.vc.id))) {
        const m = moi.get(d.vc.id)
        if (!m || m.mocHoSo !== d.mocHoSo || m.ngayPc !== d.ngayPc) { boQua++; continue }
        const v = gt(d)
        if (!v) { boQua++; continue }
        if (v !== d.ngayPc) st.updatePhuCap(d.pc.id, { ngayHieuLuc: v })
        if (v !== d.mocHoSo) vcPatch.push({ id: d.vc.id, patch: { mocHuongPctn: v } })
        st.addLichSuBienDong({
          vienChucId: d.vc.id, loai: 'PHU_CAP', truongThayDoi: 'Gộp mốc tăng phụ cấp thâm niên',
          giaTriCu: `Hồ sơ ${formatDate(d.mocHoSo)} - phụ cấp ${formatDate(d.ngayPc)}`, giaTriMoi: formatDate(v),
          ngayThayDoi: dayjs().format('YYYY-MM-DD'), nguoiThayDoiId: currentUser.id,
        })
        n++
      }
      useVienChucStore.getState().capNhatNhieu(vcPatch, currentUser.id, currentUser.fullName, `Gộp mốc tăng phụ cấp thâm niên: ${n} người`)
      message.success(`Đã gộp ${n} người${boQua ? `, bỏ qua ${boQua} người vừa thay đổi` : ''}`)
      setTich(null); setChon({})
      if (n === ds.length) setMo(false)
    } finally { setDangLuu(false) }
  }
  return (
    <>
      <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={`${ds.length} hồ sơ còn hai mốc phụ cấp thâm niên khác nhau`} action={<Button size="small" type="primary" onClick={() => setMo(true)}>Xem và gộp</Button>} />
      <Modal open={mo} width={1180} title="Gộp mốc tăng phụ cấp thâm niên" okText={`Gộp ${keys.length} người đã tích`} cancelText="Đóng" okButtonProps={{ disabled: !keys.length, loading: dangLuu }} onOk={luu} onCancel={() => setMo(false)}>
        <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
          Sau khi gộp, mỗi người chỉ còn một mốc ở dòng PC thâm niên. Người khác tháng (nhãn Cần xem) chưa tích sẵn: xem quyết định rồi chọn mốc và tích; phần mềm không chọn sẵn.
        </Typography.Paragraph>
        <Table<LechMocPctn>
          {...BANG_CHUAN} rowKey={(r) => r.vc.id} dataSource={ds} pagination={false} scroll={{ x: 'max-content', y: 460 }}
          rowSelection={{ selectedRowKeys: keys, onChange: setTich, getCheckboxProps: (r) => ({ disabled: !gt(r) }) }}
          columns={[
            cotSTT<LechMocPctn>(),
            { title: 'Họ và tên', key: 'ten', width: 210, render: (_, r) => <><b>{r.vc.ho} {r.vc.ten}</b>{r.canXem && <div><Tag color="error">Cần xem</Tag></div>}</> },
            cotChu<LechMocPctn>('Đơn vị', (r) => dv.get(r.vc.donViId)?.ten ?? '', 170),
            cotGiua<LechMocPctn>('PCTN', 'p', 65, (r) => `${r.pc.giaTri}%`),
            {
              title: 'Chọn mốc', key: 'm', width: 400,
              render: (_, r) => (
                <Space orientation="vertical" size={4}>
                  <Radio.Group value={gt(r)} onChange={(e) => setChon((c) => ({ ...c, [r.vc.id]: e.target.value }))}>
                    <Radio value={r.mocHoSo}>Hồ sơ {formatDate(r.mocHoSo)}</Radio>
                    <Radio value={r.ngayPc}>Phụ cấp {formatDate(r.ngayPc)}</Radio>
                  </Radio.Group>
                  <DatePicker size="small" format="DD/MM/YYYY" placeholder="Hoặc ngày khác" allowClear={false} value={gt(r) && gt(r) !== r.mocHoSo && gt(r) !== r.ngayPc ? dayjs(gt(r)) : null} onChange={(d) => d && setChon((c) => ({ ...c, [r.vc.id]: d.format('YYYY-MM-DD') }))} />
                </Space>
              ),
            },
            cotChu<LechMocPctn>('Nhận xét', (r) => r.lyDo, 230),
          ]}
        />
      </Modal>
    </>
  )
}
