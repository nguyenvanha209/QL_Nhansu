import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert, App, Button, DatePicker, Form, Input, Modal, Select, Space, Table, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { useDeXuatStore } from '@/store/deXuatStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useLuongStore } from '@/store/luongStore'
import { lamMoiNgay } from '@/lib/supabase'
import type { BoSungChiTieu, ChiTietDeXuat, DeXuatLuong } from '@/types/deXuat'
import { TRANG_THAI_LABELS, TEN_THAM_DINH, MAU_THAM_DINH } from '@/types/deXuat'
import { CHUC_VU_LABELS, laLanhDaoQuanLy } from '@/types/vienChuc'
import { xuatExcelHoiDong, taiBaoCaoHoiDong, type CapTth, type NguoiHoiDong, type TruongHoiDong, type TuyChonBaoCaoHoiDong } from '@/utils/hoiDongTruocHan'
import { laTruongHoc } from '@/types/donVi'
import { BANG_CHUAN, cotChu, cotGiua } from '@/utils/cotBang'
import { soSanhTruong } from '@/utils/dinhMuc'
import { danhSachTraLuong, heSoDangHuong, kiemTraDong, kyXetCuaHoSo, soLieuKyXet, moTaThanhTich, soSuatToiDa, viTriChiTieu, xepTheoQuyDinh } from '@/utils/nangTruocHan'

const { Text, Title } = Typography
const CAP: { key: string; ten: string }[] = [
  { key: 'MAM_NON', ten: 'Mầm non' }, { key: 'TIEU_HOC', ten: 'Tiểu học' }, { key: 'THCS', ten: 'THCS' },
]
interface KyXet { kyTong: number; kyDaNang: number; kyKhong: number; kyChuaNhap: number }
interface DongTruong extends KyXet { key: string; ten: string; cap: string; dx?: DeXuatLuong; n: number; toiDa: number; trong: number; vuot: number; boSung: number; daTrinh: boolean }
interface DongNguoi { key: string; dx: DeXuatLuong; ct: ChiTietDeXuat; ten: string; truong: string; cap: string; thuTuTruong: number; hang: number; lyDo?: string; loi: string[] }

/**
 * Duyệt bổ sung người vượt chỉ tiêu từ chỉ tiêu dư của cấp học và của toàn phường (Điều 5 Quy định kèm QĐ 1720/QĐ-UBND):
 * tổng số được nâng không quá 10% danh sách trả lương. Chỉ Quản trị quyết; tài khoản khác của Phòng chỉ xem.
 */
export default function ChiTieuBoSungTab({ nam, datNam }: { nam: number; datNam: (n: number) => void }) {
  const { message, modal } = App.useApp()
  const navigate = useNavigate()
  const { currentUser, laQuanTri } = useAuth()
  const { trongPhamVi } = usePhamVi()
  const deXuats = useDeXuatStore((s) => s.deXuats)
  const donVis = useDanhMucStore((s) => s.donVis)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const bacLuongs = useDanhMucStore((s) => s.bacLuongs)
  const mucs = useDanhMucStore((s) => s.mucNangTruocHans)
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const heSoLuongs = useLuongStore((s) => s.heSoLuongs)
  const truongPhongVhxh = useDanhMucStore((s) => s.truongPhongVhxh)

  const truongs = useMemo<DongTruong[]>(() => donVis.filter((d) => d.active && laTruongHoc(d.loai) && CAP.some((c) => c.key === d.loai) && trongPhamVi(d.id)).sort(soSanhTruong).map((d) => {
    const n = danhSachTraLuong(vienChucs, heSoLuongs, d.id).length
    const toiDa = soSuatToiDa(n)
    const dx = deXuats.filter((x) => x.loai === 'NANG_TRUOC_HAN' && x.donViId === d.id && (x.namXet ?? Number(x.ngayDeXuat?.slice(0, 4))) === nam && x.trangThai !== 'TU_CHOI').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    const daTrinh = !!dx && !['NHAP', 'YEU_CAU_BO_SUNG'].includes(dx.trangThai)
    const vt = [...(daTrinh ? viTriChiTieu(dx!.chiTiet, soSuatToiDa(dx!.hoSoTruocHan?.soNguoiTraLuong ?? n)) : new Map<string, string>()).values()]
    const dem = (k: string) => vt.filter((x) => x === k).length
    const kx = kyXetCuaHoSo(dx?.hoSoTruocHan, () => soLieuKyXet(vienChucs, heSoLuongs, bacLuongs, d.id, nam))
    return { key: d.id, ten: d.ten, cap: d.loai as string, dx, n, toiDa, trong: dem('TRONG'), vuot: dem('VUOT'), boSung: dem('BO_SUNG'), daTrinh, kyTong: kx.tong, kyDaNang: kx.daNang, kyKhong: kx.khong ?? 0, kyChuaNhap: kx.khong == null ? 1 : 0 }
  }), [donVis, trongPhamVi, vienChucs, heSoLuongs, bacLuongs, deXuats, nam])

  // Trường chưa trình: giữ nguyên suất của trường, chưa tính là dư
  const tong = (ds: DongTruong[]) => {
    const n = ds.reduce((s, t) => s + t.n, 0)
    const chiTieu = soSuatToiDa(n)
    const trong = ds.reduce((s, t) => s + t.trong, 0)
    const giu = ds.filter((t) => !t.daTrinh).reduce((s, t) => s + t.toiDa, 0)
    const boSung = ds.reduce((s, t) => s + t.boSung, 0)
    const c = (f: (t: DongTruong) => number) => ds.reduce((s, t) => s + f(t), 0)
    return { n, chiTieu, trong, giu, boSung, vuot: c((t) => t.vuot), con: chiTieu - trong - giu - boSung, kyTong: c((t) => t.kyTong), kyDaNang: c((t) => t.kyDaNang), kyKhong: c((t) => t.kyKhong), kyChuaNhap: c((t) => t.kyChuaNhap) }
  }
  const theoCap = CAP.map((c) => ({ ...c, ...tong(truongs.filter((t) => t.cap === c.key)), truong: truongs.filter((t) => t.cap === c.key) }))
  const phuong = tong(truongs)
  const conCap = new Map(theoCap.map((c) => [c.key, c.con]))
  const chuaTrinh = truongs.filter((t) => !t.daTrinh)

  // Người vượt chỉ tiêu (và người đã duyệt bổ sung) xếp chung toàn phường theo thứ tự ưu tiên Điều 4
  const nguoi = useMemo<DongNguoi[]>(() => {
    const vcTheoId = new Map(vienChucs.map((v) => [v.id, v]))
    const goc: Omit<DongNguoi, 'hang' | 'lyDo'>[] = []
    for (const t of truongs) {
      if (!t.daTrinh || !t.dx) continue
      const vt = viTriChiTieu(t.dx.chiTiet, soSuatToiDa(t.dx.hoSoTruocHan?.soNguoiTraLuong ?? t.n))
      t.dx.chiTiet.forEach((ct, i) => {
        const k = vt.get(ct.vienChucId)
        if (k !== 'VUOT' && k !== 'BO_SUNG') return
        const vc = vcTheoId.get(ct.vienChucId)
        const bang = bacLuongs.filter((b) => b.chucDanhId === ct.chucDanhCuId).sort((a, b) => a.bac - b.bac)
        const loi = t.dx!.trangThai === 'DA_PHE_DUYET' ? [] : kiemTraDong(ct, nam, { vc, hs: vc ? heSoDangHuong(vc, heSoLuongs) : undefined, cd: chucDanhs.find((c) => c.id === ct.chucDanhCuId), bacCuoi: bang[bang.length - 1]?.bac, tenNguoi: '', mucs, luongs: heSoLuongs.filter((h) => h.vienChucId === ct.vienChucId) }).loi
        goc.push({ key: `${t.dx!.id}|${ct.vienChucId}`, dx: t.dx!, ct, ten: vc ? `${vc.ho} ${vc.ten}` : ct.vienChucId, truong: t.ten, cap: t.cap, thuTuTruong: i + 1, loi })
      })
    }
    const xep = xepTheoQuyDinh(goc.map((g) => g.ct), vcTheoId, heSoLuongs)
    return xep.map((x, i) => ({ ...goc.find((g) => g.ct === x.ct)!, hang: i + 1, lyDo: x.lyDo }))
  }, [truongs, vienChucs, heSoLuongs, bacLuongs, chucDanhs, mucs, nam])

  const doiDuoc = (r: DongNguoi) => laQuanTri && ['CHO_HIEU_TRUONG_DUYET', 'CHO_XET_DUYET', 'CHO_PHE_DUYET'].includes(r.dx.trangThai)
  const duyet = async (r: DongNguoi, loai?: BoSungChiTieu) => {
    if (!currentUser || !doiDuoc(r)) return
    await lamMoiNgay()
    const dangCo = r.ct.boSungChiTieu
    const traLai = dangCo ? 1 : 0
    if (loai) {
      if (phuong.con + traLai < 1) { message.error(`Toàn phường đã hết chỉ tiêu (${phuong.chiTieu} suất, 10% của ${phuong.n} người)`); return }
      if (loai === 'CAP_HOC' && (conCap.get(r.cap) ?? 0) + traLai < 1) { message.error('Cấp học này đã hết chỉ tiêu dư - dùng chỉ tiêu dư của phường'); return }
    }
    useDeXuatStore.getState().duyetBoSungChiTieu([{ id: r.dx.id, vienChucId: r.ct.vienChucId, loai }], currentUser.id, currentUser.fullName)
    message.success(loai ? `Đã duyệt bổ sung: ${r.ten}` : `Đã bỏ duyệt bổ sung: ${r.ten}`)
  }
  // Gợi ý: hết chỉ tiêu dư cấp học trước, còn lại dùng chỉ tiêu dư phường; bỏ qua người chưa đủ điều kiện
  const goiY = useMemo(() => {
    const ra = new Map<string, BoSungChiTieu>()
    const cap = new Map(conCap)
    let con = phuong.con
    const ds = nguoi.filter((r) => !r.ct.boSungChiTieu && r.ct.thamDinh === 'DU_PHONG' && !r.loi.length && doiDuoc(r))
    for (const r of ds) if (con > 0 && (cap.get(r.cap) ?? 0) > 0) { ra.set(r.key, 'CAP_HOC'); cap.set(r.cap, cap.get(r.cap)! - 1); con-- }
    for (const r of ds) if (con > 0 && !ra.has(r.key)) { ra.set(r.key, 'PHUONG'); con-- }
    return ra
  }, [nguoi, phuong.con, theoCap, laQuanTri])
  const duyetGoiY = () => modal.confirm({
    title: `Duyệt bổ sung ${goiY.size} người theo gợi ý?`,
    content: `Từ chỉ tiêu dư cấp học ${[...goiY.values()].filter((x) => x === 'CAP_HOC').length} người, chỉ tiêu dư phường ${[...goiY.values()].filter((x) => x === 'PHUONG').length} người.${chuaTrinh.length ? ` Còn ${chuaTrinh.length} trường chưa trình hồ sơ.` : ''}`,
    okText: 'Duyệt', cancelText: 'Hủy',
    onOk: async () => {
      if (!currentUser) return
      await lamMoiNgay()
      useDeXuatStore.getState().duyetBoSungChiTieu(nguoi.filter((r) => goiY.has(r.key)).map((r) => ({ id: r.dx.id, vienChucId: r.ct.vienChucId, loai: goiY.get(r.key) })), currentUser.id, currentUser.fullName)
      message.success('Đã duyệt theo gợi ý')
    },
  })

  // Hồ sơ trình Hội đồng (mẫu năm 2025): trong định mức, vượt chỉ tiêu đủ điều kiện (dự phòng), để lại.
  // Chưa ghi kết quả Hội đồng thì cột "Đề xuất bổ sung" theo gợi ý (chỉ tiêu dư cấp học trước, rồi phường)
  const duLieuHoiDong = (): { ts: TruongHoiDong[]; ps: NguoiHoiDong[] } => {
    const daGhi = nguoi.some((r) => r.ct.boSungChiTieu)
    const boSung = (key: string, ct: ChiTietDeXuat) => (daGhi ? !!ct.boSungChiTieu : goiY.has(key) || !!ct.boSungChiTieu)
    const vcTheoId = new Map(vienChucs.map((v) => [v.id, v]))
    const ngay = (d: string) => d.split('-').reverse().join('/')
    const nguoiCua = (dx: DeXuatLuong, ct: ChiTietDeXuat, truong: string, cap: string, nhom: NguoiHoiDong['nhom'], bs: boolean, loaiBs?: BoSungChiTieu): NguoiHoiDong => {
      const vc = vcTheoId.get(ct.vienChucId)
      const cd = chucDanhs.find((c) => c.id === ct.chucDanhCuId)
      return {
        ten: vc ? `${vc.ho} ${vc.ten}` : ct.vienChucId, ngaySinh: vc?.ngaySinh,
        chucVu: (vc?.chucVu && CHUC_VU_LABELS[vc.chucVu]) || cd?.ten || '', truong, cap: cap as CapTth,
        maNgach: cd?.ma ?? '', bacCu: ct.bacCu, heSoCu: ct.heSoCu, mocCu: ct.ngayHieuLucCu, bacMoi: ct.bacMoi, heSoMoi: ct.heSoMoi, ngayHieuLuc: ct.ngayHieuLuc,
        thanhTich: moTaThanhTich(ct, ngay, '; '), soThang: ct.soThangTruocHan,
        ghiChu: [ct.thamDinh ? '' : 'Chưa thẩm định', ct.yKienThamDinh, ct.lyDoLienTiep ? `Trường giải trình nâng liên tiếp: ${ct.lyDoLienTiep}` : '', nhom === 'VUOT' ? ct.ghiChuVuot : '', dx.trangThai === 'DA_PHE_DUYET' ? 'Đã phê duyệt' : ''].filter(Boolean).join('; ') || undefined,
        nhom, boSung: bs, loaiBoSung: bs ? loaiBs : undefined, laQuanLy: laLanhDaoQuanLy(vc),
      }
    }
    const ts: TruongHoiDong[] = []
    const trong: NguoiHoiDong[] = []
    const loai: NguoiHoiDong[] = []
    for (const t of truongs) {
      const n = t.dx?.hoSoTruocHan?.soNguoiTraLuong ?? t.n
      const ky = { kyTong: t.kyTong, kyDaNang: t.kyDaNang, kyKhong: t.kyChuaNhap ? undefined : t.kyKhong }
      if (!t.daTrinh || !t.dx) { ts.push({ ten: t.ten, cap: t.cap as CapTth, n, ...ky, daTrinh: false, ghiChu: t.dx ? TRANG_THAI_LABELS[t.dx.trangThai] : 'Chưa lập hồ sơ', deNghiTrong: 0, deNghiVuot: 0, phongTrong: 0, phongBoSung: 0 }); continue }
      const vt = viTriChiTieu(t.dx.chiTiet, soSuatToiDa(n))
      const deNghiTrong = Math.min(t.dx.chiTiet.length, soSuatToiDa(n))
      let phongBoSung = 0
      for (const ct of t.dx.chiTiet) {
        const k = vt.get(ct.vienChucId)
        if (k === 'TRONG') trong.push(nguoiCua(t.dx, ct, t.ten, t.cap, 'TRONG', false))
        else if (k === 'LOAI') loai.push(nguoiCua(t.dx, ct, t.ten, t.cap, 'LOAI', false))
        else if (boSung(`${t.dx.id}|${ct.vienChucId}`, ct)) phongBoSung++
      }
      const deNghiThang = Object.fromEntries([12, 9, 6].map((st) => [st, t.dx!.chiTiet.filter((c) => c.soThangTruocHan === st).length]))
      ts.push({ ten: t.ten, cap: t.cap as CapTth, n, ...ky, deNghiThang, daTrinh: true, ghiChu: t.dx.trangThai === 'DA_PHE_DUYET' ? 'Đã phê duyệt' : undefined, deNghiTrong, deNghiVuot: t.dx.chiTiet.length - deNghiTrong, phongTrong: [...vt.values()].filter((x) => x === 'TRONG').length, phongBoSung })
    }
    // Người vượt chỉ tiêu theo thứ tự ưu tiên toàn phường (Điều 4); người Phòng không đồng ý đã ở danh sách để lại
    const vuot = nguoi.filter((r) => r.ct.thamDinh !== 'KHONG_DONG_Y').map((r) => nguoiCua(r.dx, r.ct, r.truong, r.cap, 'VUOT', boSung(r.key, r.ct), r.ct.boSungChiTieu ?? goiY.get(r.key)))
    return { ts, ps: [...trong, ...vuot, ...loai] }
  }
  const [moBaoCao, setMoBaoCao] = useState(false)
  const [form] = Form.useForm<{ qdHoiDong?: string; cvHuongDan?: string; ngayCongKhai?: dayjs.Dayjs }>()
  const xuatHoiDong = async (kieu: 'excel' | 'word', tc?: TuyChonBaoCaoHoiDong) => {
    const { ts, ps } = duLieuHoiDong()
    if (!ps.length) { message.warning('Chưa có hồ sơ nào đã trình để tổng hợp'); return }
    if (kieu === 'excel') await xuatExcelHoiDong(nam, ts, ps, truongPhongVhxh)
    else taiBaoCaoHoiDong(nam, ts, ps, truongPhongVhxh, tc)
  }
  // Căn cứ thay đổi theo năm: nhớ lần nhập trước trên máy
  const KHOA_TC = `bc-hoi-dong-tth-${nam}`
  const moHopBaoCao = () => {
    let cu: { qdHoiDong?: string; cvHuongDan?: string; ngayCongKhai?: string } = {}
    try { cu = JSON.parse(localStorage.getItem(KHOA_TC) ?? '{}') } catch { /* bỏ qua */ }
    form.setFieldsValue({ qdHoiDong: cu.qdHoiDong, cvHuongDan: cu.cvHuongDan, ngayCongKhai: cu.ngayCongKhai ? dayjs(cu.ngayCongKhai) : undefined })
    setMoBaoCao(true)
  }
  const xuatBaoCao = async () => {
    const v = form.getFieldsValue()
    const tc: TuyChonBaoCaoHoiDong = { qdHoiDong: v.qdHoiDong?.trim() || undefined, cvHuongDan: v.cvHuongDan?.trim() || undefined, ngayCongKhai: v.ngayCongKhai?.format('YYYY-MM-DD') }
    localStorage.setItem(KHOA_TC, JSON.stringify(tc))
    await xuatHoiDong('word', tc)
    setMoBaoCao(false)
  }

  type DongTong = DongTruong | (KyXet & { key: string; ten: string; laTong: true; n: number; chiTieu: number; trong: number; giu: number; boSung: number; vuot: number; con: number; toanPhuong?: boolean })
  // Dòng tổng đứng trên: toàn phường đầu bảng, cộng cấp đầu khối cấp (nguyên tắc chung)
  const dongTong: DongTong[] = [
    { key: 'phuong', ten: 'TOÀN PHƯỜNG', laTong: true, toanPhuong: true, ...phuong },
    ...theoCap.flatMap((c): DongTong[] => [{ key: `cap_${c.key}`, ten: `Cộng ${c.ten}`, laTong: true, n: c.n, chiTieu: c.chiTieu, trong: c.trong, giu: c.giu, boSung: c.boSung, vuot: c.vuot, con: c.con, kyTong: c.kyTong, kyDaNang: c.kyDaNang, kyKhong: c.kyKhong, kyChuaNhap: c.kyChuaNhap }, ...c.truong]),
  ]
  const la = (r: DongTong): r is Extract<DongTong, { laTong: true }> => 'laTong' in r
  const so = (r: DongTong, v: number | string) => (la(r) ? <b>{v}</b> : v)
  const cotTong: ColumnsType<DongTong> = [
    { title: 'Đơn vị', key: 'dv', width: 220, fixed: 'left', render: (_, r) => so(r, r.ten) },
    cotGiua<DongTong>('Danh sách trả lương', 'n', 100, (r) => so(r, r.n)),
    cotGiua<DongTong>('Chỉ tiêu (10%)', 'ct', 90, (r) => so(r, la(r) ? r.chiTieu : r.toiDa)),
    {
      title: 'Viên chức trong kỳ xét', key: 'kx', children: [
        cotGiua<DongTong>('Tổng số', 'kxt', 70, (r) => so(r, r.kyTong)),
        cotGiua<DongTong>('Đã nâng TTH trong kỳ', 'kxd', 90, (r) => so(r, r.kyDaNang || '-')),
        cotGiua<DongTong>('Không có thành tích', 'kxk', 90, (r) => (la(r)
          ? <span><b>{r.kyKhong}</b>{r.kyChuaNhap > 0 && <div><Text type="warning" style={{ fontSize: 12 }}>{r.kyChuaNhap} trường chưa nhập</Text></div>}</span>
          : r.kyChuaNhap ? <Text type="warning">{r.dx ? 'Chưa nhập' : '-'}</Text> : r.kyKhong)),
      ],
    },
    cotGiua<DongTong>('Trong chỉ tiêu', 'tr', 100, (r) => (la(r) ? <b>{r.trong}</b> : r.daTrinh ? r.trong : <Text type="secondary">{r.dx ? TRANG_THAI_LABELS[r.dx.trangThai] : 'Chưa lập'}</Text>)),
    cotGiua<DongTong>('Giữ cho trường chưa trình', 'g', 115, (r) => so(r, la(r) ? r.giu || '-' : r.daTrinh ? '-' : r.toiDa)),
    cotGiua<DongTong>('Vượt, chờ duyệt', 'v', 95, (r) => so(r, r.vuot || '-')),
    cotGiua<DongTong>('Đã duyệt bổ sung', 'bs', 100, (r) => so(r, r.boSung || '-')),
    cotGiua<DongTong>('Chỉ tiêu dư còn lại', 'c', 105, (r) => (la(r) ? <Text strong type={r.con > 0 ? 'success' : r.con < 0 ? 'danger' : undefined}>{r.con}</Text> : '')),
  ]
  const cotNguoi: ColumnsType<DongNguoi> = [
    cotGiua<DongNguoi>('Ưu tiên (gợi ý)', 'h', 80, (r) => <b>{r.hang}</b>),
    { title: 'Họ và tên', key: 'ten', width: 200, fixed: 'left', render: (_, r) => <a onClick={() => navigate(`/nang-truoc-han/${r.dx.id}`)}>{r.ten}</a> },
    cotChu<DongNguoi>('Trường', (r) => r.truong, 180),
    cotGiua<DongNguoi>('Thứ tự trường xếp', 'tt', 85, (r) => r.thuTuTruong),
    cotGiua<DongNguoi>('Nâng trước', 'st', 80, (r) => `${r.ct.soThangTruocHan ?? '?'} tháng`),
    { title: 'Thành tích', key: 'tich', width: 260, render: (_, r) => <div style={{ lineHeight: 1.4 }}>{r.ct.thanhTich?.hinhThuc}{r.ct.thanhTich?.soKhac ? <Text type="secondary"> (+{r.ct.thanhTich.soKhac} thành tích khác)</Text> : null}{r.lyDo && <div><Text type="secondary" style={{ fontSize: 12.5 }}>hơn người sau: {r.lyDo}</Text></div>}</div> },
    { title: 'Ghi chú của trường', key: 'gc', width: 180, render: (_, r) => r.ct.ghiChuVuot ?? '' },
    { title: 'VHXH thẩm định', key: 'td', width: 150, render: (_, r) => (r.ct.thamDinh ? <Tag color={MAU_THAM_DINH[r.ct.thamDinh]} style={{ whiteSpace: 'normal', marginInlineEnd: 0 }}>{TEN_THAM_DINH[r.ct.thamDinh]}</Tag> : <Text type="secondary">Chưa thẩm định</Text>) },
    { title: 'Kiểm tra', key: 'kt', width: 180, render: (_, r) => (r.loi.length ? <Text type="danger" style={{ fontSize: 12.5 }}>{r.loi.join('; ')}</Text> : <Tag color="success">Đủ điều kiện</Tag>) },
    cotGiua<DongNguoi>('Trạng thái', 'tt2', 140, (r) => TRANG_THAI_LABELS[r.dx.trangThai]),
    {
      title: <span>Hội đồng duyệt bổ sung<div style={{ fontWeight: 400, fontSize: 12 }}>Quản trị ghi kết quả</div></span>, key: 'd', width: 230, fixed: 'right',
      render: (_, r) => (doiDuoc(r)
        ? <Select<BoSungChiTieu> size="small" allowClear style={{ width: '100%' }} value={r.ct.boSungChiTieu} placeholder={goiY.has(r.key) ? `Gợi ý: ${goiY.get(r.key) === 'CAP_HOC' ? 'dư cấp học' : 'dư phường'}` : 'Chưa duyệt'} onChange={(v) => duyet(r, v)} options={[{ value: 'CAP_HOC', label: 'Chỉ tiêu dư cấp học' }, { value: 'PHUONG', label: 'Chỉ tiêu dư phường' }]} />
        : r.ct.boSungChiTieu ? <Tag color="blue">{r.ct.boSungChiTieu === 'CAP_HOC' ? 'Dư cấp học' : 'Dư phường'}</Tag> : <Text type="secondary">Chưa duyệt</Text>),
    },
  ]
  return (
    <>
      <Space wrap style={{ marginBottom: 12 }}>
        <Text>Năm xét:</Text>
        <Select value={nam} onChange={datNam} style={{ width: 110 }} options={[-2, -1, 0, 1].map((x) => dayjs().year() + x).map((n) => ({ value: n, label: n }))} />
        {!laQuanTri && <Tag>Chỉ Quản trị ghi kết quả Hội đồng</Tag>}
        <Button onClick={() => xuatHoiDong('excel')}>Xuất hồ sơ trình Hội đồng (Excel 4 phụ lục)</Button>
        <Button onClick={moHopBaoCao}>Báo cáo thẩm định trình Hội đồng (Word)</Button>
      </Space>
      {chuaTrinh.length > 0 && <Alert style={{ marginBottom: 12 }} type="warning" showIcon title={`${chuaTrinh.length} trường chưa trình hồ sơ: ${chuaTrinh.map((t) => t.ten).join(', ')}`} description="Suất của các trường này đang được giữ, chưa tính vào chỉ tiêu dư." />}
      <Modal open={moBaoCao} title={`Báo cáo thẩm định nâng lương trước thời hạn năm ${nam}`} okText="Tải báo cáo" cancelText="Đóng" onOk={xuatBaoCao} onCancel={() => setMoBaoCao(false)} width={620}>
        <Text type="secondary" style={{ display: 'block', marginBottom: 12, fontSize: 13 }}>Số liệu lấy theo bảng dưới; người giao thêm theo kết quả Hội đồng đã ghi, chưa ghi thì theo gợi ý. Các ô bỏ trống thì báo cáo không nêu.</Text>
        <Form form={form} layout="vertical">
          <Form.Item name="qdHoiDong" label="Quyết định kiện toàn Hội đồng"><Input placeholder="VD: Quyết định số 3002/QĐ-UBND ngày 07/12/2026 của Chủ tịch UBND phường" /></Form.Item>
          <Form.Item name="cvHuongDan" label="Văn bản hướng dẫn các trường của Phòng"><Input placeholder="VD: Công văn số 476/PVHXH ngày 27/11/2026" /></Form.Item>
          <Form.Item name="ngayCongKhai" label="Ngày bắt đầu công khai danh sách (tính ngày kết thúc 15 ngày làm việc)"><DatePicker format="DD/MM/YYYY" style={{ width: 200 }} /></Form.Item>
        </Form>
      </Modal>
      <Table<DongTong> {...BANG_CHUAN} rowKey="key" dataSource={dongTong} columns={cotTong} pagination={false} onRow={(r) => (la(r) ? { style: { background: r.toanPhuong ? '#dbeafe' : '#f1f5f9' } } : {})} />
      <Space wrap style={{ margin: '16px 0 8px', width: '100%', justifyContent: 'space-between' }}>
        <Title level={5} style={{ margin: 0 }}>Người vượt chỉ tiêu của trường ({nguoi.length})</Title>
        {laQuanTri && <Button type="primary" disabled={!goiY.size} onClick={duyetGoiY}>Duyệt theo gợi ý ({goiY.size})</Button>}
      </Space>
      <Table<DongNguoi> {...BANG_CHUAN} rowKey="key" dataSource={nguoi} columns={cotNguoi} pagination={false} locale={{ emptyText: 'Chưa có người vượt chỉ tiêu trong hồ sơ đã trình' }} />
      <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
        Tổng số được nâng không quá 10% danh sách trả lương của cấp học (chỉ tiêu dư cấp học) và của các trường thuộc phường (chỉ tiêu dư phường). Gợi ý dùng hết chỉ tiêu dư cấp học trước rồi đến chỉ tiêu dư phường, theo thứ tự ưu tiên Điều 4. Trường sửa hồ sơ bị trả lại thì phải duyệt bổ sung lại.
      </Text>
    </>
  )
}
