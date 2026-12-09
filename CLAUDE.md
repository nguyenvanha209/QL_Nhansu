# QL_Nhansu - nguyên tắc chung

## Bảng biểu (màn hình và Excel)

- **Mọi bảng có dòng tổng cộng thì dòng tổng đặt ngay dưới tiêu đề, trên dòng dữ liệu đầu tiên** (anh Hạ chốt 09/12/2026).
  - Bảng antd: `summary={() => <Table.Summary fixed="top">…</Table.Summary>}` kèm `sticky` (VD `{...BANG_CHUAN}` hoặc `sticky={{ offsetHeader: 0 }}`) - thiếu `sticky`/`scroll.y` thì antd vẫn vẽ dòng tổng ở cuối.
  - Bảng tự dựng dòng tổng trong `dataSource`: đưa dòng tổng lên đầu mảng; bảng chia khối (theo cấp, theo trường) thì dòng tổng của khối đứng đầu khối, tổng toàn bộ đứng đầu bảng.
  - Xuất Excel: dòng tổng ngay sau dòng tiêu đề cột (và dòng đánh số cột nếu có), trước người / dòng đầu tiên.
