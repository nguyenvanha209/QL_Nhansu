# QL_Nhansu - nguyên tắc chung

## Bảng biểu (màn hình và Excel)

- **Mọi bảng có dòng tổng cộng thì dòng tổng đặt ngay dưới tiêu đề, trên dòng dữ liệu đầu tiên** (anh Hạ chốt 09/12/2026).
  - Bảng antd: `summary={() => <Table.Summary fixed="top">…</Table.Summary>}` kèm `sticky` (VD `{...BANG_CHUAN}` hoặc `sticky={{ offsetHeader: 0 }}`) - thiếu `sticky`/`scroll.y` thì antd vẫn vẽ dòng tổng ở cuối.
  - Bảng tự dựng dòng tổng trong `dataSource`: đưa dòng tổng lên đầu mảng; bảng chia khối (theo cấp, theo trường) thì dòng tổng của khối đứng đầu khối, tổng toàn bộ đứng đầu bảng.
  - Xuất Excel: dòng tổng ngay sau dòng tiêu đề cột (và dòng đánh số cột nếu có), trước người / dòng đầu tiên.

- **Bảng nào cũng cố định hàng tiêu đề khi cuộn dọc và luôn có thanh cuộn ngang trong tầm nhìn** (anh Hạ chốt 19/12/2026). `src/components/HoTroBang.tsx` (gắn ở `App`) tự làm việc này cho mọi bảng antd và mọi khung `.bang-cuon-ngang`: không cần thêm `sticky` cho bảng mới; bảng tự dựng bằng `<table>` thì bọc trong `<div className="bang-cuon-ngang">`.
- **Độ rộng cột bám sát nội dung** (anh Hạ chốt 19/12/2026): cột số (tiết, người, hệ số) 64 - 90 px, STT 44 - 52, họ tên khoảng 190, chỉ cột chữ dài (ghi chú, lưu ý) mới rộng; `scroll.x` bằng tổng độ rộng các cột, không đặt dư để cột bị giãn. Chế độ chỉ xem hẹp hơn chế độ nhập (ô nhập cần chỗ).

## Thể thức văn bản (NĐ 30/2020/NĐ-CP)

- Văn bản Word xuất ra dùng `src/utils/vanBanWord.ts` (`taiDocx`): file .docx thật, khổ A4, lề trên 2 cm, dưới 2 cm, trái 3 cm, phải 2 cm, Times New Roman; có đường kẻ nét liền dưới tên cơ quan ban hành, dưới tiêu ngữ, dưới trích yếu như mẫu thông báo anh Hạ gửi (09/12/2026). Không xuất Word bằng HTML (.doc) với dấu "____".
- Thông báo kết quả và quyết định CBQL (quy trình nâng lương, phụ cấp) trình bày theo quyết định chốt QĐ 3027/QĐ-UBND (anh Hạ chốt 14/12/2026): lề trên 1,25 cm, dòng đơn, căn cứ in nghiêng, ngày tháng và họ tên người ký cỡ 14; trích luật chỉ ghi tên và ngày ("Căn cứ Luật Tổ chức chính quyền địa phương ngày 16/06/2025;"), không ghi số hiệu. Căn cứ dùng chung đặt ở `src/utils/thongBaoKetQua.ts` (`CAN_CU_*`, `canCuThongBao`).
- Biểu Excel có phần đầu quốc hiệu: `excelA4` tự kẻ đường dưới tên đơn vị và dưới tiêu ngữ, đồng thời để dòng "UBND PHƯỜNG GIA VIÊN" (cơ quan chủ quản) không đậm. Chỉ cần giữ ô gộp phần đầu cho đúng.
