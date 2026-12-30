import { useEffect, useMemo, useState } from 'react'
import {
  Card, Typography, Select, Segmented, Tabs, Button, Space, Table, Tag, Alert, Input, DatePicker, App, Empty, Row, Col,
  Statistic, Badge, Tooltip, Descriptions, Dropdown,
} from 'antd'
import {
  SyncOutlined, SaveOutlined, SendOutlined, DownloadOutlined, FileWordOutlined, FilePdfOutlined, DeleteOutlined, RollbackOutlined,
  NotificationOutlined, CheckCircleOutlined, ClockCircleOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { useAuth } from '@/hooks/useAuth'
import { useDeXuatStore } from '@/store/deXuatStore'
import { useVienChucStore } from '@/store/vienChucStore'
import { useDanhMucStore } from '@/store/danhMucStore'
import { useLuongStore } from '@/store/luongStore'
import { useThongBaoStore } from '@/store/thongBaoStore'
import {
  type CapHocTB, type DongThongBao, type KyXet, type LoaiThongBaoKQ, type ThongBaoKetQua,
  LOAI_THONG_BAO_KQ, TEN_CAP_TB, idThongBao, khoangKy, tenKy,
} from '@/types/thongBao'
import { demTheoNhom, ghiChuTheoThamQuyen, noiDungThongBao, sapXepDong, taiWordThongBao, theoThuTuTruong, tongHopDanhSach, xuatExcelThongBao } from '@/utils/thongBaoKetQua'
import { formatDate, formatDatetime } from '@/utils/helpers'
import { laTimesNewRoman, NHAC_CHO_PHEP_PHONG } from '@/utils/phongPdf'
import { danhDauDaXem, daXemThongBao } from '@/utils/thongBaoDaXem'
import QuyetDinhCbqlModal from '@/components/QuyetDinhCbqlModal'
import MinhChungField, { DanhSachMinhChung } from '@/components/MinhChungField'

const { Title, Text, Paragraph } = Typography

const CAC_LOAI: LoaiThongBaoKQ[] = ['NANG_LUONG_TX', 'PCTN_LAN_DAU', 'PCTN_NANG', 'NANG_TRUOC_HAN']
/** Nâng lương trước thời hạn: mỗi năm một đợt - không theo kỳ 6 tháng */
/** Danh sách kèm thông báo ra PDF - tải jsPDF và phông Times khi bấm, không kèm vào gói trang */
const xuatPdf = (tb: ThongBaoKetQua, chiCap?: CapHocTB) => import('@/utils/pdfThongBao').then((m) => m.xuatPdfThongBao(tb, chiCap))

const kyCua = (l: LoaiThongBaoKQ, ky: KyXet): KyXet => (l === 'NANG_TRUOC_HAN' ? 'NAM' : ky)
const CAC_CAP: CapHocTB[] = ['MAM_NON', 'TIEU_HOC', 'THCS']
const kyHienHanh = (): { nam: number; ky: KyXet } => {
  const d = dayjs()
  // Kỳ 6 tháng đầu xét vào tháng 6, công bố đầu tháng 7; kỳ 6 tháng cuối xét tháng 12
  return { nam: d.year(), ky: d.month() < 6 ? 'H1' : 'H2' }
}

export default function ThongBaoKetQuaPage() {
  const { hasPermission, scopeDonViId } = useAuth()
  // Cán bộ VHXH tổng hợp, soạn (thongBao write); Lãnh đạo Phòng VHXH ban hành (thongBao approve); đơn vị chỉ xem bản đã ban hành
  const coQuanLy = !scopeDonViId && (hasPermission('thongBao', 'write') || hasPermission('thongBao', 'approve'))
  return coQuanLy ? <QuanLyThongBao /> : <XemThongBao />
}

// ───────────────────────────── Phòng VH-XH: lập và ban hành ─────────────────────────────

function QuanLyThongBao() {
  const [{ nam, ky }, setKy] = useState(kyHienHanh)
  const [loai, setLoai] = useState<LoaiThongBaoKQ>('NANG_LUONG_TX')
  const thongBaos = useThongBaoStore((s) => s.thongBaos)
  const deXuats = useDeXuatStore((s) => s.deXuats)
  const donVis = useDanhMucStore((s) => s.donVis)
  // Soạn quyết định CBQL: chọn từ mọi thông báo đã ban hành, không phụ thuộc thẻ / kỳ đang mở
  const daBanHanhs = useMemo(() => thongBaos.filter((t) => t.trangThai === 'DA_BAN_HANH')
    .sort((a, b) => (b.ngayThongBao || b.updatedAt).localeCompare(a.ngayThongBao || a.updatedAt)), [thongBaos])
  const [tbQd, setTbQd] = useState<ThongBaoKetQua | undefined>()

  // Phiếu trong kỳ còn đang ở các bước trước - nhắc để không bỏ sót người khi tổng hợp
  const conDangXuLy = useMemo(() => {
    const { tu, den } = khoangKy(ky, nam)
    return deXuats.filter((d) => (d.loai === 'NANG_BAC' || d.loai === 'PHU_CAP_THAM_NIEN' || d.loai === 'PCTN_LAN_DAU')
      && ['NHAP', 'CHO_HIEU_TRUONG_DUYET', 'CHO_XET_DUYET', 'CHO_PHE_DUYET', 'YEU_CAU_BO_SUNG'].includes(d.trangThai)
      && d.chiTiet.some((c) => c.ngayHieuLuc >= tu && c.ngayHieuLuc <= den))
  }, [deXuats, nam, ky])

  // Danh sách năm cố định (2024 → năm sau), không trượt theo năm đang chọn
  const namNay = dayjs().year()
  const namOptions = Array.from({ length: Math.max(namNay + 1, nam) - 2024 + 1 }, (_, i) => 2024 + i)
    .reverse().map((n) => ({ value: n, label: `Năm ${n}` }))

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <div>
          <Title level={4} style={{ margin: 0 }}>Thông báo kết quả nâng lương, phụ cấp thâm niên</Title>
          <Text type="secondary">
            Tổng hợp từ các phiếu đã phê duyệt trong kỳ.
          </Text>
        </div>
        <Space wrap>
          <Select value={nam} options={namOptions} onChange={(v) => setKy({ nam: v, ky })} style={{ minWidth: 150 }} popupMatchSelectWidth={false} aria-label="Năm" />
          <Segmented<KyXet>
            value={ky}
            onChange={(v) => setKy({ nam, ky: v })}
            options={[{ value: 'H1', label: '6 tháng đầu năm' }, { value: 'H2', label: '6 tháng cuối năm' }]}
          />
          <Tooltip title={daBanHanhs.length ? 'Chọn thông báo đã ban hành để soạn quyết định cho Hiệu trưởng, Phó Hiệu trưởng' : 'Chưa có thông báo nào được ban hành'}>
            <Dropdown
              disabled={!daBanHanhs.length}
              trigger={['click']}
              menu={{
                items: daBanHanhs.map((t) => ({
                  key: t.id,
                  disabled: !t.dong.some((d) => d.laCBQL),
                  label: `TB số ${t.soThongBao}/TB-UBND - ${LOAI_THONG_BAO_KQ[t.loai].tenNgan} ${tenKy(t.ky, t.nam)} (${t.dong.filter((d) => d.laCBQL).length} CBQL)`,
                })),
                onClick: ({ key }) => setTbQd(daBanHanhs.find((t) => t.id === key)),
              }}
            >
              <Button type="primary" icon={<FileWordOutlined />}>Soạn quyết định CBQL</Button>
            </Dropdown>
          </Tooltip>
        </Space>
      </div>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        title={`Kỳ ${tenKy(ky, nam)}: xét đến hết ${formatDate(khoangKy(ky, nam).den)}.`}
        description={conDangXuLy.length > 0
          ? `Còn ${conDangXuLy.length} phiếu chưa phê duyệt (${[...new Set(conDangXuLy.map((d) => donVis.find((v) => v.id === d.donViId)?.ten ?? ''))].join(', ')}).`
          : undefined}
      />
      <Tabs
        className="tabs-xuong-dong"
        activeKey={loai}
        onChange={(k) => setLoai(k as LoaiThongBaoKQ)}
        items={CAC_LOAI.map((l) => {
          const tb = thongBaos.find((t) => t.id === idThongBao(l, nam, kyCua(l, ky)))
          return {
            key: l,
            label: (
              <Space size={6}>
                {LOAI_THONG_BAO_KQ[l].tenNgan}
                {tb?.trangThai === 'DA_BAN_HANH'
                  ? <Tag color="success" style={{ marginInlineEnd: 0 }}>Đã ban hành</Tag>
                  : tb ? <Tag color="gold" style={{ marginInlineEnd: 0 }}>Nháp</Tag> : null}
              </Space>
            ),
            children: <LapThongBao key={`${l}-${nam}-${kyCua(l, ky)}`} loai={l} nam={nam} ky={kyCua(l, ky)} />,
          }
        })}
      />
      {tbQd && <QuyetDinhCbqlModal tb={tbQd} onClose={() => setTbQd(undefined)} />}
    </Card>
  )
}

function LapThongBao({ loai, nam, ky }: { loai: LoaiThongBaoKQ; nam: number; ky: KyXet }) {
  const { message, modal } = App.useApp()
  const taiPdf = (tb: ThongBaoKetQua) => xuatPdf(tb).then((p) => { if (!laTimesNewRoman(p)) message.info(NHAC_CHO_PHEP_PHONG, 8) }).catch((e) => message.error(`Không xuất được PDF: ${e instanceof Error ? e.message : e}`))
  const { currentUser, hasPermission } = useAuth()
  const coSoan = hasPermission('thongBao', 'write')
  const coBanHanh = hasPermission('thongBao', 'approve')
  const id = idThongBao(loai, nam, ky)
  const thongBaos = useThongBaoStore((s) => s.thongBaos)
  const luuThongBao = useThongBaoStore((s) => s.luuThongBao)
  const xoaThongBao = useThongBaoStore((s) => s.xoaThongBao)
  const ganFileKySo = useThongBaoStore((s) => s.ganFileKySo)
  const deXuats = useDeXuatStore((s) => s.deXuats)
  const vienChucs = useVienChucStore((s) => s.vienChucs)
  const donVis = useDanhMucStore((s) => s.donVis)
  const chucDanhs = useDanhMucStore((s) => s.chucDanhs)
  const heSoLuongs = useLuongStore((s) => s.heSoLuongs)

  const daLuu = thongBaos.find((t) => t.id === id)
  const nguoiKyTruoc = [...thongBaos].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).find((t) => t.nguoiKy)?.nguoiKy ?? ''
  const [banSua, setBan] = useState<ThongBaoKetQua | undefined>(daLuu)
  const ban = useMemo(() => banSua && theoThuTuTruong(banSua, deXuats), [banSua, deXuats])
  useEffect(() => { setBan(daLuu) }, [daLuu?.updatedAt])
  const daBanHanh = ban?.trangThai === 'DA_BAN_HANH'
  const [moQd, setMoQd] = useState(false)

  const tongHop = (): DongThongBao[] => tongHopDanhSach(loai, nam, ky, {
    deXuats, vienChucs, donVis, chucDanhs, heSoLuongs,
    thongBaoKhac: thongBaos.filter((t) => t.id !== id),
  })
  const ungVien = useMemo(tongHop, [deXuats, vienChucs, donVis, chucDanhs, heSoLuongs, thongBaos, loai, nam, ky])

  const taoBan = () => setBan({
    id, loai, nam, ky, soThongBao: '', ngayThongBao: '', nguoiKy: nguoiKyTruoc, trangThai: 'NHAP',
    dong: ungVien, nguoiLapId: currentUser?.id, nguoiLap: currentUser?.fullName, createdAt: '', updatedAt: '',
  })

  // Tổng hợp lại: thêm người mới đủ điều kiện, giữ ghi chú đã sửa, bỏ người không còn trong phiếu.
  // Phần "UBND phường ra QĐ" luôn đặt lại theo chức vụ: chỉ Hiệu trưởng, Phó Hiệu trưởng.
  const tongHopLai = () => {
    if (!ban) return
    const moi = tongHop()
    const cu = new Map(ban.dong.map((d) => [d.key, d]))
    const ds = moi.map((d) => {
      const c = cu.get(d.key)
      return c ? { ...d, ghiChu: ghiChuTheoThamQuyen(c.ghiChu, d.laCBQL), ngayTotNghiep: c.ngayTotNghiep } : d
    })
    const them = moi.filter((d) => !cu.has(d.key)).length
    const bo = ban.dong.filter((d) => !moi.some((m) => m.key === d.key)).length
    setBan({ ...ban, dong: ds })
    message.info(`Đã tổng hợp lại: ${ds.length} người${them ? `, thêm ${them}` : ''}${bo ? `, bỏ ${bo} (phiếu không còn đủ điều kiện)` : ''}`)
  }

  const luu = (trangThai: ThongBaoKetQua['trangThai'] = 'NHAP', them?: Partial<ThongBaoKetQua>) => {
    if (!ban) return
    const { createdAt: _c, updatedAt: _u, ...du } = { ...ban, ...them, trangThai }
    luuThongBao(du)
  }

  const banHanh = () => {
    if (!ban) return
    const thieu = [!ban.soThongBao.trim() && 'số thông báo', !ban.ngayThongBao && 'ngày thông báo', !ban.nguoiKy.trim() && 'người ký'].filter(Boolean)
    if (thieu.length) { message.error(`Nhập ${thieu.join(', ')} trước khi ban hành`); return }
    if (!ban.dong.length) { message.error('Danh sách chưa có ai'); return }
    const choPheDuyet = ban.dong.filter((d) => !d.daPheDuyet).length
    modal.confirm({
      title: `Ban hành Thông báo số ${ban.soThongBao}/TB-UBND?`,
      content: (
        <div>
          <p>{ban.dong.length} người, gửi tới kế toán, hiệu trưởng các trường theo cấp học.</p>
          {choPheDuyet > 0 && <Alert type="warning" showIcon title={`${choPheDuyet} người thuộc phiếu chưa được Lãnh đạo Phòng phê duyệt`} description="Hồ sơ lương của những người này chỉ tự cập nhật khi phiếu được phê duyệt." />}
        </div>
      ),
      okText: 'Ban hành',
      onOk: () => {
        luu('DA_BAN_HANH', { banHanhLuc: new Date().toISOString(), nguoiBanHanh: currentUser?.fullName })
        message.success('Đã ban hành - các trường sẽ thấy thông báo theo cấp học')
      },
    })
  }

  if (!ban) {
    return (
      <div style={{ padding: '8px 0' }}>
        <Empty
          description={(
            <span>
              Chưa lập thông báo <b>{LOAI_THONG_BAO_KQ[loai].ten}</b> kỳ {tenKy(ky, nam)}.<br />
              Có <b>{ungVien.length}</b> người từ các phiếu đã phê duyệt đủ điều kiện đưa vào
              {ungVien.length > 0 && ` (${CAC_CAP.map((c) => `${TEN_CAP_TB[c].danhSach.replace('Các trường ', '')}: ${ungVien.filter((d) => d.cap === c).length}`).join('; ')})`}.
            </span>
          )}
        >
          {coSoan
            ? <Button type="primary" icon={<SyncOutlined />} onClick={taoBan} disabled={!ungVien.length}>Lập thông báo từ phiếu đã phê duyệt</Button>
            : <Typography.Text type="secondary">Chờ Phòng VHXH lập thông báo</Typography.Text>}
        </Empty>
      </div>
    )
  }

  const dem = demTheoNhom(ban.dong)
  const nd = noiDungThongBao(ban)
  const doiDong = (key: string, patch: Partial<DongThongBao>) => setBan({ ...ban, dong: ban.dong.map((d) => (d.key === key ? { ...d, ...patch } : d)) })
  const xoaDong = (key: string) => setBan({ ...ban, dong: ban.dong.filter((d) => d.key !== key) })
  const coThayDoi = !daLuu || JSON.stringify(daLuu) !== JSON.stringify(ban)

  return (
    <>
      <Row gutter={[16, 12]} style={{ marginBottom: 12 }}>
        <Col xs={24} lg={14}>
          <Space wrap align="end">
            <div>
              <Text type="secondary" style={{ fontSize: 13 }}>Số thông báo</Text>
              <Input addonAfter="/TB-UBND" value={ban.soThongBao} disabled={daBanHanh} onChange={(e) => setBan({ ...ban, soThongBao: e.target.value })} style={{ width: 190 }} placeholder="VD 422" />
            </div>
            <div>
              <Text type="secondary" style={{ fontSize: 13, display: 'block' }}>Ngày thông báo</Text>
              <DatePicker format="DD/MM/YYYY" value={ban.ngayThongBao ? dayjs(ban.ngayThongBao) : null} disabled={daBanHanh} onChange={(d) => setBan({ ...ban, ngayThongBao: d ? d.format('YYYY-MM-DD') : '' })} />
            </div>
            <div>
              <Text type="secondary" style={{ fontSize: 13 }}>Người ký (TM. UBND - Chủ tịch)</Text>
              <Input value={ban.nguoiKy} disabled={daBanHanh} onChange={(e) => setBan({ ...ban, nguoiKy: e.target.value })} style={{ width: 200 }} placeholder="Họ tên người ký" />
            </div>
          </Space>
        </Col>
        <Col xs={24} lg={10}>
          <Row gutter={8}>
            <Col span={6}><Statistic title="Tổng số" value={dem.tong} /></Col>
            <Col span={6}><Statistic title="CBQL" value={dem.cbql} /></Col>
            <Col span={6}><Statistic title="Giáo viên" value={dem.gv} /></Col>
            {(loai === 'NANG_LUONG_TX' || loai === 'NANG_TRUOC_HAN') && <Col span={6}><Statistic title="Nhân viên" value={dem.nv} /></Col>}
          </Row>
        </Col>
      </Row>

      <Space wrap style={{ marginBottom: 12 }}>
        {daBanHanh ? (
          <>
            <Tag color="success" icon={<CheckCircleOutlined />} style={{ padding: '4px 10px' }}>
              Đã ban hành {ban.banHanhLuc ? formatDatetime(ban.banHanhLuc) : ''}{ban.nguoiBanHanh ? ` - ${ban.nguoiBanHanh}` : ''}
            </Tag>
            {coBanHanh && <Button
              icon={<RollbackOutlined />}
              onClick={() => modal.confirm({
                title: 'Chuyển thông báo về bản nháp?',
                content: 'Đơn vị sẽ không thấy thông báo cho tới khi ban hành lại.',
                okText: 'Chuyển về nháp', okButtonProps: { danger: true },
                onOk: () => luu('NHAP', { banHanhLuc: undefined, nguoiBanHanh: undefined }),
              })}
            >
              Chuyển về nháp
            </Button>}
          </>
        ) : (
          <>
            {coSoan && <Button icon={<SyncOutlined />} onClick={tongHopLai}>Tổng hợp lại</Button>}
            <Button icon={<SaveOutlined />} disabled={!coThayDoi} onClick={() => { luu('NHAP'); message.success('Đã lưu nháp') }}>Lưu nháp</Button>
            {coBanHanh && <Button type="primary" icon={<SendOutlined />} onClick={banHanh}>Ban hành</Button>}
            {daLuu && coSoan && (
              <Button danger icon={<DeleteOutlined />} onClick={() => modal.confirm({ title: 'Xoá bản nháp thông báo này?', okText: 'Xoá', okButtonProps: { danger: true }, onOk: () => { xoaThongBao(id); setBan(undefined) } })}>
                Xoá nháp
              </Button>
            )}
          </>
        )}
        <Button icon={<DownloadOutlined />} onClick={() => xuatExcelThongBao(ban)}>Danh sách (Excel)</Button>
        <Button icon={<FilePdfOutlined />} onClick={() => taiPdf(ban)}>Danh sách (PDF)</Button>
        <Button icon={<FileWordOutlined />} onClick={() => taiWordThongBao(ban)}>Thông báo (Word)</Button>
        {/* Thông báo đã ban hành: Phòng VHXH soạn quyết định của UBND phường cho Hiệu trưởng, Phó Hiệu trưởng */}
        <Tooltip title={!daBanHanh ? 'Ban hành thông báo trước, sau đó soạn quyết định cho Hiệu trưởng, Phó Hiệu trưởng từ danh sách đã ban hành'
          : ban.dong.some((d) => d.laCBQL) ? 'Mỗi Hiệu trưởng, Phó Hiệu trưởng trong danh sách một quyết định' : 'Danh sách không có Hiệu trưởng, Phó Hiệu trưởng'}>
          <Button type={daBanHanh ? 'primary' : 'default'} ghost={daBanHanh} icon={<FileWordOutlined />} disabled={!daBanHanh || !ban.dong.some((d) => d.laCBQL)} onClick={() => setMoQd(true)}>
            Soạn quyết định CBQL ({ban.dong.filter((d) => d.laCBQL).length})
          </Button>
        </Tooltip>
      </Space>
      {moQd && daBanHanh && <QuyetDinhCbqlModal tb={ban} onClose={() => setMoQd(false)} />}
      {daBanHanh && daLuu && (
        <Card size="small" style={{ marginBottom: 12 }} title="Bản thông báo đã ký số (để các trường tra cứu)">
          {coSoan || coBanHanh
            ? <MinhChungField value={daLuu.fileKySo} onChange={(v) => ganFileKySo(daLuu.id, v)} taiLenBoi={currentUser?.fullName ?? ''} />
            : <DanhSachMinhChung value={daLuu.fileKySo} />}
          {!daLuu.fileKySo?.length && <Text type="warning" style={{ display: 'block', marginTop: 6, fontSize: 13 }}>Chưa tải bản ký số lên - các trường mới chỉ xem được trích ngang và danh sách.</Text>}
        </Card>
      )}
      {!daBanHanh && ungVien.some((u) => !ban.dong.some((d) => d.key === u.key)) && (
        <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={`Có ${ungVien.filter((u) => !ban.dong.some((d) => d.key === u.key)).length} người mới đủ điều kiện chưa có trong danh sách - bấm "Tổng hợp lại"`} />
      )}

      <Card size="small" title="Nội dung thông báo (xem trước)" style={{ marginBottom: 12 }}>
        <Paragraph strong style={{ textAlign: 'center', marginBottom: 4 }}>THÔNG BÁO<br />{nd.tieuDe}</Paragraph>
        {nd.doan.slice(0, 2).map((t) => <Paragraph key={t} style={{ marginBottom: 6, textIndent: 24 }}>{t}</Paragraph>)}
        <Text type="secondary" style={{ fontSize: 13 }}>Phần căn cứ và nơi nhận có đầy đủ trong file Word.</Text>
      </Card>

      <BangDanhSach tb={ban} sua={!daBanHanh} onDoi={doiDong} onXoa={xoaDong} />
    </>
  )
}

// ───────────────────────────── Bảng danh sách (dùng chung) ─────────────────────────────

type DongBang = (DongThongBao & { loaiDong: 'dong'; stt: number }) | { key: string; loaiDong: 'nhom'; ten: string; so: number }

function BangDanhSach({ tb, sua, onDoi, onXoa, chiCap, truongMinh }: {
  tb: ThongBaoKetQua; sua?: boolean; onDoi?: (key: string, patch: Partial<DongThongBao>) => void; onXoa?: (key: string) => void
  chiCap?: CapHocTB; truongMinh?: string
}) {
  const data: DongBang[] = []
  // Nâng trước thời hạn: một biểu chung, số thứ tự chạy suốt các cấp như tệp xuất ra
  const sttChung = tb.loai === 'NANG_TRUOC_HAN' ? new Map(sapXepDong(tb.dong).map((d, i) => [d.key, i + 1])) : undefined
  for (const cap of CAC_CAP) {
    if (chiCap && cap !== chiCap) continue
    const ds = sapXepDong(tb.dong.filter((d) => d.cap === cap))
    if (!ds.length) continue
    data.push({ key: `nhom-${cap}`, loaiDong: 'nhom', ten: TEN_CAP_TB[cap].danhSach, so: ds.length })
    ds.forEach((d, i) => data.push({ ...d, loaiDong: 'dong', stt: sttChung?.get(d.key) ?? i + 1 }))
  }
  if (!data.length) return <Empty description="Danh sách trống" />

  const la = (r: DongBang): r is Extract<DongBang, { loaiDong: 'dong' }> => r.loaiDong === 'dong'
  const pct = (n?: number) => (n ? `${n}%` : '')
  const hs = (n?: number) => (n == null ? '' : n.toFixed(2))
  const truongCot = { title: 'Trường', dataIndex: 'donViNgan', key: 'dv', width: 130 }

  const cotRieng = tb.loai === 'NANG_TRUOC_HAN'
    ? [
        { title: 'Chức vụ', dataIndex: 'chucVu', key: 'cv', width: 110 },
        truongCot,
        { title: 'Mã CDNN', dataIndex: 'maChucDanh', key: 'ma', width: 95 },
        {
          title: 'Đang hưởng', key: 'cu', width: 160,
          render: (_: unknown, r: DongBang) => la(r) && (
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>Bậc {r.bacCu} - {hs(r.heSoCu)}<div style={{ fontSize: 13, color: '#64748b' }}>từ {formatDate(r.mocCu ?? '')}</div></span>
          ),
        },
        { title: 'Thành tích', dataIndex: 'thanhTich', key: 'tt', width: 260 },
        { title: 'Nâng trước', key: 'st', width: 85, render: (_: unknown, r: DongBang) => la(r) && `${r.soThangTruocHan ?? ''} tháng` },
        {
          title: 'Nâng trước thời hạn', key: 'moi', width: 160,
          render: (_: unknown, r: DongBang) => la(r) && (
            <span style={{ fontVariantNumeric: 'tabular-nums' }}><b>Bậc {r.bacMoi} - {hs(r.heSoMoi)}</b><div style={{ fontSize: 13, color: '#64748b' }}>từ {formatDate(r.mocMoi ?? '')}</div></span>
          ),
        },
      ]
    : tb.loai === 'NANG_LUONG_TX'
    ? [
        { title: 'Chức vụ', dataIndex: 'chucVu', key: 'cv', width: 110 },
        truongCot,
        { title: 'Mã CDNN', dataIndex: 'maChucDanh', key: 'ma', width: 95 },
        {
          title: 'Đang hưởng', key: 'cu', width: 190,
          render: (_: unknown, r: DongBang) => la(r) && (
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              Bậc {r.bacCu} - {hs(r.heSoCu)}{r.tnvkCuPct ? ` + VK ${r.tnvkCuPct}%` : ''}
              <div style={{ fontSize: 13, color: '#64748b' }}>từ {formatDate(r.mocCu ?? '')}{r.baoLuu ? ` · BL ${hs(r.baoLuu)}` : ''}</div>
            </span>
          ),
        },
        {
          title: 'Nâng năm ' + tb.nam, key: 'moi', width: 200,
          render: (_: unknown, r: DongBang) => la(r) && (
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              <b>Bậc {r.bacMoi} - {hs(r.heSoMoi)}{r.tnvkMoiPct ? ` + VK ${r.tnvkMoiPct}%` : ''}</b>
              {r.laVuotKhung && <Tag color="purple" style={{ marginInlineStart: 6, fontSize: 11 }}>Vượt khung</Tag>}
              <div style={{ fontSize: 13, color: '#64748b' }}>từ {formatDate(r.mocMoi ?? '')}</div>
            </span>
          ),
        },
      ]
    : tb.loai === 'PCTN_LAN_DAU'
      ? [
          { title: 'Chức danh, trường', key: 'cd', width: 190, render: (_: unknown, r: DongBang) => la(r) && `${r.chucVu} - ${r.donViNgan}` },
          { title: 'Ngày tuyển dụng', key: 'td', width: 105, render: (_: unknown, r: DongBang) => la(r) && formatDate(r.ngayTuyenDung ?? '') },
          { title: 'Trình độ', dataIndex: 'trinhDo', key: 'trd', width: 150, ellipsis: true },
          {
            title: 'Ngày tốt nghiệp', key: 'tn', width: 130,
            render: (_: unknown, r: DongBang) => la(r) && (sua
              ? <DatePicker size="small" format="DD/MM/YYYY" value={r.ngayTotNghiep ? dayjs(r.ngayTotNghiep) : null} onChange={(d) => onDoi?.(r.key, { ngayTotNghiep: d?.format('YYYY-MM-DD') })} />
              : formatDate(r.ngayTotNghiep ?? '')),
          },
          { title: 'Bắt đầu đóng BHXH', dataIndex: 'thangBatDauBhxh', key: 'bh', width: 95 },
          { title: 'Mã CDNN', dataIndex: 'maChucDanh', key: 'ma', width: 95 },
          {
            title: 'Tỷ lệ - mốc xét - thời gian hưởng', key: 'qt', width: 250,
            render: (_: unknown, r: DongBang) => la(r) && (r.quaTrinh?.length
              ? r.quaTrinh.map((q) => <div key={q.mocXet} style={{ fontVariantNumeric: 'tabular-nums' }}><b>{q.tyLe}%</b> · {formatDate(q.mocXet)} · hưởng {formatDate(q.thoiGianHuong)}</div>)
              : <span><b>{pct(r.pctnMoi)}</b> · hưởng {formatDate(r.mocMoi ?? '')}</span>),
          },
        ]
      : [
          { title: 'Chức vụ', dataIndex: 'chucVu', key: 'cv', width: 110 },
          truongCot,
          { title: 'Mã CDNN', dataIndex: 'maChucDanh', key: 'ma', width: 95 },
          { title: 'Đang hưởng', key: 'cu', width: 130, render: (_: unknown, r: DongBang) => la(r) && <span>{pct(r.pctnCu)} <Text type="secondary" style={{ fontSize: 13 }}>từ {formatDate(r.mocCu ?? '')}</Text></span> },
          { title: 'Nâng (mới)', key: 'moi', width: 130, render: (_: unknown, r: DongBang) => la(r) && <span><b>{pct(r.pctnMoi)}</b> <Text type="secondary" style={{ fontSize: 13 }}>từ {formatDate(r.mocMoi ?? '')}</Text></span> },
        ]

  const soCot = 4 + cotRieng.length + (sua ? 1 : 0)
  return (
    <Table<DongBang>
      size="small"
      bordered
      pagination={false}
      dataSource={data}
      rowKey="key"
      scroll={{ x: 1100 }}
      rowClassName={(r) => (r.loaiDong === 'nhom' ? 'tb-nhom' : la(r) && truongMinh && r.donViId === truongMinh ? 'tb-truong-minh' : '')}
      columns={[
        {
          title: 'TT', key: 'stt', width: 50, align: 'center',
          onCell: (r) => (r.loaiDong === 'nhom' ? { colSpan: soCot, style: { textAlign: 'left' } } : {}),
          render: (_, r) => (r.loaiDong === 'nhom' ? <Text strong style={{ color: '#1e3a8a' }}>- {r.ten} - <Text type="secondary" style={{ fontWeight: 400 }}>({r.so} người)</Text></Text> : r.stt),
        },
        {
          title: 'Họ và tên', key: 'ten', width: 190, onCell: (r) => (r.loaiDong === 'nhom' ? { colSpan: 0 } : {}),
          render: (_, r) => la(r) && (
            <span>
              {r.hoTen}
              {!r.daPheDuyet && <Tooltip title={`Phiếu ${r.deXuatMa} đã thẩm định, chờ Lãnh đạo Phòng phê duyệt`}><ClockCircleOutlined style={{ color: '#d97706', marginInlineStart: 6 }} /></Tooltip>}
            </span>
          ),
        },
        { title: 'Ngày sinh', key: 'ns', width: 100, onCell: (r) => (r.loaiDong === 'nhom' ? { colSpan: 0 } : {}), render: (_, r) => la(r) && formatDate(r.ngaySinh ?? '') },
        ...cotRieng.map((c) => ({ ...c, onCell: (r: DongBang) => (r.loaiDong === 'nhom' ? { colSpan: 0 } : {}) })),
        {
          title: 'Ghi chú', key: 'gc', width: 180, onCell: (r) => (r.loaiDong === 'nhom' ? { colSpan: 0 } : {}),
          render: (_, r) => la(r) && (sua
            ? <Input size="small" value={r.ghiChu} onChange={(e) => onDoi?.(r.key, { ghiChu: e.target.value })} placeholder={tb.loai === 'PCTN_LAN_DAU' ? 'VD Thời gian tập sự 9 tháng' : ''} />
            : <Text style={{ fontSize: 13 }}>{r.ghiChu}</Text>),
        },
        ...(sua ? [{
          title: '', key: 'xoa', width: 44, onCell: (r: DongBang) => (r.loaiDong === 'nhom' ? { colSpan: 0 } : {}),
          render: (_: unknown, r: DongBang) => la(r) && <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => onXoa?.(r.key)} />,
        }] : []),
      ]}
      footer={() => <style>{'.tb-nhom > td { background: #eff6ff !important; } .tb-truong-minh > td { background: #fefce8 !important; }'}</style>}
    />
  )
}

// ───────────────────────────── Trường, lãnh đạo: xem thông báo đã ban hành ─────────────────────────────

function XemThongBao() {
  const { message } = App.useApp()
  const taiPdf = (tb: ThongBaoKetQua, chiCap?: CapHocTB) => xuatPdf(tb, chiCap).then((p) => { if (!laTimesNewRoman(p)) message.info(NHAC_CHO_PHEP_PHONG, 8) }).catch((e) => message.error(`Không xuất được PDF: ${e instanceof Error ? e.message : e}`))
  const { currentUser, scopeDonViId } = useAuth()
  const thongBaos = useThongBaoStore((s) => s.thongBaos)
  const donVis = useDanhMucStore((s) => s.donVis)
  const truong = donVis.find((d) => d.id === scopeDonViId)
  const capTruong = (truong?.loai === 'MAM_NON' || truong?.loai === 'TIEU_HOC' || truong?.loai === 'THCS') ? truong.loai as CapHocTB : undefined

  const dsBanHanh = useMemo(
    () => thongBaos
      .filter((t) => t.trangThai === 'DA_BAN_HANH')
      .filter((t) => !scopeDonViId || (capTruong && t.dong.some((d) => d.cap === capTruong)))
      .sort((a, b) => (b.ngayThongBao || b.updatedAt).localeCompare(a.ngayThongBao || a.updatedAt)),
    [thongBaos, scopeDonViId, capTruong],
  )
  const [chon, setChon] = useState<string | undefined>()
  const deXuats = useDeXuatStore((s) => s.deXuats)
  const tbChon = dsBanHanh.find((t) => t.id === chon) ?? dsBanHanh[0]
  const tb = useMemo(() => tbChon && theoThuTuTruong(tbChon, deXuats), [tbChon, deXuats])
  const [daXem, setDaXem] = useState(() => daXemThongBao(currentUser?.id))

  useEffect(() => {
    if (!tb || !currentUser) return
    danhDauDaXem(currentUser.id, tb)
    setDaXem(daXemThongBao(currentUser.id))
  }, [tb?.id, tb?.banHanhLuc])

  if (scopeDonViId && !capTruong) return <Card><Empty description="Đơn vị của tài khoản không phải trường mầm non, tiểu học hoặc THCS" /></Card>

  return (
    <Card>
      <Title level={4} style={{ marginTop: 0 }}>Thông báo kết quả nâng lương, phụ cấp thâm niên</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        {capTruong
          ? <>Thông báo của UBND phường, phần <b>{TEN_CAP_TB[capTruong].danhSach.toLowerCase()}</b>. Dòng của {truong?.ten} được tô vàng. Căn cứ thông báo, Hiệu trưởng ban hành quyết định theo thẩm quyền và gửi 01 bản về Phòng VH-XH; dòng ghi "UBND phường ra QĐ" (chỉ Hiệu trưởng, Phó Hiệu trưởng) do UBND phường ra quyết định.</>
          : 'Các thông báo đã ban hành của UBND phường.'}
      </Text>
      {!dsBanHanh.length ? (
        <Empty description="Chưa có thông báo nào được ban hành" />
      ) : (
        <Row gutter={16}>
          <Col xs={24} lg={7}>
            {dsBanHanh.map((t) => {
              const moi = !daXem.has(`${t.id}@${t.banHanhLuc}`)
              const soCuaTruong = scopeDonViId ? t.dong.filter((d) => d.donViId === scopeDonViId).length : t.dong.length
              return (
                <Card
                  key={t.id}
                  size="small"
                  hoverable
                  onClick={() => setChon(t.id)}
                  style={{ marginBottom: 8, borderColor: tb?.id === t.id ? '#2563eb' : undefined }}
                >
                  <Space orientation="vertical" size={2} style={{ width: '100%' }}>
                    <Space size={6} wrap>
                      <NotificationOutlined style={{ color: '#2563eb' }} />
                      <Text strong>TB số {t.soThongBao}/TB-UBND</Text>
                      {moi && <Badge status="error" text={<Text type="danger" style={{ fontSize: 13 }}>Mới</Text>} />}
                    </Space>
                    <Text style={{ fontSize: 14 }}>{LOAI_THONG_BAO_KQ[t.loai].tenNgan} - {tenKy(t.ky, t.nam)}</Text>
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      Ngày {formatDate(t.ngayThongBao)} · {scopeDonViId ? `trường mình ${soCuaTruong} người` : `${t.dong.length} người`}
                    </Text>
                  </Space>
                </Card>
              )
            })}
          </Col>
          <Col xs={24} lg={17}>
            {tb && (
              <>
                <Descriptions size="small" bordered column={{ xs: 1, md: 2 }} style={{ marginBottom: 12 }}>
                  <Descriptions.Item label="Thông báo">Số {tb.soThongBao}/TB-UBND ngày {formatDate(tb.ngayThongBao)}</Descriptions.Item>
                  <Descriptions.Item label="Người ký">TM. UBND - Chủ tịch {tb.nguoiKy}</Descriptions.Item>
                  <Descriptions.Item label="Trích yếu" span={2}>{noiDungThongBao(tb).tieuDe}</Descriptions.Item>
                  <Descriptions.Item label="Ban hành" span={2}>{formatDatetime(tb.banHanhLuc)}{tb.nguoiBanHanh ? ` - ${tb.nguoiBanHanh}` : ''}</Descriptions.Item>
                  <Descriptions.Item label="Văn bản đã ký số" span={2}>
                    {tb.fileKySo?.length ? <DanhSachMinhChung value={tb.fileKySo} /> : <Text type="secondary">Phòng VHXH chưa tải bản ký số lên</Text>}
                  </Descriptions.Item>
                  {capTruong && (
                    <Descriptions.Item label={TEN_CAP_TB[capTruong].danhSach} span={2}>
                      {tb.dong.filter((d) => d.cap === capTruong).length} người, trong đó {truong?.ten}: <b>{tb.dong.filter((d) => d.donViId === scopeDonViId).length}</b> người
                    </Descriptions.Item>
                  )}
                </Descriptions>
                <Space style={{ marginBottom: 12 }} wrap>
                  <Button icon={<DownloadOutlined />} onClick={() => xuatExcelThongBao(tb, capTruong)}>{capTruong ? `Danh sách mềm cấp ${TEN_CAP_TB[capTruong].danhSach.replace('Các trường ', '')} (Excel)` : 'Danh sách (Excel)'}</Button>
                  <Button icon={<FilePdfOutlined />} onClick={() => taiPdf(tb, capTruong)}>{capTruong ? `Danh sách cấp ${TEN_CAP_TB[capTruong].danhSach.replace('Các trường ', '')} (PDF)` : 'Danh sách (PDF)'}</Button>
                  {/* Tài khoản trường không tải bản Word dự thảo - tra cứu bằng bản đã ký số */}
                  {!scopeDonViId && <Button icon={<FileWordOutlined />} onClick={() => taiWordThongBao(tb)}>Thông báo (Word)</Button>}
                </Space>
                <BangDanhSach tb={tb} chiCap={capTruong} truongMinh={scopeDonViId ?? undefined} />
              </>
            )}
          </Col>
        </Row>
      )}
    </Card>
  )
}
