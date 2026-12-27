# Phiên A · Dữ liệu và sân thi đấu

## T00 · Khóa mốc và đo sớm

**Lệnh.** So sánh HEAD với mốc bàn giao. Kiểm số ID, đơn vị, trục, revision, tổng khối lượng, nhãn tạm và hash. Giữ đường đọc P16. Tạo bộ nạp có schema và cảnh báo đúng phiên bản. Không dùng nhãn P17-D để thay thế hash. Các giá trị mâu thuẫn trong tên, ghi chú và hình học phải được liệt kê bằng ID. Khi nạp lỗi, hiện lỗi kèm đường dẫn, không thay mô hình âm thầm.

- Đọc src/data/p17dData.ts, public/repo/model.json, src/scene/loadPartial16.ts, src/components/Viewport3D.tsx. Tách số báo cáo và số tính lại. Tạo nơi lưu cấu hình revision, ví dụ src/domain/revisions.ts, và test nguồn. Vị trí mới là gợi ý, tệp cũ phải nhận dữ liệu từ cùng nguồn.
- Nếu nhận ZIP P17-D, đối chiếu hash trong nguon/CHI_MUC.md, yêu cầu bảng ID, tâm, hình, vật liệu, gắn kết, khối lượng, độ tin cậy, trạng thái tải và script cân. Nếu không có, phát triển V22-CANDIDATE, ghi nguồn từng mục. Lưu khác biệt thêm/bỏ/dời/đổi mass theo ID.
- Đối chiếu kiem_tra/BOM_45.csv với phần cứng. Mọi món có mã thực, kích thước đo, chân cắm, chiều cắm, số lượng lắp và dự phòng tách biệt. Đưa các biến thể chưa đo vào hàng chờ. Không biến giỏ tham khảo thành lệnh đặt hàng.
- Hỏi BTC thông qua người phụ trách về bản luật vòng thi, phiếu kiểm, mốc nộp mô phỏng, cách kiểm bao, điều kiện tiếp xúc, dữ liệu sân lắp xong, thay đổi điện và thủ tục kiểm lại. Không tự gửi. Đội đo sớm tiết diện/tọa độ xà, bề rộng rãnh hữu dụng, cây trang trí, mép, lỗ cờ, khoảng tới tâm lỗ từ các hướng. Thiếu sân thật vẫn dựng phiên bản tham số.
- Vẽ ba mặt cắt trong ngày đầu. Mặt dọc qua cờ–đỉnh núi, mặt dọc đáy băng–lược–con lăn và mặt ngang tời–trục–gối. Đánh dấu vùng không thể tiếp cận và khe hở trước khi đặt in.

**Kết quả.** Báo cáo nguồn, danh sách giá trị mâu thuẫn, BOM theo ID, ba mặt cắt và danh sách phép đo. Tệp giả lập không được bật cờ đạt vật lý. Trạng thái thực luôn khởi đầu BLOCKED.

## T01 · Máy chấm theo trạng thái cuối và mô hình sân

**Lệnh.** Đọc 01_LUAT_VA_CHIEN_THUAT.md. Thêm cấu hình luật và scene sân riêng, ví dụ src/domain/rules.ts, src/scene/field.ts, tests/rules.test.ts. Chỉ nối giao diện vào hàm chấm thuần. Tách đồng hồ luyện tập khỏi tín hiệu trọng tài. Ghi hình chiếu tiếp đất, vạch, ID vật phẩm, thời điểm tiếp xúc và thời điểm tách. Dùng đơn vị SI ở tính động lực, đổi sang mm tại biên dựng hình.

- Bốn núi có mặt cắt thật, 2 ô cam, 2 rào/xà đúng bên và đủ vùng. Dùng vị trí có nguồn, đánh dấu phần đoán dựng. Có dung sai R07, không ép tọa độ vật thể về đích. Không chấm bằng hộp bao duy nhất. Vật ở mép thiếu bằng chứng trả về cần trọng tài.
- Tạo trạng thái chờ hiệu lệnh, chạy, dừng và chấm sau ổn định. Trong 5 s cuối chỉ mô phỏng vật lý thụ động. Hết giờ không phát thêm lệnh. Ngăn đếm trùng ID, phân biệt đội bị vô hiệu, thẻ đỏ, sai vị trí và sai xà.
- Cảnh kiểm địa hình tối thiểu gồm danh nghĩa, dịch ±25 từng trục liên quan, ghép EVA và hai robot tiếp cận xà. Tránh lối chung. Có nút thử lại đúng dữ liệu đầu, cùng thứ tự sự kiện và mã seed. Không suy ra luật từ game tập lái.

### Ca kiểm bắt buộc

| Ca | Đầu vào | Kết quả mong đợi |
|---|---|---|
| A1 | S=205, tăng 20/20/10/5 phần trăm | 318 điểm chung. Đội có một lỗi còn 313, một vàng còn 308, đỏ còn 0. |
| A2 | R1,R2,R3 mỗi rãnh 1 xanh và cờ hợp lệ cùng núi | 70. Nếu R1 lăn ra sàn tự do, còn 45. Nếu R1 chuyển sang núi khác chưa có cờ, tổng 50. |
| A3 | 1 cam trong ô chạm vạch, 1 xanh trong ô, 1 cam trên tầng trang trí | S=−1, điểm đội thấp nhất 0. Xanh trên tầng trang trí không cộng. |
| A4 | Kẹp trên vạch, tự treo và không chạm sàn | Đất +0,10. Đã qua vạch hoàn toàn từ Đất hợp lệ thì Nước +0,20. Nhảy thẳng vào Nước hoặc sai xà cho 0. |
| A5 | Còn chạm sàn và chạm xà đúng bên, không thuộc trường hợp bị loại | +0,05. Tì cột để đỡ xe cho 0. S=0 thì không tạo thêm điểm. |
| A6 | Bóng còn trên khay, rơi khỏi rãnh trong lúc ổn định hoặc hỏng | Không tính điểm đích cũ. Tính theo vị trí hợp lệ cuối sau 5 s. |
| A7 | Xe nạp bóng khi chưa phủ ô tiếp tế, nhả bóng cho người cầm trực tiếp hoặc chạy trước còi | Ghi vi phạm từng loại, không gán mức phạt suy đoán. |
| A8 | Hai vàng cùng trận, đội khác sạch lỗi | Đội vi phạm 0, đội khác giữ nguyên điểm chung. |

**Kết quả.** 8 ca trên có test tự động, thêm ít nhất một ca biên mỗi điều luật ảnh hưởng điều khiển, lưu báo cáo. Nếu thiếu cấu hình địa phương thì chỉ đạt số cho phiên bản 08/12.
