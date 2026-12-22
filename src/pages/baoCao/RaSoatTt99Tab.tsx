import { type ReactNode, useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { Alert, App, Button, Card, Checkbox, Collapse, DatePicker, Drawer, Empty, Input, InputNumber, Popconfirm, Popover, Select, Space, Steps, Table, Tabs, Tag, Tooltip, Typography } from 'antd'
import { FileExcelOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { useAuth } from '@/hooks/useAuth'
import { usePhamVi } from '@/hooks/usePhamVi'
import { soNgayDenHan } from '@/hooks/useRaSoatCanLam'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useRaSoatTt100Store, dotDangMo } from '@/store/raSoatTt100Store'
import { type ChucDanhTra, KHOI, MON_GIANG_DAY, TEN_CAP, fmt, idQuyMo, soSanhTruong, tinhDinhMuc } from '@/utils/dinhMuc'
import { CAN_CU_MAC_DINH, TIET_TT99, phanHieuMacDinh, tinhDinhMucTt100 } from '@/utils/dinhMucTt100'
import {
  type CapPhoThong, type DongMonTt99, type KetQuaTruongTt99, type NguoiTt99,
  type DongThucDay, NHIEM_VU_TT99, SO_TUAN_THUC_DAY, TEN_CANH_BAO, TIEN_TO_HD, bangThucDay, chenDongHopDong, ghiChuHopDong, giaiThichChenhTong, nhanSuTt99, monKhaiTt99, phanCongMacDinh, tenNhiemVu, tietDayThemTheoMon, tietNhiemVuMacDinh, tinhTruongTt99,
} from '@/utils/cheDoTt99'
import { type DongQuyDinh, hieuTruongQuyetDinh, thongTuAnDinh } from '@/utils/quyDinhTietTt99'
import { BUOI_2, CBQL_DAY, NOI_DUNG_BUOI_2, type TietKhoi, MON_THEO_LOP, TIET_2_BUOI, TIET_CHUNG, congKhoi, tietMonTheoQuyMo, tietTungKhoi } from '@/utils/tietTheoQuyMo'
import { khoangThang } from '@/utils/nghiThaiSanTt99'
import { BangNghiThaiSan, type DongNghi, ModalNghiThaiSan } from '@/components/NghiThaiSanTt99'
import { xuatExcelTt99 } from '@/utils/bieuTt99Excel'
import { hanTt99Cua, idXacNhan } from '@/types/raSoatTt100'
import { type GvHopDongTt99, type LoaiHopDongTt99, type PhanCongGv, type PhanCongTt99, type TietBuoi2, LOAI_HOP_DONG_TT99 } from '@/types/cheDoTt99'
import type { DonVi } from '@/types/donVi'
import type { QuyMoTruong } from '@/types/quyMo'
import { formatDate } from '@/utils/helpers'

const { Text } = Typography
const MAU_VUOT = '#cf1322'
const MAU_THIEU = '#1d4ed8'
/** Môn dạy thêm (từ môn thứ 2) của giáo viên THCS: nền cam nhạt để phân biệt với môn chính */
const MAU_MON_THEM = { background: '#fff3e0', color: '#9a3412', borderRadius: 4, padding: '2px 6px' } as const

const oChenh = (v: number | null) => {
  if (v == null) return <Text type="secondary">-</Text>
  if (Math.abs(v) < 0.05) return '0'
  return <b style={{ color: v > 0 ? MAU_VUOT : MAU_THIEU }}>{v > 0 ? '+' : '-'}{fmt(Math.abs(v))}</b>
}
const so = (v: number | null | undefined) => (v == null || v === 0 ? '' : fmt(v))

interface TruongTt99 { dv: DonVi; cap: CapPhoThong; tongLop: number; soPhanHieu: number; daKhaiQuyMo: boolean; ban?: PhanCongTt99; kq: KetQuaTruongTt99; qm: QuyMoTruong }

type DongNguoi = { k: string; laTong: true } | (NguoiTt99 & { k: string; laTong?: false })

/** Bảng từng người: định mức, tiết dạy, kiêm nhiệm, tiết giảm, tổng, vượt / chưa đủ. `onDoi` có thì cho nhập. */
/** Thêm giáo viên hợp đồng chưa có trong hồ sơ nhân sự (thỉnh giảng, liên kết, hợp đồng trường) vào danh sách rà soát */
function ThemHopDong({ cap, onThem }: { cap: CapPhoThong; onThem: (x: GvHopDongTt99) => void }) {
  const [hoTen, setHoTen] = useState('')
  const [mon, setMon] = useState<string | undefined>()
  const [loai, setLoai] = useState<LoaiHopDongTt99>('HOP_DONG_TRUONG')
  const [ghiChu, setGhiChu] = useState('')
  const dsMon = MON_GIANG_DAY[cap].filter((m) => m.ma !== 'TONG_PHU_TRACH')
  const them = () => {
    if (!hoTen.trim() || !mon) return
    onThem({ id: Date.now().toString(36), hoTen: hoTen.trim(), mon, loai, ghiChu: ghiChu.trim() || undefined })
    setHoTen(''); setGhiChu('')
  }
  return (
    <Space wrap size={6} style={{ marginBottom: 8 }}>
      <Text strong>Giáo viên hợp đồng chưa có trong hồ sơ:</Text>
      <Input size="small" style={{ width: 190 }} placeholder="Họ và tên" value={hoTen} onChange={(e) => setHoTen(e.target.value)} />
      <Select size="small" style={{ width: 150 }} placeholder="Môn dạy" value={mon} onChange={setMon} options={dsMon.map((m) => ({ value: m.ma, label: m.ten }))} />
      <Select size="small" style={{ width: 230 }} value={loai} onChange={setLoai} options={Object.entries(LOAI_HOP_DONG_TT99).map(([value, label]) => ({ value, label }))} />
      <Input size="small" style={{ width: 220 }} placeholder="Ghi chú (đơn vị ký, thời hạn...)" value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />
      <Button size="small" type="primary" ghost disabled={!hoTen.trim() || !mon} onClick={them}>Thêm vào danh sách</Button>
    </Space>
  )
}

function BangNguoi({ kq, cap, soPhanHieu, onDoi, hopDong, onXoaHd }: {
  kq: KetQuaTruongTt99; cap: CapPhoThong; soPhanHieu: number; onDoi?: (id: string, patch: Partial<PhanCongGv>) => void
  /** Giáo viên hợp đồng ngoài hồ sơ trong bản khai - để ghi chú loại hợp đồng; onXoaHd có thì cho xóa */
  hopDong?: GvHopDongTt99[]; onXoaHd?: (id: string) => void
}) {
  const tong = (f: (n: NguoiTt99) => number) => Math.round(kq.nguoi.reduce((s, n) => s + f(n), 0) * 10) / 10
  const laCbql = (n: NguoiTt99) => n.vaiTro === 'HT' || n.vaiTro === 'PHT'
  const dsMon = monKhaiTt99(cap)
  const tenMonKhai = (ma: string) => dsMon.find((m) => m.ma === ma)?.ten ?? ma
  // Độ rộng cột: chế độ nhập cần chỗ cho ô nhập; chế độ chỉ xem (Phòng VHXH bấm Chi tiết) co hẹp cho vừa màn hình
  const w = (nhap: number, xem: number) => (onDoi ? nhap : xem)
  const laTh = cap === 'TIEU_HOC'
  // Tiểu học: lưu Tiết dạy = buổi 1 + buổi 2 (giữ cách lưu cũ), màn hình tách hai cột nhập
  const buoi1 = (tietDay: number | null | undefined, b2: number | undefined) => (tietDay == null ? null : Math.round((tietDay - (b2 ?? 0)) * 10) / 10)
  const cot: ColumnsType<DongNguoi> = [
    { title: 'STT', key: 'stt', width: w(48, 36), align: 'center', render: (_, n, i) => (n.laTong ? '' : i) },
    {
      title: 'Họ và tên', key: 'ten', width: w(190, 150), fixed: 'left',
      render: (_, n) => {
        if (n.laTong) return <b>CỘNG ({kq.soNguoi} người)</b>
        const hd = ghiChuHopDong(n.vc, hopDong)
        const ngoai = n.vc.id.startsWith(TIEN_TO_HD)
        return (
          <>
            <span>{n.vc.ho} {n.vc.ten}</span>
            {hd && (
              <div style={{ lineHeight: '18px' }}>
                <Tooltip title={ngoai ? 'Giáo viên hợp đồng trường thêm ở bản khai, chưa có trong hồ sơ nhân sự' : 'Loại lao động theo hồ sơ nhân sự'}>
                  <Tag color="purple" style={{ fontSize: 11, lineHeight: '16px', marginInlineEnd: 4, whiteSpace: 'normal' }}>{hd}</Tag>
                </Tooltip>
                {ngoai && onXoaHd && (
                  <Popconfirm title="Bỏ giáo viên này khỏi danh sách rà soát?" onConfirm={() => onXoaHd(n.vc.id.slice(TIEN_TO_HD.length))}>
                    <Button size="small" type="link" danger style={{ padding: 0, height: 18 }}>Bỏ</Button>
                  </Popconfirm>
                )}
              </div>
            )}
          </>
        )
      },
    },
    { title: 'Vị trí, môn dạy', key: 'mon', width: w(140, 100), render: (_, n) => (n.laTong ? '' : n.tenMon) },
    {
      title: 'Định mức', key: 'dm', width: w(78, 52), align: 'center',
      render: (_, n) => (n.laTong ? fmt(tong((x) => x.dinhMuc)) : <Tooltip title={n.canCuDinhMuc}><span>{n.dinhMuc}</span></Tooltip>),
    },
    ...(dsMon.length ? [{
      title: <Tooltip title="Môn chính theo vị trí việc làm giữ nguyên. Ghi số tiết môn chính, dạy thêm môn nào thì chọn thêm môn đó và ghi số tiết - chỉ để tính tiết; cột Số tiết thực dạy tự cộng. Giáo dục địa phương, Hoạt động trải nghiệm, hướng nghiệp (kể cả sinh hoạt lớp, sinh hoạt dưới cờ) khai thành môn riêng">Môn dạy (tiết/tuần)</Tooltip>,
      key: 'monDay', width: w(250, 140),
      render: (_: unknown, n: DongNguoi) => {
        if (n.laTong) return ''
        const ds = n.pc.tietTheoMon ?? []
        // Môn chính theo vị trí việc làm: luôn giữ, không bỏ được; các môn khác thêm vào chỉ để tính tiết
        const chinh = n.vaiTro === 'GV' && dsMon.some((m) => m.ma === n.mon) ? n.mon : undefined
        const tietChinh = chinh ? (ds.find((x) => x.ma === chinh)?.tiet ?? (ds.length ? 0 : n.pc.tietDay)) : undefined
        const khac = ds.filter((x) => x.ma !== chinh)
        if (!onDoi) {
          const ke = [...(chinh && tietChinh != null ? [{ ma: chinh, tiet: tietChinh }] : []), ...khac]
          return ke.length > 1 || khac.length ? ke.map((x) => <div key={x.ma} style={x.ma === chinh ? undefined : { ...MAU_MON_THEM, marginTop: 2 }}>{tenMonKhai(x.ma)} ({fmt(x.tiet)})</div>) : ''
        }
        const cong = (moi: { ma: string; tiet: number }[]) => Math.round(moi.reduce((a, x) => a + (x.tiet || 0), 0) * 10) / 10
        const ghi = (tChinh: number | undefined, moiKhac: { ma: string; tiet: number }[]) => {
          if (chinh && tChinh == null && !moiKhac.length) return onDoi(n.vc.id, { tietTheoMon: undefined, tietDay: undefined })
          const moi = [...(chinh ? [{ ma: chinh, tiet: tChinh ?? 0 }] : []), ...moiKhac]
          onDoi(n.vc.id, moi.length ? { tietTheoMon: moi, tietDay: cong(moi) } : { tietTheoMon: undefined })
        }
        const dongMon = (ma: string, tiet: number | undefined, doi: (v: number | null) => void, laChinh = false) => (
          <div key={ma} style={{ marginTop: laChinh ? 0 : 4, fontSize: laChinh ? undefined : 12, display: 'flex', alignItems: 'center', gap: 6, ...(laChinh ? {} : MAU_MON_THEM) }}>
            <span style={{ flex: 1 }}>{tenMonKhai(ma)}{laChinh && <Text type="secondary" style={{ fontSize: 12 }}> (môn chính)</Text>}</span>
            <InputNumber size="small" min={0} max={40} step={1} precision={0} style={{ width: 62 }} value={tiet} onChange={doi} status={laChinh && tiet == null ? 'warning' : tiet != null && !Number.isInteger(tiet) ? 'error' : undefined} title={tiet != null && !Number.isInteger(tiet) ? `Đang lưu ${fmt(tiet)} tiết - nhập lại số nguyên` : undefined} />
          </div>
        )
        return (
          <>
            {chinh && dongMon(chinh, tietChinh, (v) => ghi(v ?? undefined, khac), true)}
            <Popover
              trigger="click" placement="rightTop" title={chinh ? 'Tích các môn dạy thêm' : 'Tích các môn dạy'}
              content={(
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 16px', width: 420 }}>
                  {dsMon.filter((o) => o.ma !== chinh).map((o) => (
                    <Checkbox
                      key={o.ma} checked={khac.some((x) => x.ma === o.ma)}
                      // Người không có môn chính: môn tích đầu tiên nhận số tiết đã khai ở cột Tiết dạy
                      onChange={(e) => ghi(tietChinh, e.target.checked ? [...khac, { ma: o.ma, tiet: !chinh && !khac.length ? (n.pc.tietDay ?? 0) : 0 }] : khac.filter((x) => x.ma !== o.ma))}
                    >{o.ten}</Checkbox>
                  ))}
                </div>
              )}
            >
              <Button size="small" type="dashed" block style={{ marginTop: chinh ? 4 : 0 }}>{khac.length ? `Môn dạy thêm: ${khac.length} - chọn lại` : chinh ? 'Tích chọn môn dạy thêm' : 'Tích chọn môn dạy'}</Button>
            </Popover>
            {khac.map((x) => dongMon(x.ma, x.tiet, (v) => ghi(tietChinh, khac.map((y) => (y.ma === x.ma ? { ...y, tiet: v ?? 0 } : y)))))}
          </>
        )
      },
    }] : []),
    laTh ? {
      title: <Tooltip title="Số tiết dạy các môn theo chương trình (buổi 1), không gồm tiết buổi 2 và tiết dạy thay">Số tiết dạy theo Chương trình (buổi 1)</Tooltip>,
      key: 'day', width: w(100, 64), align: 'center',
      render: (_, n) => {
        if (n.laTong) return fmt(tong((x) => (x.nghi ? x.nghi.chuaThay : buoi1(x.tietDay, x.tietBuoi2) ?? 0))) // người nghỉ: chỉ cộng phần chưa có người dạy thay
        const v = buoi1(n.tietDay, n.tietBuoi2)
        if (!onDoi) return v == null ? <Text type="secondary">chưa khai</Text> : fmt(v)
        return (
          <InputNumber
            size="small" min={0} max={60} step={1} precision={0} style={{ width: 70 }} value={buoi1(n.pc.tietDay, n.pc.tietBuoi2)}
            onChange={(b1) => onDoi(n.vc.id, { tietDay: b1 == null ? (n.pc.tietBuoi2 || undefined) : b1 + (n.pc.tietBuoi2 ?? 0) })}
            status={n.tietDay == null ? 'warning' : n.canhBao.includes('BUOI_2_QUA') || !Number.isInteger(n.tietDay) ? 'error' : undefined}
          />
        )
      },
    } : {
      title: 'Số tiết thực dạy', key: 'day', width: w(88, 60), align: 'center',
      render: (_, n) => {
        if (n.laTong) return fmt(tong((x) => (x.nghi ? x.nghi.chuaThay : x.tietDay ?? 0))) // người nghỉ: chỉ cộng phần chưa có người dạy thay
        if (!onDoi) return n.tietDay == null ? <Text type="secondary">chưa khai</Text> : fmt(n.tietDay)
        if (n.pc.tietTheoMon?.length || (n.vaiTro === 'GV' && dsMon.some((m) => m.ma === n.mon))) return n.tietDay == null ? <Text type="warning">chưa khai</Text> : <Tooltip title="Tự cộng từ môn chính và các môn dạy thêm ở cột Môn dạy"><b>{fmt(n.tietDay)}</b></Tooltip>
        return <InputNumber size="small" min={0} max={60} step={1} precision={0} style={{ width: 70 }} value={n.pc.tietDay} onChange={(v) => onDoi(n.vc.id, { tietDay: v ?? undefined })} status={n.tietDay == null ? 'warning' : !Number.isInteger(n.tietDay) ? 'error' : undefined} title={n.tietDay != null && !Number.isInteger(n.tietDay) ? `Đang lưu ${fmt(n.tietDay)} tiết - nhập lại số nguyên` : undefined} />
      },
    },
    ...(cap === 'TIEU_HOC' ? [{
      title: <Tooltip title="Tiết dạy tăng cường buổi 2 (củng cố, ngoại ngữ, nghệ thuật, STEM, kỹ năng sống...), cộng thêm vào buổi 1">Số tiết dạy tăng cường (buổi 2)</Tooltip>,
      key: 'b2', width: w(100, 64), align: 'center' as const,
      render: (_: unknown, n: DongNguoi) => {
        if (n.laTong) return so(tong((x) => (x.nghi ? 0 : x.tietBuoi2 ?? 0)))
        if (!onDoi) return so(n.tietBuoi2 ?? 0)
        const b1 = buoi1(n.pc.tietDay, n.pc.tietBuoi2)
        return <InputNumber size="small" min={0} max={60} step={1} precision={0} style={{ width: 70 }} value={n.pc.tietBuoi2} onChange={(v) => onDoi(n.vc.id, { tietBuoi2: v || undefined, tietDay: b1 == null && !v ? undefined : (b1 ?? 0) + (v ?? 0) })} />
      },
    }] : []),
    {
      title: 'Kiêm nhiệm (tiết giảm/tuần)', key: 'nv', width: w(270, 160),
      render: (_, n) => {
        if (n.laTong) return ''
        const nv = n.pc.nhiemVu ?? []
        if (!onDoi) return nv.length ? nv.map((x) => `${tenNhiemVu(x.ma)} (${fmt(x.tiet)})`).join('; ') : ''
        return (
          <>
            <Select
              mode="multiple" size="small" style={{ width: '100%' }} placeholder="Không kiêm nhiệm" optionFilterProp="label" value={nv.map((x) => x.ma)}
              options={NHIEM_VU_TT99.map((o) => ({ value: o.ma, label: o.ten, title: o.canCu }))}
              onChange={(ds: string[]) => onDoi(n.vc.id, { nhiemVu: ds.map((ma) => nv.find((x) => x.ma === ma) ?? { ma, tiet: tietNhiemVuMacDinh(ma) }) })}
            />
            {nv.map((x) => (
              <div key={x.ma} style={{ marginTop: 4, fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ flex: 1 }}>{tenNhiemVu(x.ma)}</span>
                <InputNumber size="small" min={0} max={20} style={{ width: 62 }} value={x.tiet} onChange={(v) => onDoi(n.vc.id, { nhiemVu: nv.map((y) => (y.ma === x.ma ? { ...y, tiet: v ?? 0 } : y)) })} />
              </div>
            ))}
          </>
        )
      },
    },
    { title: 'Giảm kiêm nhiệm', key: 'giam', width: w(76, 60), align: 'center', render: (_, n) => (n.laTong ? so(tong((x) => x.giamKiem)) : so(n.giamKiem)) },
    {
      title: 'Nuôi con dưới 12 tháng', key: 'con', width: w(86, 56), align: 'center',
      render: (_, n) => {
        if (n.laTong) return so(tong((x) => x.giamConNho))
        if (laCbql(n) || n.vc.gioiTinh !== 'NU' || n.nghi) return ''
        if (!onDoi) return so(n.giamConNho)
        return <Checkbox checked={!!n.pc.conNho} onChange={(e) => onDoi(n.vc.id, { conNho: e.target.checked })}>{n.giamConNho ? `-${n.giamConNho}` : ''}</Checkbox>
      },
    },
    {
      title: <Tooltip title={`Tiết quy đổi khác tính trung bình/tuần (Điều 13): bồi dưỡng học sinh giỏi, dạy minh họa, báo cáo viên, ${cap === 'TIEU_HOC' ? 'hoạt động trải nghiệm' : 'hoạt động trải nghiệm, hướng nghiệp'} quy mô khối, trường...; tiết dạy liên trường`}>Quy đổi khác</Tooltip>,
      key: 'khac', width: w(88, 60), align: 'center',
      render: (_, n) => {
        if (n.laTong) return so(tong((x) => x.tietKhac))
        if (!onDoi) return so(n.tietKhac)
        return <InputNumber size="small" min={0} max={30} step={0.5} style={{ width: 70 }} value={n.pc.tietKhac} status={n.canhBao.includes('NHAP_QUY_DOI') ? 'error' : undefined} onChange={(v) => onDoi(n.vc.id, { tietKhac: v ?? undefined })} />
      },
    },
    {
      title: <Tooltip title="Tiết/tuần đang dạy thay người nghỉ thai sản tại thời điểm rà soát, cộng nguyên vào tổng. Khi người nghỉ đi làm lại, hiệu trưởng phân công lại và trường khai lại">Dạy thay</Tooltip>,
      key: 'thay', width: w(76, 56), align: 'center',
      render: (_, n) => (n.laTong ? so(tong((x) => x.tietThay)) : so(n.tietThay)),
    },
    {
      title: <Tooltip title="Buổi 1 + buổi 2 + dạy thay">Tổng tiết dạy</Tooltip>, key: 'tongDay', width: w(70, 56), align: 'center',
      render: (_, n) => {
        const v = (x: NguoiTt99) => (x.nghi ? x.nghi.chuaThay : x.tietDay == null ? null : x.tietDay + x.tietThay)
        return n.laTong ? fmt(tong((x) => v(x) ?? 0)) : v(n) == null ? '' : <b>{fmt(v(n)!)}</b>
      },
    },
    {
      title: <Tooltip title="Giảm kiêm nhiệm + nuôi con dưới 12 tháng + quy đổi khác">Tổng kiêm nhiệm</Tooltip>, key: 'tongKn', width: w(76, 60), align: 'center',
      render: (_, n) => (n.laTong ? so(tong((x) => x.giamKiem + x.giamConNho + x.tietKhac)) : so(n.giamKiem + n.giamConNho + n.tietKhac)),
    },
    { title: laTh ? <Tooltip title="Tổng tiết dạy + Tổng kiêm nhiệm, so với định mức">Tổng</Tooltip> : 'Tổng', key: 'tong', width: w(64, 52), align: 'center', render: (_, n) => (n.laTong ? fmt(tong((x) => x.tong ?? 0)) : n.tong == null ? '' : <b>{fmt(n.tong)}</b>) },
    { title: 'Vượt (+) / chưa đủ (-)', key: 'chenh', width: w(84, 60), align: 'center', render: (_, n) => (n.laTong ? oChenh(tong((x) => x.chenh ?? 0)) : oChenh(n.chenh)) },
    {
      title: 'Lưu ý', key: 'cb', width: w(240, 160),
      render: (_, n) => {
        if (n.laTong) return ''
        return (
          <Space size={[4, 4]} wrap>
            {n.canhBao.map((c) => <Tooltip key={c} title={TEN_CANH_BAO[c].moTa}><Tag color={TEN_CANH_BAO[c].mau} style={{ marginInlineEnd: 0 }}>{TEN_CANH_BAO[c].ten}</Tag></Tooltip>)}
            {n.pc.nghiThaiSan && <div style={{ fontSize: 12 }}>Nghỉ {khoangThang(n.pc.nghiThaiSan)}{n.nghi ? `; dạy thay: ${n.nghi.khai.dayThay.map((x) => `${x.ten} ${fmt(x.tiet)} tiết`).join(', ') || 'chưa bố trí'}` : ''}</div>}
            {n.nhanThay.map((x) => <div key={x.nguoiNghi + x.tu} style={{ fontSize: 12 }}>Dạy thay {x.nguoiNghi} {fmt(x.tiet)} tiết/tuần {khoangThang(x)}</div>)}
            {onDoi && cap === 'TIEU_HOC' && n.vaiTro !== 'GV' && !n.nghi && !!n.tietDay && !n.tietKhac && (
              <>
                <Checkbox checked={!!n.pc.dayTrucTiep} onChange={(e) => onDoi(n.vc.id, { dayTrucTiep: e.target.checked || undefined })}>Có dạy trực tiếp trên lớp</Checkbox>
                {!n.pc.dayTrucTiep && <Button size="small" onClick={() => onDoi(n.vc.id, { tietDay: 0, tietBuoi2: undefined, tietKhac: n.tietDay! })}>Không dạy: chuyển sang Quy đổi</Button>}
              </>
            )}
            {n.vaiTro === 'PHT' && soPhanHieu === 0 && (onDoi
              ? <Checkbox checked={!!n.pc.diemTruong} onChange={(e) => onDoi(n.vc.id, { diemTruong: e.target.checked })}>Phụ trách điểm trường</Checkbox>
              : n.pc.diemTruong ? <Text type="secondary">Phụ trách điểm trường</Text> : null)}
          </Space>
        )
      },
    },
  ]
  // Tiểu học: buổi 1, buổi 2, dạy thay → Tổng tiết dạy; kiêm nhiệm → Tổng kiêm nhiệm; Tổng = hai phần cộng lại
  const theoKey = (k: string) => cot.find((c) => c.key === k)!
  const thuTu = laTh
    ? ['stt', 'ten', 'mon', 'dm', 'day', 'b2', 'thay', 'tongDay', 'nv', 'giam', 'con', 'khac', 'tongKn', 'tong', 'chenh', 'cb']
    : cot.map((c) => String(c.key)).filter((k) => k !== 'tongDay' && k !== 'tongKn')
  // Tô nền nhóm cột: tiết dạy (cam), kiêm nhiệm (tím), tổng và vượt (xanh lá); cột đầu mỗi nhóm có vạch kẻ
  const NHOM: Record<string, string> = { monDay: 'cn-day', day: 'cn-day', b2: 'cn-day', thay: 'cn-day', tongDay: 'cn-day', nv: 'cn-kn', giam: 'cn-kn', con: 'cn-kn', khac: 'cn-kn', tongKn: 'cn-kn', tong: 'cn-tong', chenh: 'cn-tong' }
  const columns = thuTu.map((k, i) => {
    const c = theoKey(k)
    const nhom = NHOM[k]
    if (!nhom) return c
    const dau = NHOM[thuTu[i - 1]] !== nhom
    return { ...c, className: dau ? `${nhom} cn-dau` : nhom }
  })
  return (
    <Table<DongNguoi>
      className={onDoi ? 'bang-nguoi' : 'bang-nguoi bang-gon'} size="small" bordered pagination={false} rowKey="k" scroll={{ x: columns.reduce((a, c) => a + (Number(c.width) || 0), 0), y: onDoi ? 560 : undefined }} sticky={onDoi ? { offsetHeader: 0 } : undefined}
      rowClassName={(n) => (n.laTong ? 'rs-tong' : '')}
      dataSource={[{ k: 'tong', laTong: true as const }, ...kq.nguoi.map((n): DongNguoi => ({ ...n, k: n.vc.id }))]}
      columns={columns}
      footer={() => <Text type="secondary" style={{ fontSize: 12 }}>Số tiết trong 01 tuần tại thời điểm rà soát; định mức năm = định mức tuần × {SO_TUAN_THUC_DAY} tuần thực dạy. Định mức giáo viên {cap === 'THCS' ? 'THCS' : 'tiểu học'}: {cap === 'TIEU_HOC' ? 24 : 20} tiết.{laTh ? ' Tổng = Tổng tiết dạy (buổi 1 + buổi 2 + dạy thay) + Tổng kiêm nhiệm (giảm kiêm nhiệm + nuôi con dưới 12 tháng + quy đổi khác), so với định mức.' : ''}</Text>}
    />
  )
}

type DongMon = (DongMonTt99 & { tong?: boolean; truongDu?: string; truongVuot?: string })

const MAU_MUC = { DU: 'success', THEM: 'blue', THIEU: 'error', KIEM_TRA: 'warning', '': 'default' } as const

/** Đối chiếu tiết thực dạy của từng môn (tự dạy + dạy thay) với tiết cần dạy theo số lớp; không dùng định mức giáo viên */
function BangMon({ mon, cap, tietNgoaiMon, toanCap }: { mon: DongMon[]; cap: CapPhoThong; tietNgoaiMon: number; toanCap?: boolean }) {
  const ds = bangThucDay(mon, tietNgoaiMon, cap)
  if (toanCap) ds[0].ten = 'CỘNG CÁC TRƯỜNG'
  const giaiThich = giaiThichChenhTong(ds, cap, toanCap ? 'cấp' : 'trường')
  const goc = new Map(mon.map((m) => [m.ma, m]))
  const laTh = cap === 'TIEU_HOC'
  const dmTiet = TIET_TT99[cap]
  const o = (v?: number) => (v ? fmt(v) : '')
  const oCh = (v?: number) => (v == null ? '' : Math.abs(v) < 0.05 ? '0' : <b style={{ color: v > 0 ? MAU_THIEU : MAU_VUOT }}>{v > 0 ? '+' : '-'}{fmt(Math.abs(v))}</b>)
  // Độ rộng = tổng độ rộng các cột lá; Môn 150, Số GV 60, A, B, so sánh, kết quả 160, quy ra giáo viên 224, cột mở rộng 48
  const rong = 150 + 60 + (laTh ? 182 : 66) + (laTh ? 182 : 134) + (laTh ? 180 : 60) + 160 + 224 + (toanCap ? 220 : 48)
  return (
    <Table<DongThucDay>
      className="bang-mon bang-gon" size="small" bordered pagination={false} rowKey="ma" scroll={{ x: rong }}
      expandable={!toanCap ? {
        rowExpandable: (d) => !!d.nguoiDay?.length,
        expandedRowRender: (d) => (
          <div style={{ fontSize: 13 }}>
            <b>{d.ten.split(' - ')[0]}</b> - ai đang dạy, bao nhiêu tiết (cộng {fmt((d.thucDay ?? 0) - Math.min(0, d.kiem ?? 0))} tiết{d.kiem ? `, trong đó tạm tính ${fmt(-d.kiem)} tiết dạy kiêm môn không có giáo viên riêng` : ''}):
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '2px 16px', marginTop: 4 }}>
              {d.nguoiDay!.map((x, i) => <span key={x.ten + i} style={x.ngoai ? MAU_MON_THEM : undefined}>{x.ten}: <b>{fmt(x.tiet)}</b>{x.ngoai ? ` (${x.monChinh})` : ''}</span>)}
            </div>
          </div>
        ),
      } : undefined}
      rowClassName={(d) => (d.loai === 'TONG' ? 'rs-tong' : d.loai === 'HOP_DONG' ? 'rs-hd' : '')}
      dataSource={chenDongHopDong(ds)}
      footer={() => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {giaiThich.length > 0 && <div style={{ color: '#1f2937', fontSize: 13, marginBottom: 6 }}><b>Vì sao chênh lệch: </b>{giaiThich.join(' ')}</div>}
          {laTh ? 'Buổi 1 (3) so với chương trình (1), buổi 2 (4) so với nội dung buổi 2 trường ghi cho môn (2); tiết dạy thay người nghỉ thai sản nằm trong buổi 1, buổi 2 của môn. ' : 'Cột Phân công đã gồm tiết dạy thay người nghỉ thai sản (tiết của người nghỉ không tính ở người nghỉ). '}
          Quy ra số giáo viên: giáo viên của môn phải dạy đủ số tiết cần dạy (A) và còn được trừ tiết giảm (G) nên số giáo viên cần (C) = (A + G) ÷ {dmTiet} tiết (TT 99).
          {' '}(D) là số giáo viên của môn theo định mức TT 100 ({laTh ? '1,5 giáo viên/lớp 2 buổi, 1,2 giáo viên/lớp 1 buổi' : '1,8 giáo viên/lớp'}, chia cho từng môn như ở thẻ "Rà soát định mức TT 100").
          {' '}C - D dương: theo tiết thực tế cần nhiều giáo viên hơn định mức TT 100; âm: định mức TT 100 còn dư.{laTh ? '' : ' Giáo dục địa phương, Hoạt động trải nghiệm không có định mức riêng: TT 100 đã chia phần dạy kiêm vào các môn nên so ở dòng cộng.'}
        </Text>
      )}
      columns={[
        { title: 'Môn', dataIndex: 'ten', width: 150 },
        { title: <Tooltip title="Số giáo viên của môn, kể cả người nghỉ thai sản"><span>Số GV</span></Tooltip>, dataIndex: 'soNguoi', width: 60, align: 'center', render: (v: number | undefined, d) => (v ? <>{v}{d.nghiTs ? <div style={{ fontSize: 11, fontWeight: 400, color: '#8c8c8c' }}>{d.nghiTs} nghỉ TS</div> : null}</> : '') },
        ...(laTh ? [{
          title: 'Tiết cần dạy', className: 'cm-nhucau cm-dau',
          children: [
            { title: <Tooltip title="Tiết chương trình theo số lớp"><span>Chương trình<div>(1)</div></span></Tooltip>, dataIndex: 'chuongTrinh', className: 'cm-nhucau cm-dau', width: 66, align: 'center' as const, render: o },
            { title: <Tooltip title={'Tiết buổi 2 bảng "Nội dung tiết buổi 2" ghi cho môn; phần tối thiểu chưa chia nội dung đứng dòng riêng'}><span>Buổi 2<div>(2)</div></span></Tooltip>, dataIndex: 'buoi2', className: 'cm-nhucau', width: 56, align: 'center' as const, render: (v: number | undefined, d: DongThucDay) => (v ? <Tooltip title={d.noiDungB2}>{fmt(v)}</Tooltip> : '') },
            { title: <span>Cộng<div>(A)</div></span>, dataIndex: 'can', className: 'cm-nhucau', width: 60, align: 'center' as const, render: (v?: number) => (v == null ? '' : <b>{fmt(v)}</b>) },
          ],
        }] : [{ title: <Tooltip title="Tiết cần dạy theo số lớp"><span>Tiết cần dạy<div>(A)</div></span></Tooltip>, dataIndex: 'can', className: 'cm-nhucau cm-dau', width: 66, align: 'center' as const, render: (v?: number) => (v == null ? '' : <b>{fmt(v)}</b>) }]),
        {
          title: <Tooltip title="Tiết đang có người dạy: người đang làm việc và người dạy thay người nghỉ thai sản (dạy thay nằm trong phân công của môn)"><span>Tiết thực dạy</span></Tooltip>, className: 'cm-giao cm-dau',
          children: laTh ? [
            {
              title: <Tooltip title="Tiết buổi 1 (chương trình), gồm tiết dạy thay người nghỉ thai sản"><span>Buổi 1<div>(3)</div></span></Tooltip>, key: 'b1', className: 'cm-giao cm-dau', width: 66, align: 'center' as const,
              render: (_: unknown, d: DongThucDay) => (
                <>{d.b1 == null ? <Tooltip title="Trường chưa ghi tiết buổi 2 của từng người nên chưa tách được buổi 1, buổi 2">{fmt(d.thucDay ?? 0)}</Tooltip> : fmt(d.b1)}
                  {d.dayThay ? <div style={{ fontSize: 11, color: '#8c8c8c' }}>dạy thay {fmt(d.dayThay)}</div> : null}</>
              ),
            },
            { title: <Tooltip title="Tiết dạy tăng cường buổi 2 từng người đã ghi"><span>Buổi 2<div>(4)</div></span></Tooltip>, dataIndex: 'b2', className: 'cm-giao', width: 56, align: 'center' as const, render: o },
            { title: <span>Cộng<div>(B)</div></span>, dataIndex: 'thucDay', className: 'cm-giao', width: 60, align: 'center' as const, render: (v?: number) => <b>{fmt(v ?? 0)}</b> },
          ] : [
            { title: <Tooltip title="Tiết được phân công, gồm cả tiết dạy thay người nghỉ thai sản"><span>Phân công<div>(B)</div></span></Tooltip>, dataIndex: 'thucDay', className: 'cm-giao cm-dau', width: 70, align: 'center' as const, render: (v?: number) => <b>{fmt(v ?? 0)}</b> },
            { title: <Tooltip title="Phần dạy thay người nghỉ thai sản, đã nằm trong cột Phân công"><span>Trong đó dạy thay</span></Tooltip>, dataIndex: 'dayThay', className: 'cm-giao', width: 64, align: 'center' as const, render: o },
          ],
        },
        {
          title: 'So sánh', className: 'cm-kq cm-dau',
          children: [
            ...(laTh ? [
              { title: <span>Buổi 1<div>(3)-(1)</div></span>, dataIndex: 'chenh1', className: 'cm-kq cm-dau', width: 60, align: 'center' as const, render: oCh },
              { title: <span>Buổi 2<div>(4)-(2)</div></span>, dataIndex: 'chenh2', className: 'cm-kq', width: 60, align: 'center' as const, render: oCh },
            ] : []),
            { title: <span>{laTh ? 'Cộng' : 'Chênh'}<div>(B-A)</div></span>, dataIndex: 'chenh', className: laTh ? 'cm-kq' : 'cm-kq cm-dau', width: 60, align: 'center' as const, render: oCh },
            { title: 'Kết quả', dataIndex: 'ketQua', className: 'cm-kq', width: 160, render: (v: string, d) => (v ? (d.muc ? <Tag color={MAU_MUC[d.muc]} style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>{v}</Tag> : <Text type="secondary">{v}</Text>) : '') },
          ],
        },
        {
          title: <Tooltip title={`Quy ra số giáo viên: (A + G) ÷ ${dmTiet} tiết, so với định mức TT 100`}><span>Quy ra giáo viên</span></Tooltip>, className: 'cm-nguoi cm-dau',
          children: [
            { title: <Tooltip title="Tiết giảm chủ nhiệm, kiêm nhiệm, nuôi con nhỏ, quy đổi khác của giáo viên đang làm việc của môn"><span>Tiết giảm<div>(G)</div></span></Tooltip>, dataIndex: 'giam', className: 'cm-nguoi cm-dau', width: 52, align: 'center', render: o },
            { title: <Tooltip title={`Giáo viên cần = (A + G) ÷ ${dmTiet}`}><span>Cần<div>(C)</div></span></Tooltip>, dataIndex: 'canGv', className: 'cm-nguoi', width: 60, align: 'center', render: (v?: number) => (v == null ? '' : <b>{fmt(v)}</b>) },
            { title: <span>TT 100<div>(D)</div></span>, dataIndex: 'dm100', className: 'cm-nguoi', width: 56, align: 'center', render: (v?: number) => (v == null ? '' : fmt(v)) },
            {
              title: <Tooltip title="Dương: số giáo viên cần theo tiết thực tế nhiều hơn định mức TT 100. Âm: định mức TT 100 còn dư so với tiết cần dạy"><span>C - D</span></Tooltip>, dataIndex: 'chenhGv', className: 'cm-nguoi', width: 56, align: 'center',
              render: (v?: number) => (v == null ? '' : Math.abs(v) < 0.05 ? '0' : <b style={{ color: v > 0 ? MAU_VUOT : MAU_THIEU }}>{v > 0 ? '+' : '-'}{fmt(Math.abs(v))}</b>),
            },
          ],
        },
        ...(toanCap ? [
          {
            title: <Tooltip title="Trường có giáo viên của môn dạy chưa đủ (+) hoặc vượt (-) định mức, số tiết"><span>Trường dạy chưa đủ / vượt định mức (tiết)</span></Tooltip>, key: 'truong', width: 220,
            render: (_: unknown, d: DongThucDay) => { const g = goc.get(d.ma); return <>{g?.truongDu ? <div>Chưa đủ: {g.truongDu}</div> : null}{g?.truongVuot ? <div>Vượt: {g.truongVuot}</div> : null}</> },
          },
        ] : []),
      ]}
    />
  )
}

const quyNguoi = (tiet: number, dm: number) => Math.round((tiet / dm) * 10) / 10
const oThuaThieu = (v: number, donVi: string) => (Math.abs(v) < 0.05 ? '0' : <b style={{ color: v > 0 ? MAU_THIEU : MAU_VUOT }}>{v > 0 ? 'Thừa' : 'Thiếu'} {fmt(Math.abs(v))}{donVi}</b>)

interface DongCanDoi { k: number; ten: string; tiet: ReactNode; nguoi?: ReactNode; ghiChu?: ReactNode; dam?: boolean }

/** Biểu tổng hợp: nhu cầu tiết theo quy mô lớp - giáo viên hiện có phải dạy - đã phân công → thừa thiếu giáo viên theo quy mô và theo phân công */
function BangCanDoi({ t }: { t: TruongTt99 }) {
  const c = t.kq.canDoi
  if (!c.nhuCau && !c.soGv) return null
  const dm = c.dinhMucGv
  const laTh = t.cap === 'TIEU_HOC'
  const ds: DongCanDoi[] = [
    { k: 1, ten: `Nhu cầu tiết dạy theo quy mô ${t.tongLop} lớp`, tiet: fmt(c.nhuCau), ghiChu: laTh ? 'Tiết chương trình và tiết buổi 2 tối thiểu của lớp học 2 buổi/ngày' : 'Tiết chương trình, gồm Giáo dục địa phương, Hoạt động trải nghiệm, hướng nghiệp; chưa gồm buổi 2, ôn thi, bồi dưỡng' },
    { k: 2, ten: 'Cán bộ quản lý, Tổng phụ trách Đội đảm nhận', tiet: fmt(c.cbqlDamNhan), ghiChu: 'Theo định mức tiết dạy của hiệu trưởng, phó hiệu trưởng, Tổng phụ trách Đội, trừ tiết quy đổi khác (không đứng lớp)' },
    { k: 3, ten: 'Giáo viên cần đảm nhận (1 - 2)', tiet: fmt(c.gvCanDay), nguoi: `cần ${fmt(quyNguoi(c.gvCanDay, dm))}`, ghiChu: `Quy ra người = số tiết ÷ ${dm} tiết; chưa trừ tiết giảm chủ nhiệm, kiêm nhiệm` },
    { k: 4, ten: 'Giáo viên hiện có phải dạy sau khi trừ tiết giảm', tiet: fmt(c.gvPhaiDay), nguoi: `có ${c.soGv}`, ghiChu: `Cộng (định mức - giảm kiêm nhiệm - giảm nuôi con nhỏ - quy đổi khác) của từng giáo viên${c.soGvNghi ? `; trong đó ${c.soGvNghi} người đang nghỉ thai sản tính đủ định mức ${fmt(c.gvNghi)} tiết` : ''}` },
    { k: 5, ten: 'Thừa / thiếu giáo viên theo quy mô lớp (4 - 3)', dam: true, tiet: oThuaThieu(c.theoQuyMo, ''), nguoi: oThuaThieu(quyNguoi(c.theoQuyMo, dm), ' người'), ghiChu: 'Thừa, thiếu lâu dài nếu giữ số lớp và tiết giảm như hiện nay' },
    { k: 6, ten: 'Đã giao cho giáo viên đang làm việc', tiet: fmt(c.gvPhanCong), nguoi: c.soGvNghi ? `${c.soGv - c.soGvNghi} người` : undefined, ghiChu: c.dangDayThay || c.chuaThay ? `Gồm tiết dạy thay. Lớp của người nghỉ thai sản: đã chuyển cho người dạy thay ${fmt(c.dangDayThay)} tiết${c.chuaThay ? `, chưa có người dạy ${fmt(c.chuaThay)} tiết` : ''}` : 'Cộng ô "Số tiết thực dạy" của giáo viên' },
    { k: 7, ten: c.soGvNghi ? 'Thừa / thiếu giáo viên theo phân công hiện nay (4 - người nghỉ - 6)' : 'Thừa / thiếu giáo viên theo phân công hiện nay (4 - 6)', dam: true, tiet: oThuaThieu(c.theoPhanCong, ''), nguoi: oThuaThieu(quyNguoi(c.theoPhanCong, dm), ' người'), ghiChu: `Thừa: giáo viên chưa được giao đủ tiết. Thiếu: giáo viên được giao vượt định mức${c.soGvNghi ? `. Chỉ xét người đang làm việc: phải dạy ${fmt(c.gvPhaiDay - c.gvNghi)} tiết` : ''}` },
    { k: 8, ten: 'Phân công cả trường so với nhu cầu theo quy mô lớp', tiet: Math.abs(c.chenhPhanCong) < 0.05 ? '0' : `${c.chenhPhanCong > 0 ? '+' : '-'}${fmt(Math.abs(c.chenhPhanCong))}`, ghiChu: `Đã phân công ${fmt(t.kq.tongPhanCong)} tiết, kể cả cán bộ quản lý, Tổng phụ trách Đội. Dương: có tiết dạy thêm hoặc khai trùng; âm: còn tiết chưa phân công` },
  ]
  return (
    <>
      {!c.daKhaiDu && <Alert type="warning" showIcon style={{ marginBottom: 8 }} title={`Còn ${t.kq.soNguoi - t.kq.daKhai} người chưa khai tiết dạy: số thừa, thiếu theo phân công ở bảng dưới chưa dùng được.`} />}
      <Table<DongCanDoi>
        size="small" bordered pagination={false} rowKey="k" style={{ marginBottom: 12 }} scroll={{ x: 900 }}
        rowClassName={(d) => (d.dam ? 'rs-tong' : '')} dataSource={ds}
        columns={[
          { title: 'STT', dataIndex: 'k', width: 46, align: 'center' },
          { title: 'Nội dung', dataIndex: 'ten', width: 330, render: (v: string, d) => (d.dam ? <b>{v}</b> : v) },
          { title: 'Số tiết/tuần', dataIndex: 'tiet', width: 104, align: 'center' },
          { title: 'Quy ra giáo viên', dataIndex: 'nguoi', width: 124, align: 'center' },
          { title: 'Cách tính, ghi chú', dataIndex: 'ghiChu', render: (v: ReactNode) => <Text type="secondary" style={{ fontSize: 13 }}>{v}</Text> },
        ]}
      />
    </>
  )
}

const dsNghi = (t: TruongTt99, coTruong = false): DongNghi[] => t.kq.nguoi.filter((n) => n.pc.nghiThaiSan).map((n) => ({ k: n.vc.id, n, truong: coTruong ? t.dv.ten : undefined }))
/** Tổng số tiết toàn trường theo số lớp so với tổng tiết đã phân công; tiểu học có bảng cách tính từng khối */
function TongTietTheoLop({ t }: { t: TruongTt99 }) {
  if (!t.tongLop) return null
  const laTh = t.cap === 'TIEU_HOC'
  const khoi = tietTungKhoi(t.cap, t.qm)
  const can = t.kq.tongTietQuyMo
  const con = Math.round((can - t.kq.tongPhanCong) * 10) / 10
  const tong = congKhoi(t.cap, khoi)
  const tietKiem = TIET_CHUNG.reduce((s, m) => s + (tong.mon[m.ma] ?? 0), 0)
  const cot = (title: string, lay: (k: TietKhoi) => number, width = 84) => ({ title, key: title, width, align: 'center' as const, render: (_: unknown, k: TietKhoi) => (lay(k) ? fmt(lay(k)) : '') })
  return (
    <>
      <Space size={[8, 8]} wrap style={{ marginBottom: 8 }}>
        <Tag color="blue">Tổng số tiết toàn trường theo {t.tongLop} lớp: <b>{fmt(can)}</b> tiết/tuần</Tag>
        <Tag>{laTh ? `Chương trình ${fmt(tong.chuongTrinh)} + buổi 2 ${fmt(tong.buoi2)}` : `Môn có giáo viên riêng ${fmt(tong.chuongTrinh - tietKiem)} + dạy kiêm ${fmt(tietKiem)}`}</Tag>
        <Tag>Đã phân công cả trường: {fmt(t.kq.tongPhanCong)} tiết</Tag>
        {t.kq.daKhai < t.kq.soNguoi
          ? <Tag color="warning">Còn {t.kq.soNguoi - t.kq.daKhai} người chưa khai tiết dạy</Tag>
          : <Tag color={Math.abs(con) < 0.5 ? 'success' : 'warning'}>{Math.abs(con) < 0.5 ? 'Đủ tiết' : con > 0 ? `Còn ${fmt(con)} tiết chưa phân công` : `Nhiều hơn mức ${laTh ? 'tối thiểu' : 'chương trình'} ${fmt(-con)} tiết`}</Tag>}
      </Space>
      {laTh && tong.soLop2Buoi < tong.soLop && <Alert type="info" showIcon style={{ marginBottom: 8 }} title={`${tong.soLop - tong.soLop2Buoi} lớp học 1 buổi/ngày (theo khai báo quy mô lớp): chỉ tính tiết chương trình, không có tiết buổi 2.`} />}
      <Collapse
        size="small" style={{ marginBottom: 8 }}
        items={[{
          key: 'ct', label: 'Cách tính tổng số tiết theo số lớp từng khối',
          children: (
            <>
              <Table<TietKhoi>
                className="bang-gon" size="small" bordered pagination={false} rowKey="ten" scroll={{ x: laTh ? 960 : 1280 }} rowClassName={(k) => (k.ten === 'CỘNG' ? 'rs-tong' : '')}
                dataSource={[tong, ...khoi]}
                columns={[
                  { title: 'Khối', dataIndex: 'ten', width: 80 }, cot('Số lớp', (k) => k.soLop, 64), cot('Tiết chương trình/lớp', (k) => k.moiLop, 96),
                  ...MON_THEO_LOP[t.cap].map((m) => cot(m.ten, (k) => k.mon[m.ma])),
                  ...(laTh ? [cot('Tiết chương trình', (k) => k.chuongTrinh, 92), cot('Số lớp 2 buổi', (k) => k.soLop2Buoi, 76), cot('Tiết buổi 2', (k) => k.buoi2, 76)] : []),
                  cot('Tổng số tiết', (k) => k.tong, 84),
                ]}
              />
              <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 6 }}>
                {laTh
                  ? <>Tiết chương trình theo Chương trình giáo dục phổ thông 2018 (lớp 1, 2 tính cả 02 tiết Tiếng Anh). Văn hóa gồm Tiếng Việt, Toán, Đạo đức, Tự nhiên và Xã hội, Khoa học, Lịch sử và Địa lí, Công nghệ, Hoạt động trải nghiệm. Lớp học 2 buổi/ngày tối thiểu {TIET_2_BUOI} tiết/tuần (Công văn 5251/SGDĐT-GDMN&GDTH ngày 19/8/2026): tiết buổi 2 = {TIET_2_BUOI} - tiết chương trình/lớp. Tổng đã phân công gồm cả tiết của cán bộ quản lý, Tổng phụ trách Đội.</>
                  : 'Tiết chương trình theo Chương trình giáo dục phổ thông 2018, đã gồm Giáo dục địa phương (01 tiết/lớp) và Hoạt động trải nghiệm, hướng nghiệp (03 tiết/lớp, kể cả sinh hoạt dưới cờ, sinh hoạt lớp) do giáo viên các môn dạy kiêm. Công nghệ lớp 8, 9 là 1,5 tiết/tuần (52 tiết/năm). Chưa tính tiết tăng cường buổi 2, ôn thi, bồi dưỡng, phụ đạo. Tổng đã phân công gồm cả tiết của cán bộ quản lý, Tổng phụ trách Đội.'}
              </Text>
            </>
          ),
        }]}
      />
    </>
  )
}

/** Tiết buổi 2 (tiểu học): vì sao có số tiết đó và trường dạy những nội dung nào; `onDoi` có = tài khoản trường đang nhập */
function BangBuoi2({ t, onDoi }: { t: TruongTt99; onDoi?: (ds: TietBuoi2[]) => void }) {
  const khoi = tietTungKhoi(t.cap, t.qm).filter((k) => k.buoi2)
  const can = khoi.reduce((s, k) => s + k.buoi2, 0)
  if (t.cap !== 'TIEU_HOC' || !can) return null
  const ghi = (ma: string) => t.kq.buoi2.find((x) => x.ma === ma)?.tiet
  const tong = Math.round(t.kq.buoi2.reduce((s, x) => s + x.tiet, 0) * 10) / 10
  // Phần mỗi môn đang dạy nhiều hơn chương trình chính là tiết buổi 2 thực tế
  const them = tietDayThemTheoMon(bangThucDay(t.kq.mon, t.kq.tietNgoaiMon, t.cap))
  // Đã ghi tiết buổi 2 từng người ở bảng phân công thì lấy theo đó, chưa ghi thì gợi ý bằng phần dạy nhiều hơn chương trình
  const theoNguoi = t.kq.buoi2TheoNguoi
  const dangThem = (mon: string) => (theoNguoi ? t.kq.mon.find((m) => m.ma === (mon === CBQL_DAY ? BUOI_2 : mon))?.buoi2 : them.get(mon === CBQL_DAY ? 'NGOAI_MON' : mon)) ?? 0
  const ghiNhom = (mon: string) => NOI_DUNG_BUOI_2.filter((n) => n.mon === mon).reduce((s, n) => s + (ghi(n.ma) ?? 0), 0)
  const dsMon = [...new Set(NOI_DUNG_BUOI_2.map((n) => n.mon))]
  const tongThem = Math.round(dsMon.reduce((s, m) => s + dangThem(m), 0) * 10) / 10
  const tenMon = (ma: string) => (ma === CBQL_DAY ? 'Cán bộ quản lý, Tổng phụ trách Đội' : `Giáo viên ${t.kq.mon.find((m) => m.ma === ma)?.ten ?? MON_THEO_LOP.TIEU_HOC.find((m) => m.ma === ma)?.ten ?? ma}`)
  const doi = (ma: string, tiet: number | null) => onDoi?.([...t.kq.buoi2.filter((x) => x.ma !== ma), ...(tiet ? [{ ma, tiet }] : [])])
  const goiY = () => onDoi?.(dsMon.flatMap((m) => (dangThem(m) ? [{ ma: NOI_DUNG_BUOI_2.find((n) => n.mon === m)!.ma, tiet: dangThem(m) }] : [])))
  type Dong = { ma: string; ten: string; mon: string; span: number }
  const ds: Dong[] = [{ ma: 'tong', ten: 'CỘNG', mon: '', span: 1 }, ...NOI_DUNG_BUOI_2.map((n, i) => ({ ma: n.ma, ten: n.ten, mon: n.mon, span: NOI_DUNG_BUOI_2[i - 1]?.mon === n.mon ? 0 : NOI_DUNG_BUOI_2.filter((x) => x.mon === n.mon).length }))]
  return (
    <>
      <Typography.Title level={5} style={{ marginTop: 0 }}>Nội dung tiết buổi 2</Typography.Title>
      <div style={{ marginBottom: 8 }}>
        Lớp học 2 buổi/ngày học tối thiểu {TIET_2_BUOI} tiết/tuần; chương trình chưa đủ {TIET_2_BUOI} tiết thì phần còn lại là tiết buổi 2:{' '}
        {khoi.map((k) => `${k.ten}: ${k.soLop2Buoi} lớp × (${TIET_2_BUOI} - ${k.moiLop}) = ${fmt(k.buoi2)}`).join('; ')}. Cộng tối thiểu <b>{fmt(can)} tiết/tuần</b>.
      </div>
      <Space size={[8, 8]} wrap style={{ marginBottom: 8 }}>
        <Tag color={tong < can ? 'warning' : 'success'}>Đã ghi nội dung {fmt(tong)}/{fmt(can)} tiết{tong < can ? `, còn ${fmt(can - tong)} tiết chưa ghi` : tong > can ? `, nhiều hơn mức tối thiểu ${fmt(tong - can)} tiết` : ''}</Tag>
        <Tag color={theoNguoi ? (tongThem < can ? 'warning' : 'success') : undefined}>{theoNguoi ? `Đã phân công cho từng người ${fmt(tongThem)}/${fmt(can)} tiết` : `Các môn đang dạy nhiều hơn chương trình ${fmt(tongThem)} tiết`}</Tag>
        {onDoi && !tong && tongThem > 0 && <Button size="small" type="primary" ghost onClick={goiY}>{theoNguoi ? 'Lấy theo tiết buổi 2 đã phân công' : 'Lấy theo tiết đang dạy nhiều hơn chương trình'}</Button>}
      </Space>
      <Table<Dong>
        size="small" bordered pagination={false} rowKey="ma" style={{ marginBottom: 16 }} scroll={{ x: 880 }} rowClassName={(d) => (d.ma === 'tong' ? 'rs-tong' : '')} dataSource={ds}
        columns={[
          { title: 'Nội dung buổi 2', dataIndex: 'ten', width: 440 },
          { title: 'Số tiết/tuần cả trường', key: 'tiet', width: 110, align: 'center', render: (_, d) => (d.ma === 'tong' ? <b>{fmt(tong)}</b> : onDoi ? <InputNumber size="small" min={0} max={999} step={1} precision={0} style={{ width: 76 }} value={ghi(d.ma)} onChange={(v) => doi(d.ma, v)} /> : so(ghi(d.ma) ?? 0)) },
          { title: 'Người dạy', key: 'mon', width: 200, onCell: (d) => ({ rowSpan: d.span }), render: (_, d) => (d.mon ? tenMon(d.mon) : '') },
          { title: theoNguoi ? 'Đã phân công (cột buổi 2)' : 'Đang dạy nhiều hơn chương trình', key: 'them', width: 130, align: 'center', onCell: (d) => ({ rowSpan: d.span }), render: (_, d) => (d.ma === 'tong' ? <b>{fmt(tongThem)}</b> : theoNguoi && tong && Math.abs(ghiNhom(d.mon) - dangThem(d.mon)) > 0.05 ? <Tag color="error" style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>{fmt(dangThem(d.mon))} - nội dung ghi {fmt(ghiNhom(d.mon))}</Tag> : so(dangThem(d.mon))) },
        ]}
        footer={() => <Text type="secondary" style={{ fontSize: 12 }}>Nội dung buổi 2 theo Công văn 4567/BGDĐT-GDPT ngày 05/8/2025, mục II.1. {theoNguoi ? 'Bảng này là tiết buổi 2 cần dạy (2) của từng môn ở bảng đối chiếu bên dưới; cột "Số tiết dạy tăng cường (buổi 2)" của bảng phân công là tiết buổi 2 đang dạy (4), hai bên so với nhau.' : 'Chưa ghi cột "Số tiết dạy tăng cường (buổi 2)" ở bảng phân công nên bảng đối chiếu bên dưới chưa tách được buổi 1, buổi 2. Cột cuối là gợi ý: môn trường không có giáo viên riêng (GDTC, Tin học...) coi như giáo viên Văn hóa dạy kiêm, đã trừ khỏi phần của giáo viên Văn hóa.'}</Text>}
      />
    </>
  )
}

const TEN_TRUONG_CAP: Record<CapPhoThong, string> = { TIEU_HOC: 'trường tiểu học', THCS: 'trường THCS' }

/** Quy định tiết giảm, tiết quy đổi đúng cấp học của trường */
function QuyDinhTiet({ cap, quyTuVan, soPhanHieu }: { cap: CapPhoThong; quyTuVan: number; soPhanHieu: number }) {
  const bang = (ds: DongQuyDinh[]) => (
    <Table<DongQuyDinh>
      size="small" bordered pagination={false} rowKey="ma" dataSource={ds} scroll={{ x: 720 }}
      columns={[
        { title: 'Nhiệm vụ', dataIndex: 'ten' },
        { title: 'Mức giảm, quy đổi', dataIndex: 'muc', width: 280 },
        { title: 'Căn cứ TT 99', dataIndex: 'canCu', width: 170 },
      ]}
    />
  )
  return (
    <Collapse
      size="small" defaultActiveKey={['ht']} style={{ marginTop: 8 }}
      items={[
        { key: 'ht', label: `Nhiệm vụ hiệu trưởng ${TEN_TRUONG_CAP[cap]} phải quyết định bằng văn bản`, children: bang(hieuTruongQuyetDinh(cap, quyTuVan, soPhanHieu)) },
        { key: 'tt', label: `Mức thông tư đã quy định sẵn cho ${TEN_TRUONG_CAP[cap]} (áp dụng thẳng)`, children: bang(thongTuAnDinh(cap)) },
      ]}
    />
  )
}

const tinhTrangGui = (t: TruongTt99) => (t.ban?.guiLuc ? `Đã gửi ${formatDate(t.ban.guiLuc)}` : t.ban ? 'Đang khai, chưa gửi' : 'Chưa khai')
const vanBanCua = (b?: Pick<PhanCongTt99, 'soVanBan' | 'ngayVanBan'>) => [b?.soVanBan ? `số ${b.soVanBan}` : '', b?.ngayVanBan ? `ngày ${dayjs(b.ngayVanBan).format('DD/MM/YYYY')}` : ''].filter(Boolean).join(' ')

interface BanNhap { khoa: string; gv: Record<string, PhanCongGv>; buoi2?: TietBuoi2[]; hopDong?: GvHopDongTt99[]; soVanBan?: string; ngayVanBan?: string; ghiChu?: string; daDoi: boolean }

/**
 * Rà soát chế độ làm việc theo Thông tư 99/2026/TT-BGDĐT (Công văn 8740/SGDĐT-TCCB, mục 2) - dùng chung đợt với rà soát định mức TT 100.
 * Trường tiểu học, THCS khai tiết dạy, kiêm nhiệm của từng người; phần mềm đối chiếu định mức và cảnh báo; Phòng VHXH tổng hợp.
 */
export default function RaSoatTt99Tab() {
  const { message } = App.useApp()
  const { scopeDonViId, laQuanTri } = useAuth()
  const { trongPhamVi } = usePhamVi()
  const donVis = useDanhMucStore((s) => s.donVis)
  const quyMos = useDanhMucStore((s) => s.quyMoTruongs)
  const truongPhongVhxh = useDanhMucStore((s) => s.truongPhongVhxh)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const dots = useRaSoatTt100Store((s) => s.dots)
  const phanCongs = useRaSoatTt100Store((s) => s.phanCongTt99s)
  const luuPhanCong = useRaSoatTt100Store((s) => s.luuPhanCongTt99)
  const huyGui = useRaSoatTt100Store((s) => s.huyGuiTt99)
  const suaDot = useRaSoatTt100Store((s) => s.suaDot)

  const dsDot = useMemo(() => [...dots].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [dots])
  const [dotId, setDotId] = useState<string | undefined>()
  const dot = dsDot.find((d) => d.id === dotId) ?? dotDangMo(dots)[0] ?? dsDot[0]
  const [nhap, setNhap] = useState<BanNhap | undefined>()
  const [chiTiet, setChiTiet] = useState<string | undefined>()
  const [dangXuat, setDangXuat] = useState(false)
  /** Cửa sổ khai nghỉ thai sản: '' = khai mới, id = sửa */
  const [moNghi, setMoNghi] = useState<string | undefined>()
  const coQuyenQuanLy = laQuanTri || !scopeDonViId

  const layCd = useMemo(() => {
    const m = new Map(chucDanhs.map((c) => [c.id, c]))
    return (id?: string): ChucDanhTra | undefined => (id ? m.get(id) : undefined)
  }, [chucDanhs])

  const truongs = useMemo(
    () => donVis.filter((d) => d.active && (d.loai === 'TIEU_HOC' || d.loai === 'THCS') && trongPhamVi(d.id)).sort(soSanhTruong),
    [donVis, trongPhamVi],
  )

  const khoaNhap = dot && scopeDonViId ? idXacNhan(dot.id, scopeDonViId) : ''
  const banLuuCuaToi = phanCongs.find((p) => p.id === khoaNhap)
  /** Bản đang nhập của trường mình: chưa sửa gì thì lấy bản đã lưu */
  const nhapHien: BanNhap | undefined = !khoaNhap ? undefined : nhap?.khoa === khoaNhap ? nhap
    : { khoa: khoaNhap, gv: banLuuCuaToi?.gv ?? {}, buoi2: banLuuCuaToi?.buoi2, hopDong: banLuuCuaToi?.hopDong, soVanBan: banLuuCuaToi?.soVanBan, ngayVanBan: banLuuCuaToi?.ngayVanBan, ghiChu: banLuuCuaToi?.ghiChu, daDoi: false }

  const ketQua = useMemo<TruongTt99[]>(() => {
    if (!dot) return []
    return truongs.map((dv) => {
      const cap = dv.loai as CapPhoThong
      const qmLuu = quyMos.find((q) => q.id === idQuyMo(dv.id, dot.namHoc))
      const qm: QuyMoTruong = qmLuu ?? { id: idQuyMo(dv.id, dot.namHoc), donViId: dv.id, namHoc: dot.namHoc, khoi: {}, createdAt: '', updatedAt: '' }
      const tongLop = KHOI[cap].reduce((s, k) => s + (qm.khoi[k.ma]?.soLop ?? 0), 0)
      const soPhanHieu = phanHieuMacDinh(qmLuu)
      const nhanSu = vienChucs.filter((v) => v.donViId === dv.id)
      const kqCu = tinhDinhMuc(cap, qm, nhanSu, layCd)
      // Số tiết/tuần của từng môn lấy từ rà soát định mức TT 100 (cùng quy mô lớp)
      const tt100 = tinhDinhMucTt100(cap, qm, { ...CAN_CU_MAC_DINH, soPhanHieu }, kqCu)
      const tietMon = tietMonTheoQuyMo(cap, qm, tt100)
      // Số giáo viên từng môn theo định mức TT 100 - đặt cạnh số giáo viên quy từ tiết cần dạy
      const gv100 = Object.fromEntries(tt100.dong.filter((d) => d.cha === 'GV' && d.key.startsWith('GV__') && !d.dmChung).map((d) => [d.key.slice(4), d.dm]))
      const coMat = (ma: string) => kqCu.dong.find((d) => d.ma === ma)?.coMat ?? 0
      const ban = phanCongs.find((p) => p.id === idXacNhan(dot.id, dv.id))
      const khai = dv.id === scopeDonViId && nhapHien ? nhapHien.gv : ban?.gv
      // Thêm giáo viên hợp đồng ngoài hồ sơ trường ghi ở bản khai
      const ns99 = nhanSuTt99(nhanSu, dv.id, dv.id === scopeDonViId && nhapHien ? nhapHien.hopDong : ban?.hopDong)
      // Người chưa có trong bản khai (mới về trường) lấy mặc định theo hồ sơ
      const daKhai: Record<string, PhanCongGv> = {}
      for (const v of ns99) daKhai[v.id] = khai?.[v.id] ?? phanCongMacDinh(v)
      return { dv, cap, tongLop, soPhanHieu, daKhaiQuyMo: !!qmLuu, ban, qm, kq: tinhTruongTt99({ cap, tongLop, soPhanHieu, namHoc: dot.namHoc }, ns99, layCd, daKhai, tietMon, { thietBi: coMat('THIET_BI'), cntt: coMat('CNTT_CDS') }, dv.id === scopeDonViId && nhapHien ? nhapHien.buoi2 : ban?.buoi2, gv100) }
    })
  }, [dot, truongs, quyMos, vienChucs, phanCongs, layCd, nhapHien, scopeDonViId])

  if (!dsDot.length || !dot) {
    return <Empty description={coQuyenQuanLy ? 'Chưa có đợt rà soát. Mở đợt ở thẻ "Rà soát định mức TT 100" - đợt dùng chung cho cả hai nội dung.' : 'Chưa có đợt rà soát nào được mở.'} />
  }

  const chonDot = (
    <Space wrap style={{ marginBottom: 12 }}>
      <Text strong>Đợt rà soát:</Text>
      <Select style={{ minWidth: 420 }} value={dot.id} onChange={setDotId} options={dsDot.map((d) => ({ value: d.id, label: `${d.ten} - năm học ${d.namHoc}${d.dangMo ? '' : ' (đã đóng)'}` }))} />
      <Tag color={dot.dangMo ? (soNgayDenHan(hanTt99Cua(dot)) < 0 ? 'error' : 'processing') : 'default'}>{dot.dangMo ? `Hạn ${dayjs(hanTt99Cua(dot)).format('DD/MM/YYYY')}` : 'Đã đóng'}</Tag>
      {laQuanTri && (
        <DatePicker
          format="DD/MM/YYYY" allowClear={false} placeholder="Sửa hạn TT 99" value={dayjs(hanTt99Cua(dot))}
          onChange={(d) => { if (d) { suaDot(dot.id, { hanTt99: d.format('YYYY-MM-DD') }); message.success(`Đã đặt hạn rà soát TT 99: ${d.format('DD/MM/YYYY')}`) } }}
        />
      )}
      {laQuanTri && (
        <Popconfirm
          title={dot.dangMo ? 'Đóng đợt rà soát?' : 'Mở lại đợt rà soát?'}
          description={dot.dangMo ? 'Đóng cả phần TT 100 và TT 99 - các trường chỉ còn xem được.' : 'Mở lại cả phần TT 100 và TT 99 để các trường nhập, gửi.'}
          okText={dot.dangMo ? 'Đóng đợt' : 'Mở lại'} cancelText="Hủy" onConfirm={() => suaDot(dot.id, { dangMo: !dot.dangMo })}
        >
          <Button type={dot.dangMo ? 'default' : 'primary'}>{dot.dangMo ? 'Đóng đợt' : 'Mở lại đợt'}</Button>
        </Popconfirm>
      )}
    </Space>
  )
  // Tài khoản trường chỉ thấy định mức của cấp mình
  const capCuaToi = scopeDonViId ? ketQua.find((x) => x.dv.id === scopeDonViId)?.cap : undefined
  const gioiThieu = (
    <Alert
      type="info" showIcon style={{ marginBottom: 12 }}
      title="Rà soát chế độ làm việc theo Thông tư 99/2026/TT-BGDĐT (hiệu lực 30/11/2026, thay Thông tư 05/2025)"
      description={`Định mức tiết dạy/tuần: ${capCuaToi === 'TIEU_HOC' ? 'giáo viên tiểu học 24' : capCuaToi === 'THCS' ? 'giáo viên THCS 20' : 'giáo viên tiểu học 24, THCS 20'}; hiệu trưởng 02; phó hiệu trưởng 04 (03 nếu trường có phân hiệu hoặc phụ trách điểm trường); Tổng phụ trách Đội 08 (06 nếu từ 28 lớp). Giáo viên kiêm nhiệm không quá 02 nhiệm vụ; tiết dạy vượt trong tuần không quá 50% định mức.${capCuaToi ? '' : ' Trường mầm non không thuộc phạm vi thông tư này.'}`}
    />
  )

  const xuat = async (ds: TruongTt99[], coTongHop: boolean) => {
    setDangXuat(true)
    try {
      await xuatExcelTt99(ds.map((t) => ({ ten: t.dv.ten, tenCap: TEN_CAP[t.cap], tinhTrang: tinhTrangGui(t), vanBan: vanBanCua(t.dv.id === scopeDonViId ? nhapHien : t.ban), kq: t.kq, hopDong: t.dv.id === scopeDonViId ? nhapHien?.hopDong : t.ban?.hopDong })), dot.namHoc, truongPhongVhxh, coTongHop)
    } catch (e) {
      message.error(`Không xuất được Excel: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setDangXuat(false)
    }
  }

  // ── Tài khoản trường ──
  if (scopeDonViId) {
    const t = ketQua.find((x) => x.dv.id === scopeDonViId)
    if (!t || !nhapHien) return <>{chonDot}<Alert type="info" showIcon title="Thông tư 99/2026/TT-BGDĐT áp dụng cho trường phổ thông; đơn vị không phải trường tiểu học hoặc THCS nên không phải rà soát nội dung này." /></>
    const doi = (id: string, patch: Partial<PhanCongGv>) => {
      const cu = nhapHien.gv[id] ?? t.kq.nguoi.find((n) => n.vc.id === id)?.pc ?? {}
      setNhap({ ...nhapHien, gv: { ...nhapHien.gv, [id]: { ...cu, ...patch } }, daDoi: true })
    }
    const doiChung = (patch: Partial<BanNhap>) => setNhap({ ...nhapHien, ...patch, daDoi: true })
    const luu = (gui: boolean) => {
      if (gui && t.kq.daKhai < t.kq.soNguoi) { message.warning(`Còn ${t.kq.soNguoi - t.kq.daKhai} người chưa khai tiết dạy - khai đủ rồi mới gửi.`); return }
      // Chỉ lưu người đang thuộc diện rà soát, lấy cả giá trị mặc định đang hiển thị
      const gv: Record<string, PhanCongGv> = {}
      for (const n of t.kq.nguoi) gv[n.vc.id] = n.pc
      luuPhanCong({ dotId: dot.id, donViId: scopeDonViId, gv, buoi2: nhapHien.buoi2?.length ? nhapHien.buoi2 : undefined, hopDong: nhapHien.hopDong?.length ? nhapHien.hopDong : undefined, soVanBan: nhapHien.soVanBan?.trim() || undefined, ngayVanBan: nhapHien.ngayVanBan, ghiChu: nhapHien.ghiChu?.trim() || undefined }, gui)
      setNhap(undefined)
      message.success(gui ? 'Đã gửi bản khai về Phòng Văn hóa - Xã hội' : 'Đã lưu bản khai')
    }
    const daGui = !!banLuuCuaToi?.guiLuc
    const khoa = !dot.dangMo
    return (
      <>
        {chonDot}
        {gioiThieu}
        <Steps
          size="small" style={{ marginBottom: 12 }} current={daGui ? 3 : t.kq.daKhai >= t.kq.soNguoi && t.kq.soNguoi > 0 ? 2 : t.kq.daKhai > 0 ? 1 : 0}
          items={[{ title: 'Văn bản của hiệu trưởng' }, { title: `Khai phân công (${t.kq.daKhai}/${t.kq.soNguoi})` }, { title: daGui ? `Đã gửi ${formatDate(banLuuCuaToi!.guiLuc!)}` : 'Xác nhận gửi' }]}
        />
        <Card size="small" title={`Bước 1. Văn bản của hiệu trưởng ${TEN_TRUONG_CAP[t.cap]} quy định tiết giảm, tiết quy đổi`} style={{ marginBottom: 12 }}>
          <Space wrap size={[16, 8]} align="end">
            <span>Số văn bản:<br /><Input style={{ width: 220 }} placeholder={t.cap === 'TIEU_HOC' ? 'VD 152/QĐ-TH' : 'VD 152/QĐ-THCS'} value={nhapHien.soVanBan} onChange={(e) => doiChung({ soVanBan: e.target.value })} disabled={khoa} /></span>
            <span>Ngày ban hành:<br /><DatePicker format="DD/MM/YYYY" value={nhapHien.ngayVanBan ? dayjs(nhapHien.ngayVanBan) : null} onChange={(d) => doiChung({ ngayVanBan: d ? d.format('YYYY-MM-DD') : undefined })} disabled={khoa} /></span>
          </Space>
          <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 6 }}>
            Điều 4 khoản 7: số tiết giảm, tiết quy đổi của các nhiệm vụ ở bảng dưới do hiệu trưởng quyết định bằng văn bản sau khi thống nhất tại cuộc họp tập thể giáo viên; văn bản phải gửi cơ quan quản lý trực tiếp để báo cáo. Nhiệm vụ đã nhận thù lao hoặc phụ cấp thì không giảm, không quy đổi, trừ các trường hợp nêu tại Điều 4 khoản 3 điểm c.
          </Text>
          <QuyDinhTiet cap={t.cap} quyTuVan={t.kq.quyTuVan} soPhanHieu={t.soPhanHieu} />
        </Card>
        <Card
          size="small" style={{ marginBottom: 12 }}
          title={`Bước 2. Phân công của ${t.dv.ten}: ${t.tongLop} lớp${t.soPhanHieu ? `, ${t.soPhanHieu} phân hiệu` : ''}`}
          extra={<Button icon={<FileExcelOutlined />} loading={dangXuat} onClick={() => xuat([t], false)}>Xuất Excel</Button>}
        >
          {!t.daKhaiQuyMo && <Alert type="warning" showIcon style={{ marginBottom: 8 }} title={`Chưa khai quy mô lớp năm học ${dot.namHoc} nên chưa tính được số tiết của từng môn và định mức của Tổng phụ trách Đội.`} />}
          <Space size={[8, 8]} wrap style={{ marginBottom: 8 }}>
            <Tag color={t.kq.daKhai < t.kq.soNguoi ? 'warning' : 'success'}>Đã khai {t.kq.daKhai}/{t.kq.soNguoi}</Tag>
            <Tag color={t.kq.soThieu ? 'processing' : 'default'}>Chưa đủ định mức: {t.kq.soThieu} người, {fmt(t.kq.tietThieu)} tiết</Tag>
            <Tag color={t.kq.soVuot ? 'orange' : 'default'}>Dạy vượt: {t.kq.soVuot} người, {fmt(t.kq.tietVuot)} tiết</Tag>
            <Tag color={t.kq.soVuot50 ? 'error' : 'default'}>Vượt quá 50%: {t.kq.soVuot50}</Tag>
            <Tag color={t.kq.soQua2 ? 'error' : 'default'}>Quá 02 kiêm nhiệm: {t.kq.soQua2}</Tag>
            <Tag color={t.kq.tuVanDaDung > t.kq.quyTuVan ? 'error' : 'default'}>Tư vấn học sinh: {fmt(t.kq.tuVanDaDung)}/{t.kq.quyTuVan} tiết</Tag>
            {t.tongLop > 0 && <Tag color={t.kq.soChuNhiem === t.tongLop ? 'success' : 'warning'}>Chủ nhiệm: {t.kq.soChuNhiem}/{t.tongLop} lớp</Tag>}
          </Space>
          {t.kq.luuY.map((x) => <Alert key={x} type="warning" showIcon style={{ marginBottom: 8 }} title={x} />)}
          <Card
            size="small" type="inner" title={`Nghỉ thai sản và người dạy thay${dsNghi(t).length ? ` (${dsNghi(t).length} người)` : ''}`} style={{ marginBottom: 8 }}
            extra={<Button size="small" type="primary" ghost disabled={khoa} onClick={() => setMoNghi('')}>Khai nghỉ thai sản</Button>}
          >
            {dsNghi(t).length
              ? <BangNghiThaiSan ds={dsNghi(t)} namHoc={dot.namHoc} onSua={khoa ? undefined : setMoNghi} onXoa={khoa ? undefined : (id) => doi(id, { nghiThaiSan: undefined })} />
              : <Text type="secondary">Trường có giáo viên nghỉ thai sản trong năm học thì khai ở đây, chọn một hoặc nhiều người dạy thay.</Text>}
            <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 6 }}>
              Chuyển đủ số tiết của người nghỉ cho người dạy thay thì tổng tiết của người nghỉ về 0. Lớp chủ nhiệm của người nghỉ: tích "Chủ nhiệm lớp" ở người nhận lớp.
            </Text>
          </Card>
          {moNghi !== undefined && (
            <ModalNghiThaiSan nguoi={t.kq.nguoi} banDau={moNghi || undefined} cap={t.cap} namHoc={dot.namHoc} onClose={() => setMoNghi(undefined)} onLuu={(id, n) => doi(id, { nghiThaiSan: n })} />
          )}
          {!khoa && <ThemHopDong cap={t.cap} onThem={(x) => doiChung({ hopDong: [...(nhapHien.hopDong ?? []), x] })} />}
          <BangNguoi
            kq={t.kq} cap={t.cap} soPhanHieu={t.soPhanHieu} onDoi={khoa ? undefined : doi} hopDong={nhapHien.hopDong}
            onXoaHd={khoa ? undefined : (id) => {
              const gv = { ...nhapHien.gv }
              delete gv[TIEN_TO_HD + id]
              doiChung({ hopDong: (nhapHien.hopDong ?? []).filter((x) => x.id !== id), gv })
            }}
          />
          <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 6 }}>
            Danh sách lấy từ hồ sơ nhân sự (cán bộ quản lý, giáo viên đang công tác, kể cả giáo viên hợp đồng có trong hồ sơ - ghi chú loại hợp đồng dưới tên); giáo viên hợp đồng chưa có trong hồ sơ (thỉnh giảng, liên kết, hợp đồng trường) thêm ở dòng trên để tính vào tiết thực dạy của môn; tổ trưởng, tổ phó chuyên môn điền sẵn theo chức vụ. Môn dạy sửa ở thẻ "Phân công môn giảng dạy". Tiết giảm của nhiệm vụ điền sẵn theo thông tư, sửa được theo văn bản của hiệu trưởng.
          </Text>
        </Card>
        <Card size="small" title="Tổng hợp cân đối tiết dạy và giáo viên" style={{ marginBottom: 12 }}>
          <TongTietTheoLop t={t} />
          <BangCanDoi t={t} />
          <BangBuoi2 t={t} onDoi={khoa ? undefined : (ds) => doiChung({ buoi2: ds })} />
          <Typography.Title level={5} style={{ marginTop: 0 }}>Đối chiếu tiết thực dạy với tiết theo số lớp của từng môn</Typography.Title>
          <BangMon mon={t.kq.mon} cap={t.cap} tietNgoaiMon={t.kq.tietNgoaiMon} />
          <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 6 }}>
            Bấm dấu + ở đầu dòng để xem ai dạy môn đó, mỗi người bao nhiêu tiết. Người đang nghỉ thai sản không tính tiết; tiết của họ nằm ở cột "Dạy thay người nghỉ". Ai thừa, thiếu định mức xem ở bảng phân công từng người phía trên.
          </Text>
        </Card>
        <Card size="small" title="Bước 3. Ý kiến của đơn vị và xác nhận gửi" extra={daGui ? <Tag color="success">Đã gửi {formatDate(banLuuCuaToi!.guiLuc!)}</Tag> : <Tag color="warning">Chưa gửi</Tag>}>
          <Input.TextArea rows={2} placeholder="Khó khăn, đề xuất khi thực hiện Thông tư 99 (thiếu giáo viên môn nào, đề nghị dạy liên trường, hợp đồng...)" value={nhapHien.ghiChu} onChange={(e) => doiChung({ ghiChu: e.target.value })} disabled={khoa} />
          <Space style={{ marginTop: 12 }} wrap>
            <Button icon={<SaveOutlined />} onClick={() => luu(false)} disabled={khoa || !nhapHien.daDoi}>Lưu bản khai</Button>
            <Popconfirm title={daGui ? 'Gửi lại bản khai?' : 'Xác nhận số liệu và gửi về Phòng Văn hóa - Xã hội?'} okText="Gửi" cancelText="Hủy" onConfirm={() => luu(true)} disabled={khoa}>
              <Button type="primary" icon={<SendOutlined />} disabled={khoa}>{daGui ? 'Gửi lại' : 'Xác nhận và gửi'}</Button>
            </Popconfirm>
            {nhapHien.daDoi && <Text type="warning">Có thay đổi chưa lưu.</Text>}
            {khoa && <Text type="secondary">Đợt đã đóng - chỉ xem.</Text>}
          </Space>
        </Card>
      </>
    )
  }

  // ── Tài khoản cấp phường ──
  type DongTruong = { k: string; tong: true } | (TruongTt99 & { k: string; tong?: false })
  const cong = (f: (t: TruongTt99) => number) => Math.round(ketQua.reduce((s, t) => s + f(t), 0) * 10) / 10
  const congCd = (f: (c: KetQuaTruongTt99['canDoi']) => number) => Math.round(ketQua.filter((t) => t.kq.canDoi.daKhaiDu).reduce((s, t) => s + f(t.kq.canDoi), 0) * 10) / 10
  const oNguoi = (v: number | null) => (v == null ? <Text type="secondary">chưa khai đủ</Text> : Math.abs(v) < 0.05 ? '0' : <b style={{ color: v > 0 ? MAU_THIEU : MAU_VUOT }}>{v > 0 ? '+' : '-'}{fmt(Math.abs(v))}</b>)
  const soDaGui = ketQua.filter((t) => t.ban?.guiLuc).length
  const nhanTinhTrang = (t: TruongTt99) => (t.ban?.guiLuc ? <Tag color="success">Đã gửi {formatDate(t.ban.guiLuc)}</Tag>
    : t.ban ? <Tag color="processing">Đang khai</Tag>
      : dot.dangMo && soNgayDenHan(hanTt99Cua(dot)) < 0 ? <Tag color="error">Quá hạn, chưa khai</Tag> : <Tag color="warning">Chưa khai</Tag>)
  /** Cộng theo môn các trường cùng cấp đã khai tiết dạy */
  const monTheoCap = (cap: CapPhoThong): DongMon[] => {
    const m = new Map<string, DongMon & { du_: string[]; vuot_: string[] }>()
    for (const t of ketQua.filter((x) => x.cap === cap && x.kq.daKhai > 0)) {
      for (const d of t.kq.mon) {
        const c = m.get(d.ma) ?? { ma: d.ma, ten: d.ten, soNguoi: 0, dm100: undefined, tietMon: undefined, dayMon: undefined, monKhac: undefined, nangLuc: 0, giam: 0, phanCong: 0, dayThem: 0, du: 0, tuDay: 0, dayThay: 0, nghiTs: 0, canThay: 0, chuaThay: 0, du_: [], vuot_: [] }
        c.soNguoi += d.soNguoi; c.nangLuc += d.nangLuc; c.giam += d.giam; if (d.dm100 != null) c.dm100 = (c.dm100 ?? 0) + d.dm100; c.phanCong += d.phanCong; c.dayThem += d.dayThem; c.du += d.du; c.tuDay += d.tuDay; c.dayThay += d.dayThay; if (d.buoi2) c.buoi2 = (c.buoi2 ?? 0) + d.buoi2; if (d.b2Ghi != null) c.b2Ghi = (c.b2Ghi ?? 0) + d.b2Ghi; if (d.b2Day != null) c.b2Day = (c.b2Day ?? 0) + d.b2Day; if (d.kiem) c.kiem = (c.kiem ?? 0) + d.kiem; if (d.hdTiet) { c.hdSo = (c.hdSo ?? 0) + (d.hdSo ?? 0); c.hdTiet = (c.hdTiet ?? 0) + d.hdTiet; c.hdB2 = (c.hdB2 ?? 0) + (d.hdB2 ?? 0); c.hdTen = [...(c.hdTen ?? []), `${t.dv.ten} (${d.hdSo} người)`] } c.nghiTs += d.nghiTs; c.canThay += d.canThay; c.chuaThay += d.chuaThay
        if (d.tietMon != null) c.tietMon = (c.tietMon ?? 0) + d.tietMon
        if (d.dayMon != null) { c.dayMon = (c.dayMon ?? 0) + d.dayMon; c.monKhac = (c.monKhac ?? 0) + (d.monKhac ?? 0) }
        if (d.du >= 0.5) c.du_.push(`${t.dv.ten} (+${fmt(d.du)})`)
        if (d.du <= -0.5) c.vuot_.push(`${t.dv.ten} (${fmt(d.du)})`)
        m.set(d.ma, c)
      }
    }
    return [...m.values()].map(({ du_, vuot_, ...c }) => ({ ...c, nangLuc: Math.round(c.nangLuc * 10) / 10, giam: Math.round(c.giam * 10) / 10, dm100: c.dm100 == null ? undefined : Math.round(c.dm100 * 10) / 10, phanCong: Math.round(c.phanCong * 10) / 10, dayThem: Math.round(c.dayThem * 10) / 10, du: Math.round(c.du * 10) / 10, truongDu: du_.join('; '), truongVuot: vuot_.join('; ') }))
  }
  const nghiCacTruong = ketQua.flatMap((t) => dsNghi(t, true))
  const tChiTiet = ketQua.find((x) => x.dv.id === chiTiet)
  return (
    <>
      {chonDot}
      {gioiThieu}
      <Card
        size="small" title={`Tổng hợp các trường tiểu học, THCS - đã gửi ${soDaGui}/${ketQua.length}`}
        extra={<Button icon={<FileExcelOutlined />} loading={dangXuat} onClick={() => xuat(ketQua, true)}>Xuất Excel (in A4)</Button>}
      >
        <Table<DongTruong>
          className="bang-gon" size="small" bordered pagination={false} rowKey="k" scroll={{ x: 1230 }}
          rowClassName={(t) => (t.tong ? 'rs-tong' : '')}
          dataSource={[{ k: 'tong', tong: true }, ...ketQua.map((t) => ({ ...t, k: t.dv.id }))]}
          columns={[
            { title: 'Trường', key: 'ten', width: 180, render: (_, t) => (t.tong ? <b>CỘNG ({ketQua.length} trường)</b> : <a onClick={() => setChiTiet(t.dv.id)}>{t.dv.ten}</a>) },
            { title: 'Tình trạng', key: 'tt', width: 110, render: (_, t) => (t.tong ? '' : nhanTinhTrang(t)) },
            { title: <Tooltip title="Số người đã khai tiết dạy / tổng CBQL, giáo viên"><span>Đã khai / tổng</span></Tooltip>, key: 'n', width: 64, align: 'center', render: (_, t) => (t.tong ? `${cong((x) => x.kq.daKhai)}/${cong((x) => x.kq.soNguoi)}` : `${t.kq.daKhai}/${t.kq.soNguoi}`) },
            {
              title: 'Tiết/tuần cả trường', children: [
                { title: 'Theo số lớp', key: 'tqm', width: 64, align: 'center', render: (_, t) => so(t.tong ? cong((x) => x.kq.tongTietQuyMo) : t.kq.tongTietQuyMo) },
                { title: 'Phân công', key: 'tpc', width: 64, align: 'center', render: (_, t) => so(t.tong ? cong((x) => x.kq.tongPhanCong) : t.kq.tongPhanCong) },
              ],
            },
            {
              title: 'Chưa đủ định mức', children: [
                { title: 'Người', key: 'st', width: 48, align: 'center', render: (_, t) => (t.tong ? cong((x) => x.kq.soThieu) : t.kq.soThieu || '') },
                { title: 'Tiết', key: 'tt2', width: 52, align: 'center', render: (_, t) => { const v = t.tong ? cong((x) => x.kq.tietThieu) : t.kq.tietThieu; return v ? <b style={{ color: MAU_THIEU }}>{fmt(v)}</b> : '' } },
              ],
            },
            {
              title: 'Dạy vượt định mức', children: [
                { title: 'Người', key: 'sv', width: 48, align: 'center', render: (_, t) => (t.tong ? cong((x) => x.kq.soVuot) : t.kq.soVuot || '') },
                { title: 'Tiết', key: 'tv', width: 52, align: 'center', render: (_, t) => { const v = t.tong ? cong((x) => x.kq.tietVuot) : t.kq.tietVuot; return v ? <b style={{ color: MAU_VUOT }}>{fmt(v)}</b> : '' } },
                {
                  title: <Tooltip title="Số người vượt quá 50% định mức / số người kiêm quá 02 nhiệm vụ"><span>Quá 50% / quá 02 KN</span></Tooltip>, key: 'v50', width: 70, align: 'center',
                  render: (_, t) => {
                    const a = t.tong ? cong((x) => x.kq.soVuot50) : t.kq.soVuot50, b = t.tong ? cong((x) => x.kq.soQua2) : t.kq.soQua2
                    return a || b ? <Tag color="error" style={{ marginInlineEnd: 0 }}>{a || 0} / {b || 0}</Tag> : ''
                  },
                },
              ],
            },
            {
              title: 'Nghỉ thai sản', children: [
                { title: 'Người', key: 'nts', width: 48, align: 'center', render: (_, t) => (t.tong ? cong((x) => x.kq.soNghi) : t.kq.soNghi) || '' },
                {
                  title: <Tooltip title="Tiết chưa có người dạy thay / tiết cần dạy thay"><span>Chưa có người dạy</span></Tooltip>, key: 'nch', width: 70, align: 'center',
                  render: (_, t) => {
                    const can = t.tong ? cong((x) => x.kq.canThay) : t.kq.canThay, chua = t.tong ? cong((x) => x.kq.chuaThay) : t.kq.chuaThay
                    return can ? <>{chua ? <b style={{ color: MAU_VUOT }}>{fmt(chua)}</b> : '0'} / {fmt(can)}</> : ''
                  },
                },
              ],
            },
            {
              title: <Tooltip title="Chỉ tính trường đã khai đủ tiết dạy. Theo số lớp: tiết giáo viên phải dạy sau khi trừ giảm so với nhu cầu theo số lớp. Theo phân công: so với tiết đã giao cho giáo viên. Quy ra người theo định mức 24 tiết (tiểu học), 20 tiết (THCS)"><span>Thừa (+) / thiếu (-) người</span></Tooltip>,
              children: [
                { title: 'Theo số lớp', key: 'cdq', width: 64, align: 'center', render: (_, t) => oNguoi(t.tong ? congCd((c) => c.theoQuyMo / c.dinhMucGv) : t.kq.canDoi.daKhaiDu ? quyNguoi(t.kq.canDoi.theoQuyMo, t.kq.canDoi.dinhMucGv) : null) },
                { title: 'Phân công', key: 'cdp', width: 64, align: 'center', render: (_, t) => oNguoi(t.tong ? congCd((c) => c.theoPhanCong / c.dinhMucGv) : t.kq.canDoi.daKhaiDu ? quyNguoi(t.kq.canDoi.theoPhanCong, t.kq.canDoi.dinhMucGv) : null) },
              ],
            },
            { title: 'Văn bản của hiệu trưởng', key: 'vb', width: 150, render: (_, t) => (t.tong ? '' : vanBanCua(t.ban) || <Text type="secondary">chưa khai</Text>) },
            {
              title: '', key: 'tac', width: 82, render: (_, t) => (t.tong ? '' : (
                <Space size={4} direction="vertical">
                  <Button size="small" onClick={() => setChiTiet(t.dv.id)}>Chi tiết</Button>
                  {laQuanTri && t.ban?.guiLuc && (
                    <Popconfirm title="Mở lại để trường sửa, gửi lại?" okText="Mở lại" cancelText="Hủy" onConfirm={() => { huyGui(dot.id, t.dv.id); message.success('Đã mở lại') }}>
                      <Button size="small">Mở lại</Button>
                    </Popconfirm>
                  )}
                </Space>
              )),
            },
          ]}
        />
        <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
          Số tiết trong 01 tuần tại thời điểm rà soát. Trường chưa khai thì danh sách vẫn lấy từ hồ sơ nhân sự, tiết dạy để trống. Bấm tên trường để xem từng người.
        </Text>
      </Card>
      {nghiCacTruong.length > 0 && (
        <Card size="small" title={`Nghỉ thai sản và người dạy thay (${nghiCacTruong.length} người) - thiếu tạm thời, không tính vào thừa thiếu lâu dài`} style={{ marginTop: 16 }}>
          <BangNghiThaiSan ds={nghiCacTruong} namHoc={dot.namHoc} />
        </Card>
      )}
      <Card size="small" title="Cân đối số tiết theo môn giữa các trường (căn cứ bố trí dạy liên trường, hợp đồng giáo viên)" style={{ marginTop: 16 }}>
        <Tabs items={(['TIEU_HOC', 'THCS'] as CapPhoThong[]).filter((c) => ketQua.some((t) => t.cap === c)).map((c) => {
          const mon = monTheoCap(c)
          return { key: c, label: TEN_CAP[c], children: mon.length ? <BangMon mon={mon} cap={c} tietNgoaiMon={ketQua.filter((t) => t.cap === c && t.kq.daKhai > 0).reduce((a, t) => a + t.kq.tietNgoaiMon, 0)} toanCap /> : <Text type="secondary">Chưa có trường nào khai tiết dạy.</Text> }
        })} />
        <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
          Chỉ cộng các trường đã khai tiết dạy. Trường còn dư tiết ở một môn có thể cử giáo viên dạy liên trường cho trường đang dạy vượt ở môn đó; phần còn lại là nhu cầu hợp đồng. Bảng này bổ sung cho bảng điều tiết theo định mức ở thẻ "Rà soát định mức TT 100".
        </Text>
      </Card>
      <Drawer title={tChiTiet ? `${tChiTiet.dv.ten} - chế độ làm việc TT 99` : ''} size="min(1440px, 96vw)" styles={{ body: { padding: 16 } }} open={!!tChiTiet} onClose={() => setChiTiet(undefined)} destroyOnHidden>
        {tChiTiet && (
          <>
            <Space size={[8, 8]} wrap style={{ marginBottom: 8 }}>
              {nhanTinhTrang(tChiTiet)}
              <Tag>{tChiTiet.tongLop} lớp{tChiTiet.soPhanHieu ? `, ${tChiTiet.soPhanHieu} phân hiệu` : ''}</Tag>
              <Tag>Văn bản của hiệu trưởng: {vanBanCua(tChiTiet.ban) || 'chưa khai'}</Tag>
              <Tag>Tư vấn học sinh: {fmt(tChiTiet.kq.tuVanDaDung)}/{tChiTiet.kq.quyTuVan} tiết</Tag>
              {tChiTiet.tongLop > 0 && <Tag color={tChiTiet.kq.soChuNhiem === tChiTiet.tongLop ? 'success' : 'warning'}>Chủ nhiệm: {tChiTiet.kq.soChuNhiem}/{tChiTiet.tongLop} lớp</Tag>}
              <Button size="small" icon={<FileExcelOutlined />} loading={dangXuat} onClick={() => xuat([tChiTiet], false)}>Xuất Excel</Button>
            </Space>
            {tChiTiet.ban?.ghiChu && <Alert type="info" showIcon style={{ marginBottom: 8 }} title={`Ý kiến của đơn vị: ${tChiTiet.ban.ghiChu}`} />}
            {tChiTiet.kq.luuY.map((x) => <Alert key={x} type="warning" showIcon style={{ marginBottom: 8 }} title={x} />)}
            <div style={{ marginBottom: 8 }}><QuyDinhTiet cap={tChiTiet.cap} quyTuVan={tChiTiet.kq.quyTuVan} soPhanHieu={tChiTiet.soPhanHieu} /></div>
            <BangNguoi kq={tChiTiet.kq} cap={tChiTiet.cap} soPhanHieu={tChiTiet.soPhanHieu} hopDong={tChiTiet.ban?.hopDong} />
            {dsNghi(tChiTiet).length > 0 && <><Typography.Title level={5}>Nghỉ thai sản và người dạy thay</Typography.Title><BangNghiThaiSan ds={dsNghi(tChiTiet)} namHoc={dot.namHoc} /></>}
            <Typography.Title level={5}>Tổng hợp cân đối tiết dạy và giáo viên</Typography.Title>
            <TongTietTheoLop t={tChiTiet} />
            <BangCanDoi t={tChiTiet} />
            <BangBuoi2 t={tChiTiet} />
            <Typography.Title level={5}>Đối chiếu tiết thực dạy với tiết theo số lớp của từng môn</Typography.Title>
            <BangMon mon={tChiTiet.kq.mon} cap={tChiTiet.cap} tietNgoaiMon={tChiTiet.kq.tietNgoaiMon} />
          </>
        )}
      </Drawer>
    </>
  )
}
