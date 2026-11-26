# Xử lý chênh lệch giao nhận — UAT

Áp dụng cho đơn Purchase đã xác nhận. Với Pantry/CWH nội bộ, đơn Purchase của chi nhánh liên kết đơn Sales của bên cung cấp qua OCA. Nhà cung cấp ngoài phản hồi trên portal của chính họ.

## Ví dụ đặt 12, thực nhận 6 mỗi món

1. Chi nhánh kiểm đếm và Validate phiếu nhận thực tế **6 mỗi món**. Không nhập 12 chỉ vì bên giao nói đã giao đủ. Giữ backorder nếu còn chờ giao.
2. Mở Purchase Order tương ứng → **Delivery Quantity Review**. Popup hiển thị Ordered / Received / Difference theo từng sản phẩm. Nhập mô tả, đính kèm ảnh/phiếu nhận nếu có → **Report Short Receipt**.
3. Pantry chọn công ty cung cấp → Sales → mở Sales Order liên kết → **Branch Receipt Review**. Xem chênh lệch và ghi chú mới nhất.
   - Đồng ý giao thiếu: ghi lý do → **Accept Shortage**.
   - Khẳng định giao đủ: nhập giải thích, bắt buộc ảnh hoặc PDF → **Dispute: Delivered in Full**.
   - Nhà cung cấp ngoài dùng trang /my/supply-orders, mở đơn và dùng hai nút cùng tên ở Delivery Quantity Review. Chỉ chủ nhà cung cấp của đơn mới được phản hồi.
4. Khi đang Disputed, chi nhánh không thể đơn phương đóng hồ sơ hoặc ghi đã nhận đủ. Hai bên kiểm tra phiếu giao, ảnh và người ký. Nếu bên giao thừa nhận thiếu sau đó, họ chọn Accept Shortage.
5. Sau khi bên giao chấp nhận, chi nhánh chọn:
   - **Agree Replacement / Backorder**: giữ phần giao bù. Khi nhận thật, validate backorder. Sau khi số nhận đủ, chọn **Resolve: Receipt Completed**.
   - **Close Case by Agreement**: ghi rõ hai bên đồng ý không giao tiếp; đóng hồ sơ chênh lệch. Nút này **không** tự hủy backorder, giảm số lượng đơn, tạo credit note hoặc thanh toán. Người phụ trách xử lý chứng từ còn lại bằng quy trình gốc theo thỏa thuận.
6. Nếu kiểm đếm lại hoặc nhận bổ sung chứng minh đã nhận đủ, hoàn tất chứng từ kho thực tế trước, rồi Resolve: Receipt Completed. Hệ thống chặn Resolve nếu số nhận vẫn thiếu.

## Phân biệt ba trạng thái

- Giao nhận: số thực nhập kho trên phiếu nhận.
- Xuất hóa đơn: số lượng/giá trị trên hóa đơn; phần đã ghi sổ hiển thị Posted Invoices ở Sales.
- Thanh toán: Payment Status / Amount Due trên từng hóa đơn.

Chấp nhận thiếu hay khiếu nại không làm thay đổi tự động số thực nhận, hóa đơn hoặc thanh toán. Ghi chú và bằng chứng được lưu lịch sử; nhà cung cấp ngoài thấy nội dung được chia sẻ trên portal, không thấy các ghi chú nội bộ khác.

## Kiểm tra đã chạy

Rollback regression trên đơn UAT-20261120-BRANCH-23 / UAT-20261120-CWH-SALE-23: báo thiếu, khiếu nại thiếu bằng chứng bị chặn, khiếu nại có ảnh, chấp nhận, giao bù, đóng hồ sơ, chuyển trạng thái sai bị chặn, link giả bị chặn, quyền chi nhánh/Sales/portal, giá trị kho và hóa đơn giữ nguyên. Dữ liệu thử đã hoàn tác. Chưa triển khai staging/production; cần người dùng kiểm tra giao diện và chấp nhận nghiệp vụ.
