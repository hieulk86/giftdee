# payOS + COD — Giftdee

Trạng thái: tích hợp đã triển khai nhưng chưa bật thu tiền thật. Không có khóa thật trong kho mã.

## Chủ shop chuẩn bị

1. Vào https://my.payos.vn/login, chọn Đăng ký và xác thực email.
2. Hoàn thành xác minh cá nhân/doanh nghiệp trên payOS, liên kết đúng tài khoản ngân hàng nhận tiền. Chủ shop tự thực hiện CCCD, OTP và chấp nhận điều khoản.
3. Tạo kênh thanh toán Giftdee cho https://giftdee.vn.
4. Cấu hình webhook: https://giftdee.vn/api/payments/payos/webhook.
5. Lưu Client ID, API Key, Checksum Key vào môi trường dịch vụ trên VPS qua kênh bảo mật. Không gửi khóa trong chat; không lưu trong dist hay Git.

## Vận hành

- Hai cờ PAYOS_LIVE_ENABLED=1 và GIFTDEE_COMMERCE_READY=1 cùng khóa hợp lệ mới mở thu tiền. Đang để tắt. Tham khảo staging/payos.env.example.
- Cần hoàn thiện thông tin kinh doanh và chính sách thật trước khi bật GIFTDEE_COMMERCE_READY.
- Chỉ đơn mới tạo sau khi bật mới đủ điều kiện thanh toán thật. Đơn sample cũ không chuyển đổi tự động.
- Đơn trước ưu đãi dưới 1 triệu: thanh toán toàn bộ số tiền sau ưu đãi. Từ 1 triệu: cọc 50% số tiền sau ưu đãi, làm tròn lên 1 đồng; còn lại COD.
- Trang /admin-payments.html hiển thị trạng thái cấu hình và ghi nhận COD sau khi hãng vận chuyển chuyển tiền, shop đã đối chiếu. Không tự tạo vận đơn, chuyển tiền hoặc hoàn tiền.
- Không ghi nhận thanh toán bằng tham số return URL. Chỉ nhận webhook có chữ ký SDK hoặc kết quả API đã xác minh, khớp mã và số tiền; chống trùng theo mã giao dịch.
- Lệch số tiền, trùng mã với nội dung khác, tiền về sau hủy hoặc thay đổi báo giá: cần đối soát, không tự cộng vào tiền đã thu.
- Tắt cờ thu tiền ngăn tạo yêu cầu mới, vẫn cần đối soát các link cũ đã phát hành.
- payOS không có sandbox riêng: kiểm thử tự động dùng mock cách ly; giao dịch đầu cuối thật phải do chủ shop thực hiện sau cấu hình.

## Kiểm tra và triển khai 24/10/2026

- verify-gateway.cjs: SQLite + SDK chính thức @payos/node 2.0.5; chữ ký, quyền, chống trùng, timeout, tiền về muộn, lệch báo giá, cọc/COD và giới hạn bật thật.
- verify-http.cjs: HTTP thật của ứng dụng với SDK mock cách ly; tổng 169000 / 308000 / 447000 không đổi, CSRF, quyền sở hữu, webhook giả và lặp, không cho mô phỏng đơn thật.
- Giao diện: 375px và 1280px; cọc/COD hiển thị đúng; ghi nhận COD trên đơn giả và kiểm tra không lỗi console.
- VPS: PAYOS_INACTIVE_DEPLOYMENT_PASS; sao lưu /root/giftdee-backups/payos-20261024T091628Z. Sao lưu SQLite nhất quán; không thay các đơn cũ.
- Public HTTPS: trang cấu hình 200; API cấu hình không đăng nhập 403; webhook giả 401; commerceLive=false; robots/sitemap 200. Giá/phí/giá biến thể giữ nguyên.
- Chưa có giao dịch hoặc liên kết ngân hàng thật; chưa xác nhận end-to-end với payOS.

Tài liệu chính thức: https://payos.vn/docs/huong-dan-su-dung/tao-tai-khoan-payos/ ; https://payos.vn/docs/api/ ; https://payos.vn/docs/moi-truong-test/
