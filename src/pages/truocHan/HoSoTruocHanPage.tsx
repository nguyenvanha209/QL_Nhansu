import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Alert, App, Button, Checkbox, Card, Col, DatePicker, Empty, Input, InputNumber, Result, Row, Select, Space, Table, Tag, Tooltip, Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { ArrowDownOutlined, ArrowLeftOutlined, ArrowUpOutlined, DeleteOutlined, OrderedListOutlined, PlusOutlined, FileExcelOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useAuth } from '@/hooks/useAuth'
import { useDeXuatStore } from '@/store/deXuatStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useLuongStore } from '@/store/luongStore'
import { lamMoiNgay } from '@/lib/supabase'
import SoatTruocHan from '@/components/SoatTruocHan'
import MinhChungField from '@/components/MinhChungField'
import NutXoaPhieuNhap from '@/components/NutXoaPhieuNhap'
import type { MinhChung } from '@/lib/minhChung'
import type { ChiTietDeXuat, DanhHieuTapThe, HoSoTruocHan, ThanhTichTapThe, XepLoaiToChucDang } from '@/types/deXuat'
import { TEN_DANH_HIEU_TAP_THE, TEN_XEP_LOAI_DANG, mucTheoQuyDinh, truongSuaDuoc, laTraLaiTruong, duocGhiHoSo } from '@/types/deXuat'
import type { VienChuc } from '@/types/vienChuc'
import { CHUC_VU_LABELS, duocTinhSoLieu, laLanhDaoQuanLy } from '@/types/vienChuc'
import { formatDate } from '@/utils/helpers'
import ThongBaoTraLai from '@/components/ThongBaoTraLai'
import { soSanhTruong } from '@/utils/dinhMuc'
import { ghiChuVuotTyLe, xuatExcelDanhSachTruong } from '@/utils/danhSachTruocHan'
import { BANG_CHUAN } from '@/utils/cotBang'
import {
  bacKeTiep, cacNamSoat, namCoDuLieu, danhSachTraLuong, heSoDangHuong, khoangDenHan, kiemTraDong, lanLienTiep, loiTapThe, mocMoiTruocHan, soLieuKyXet, soSuatToiDa, trongDienXet, xepTheoQuyDinh,
} from '@/utils/nangTruocHan'

const { Title, Text } = Typography

const LY_DO = 'Nâng bậc lương trước thời hạn do lập thành tích xuất sắc trong thực hiện nhiệm vụ'

/** Kế toán trường lập hồ sơ nâng bậc lương trước thời hạn của một năm (một hồ sơ / trường / năm) */
export default function HoSoTruocHanPage() {
  const { message, modal } = App.useApp()
  const navigate = useNavigate()
  const { id: editId } = useParams<{ id: string }>()
  const [params] = useSearchParams()
  const { currentUser, scopeDonViId, laQuanTri } = useAuth()
  const { addDeXuat, updateDeXuat, submitDeXuat } = useDeXuatStore.getState()
  const deXuats = useDeXuatStore((s) => s.deXuats)
  const dxSua = useMemo(() => (editId ? deXuats.find((d) => d.id === editId) : undefined), [deXuats, editId])
  const donVis = useDanhMucStore((s) => s.donVis)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const bacLuongs = useDanhMucStore((s) => s.bacLuongs)
  const mucsLuu = useDanhMucStore((s) => s.mucNangTruocHans)
  const mucs = useMemo(() => mucTheoQuyDinh(mucsLuu).filter((m) => m.active).sort((a, b) => a.thuTu - b.thuTu), [mucsLuu])
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const heSoLuongs = useLuongStore((s) => s.heSoLuongs)

  const namMacDinh = Number(params.get('nam')) || dayjs().year()
  const [nam, setNam] = useState<number>(dxSua?.namXet ?? namMacDinh)
  const [donViId, setDonViId] = useState<string | undefined>(scopeDonViId ?? dxSua?.donViId ?? params.get('truong') ?? undefined)
  const [chiTiet, setChiTiet] = useState<ChiTietDeXuat[]>(dxSua?.chiTiet ?? [])
  const [hoSo, setHoSo] = useState<HoSoTruocHan>(dxSua?.hoSoTruocHan ?? {})
  const [khac, setKhac] = useState<MinhChung[]>(dxSua?.minhChung ?? [])
  const [ghiChu, setGhiChu] = useState(dxSua?.ghiChuDeXuat ?? '')
  const [dangLuu, setDangLuu] = useState(false)

  useEffect(() => {
    if (!dxSua) return
    setNam(dxSua.namXet ?? namMacDinh); setDonViId(dxSua.donViId); setChiTiet(dxSua.chiTiet)
    setHoSo(dxSua.hoSoTruocHan ?? {}); setKhac(dxSua.minhChung ?? []); setGhiChu(dxSua.ghiChuDeXuat ?? '')
  }, [dxSua?.id])

  const nguoiTaiLen = currentUser?.fullName ?? ''
  const duocSua = !editId || (!!dxSua && dxSua.loai === 'NANG_TRUOC_HAN' && truongSuaDuoc(dxSua)
    && (!scopeDonViId || dxSua.donViId === scopeDonViId))
  const truongs = useMemo(() => donVis.filter((d) => d.active && d.loai !== 'OTHER').sort(soSanhTruong), [donVis])
  const donVi = donVis.find((d) => d.id === donViId)

  const cdTheoId = useMemo(() => new Map(chucDanhs.map((c) => [c.id, c])), [chucDanhs])
  const bangCua = (cdId: string) => bacLuongs.filter((b) => b.chucDanhId === cdId).sort((a, b) => a.bac - b.bac)
  const vcTheoId = useMemo(() => new Map(vienChucs.map((v) => [v.id, v])), [vienChucs])

  // Danh sách trả lương (căn cứ tỷ lệ 10%) và gợi ý người đủ điều kiện
  const dsTraLuong = useMemo(() => (donViId ? danhSachTraLuong(vienChucs, heSoLuongs, donViId) : []), [vienChucs, heSoLuongs, donViId])
  const toiDa = soSuatToiDa(dsTraLuong.length)
  // Số liệu kỳ xét (báo cáo Phòng VHXH): tổng số trong kỳ, đã nâng trước thời hạn trong kỳ - phần mềm đếm; không có thành tích - trường nhập
  const kyXet = useMemo(() => (donViId ? soLieuKyXet(vienChucs, heSoLuongs, bacLuongs, donViId, nam) : { tong: 0, daNang: 0, theoNam: {} as Record<number, number> }), [vienChucs, heSoLuongs, bacLuongs, donViId, nam])
  const daChon = new Set(chiTiet.map((c) => c.vienChucId))
  // Năm đã có danh sách nâng trước thời hạn; kết quả của đơn vị các năm gần nhất (tóm tắt đưa vào biên bản - Điều 10)
  const namDaNhap = useDanhMucStore((s) => s.namDaNhapTruocHan)
  const coDuLieu = useMemo(() => namCoDuLieu(namDaNhap, vienChucs), [namDaNhap, vienChucs])
  const tomTat = useMemo(() => cacNamSoat(nam).map((n) => ({
    nam: n,
    ds: vienChucs.filter((v) => v.active && v.donViId === donViId).flatMap((v) => (v.nangTruocHans ?? []).filter((l) => l.nam === n).map((lan) => ({ vc: v, lan }))),
  })), [vienChucs, donViId, nam])
  const trongDien = useMemo(() => dsTraLuong
    .map((vc) => ({ vc, hs: heSoDangHuong(vc, heSoLuongs) }))
    .filter(({ vc, hs }) => hs && !daChon.has(vc.id) && trongDienXet(hs.ngayNangLuongTiepTheo, nam) && bacKeTiep(bangCua(hs.chucDanhId), hs.bac))
    .sort((a, b) => (a.hs!.ngayNangLuongTiepTheo ?? '').localeCompare(b.hs!.ngayNangLuongTiepTheo ?? '')),
  [dsTraLuong, heSoLuongs, nam, chiTiet, bacLuongs])
  // Bậc đang hưởng do nâng trước thời hạn (kể cả xếp lại lương sau đó) → báo động, vẫn cho chọn (không nâng hai lần liên tiếp)
  const goiY = trongDien.filter(({ vc, hs }) => !lanLienTiep(vc, hs))
  const baoDong = trongDien.flatMap(({ vc, hs }) => { const l = lanLienTiep(vc, hs); return l ? [{ vc, hs, lan: l }] : [] })
  const idBaoDong = useMemo(() => new Set(dsTraLuong.filter((v) => lanLienTiep(v, heSoDangHuong(v, heSoLuongs))).map((v) => v.id)), [dsTraLuong, heSoLuongs])

  // Kỳ trước có trong hồ sơ nhưng nằm ngoài số suất (tiêu chí ưu tiên điểm b khoản 2 Điều 4)
  const vuotKyTruoc = useMemo(() => {
    const ra = new Set<string>()
    for (const d of deXuats) {
      if (d.loai !== 'NANG_TRUOC_HAN' || d.namXet !== nam - 1 || d.trangThai === 'NHAP') continue
      const suat = soSuatToiDa(d.hoSoTruocHan?.soNguoiTraLuong ?? 0)
      d.chiTiet.forEach((c, i) => { if (i >= suat && !(d.trangThai === 'DA_PHE_DUYET' && duocGhiHoSo(c))) ra.add(c.vienChucId) })
    }
    return ra
  }, [deXuats, nam])

  const them = (vc: VienChuc) => {
    if (daChon.has(vc.id)) { message.warning('Người này đã có trong hồ sơ'); return }
    const hs = heSoDangHuong(vc, heSoLuongs)
    if (!hs) { message.warning(`${vc.ho} ${vc.ten} chưa có bậc, hệ số lương - khai trong hồ sơ trước`); return }
    const ke = bacKeTiep(bangCua(hs.chucDanhId), hs.bac)
    if (!ke) { message.warning(`${vc.ho} ${vc.ten} đã ở bậc cuối - không nâng bậc trước thời hạn`); return }
    setChiTiet((ds) => [...ds, {
      vienChucId: vc.id, chucDanhCuId: hs.chucDanhId, bacCu: hs.bac, heSoCu: hs.heSo,
      chucDanhMoiId: hs.chucDanhId, bacMoi: ke.bac, heSoMoi: ke.heSo,
      ngayHieuLucCu: hs.ngayHieuLuc, ngayDenHanCu: hs.ngayNangLuongTiepTheo,
      ngayHieuLuc: '', lyDo: LY_DO, thanhTich: { hinhThuc: '' },
      ...(vuotKyTruoc.has(vc.id) ? { vuotChiTieuKyTruoc: true } : {}),
    }])
  }
  const sua = (vcId: string, patch: Partial<ChiTietDeXuat>) => setChiTiet((ds) => ds.map((c) => {
    if (c.vienChucId !== vcId) return c
    const moi = { ...c, ...patch }
    // Số tháng đổi → tính lại mốc hưởng mới từ ngày đến hạn
    if (moi.ngayDenHanCu && moi.soThangTruocHan) moi.ngayHieuLuc = mocMoiTruocHan(moi.ngayDenHanCu, moi.soThangTruocHan)
    return moi
  }))
  const suaThanhTich = (vcId: string, patch: Partial<NonNullable<ChiTietDeXuat['thanhTich']>>) => {
    const c = chiTiet.find((x) => x.vienChucId === vcId)
    sua(vcId, { thanhTich: { hinhThuc: '', ...c?.thanhTich, ...patch } })
  }
  // Mỗi người một thành tích cao nhất; số tháng theo bảng cấp độ, không nhập tay
  const chonMuc = (vcId: string, mucId: string) => {
    const m = mucs.find((x) => x.id === mucId)
    const c = chiTiet.find((x) => x.vienChucId === vcId)
    if (m) sua(vcId, { thanhTich: { ...c?.thanhTich, mucId: m.id, hinhThuc: m.ten }, soThangTruocHan: m.soThang })
  }
  const suaTapThe = (vcId: string, patch: Partial<ThanhTichTapThe>) => {
    const c = chiTiet.find((x) => x.vienChucId === vcId)
    sua(vcId, { tapThe: { ...c?.tapThe, ...patch } })
  }

  const kiemTra = (c: ChiTietDeXuat) => {
    const vc = vcTheoId.get(c.vienChucId)
    const hs = vc ? heSoDangHuong(vc, heSoLuongs) : undefined
    const bang = bangCua(c.chucDanhCuId)
    return kiemTraDong(c, nam, {
      cd: cdTheoId.get(c.chucDanhCuId), hs, bacCuoi: bang.length ? bang[bang.length - 1].bac : undefined,
      tenNguoi: vc ? `${vc.ho} ${vc.ten}` : c.vienChucId, vc, mucs, luongs: heSoLuongs.filter((h) => h.vienChucId === c.vienChucId),
    })
  }

  // Bước 2 - trường chỉnh thứ tự: từ lúc này phần mềm thôi tự xếp
  const chinhTay = () => setHoSo((h) => (h.thuTuTay ? h : { ...h, thuTuTay: true }))
  const doiCho = (i: number, huong: -1 | 1) => { chinhTay(); setChiTiet((ds) => {
    const j = i + huong
    if (j < 0 || j >= ds.length) return ds
    const moi = [...ds]; [moi[i], moi[j]] = [moi[j], moi[i]]
    return moi
  }) }
  const chuyenDen = (vcId: string, viTri: number) => { chinhTay(); setChiTiet((ds) => {
    const c = ds.find((x) => x.vienChucId === vcId)
    if (!c) return ds
    const moi = ds.filter((x) => x.vienChucId !== vcId)
    moi.splice(Math.min(Math.max(viTri, 1), ds.length) - 1, 0, c)
    return moi
  }) }
  // Thứ tự ưu tiên theo Quy định (Điều 4) - tính liên tục để trường đối chiếu với thứ tự đang xếp
  const thuTuQd = useMemo(() => xepTheoQuyDinh(chiTiet, vcTheoId, heSoLuongs), [chiTiet, vcTheoId, heSoLuongs])
  const hangQd = useMemo(() => new Map(thuTuQd.map((x, i) => [x.ct.vienChucId, { hang: i + 1, lyDo: x.lyDo }])), [thuTuQd])
  const khacThuTu = chiTiet.some((c, i) => hangQd.get(c.vienChucId)?.hang !== i + 1)
  // Bước 1 - chọn thành tích: phần mềm tự xếp theo thứ tự ưu tiên; đủ thành tích mọi người thì trường mới chỉnh thứ tự
  const chuaChon = chiTiet.filter((c) => !c.soThangTruocHan).length
  const duocChinh = chuaChon === 0 && chiTiet.length > 1
  useEffect(() => {
    if (khacThuTu && !hoSo.thuTuTay) setChiTiet(thuTuQd.map((x) => x.ct))
  }, [khacThuTu, hoSo.thuTuTay, thuTuQd])
  const canBoQl = chiTiet.filter((c) => laLanhDaoQuanLy(vcTheoId.get(c.vienChucId)))
  const hieuTruong = useMemo(() => {
    const v = vienChucs.find((x) => x.donViId === donViId && x.chucVu === 'HT' && duocTinhSoLieu(x))
    return v ? `${v.ho} ${v.ten}` : undefined
  }, [vienChucs, donViId])
  const inDanhSach = () => {
    if (!chiTiet.length) { message.warning('Chưa có người trong danh sách'); return }
    const thieu = chiTiet.filter((c) => !c.thanhTich?.hinhThuc?.trim() || !c.soThangTruocHan)
    if (thieu.length) message.warning(`${thieu.length} người chưa ghi thành tích / số tháng - cột tương ứng trên bản in sẽ để trống`)
    xuatExcelDanhSachTruong({ tenTruong: donVi?.ten ?? '', nam, chiTiet, toiDa, soNguoiTraLuong: dsTraLuong.length, vienChucs: vcTheoId, chucDanhs: cdTheoId, hieuTruong })
  }
  const tenNguoi = (c: ChiTietDeXuat) => { const vc = vcTheoId.get(c.vienChucId); return vc ? `${vc.ho} ${vc.ten}` : c.vienChucId }
  const viTriCua = new Map(chiTiet.map((c, i) => [c.vienChucId, i]))
  const taoCot = (vuot: boolean): ColumnsType<ChiTietDeXuat> => [
    {
      title: <Tooltip title="Phần mềm xếp sẵn theo thứ tự ưu tiên; trường nhập số hoặc dùng mũi tên để chỉnh, kể cả giữa hai danh sách">Thứ tự trường đề xuất</Tooltip>, key: 'tt0', width: 128, fixed: 'left', align: 'center',
      render: (_, c) => {
        const i = viTriCua.get(c.vienChucId) ?? 0
        if (!duocChinh) return <Tooltip title={chuaChon ? 'Chọn thành tích cho mọi người xong mới chỉnh thứ tự' : ''}>{i + 1}</Tooltip>
        return (
          <Space size={2}>
            <InputNumber key={i} size="small" min={1} max={chiTiet.length} precision={0} defaultValue={i + 1} controls={false} style={{ width: 42 }}
              onBlur={(e) => { const n = Number(e.target.value); if (n && n !== i + 1) chuyenDen(c.vienChucId, n) }}
              onPressEnter={(e) => (e.target as HTMLInputElement).blur()} />
            <Button size="small" type="text" icon={<ArrowUpOutlined />} disabled={i === 0} onClick={() => doiCho(i, -1)} />
            <Button size="small" type="text" icon={<ArrowDownOutlined />} disabled={i === chiTiet.length - 1} onClick={() => doiCho(i, 1)} />
          </Space>
        )
      },
    },
    {
      title: 'Họ và tên', key: 'ten', width: 200, fixed: 'left',
      render: (_, c) => {
        const vc = vcTheoId.get(c.vienChucId)
        return (
          <div style={{ lineHeight: 1.45 }}>
            <b>{tenNguoi(c)}</b>
            {vc?.chucVu && <div><Text type="secondary" style={{ fontSize: 13 }}>{CHUC_VU_LABELS[vc.chucVu] ?? vc.chucVu}</Text></div>}
          </div>
        )
      },
    },
    {
      title: <Tooltip title="Xếp theo Điều 4: 12 → 9 → 6 tháng; cùng cấp độ: nhiều thành tích hơn, kỳ trước vượt chỉ tiêu, chưa nâng trước thời hạn, tuổi cao, thâm niên, chức vụ thấp, nữ">Ưu tiên theo Quy định (gợi ý thứ tự)</Tooltip>, key: 'qd0', width: 130, align: 'center',
      render: (_, c) => {
        const q = hangQd.get(c.vienChucId)
        const khac = q?.hang !== (viTriCua.get(c.vienChucId) ?? 0) + 1
        return <div style={{ lineHeight: 1.4 }}><Text strong type={khac ? 'warning' : undefined}>{q?.hang}</Text>{q?.lyDo && <div><Text type="secondary" style={{ fontSize: 12 }}>hơn người sau: {q.lyDo}</Text></div>}</div>
      },
    },
    {
      title: <Tooltip title="Lần nâng bậc gần nhất là nâng trước thời hạn thì không được xét lần nữa (TT 03/2021), kể cả đã xếp lại lương, đổi hạng. 02 năm gần nhất dùng cho tóm tắt trong biên bản (Điều 10); năm thứ ba để xác định bậc đang hưởng có do nâng trước thời hạn không.">Soát các đợt gần nhất<div style={{ fontWeight: 400, fontSize: 12 }}>02 năm cho biên bản, năm thứ ba để xác định bậc đang hưởng</div></Tooltip>, key: 'soat', width: 200,
      render: (_, c) => { const vc = vcTheoId.get(c.vienChucId); return <SoatTruocHan vc={vc} hs={vc ? heSoDangHuong(vc, heSoLuongs) : undefined} nam={nam} coDuLieu={coDuLieu} luongs={heSoLuongs} maNgach={cdTheoId.get(c.chucDanhCuId)?.ma} /> },
    },
    {
      title: 'Hiện tại', key: 'cu', width: 170,
      render: (_, c) => {
        const cd = cdTheoId.get(c.chucDanhCuId)
        return <div style={{ lineHeight: 1.45 }}><Text strong>{cd?.ma}</Text> <Text type="secondary">({cd?.bangLuong})</Text><br />Bậc {c.bacCu} - {Number(c.heSoCu).toFixed(2)}<br /><Text type="secondary" style={{ fontSize: 13 }}>từ {formatDate(c.ngayHieuLucCu ?? '')}</Text></div>
      },
    },
    { title: 'Đến hạn nâng bậc', key: 'dh', width: 110, align: 'center', render: (_, c) => formatDate(c.ngayDenHanCu ?? '') || <Text type="warning">Chưa có</Text> },
    {
      title: 'Thành tích cao nhất', key: 'tt', width: 320,
      render: (_, c) => (
        <Space orientation="vertical" size={4} style={{ width: '100%' }}>
          <Select
            className="chon-thanh-tich"
            style={{ width: '100%' }} placeholder="Chọn một thành tích cao nhất" popupMatchSelectWidth={560} listHeight={420}
            value={mucs.some((m) => m.id === c.thanhTich?.mucId) ? c.thanhTich?.mucId : undefined}
            onChange={(v: string) => chonMuc(c.vienChucId, v)}
            options={[12, 9, 6].concat([...new Set(mucs.map((m) => m.soThang))].filter((n) => ![12, 9, 6].includes(n)))
              .map((n) => ({ label: `Nâng trước ${n} tháng`, options: mucs.filter((m) => m.soThang === n).map((m) => ({ value: m.id, label: m.ten, title: m.ten })) }))
              .filter((g) => g.options.length)}
            optionRender={(o) => <div style={{ whiteSpace: 'normal', lineHeight: 1.45 }}>{o.label}</div>}
            labelRender={(o) => <span title={String(o.label ?? '')}>{o.label}</span>}
          />
          {c.thanhTich?.hinhThuc && !mucs.some((m) => m.id === c.thanhTich?.mucId) && <Text type="danger" style={{ fontSize: 12.5 }}>Đã ghi "{c.thanhTich.hinhThuc}" - chọn lại theo bảng cấp độ</Text>}
          {c.thanhTich?.mucId && <Text type="secondary" style={{ fontSize: 12.5, display: 'block', lineHeight: 1.4 }}>{c.thanhTich.hinhThuc}</Text>}
          <Input size="small" value={c.thanhTich?.noiDung} onChange={(e) => suaThanhTich(c.vienChucId, { noiDung: e.target.value })} placeholder="Năm học đạt (VD 2024-2025, 2025-2026)" />
        </Space>
      ),
    },
    {
      title: 'Quyết định công nhận', key: 'qd', width: 190,
      render: (_, c) => (
        <Space orientation="vertical" size={4} style={{ width: '100%' }}>
          <Input.TextArea size="small" autoSize={{ minRows: 1, maxRows: 3 }} value={c.thanhTich?.soQd} onChange={(e) => suaThanhTich(c.vienChucId, { soQd: e.target.value })} placeholder="Số QĐ (nhiều QĐ ngăn bằng ;)" />
          <DatePicker size="small" format="DD/MM/YYYY" value={c.thanhTich?.ngayQd ? dayjs(c.thanhTich.ngayQd) : null} onChange={(d) => suaThanhTich(c.vienChucId, { ngayQd: d ? d.format('YYYY-MM-DD') : undefined })} placeholder="Ngày QĐ gần nhất" style={{ width: '100%' }} />
        </Space>
      ),
    },
    {
      title: <Tooltip title="Thành tích ngoài thành tích cao nhất - tiêu chí ưu tiên 'nhiều thành tích hơn' khi cùng cấp độ">Thành tích khác</Tooltip>, key: 'khac', width: 190,
      render: (_, c) => (
        <Space orientation="vertical" size={4} style={{ width: '100%' }}>
          <InputNumber key={c.thanhTich?.soKhac ?? 'trong'} size="small" min={0} max={30} precision={0} controls={false} defaultValue={c.thanhTich?.soKhac} onBlur={(e) => { const n = e.target.value === '' ? undefined : Math.min(30, Math.max(0, Math.round(Number(e.target.value)))); if (n !== c.thanhTich?.soKhac && !Number.isNaN(n)) suaThanhTich(c.vienChucId, { soKhac: n }) }} onPressEnter={(e) => (e.target as HTMLInputElement).blur()} placeholder="Số lượng" style={{ width: '100%' }} />
          <Input.TextArea size="small" autoSize={{ minRows: 1, maxRows: 3 }} value={c.thanhTich?.khac} onChange={(e) => suaThanhTich(c.vienChucId, { khac: e.target.value || undefined })} placeholder="Liệt kê" />
          <Checkbox checked={!!c.vuotChiTieuKyTruoc} onChange={(e) => sua(c.vienChucId, { vuotChiTieuKyTruoc: e.target.checked || undefined })}><span style={{ fontSize: 12.5 }}>Kỳ trước vượt chỉ tiêu</span></Checkbox>
        </Space>
      ),
    },
    { title: 'Nâng trước', key: 'st', width: 85, align: 'center', render: (_, c) => (c.soThangTruocHan ? <b>{c.soThangTruocHan} tháng</b> : '-') },
    {
      title: 'Đề nghị', key: 'moi', width: 140,
      render: (_, c) => <div style={{ lineHeight: 1.45 }}><b>Bậc {c.bacMoi} - {Number(c.heSoMoi).toFixed(2)}</b><br /><Text type="secondary" style={{ fontSize: 13 }}>hưởng từ</Text> <b>{c.ngayHieuLuc ? formatDate(c.ngayHieuLuc) : '-'}</b></div>,
    },
    { title: 'Minh chứng thành tích', key: 'mc', width: 190, render: (_, c) => <MinhChungField compact taiLenBoi={nguoiTaiLen} value={c.minhChung} onChange={(v) => sua(c.vienChucId, { minhChung: v })} /> },
    {
      title: 'Kiểm tra', key: 'kt', width: 230,
      render: (_, c) => {
        const k = kiemTra(c)
        if (!k.loi.length && !k.canhBao.length) return <Tag color="success" style={{ marginInlineEnd: 0 }}>Đủ điều kiện trình</Tag>
        return (
          <Space orientation="vertical" size={2}>
            {k.loi.map((l) => <Text key={l} type="danger" style={{ fontSize: 12.5 }}>• {l}</Text>)}
            {k.canhBao.map((l) => <Text key={l} type={l.startsWith('BÁO ĐỘNG') ? 'danger' : 'warning'} strong={l.startsWith('BÁO ĐỘNG')} style={{ fontSize: 12.5 }}>• {l}</Text>)}
            {idBaoDong.has(c.vienChucId) && (
              <Input.TextArea size="small" status={c.lyDoLienTiep?.trim() ? undefined : 'error'} autoSize={{ minRows: 2, maxRows: 4 }} value={c.lyDoLienTiep}
                onChange={(e) => sua(c.vienChucId, { lyDoLienTiep: e.target.value || undefined })}
                placeholder="Lý do vẫn đề nghị (VD: đã có QĐ nâng bậc thường xuyên số..., ngày... chưa nhập phần mềm)" />
            )}
          </Space>
        )
      },
    },
    ...(vuot ? [{
      title: 'Ghi chú vượt chỉ tiêu', key: 'gcv', width: 200,
      render: (_: unknown, c: ChiTietDeXuat) => (
        <div>
          <Tag color="orange" style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>{ghiChuVuotTyLe((viTriCua.get(c.vienChucId) ?? 0) + 1, toiDa)}</Tag>
          <Input.TextArea size="small" style={{ marginTop: 4 }} autoSize={{ minRows: 1, maxRows: 4 }} value={c.ghiChuVuot} onChange={(e) => sua(c.vienChucId, { ghiChuVuot: e.target.value || undefined })} placeholder="VD: đề nghị xét từ chỉ tiêu giao thêm" />
        </div>
      ),
    }] : []),
    { title: 'Ghi chú (in trong danh sách)', key: 'gc', width: 180, render: (_, c) => <Input.TextArea size="small" autoSize={{ minRows: 1, maxRows: 3 }} value={c.ghiChu} onChange={(e) => sua(c.vienChucId, { ghiChu: e.target.value || undefined })} placeholder="VD: GV giỏi cấp trường 2 năm" /> },
    { title: '', key: 'xoa', width: 50, align: 'center', render: (_, c) => <Button type="text" danger icon={<DeleteOutlined />} onClick={() => setChiTiet((ds) => ds.filter((x) => x.vienChucId !== c.vienChucId))} /> },
  ]

  const trungHoSo = useMemo(() => deXuats.find((d) => d.loai === 'NANG_TRUOC_HAN' && d.id !== editId && d.donViId === donViId && d.namXet === nam && d.trangThai !== 'TU_CHOI'), [deXuats, editId, donViId, nam])

  const luu = async (trinh: boolean) => {
    if (!currentUser || !donViId) { message.error('Chọn đơn vị'); return }
    await lamMoiNgay()
    const loi: string[] = []
    if (trungHoSo) loi.push(`Đơn vị đã có hồ sơ nâng lương trước thời hạn năm ${nam} (${trungHoSo.ma}) - mỗi đơn vị một hồ sơ mỗi năm`)
    if (!chiTiet.length) loi.push('Chưa có người đề nghị')
    if (trinh) {
      if (!hoSo.toTrinh?.length) loi.push('Chưa đính kèm Tờ trình của đơn vị')
      if (!hoSo.bienBan?.length) loi.push('Chưa đính kèm Biên bản họp Hội đồng xét nâng lương trước thời hạn')
      for (const c of chiTiet) for (const l of kiemTra(c).loi) loi.push(`${tenNguoi(c)}: ${l}`)
      if (hoSo.soKhongThanhTich == null) loi.push('Chưa nhập số viên chức trong kỳ xét không có thành tích (nhập 0 nếu không có)')
      else if (kyXet.daNang + hoSo.soKhongThanhTich > kyXet.tong) loi.push(`Số đã nâng trước thời hạn trong kỳ (${kyXet.daNang}) và số không có thành tích (${hoSo.soKhongThanhTich}) vượt tổng số trong kỳ xét (${kyXet.tong})`)
      if (khacThuTu && !hoSo.lyDoThuTu?.trim()) loi.push('Thứ tự đề xuất khác thứ tự ưu tiên theo Quy định - ghi lý do, hoặc bấm "Xếp lại theo thứ tự ưu tiên"')
    }
    if (loi.length) {
      modal.warning({ title: trinh ? 'Chưa trình được hồ sơ' : 'Chưa lưu được hồ sơ', content: <ul style={{ paddingLeft: 18, margin: 0 }}>{loi.slice(0, 12).map((l) => <li key={l}>{l}</li>)}{loi.length > 12 && <li>và {loi.length - 12} lỗi khác</li>}</ul> })
      return
    }
    const thucHien = () => {
      setDangLuu(true)
      try {
        const noiDung = {
          tieuDe: `Nâng bậc lương trước thời hạn năm ${nam} - ${donVi?.ten ?? ''}`,
          donViId, loai: 'NANG_TRUOC_HAN' as const, chiTiet: chiTiet.map((c) => ({ ...c, boSungChiTieu: undefined, thuTuQuyChe: hangQd.get(c.vienChucId)?.hang })), minhChung: khac, namXet: nam,
          hoSoTruocHan: { ...hoSo, lyDoThuTu: khacThuTu ? hoSo.lyDoThuTu : undefined, soNguoiTraLuong: dsTraLuong.length, soTrongKyXet: kyXet.tong, soDaNangTthTrongKy: kyXet.daNang }, ghiChuDeXuat: ghiChu || undefined,
        }
        let id = editId
        if (editId && dxSua) updateDeXuat(editId, noiDung)
        else id = addDeXuat({ ...noiDung, trangThai: 'NHAP', buocHienTai: 1, nguoiDeXuatId: currentUser.id, ngayDeXuat: dayjs().format('YYYY-MM-DD') }).id
        if (trinh) {
          submitDeXuat(id!, currentUser.id, currentUser.fullName)
          message.success('Đã trình hồ sơ lên Thủ trưởng đơn vị')
        } else message.success('Đã lưu bản nháp')
        navigate(`/nang-truoc-han/${id}`)
      } finally { setDangLuu(false) }
    }
    // Vượt tỷ lệ: chỉ cảnh báo, vẫn cho trình (Phòng VHXH xem xét)
    if (trinh && chiTiet.length > toiDa) {
      modal.confirm({
        title: `Số người đề nghị (${chiTiet.length}) vượt chỉ tiêu ${toiDa} suất`,
        content: `Danh sách trả lương ${dsTraLuong.length} người - cứ 10 người 1 suất (TT 08/2013). Vẫn trình để Phòng VHXH xem xét?`,
        okText: 'Vẫn trình', cancelText: 'Xem lại', onOk: thucHien,
      })
    } else thucHien()
  }

  if (editId && !dxSua) return <Result status="404" title="Không tìm thấy hồ sơ" extra={<Button onClick={() => navigate('/ho-so-nang-luong?loai=NANG_TRUOC_HAN')}>Quay lại</Button>} />
  if (!duocSua) return <Result status="warning" title="Hồ sơ này không sửa được" subTitle="Chỉ sửa được hồ sơ Bản nháp, bị Yêu cầu bổ sung hoặc bị Từ chối của trường mình." extra={<Button onClick={() => navigate(`/nang-truoc-han/${editId}`)}>Xem hồ sơ</Button>} />

  const { tu, den } = khoangDenHan(nam)
  return (
    <Card>
      <Space style={{ marginBottom: 12 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(editId ? `/nang-truoc-han/${editId}` : '/ho-so-nang-luong?loai=NANG_TRUOC_HAN')}>Quay lại</Button>
      </Space>
      <Title level={4} style={{ marginBottom: 0 }}>{editId ? 'Sửa hồ sơ' : 'Lập hồ sơ'} nâng bậc lương trước thời hạn</Title>
      {dxSua && <ThongBaoTraLai dx={dxSua} style={{ margin: '8px 0' }} />}
      <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
        Do lập thành tích xuất sắc trong thực hiện nhiệm vụ - Thông tư 08/2013/TT-BNV, Thông tư 03/2021/TT-BNV; Quy định kèm Quyết định 1720/QĐ-UBND ngày 25/11/2025 của UBND phường, được sửa đổi, bổ sung bởi Quyết định 3112/QĐ-UBND ngày 22/12/2026.
      </Text>

      <Row gutter={16}>
        <Col xs={24} lg={10}>
          <Card size="small" title="Thông tin hồ sơ" style={{ marginBottom: 16 }}>
            <Space orientation="vertical" style={{ width: '100%' }}>
              <Space wrap>
                <Text>Năm xét:</Text>
                <Select value={nam} onChange={setNam} style={{ width: 110 }} options={[-1, 0, 1].map((x) => dayjs().year() + x).map((n) => ({ value: n, label: n }))} />
                {!scopeDonViId && (
                  <Select placeholder="Chọn đơn vị" value={donViId} onChange={(v) => { setDonViId(v); setChiTiet([]) }} style={{ width: 240 }} showSearch optionFilterProp="label" options={truongs.map((d) => ({ value: d.id, label: d.ten }))} />
                )}
                {scopeDonViId && <Text strong>{donVi?.ten}</Text>}
              </Space>
              {trungHoSo && <Alert type="error" showIcon title={`Đơn vị đã có hồ sơ năm ${nam}: ${trungHoSo.ma}`} />}
              <Alert
                type={chiTiet.length > toiDa ? 'warning' : 'info'}
                showIcon
                title={`Danh sách trả lương: ${dsTraLuong.length} người → tối đa ${toiDa} suất; đang đề nghị ${chiTiet.length} người`}
                description="Không quá 10% danh sách trả lương; phần dư dưới 10 người không tính."
              />
              {donViId && (
                <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, padding: '8px 12px', lineHeight: 1.9 }}>
                  <Tooltip title={`Người trong danh sách trả lương, chưa ở bậc cuối, đến hạn nâng bậc thường xuyên từ sau ${formatDate(khoangDenHan(nam).tu)} đến hết ${formatDate(khoangDenHan(nam).den)} - phần mềm tự đếm`}>
                    <Text strong>Tổng số viên chức nằm trong kỳ xét nâng lương trước thời hạn: {kyXet.tong} người</Text>
                  </Tooltip>
                  <div style={{ paddingLeft: 12 }}>
                    <div>Trong đó:</div>
                    <div>
                      <Tooltip title="Bậc đang hưởng do nâng trước thời hạn (kể cả đã xếp lại lương sau đó) - không nâng hai lần liên tiếp; phần mềm tự đếm">
                        - Đã được nâng lương trước thời hạn trong kỳ: <b>{kyXet.daNang}</b> người
                      </Tooltip>
                      {kyXet.daNang > 0 && <Text type="secondary" style={{ fontSize: 12.5 }}> ({Object.entries(kyXet.theoNam).sort((a, b) => Number(b[0]) - Number(a[0])).map(([n, s]) => `${n === '0' ? 'bản lương ghi nâng trước hạn' : `năm ${n}`}: ${s}`).join('; ')})</Text>}
                    </div>
                    <div>
                      - Không có thành tích <Text type="danger">*</Text>:{' '}
                      <InputNumber key={hoSo.soKhongThanhTich ?? 'trong'} size="small" min={0} max={999} precision={0} controls={false} style={{ width: 64 }} placeholder="Nhập"
                        defaultValue={hoSo.soKhongThanhTich}
                        onBlur={(e) => { const v = e.target.value.trim(); const n = v === '' ? undefined : Math.max(0, Math.round(Number(v))); if (!Number.isNaN(n)) setHoSo((h) => ({ ...h, soKhongThanhTich: n })) }}
                        onPressEnter={(e) => (e.target as HTMLInputElement).blur()} /> người
                    </div>
                    <div><Text type="secondary">- Đang đề nghị trong hồ sơ: {chiTiet.length} người</Text></div>
                  </div>
                  {hoSo.soKhongThanhTich != null && kyXet.daNang + hoSo.soKhongThanhTich > kyXet.tong && <Text type="danger" style={{ fontSize: 12.5 }}>Số đã nâng và số không có thành tích vượt tổng số trong kỳ xét</Text>}
                </div>
              )}
              <Input.TextArea rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="Ghi chú hồ sơ (nếu có)" />
            </Space>
          </Card>
        </Col>
        <Col xs={24} lg={14}>
          <Card size="small" title="Hồ sơ chung" style={{ marginBottom: 16 }}>
            <Row gutter={[16, 12]}>
              <Col xs={24} md={12}><Text strong>Tờ trình của đơn vị <Text type="danger">*</Text></Text><MinhChungField taiLenBoi={nguoiTaiLen} value={hoSo.toTrinh} onChange={(v) => setHoSo({ ...hoSo, toTrinh: v })} /></Col>
              <Col xs={24} md={12}><Text strong>Biên bản họp xét của đơn vị <Text type="danger">*</Text></Text><MinhChungField taiLenBoi={nguoiTaiLen} value={hoSo.bienBan} onChange={(v) => setHoSo({ ...hoSo, bienBan: v })} /></Col>
              <Col xs={24} md={12}><Text strong>Quy chế nâng lương trước thời hạn của đơn vị</Text><MinhChungField taiLenBoi={nguoiTaiLen} value={hoSo.quyChe} onChange={(v) => setHoSo({ ...hoSo, quyChe: v })} /></Col>
              <Col xs={24} md={12}><Text strong>Tài liệu khác</Text><MinhChungField taiLenBoi={nguoiTaiLen} value={khac} onChange={setKhac} /></Col>
            </Row>
          </Card>
        </Col>
      </Row>

      {donViId && (
        <Card size="small" title="Kết quả nâng lương trước thời hạn các năm gần nhất của đơn vị (tóm tắt đưa vào biên bản họp xét)" style={{ marginBottom: 16 }}>
          {tomTat.map(({ nam: n, ds }) => (
            <div key={n} style={{ marginBottom: 4 }}>
              <Text strong>Năm {n}: </Text>
              {ds.length
                ? <>{ds.length} người - {ds.map(({ vc, lan }, i) => <span key={vc.id}>{i ? ', ' : ''}<Text type={idBaoDong.has(vc.id) ? 'danger' : 'secondary'}>{`${vc.ho} ${vc.ten} (${lan.soThang ?? '?'} tháng)`}</Text></span>)}</>
                : coDuLieu.has(n) ? <Text type="secondary">không có người đang công tác được nâng</Text> : <Text type="warning">chưa có danh sách trên phần mềm</Text>}
            </div>
          ))}
        </Card>
      )}

      {donViId && (
        <Card size="small" title={`Gợi ý người đủ điều kiện (${goiY.length})`} style={{ marginBottom: 16 }}
          extra={(
            <Select
              showSearch optionFilterProp="label" placeholder="Thêm người khác trong danh sách trả lương" style={{ width: 300 }} value={null}
              onChange={(id: string) => { const vc = vcTheoId.get(id); if (vc) them(vc) }}
              options={dsTraLuong.filter((v) => !daChon.has(v.id)).map((v) => ({ value: v.id, label: `${v.ho} ${v.ten}` }))}
            />
          )}
        >
          <Text type="secondary" style={{ display: 'block', marginBottom: 8, fontSize: 13 }}>
            Chưa ở bậc cuối, đến hạn nâng bậc thường xuyên từ sau {formatDate(tu)} đến hết {formatDate(den)}.
          </Text>
          {goiY.length ? (
            <Space wrap>
              {goiY.map(({ vc, hs }) => (
                <Button key={vc.id} size="small" icon={<PlusOutlined />} onClick={() => them(vc)}>
                  {vc.ho} {vc.ten} <Text type="secondary" style={{ fontSize: 12 }}>· đến hạn {formatDate(hs!.ngayNangLuongTiepTheo)}</Text>
                </Button>
              ))}
            </Space>
          ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có người trong diện xét" />}
          {baoDong.length > 0 && (
            <Alert type="error" showIcon style={{ marginTop: 12 }}
              title={`Báo động (${baoDong.length}): lần nâng bậc gần nhất là nâng trước thời hạn - không nâng hai lần liên tiếp (TT 03/2021)`}
              description={(
                <>
                  <Text type="secondary" style={{ display: 'block', marginBottom: 8, fontSize: 13 }}>
                    Kể cả trường hợp đã xếp lại lương sau lần nâng đó. Chỉ chọn khi đơn vị xác định đủ điều kiện và phải ghi lý do giải trình ở cột Kiểm tra (VD đã có quyết định nâng bậc thường xuyên chưa nhập phần mềm) mới trình được; phiếu vẫn hiện báo động để Hiệu trưởng, Phòng VHXH xem xét.
                  </Text>
                  <Space wrap>
                    {baoDong.map(({ vc, hs, lan }) => (
                      <Button key={vc.id} size="small" danger icon={<PlusOutlined />} onClick={() => them(vc)}>
                        {vc.ho} {vc.ten} <Text type="secondary" style={{ fontSize: 12 }}>· {lan === 'BAN_LUONG' ? 'bậc hiện hưởng do nâng trước hạn' : `nâng trước hạn năm ${lan.nam}${lan.ngayHuong ? ` (hưởng ${formatDate(lan.ngayHuong)}${lan.bacMoi ? `, bậc ${lan.bacMoi}` : ''})` : ''}`} · đến hạn {formatDate(hs!.ngayNangLuongTiepTheo)}</Text>
                      </Button>
                    ))}
                  </Space>
                </>
              )}
            />
          )}
        </Card>
      )}

      {chiTiet.length > 1 && (
        <Alert style={{ marginBottom: 12 }} type={khacThuTu ? 'warning' : chuaChon ? 'info' : 'success'} showIcon
          title={chuaChon
            ? `Bước 1. Chọn thành tích (còn ${chuaChon} người) - phần mềm tự xếp theo thứ tự ưu tiên của Quy định`
            : khacThuTu ? 'Bước 2. Trường đã chỉnh, thứ tự đang khác thứ tự ưu tiên theo Quy định (Điều 4)'
              : 'Bước 2. Đã xếp đúng thứ tự ưu tiên theo Quy định (Điều 4); trường chỉnh lại ở cột đầu nếu cần'}
          description={khacThuTu && hoSo.thuTuTay ? <Input.TextArea style={{ marginTop: 6 }} autoSize={{ minRows: 1, maxRows: 4 }} value={hoSo.lyDoThuTu} onChange={(e) => setHoSo({ ...hoSo, lyDoThuTu: e.target.value || undefined })} placeholder="Lý do trường xếp khác thứ tự ưu tiên (bắt buộc khi trình)" /> : undefined}
          action={hoSo.thuTuTay ? <Button size="small" icon={<OrderedListOutlined />} onClick={() => setHoSo({ ...hoSo, thuTuTay: undefined, lyDoThuTu: undefined })}>Xếp lại theo thứ tự ưu tiên</Button> : undefined}
        />
      )}

      <Title level={5} style={{ marginTop: 0 }}>A. Danh sách đề nghị trong chỉ tiêu ({Math.min(chiTiet.length, toiDa)}/{toiDa})</Title>
      <Table<ChiTietDeXuat>
        {...BANG_CHUAN}
        rowKey="vienChucId"
        dataSource={chiTiet.slice(0, toiDa)}
        columns={taoCot(false)}
        pagination={false}
        locale={{ emptyText: toiDa ? 'Chọn người từ danh sách gợi ý phía trên' : 'Đơn vị dưới 10 người trả lương: chưa có suất, đề nghị xét từ chỉ tiêu giao thêm' }}
      />

      {chiTiet.length > toiDa && (
        <>
          <Title level={5} style={{ marginTop: 16 }}>B. Đủ điều kiện nhưng vượt chỉ tiêu, xếp theo thứ tự trường đề xuất ({chiTiet.length - toiDa} người)</Title>
          <Table<ChiTietDeXuat>
            {...BANG_CHUAN}
            rowKey="vienChucId"
            dataSource={chiTiet.slice(toiDa)}
            columns={taoCot(true)}
            pagination={false}
          />
        </>
      )}

      {canBoQl.length > 0 && (
        <Card size="small" title="Thành tích tập thể (cán bộ quản lý)" style={{ marginTop: 16 }}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 8, fontSize: 13 }}>
            Trong 02 năm giữ bậc lương hiện hưởng: ít nhất 01 năm Tập thể lao động xuất sắc trở lên, năm còn lại Tập thể lao động tiên tiến trở lên; không để xảy ra vi phạm trong lĩnh vực quản lý; tổ chức đảng hoàn thành tốt nhiệm vụ trở lên.
          </Text>
          {canBoQl.map((c, k) => {
            const t = c.tapThe ?? {}
            const dat = (patch: Partial<ThanhTichTapThe>) => suaTapThe(c.vienChucId, patch)
            const loi = loiTapThe(c.tapThe)
            const dhOpt = (Object.keys(TEN_DANH_HIEU_TAP_THE) as DanhHieuTapThe[]).map((v) => ({ value: v, label: TEN_DANH_HIEU_TAP_THE[v] }))
            return (
              <div key={c.vienChucId} style={{ borderTop: k ? '1px solid #e2e8f0' : undefined, padding: '10px 0' }}>
                <Space wrap style={{ marginBottom: 8 }}>
                  <Text strong>{tenNguoi(c)}</Text>
                  {loi.length ? <Text type="danger" style={{ fontSize: 12.5 }}>{loi.join('; ')}</Text> : <Tag color="success">Đủ điều kiện tập thể</Tag>}
                  {k > 0 && canBoQl[0].tapThe && <Button size="small" onClick={() => dat({ ...canBoQl[0].tapThe })}>Lấy như {tenNguoi(canBoQl[0])}</Button>}
                </Space>
                <Row gutter={[12, 8]}>
                  {([1, 2] as const).map((n) => (
                    <Col xs={24} lg={12} key={n}>
                      <Space.Compact style={{ width: '100%' }}>
                        <Input style={{ width: 150 }} value={n === 1 ? t.namHoc1 : t.namHoc2} onChange={(e) => dat(n === 1 ? { namHoc1: e.target.value } : { namHoc2: e.target.value })} placeholder={`Năm học ${n} (VD ${nam - 3 + n}-${nam - 2 + n})`} />
                        <Select style={{ flex: 1 }} value={n === 1 ? t.danhHieu1 : t.danhHieu2} onChange={(v: DanhHieuTapThe) => dat(n === 1 ? { danhHieu1: v } : { danhHieu2: v })} placeholder="Danh hiệu tập thể" options={dhOpt} />
                      </Space.Compact>
                    </Col>
                  ))}
                  <Col xs={24} lg={12}><Select style={{ width: '100%' }} value={t.toChucDang} onChange={(v: XepLoaiToChucDang) => dat({ toChucDang: v })} placeholder="Xếp loại tổ chức đảng" options={(Object.keys(TEN_XEP_LOAI_DANG) as XepLoaiToChucDang[]).map((v) => ({ value: v, label: TEN_XEP_LOAI_DANG[v] }))} /></Col>
                  <Col xs={24} lg={12}><Checkbox checked={!!t.khongViPham} onChange={(e) => dat({ khongViPham: e.target.checked })}>Không để xảy ra vi phạm trong lĩnh vực quản lý</Checkbox></Col>
                  <Col xs={24} lg={12}><Input value={t.soQd} onChange={(e) => dat({ soQd: e.target.value })} placeholder="Số, ngày các quyết định công nhận tập thể" /></Col>
                  <Col xs={24} lg={12}><MinhChungField compact taiLenBoi={nguoiTaiLen} value={t.minhChung} onChange={(v) => dat({ minhChung: v })} /></Col>
                </Row>
              </div>
            )
          })}
        </Card>
      )}

      <Space style={{ marginTop: 16 }} wrap>
        <Button icon={<FileExcelOutlined />} onClick={inDanhSach}>Xuất danh sách duyệt tại đơn vị (Excel)</Button>
        <Button icon={<SaveOutlined />} loading={dangLuu} onClick={() => luu(false)}>Lưu bản nháp</Button>
        {dxSua && <NutXoaPhieuNhap dx={dxSua} sauKhiXoa={() => navigate('/ho-so-nang-luong?loai=NANG_TRUOC_HAN', { replace: true })} />}
        <Button type="primary" icon={<SendOutlined />} loading={dangLuu} onClick={() => luu(true)}>
          {dxSua && laTraLaiTruong(dxSua) ? 'Lưu và trình lại' : 'Lưu và trình Thủ trưởng đơn vị'}
        </Button>
      </Space>
    </Card>
  )
}
