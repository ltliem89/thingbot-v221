# Phiên C · Lái nhanh có kiểm soát và thu bóng

## T04 · M1/M2 vi sai, hai caster trước

**Lệnh.** Thay góc bánh dùng chung ở src/scene/loadPartial16.ts và vận tốc hoạt họa cố định trong src/components/Viewport3D.tsx bằng đầu ra lõi mô phỏng. Tạo phép kiểm độc lập chuyển động thẳng, cung tròn và quay tại chỗ. Khóa cơ cấu Mecanum, không gán vận tốc ngang. Bánh trái M1, phải M2, tỷ số từ đầu ra hộp TT đến bánh 1:1. Chỉ gán dấu sau thử nhấc bánh an toàn.

| Thông số | Cách tính hoặc lựa chọn ban đầu | Điều kiện chốt |
|---|---|---|
| Bánh Ø65 | Chu vi πD=204,20 mm. 70/76,4/83 rpm tải cho 0,238/0,260/0,282 m/s lý tưởng. | Đo chu vi có tải bằng 10 vòng, cả hai chiều. Đích thẳng ổn định 0,22–0,26 m/s ở ga hành trình. Thử 0,28 khi độ lệch và phanh đạt. |
| Vệt bánh danh nghĩa B=256 mm | v=(vL+vR)/2. Tốc độ quay trái dương (vR−vL)/B với quãng đường dương về trước. Mỗi bánh đi ngược nhau πB/4=201,06 mm, ≈0,985 vòng cho 90°. | Hiệu chuẩn B hiệu dụng bằng video hoặc dấu sàn, từng chiều, nhiều hướng caster. Không lấy thời gian quay cố định làm bằng chứng. |
| Chạy thẳng | Lệch 50 mm trên 2 m cho sai khác hai vận tốc khoảng 0,64% khi sai số chỉ do độ cong nhỏ, 2eB/L². | Đo thêm góc đầu cuối và độ trượt. Tách trim từng hướng. ≥4/5 lượt đạt mỗi chiều cho từng mức tải 0/8. |
| Gia tốc | Khởi điểm 0,45–0,55 m/s², giảm tốc thường 0,60 m/s². Creep ≤15% lệnh, thử tốc độ thực 0,025–0,040 m/s. | Giảm dốc khi nhấc bánh, sụt nguồn hoặc rơi bóng. Số lệnh PWM không chứng minh vận tốc. |
| Khoảng phanh | Ở 0,24 m/s, trễ giả định 0,16 s và giảm đều 0,60, d=v·t+v²/(2a)=86,4 mm. | Khởi điểm chuyển chậm trước đích 120–150 mm. Đo riêng phanh thường, STOP và thả trôi khi mất nguồn. Dùng khoảng xấu nhất đo được + ≥20 mm, không lấy 86,4 mm là đảm bảo. |
| Lực và mô-men | F=ma+Crr·mg+mg·sinθ+Fphụ. Crr=0,04 và η=0,8 chỉ là ví dụ. 2,4 kg, a=0,55, mặt phẳng, chưa tính tải phụ cho F=2,26 N. Mỗi TT cần F·0,0325/(2η)=0,046 N·m, dự trữ 1,5 lần ≈0,069. | Đo lực kéo bằng lực kế ở thảm thật, thêm lực qua mí, quay caster, m đầy, quán tính quay, sụt nguồn và tải lệch. So với mô-men liên tục tại rpm cần, không dùng mô-men kẹt. |
| Ổn định | Với h≈145,3 và L=150 mm, gia tốc 0,55 thay đổi tải trước khoảng a·h/(gL)=5,43 điểm phần trăm. | Khung 28–30% là trạng thái tĩnh. Khi tăng ga tải trước giảm, phanh thì tăng. So giới hạn kéo μN của từng bánh, kiểm không nhấc bánh, sàng ngang hay mất lái. |

**Phép thử.** Đánh dấu 0–2 m trên EVA, dùng vị trí tâm trục. Đo vận tốc sau pha tăng ga. Lặp khi khay 0/8, đi tới/lùi, pin đầy và pin thấp hợp lệ. Quay 90° trái/phải đạt ±5° ở ≥9/10 mỗi chiều của từng cấu hình tải. Ghi quãng phanh lớn nhất và lệch, xoay 180° đổi hướng caster rồi tiến, qua đường ghép, thử bóng lệch bên. Đích dừng chậm lệch dọc ≤10 mm ở ≥9/10, tinh chỉnh theo độ mở rãnh. Không tăng tốc nếu lệnh dừng hoặc caster chưa đạt.

## T05 · M3, con lăn, 8 cánh

**Lệnh.** Đồng bộ public/repo/model.json qua dữ liệu ứng viên, hàm paddlePose trong src/scene/loadPartial16.ts, CalculatorsView.tsx, Viewport3D.tsx và BOM. Tạo bài kiểm tâm trục, vận tốc, hướng và pha ở tất cả nhánh. Không dùng hàm tính lực băng 36T cho tời hoặc tay servo.

### Cấu hình tính thử

GT2 bước 2 mm, bản 6 mm. Puly lỗ 5 mm trên trục phù hợp. Các cỡ được xét 16/20/25/30/36/40/48/60/80T. Đường kính vòng chia Dp=2N/π, không dùng làm đường kính ngoài vành hoặc moay-ơ. Với đai hở lý tưởng, đặt d=|R1−R2|, L=2√(C²−d²)+π(R1+R2)+2d·asin(d/C). Giải C trên miền hai puly không chồng, kiểm thêm vành thực, hướng vít và biên tăng đai. Góc ôm nhỏ π−2asin(d/C). Mỗi L phải chia hết cho bước. Không coi đai tính ra là có bán.

| Nhánh | Chủ động → bị động | L mm / răng đai | C mm lý tưởng | Góc ôm nhỏ / số răng vào khớp |
|---|---|---|---|---|
| M3 tăng tốc | 48→20 | 190 / 95 | 60,341 | 163° / 9,06 |
| Băng trái và phải | 36→36 mỗi bên | 512 / 256 mỗi bên | 220,000 | 180° / 18 |
| Đường tới jack, ứng viên | 20→20 | 200 / 100 | 80,000 | 180° / 10 |
| S1 | 25→20 | 106 / 53 | 30,458 | 174° / 9,67 |
| S1 thay thế | 20→16 | 96 / 48 | 29,973 | 175,1° / 7,78 |
| S4 thử | 20→30 | 194 / 97 | 71,930 | 174,9° / 9,72 |
| M4 ưu tiên thử | 20→80 | 216 / 108 | 54,626 | 139,1° / 7,73 |
| M4 đối chứng | 20→60 | 194 / 97 | 55,534 | 153,5° / 8,53 |

Các số đã làm tròn. So khuyến cáo ăn khớp và lực căng của đai thật. Nếu SKU không có, chọn lại L và giải C trước khi xuất gá. Không nối đai hở thành vòng chịu tải. Mỗi đầu ra có trục, gối, chặn, khóa quay và trục chuẩn lắp.

### Từ đai đến bóng

1. Giữ BSHI tại (Y236,Z−84,2) để tránh dời M3. Một phương án cho BSLO là (Y42,2415,Z20) thay vì Y40. So với phương án giữ Y40, đưa Z về 15,720. Cả hai cho C≈220. Quét lại khoảng với lược, tay đỡ, jack, ổ đỡ và mặt đón. Căng M3 bằng rãnh 58,9–61,9 theo W04 nếu không làm vượt bao.
2. Băng 512 có hai nhánh thẳng 220 và hai nửa vòng chia 36, R=11,459. 8 cánh cách 64 mm = 32 răng. Dùng cùng tọa độ s cho hai bên và độ lệch cánh so đường chia thật. Kiểm liên tục ở s=0/220/256/476/512, dịch 1 răng gây lệch 2 mm phải báo. Không dùng đai 516 vì 258/8=32,25 răng. Gắn dấu pha và kiểm không lệch sau 500 chu kỳ thử.
3. v_băng=0,00288·rpm_TT m/s. Mỗi lượt ≥0,20 cần ≥69,45 rpm, trung vị ≥0,22 cần ≥76,39 rpm nếu không trượt. Ở 0,22 m/s một cánh đến sau 0,291 s. Năng suất thực bị giới hạn bởi miệng thu và chuyển tiếp. Với T_TT giả định 0,09807 N·m, η=0,85 còn 0,0347 N·m ở trục, tương đương 3,03 N tổng trước trừ con lăn và ma sát. Đo đồng thời tốc độ và dòng dưới tải. Không nhân đôi lực do có hai đai.
4. **Giải chiều con lăn trước khi chốt jack.** Mặt trước băng đi lên, mặt dưới con lăn phải kéo bóng về −Z. Đai hở giữ chiều quay. 20:20 từ trục dưới sang trục jack không tự đảo chiều và chưa nối được tới ROL2 nếu bỏ GR1/GR2. Dựng đường truyền liền tới ROL2 và phụ thuộc tốc độ. So hai mẫu trên bệ. A dùng jack và một cặp bánh răng ngoài đảo chiều có khoảng cách tâm đủ cho gối. B dùng hai bánh ma sát ép nhau ở ngoài đường bóng để đảo chiều, đo trượt và tải ngang. Không mua lại m0,6 theo quán tính. Với 20:28 môđun 0,6, C=14,4 làm hai 625 Ø16 cùng mặt phẳng lấn 1,6. Có thể thử môđun 1, C=24, kiểm kích thước đỉnh răng, chiều dày và xung đột. Vẽ giao hai vòng tròn Cjack=80 từ BSLO và Cđảo từ ROL2 để tìm trục. Không có nghiệm hoặc cạ thì đổi bố trí.
5. Nếu roller Ø60 đồng tốc trục 36T, bề mặt đạt 0,576 m/s khi băng 0,22. Với 20→28 còn 0,411 m/s. Thử so sánh ở cùng tốc độ tiến thu 0,10/0,14/0,18 m/s. Không kết luận tốc độ bề mặt bằng vận tốc bóng. Mối ghép foam–lõi có dấu phát hiện trượt. Lõi Ø60×156 đặt trên trục Ø5 có hai gối và chặn dọc trục.
6. Tại tiếp xúc thẳng đứng, độ ép δ=Yđỡ+40+30−Ytâm. Với PET trên Y=4,65, thử δ=2/4/6 ứng với Y=72,65/70,65/68,65. Nếu đỡ ở sàn thì Y=68/66/64. Khi đổi khe gầm hoặc nền, tính lại theo mặt cầu thực. Lấy mẫu giữa, hai mép, hai quả chạm nhau, qua mối EVA. Chọn cấu hình có tỷ lệ thu đạt và dòng nhỏ nhất, không làm bẹp hoặc bắn bóng. Khi kẹt, dừng rồi cho người lái đảo ngắn có giới hạn đã thử, không đảo vô hạn.

**Đầu ra.** Dấu hướng ở mọi trục, phim đi chậm 8 cánh và 8 ID bóng, log 30 lượt băng có tải ở pin thấp, 20 lượt thu 8, 100 bóng rời và thử 500 chu kỳ. Báo riêng bóng hụt, kẹt, trượt, hỏng, bắn và điều kiện dừng. Bộ đếm đo ngoài không tự thêm vào xe.
