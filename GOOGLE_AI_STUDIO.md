# Google AI Studio · ThingBot V22

Mở dự án hiện có trong chế độ Build. Nếu chỉ thấy liên kết GitHub, kiểm tra đã đọc được src/App.tsx, public/repo/model.json và STUDIO_V22 trước khi sửa. Nếu thiếu, yêu cầu nạp mã nguồn. Giữ React, Vite, TypeScript, Three.js và các tab hiện có. Không tạo dự án trắng hoặc thay thế mô hình bằng khối minh họa. Không cần API Gemini khi chạy robot hoặc hiển thị 3D.

## Lệnh khởi động

Đọc STUDIO_V22/00_BAT_DAU.md, TIMELINE_THINGBOT_V22.md và NHAT_KY.md trong cùng thư mục STUDIO_V22. Thực hiện T00 rồi T01 theo phien/A_NGUON_LUAT.md. Chỉ mở tài liệu liên quan đến phiên. Hãy sửa mã và kiểm chứng trực tiếp trong bản làm việc. Ghi nhật ký sau từng bước.

- T00 dùng 20 file ứng dụng tại b2fa3f6 làm mốc, bỏ qua bộ tài liệu mới khi so đếm. Nếu thiếu Git, kiểm hash model theo nguon/CHI_MUC.md. Hiển thị đúng revision, số chi tiết và trạng thái đo. Giữ partial-16 chỉ đọc, tạo dữ liệu ứng viên riêng.
- T01 thêm sân và bộ chấm điểm có kiểm thử A1–A8. Tách khỏi bộ vẽ. Giữ trang xem xe gốc và cho chuyển chế độ xem sân. Chạy thử trên Preview, kiểm console và tải model.json.
- Dùng công cụ thực sự có trong môi trường. Nếu thiếu Bun, dùng npm run lint và npm run build khi thư viện đã có. Không thay lockfile gốc. Nếu không thể chạy kiểm thử thì ghi CHƯA CHẠY kèm lý do, không giả lập kết quả.
- Từ T02 tiếp tục theo bảng điều phối. Mỗi lần kiểm lại phần cũ, sửa từng cụm, lưu file và cập nhật STUDIO_V22/NHAT_KY.md. Giữ SHA256SUMS.txt làm mốc bàn giao ban đầu. Không tự push, triển khai công khai, mua hàng hoặc điều khiển máy. Không bật leo Đất khi Nước chưa đạt. Thiếu phần cứng hoặc CAD thì ghi BLOCKED đúng phần đó và tiếp tục phần số độc lập.
- Sau mỗi phiên báo ≤120 từ gồm tệp đã sửa, việc đã kiểm, số trước/sau, lỗi còn mở và phiên kế. Không chạy nền.

## Lệnh tiếp tục

Đọc mục cuối STUDIO_V22/NHAT_KY.md. Thực hiện phiên chưa xong gần nhất hoặc phiên độc lập kế tiếp. Đối chiếu mã K trong kiem_tra/NGHIEM_THU.csv. Giữ nhật ký cũ, ghi thêm bằng chứng và điểm tiếp tục.

## Lệnh nghiệm thu

Đọc các kết quả đã ghi. Tự kiểm lại bằng dữ liệu thô và Preview mới. Xuất bảng PASS-SỐ, ĐẠT THỬ, FAIL, BLOCKED theo đúng phạm vi. Không duyệt sản xuất hay thi đấu bằng hoạt cảnh.
