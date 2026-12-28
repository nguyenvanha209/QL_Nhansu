import { ghiKetXuat } from '@/utils/nhatKyKetXuat'
import { useState, useMemo, useEffect } from 'react'
import {
  Card, Table, Input, Select, Space, Typography, Tag, Drawer, Descriptions,
  DatePicker, Button, Empty, Statistic, Alert, Row, Col,
} from 'antd'
import { SearchOutlined, EyeOutlined, DownloadOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useNhatKyStore } from '@/store/nhatKyStore'
import { docNhatKy } from '@/lib/nhatKyMayChu'
import { useDanhMucStore } from '@/store/danhMucStore'
import { formatDatetime, matchSearch } from '@/utils/helpers'
import type { NhatKyThaoTac } from '@/types/luong'

const { Title, Text } = Typography
const { RangePicker } = DatePicker

const NHAN_HANH_DONG: Record<string, { nhan: string; mau: string }> = {
  CREATE:     { nhan: 'Thêm mới',        mau: 'green' },
  UPDATE:     { nhan: 'Cập nhật',        mau: 'blue' },
  DELETE:     { nhan: 'Xóa',             mau: 'red' },
  VIEW:       { nhan: 'Xem',             mau: 'default' },
  EXPORT:     { nhan: 'Kết xuất',        mau: 'cyan' },
  LOGIN:      { nhan: 'Đăng nhập',       mau: 'purple' },
  LOGIN_FAIL: { nhan: 'Đăng nhập hỏng',  mau: 'volcano' },
  LOGOUT:     { nhan: 'Đăng xuất',       mau: 'default' },
  APPROVE:    { nhan: 'Phê duyệt',       mau: 'success' },
  REJECT:     { nhan: 'Từ chối',         mau: 'error' },
  PASSWORD:   { nhan: 'Đổi mật khẩu',    mau: 'gold' },
  PERMISSION: { nhan: 'Đổi quyền',       mau: 'magenta' },
}

const NHAN_DOI_TUONG: Record<string, string> = {
  User: 'Tài khoản',
  VienChuc: 'Hồ sơ nhân sự',
  DeXuatLuong: 'Đề xuất lương',
  ChuyenCongTac: 'Chuyển công tác',
  HeSoLuong: 'Hệ số lương',
  PhuCap: 'Phụ cấp',
  DanhMuc: 'Danh mục',
  TepKetXuat: 'Tệp tải về',
  ThongBaoKetQua: 'Thông báo kết quả',
  RaSoatQuyen: 'Rà soát quyền',
  ViecDinhKy: 'Việc bảo mật định kỳ',
}

export default function AuditLogPage() {
  const nhatKyCu = useNhatKyStore((s) => s.nhatKys)
  const donVis = useDanhMucStore((s) => s.donVis)

  const [search, setSearch] = useState('')
  const [locHanhDong, setLocHanhDong] = useState<string | undefined>()
  const [locDoiTuong, setLocDoiTuong] = useState<string | undefined>()
  const [locNguoi, setLocNguoi] = useState<string | undefined>()
  const [khoang, setKhoang] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null)
  const [xemChiTiet, setXemChiTiet] = useState<NhatKyThaoTac | null>(null)

  // Nhật ký nằm ở bảng riêng trên máy chủ: chưa chọn khoảng ngày thì xem 90 ngày gần nhất.
  // Máy chủ chưa có bảng này thì đọc kho nhật ký cũ.
  const [mayChu, setMayChu] = useState<NhatKyThaoTac[] | null>(null)
  const [dangTai, setDangTai] = useState(true)
  const [loiTai, setLoiTai] = useState('')
  const [lan, setLan] = useState(0)
  const tu = khoang?.[0].startOf('day').valueOf()
  const den = khoang?.[1].endOf('day').valueOf()
  useEffect(() => {
    let bo = false
    docNhatKy(tu ? new Date(tu) : dayjs().subtract(90, 'day').startOf('day').toDate(), new Date(den ?? Date.now() + 60_000))
      .then((ds) => { if (!bo) { setMayChu(ds); setLoiTai('') } })
      .catch((e: Error) => { if (!bo) setLoiTai(e.message) })
      .finally(() => { if (!bo) setDangTai(false) })
    return () => { bo = true }
  }, [tu, den, lan])
  const nhatKys = mayChu ?? nhatKyCu

  const dsNguoi = useMemo(
    () => [...new Set(nhatKys.map((n) => n.userFullName).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')),
    [nhatKys],
  )

  const data = useMemo(() => {
    return nhatKys
      .filter((n) => {
        if (locHanhDong && n.action !== locHanhDong) return false
        if (locDoiTuong && n.entity !== locDoiTuong) return false
        if (locNguoi && n.userFullName !== locNguoi) return false
        if (khoang) {
          const t = dayjs(n.thoiGian)
          if (t.isBefore(khoang[0].startOf('day')) || t.isAfter(khoang[1].endOf('day'))) return false
        }
        if (search) return matchSearch(`${n.userFullName} ${n.moTa} ${n.entity}`, search)
        return true
      })
      .sort((a, b) => (b.thoiGian ?? '').localeCompare(a.thoiGian ?? ''))
  }, [nhatKys, locHanhDong, locDoiTuong, locNguoi, khoang, search])

  // Vài con số để nhìn ra ngay tình hình truy cập
  const thongKe = useMemo(() => {
    const homNay = dayjs().startOf('day')
    const trongNgay = nhatKys.filter((n) => dayjs(n.thoiGian).isAfter(homNay))
    return {
      tong: nhatKys.length,
      dangNhapHomNay: trongNgay.filter((n) => n.action === 'LOGIN').length,
      hongHomNay: trongNgay.filter((n) => n.action === 'LOGIN_FAIL').length,
      thaoTacHomNay: trongNgay.filter((n) => !['LOGIN', 'LOGOUT', 'LOGIN_FAIL'].includes(n.action)).length,
    }
  }, [nhatKys])

  const tenDonVi = (id?: string) => (id ? donVis.find((d) => d.id === id)?.ten ?? id : '-')

  const xuatCSV = () => {
    const dong = [
      ['Thời gian', 'Người thực hiện', 'Hành động', 'Đối tượng', 'Đơn vị', 'Mô tả', 'Thiết bị', 'Địa chỉ mạng'].join(','),
      ...data.map((n) => [
        formatDatetime(n.thoiGian),
        n.userFullName,
        NHAN_HANH_DONG[n.action]?.nhan ?? n.action,
        NHAN_DOI_TUONG[n.entity] ?? n.entity,
        tenDonVi(n.donViId),
        n.moTa,
        n.thietBi ?? '',
        n.diaChi ?? '',
      ].map((o) => `"${String(o).replace(/"/g, '""')}"`).join(',')),
    ].join('\n')

    const blob = new Blob(['﻿' + dong], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `nhat-ky-thao-tac-${dayjs().format('YYYYMMDD-HHmm')}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
    ghiKetXuat(a.download)
  }

  const cols = [
    {
      title: 'Thời gian', dataIndex: 'thoiGian', key: 'tg', width: 108,
      render: (v: string) => (
        <div style={{ lineHeight: 1.35, whiteSpace: 'nowrap' }}>
          <div>{dayjs(v).format('DD/MM/YYYY')}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>{dayjs(v).format('HH:mm:ss')}</Text>
        </div>
      ),
    },
    {
      title: 'Người thực hiện', dataIndex: 'userFullName', key: 'nguoi', width: 190,
      render: (v: string, r: NhatKyThaoTac) => (
        <div style={{ lineHeight: 1.35, whiteSpace: 'normal', wordBreak: 'break-word' }}>
          <div style={{ fontWeight: 500 }}>{v}</div>
          {r.donViId && !(v ?? '').includes(tenDonVi(r.donViId)) && <Text type="secondary" style={{ fontSize: 12 }}>{tenDonVi(r.donViId)}</Text>}
        </div>
      ),
    },
    {
      title: 'Thao tác', dataIndex: 'action', key: 'hd', width: 120,
      render: (v: string, r: NhatKyThaoTac) => {
        const t = NHAN_HANH_DONG[v] ?? { nhan: v, mau: 'default' }
        return (
          <div style={{ lineHeight: 1.35 }}>
            <Tag color={t.mau} style={{ marginInlineEnd: 0 }}>{t.nhan}</Tag>
            <div><Text type="secondary" style={{ fontSize: 12 }}>{NHAN_DOI_TUONG[r.entity] ?? r.entity}</Text></div>
          </div>
        )
      },
    },
    {
      title: 'Nội dung', dataIndex: 'moTa', key: 'mota',
      render: (v: string) => (
        <Typography.Paragraph style={{ margin: 0, minWidth: 180 }} ellipsis={{ rows: 2, tooltip: v }}>{v}</Typography.Paragraph>
      ),
    },
    {
      title: '', key: 'xem', width: 46, align: 'center' as const,
      render: (_: unknown, r: NhatKyThaoTac) => (
        <Button type="text" size="small" icon={<EyeOutlined />} onClick={() => setXemChiTiet(r)} />
      ),
    },
  ]

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Title level={4} style={{ margin: 0 }}>Nhật ký thao tác hệ thống</Title>
        <Space>
          <Button onClick={() => { setDangTai(true); setLan((n) => n + 1) }}>Tải lại</Button>
          <Button icon={<DownloadOutlined />} onClick={xuatCSV} disabled={!data.length}>Xuất CSV</Button>
        </Space>
      </div>

      {loiTai && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={`Không tải được nhật ký: ${loiTai}`} />}
      <Row gutter={12} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={6}><Card size="small"><Statistic title="Tổng bản ghi" value={thongKe.tong} /></Card></Col>
        <Col xs={12} sm={6}><Card size="small"><Statistic title="Đăng nhập hôm nay" value={thongKe.dangNhapHomNay} styles={{ content: { color: '#722ed1' } }} /></Card></Col>
        <Col xs={12} sm={6}><Card size="small"><Statistic title="Đăng nhập hỏng hôm nay" value={thongKe.hongHomNay} styles={{ content: { color: thongKe.hongHomNay ? '#cf1322' : undefined } }} /></Card></Col>
        <Col xs={12} sm={6}><Card size="small"><Statistic title="Thao tác hôm nay" value={thongKe.thaoTacHomNay} styles={{ content: { color: '#1677ff' } }} /></Card></Col>
      </Row>

      <Space wrap style={{ marginBottom: 16 }}>
        <Input prefix={<SearchOutlined />} placeholder="Tìm theo người, nội dung..." style={{ width: 240 }}
          value={search} onChange={(e) => setSearch(e.target.value)} allowClear />
        <Select placeholder="Hành động" style={{ width: 165 }} value={locHanhDong} onChange={setLocHanhDong} allowClear
          options={Object.entries(NHAN_HANH_DONG).map(([k, v]) => ({ value: k, label: v.nhan }))} />
        <Select placeholder="Đối tượng" style={{ width: 165 }} value={locDoiTuong} onChange={setLocDoiTuong} allowClear
          options={Object.entries(NHAN_DOI_TUONG).map(([k, v]) => ({ value: k, label: v }))} />
        <Select placeholder="Người thực hiện" style={{ width: 260 }} popupMatchSelectWidth={false} value={locNguoi} onChange={setLocNguoi} allowClear showSearch
          options={dsNguoi.map((v) => ({ value: v, label: v }))} />
        <RangePicker format="DD/MM/YYYY" value={khoang} placeholder={mayChu ? ['90 ngày gần nhất', 'đến nay'] : undefined} onChange={(v) => { setDangTai(true); setKhoang(v as never) }} />
      </Space>

      <Table dataSource={data} columns={cols} rowKey="id" size="small" loading={dangTai} scroll={{ x: 640 }}
        pagination={{ pageSize: 50, showSizeChanger: true, pageSizeOptions: [20, 50, 100, 200], showTotal: (t) => `${t} bản ghi` }}
      />

      <Drawer
        title="Chi tiết thao tác"
        open={!!xemChiTiet}
        onClose={() => setXemChiTiet(null)}
        width={560}
      >
        {xemChiTiet && (
          <>
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="Thời gian">{formatDatetime(xemChiTiet.thoiGian)}</Descriptions.Item>
              <Descriptions.Item label="Người thực hiện">{xemChiTiet.userFullName}</Descriptions.Item>
              <Descriptions.Item label="Hành động">
                <Tag color={NHAN_HANH_DONG[xemChiTiet.action]?.mau ?? 'default'}>
                  {NHAN_HANH_DONG[xemChiTiet.action]?.nhan ?? xemChiTiet.action}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Đối tượng">
                {NHAN_DOI_TUONG[xemChiTiet.entity] ?? xemChiTiet.entity}
              </Descriptions.Item>
              <Descriptions.Item label="Đơn vị">{tenDonVi(xemChiTiet.donViId)}</Descriptions.Item>
              <Descriptions.Item label="Nội dung">{xemChiTiet.moTa}</Descriptions.Item>
              <Descriptions.Item label="Thiết bị">{xemChiTiet.thietBi ?? '-'}</Descriptions.Item>
              <Descriptions.Item label="Địa chỉ mạng (IP)">{xemChiTiet.diaChi ?? '-'}</Descriptions.Item>
              <Descriptions.Item label="Mã bản ghi">
                <Text code style={{ fontSize: 12 }}>{xemChiTiet.entityId ?? '-'}</Text>
              </Descriptions.Item>
            </Descriptions>

            <Title level={5} style={{ marginTop: 20 }}>Các trường đã thay đổi</Title>
            {xemChiTiet.chiTiet?.length ? (
              <Table scroll={{ x: 'max-content' }}
                size="small"
                pagination={false}
                rowKey={(r) => r.truong}
                dataSource={xemChiTiet.chiTiet}
                columns={[
                  { title: 'Trường', dataIndex: 'truong', key: 't', width: 150 },
                  { title: 'Trước', dataIndex: 'truoc', key: 'a', render: (v: string) => <Text delete type="secondary">{v}</Text> },
                  { title: 'Sau', dataIndex: 'sau', key: 'b', render: (v: string) => <Text strong style={{ color: '#389e0d' }}>{v}</Text> },
                ]}
              />
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Thao tác này không ghi chi tiết từng trường"
              />
            )}
          </>
        )}
      </Drawer>
    </Card>
  )
}
