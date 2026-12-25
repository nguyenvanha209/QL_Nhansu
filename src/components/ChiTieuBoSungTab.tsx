import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert, App, Button, Checkbox, DatePicker, Form, Input, Modal, Select, Space, Table, Tag, Typography } from 'antd'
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
import { danhSachTraLuong, heSoDangHuong, kiemTraDong, kyXetCuaHoSo, soLieuKyXet, moTaThanhTich, phanBoGiaoThem, soGiaoThem, soSuatToiDa, viTriChiTieu, xepTheoQuyDinh } from '@/utils/nangTruocHan'

const { Text, Title } = Typography
const CAP: { key: string; ten: string }[] = [
  { key: 'MAM_NON', ten: 'Mầm non' }, { key: 'TIEU_HOC', ten: 'Tiểu học' }, { key: 'THCS', ten: 'THCS' },
]
interface KyXet { kyTong: number; kyDaNang: number; kyKhong: number; kyChuaNhap: number }
/** n: danh sách trả lương tính chỉ tiêu (theo hồ sơ trường đã trình, chưa trình thì hiện tại); tangThem: số người tăng thêm sau khi trường lập hồ sơ */
interface DongTruong extends KyXet { key: string; ten: string; cap: string; dx?: DeXuatLuong; n: number; tangThem: number; toiDa: number; du: number; trong: number; vuot: number; boSung: number; daTrinh: boolean }
interface DongNguoi { key: string; dx: DeXuatLuong; ct: ChiTietDeXuat; ten: string; truong: string; cap: string; thuTuTruong: number; hang: number; lyDo?: string; loi: string[] }

/**
 * Giao thêm người vượt chỉ tiêu của trường từ số dư dưới 10 người tổng hợp chung (điểm c khoản 1 Điều 3 TT 08/2013/TT-BNV;
 * Điều 5 Quy định kèm QĐ 1720/QĐ-UBND) - xem soGiaoThem, phanBoGiaoThem. Chỉ Quản trị ghi kết quả; tài khoản khác của Phòng chỉ xem.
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
    const nHt = danhSachTraLuong(vienChucs, heSoLuongs, d.id).length
    const dx = deXuats.filter((x) => x.loai === 'NANG_TRUOC_HAN' && x.donViId === d.id && (x.namXet ?? Number(x.ngayDeXuat?.slice(0, 4))) === nam && x.trangThai !== 'TU_CHOI').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    const daTrinh = !!dx && !['NHAP', 'YEU_CAU_BO_SUNG'].includes(dx.trangThai)
    const n = (daTrinh ? dx!.hoSoTruocHan?.soNguoiTraLuong : undefined) ?? nHt
    const toiDa = soSuatToiDa(n)
    const vt = [...(daTrinh ? viTriChiTieu(dx!.chiTiet, toiDa) : new Map<string, string>()).values()]
    const dem = (k: string) => vt.filter((x) => x === k).length
    const kx = kyXetCuaHoSo(dx?.hoSoTruocHan, () => soLieuKyXet(vienChucs, heSoLuongs, bacLuongs, d.id, nam))
    return { key: d.id, ten: d.ten, cap: d.loai as string, dx, n, tangThem: Math.max(0, nHt - n), toiDa, du: n % 10, trong: dem('TRONG'), vuot: dem('VUOT'), boSung: dem('BO_SUNG'), daTrinh, kyTong: kx.tong, kyDaNang: kx.daNang, kyKhong: kx.khong ?? 0, kyChuaNhap: kx.khong == null ? 1 : 0 }
  }), [donVis, trongPhamVi, vienChucs, heSoLuongs, bacLuongs, deXuats, nam])

  // Chỉ tiêu cộng theo từng trường (tính riêng); số dư dưới 10 người cộng chung để giao thêm
  const tong = (ds: DongTruong[]) => {
    const c = (f: (t: DongTruong) => number) => ds.reduce((s, t) => s + f(t), 0)
    const gt = soGiaoThem(ds)
    return { n: c((t) => t.n), tangThem: gt.tangThem, chiTieu: c((t) => t.toiDa), du: gt.du, soSuat: gt.soSuat, trong: c((t) => t.trong), chuaDung: c((t) => (t.daTrinh ? Math.max(0, t.toiDa - t.trong) : 0)), boSung: c((t) => t.boSung), vuot: c((t) => t.vuot), kyTong: c((t) => t.kyTong), kyDaNang: c((t) => t.kyDaNang), kyKhong: c((t) => t.kyKhong), kyChuaNhap: c((t) => t.kyChuaNhap) }
  }
  const theoCap = CAP.map((c) => ({ ...c, ...tong(truongs.filter((t) => t.cap === c.key)), truong: truongs.filter((t) => t.cap === c.key) }))
  const phuong = tong(truongs)
  const conGiao = phuong.soSuat - phuong.boSung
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

  const conMo = (r: DongNguoi) => ['CHO_HIEU_TRUONG_DUYET', 'CHO_XET_DUYET', 'CHO_PHE_DUYET'].includes(r.dx.trangThai)
  const doiDuoc = (r: DongNguoi) => laQuanTri && conMo(r)
  const duyet = async (r: DongNguoi, loai?: BoSungChiTieu) => {
    if (!currentUser || !doiDuoc(r)) return
    await lamMoiNgay()
    const dangCo = r.ct.boSungChiTieu
    const traLai = dangCo ? 1 : 0
    if (loai && conGiao + traLai < 1) { message.error(`Đã hết số giao thêm: số dư dưới 10 người của các trường là ${phuong.du + phuong.tangThem} người, chỉ giao thêm được ${phuong.soSuat} người`); return }
    useDeXuatStore.getState().duyetBoSungChiTieu([{ id: r.dx.id, vienChucId: r.ct.vienChucId, loai }], currentUser.id, currentUser.fullName)
    message.success(loai ? `Đã duyệt bổ sung: ${r.ten}` : `Đã bỏ duyệt bổ sung: ${r.ten}`)
  }
  // Gợi ý giao thêm từ số dư chung (phanBoGiaoThem): người đủ điều kiện (Phòng đồng ý dự phòng, không lỗi), hồ sơ còn chờ duyệt
  const goiY = useMemo(() => {
    const ds = nguoi.filter((r) => !r.ct.boSungChiTieu && r.ct.thamDinh === 'DU_PHONG' && !r.loi.length && conMo(r)).map((r) => ({ r, truongId: r.dx.donViId, soThang: r.ct.soThangTruocHan, thuTuTruong: r.thuTuTruong }))
    const daGiao = nguoi.filter((r) => r.ct.boSungChiTieu).map((r) => ({ truongId: r.dx.donViId, soThang: r.ct.soThangTruocHan }))
    return new Map(phanBoGiaoThem(ds, truongs.map((t) => ({ id: t.key, n: t.n })), Math.max(0, conGiao), daGiao).map((x) => [x.r.key, 'PHUONG' as BoSungChiTieu]))
  }, [nguoi, truongs, conGiao])
  const duyetGoiY = () => modal.confirm({
    title: `Duyệt bổ sung ${goiY.size} người theo gợi ý?`,
    content: `Giao thêm từ số dư dưới 10 người của các trường (${phuong.du + phuong.tangThem} người, được ${phuong.soSuat} người): ${truongs.filter((t) => nguoi.some((r) => goiY.has(r.key) && r.dx.donViId === t.key)).map((t) => `${t.ten} ${nguoi.filter((r) => goiY.has(r.key) && r.dx.donViId === t.key).length}`).join(', ')}.${chuaTrinh.length ? ` Còn ${chuaTrinh.length} trường chưa trình hồ sơ.` : ''}`,
    okText: 'Duyệt', cancelText: 'Hủy',
    onOk: async () => {
      if (!currentUser) return
      await lamMoiNgay()
      useDeXuatStore.getState().duyetBoSungChiTieu(nguoi.filter((r) => goiY.has(r.key)).map((r) => ({ id: r.dx.id, vienChucId: r.ct.vienChucId, loai: goiY.get(r.key) })), currentUser.id, currentUser.fullName)
      message.success('Đã duyệt theo gợi ý')
    },
  })

  // Hồ sơ trình Hội đồng (mẫu năm 2025): trong định mức, vượt chỉ tiêu đủ điều kiện (dự phòng), để lại.
  // Chưa ghi kết quả Hội đồng thì cột "Đề xuất bổ sung" theo gợi ý giao thêm từ số dư chung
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
      if (!t.daTrinh || !t.dx) { ts.push({ ten: t.ten, cap: t.cap as CapTth, n, tangThem: t.tangThem, ...ky, daTrinh: false, ghiChu: t.dx ? TRANG_THAI_LABELS[t.dx.trangThai] : 'Chưa lập hồ sơ', deNghiTrong: 0, deNghiVuot: 0, phongTrong: 0, phongBoSung: 0 }); continue }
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
      ts.push({ ten: t.ten, cap: t.cap as CapTth, n, tangThem: t.tangThem, ...ky, deNghiThang, daTrinh: true, ghiChu: t.dx.trangThai === 'DA_PHE_DUYET' ? 'Đã phê duyệt' : undefined, deNghiTrong, deNghiVuot: t.dx.chiTiet.length - deNghiTrong, phongTrong: [...vt.values()].filter((x) => x === 'TRONG').length, phongBoSung })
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

  type DongTong = DongTruong | (KyXet & ReturnType<typeof tong> & { key: string; ten: string; laTong: true; toanPhuong?: boolean })
  // Dòng tổng đứng trên: toàn phường đầu bảng, cộng cấp đầu khối cấp (nguyên tắc chung)
  const dongTong: DongTong[] = [
    { key: 'phuong', ten: 'TOÀN PHƯỜNG', laTong: true, toanPhuong: true, ...phuong },
    ...theoCap.flatMap((c): DongTong[] => [{ ...c, key: `cap_${c.key}`, ten: `Cộng ${c.ten}`, laTong: true }, ...c.truong]),
  ]
  const la = (r: DongTong): r is Extract<DongTong, { laTong: true }> => 'laTong' in r
  const so = (r: DongTong, v: ReactNode) => (la(r) ? <b>{v}</b> : v)
  const cotTong: ColumnsType<DongTong> = [
    { title: 'Đơn vị', key: 'dv', width: 220, fixed: 'left', render: (_, r) => so(r, r.ten) },
    cotGiua<DongTong>('Danh sách trả lương', 'n', 90, (r) => so(r, r.n)),
    cotGiua<DongTong>('Chỉ tiêu (10%)', 'ct', 80, (r) => so(r, la(r) ? r.chiTieu : r.toiDa)),
    cotGiua<DongTong>('Số dư dưới 10 người', 'du', 80, (r) => so(r, r.du)),
    {
      title: 'Viên chức trong kỳ xét', key: 'kx', children: [
        cotGiua<DongTong>('Tổng số', 'kxt', 70, (r) => so(r, r.kyTong)),
        cotGiua<DongTong>('Đã nâng TTH trong kỳ', 'kxd', 90, (r) => so(r, r.kyDaNang || '-')),
        cotGiua<DongTong>('Không có thành tích', 'kxk', 90, (r) => (la(r)
          ? <span><b>{r.kyKhong}</b>{r.kyChuaNhap > 0 && <div><Text type="warning" style={{ fontSize: 12 }}>{r.kyChuaNhap} trường chưa nhập</Text></div>}</span>
          : r.kyChuaNhap ? <Text type="warning">{r.dx ? 'Chưa nhập' : '-'}</Text> : r.kyKhong)),
      ],
    },
    cotGiua<DongTong>('Trong chỉ tiêu', 'tr', 90, (r) => (la(r) ? <b>{r.trong}</b> : r.daTrinh ? r.trong : <Text type="secondary">{r.dx ? TRANG_THAI_LABELS[r.dx.trangThai] : 'Chưa lập'}</Text>)),
    cotGiua<DongTong>(<span>Chỉ tiêu chưa dùng<div style={{ fontWeight: 400, fontSize: 12 }}>không chuyển trường khác</div></span>, 'cd', 110, (r) => so(r, la(r) ? r.chuaDung || '-' : r.daTrinh ? Math.max(0, r.toiDa - r.trong) || '-' : '')),
    cotGiua<DongTong>('Vượt, chờ duyệt', 'v', 80, (r) => so(r, r.vuot ? <a onClick={() => moXemVuot(r)}>{r.vuot}</a> : '-')),
    cotGiua<DongTong>('Đã giao thêm', 'bs', 80, (r) => so(r, r.boSung ? <a onClick={() => moXemVuot(r)}>{r.boSung}</a> : '-')),
    cotGiua<DongTong>(<span>Còn giao thêm được<div style={{ fontWeight: 400, fontSize: 12 }}>số dư : 10</div></span>, 'c', 110, (r) => (la(r) && r.toanPhuong ? <Text strong type={conGiao > 0 ? 'success' : conGiao < 0 ? 'danger' : undefined}>{conGiao} / {phuong.soSuat}</Text> : '')),
  ]
  // Bấm số vượt / đã giao thêm: danh sách người vượt của trường (cấp, toàn phường) theo thứ tự trường xếp, kèm gợi ý để chọn giao thêm
  const [xemVuot, setXemVuot] = useState<{ ten: string; key: string } | null>(null)
  const moXemVuot = (r: DongTong) => setXemVuot({ ten: la(r) ? (r.toanPhuong ? 'toàn phường' : r.ten.replace(/^Cộng /, 'khối ')) : r.ten, key: r.key })
  const thuocXem = (r: DongNguoi) => !xemVuot || xemVuot.key === 'phuong' || (xemVuot.key.startsWith('cap_') ? `cap_${r.cap}` === xemVuot.key : r.dx.donViId === xemVuot.key)
  const thuTuDv = new Map(truongs.map((t, i) => [t.key, i]))
  const theoTruong = (a: DongNguoi, b: DongNguoi) => (thuTuDv.get(a.dx.donViId)! - thuTuDv.get(b.dx.donViId)!) || a.thuTuTruong - b.thuTuTruong
  const nguoiTheoTruong = [...nguoi].sort(theoTruong)
  const dsXem = xemVuot ? nguoiTheoTruong.filter(thuocXem) : []
  const truongXem = xemVuot ? truongs.find((t) => t.key === xemVuot.key) : undefined
  const cotXem: ColumnsType<DongNguoi> = [
    cotGiua<DongNguoi>('Thứ tự trường xếp', 'tt', 72, (r) => <b>{r.thuTuTruong}</b>),
    { title: 'Họ và tên', key: 'ten', width: 190, render: (_, r) => <a onClick={() => navigate(`/nang-truoc-han/${r.dx.id}`)}>{r.ten}</a> },
    ...(truongXem ? [] : [cotChu<DongNguoi>('Trường', (r) => r.truong, 170)]),
    cotGiua<DongNguoi>('Nâng trước', 'st', 72, (r) => `${r.ct.soThangTruocHan ?? '?'} th`),
    { title: 'Thành tích', key: 'tich', width: 240, render: (_, r) => <div style={{ lineHeight: 1.4 }}>{r.ct.thanhTich?.hinhThuc}{r.ct.thanhTich?.soKhac ? <Text type="secondary"> (+{r.ct.thanhTich.soKhac})</Text> : null}</div> },
    cotGiua<DongNguoi>('Ưu tiên toàn phường (Điều 4)', 'h', 90, (r) => r.hang),
    { title: 'Kiểm tra', key: 'kt', width: 150, render: (_, r) => (r.loi.length ? <Text type="danger" style={{ fontSize: 12.5 }}>{r.loi.join('; ')}</Text> : r.ct.thamDinh === 'KHONG_DONG_Y' ? <Text type="danger">VHXH không đồng ý</Text> : <Tag color="success">Đủ điều kiện</Tag>) },
    cotGiua<DongNguoi>('Phần mềm gợi ý', 'gy', 90, (r) => (goiY.has(r.key) ? <Tag color="gold" style={{ marginInlineEnd: 0 }}>Giao thêm</Tag> : '')),
    {
      title: 'Chọn giao thêm', key: 'chon', width: 100, align: 'center',
      render: (_, r) => (doiDuoc(r)
        ? <Checkbox checked={!!r.ct.boSungChiTieu} onChange={(e) => duyet(r, e.target.checked ? 'PHUONG' : undefined)} />
        : r.ct.boSungChiTieu ? <Tag color="blue" style={{ marginInlineEnd: 0 }}>Giao thêm</Tag> : <Text type="secondary">-</Text>),
    },
  ]
  const cotNguoi: ColumnsType<DongNguoi> = [
    cotChu<DongNguoi>('Trường', (r) => r.truong, 170),
    cotGiua<DongNguoi>('Thứ tự trường xếp', 'tt', 72, (r) => <b>{r.thuTuTruong}</b>),
    { title: 'Họ và tên', key: 'ten', width: 190, render: (_, r) => <a onClick={() => navigate(`/nang-truoc-han/${r.dx.id}`)}>{r.ten}</a> },
    cotGiua<DongNguoi>('Ưu tiên toàn phường (Điều 4)', 'h', 90, (r) => r.hang),
    cotGiua<DongNguoi>('Nâng trước', 'st', 80, (r) => `${r.ct.soThangTruocHan ?? '?'} tháng`),
    { title: 'Thành tích', key: 'tich', width: 260, render: (_, r) => <div style={{ lineHeight: 1.4 }}>{r.ct.thanhTich?.hinhThuc}{r.ct.thanhTich?.soKhac ? <Text type="secondary"> (+{r.ct.thanhTich.soKhac} thành tích khác)</Text> : null}{r.lyDo && <div><Text type="secondary" style={{ fontSize: 12.5 }}>hơn người sau: {r.lyDo}</Text></div>}</div> },
    { title: 'Ghi chú của trường', key: 'gc', width: 180, render: (_, r) => r.ct.ghiChuVuot ?? '' },
    { title: 'VHXH thẩm định', key: 'td', width: 150, render: (_, r) => (r.ct.thamDinh ? <Tag color={MAU_THAM_DINH[r.ct.thamDinh]} style={{ whiteSpace: 'normal', marginInlineEnd: 0 }}>{TEN_THAM_DINH[r.ct.thamDinh]}</Tag> : <Text type="secondary">Chưa thẩm định</Text>) },
    { title: 'Kiểm tra', key: 'kt', width: 180, render: (_, r) => (r.loi.length ? <Text type="danger" style={{ fontSize: 12.5 }}>{r.loi.join('; ')}</Text> : <Tag color="success">Đủ điều kiện</Tag>) },
    cotGiua<DongNguoi>('Trạng thái', 'tt2', 140, (r) => TRANG_THAI_LABELS[r.dx.trangThai]),
    {
      title: <span>Hội đồng duyệt bổ sung<div style={{ fontWeight: 400, fontSize: 12 }}>Quản trị ghi kết quả</div></span>, key: 'd', width: 230, fixed: 'right',
      render: (_, r) => (doiDuoc(r)
        ? <Select<BoSungChiTieu> size="small" allowClear style={{ width: '100%' }} value={r.ct.boSungChiTieu ? 'PHUONG' : undefined} placeholder={goiY.has(r.key) ? 'Gợi ý: giao thêm' : 'Chưa duyệt'} onChange={(v) => duyet(r, v)} options={[{ value: 'PHUONG', label: 'Giao thêm từ số dư' }]} />
        : r.ct.boSungChiTieu ? <Tag color="blue">Giao thêm</Tag> : <Text type="secondary">Chưa duyệt</Text>),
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
      {chuaTrinh.length > 0 && <Alert style={{ marginBottom: 12 }} type="warning" showIcon title={`${chuaTrinh.length} trường chưa trình hồ sơ: ${chuaTrinh.map((t) => t.ten).join(', ')}`} description="Chưa xét người của các trường này; số dư dưới 10 người của trường vẫn được tính vào số dư chung." />}
      {phuong.boSung > phuong.soSuat && <Alert style={{ marginBottom: 12 }} type="error" showIcon title={`Đã ghi giao thêm ${phuong.boSung} người, vượt số được giao thêm ${phuong.soSuat} người (số dư dưới 10 người của các trường là ${phuong.du + phuong.tangThem})`} description="Theo điểm c khoản 1 Điều 3 Thông tư 08/2013/TT-BNV và Điều 5 Quyết định 1720, chỉ tiêu trong định mức trường chưa dùng không được chuyển cho trường khác. Bỏ bớt người giao thêm cho đúng số." />}
      <Modal open={moBaoCao} title={`Báo cáo thẩm định nâng lương trước thời hạn năm ${nam}`} okText="Tải báo cáo" cancelText="Đóng" onOk={xuatBaoCao} onCancel={() => setMoBaoCao(false)} width={620}>
        <Text type="secondary" style={{ display: 'block', marginBottom: 12, fontSize: 13 }}>Số liệu lấy theo bảng dưới; người giao thêm theo kết quả Hội đồng đã ghi, chưa ghi thì theo gợi ý. Các ô bỏ trống thì báo cáo không nêu.</Text>
        <Form form={form} layout="vertical">
          <Form.Item name="qdHoiDong" label="Quyết định kiện toàn Hội đồng"><Input placeholder="VD: Quyết định số 3002/QĐ-UBND ngày 07/12/2026 của Chủ tịch UBND phường" /></Form.Item>
          <Form.Item name="cvHuongDan" label="Văn bản hướng dẫn các trường của Phòng"><Input placeholder="VD: Công văn số 476/PVHXH ngày 27/11/2026" /></Form.Item>
          <Form.Item name="ngayCongKhai" label="Ngày bắt đầu công khai danh sách (tính ngày kết thúc 15 ngày làm việc)"><DatePicker format="DD/MM/YYYY" style={{ width: 200 }} /></Form.Item>
        </Form>
      </Modal>
      <Modal open={!!xemVuot} title={`Người vượt chỉ tiêu - ${xemVuot?.ten ?? ''} (${dsXem.length})`} footer={<Button onClick={() => setXemVuot(null)}>Đóng</Button>} onCancel={() => setXemVuot(null)} width={cotXem.reduce((t, c) => t + (Number(c.width) || 0), 0) + 48}>
        <Space wrap size={16} style={{ marginBottom: 8 }}>
          {truongXem && <Text>Số dư dưới 10 người của trường: <b>{truongXem.du}</b></Text>}
          <Text>Còn giao thêm được toàn phường: <Text strong type={conGiao > 0 ? 'success' : conGiao < 0 ? 'danger' : undefined}>{conGiao} / {phuong.soSuat}</Text></Text>
          {laQuanTri && !!dsXem.length && <Text type="secondary">Đánh dấu ô "Chọn giao thêm" để ghi kết quả Hội đồng</Text>}
        </Space>
        <Table<DongNguoi> rowKey="key" size="small" dataSource={dsXem} columns={cotXem} pagination={false} tableLayout="fixed" scroll={{ x: cotXem.reduce((t, c) => t + (Number(c.width) || 0), 0), y: 480 }} rowClassName={() => ''} onRow={(r) => (goiY.has(r.key) || r.ct.boSungChiTieu ? { style: { background: r.ct.boSungChiTieu ? '#e6f4ff' : '#fffbe6' } } : {})} />
      </Modal>
      <Table<DongTong> {...BANG_CHUAN} rowKey="key" dataSource={dongTong} columns={cotTong} pagination={false} onRow={(r) => (la(r) ? { style: { background: r.toanPhuong ? '#dbeafe' : '#f1f5f9' } } : {})} />
      <Space wrap style={{ margin: '16px 0 8px', width: '100%', justifyContent: 'space-between' }}>
        <Title level={5} style={{ margin: 0 }}>Người vượt chỉ tiêu của trường ({nguoi.length})</Title>
        {laQuanTri && <Button type="primary" disabled={!goiY.size} onClick={duyetGoiY}>Duyệt theo gợi ý ({goiY.size})</Button>}
      </Space>
      <Table<DongNguoi> {...BANG_CHUAN} rowKey="key" dataSource={nguoiTheoTruong} columns={cotNguoi} pagination={false} locale={{ emptyText: 'Chưa có người vượt chỉ tiêu trong hồ sơ đã trình' }} />
      <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
        Chỉ tiêu mỗi trường tính riêng (10 người được 01 người); chỉ tiêu trường chưa dùng không chuyển cho trường khác. Số dư dưới 10 người của các trường (và số người tăng thêm trong năm) cộng chung, cứ 10 người được giao thêm 01 người (Thông tư 08/2013/TT-BNV, Điều 5 Quyết định 1720).
        Gợi ý: xét nhóm 12 tháng, 09 tháng rồi 06 tháng; mỗi lượt mỗi trường nhiều nhất 01 người, trường dưới 10 người trước, rồi trường có số dư lớn hơn; người của mỗi trường lấy theo thứ tự nhà trường đã xếp. Cột ưu tiên toàn phường (Điều 4) để đối chiếu. Trường sửa hồ sơ bị trả lại thì phải duyệt lại.
      </Text>
    </>
  )
}
