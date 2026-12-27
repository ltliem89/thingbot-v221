# Phiên F · Tích hợp, chế tạo và thi thử

## T09 · Bản 3D và phiên bản có thể chế tạo

**Lệnh.** Thực hiện trên nhánh cục bộ. Sửa src/App.tsx, src/components/Viewport3D.tsx, AuditView.tsx, CalculatorsView.tsx, ProductionView.tsx, ReportModal.tsx và các bộ nạp liên quan. Không giữ kết luận đạt viết sẵn trong FULL_VIETNAMESE_REPORT khi đã thay mô hình. Liên kết kết quả tới đúng bằng chứng. Không sửa dữ liệu gốc để giấu lỗi.

- Mỗi ID có hình, đơn vị, vật liệu, m thực/ước tính, part cha, khớp, đầu vào, dung sai, cổng dây, trạng thái in hoặc mua. Một cấu hình sinh ra bảng vật tư, 3D, STEP, STL, bản lắp và báo cáo. Mọi bộ phận di động phải được dẫn động và bị giới hạn bởi khớp thật. Không dùng tư thế tách lớp trong số đo.
- Dựng cảnh đứng yên, đi thẳng, quay hai chiều, đảo chiều, thu giữa/mép, đầy 8, trả bóng, nhận tiếp tế, xả bốn đích, cắm–nhả–rút, cất, triển khai móc trên bệ, lỗi nguồn/PS2 và cấu hình không leo. Cho tạm dừng, tiến từng bước, cắt mặt phẳng, ẩn lớp và đọc min clearance theo cặp ID. Chế độ tập không phát lệnh thật.
- Tính động lực theo bước cố định độc lập khung hình, g=9,81 m/s², ví dụ 1/240 s. Kiểm trùng với 1/480 s và giảm bước khi cần. Bật phát hiện va chạm liên tục ở cánh, ngón và mép mỏng. Cùng đầu vào phải cho cùng số bóng/điểm/trạng thái khóa, sai lệch vị trí cơ cấu chuẩn mục tiêu ≤1 mm. Ghi ma sát, nảy, độ mềm, dốc đã hiệu chuẩn hoặc còn giả định. Không gán lực bám vô hạn. Không ghi ĐẠT THỬ cho bất cứ kết quả mô phỏng nào.
- Kiểm độc lập ngoài viewer. Sàng qua hộp bao rồi dùng mặt/cạnh hoặc hình học rắn để kết luận. Lập danh sách tiếp xúc cho phép có lý do, ví dụ trục–bạc. Ghi cặp cấm, khe nhỏ nhất, tư thế, dung sai và độ võng. Quét cả chuyển tiếp, khớp mỗi ≤1° và trượt ≤1 mm, tinh quanh điểm gần nhất, dùng quét liên tục cho các cặp có nguy cơ xuyên giữa hai mẫu. Đích khe cứng động ≥2 mm sau dung sai trừ tiếp xúc chủ đích. Không dây cạ, 0 giao thoa ngoài danh sách. Đo độc lập bao luật ở mọi trạng thái.
- Khổ máy 256³ mm. Đề xuất lề XY 8 mm mỗi cạnh, khe 6 mm giữa đường in ngoài cùng, đủ chỗ brim/skirt/support. Bao in XY hữu dụng 240×240 mm. Tính cả chiều Z và vùng cấm riêng của máy. Xác nhận từng STL kín, đúng đơn vị, pháp tuyến, không tự cắt hoặc vỏ rời ngoài ý muốn, bbox và kích thước lắp lệch CAD mục tiêu ≤0,10 mm do chia lưới. Để mặt chịu kéo không bị tách lớp, hạn chế support ở lỗ và mặt tựa. Ghi hướng đặt, số lượng, từng tấm, vật liệu, khối lượng slicer và sau in. Khớp nối, lỗ, gân thử bằng coupon trước. Tách phôi thanh dài và phần cứng ra sổ mua/cắt, không ép co cho vừa bàn.
- Thứ tự lắp gợi ý gồm gầm và gối → bánh và caster → pin và máng dây → cụm thu → khay và cửa → tay cờ → cụm tời đủ điều kiện → bo và dây cuối. Kiểm chiều rút trục, lối siết vít, thay đai và thay pin. Đo thời gian thay đai và lấy bóng khi không cấp điện. Từng cụm kiểm riêng trước ghép. Chưa đủ bằng chứng chỉ phát hành thử theo cụm, không ra lệnh sản xuất hàng loạt.
- Repo có bun.lock, script lint và build, chưa có script test ở mốc gốc. Ghi phiên bản công cụ, kiểm cài từ lock trong bản sao sạch, chạy bun run lint, bun run build và lệnh test thực được tạo. Phục vụ bản build, mở mới không cache ít nhất 3 lần ở desktop và 3 lần ở kích thước điện thoại, thử cả đường dẫn con nếu dùng. Kiểm mã HTTP, hash model, số ID thực tải, chọn chi tiết, chuyển tab, phát lại, tải lỗi có báo, không còn WebGL loop sau thoát, 0 lỗi console chưa xử lý. Kiểm trường hợp WebGL phần mềm để cảnh không âm thầm đứng yên. Mục tiêu ≥30 fps desktop ở cảnh chuẩn đã ghi thiết bị. Hiệu năng hiển thị không làm đổi kết quả tính.

**Giao nộp cho đội.** Gói nguồn và lệnh dựng lại, manifest SHA256, STEP tổng và cụm, STL theo mã, bố trí in, sơ đồ lắp và đi dây, BOM, tệp đo, test và video theo ID. Phát hành hai trạng thái độc lập cho sản phẩm số và cấu hình vật lý. Chỉ người phụ trách quyết định chế tạo sau khi kiểm mẫu.

## T10 · Tìm chỗ mất thời gian

**Lệnh.** Ghi 10 trận khảo sát, bố trí 5 cặp tương đồng về kíp lái, pin, vị trí, vật phẩm và nhiệm vụ đồng đội. A ưu tiên phủ 3 rãnh rồi cờ. B ưu tiên rãnh cao trước rồi bù rãnh còn thiếu. Đảo thứ tự AB/BA. Tôn trọng khóa leo. Chọn theo số lần hoàn thành an toàn, điểm thực sự giữ được trên sân, thời gian, kẹt và dòng. Một kịch bản luôn có phương án không leo.

- Bấm mốc từ còi đến thu đủ, ghép đích, xả, rời đích, cắm xong, đến xà, khóa, hết trận và sau 5 s. Thời gian 1 lượt 8 tính từ lệnh rời vị trí cho lượt đó tới quả thứ 8 đã thả đúng và xe sẵn sàng rời đích. Mốc thu 8 tính từ bóng đầu vào miệng đến bóng thứ 8 nằm ổn định trong khay. Lượt thiếu 8 phải lưu là chưa hoàn tất, không thay bằng thời gian ngắn.
- Với 8 bóng và trung vị 55 s, nếu thu mất 13 s thì còn 42 s cho lái, căn và nhả. Ở 0,24 m/s, đường dài 3,6 m tốn tối thiểu 15 s chưa kể tăng giảm ga, còn tối đa 27 s cho căn, quay và xả. Đây là ngân sách minh họa. Dùng quãng đường đo thực để chọn sửa cơ cấu hay đổi tuyến.
- Thử lệch rãnh, 2 bóng sát nhau, bóng thứ 9, kẹt, cờ lệch, đồng đội chắn, áp pin thấp. Các sự cố nguy hiểm chỉ tiêm lỗi bằng mô phỏng hoặc bệ chuyên dụng. Lập bảng nguyên nhân theo giây mất và số điểm mất, sửa một biến mỗi lần. P0 an toàn xảy ra một lần thì dừng ngay. Nếu cùng lỗi P0 tái diễn 3 lần, quay lại thiết kế cụm và không tiếp tục chỉnh phần mềm để che lỗi.

## T11 · Chốt bằng dữ liệu độc lập

**Lệnh.** Niêm mốc SHA, BOM, firmware, điện, mặt sân và luật. 20 trận mới, không lấy lại 10 trận khảo sát. Bố trí 2 bên sân × 2 trạng thái pin hợp lệ × 5 trận. Đảo kíp lái có ghi tên/mã. Tập thêm nhiễu PS2 nhiều xe trước khi chốt. Mỗi lần đổi cấu hình làm mất hiệu lực bằng chứng liên quan. Người khác kiểm số từ log thô và video.

- Trung vị là trung bình hai số giữa nếu số mẫu chẵn. P90 là phần tử thứ ceil(0,9n) trong dãy tăng, thứ 18 khi n=20. Ca thiếu mục tiêu và DNF giữ trong mẫu với thời gian hoàn tất quy ước +∞, tách riêng số thành công và nguyên nhân. Không ghi 0 hoặc bỏ mẫu. Với bài thử có nhiều cấu hình, báo từng cấu hình trước khi tổng hợp.
- Mục tiêu đầy đủ gồm hai lượt theo kế hoạch, cờ hợp lệ, tự treo Đất hợp lệ trước mốc, duy trì kết quả ở thời điểm chấm, P90 thời gian hoàn tất ≤165 s, ≥18/20 trận không DNF do xe, 0 vi phạm và 0 sự cố nguy hiểm. Ghi riêng tỷ lệ cờ 40 và điểm. Nếu leo bị khóa, ghi kết quả nhánh bóng+cờ và đánh dấu mục tiêu đầy đủ BLOCKED, không đổi định nghĩa.
- Rà kiem_tra/TU_KIEM_24.csv và cơ cấu thực tế. Có xác nhận luật đúng vòng, điều kiện nguồn, kiểm an toàn, người phụ trách, hồ sơ BTC và sổ kỹ thuật học sinh. Các mục cần trọng tài trong ngày thi giữ trạng thái chờ. Chưa có xác nhận thì không gắn nhãn hợp lệ chính thức. Nhật ký phải giúp đội dựng lại phiên bản đã chạy và nêu được lý do chọn từng giải pháp.

## Phân quyền và điều kiện kết thúc

| Mốc | Điều kiện | Được tiếp tục |
|---|---|---|
| G0 · dữ liệu | Quy định đúng vòng đã đối chiếu, bản CAD và BOM truy được nguồn, kích thước thật của cụm đã có. | Trước G0 được tính và thử giả lập. Thiếu số nào chặn đúng chi tiết phụ thuộc. |
| G1 · mẫu | Coupon, điện, khớp và bệ thử của cụm đạt, có người phụ trách kiểm. | Chỉ chế tạo nguyên mẫu theo cụm được duyệt. |
| G2 · nguyên mẫu | Xe hoàn chỉnh của cấu hình chọn đã đo, khóa cơ, bao, tải, dòng, bóng, cờ và thiết bị điều khiển đều có bằng chứng phù hợp. | Thử sân có giám sát. Nếu bỏ leo thì ghi rõ phạm vi giảm. |
| G3 · kết quả | Đủ 20 trận cùng cấu hình, hồ sơ 24 mục, xác nhận của người kiểm. Các mục tại sân chờ BTC. | Đề nghị phê duyệt đúng phạm vi. Không tự gắn READY_TO_PRINT hàng loạt hoặc READY_TO_COMPETE. |

Sổ kỹ thuật của học sinh cần lưu mỗi vòng thử gồm vấn đề, bản phác, giả thiết, số đo, quyết định, ảnh trước/sau, phần việc học sinh và nội dung được AI hỗ trợ. Khi thiếu nguồn mở khóa, báo rõ khả năng đã đạt của từng nhánh và phần mục tiêu ban đầu còn thiếu.
