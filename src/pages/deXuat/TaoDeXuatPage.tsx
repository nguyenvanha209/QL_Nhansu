import { useState, useMemo, useEffect, useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Card, Form, Input, Select, Button, Table, Space, InputNumber, DatePicker, Typography, Divider, Tag, App, Alert, Tooltip, Result, Modal, Row, Col } from 'antd'
import { DeleteOutlined, ArrowLeftOutlined, SendOutlined, WarningOutlined, EditOutlined, PlusOutlined, SyncOutlined, FileExcelOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { ngayDenHanNangLuong } from '@/utils/nangLuong'
import { useDeXuatStore } from '@/store/deXuatStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useLuongStore } from '@/store/luongStore'
import { useAuth } from '@/hooks/useAuth'
import type { ChiTietDeXuat, LoaiDeXuat, KhaiPctnLanDau, DongQuaTrinhPctn, GiaiDoanBhxh } from '@/types/deXuat'
import { LOAI_DE_XUAT_LABELS, LOAI_CAN_MINH_CHUNG, NGHIEP_VU_LOAI, TEN_CHUC_NANG_DE_XUAT, laDongVuotKhung, coDoiLuong, coDoiPhuCap, laHoSoNangLuong, LOAI_HO_SO_NANG_LUONG, LOAI_DE_XUAT_DIEU_CHINH, trangDanhSachCuaLoai, truongSuaDuoc, laTraLaiTruong } from '@/types/deXuat'
import ThongBaoTraLai from '@/components/ThongBaoTraLai'
import NoiDungDieuChinh from '@/components/NoiDungDieuChinh'
import PhuCapDieuChinhField from '@/components/PhuCapDieuChinhField'
import NutXoaPhieuNhap from '@/components/NutXoaPhieuNhap'
import { nhanLuongTheoTien, duocTinhSoLieu } from '@/types/vienChuc'
import type { VienChuc } from '@/types/vienChuc'
import { mocPctnCua } from '@/utils/mocPctn'
import { xuatExcelKiemTraDeXuat } from '@/utils/danhSachKiemTraDeXuat'
import { soSanhTruong } from '@/utils/dinhMuc'
import { soSanhVienChuc, formatDate, soSanhMaChucDanh } from '@/utils/helpers'
import { laDienPhuCapThamNien, nhomCoBan } from '@/utils/nhomViTri'
import MinhChungField from '@/components/MinhChungField'
import { lamMoiNgay } from '@/lib/supabase'
import { chonBanDangHuong } from '@/utils/phuCapDangHuong'
import type { MinhChung } from '@/lib/minhChung'
import { duocLapPhieu, conTruocNghiHuu, ngayHuongHuu, nghiHuuSauMoc, mocDuocXet, batDauKyHienTai, themGhiChuNghiHuu, ghiChuNghiHuu } from '@/utils/nghiHuuTrongKy'
import { goiYQuaTrinh, huongTuMacDinh, ngayDu5Nam, dongCuoi, ghiChuMacDinh, thangTapSuCua, tapSuToiDa, GHI_CHU_DU_5_NAM, cacGiaiDoan, kiemTraGiaiDoan, soThangGiaiDoan, doiChieuTongBhxh } from '@/utils/pctnLanDau'

const { Title, Text } = Typography

// Phiếu nâng bậc (thường xuyên, trước hạn) phải lên bậc cao hơn; điều chỉnh, chuyển ngạch thì không bắt buộc
const LOAI_NANG_BAC: LoaiDeXuat[] = ['NANG_BAC', 'NANG_TRUOC_HAN']

export default function TaoDeXuatPage() {
  const { message, modal } = App.useApp()
  const navigate = useNavigate()
  const { id: editId } = useParams<{ id: string }>()
  // Mở từ hồ sơ viên chức ("Lập phiếu điều chỉnh"): chọn sẵn loại phiếu và người cần điều chỉnh
  const [thamSo] = useSearchParams()
  const loaiTuHoSo = thamSo.get('loai') as LoaiDeXuat | null
  const vcTuHoSo = thamSo.get('vienChucId')
  const daNapTuHoSo = useRef(false)
  const [form] = Form.useForm()
  const { currentUser, scopeDonViId } = useAuth()
  const { addDeXuat, updateDeXuat, submitDeXuat } = useDeXuatStore.getState()
  const dxSua = useDeXuatStore((s) => (editId ? s.deXuats.find((d) => d.id === editId) : undefined))
  const allDonVis = useDanhMucStore((s) => s.donVis)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const allVienChucs = useVienChucStore((s) => s.vienChucs)
  const donVis = useMemo(() => allDonVis.filter((d) => d.active).sort(soSanhTruong), [allDonVis])
  // Người nhận lương theo mức tiền không nâng bậc/hệ số → không đưa vào đề xuất. Người đã nghỉ hưu trong 12 tháng vẫn
  // lập phiếu được cho mốc nâng lương còn trước ngày nghỉ hưu (ra quyết định, truy lĩnh đến hết tháng nghỉ hưu)
  const vienChucs = useMemo(() => allVienChucs.filter((v) => v.active && duocLapPhieu(v) && !nhanLuongTheoTien(v)), [allVienChucs])
  const heSoLuongs = useLuongStore((s) => s.heSoLuongs)
  const bacLuongs = useDanhMucStore((s) => s.bacLuongs)
  const [chiTiet, setChiTiet] = useState<ChiTietDeXuat[]>([])
  const [minhChung, setMinhChung] = useState<MinhChung[]>([])
  const [selectedDonVi, setSelectedDonVi] = useState<string | undefined>(scopeDonViId ?? undefined)
  const loaiBanDau: LoaiDeXuat = loaiTuHoSo && loaiTuHoSo in LOAI_DE_XUAT_LABELS ? loaiTuHoSo : 'DIEU_CHINH'
  const [loaiDeXuat, setLoaiDeXuat] = useState<LoaiDeXuat>(loaiBanDau)
  const laPctn = loaiDeXuat === 'PHU_CAP_THAM_NIEN'
  // Xếp phụ cấp thâm niên lần đầu: kế toán khai thời gian đóng BHXH, thời gian không tính; hệ thống tính mức hưởng
  const laLanDau = loaiDeXuat === 'PCTN_LAN_DAU'
  const [dangKhai, setDangKhai] = useState<number | null>(null)
  const phuCapVienChucs = useLuongStore((s) => s.phuCapVienChucs)
  const loaiPhuCaps = useDanhMucStore((s) => s.loaiPhuCaps)
  const loaiPctn = loaiPhuCaps.find((p) => p.ma === 'PC_THAM_NIEN')
  const loaiTnvk = loaiPhuCaps.find((p) => p.ma === 'PC_THAM_NIEN_VK')
  // Mốc tăng PCTN hằng năm: một mốc duy nhất ở dòng PC thâm niên đang hưởng
  const mocPctn = (vcId: string) => mocPctnCua(vcId, phuCapVienChucs, loaiPhuCaps)
  const nguoiTaiLen = currentUser?.fullName ?? ''
  // Bản PC thâm niên vượt khung đang hưởng (nếu có) - căn cứ % cũ và ngày đến hạn xét +1%
  const banTnvk = (vcId: string) => (loaiTnvk
    ? chonBanDangHuong(phuCapVienChucs.filter((p) => p.vienChucId === vcId && p.isActive && p.loaiPhuCapId === loaiTnvk.id))
    : undefined)

  // ── Sửa phiếu: chỉ bản nháp hoặc phiếu bị yêu cầu bổ sung ──
  const duocSua = !editId || (!!dxSua && truongSuaDuoc(dxSua)
    && (!scopeDonViId || dxSua.donViId === scopeDonViId))
  useEffect(() => {
    if (!dxSua) return
    form.setFieldsValue({ tieuDe: dxSua.tieuDe, donViId: dxSua.donViId, loai: dxSua.loai, ghiChu: dxSua.ghiChuDeXuat })
    setSelectedDonVi(dxSua.donViId)
    setLoaiDeXuat(dxSua.loai)
    setChiTiet(dxSua.chiTiet)
    setMinhChung(dxSua.minhChung ?? [])
  }, [dxSua?.id])

  useEffect(() => {
    if (editId || !loaiTuHoSo || !(loaiTuHoSo in LOAI_DE_XUAT_LABELS)) return
    form.setFieldValue('loai', loaiTuHoSo)
    setLoaiDeXuat(loaiTuHoSo)
    const dv = allVienChucs.find((v) => v.id === vcTuHoSo)?.donViId
    if (dv && !scopeDonViId) { form.setFieldValue('donViId', dv); setSelectedDonVi(dv) }
  }, [])

  // ── Bảng lương theo ngạch ──
  const bangCua = (chucDanhId: string) => bacLuongs.filter((b) => b.chucDanhId === chucDanhId).sort((a, b) => a.bac - b.bac)
  const cdCua = (chucDanhId: string) => chucDanhs.find((c) => c.id === chucDanhId)
  const thoiGianNangBac = (chucDanhId: string, bac: number) => {
    const bang = bangCua(chucDanhId)
    return (bang.find((b) => b.bac === bac) ?? bang[0])?.thoiGianNangLuong ?? (/^[BC]/.test(cdCua(chucDanhId)?.bangLuong ?? '') ? 2 : 3)
  }
  const chucDanhOptions = useMemo(() => chucDanhs.filter((c) => c.active).sort(soSanhMaChucDanh)
    .map((c) => ({ value: c.id, label: `${c.ma} - ${c.ten} (${c.bangLuong})` })), [chucDanhs])

  // Phiếu PCTN chỉ áp dụng cho CBQL và giáo viên (nhân viên không hưởng phụ cấp thâm niên);
  // hồ sơ cũ chưa gán VTVL thì xét theo nhóm ngạch/hạng đang xếp
  const duocHuongPctn = (v: { vtvl?: string; chucVu?: string; chucDanhId: string }) =>
    laDienPhuCapThamNien(v as { vtvl?: string; chucVu?: string }, chucDanhs.find((c) => c.id === v.chucDanhId)?.nhom)

  const vcOptions = vienChucs
    .filter((v) => !selectedDonVi || v.donViId === selectedDonVi)
    .filter((v) => !(laPctn || laLanDau) || duocHuongPctn(v))
    .sort(soSanhVienChuc((v) => chucDanhs.find((c) => c.id === v.chucDanhId)?.nhom))
    .map((v) => ({ value: v.id, label: `${v.ho} ${v.ten}` }))

  const addVC = (vcId: string | undefined, ngayHieuLucOverride?: string) => {
    if (!vcId) return
    if (chiTiet.find((c) => c.vienChucId === vcId)) { message.warning('Viên chức đã có trong danh sách'); return }
    const vc = vienChucs.find((v) => v.id === vcId)
    const hsl = heSoLuongs.find((h) => h.vienChucId === vcId && h.isActive)
    if (!vc) return
    if (!hsl) { message.warning(`${vc.ho} ${vc.ten} chưa có bậc, hệ số lương - khai trong hồ sơ trước`); return }
    if ((laPctn || laLanDau) && !duocHuongPctn(vc)) {
      message.warning('Vị trí việc làm Nhân viên không hưởng phụ cấp thâm niên')
      return
    }
    const bang = bangCua(hsl.chucDanhId)
    const bacCuoi = bang.length ? bang[bang.length - 1].bac : undefined
    // Bậc cuối của bảng: phiếu nâng bậc thường xuyên ghi thành dòng phụ cấp thâm niên vượt khung (giữ bậc);
    // phiếu nâng trước hạn thì không áp dụng
    const laVuotKhung = loaiDeXuat === 'NANG_BAC' && bacCuoi !== undefined && hsl.bac >= bacCuoi
    if (!laPctn && loaiDeXuat === 'NANG_TRUOC_HAN' && bacCuoi !== undefined && hsl.bac >= bacCuoi) {
      message.warning(`${vc.ho} ${vc.ten} đã ở bậc cuối (${hsl.bac}/${bacCuoi}) của bảng ${cdCua(hsl.chucDanhId)?.bangLuong ?? ''} - không nâng bậc, xét phụ cấp thâm niên vượt khung`)
      return
    }
    const nextBac = LOAI_NANG_BAC.includes(loaiDeXuat) && !laVuotKhung ? bang.find((b) => b.bac === hsl.bac + 1) : bang.find((b) => b.bac === hsl.bac)
    const tnvkRec = banTnvk(vcId)
    const tnvkHienTai = tnvkRec?.giaTri ?? 0
    // Ngày đến hạn thực tế: người đã hưởng vượt khung xét mỗi năm (mốc TNVK + 1 năm)
    const denHan = ngayDenHanNangLuong(hsl, tnvkRec, bacLuongs)
    // PCTN đang hưởng (nếu có) để cán bộ đối chiếu khi nhập mức mới
    const pctnHienTai = loaiPctn
      ? chonBanDangHuong(phuCapVienChucs.filter((p) => p.vienChucId === vcId && p.isActive && p.loaiPhuCapId === loaiPctn.id))?.giaTri ?? 0
      : 0
    // Nâng PCTN chỉ cho người đã hưởng; chưa hưởng thì phải xếp lần đầu (khai thời gian đóng BHXH, có minh chứng)
    if (laPctn && pctnHienTai <= 0) {
      message.warning(`${vc.ho} ${vc.ten} chưa hưởng phụ cấp thâm niên - lập phiếu "Xếp phụ cấp thâm niên nhà giáo lần đầu"`)
      return
    }
    if (laLanDau && pctnHienTai > 0) {
      message.warning(`${vc.ho} ${vc.ten} đang hưởng phụ cấp thâm niên ${pctnHienTai}% - dùng phiếu "Nâng phụ cấp thâm niên"`)
      return
    }
    if (laLanDau) {
      const khai: KhaiPctnLanDau = {
        ngayTuyenDung: vc.ngayVaoBienChe,
        trinhDo: vc.trinhDoChuyenMon,
        // Ưu tiên tháng bắt đầu đóng BHXH trong ngành ghi ở hồ sơ; chưa khai thì tạm theo ngày vào ngành
        batDauBhxh: vc.batDauBhxhGd ?? (vc.ngayVaoNganh ? vc.ngayVaoNganh.slice(0, 7) : undefined),
        thangTapSu: thangTapSuCua(vc, allDonVis.find((d) => d.id === vc.donViId)?.loai),
        thangKhongTinhKhac: 0,
        huongTu: huongTuMacDinh(vc.ngayVaoBienChe),
        quaTrinh: [],
      }
      khai.quaTrinh = goiYQuaTrinh(khai, dotRange.end)
      const cuoi = dongCuoi(khai.quaTrinh)
      setChiTiet((prev) => [...prev, {
        vienChucId: vcId,
        chucDanhCuId: hsl.chucDanhId, chucDanhMoiId: hsl.chucDanhId,
        bacCu: hsl.bac, heSoCu: hsl.heSo, bacMoi: hsl.bac, heSoMoi: hsl.heSo,
        ngayHieuLuc: cuoi?.thoiGianHuong ?? '',
        lyDo: 'Đủ 5 năm giảng dạy có đóng BHXH bắt buộc - xếp phụ cấp thâm niên nhà giáo lần đầu',
        ghiChu: ghiChuMacDinh(khai),
        pctnCu: 0, pctnMoi: cuoi?.tyLe ?? 0,
        lanDau: khai,
      }])
      return
    }
    // Phiếu PCTN: gợi ý mốc mới = mốc PC thâm niên đang hưởng + 1 năm, mức mới = mức cũ + 1%
    const mocPctnCu = mocPctn(vc.id)
    const mocPctnMoi = mocPctnCu ? dayjs(mocPctnCu).add(1, 'year').format('YYYY-MM-DD') : undefined
    // Mốc hưởng mặc định: nâng thường xuyên = ngày đến hạn nâng bậc; loại khác = hôm nay
    // Điều chỉnh: giữ mốc hưởng hiện tại (chỉ sửa khi văn bản đổi mốc) để phiếu chỉ đổi phụ cấp không tạo bản lương mới
    const mocMacDinh = laPctn ? mocPctnMoi : loaiDeXuat === 'NANG_BAC' ? denHan : loaiDeXuat === 'DIEU_CHINH' ? hsl.ngayHieuLuc : undefined
    setChiTiet((prev) => [...prev, {
      vienChucId: vcId,
      chucDanhCuId: hsl.chucDanhId,
      bacCu: hsl.bac, heSoCu: hsl.heSo,
      ngayHieuLucCu: hsl.ngayHieuLuc,
      ngayDenHanCu: denHan,
      chucDanhMoiId: hsl.chucDanhId,
      bacMoi: nextBac?.bac ?? hsl.bac,
      heSoMoi: nextBac?.heSo ?? hsl.heSo,
      ngayHieuLuc: ngayHieuLucOverride ?? mocMacDinh ?? dayjs().format('YYYY-MM-DD'),
      ghiChu: themGhiChuNghiHuu(undefined, vc, ngayHieuLucOverride ?? mocMacDinh ?? dayjs().format('YYYY-MM-DD')),
      lyDo: laPctn ? 'Nâng phụ cấp thâm niên theo niên hạn'
        : loaiDeXuat === 'NANG_TRUOC_HAN' ? 'Nâng bậc trước thời hạn do lập thành tích xuất sắc'
        : loaiDeXuat === 'CHUYEN_NGACH' ? 'Chuyển ngạch / thay đổi hạng chức danh'
        : loaiDeXuat === 'DIEU_CHINH' ? 'Điều chỉnh hệ số lương - phụ cấp'
        : laVuotKhung ? (tnvkHienTai > 0 ? 'Nâng phụ cấp thâm niên vượt khung' : 'Hưởng phụ cấp thâm niên vượt khung lần đầu')
        : 'Đủ thời hạn nâng bậc thường xuyên',
      pctnCu: pctnHienTai,
      pctnMoi: laPctn ? (pctnHienTai > 0 ? pctnHienTai + 1 : 5) : pctnHienTai,
      ...(laVuotKhung ? { tnvkCu: tnvkHienTai, tnvkMoi: tnvkHienTai > 0 ? tnvkHienTai + 1 : 5 } : {}),
    }])
  }

  // Thêm sẵn người được mở từ hồ sơ, sau khi loại phiếu đã áp dụng (addVC tính theo loại phiếu)
  useEffect(() => {
    if (editId || !vcTuHoSo || daNapTuHoSo.current || loaiDeXuat !== loaiTuHoSo) return
    if (!heSoLuongs.some((h) => h.vienChucId === vcTuHoSo && h.isActive)) return
    daNapTuHoSo.current = true
    addVC(vcTuHoSo)
  }, [loaiDeXuat, heSoLuongs])

  // ── Gợi ý người đến kỳ nâng lương thường xuyên (2 đợt/năm: 6 tháng đầu / 6 tháng cuối) ──
  const currentYear = dayjs().year()
  const [dotNam, setDotNam] = useState(currentYear)
  const [dotKy, setDotKy] = useState<'H1' | 'H2'>(dayjs().month() < 6 ? 'H1' : 'H2')
  const [selectedGoiY, setSelectedGoiY] = useState<string[]>([])
  const [selectedGoiYPctn, setSelectedGoiYPctn] = useState<string[]>([])

  const dotRange = useMemo(() => (
    dotKy === 'H1'
      ? { start: `${dotNam}-01-01`, end: `${dotNam}-06-30` }
      : { start: `${dotNam}-07-01`, end: `${dotNam}-12-31` }
  ), [dotNam, dotKy])

  const goiYData = useMemo(() => {
    return vienChucs
      .filter((v) => !selectedDonVi || v.donViId === selectedDonVi)
      .filter((v) => !chiTiet.some((c) => c.vienChucId === v.id))
      .map((v) => ({ vc: v, hsl: heSoLuongs.find((h) => h.vienChucId === v.id && h.isActive) }))
      .filter((x): x is { vc: typeof vienChucs[number]; hsl: NonNullable<typeof x.hsl> } => !!x.hsl)
      .map((x) => {
        const tnvkRec = banTnvk(x.vc.id)
        return { ...x, tnvk: tnvkRec?.giaTri ?? 0, denHan: ngayDenHanNangLuong(x.hsl, tnvkRec, bacLuongs) }
      })
      .filter(({ denHan }) => denHan >= dotRange.start && denHan <= dotRange.end)
      // Mốc nâng từ ngày nghỉ hưu trở đi thì không còn được nâng
      .filter(({ vc, denHan }) => mocDuocXet(vc, denHan))
      .map(({ vc, hsl, tnvk, denHan }) => {
        const bang = bacLuongs.filter((b) => b.chucDanhId === hsl.chucDanhId)
        const bacCuoi = bang.length ? Math.max(...bang.map((b) => b.bac)) : undefined
        return {
          id: vc.id,
          hoTen: `${vc.ho} ${vc.ten}`,
          bac: hsl.bac,
          heSo: hsl.heSo,
          ngayNangLuongTiepTheo: denHan,
          daBacCuoi: bacCuoi !== undefined && hsl.bac >= bacCuoi,
          tnvk,
        }
      })
      .sort((a, b) => a.ngayNangLuongTiepTheo.localeCompare(b.ngayNangLuongTiepTheo))
  }, [vienChucs, selectedDonVi, chiTiet, heSoLuongs, dotRange, bacLuongs, phuCapVienChucs, loaiTnvk])

  const themDaChon = () => {
    selectedGoiY.forEach((vcId) => {
      const item = goiYData.find((g) => g.id === vcId)
      if (item) addVC(item.id, item.ngayNangLuongTiepTheo)
    })
    setSelectedGoiY([])
  }

  // ── Gợi ý viên chức đến kỳ nâng PCTN (mỗi năm +1% vào đúng ngày kỷ niệm mốc PC thâm niên đang hưởng) ──
  const goiYPctnData = useMemo(() => {
    if (!laPctn) return []
    return vienChucs
      .filter((v) => !selectedDonVi || v.donViId === selectedDonVi)
      .filter((v) => duocHuongPctn(v) && !!mocPctn(v.id))
      .filter((v) => !chiTiet.some((c) => c.vienChucId === v.id))
      .map((v) => {
        const mocCu = mocPctn(v.id)!
        const moc = dayjs(mocCu)
        // Ngày kỷ niệm trong năm được chọn (cùng tháng/ngày, khác năm)
        const anniversaryStr = `${dotNam}-${moc.format('MM-DD')}`
        const pctnHienTai = loaiPctn
          ? chonBanDangHuong(phuCapVienChucs.filter((p) => p.vienChucId === v.id && p.isActive && p.loaiPhuCapId === loaiPctn.id))?.giaTri ?? 0
          : 0
        return {
          id: v.id,
          hoTen: `${v.ho} ${v.ten}`,
          mocHuongPctn: mocCu,
          anniversaryStr,
          pctnHienTai,
          pctnMoi: pctnHienTai > 0 ? pctnHienTai + 1 : 5,
        }
      })
      .filter(({ anniversaryStr }) => anniversaryStr >= dotRange.start && anniversaryStr <= dotRange.end)
      // Phải đủ 12 tháng từ mốc đang hưởng: người đã có mốc trong kỳ này thì không gợi ý lại (tránh nâng hai lần một năm)
      .filter((x) => x.anniversaryStr >= dayjs(x.mocHuongPctn).add(1, 'year').format('YYYY-MM-DD'))
      .filter((x) => mocDuocXet(allVienChucs.find((v) => v.id === x.id)!, x.anniversaryStr))
      .sort((a, b) => a.anniversaryStr.localeCompare(b.anniversaryStr))
  }, [laPctn, vienChucs, selectedDonVi, chiTiet, dotNam, dotRange, loaiPctn, phuCapVienChucs, chucDanhs])

  const [selectedGoiYLanDau, setSelectedGoiYLanDau] = useState<string[]>([])
  const goiYLanDauData = useMemo(() => {
    if (!laLanDau || !loaiPctn) return []
    return vienChucs
      .filter((v) => !selectedDonVi || v.donViId === selectedDonVi)
      .filter((v) => duocHuongPctn(v) && !chiTiet.some((c) => c.vienChucId === v.id))
      .filter((v) => !phuCapVienChucs.some((p) => p.vienChucId === v.id && p.isActive && p.loaiPhuCapId === loaiPctn.id && p.giaTri > 0))
      .map((v) => {
        // Căn cứ: tháng bắt đầu đóng BHXH trong ngành ở hồ sơ; chưa khai thì tạm theo ngày vào ngành (cần bổ sung)
        const coBhxh = !!v.batDauBhxhGd
        const duKien = ngayDu5Nam({ batDauBhxh: v.batDauBhxhGd ?? v.ngayVaoNganh?.slice(0, 7), thangTapSu: thangTapSuCua(v, allDonVis.find((d) => d.id === v.donViId)?.loai), thangKhongTinhKhac: 0 })
        const laCbql = nhomCoBan(v, chucDanhs.find((c) => c.id === v.chucDanhId)?.nhom) === 'CBQL'
        return { id: v.id, hoTen: `${v.ho} ${v.ten}`, viTri: laCbql ? 'Cán bộ quản lý' : 'Giáo viên', ngayVaoNganh: v.ngayVaoNganh, ngayTuyenDung: v.ngayVaoBienChe, batDauBhxh: v.batDauBhxhGd, coBhxh, duKien }
      })
      // Liệt kê mọi người chưa hưởng; đã đủ 5 năm (theo BHXH) trong kỳ lên đầu, rồi người chưa khai BHXH, rồi theo ngày dự kiến
      .map((x) => ({ ...x, duTrongKy: !!x.duKien && x.duKien <= dotRange.end }))
      .sort((a, b) => Number(b.duTrongKy && b.coBhxh) - Number(a.duTrongKy && a.coBhxh) || Number(a.coBhxh) - Number(b.coBhxh) || (a.duKien ?? '9').localeCompare(b.duKien ?? '9'))
  }, [laLanDau, vienChucs, selectedDonVi, chiTiet, phuCapVienChucs, loaiPctn, dotRange])
  const themDaChonLanDau = () => {
    selectedGoiYLanDau.forEach((vcId) => addVC(vcId))
    setSelectedGoiYLanDau([])
  }

  const themDaChonPctn = () => {
    selectedGoiYPctn.forEach((vcId) => {
      const item = goiYPctnData.find((g) => g.id === vcId)
      if (item) addVC(item.id, item.anniversaryStr)
    })
    setSelectedGoiYPctn([])
  }

  const updateChiTiet = (idx: number, patch: Partial<ChiTietDeXuat>) => {
    setChiTiet((prev) => prev.map((c, i) => i === idx ? { ...c, ...patch } : c))
  }

  // Chuyển ngạch: xếp vào bậc có hệ số bằng hoặc cao hơn gần nhất so với hệ số đang hưởng
  const doiNgachMoi = (idx: number, chucDanhMoiId: string) => {
    const r = chiTiet[idx]
    const bang = bangCua(chucDanhMoiId)
    const bac = bang.find((b) => b.heSo >= r.heSoCu) ?? bang[bang.length - 1]
    updateChiTiet(idx, { chucDanhMoiId, bacMoi: bac?.bac ?? r.bacMoi, heSoMoi: bac?.heSo ?? r.heSoMoi })
  }

  const doiLoai = (v: LoaiDeXuat) => {
    const ap = () => { setLoaiDeXuat(v); setChiTiet([]) }
    if (!chiTiet.length) return ap()
    modal.confirm({
      title: 'Đổi loại đề xuất?',
      content: `Danh sách ${chiTiet.length} người hiện có sẽ bị xoá để lập lại theo loại mới.`,
      okText: 'Đổi loại', cancelText: 'Giữ nguyên',
      onOk: ap,
      onCancel: () => form.setFieldValue('loai', loaiDeXuat),
    })
  }

  // ── Kiểm tra trước khi lưu / trình ──
  const kiemTra = (loai: LoaiDeXuat, trinh: boolean): string[] => {
    const loi: string[] = []
    if (chiTiet.length === 0) loi.push('Thêm ít nhất một người')
    chiTiet.forEach((r) => {
      const vc = vienChucs.find((v) => v.id === r.vienChucId) ?? allVienChucs.find((v) => v.id === r.vienChucId)
      const ten = vc ? `${vc.ho} ${vc.ten}` : r.vienChucId
      if (loai === 'PCTN_LAN_DAU') {
        const k = r.lanDau
        if (!k?.batDauBhxh) loi.push(`${ten}: chưa khai tháng bắt đầu giảng dạy có đóng BHXH`)
        else if (!k.quaTrinh.length) loi.push(`${ten}: chưa đủ 5 năm (60 tháng) tính hưởng đến hết kỳ - kiểm tra lại khai báo`)
        k?.quaTrinh.forEach((q) => {
          if (q.tyLe < 5 || !q.mocXet || !q.thoiGianHuong) loi.push(`${ten}: dòng quá trình hưởng chưa đủ tỷ lệ, mốc xét, thời gian hưởng`)
        })
        if (trinh && !k?.ngayTotNghiep) loi.push(`${ten}: chưa khai ngày tốt nghiệp (bắt buộc)`)
        if (trinh && k?.batDauBhxh) {
          const dc = doiChieuTongBhxh(k)
          if (!dc) loi.push(`${ten}: nhập tổng thời gian tham gia BHXH theo sổ / VNeID để đối chiếu`)
          else if (dc.nhieuHon) loi.push(`${ten}: ${dc.moTa}`)
        }
        if (trinh && !r.minhChung?.length) loi.push(`${ten}: đính kèm minh chứng riêng (bằng cấp, QĐ tuyển dụng, QĐ lương, quá trình BHXH)`)
        return
      }
      if (!r.ngayHieuLuc) loi.push(`${ten}: chưa có mốc hưởng`)
      else if (vc && !conTruocNghiHuu(vc, r.ngayHieuLuc)) loi.push(`${ten}: mốc hưởng từ ngày nghỉ hưu trở đi (${ghiChuNghiHuu(vc)}) - không còn được nâng`)
      else if (vc && !mocDuocXet(vc, r.ngayHieuLuc)) loi.push(`${ten}: đã nghỉ hưu, mốc hưởng thuộc kỳ trước - chỉ xét mốc từ ${batDauKyHienTai().split('-').reverse().join('/')}`)
      if (loai === 'PHU_CAP_THAM_NIEN') return
      if (LOAI_NANG_BAC.includes(loai) && !laDongVuotKhung(r) && r.bacMoi <= r.bacCu && r.chucDanhMoiId === r.chucDanhCuId) loi.push(`${ten}: bậc mới phải cao hơn bậc ${r.bacCu}`)
      if (!bangCua(r.chucDanhMoiId).some((b) => b.bac === r.bacMoi)) loi.push(`${ten}: bậc ${r.bacMoi} không có trong bảng lương của ngạch mới`)
      if (loai === 'DIEU_CHINH') {
        for (const p of r.phuCaps ?? []) {
          const tenPc = loaiPhuCaps.find((l) => l.id === p.loaiPhuCapId)?.ten ?? 'phụ cấp'
          if (!p.ngayHieuLuc) loi.push(`${ten}: ${tenPc} chưa có ngày hưởng`)
          if (!coDoiPhuCap(p)) loi.push(`${ten}: ${tenPc} giữ nguyên mức và ngày hưởng - bỏ dòng, hoặc sửa mức / ngày hưởng`)
        }
        if (!coDoiLuong(r) && !r.phuCaps?.length) loi.push(`${ten}: chưa có nội dung điều chỉnh (lương giữ nguyên, chưa thêm phụ cấp)`)
      }
      // Nâng trước hạn: mốc hưởng mới phải sớm hơn ngày đến hạn, nhưng không quá 12 tháng
      if (loai === 'NANG_TRUOC_HAN' && r.ngayDenHanCu && r.ngayHieuLuc) {
        if (r.ngayHieuLuc >= r.ngayDenHanCu) loi.push(`${ten}: mốc hưởng mới phải trước ngày đến hạn ${formatDate(r.ngayDenHanCu)}`)
        else if (dayjs(r.ngayHieuLuc).isBefore(dayjs(r.ngayDenHanCu).subtract(12, 'month'))) loi.push(`${ten}: chỉ được nâng trước hạn tối đa 12 tháng (sớm nhất ${formatDate(dayjs(r.ngayDenHanCu).subtract(12, 'month').format('YYYY-MM-DD'))})`)
      }
    })
    if (trinh && LOAI_CAN_MINH_CHUNG.includes(loai)
      && !minhChung.length && !chiTiet.some((r) => r.minhChung?.length)) {
      loi.push(`Loại "${LOAI_DE_XUAT_LABELS[loai]}" cần đính kèm ít nhất một minh chứng`)
    }
    return loi
  }

  const onFinish = async (values: any, submitNow = false) => {
    if (!currentUser) return
    await lamMoiNgay()
    const loi = kiemTra(values.loai, submitNow)
    if (loi.length) {
      modal.warning({ title: 'Chưa lưu được phiếu', content: <ul style={{ paddingLeft: 18, margin: 0 }}>{loi.slice(0, 8).map((l) => <li key={l}>{l}</li>)}</ul> })
      return
    }

    // Loại theo niên hạn không dùng minh chứng → không lưu kèm
    const canMc = LOAI_CAN_MINH_CHUNG.includes(values.loai)
    const minhChungLuu = canMc ? minhChung : []
    // Người nghỉ hưu sau mốc hưởng: tự ghi chú "Nghỉ hưu từ ..." (quyết định vẫn nâng đúng mốc)
    const coGhiChuHuu = chiTiet.map((r) => {
      const vc = allVienChucs.find((v) => v.id === r.vienChucId)
      const g = vc && r.ngayHieuLuc ? themGhiChuNghiHuu(r.ghiChu, vc, r.ngayHieuLuc) : r.ghiChu
      return g === r.ghiChu ? r : { ...r, ghiChu: g }
    })
    const chiTietLuu = canMc ? coGhiChuHuu : coGhiChuHuu.map(({ minhChung: _mc, ...r }) => r)

    let id = editId
    if (editId && dxSua) {
      updateDeXuat(editId, {
        tieuDe: values.tieuDe, donViId: values.donViId, loai: values.loai,
        chiTiet: chiTietLuu, ghiChuDeXuat: values.ghiChu, minhChung: minhChungLuu,
      })
    } else {
      id = addDeXuat({
        tieuDe: values.tieuDe,
        donViId: values.donViId,
        loai: values.loai,
        chiTiet: chiTietLuu,
        minhChung: minhChungLuu,
        trangThai: 'NHAP',
        buocHienTai: 1,
        nguoiDeXuatId: currentUser.id,
        ngayDeXuat: dayjs().format('YYYY-MM-DD'),
        ghiChuDeXuat: values.ghiChu,
      }).id
    }

    if (submitNow) {
      submitDeXuat(id!, currentUser.id, currentUser.fullName)
      message.success(dxSua && laTraLaiTruong(dxSua) ? 'Đã sửa và trình lại đề xuất' : 'Đã lưu và nộp đề xuất')
    } else {
      message.success('Đã lưu bản nháp')
    }
    navigate(`/de-xuat/${id}`)
  }

  if (editId && !dxSua) return <Result status="404" title="Không tìm thấy đề xuất" extra={<Button onClick={() => navigate(trangDanhSachCuaLoai(loaiDeXuat))}>Quay lại</Button>} />
  if (!duocSua) return <Result status="warning" title="Phiếu này không sửa được" subTitle="Chỉ sửa được phiếu Bản nháp hoặc phiếu bị Yêu cầu bổ sung của trường mình." extra={<Button onClick={() => navigate(`/de-xuat/${editId}`)}>Xem phiếu</Button>} />

  const colVienChuc = {
    title: 'Viên chức', key: 'vc', width: 170, fixed: 'left' as const,
    render: (_: any, r: ChiTietDeXuat) => {
      const vc = allVienChucs.find((v) => v.id === r.vienChucId)
      return vc ? `${vc.ho} ${vc.ten}` : r.vienChucId
    },
  }
  const colLyDo = {
    title: 'Lý do', key: 'lyDo', width: 200,
    render: (_: any, r: ChiTietDeXuat, idx: number) => <Input.TextArea size="small" autoSize={{ minRows: 1, maxRows: 3 }} value={r.lyDo} onChange={(e) => updateChiTiet(idx, { lyDo: e.target.value })} />,
  }
  const colMinhChung = {
    title: 'Minh chứng riêng', key: 'mc', width: 190,
    render: (_: any, r: ChiTietDeXuat, idx: number) => (
      <MinhChungField compact taiLenBoi={nguoiTaiLen} value={r.minhChung} onChange={(v) => updateChiTiet(idx, { minhChung: v })} />
    ),
  }
  const colXoa = { title: '', key: 'del', width: 44, render: (_: any, __: any, idx: number) => <Button size="small" danger icon={<DeleteOutlined />} onClick={() => setChiTiet((p) => p.filter((_, i) => i !== idx))} /> }

  const canMinhChung = LOAI_CAN_MINH_CHUNG.includes(loaiDeXuat)
  // Ba loại theo niên hạn: xuất Excel để kế toán in ra soát lại trước khi trình (theo dữ liệu đang có trên màn hình)
  const coXuatKiemTra = loaiDeXuat === 'NANG_BAC' || loaiDeXuat === 'PHU_CAP_THAM_NIEN' || loaiDeXuat === 'PCTN_LAN_DAU'
  const xuatKiemTra = () => {
    if (!chiTiet.length) { message.warning('Chưa có người trong danh sách'); return }
    const dvId = selectedDonVi ?? form.getFieldValue('donViId')
    const ht = allVienChucs.find((v) => v.donViId === dvId && v.chucVu === 'HT' && duocTinhSoLieu(v))
    xuatExcelKiemTraDeXuat({
      loai: loaiDeXuat, tenTruong: allDonVis.find((d) => d.id === dvId)?.ten ?? '', tieuDe: form.getFieldValue('tieuDe'), chiTiet,
      vienChucs: new Map(allVienChucs.map((v) => [v.id, v])), chucDanhs: new Map(chucDanhs.map((c) => [c.id, c])),
      hieuTruong: ht ? `${ht.ho} ${ht.ten}` : undefined, nguoiLap: currentUser?.fullName,
    })
  }
  const thangVN = (ym?: string) => (ym ? `${ym.slice(5, 7)}/${ym.slice(0, 4)}` : '')
  const colsLanDau = [
    colVienChuc,
    {
      title: 'Khai báo', key: 'khai', width: 250,
      render: (_: any, r: ChiTietDeXuat) => {
        const k = r.lanDau
        if (!k) return null
        return (
          <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>
            <div>Tuyển dụng: <b>{k.ngayTuyenDung ? formatDate(k.ngayTuyenDung) : <Text type="danger">chưa có</Text>}</b></div>
            <div>Đóng BHXH giảng dạy từ: <b>{k.batDauBhxh ? thangVN(k.batDauBhxh) : <Text type="danger">chưa khai</Text>}</b></div>
            <div>Không tính: tập sự {k.thangTapSu} tháng{k.thangKhongTinhKhac ? `, khác ${k.thangKhongTinhKhac} tháng` : ''}</div>
          </div>
        )
      },
    },
    {
      title: 'Đủ 5 năm', key: 'du5', width: 105,
      render: (_: any, r: ChiTietDeXuat) => { const d = r.lanDau && ngayDu5Nam(r.lanDau); return d ? formatDate(d) : '-' },
    },
    {
      title: 'Quá trình hưởng (đến hết kỳ)', key: 'qt', width: 270,
      render: (_: any, r: ChiTietDeXuat) => (r.lanDau?.quaTrinh.length
        ? r.lanDau.quaTrinh.map((q) => (
            <div key={q.mocXet} style={{ fontSize: 13.5, fontVariantNumeric: 'tabular-nums' }}>
              <b>{q.tyLe}%</b> · mốc xét {formatDate(q.mocXet)} · hưởng từ {formatDate(q.thoiGianHuong)}
            </div>
          ))
        : <Text type="danger" style={{ fontSize: 13 }}>Chưa đủ 60 tháng đến hết {formatDate(dotRange.end)}</Text>),
    },
    { title: 'Ghi chú', key: 'gc', width: 170, render: (_: any, r: ChiTietDeXuat, idx: number) => <Input.TextArea size="small" autoSize={{ minRows: 1, maxRows: 3 }} value={r.ghiChu} onChange={(e) => updateChiTiet(idx, { ghiChu: e.target.value })} /> },
    colMinhChung,
    { title: '', key: 'sua', width: 90, render: (_: any, __: any, idx: number) => <Button size="small" icon={<EditOutlined />} onClick={() => setDangKhai(idx)}>Khai báo</Button> },
    colXoa,
  ]
  const detailCols = laLanDau ? colsLanDau : laPctn
    ? [
        colVienChuc,
        {
          title: 'Mốc PCTN hiện tại', key: 'moc_cu', width: 130,
          render: (_: any, r: ChiTietDeXuat) => {
            const moc = mocPctn(r.vienChucId)
            return moc ? formatDate(moc) : <Text type="secondary">Chưa khai báo</Text>
          },
        },
        { title: 'PCTN hiện tại', key: 'pctn_cu', width: 100, render: (_: any, r: ChiTietDeXuat) => `${r.pctnCu ?? 0}%` },
        {
          title: 'PCTN đề nghị', key: 'pctn_moi', width: 110,
          render: (_: any, r: ChiTietDeXuat, idx: number) => (
            <InputNumber size="small" value={r.pctnMoi} min={0} max={100} suffix="%" onChange={(v) => updateChiTiet(idx, { pctnMoi: v ?? 0 })} />
          ),
        },
        {
          title: 'Mốc hưởng PCTN', key: 'nhl', width: 140,
          render: (_: any, r: ChiTietDeXuat, idx: number) => <DatePicker size="small" value={r.ngayHieuLuc ? dayjs(r.ngayHieuLuc) : null} format="DD/MM/YYYY" onChange={(d) => updateChiTiet(idx, { ngayHieuLuc: d?.format('YYYY-MM-DD') ?? '' })} />,
        },
        colLyDo,
        colXoa,
      ]
    : [
        colVienChuc,
        {
          title: 'Ngạch mới', key: 'ngach_moi', width: 230,
          render: (_: any, r: ChiTietDeXuat, idx: number) => (
            <Select
              size="small"
              style={{ width: '100%' }}
              value={r.chucDanhMoiId}
              options={chucDanhOptions}
              disabled={loaiDeXuat !== 'CHUYEN_NGACH' && loaiDeXuat !== 'DIEU_CHINH'}
              showSearch
              optionFilterProp="label"
              popupMatchSelectWidth={380}
              onChange={(v: string) => doiNgachMoi(idx, v)}
            />
          ),
        },
        {
          title: 'Bậc mới', key: 'bac_moi', width: 150,
          render: (_: any, r: ChiTietDeXuat, idx: number) => laDongVuotKhung(r) ? <Text type="secondary">Giữ bậc {r.bacCu} (bậc cuối)</Text> : (
            <Select
              size="small"
              style={{ width: '100%' }}
              value={r.bacMoi}
              options={bangCua(r.chucDanhMoiId).map((b) => ({ value: b.bac, label: `Bậc ${b.bac} - ${b.heSo.toFixed(2)}` }))}
              onChange={(v: number) => updateChiTiet(idx, { bacMoi: v, heSoMoi: bangCua(r.chucDanhMoiId).find((b) => b.bac === v)?.heSo ?? r.heSoMoi })}
            />
          ),
        },
        {
          title: 'Hệ số mới', key: 'hs_moi', width: 110,
          render: (_: any, r: ChiTietDeXuat, idx: number) => {
            const theoBang = bangCua(r.chucDanhMoiId).find((b) => b.bac === r.bacMoi)?.heSo
            // Chỉ phiếu Điều chỉnh lương được sửa tay hệ số; lệch bảng thì cảnh báo
            if (loaiDeXuat !== 'DIEU_CHINH') return <Text strong>{r.heSoMoi.toFixed(2)}</Text>
            return (
              <Space size={4}>
                <InputNumber size="small" value={r.heSoMoi} min={1} step={0.01} style={{ width: 72 }} onChange={(v) => updateChiTiet(idx, { heSoMoi: v ?? r.heSoMoi })} />
                {theoBang !== undefined && Math.abs(theoBang - r.heSoMoi) > 0.001 && (
                  <Tooltip title={`Bảng lương bậc ${r.bacMoi} là ${theoBang.toFixed(2)}`}><WarningOutlined style={{ color: '#d97706' }} /></Tooltip>
                )}
              </Space>
            )
          },
        },
        ...(loaiDeXuat === 'NANG_BAC' ? [{
          title: <Tooltip title="Người ở bậc cuối: 5% lần đầu, mỗi năm sau +1% (TT 04/2005/TT-BNV)">PC TNVK (%)</Tooltip>, key: 'tnvk', width: 130,
          render: (_: any, r: ChiTietDeXuat, idx: number) => laDongVuotKhung(r) ? (
            <Space size={4}>
              <Text type="secondary">{r.tnvkCu ?? 0}% →</Text>
              <InputNumber size="small" value={r.tnvkMoi} min={5} max={100} suffix="%" style={{ width: 72 }} onChange={(v) => updateChiTiet(idx, { tnvkMoi: v ?? 5 })} />
            </Space>
          ) : <Text type="secondary">-</Text>,
        }] : []),
        {
          title: 'Mốc hưởng mới', key: 'nhl', width: 140,
          render: (_: any, r: ChiTietDeXuat, idx: number) => <DatePicker size="small" value={r.ngayHieuLuc ? dayjs(r.ngayHieuLuc) : null} format="DD/MM/YYYY" onChange={(d) => updateChiTiet(idx, { ngayHieuLuc: d?.format('YYYY-MM-DD') ?? '' })} />,
        },
        {
          title: 'Nâng bậc kế tiếp (dự kiến)', key: 'ke_tiep', width: 150,
          render: (_: any, r: ChiTietDeXuat) => {
            if (!r.ngayHieuLuc) return ''
            const vk = laDongVuotKhung(r)
            const bang = bangCua(r.chucDanhMoiId)
            const tg = vk ? 1 : thoiGianNangBac(r.chucDanhMoiId, r.bacMoi)
            const keTiep = dayjs(r.ngayHieuLuc).add(tg, 'year').format('YYYY-MM-DD')
            // Nghỉ hưu trước lần nâng kế tiếp: đây là lần nâng cuối, chỉ ghi ngày nghỉ hưu (không dự kiến sang năm sau)
            const vc = allVienChucs.find((v) => v.id === r.vienChucId)
            const huu = vc ? ngayHuongHuu(vc) : undefined
            if (huu && huu <= keTiep) return <Text type="warning" style={{ fontSize: 13 }}>Nghỉ hưu từ {formatDate(huu)}</Text>
            const ngay = formatDate(keTiep)
            if (vk) return <Text type="secondary" style={{ fontSize: 13 }}>Vượt khung {(r.tnvkMoi ?? 5) + 1}% từ {ngay}</Text>
            const bacCuoi = bang.length && r.bacMoi >= bang[bang.length - 1].bac
            return bacCuoi
              ? <Tooltip title={`Bậc cuối - sau ${tg * 12} tháng được xét PC thâm niên vượt khung`}><Text type="secondary" style={{ fontSize: 13 }}>Xét vượt khung {ngay}</Text></Tooltip>
              : <Text type="secondary">{ngay} <span style={{ fontSize: 12 }}>(+{tg} năm)</span></Text>
          },
        },
        ...(loaiDeXuat === 'DIEU_CHINH' ? [{
          title: <Tooltip title="Thêm phụ cấp cần đổi mức hoặc sửa ngày hưởng: chức vụ, ưu đãi, trách nhiệm, thâm niên… Giữ nguyên mức, đổi ngày = chỉ sửa ngày hưởng; mức 0 = thôi hưởng">Phụ cấp điều chỉnh</Tooltip>, key: 'pc', width: 300,
          render: (_: any, r: ChiTietDeXuat, idx: number) => (
            <PhuCapDieuChinhField vienChucId={r.vienChucId} value={r.phuCaps} ngayMacDinh={r.ngayHieuLuc} onChange={(v) => updateChiTiet(idx, { phuCaps: v })} />
          ),
        }] : []),
        {
          title: 'Nội dung điều chỉnh (cũ → mới)', key: 'noi_dung', width: 300,
          render: (_: any, r: ChiTietDeXuat) => <NoiDungDieuChinh r={r} chucDanhs={chucDanhs} />,
        },
        colLyDo,
        ...(canMinhChung ? [colMinhChung] : []),
        colXoa,
      ]


  return (
    <Card>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(editId ? `/de-xuat/${editId}` : trangDanhSachCuaLoai(loaiDeXuat))}>Quay lại</Button>
      </Space>
      <Title level={4}>{editId ? `Sửa đề xuất ${dxSua?.ma ?? ''}` : (laHoSoNangLuong(loaiDeXuat) ? `Lập phiếu ${LOAI_DE_XUAT_LABELS[loaiDeXuat].charAt(0).toLowerCase()}${LOAI_DE_XUAT_LABELS[loaiDeXuat].slice(1)}` : `Tạo ${TEN_CHUC_NANG_DE_XUAT.charAt(0).toLowerCase()}${TEN_CHUC_NANG_DE_XUAT.slice(1)}`)}</Title>
      {dxSua && <ThongBaoTraLai dx={dxSua} style={{ marginBottom: 16 }} />}

      <Form form={form} layout="vertical" onFinish={(v) => onFinish(v, false)} initialValues={{ loai: loaiBanDau, donViId: scopeDonViId ?? undefined }}>
        <Form.Item name="tieuDe" label="Tiêu đề" rules={[{ required: true }]}>
          <Input placeholder="VD: Nâng bậc lương 6 tháng đầu năm 2026 - TH Gia Viên 1" />
        </Form.Item>
        <Space wrap>
          <Form.Item name="donViId" label="Đơn vị" rules={[{ required: true }]} style={{ minWidth: 220 }}>
            <Select options={(scopeDonViId ? donVis.filter((d) => d.id === scopeDonViId) : donVis).map((d) => ({ value: d.id, label: d.ten }))} onChange={setSelectedDonVi} placeholder="Chọn đơn vị" />
          </Form.Item>
          <Form.Item name="loai" label="Loại đề xuất" rules={[{ required: true }]} style={{ minWidth: 220 }}>
            <Select
              // Chỉ đổi trong cùng nhóm: hồ sơ nâng lương - PCTN (trừ trước thời hạn - có màn hình riêng) hoặc đề xuất điều chỉnh
              options={(laHoSoNangLuong(loaiDeXuat) ? LOAI_HO_SO_NANG_LUONG.filter((k) => k !== 'NANG_TRUOC_HAN' || loaiDeXuat === 'NANG_TRUOC_HAN') : LOAI_DE_XUAT_DIEU_CHINH)
                .map((k) => ({ value: k, label: LOAI_DE_XUAT_LABELS[k] }))}
              onChange={doiLoai}
            />
          </Form.Item>
        </Space>
        <Alert
          type={canMinhChung ? 'warning' : 'info'}
          showIcon
          style={{ marginBottom: 16 }}
          title={<b>{LOAI_DE_XUAT_LABELS[loaiDeXuat]}</b>}
          description={
            <ul style={{ margin: '2px 0 0', paddingLeft: 18, lineHeight: 1.65 }}>
              <li><b>Chọn người:</b> {NGHIEP_VU_LOAI[loaiDeXuat].chonNguoi}</li>
              <li><b>Nội dung điều chỉnh:</b> {NGHIEP_VU_LOAI[loaiDeXuat].dieuChinh}</li>
              <li>
                <b>Minh chứng:</b>{' '}
                {NGHIEP_VU_LOAI[loaiDeXuat].minhChung
                  ? <><Text type="danger">bắt buộc</Text> - {NGHIEP_VU_LOAI[loaiDeXuat].minhChung} (PDF/JPG/PNG, tối đa 3 MB mỗi file)</>
                  : 'không cần (xét theo niên hạn).'}
              </li>
            </ul>
          }
        />
        <Form.Item name="ghiChu" label="Ghi chú, căn cứ">
          <Input.TextArea rows={2} placeholder="Căn cứ pháp lý, số văn bản, giải trình trường hợp đặc biệt…" />
        </Form.Item>

        {canMinhChung && (
          <Form.Item
            label={<>Minh chứng của phiếu <Text type="danger" style={{ marginLeft: 4 }}>* bắt buộc khi trình</Text></>}
            tooltip="Quyết định, biên bản xét…"
          >
            <MinhChungField taiLenBoi={nguoiTaiLen} value={minhChung} onChange={setMinhChung} />
          </Form.Item>
        )}

        {!laPctn && loaiDeXuat === 'NANG_BAC' && <>
        <Divider plain>Gợi ý người đến kỳ nâng lương thường xuyên</Divider>
        <Space wrap style={{ marginBottom: 12 }}>
          <InputNumber value={dotNam} onChange={(v) => setDotNam(v ?? currentYear)} style={{ width: 100 }} />
          <Select
            value={dotKy}
            onChange={setDotKy}
            style={{ width: 180 }}
            options={[
              { value: 'H1', label: '6 tháng đầu năm' },
              { value: 'H2', label: '6 tháng cuối năm' },
            ]}
          />
          <Button type="primary" ghost disabled={selectedGoiY.length === 0} onClick={themDaChon}>
            Thêm {selectedGoiY.length > 0 ? selectedGoiY.length : ''} đã chọn vào đề xuất
          </Button>
        </Space>
        <Table
          dataSource={goiYData}
          rowKey="id"
          size="small"
          pagination={false}
          scroll={{ x: 500, y: 240 }}
          style={{ marginBottom: 16 }}
          rowSelection={{
            selectedRowKeys: selectedGoiY,
            onChange: (keys) => setSelectedGoiY(keys as string[]),
            // Người ở bậc cuối vẫn chọn được: thêm thành dòng phụ cấp thâm niên vượt khung
          }}
          locale={{ emptyText: 'Không có người nào đến kỳ nâng lương trong đợt này' }}
          columns={[
            { title: 'Viên chức', dataIndex: 'hoTen', key: 'ht' },
            {
              title: 'Bậc/Hệ số hiện tại', key: 'bh', width: 200,
              render: (_: any, r: any) => <>Bậc {r.bac} - {r.heSo}{r.daBacCuoi && <Tag color="purple" style={{ marginLeft: 6 }}>Bậc cuối - phụ cấp vượt khung</Tag>}</>,
            },
            {
              title: <Tooltip title="PC thâm niên vượt khung đang hưởng; đến hạn thì đề nghị +1% (chưa hưởng: 5%)">PC TNVK (%)</Tooltip>, key: 'tnvk', width: 130, align: 'center' as const,
              render: (_: any, r: any) => (r.daBacCuoi
                ? <Text>{r.tnvk ? `${r.tnvk}%` : 'Chưa hưởng'} → <b>{r.tnvk ? r.tnvk + 1 : 5}%</b></Text>
                : <Text type="secondary">-</Text>),
            },
            { title: 'Ngày nâng lương tiếp theo', dataIndex: 'ngayNangLuongTiepTheo', key: 'nnt', width: 160, render: (v: string, r: any) => <><Tag color="blue">{formatDate(v)}</Tag><GhiChuHuu vc={allVienChucs.find((x) => x.id === r.id)} moc={v} /></> },
          ]}
        />
        </>}

        {laLanDau && <>
        <Divider plain>CBQL, giáo viên chưa hưởng phụ cấp thâm niên (xanh: theo BHXH; vàng: tạm tính)</Divider>
        <Space wrap style={{ marginBottom: 12 }}>
          <InputNumber value={dotNam} onChange={(v) => setDotNam(v ?? currentYear)} style={{ width: 100 }} />
          <Select value={dotKy} onChange={setDotKy} style={{ width: 180 }} options={[{ value: 'H1', label: '6 tháng đầu năm' }, { value: 'H2', label: '6 tháng cuối năm' }]} />
          <Button type="primary" ghost disabled={selectedGoiYLanDau.length === 0} onClick={themDaChonLanDau}>
            Thêm {selectedGoiYLanDau.length > 0 ? selectedGoiYLanDau.length : ''} đã chọn vào đề xuất
          </Button>
          <Text type="secondary" style={{ fontSize: 13 }}>{GHI_CHU_DU_5_NAM}. Số tháng tập sự lấy theo hồ sơ; người chưa khai BHXH tạm tính theo ngày vào ngành - bổ sung ở trang <a onClick={() => navigate('/vien-chuc/bhxh')}>Bổ sung thông tin đóng BHXH</a>. Khai chi tiết ở nút "Khai báo".</Text>
        </Space>
        <Table
          dataSource={goiYLanDauData}
          rowKey="id"
          size="small"
          pagination={false}
          scroll={{ x: 600, y: 240 }}
          style={{ marginBottom: 16 }}
          rowSelection={{ selectedRowKeys: selectedGoiYLanDau, onChange: (keys) => setSelectedGoiYLanDau(keys as string[]) }}
          locale={{ emptyText: 'Mọi CBQL, giáo viên đều đã hưởng phụ cấp thâm niên' }}
          columns={[
            { title: 'Họ và tên', dataIndex: 'hoTen', key: 'ht' },
            { title: 'Vị trí', dataIndex: 'viTri', key: 'vt', width: 130 },
            { title: 'Ngày vào ngành', key: 'vn', width: 120, render: (_: any, r: any) => (r.ngayVaoNganh ? formatDate(r.ngayVaoNganh) : <Text type="warning">Chưa có</Text>) },
            { title: 'Bắt đầu đóng BHXH', key: 'bh', width: 140, render: (_: any, r: any) => (r.batDauBhxh ? `${r.batDauBhxh.slice(5, 7)}/${r.batDauBhxh.slice(0, 4)}` : <Tag color="warning">Chưa khai</Tag>) },
            { title: 'Ngày tuyển dụng', key: 'td', width: 130, render: (_: any, r: any) => (r.ngayTuyenDung ? formatDate(r.ngayTuyenDung) : '-') },
            {
              title: 'Dự kiến đủ 5 năm', key: 'dk', width: 200,
              render: (_: any, r: any) => (r.duKien
                ? <Tooltip title={r.coBhxh ? 'Theo tháng đóng BHXH ở hồ sơ' : 'Tạm tính theo ngày vào ngành - cần khai tháng đóng BHXH'}>
                    <Tag color={r.duTrongKy ? (r.coBhxh ? 'green' : 'gold') : 'default'}>{formatDate(r.duKien)}{r.duTrongKy ? (r.coBhxh ? ' - đủ trong kỳ' : ' - tạm tính') : ''}</Tag>
                  </Tooltip>
                : <Text type="secondary">Khai để tính</Text>),
            },
          ]}
        />
        </>}

        {laPctn && <>
        <Divider plain>Gợi ý CBQL/Giáo viên đến kỳ nâng phụ cấp thâm niên (+1%/năm)</Divider>
        <Space wrap style={{ marginBottom: 12 }}>
          <InputNumber value={dotNam} onChange={(v) => setDotNam(v ?? currentYear)} style={{ width: 100 }} />
          <Select
            value={dotKy}
            onChange={setDotKy}
            style={{ width: 180 }}
            options={[
              { value: 'H1', label: '6 tháng đầu năm' },
              { value: 'H2', label: '6 tháng cuối năm' },
            ]}
          />
          <Button type="primary" ghost disabled={selectedGoiYPctn.length === 0} onClick={themDaChonPctn}>
            Thêm {selectedGoiYPctn.length > 0 ? selectedGoiYPctn.length : ''} đã chọn vào đề xuất
          </Button>
        </Space>
        <Table
          dataSource={goiYPctnData}
          rowKey="id"
          size="small"
          pagination={false}
          scroll={{ x: 600, y: 240 }}
          style={{ marginBottom: 16 }}
          rowSelection={{ selectedRowKeys: selectedGoiYPctn, onChange: (keys) => setSelectedGoiYPctn(keys as string[]) }}
          locale={{ emptyText: 'Không có giáo viên/CBQL nào đến kỳ nâng PCTN trong đợt này' }}
          columns={[
            { title: 'Họ và tên', dataIndex: 'hoTen', key: 'ht' },
            { title: 'Mốc hưởng PCTN', key: 'moc', width: 130, render: (_: any, r: any) => formatDate(r.mocHuongPctn) },
            { title: 'PCTN hiện tại', key: 'pc_cu', width: 110, render: (_: any, r: any) => `${r.pctnHienTai}%` },
            { title: 'PCTN đề nghị', key: 'pc_moi', width: 120, render: (_: any, r: any) => <Tag color="green">+1% → {r.pctnMoi}%</Tag> },
            { title: 'Ngày tăng PCTN', key: 'ngay', width: 140, render: (_: any, r: any) => <><Tag color="blue">{formatDate(r.anniversaryStr)}</Tag><GhiChuHuu vc={allVienChucs.find((x) => x.id === r.id)} moc={r.anniversaryStr} /></> },
          ]}
        />
        </>}

        <Divider plain>Danh sách người trong đề xuất</Divider>
        <Space style={{ marginBottom: 12 }} wrap>
          <Select showSearch style={{ width: 260 }} placeholder="Chọn người để thêm..." options={vcOptions} onSelect={(v: string | undefined) => addVC(v)} filterOption={(input, opt) => (opt?.label as string ?? '').toLowerCase().includes(input.toLowerCase())} value={undefined} />
          <span>{chiTiet.length} người đã thêm</span>
          {(laPctn || laLanDau) && <Text type="secondary">Chỉ CBQL và giáo viên (nhân viên không hưởng PCTN)</Text>}

        </Space>

        <Table dataSource={chiTiet} columns={detailCols} rowKey="vienChucId" size="small" pagination={false} scroll={{ x: laLanDau ? 1400 : laPctn ? 900 : (canMinhChung ? 1780 : 1590) }} style={{ marginBottom: 16 }} />

        <Space wrap>
          {coXuatKiemTra && <Button icon={<FileExcelOutlined />} onClick={xuatKiemTra}>Xuất danh sách kiểm tra (Excel)</Button>}
          <Button htmlType="submit">Lưu bản nháp</Button>
          {dxSua && <NutXoaPhieuNhap dx={dxSua} sauKhiXoa={() => navigate(trangDanhSachCuaLoai(dxSua.loai), { replace: true })} />}
          <Button type="primary" icon={<SendOutlined />} onClick={() => form.validateFields().then((v) => onFinish(v, true))}>
            {dxSua && laTraLaiTruong(dxSua) ? 'Lưu & Trình lại' : 'Lưu & Nộp ngay'}
          </Button>
        </Space>
      </Form>
      {dangKhai !== null && chiTiet[dangKhai]?.lanDau && (
        <KhaiLanDauModal
          ten={(() => { const v = allVienChucs.find((x) => x.id === chiTiet[dangKhai].vienChucId); return v ? `${v.ho} ${v.ten}` : '' })()}
          khai={chiTiet[dangKhai].lanDau!}
          denNgay={dotRange.end}
          loaiDonVi={allDonVis.find((d) => d.id === allVienChucs.find((x) => x.id === chiTiet[dangKhai].vienChucId)?.donViId)?.loai}
          onHuy={() => setDangKhai(null)}
          onLuu={(k) => {
            const cuoi = dongCuoi(k.quaTrinh)
            const cu = chiTiet[dangKhai]
            updateChiTiet(dangKhai, {
              lanDau: k, pctnMoi: cuoi?.tyLe ?? 0, ngayHieuLuc: cuoi?.thoiGianHuong ?? '',
              // Ghi chú tự sinh thì cập nhật theo khai báo mới; ghi chú đã sửa tay thì giữ
              ghiChu: !cu.ghiChu || cu.ghiChu === ghiChuMacDinh(cu.lanDau!) ? ghiChuMacDinh(k) : cu.ghiChu,
            })
            setDangKhai(null)
          }}
        />
      )}
    </Card>
  )
}

/** Kế toán khai báo xếp phụ cấp thâm niên lần đầu cho một người; hệ thống gợi ý quá trình hưởng, sửa được từng dòng */
function KhaiLanDauModal({ ten, khai, denNgay, loaiDonVi, onHuy, onLuu }: {
  ten: string; khai: KhaiPctnLanDau; denNgay: string; loaiDonVi?: string; onHuy: () => void; onLuu: (k: KhaiPctnLanDau) => void
}) {
  // Mở khai báo: chưa có giai đoạn thì dựng 1 giai đoạn từ tháng bắt đầu đóng BHXH đến nay
  const [k, setK] = useState<KhaiPctnLanDau>(() => ({ ...khai, giaiDoanBhxh: khai.giaiDoanBhxh?.length ? khai.giaiDoanBhxh : cacGiaiDoan(khai) }))
  // Sửa khai báo (giai đoạn BHXH, tập sự, ngày tuyển dụng…) thì tính lại quá trình hưởng ngay - tránh quá trình cũ
  // còn sót lại không khớp mốc đủ 5 năm; sửa trực tiếp từng dòng quá trình thì giữ nguyên
  const doi = (patch: Partial<KhaiPctnLanDau>) => setK((x) => {
    const moi = { ...x, ...patch }
    return 'quaTrinh' in patch ? moi : { ...moi, quaTrinh: goiYQuaTrinh(moi, denNgay) }
  })
  const du = ngayDu5Nam(k)
  const gd = k.giaiDoanBhxh ?? []
  // Đổi giai đoạn → tháng bắt đầu (giai đoạn sớm nhất) cập nhật theo để các nơi khác dùng
  const doiGiaiDoan = (moi: GiaiDoanBhxh[]) => doi({ giaiDoanBhxh: moi, batDauBhxh: cacGiaiDoan({ giaiDoanBhxh: moi }).at(0)?.tu })
  const doiGd = (i: number, patch: Partial<GiaiDoanBhxh>) => doiGiaiDoan(gd.map((g, j) => (j === i ? { ...g, ...patch } : g)))
  const denThang = denNgay.slice(0, 7)
  const kt = kiemTraGiaiDoan(cacGiaiDoan(k))
  const tongThang = cacGiaiDoan(k).reduce((s, g) => s + soThangGiaiDoan(g, denThang), 0)
  const khongTinh = (k.thangTapSu || 0) + (k.thangKhongTinhKhac || 0)
  const tv = (ym: string) => `${ym.slice(5, 7)}/${ym.slice(0, 4)}`
  const goiY = goiYQuaTrinh(k, denNgay)
  const lechGoiY = JSON.stringify(goiY) !== JSON.stringify(k.quaTrinh)
  const doiDong = (i: number, patch: Partial<DongQuaTrinhPctn>) => doi({ quaTrinh: k.quaTrinh.map((q, j) => (j === i ? { ...q, ...patch } : q)) })
  const d = (v?: string) => (v ? dayjs(v) : null)

  return (
    <Modal open width={860} title={`Khai báo xếp phụ cấp thâm niên lần đầu - ${ten}`} onCancel={onHuy} onOk={() => onLuu(k)} okText="Cập nhật vào phiếu" destroyOnHidden>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        title="Đủ 5 năm có đóng BHXH bắt buộc: 5%; từ năm thứ sáu mỗi năm +1% (NĐ 77/2021/NĐ-CP)."
        description="Mốc đủ 5 năm: cộng dồn các giai đoạn đóng BHXH đủ 60 tháng + thời gian tập sự + thời gian không tính khác. Không tính: tập sự (mầm non tối đa 9 tháng, tiểu học, THCS tối đa 12 tháng - ai không tập sự ghi 0); nghỉ không lương liên tục từ 01 tháng; ốm đau, thai sản vượt quy định; đi học, công tác quá hạn; bị tạm đình chỉ, tạm giữ, tạm giam."
      />
      <Row gutter={[12, 8]}>
        <Col xs={24} sm={8}><Text type="secondary" style={{ fontSize: 13 }}>Ngày tuyển dụng viên chức</Text><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} value={d(k.ngayTuyenDung)} onChange={(v) => doi({ ngayTuyenDung: v?.format('YYYY-MM-DD'), huongTu: huongTuMacDinh(v?.format('YYYY-MM-DD')) })} /></Col>
        <Col xs={24} sm={8}><Text type="secondary" style={{ fontSize: 13 }}>Trình độ chuyên môn</Text><Input value={k.trinhDo} onChange={(e) => doi({ trinhDo: e.target.value })} placeholder="VD Đại học SPMN" /></Col>
        <Col xs={24} sm={8}><Text type="secondary" style={{ fontSize: 13 }}>Ngày tốt nghiệp <Text type="danger">*</Text></Text><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} status={k.ngayTotNghiep ? undefined : 'error'} placeholder="Bắt buộc" value={d(k.ngayTotNghiep)} onChange={(v) => doi({ ngayTotNghiep: v?.format('YYYY-MM-DD') })} /></Col>
        <Col span={24}>
          <Text strong style={{ fontSize: 13.5 }}>Quá trình giảng dạy, giáo dục có đóng BHXH bắt buộc</Text>
          <Text type="secondary" style={{ fontSize: 12.5 }}> - theo sổ BHXH; đóng không liên tục (không tham gia BHXH, nghỉ không lương, thời gian làm nhân viên…) thì khai từng giai đoạn, khoảng giữa không được tính</Text>
          <Table<GiaiDoanBhxh>
            size="small" bordered pagination={false} style={{ marginTop: 6 }}
            rowKey={(_, i) => String(i)}
            dataSource={gd}
            locale={{ emptyText: 'Chưa khai - bấm Thêm giai đoạn' }}
            columns={[
              { title: 'TT', key: 'tt', width: 44, align: 'center', render: (_, __, i) => i + 1 },
              { title: 'Từ tháng', key: 'tu', width: 130, render: (_, g, i) => <DatePicker size="small" picker="month" format="MM/YYYY" value={g.tu ? dayjs(`${g.tu}-01`) : null} onChange={(v) => doiGd(i, { tu: v?.format('YYYY-MM') ?? '' })} style={{ width: 110 }} /> },
              { title: 'Đến tháng', key: 'den', width: 130, render: (_, g, i) => <DatePicker size="small" picker="month" format="MM/YYYY" placeholder="Đến nay" value={g.den ? dayjs(`${g.den}-01`) : null} onChange={(v) => doiGd(i, { den: v?.format('YYYY-MM') })} style={{ width: 110 }} /> },
              { title: 'Số tháng', key: 'so', width: 80, align: 'center', render: (_, g) => (g.tu ? soThangGiaiDoan(g, denThang) : '') },
              { title: 'Nội dung (chức danh, đơn vị)', key: 'nd', render: (_, g, i) => <Input size="small" value={g.noiDung} onChange={(e) => doiGd(i, { noiDung: e.target.value })} placeholder="VD Giáo viên hợp đồng Trường MN A" /> },
              { title: '', key: 'x', width: 40, render: (_, __, i) => <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => doiGiaiDoan(gd.filter((_, j) => j !== i))} /> },
            ]}
          />
          <Space wrap size={[12, 4]} style={{ marginTop: 6 }}>
            <Button size="small" icon={<PlusOutlined />} onClick={() => doiGiaiDoan([...gd, { tu: '' }])}>Thêm giai đoạn</Button>
            <Text style={{ fontSize: 13 }}>Cộng dồn đến {tv(denThang)}: <b>{tongThang}</b> tháng{khongTinh ? `, trừ ${khongTinh} tháng không tính còn ${Math.max(0, tongThang - khongTinh)} tháng` : ''}</Text>
            {kt.gianDoan.map((g) => <Tag key={g.tu} color="orange">Gián đoạn {tv(g.tu)} - {tv(g.den)} ({g.soThang} tháng, không tính)</Tag>)}
            {kt.chongLan && <Tag color="red">Các giai đoạn bị chồng thời gian - kiểm tra lại</Tag>}
            {kt.moGiua && <Tag color="red">Giai đoạn chưa ghi tháng kết thúc nhưng vẫn còn giai đoạn sau</Tag>}
          </Space>
          {/* Đối chiếu với dòng "Tổng thời gian tham gia" trên sổ / VNeID - bắt lỗi khai thiếu khoảng gián đoạn */}
          <div style={{ marginTop: 8, padding: '6px 10px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6 }}>
            <Space wrap size={[8, 4]} align="center">
              <Text style={{ fontSize: 13 }}>Tổng thời gian tham gia BHXH trên sổ / VNeID:</Text>
              <InputNumber size="small" min={0} max={60} style={{ width: 70 }} value={k.tongBhxhSo?.nam} onChange={(v) => doi({ tongBhxhSo: v == null ? undefined : { nam: v, thang: k.tongBhxhSo?.thang, denThang: k.tongBhxhSo?.denThang ?? denThang } })} />
              <Text style={{ fontSize: 13 }}>năm</Text>
              <InputNumber size="small" min={0} max={11} style={{ width: 64 }} placeholder="-" disabled={k.tongBhxhSo == null} value={k.tongBhxhSo?.thang} onChange={(v) => k.tongBhxhSo && doi({ tongBhxhSo: { ...k.tongBhxhSo, thang: v ?? undefined } })} />
              <Text style={{ fontSize: 13 }}>tháng, tính đến tháng</Text>
              <DatePicker size="small" picker="month" format="MM/YYYY" style={{ width: 110 }} disabled={k.tongBhxhSo == null} value={k.tongBhxhSo?.denThang ? dayjs(`${k.tongBhxhSo.denThang}-01`) : null} onChange={(v) => k.tongBhxhSo && v && doi({ tongBhxhSo: { ...k.tongBhxhSo, denThang: v.format('YYYY-MM') } })} />
            </Space>
            {(() => {
              const dc = doiChieuTongBhxh(k)
              if (!dc) return <Text type="secondary" style={{ display: 'block', fontSize: 12.5 }}>Bắt buộc khi trình phiếu. Sổ chỉ ghi số năm thì để trống ô tháng; "tính đến" là tháng in sổ hoặc chụp màn hình VNeID.</Text>
              return <Text type={dc.nhieuHon ? 'danger' : dc.itHon ? 'warning' : 'success'} style={{ display: 'block', fontSize: 13 }}>{dc.moTa}</Text>
            })()}
          </div>
        </Col>
        <Col xs={12} sm={4}><Text type="secondary" style={{ fontSize: 13 }}>Tập sự (tháng)</Text><InputNumber min={0} max={tapSuToiDa(loaiDonVi)} style={{ width: '100%' }} value={k.thangTapSu} onChange={(v) => doi({ thangTapSu: v ?? 0 })} /></Col>
        <Col xs={12} sm={4}><Text type="secondary" style={{ fontSize: 13 }}>Không tính khác (tháng)</Text><InputNumber min={0} max={240} style={{ width: '100%' }} value={k.thangKhongTinhKhac} onChange={(v) => doi({ thangKhongTinhKhac: v ?? 0 })} /></Col>
        <Col xs={24} sm={8}><Text type="secondary" style={{ fontSize: 13 }}>Lý do không tính khác</Text><Input value={k.lyDoKhongTinh} onChange={(e) => doi({ lyDoKhongTinh: e.target.value })} placeholder="VD Đi học quá hạn 6 tháng (vẫn đóng BHXH)" disabled={!k.thangKhongTinhKhac} /></Col>
        <Col xs={24} sm={8}><Text type="secondary" style={{ fontSize: 13 }}>Được hưởng từ ngày</Text><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} value={d(k.huongTu)} onChange={(v) => doi({ huongTu: v?.format('YYYY-MM-DD') })} /></Col>
        <Col xs={24} sm={16} style={{ display: 'flex', alignItems: 'flex-end' }}>
          <Text>Đủ 5 năm tính hưởng: <b>{du ? formatDate(du) : '-'}</b>{du && du > denNgay && <Text type="danger"> - sau kỳ xét (hết {formatDate(denNgay)})</Text>}</Text>
        </Col>
      </Row>
      <Divider plain style={{ margin: '12px 0' }}>Quá trình hưởng đến hết {formatDate(denNgay)}</Divider>
      {lechGoiY && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 8 }}
          title={`Khác với gợi ý theo khai báo (${goiY.length ? goiY.map((q) => `${q.tyLe}% từ ${formatDate(q.thoiGianHuong)}`).join('; ') : 'chưa đủ 5 năm'})`}
          action={<Button size="small" icon={<SyncOutlined />} onClick={() => doi({ quaTrinh: goiY })}>Dùng gợi ý</Button>}
        />
      )}
      <Table<DongQuaTrinhPctn>
        size="small"
        bordered
        pagination={false}
        rowKey={(_, i) => String(i)}
        dataSource={k.quaTrinh}
        locale={{ emptyText: 'Chưa có - khai đủ thông tin hoặc bấm Thêm dòng' }}
        columns={[
          { title: 'Tỷ lệ (%)', key: 'tl', width: 110, render: (_, q, i) => <InputNumber size="small" min={5} max={100} value={q.tyLe} onChange={(v) => doiDong(i, { tyLe: v ?? 5 })} /> },
          { title: 'Mốc xét nâng thâm niên', key: 'mx', render: (_, q, i) => <DatePicker size="small" format="DD/MM/YYYY" value={d(q.mocXet)} onChange={(v) => doiDong(i, { mocXet: v?.format('YYYY-MM-DD') ?? '' })} /> },
          { title: 'Thời gian hưởng', key: 'th', render: (_, q, i) => <DatePicker size="small" format="DD/MM/YYYY" value={d(q.thoiGianHuong)} onChange={(v) => doiDong(i, { thoiGianHuong: v?.format('YYYY-MM-DD') ?? '' })} /> },
          { title: '', key: 'x', width: 44, render: (_, __, i) => <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => doi({ quaTrinh: k.quaTrinh.filter((_, j) => j !== i) })} /> },
        ]}
      />
      <Button size="small" icon={<PlusOutlined />} style={{ marginTop: 8 }} onClick={() => {
        const c = dongCuoi(k.quaTrinh)
        const moc = c ? dayjs(c.mocXet).add(1, 'year').format('YYYY-MM-DD') : du ?? dayjs().format('YYYY-MM-DD')
        doi({ quaTrinh: [...k.quaTrinh, { tyLe: c ? c.tyLe + 1 : 5, mocXet: moc, thoiGianHuong: moc }] })
      }}>Thêm dòng</Button>
      <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
        Dòng cuối là mức đang hưởng; các dòng trước là thời gian truy lĩnh.
      </Text>
    </Modal>
  )
}

/** Người nghỉ hưu sau mốc nâng (trong cùng năm): ghi chú ngày nghỉ hưu ở danh sách gợi ý */
function GhiChuHuu({ vc, moc }: { vc?: VienChuc; moc: string }) {
  if (!vc || !nghiHuuSauMoc(vc, moc)) return null
  return <div><Text type="warning" style={{ fontSize: 12.5 }}>{ghiChuNghiHuu(vc)}</Text></div>
}
