# Nguồn và giới hạn sử dụng · 26/12/2026

## Mô hình và tài liệu kỹ thuật

- [V22, commit b2fa3f675e897f0c80582337343c97c7f7119406](https://github.com/ltliem89/thingbot-v22/tree/b2fa3f675e897f0c80582337343c97c7f7119406). Đọc danh mục 20 tệp, mô hình và các tệp liên quan tới giao diện, hoạt họa, truyền động và báo cáo. File [model.json](https://github.com/ltliem89/thingbot-v22/blob/b2fa3f675e897f0c80582337343c97c7f7119406/public/repo/model.json) SHA256 e1ea2aca7c55e06dc10778376eece576a1cc2f34cc41fbe65793b059f3a89a3a. [p17dData.ts](https://github.com/ltliem89/thingbot-v22/blob/b2fa3f675e897f0c80582337343c97c7f7119406/src/data/p17dData.ts) là số liệu tham chiếu.
- [Gói bàn giao được V22 dẫn chiếu tại 5b06baa6](https://github.com/ltliem89/thingbot-3d-01/tree/5b06baa6a8bf19e81a79db83ca824850fa5fb4fe/handoff-gg-studio-2026-12-26). Đối chiếu có chọn lọc chỉ mục, W04, W05, W09, checklist, hướng dẫn lắp, danh sách 45 món và W08. Không dùng lịch sử cũ để thay V22. Hai CSV và khung điều khiển đối chiếu đúng hash manifest sau bảo toàn xuống dòng gốc.
- Dữ liệu cần bổ sung trước khi xác nhận P17-D gồm ZIP được ghi SHA256 b207dcb1d8b8aec28d6d0e059e5e5240a169dbce0db955c1d1f44ab654150c0c, bảng tải tiếp đất, và ZIP STL coupon được ghi SHA256 6b3d7b037a363c75a137d1313abfa9118fe9cbb31abd243f33f4b275efb966ea. Đây là mã đối chiếu từ tài liệu, chưa kiểm trực tiếp hai ZIP này. Không lấy hash tệp nén làm hash của từng JSON/STL. Các ghi chú về E02/E07 phải đối chiếu STEP thật trước sản xuất.

## Luật và lịch

- [Thể lệ FPT Schools, QR Robotics trang đầu](https://fschool.fpt.edu.vn/wp-content/uploads/2026/12/The-le-cuoc-thi-FAnRoC-2026-2027.pdf). [Luật Robotics theo QR](https://drive.google.com/file/d/1hQJ91EKh1jKi0peRwyLJI1iyPKUFt5S7/view). Đã đọc bản PDF lưu trong không gian dự án, 65 trang, bảng cập nhật ngày 08/12/2026, SHA256 81aa2a39873f972ab4fca2a525c04203e40b0303f186935457e22e273beb34f9. Không xác nhận đây là bản mới nhất qua Drive hoặc đúng bản được gọi là V4. Nội dung làm việc gồm trang 10–18 sân, 20–23 vật phẩm và thời gian, 24–32 chấm điểm, 33–41 robot, 45–53 thi đấu, 64–65 phụ lục. Mở lại khi có văn bản mới hoặc khác địa điểm.
- [Sân Onshape trong luật, trang 11](https://cad.onshape.com/documents/f0c8c27fc9d8b6f082be5000/w/fcbbe30fc42f30623a781ce3/e/25c5c0425666d387c56085f6?renderMode=0&uiState=6aee993752689219c0101a09). Liên kết tham khảo để dựng sân cho T01. Chưa dùng như số đo sân lắp thật.
- [Thông báo bảng mở rộng tại Hậu Giang](https://fschool.fpt.edu.vn/fanroc-2026-2027-truong-fpt-hau-giang/) và [trang chương trình](https://www.fanroc.vn/). Mốc 27/02/2027 là lịch dự kiến, chọn làm cơ sở vì địa bàn của đội. Chưa có xác nhận địa điểm, hạn nộp riêng hoặc kết quả vòng loại của đội. Không dùng lịch Long An làm hạn của Hậu Giang.
- Hai tài liệu của đội đọc trực tiếp từ phiên gửi ngày 26/12/2026 gồm LUAT-CHOI-CACH-CHOI-TINH-DIEM-FANROC.md (SHA256 e2683d3954c44f29ac103570c19db8924663866b636f3cdcd3f65c19be07cd4c) và TIEU-CHI-CAN-DAT-THINGBOT-HG1.md (SHA256 41efc2e7467ad16e8e51a67a55610b1b0546d94a80c0b2a3a1fc29907fa8bb7d). Nếu mục tiêu đội chặt hơn và vẫn hợp luật thì giữ. Khi mâu thuẫn luật áp dụng, gắn cờ và ghi quyết định. Không gộp phiếu tự kiểm với phê duyệt của BTC.

## Quy ước cho các bảng CSV

- BOM_45 giữ nguyên lượng lắp và dự phòng của hai nguồn làm bằng chứng mâu thuẫn. Cột W09 là nhãn lịch sử. Cột việc cần kiểm mới là hướng xử lý. Không phải lệnh mua. Đọc ID dưới dạng văn bản. Không dùng số dự phòng tính khối lượng.
- TU_KIEM_24 diễn giải phụ lục, không phải phiếu có chữ ký. Qua vòng kiểm theo quyết định BTC.
- NGHIEM_THU có 43 mã riêng. P0 chặn phần phụ thuộc, P1 hiệu quả, P2 hoàn thiện. Các mốc số ngoài luật là tiêu chí đội hoặc đích thử kỹ thuật. Dùng DO_THU cho từng mẫu, không chỉ giá trị tổng hợp. Đơn vị CSV nhập nhất quán, không dùng dấu tách hàng nghìn.
- THI_THU_10_20 gồm 10 trận khảo sát và 20 trận chốt, mốc thời gian tính từ hiệu lệnh. K1–K4 nhập 0/5/10/20 là phần tăng hệ số của từng xe. Cờ riêng tách số cờ của toàn sân. Không điền 0 cho số chưa biết. Với ca không hoàn thành, lưu lý do và xử lý +∞ khi tính phân vị. Lưu tệp thô độc lập để kiểm lại.
