# Bằng chứng kỹ thuật trước khi sửa

Phạm vi là mã nguồn và các phép tính từ dữ liệu tĩnh. Không có số đo cơ khí trong kết luận dưới đây. Dấu phẩy là thập phân. Tất cả tọa độ theo mm, X trái, Y lên, Z tiến. Bao trong file theo X × Y × Z. Khi so luật dùng rộng × dài × cao = X × Z × Y.

## 1. Không trộn phiên bản

| Chỉ số | Tính từ public/repo/model.json tại b2fa3f6 | P17-D được khai báo ở src/data/p17dData.ts dòng 1–22 |
|---|---|---|
| Nguồn | partial-16, 345 ID duy nhất, 207 provisional, 2 vùng giả định không khối lượng | 362 mục, chưa có model_p17d.json trong 20 tệp Git |
| Tổng mass_g và CG | 2.394,03 g, (0,726 / 141,776 / −25,776) | 2.370,82 g, (0,19 / 145,33 / −27,94) |
| Dư tới trần đội 2.400 g | 5,97 g | 29,18 g |
| Nếu TB1 từ 10 lên 34,25 g | 2.418,28 g, **vượt 18,28** | 2.395,07 g, dư 4,93 nếu TB1 gốc cũng là 10 g |
| Bao gập X/Y/Z | 290 × 454 × **296** theo các hộp dữ liệu | 290 × 454 × 289 theo báo cáo |
| Tải trước | 29,48% tĩnh nếu tiếp đất ở Z=−70 và +80 | Báo cáo 28,04/28,20% khay 0/8. Thiếu tọa độ tiếp đất gốc. |

Tái lập bằng tổng m, tổng m·tọa độ chia tổng m. Dùng center và kích thước hộp xoay theo Euler XYZ, nửa cạnh thế giới bằng |R|·size/2. Bỏ FLAG1/FLAG2 và CENV1/2 khỏi bao cứng, giữ cờ trong phép cộng khối lượng. X từ −145 đến +145, Y 0 đến 454, Z từ −160 (M3) đến +136 (SUPRX2). Sai so với mục tiêu sâu nội bộ 292 mm là +4 mm. Kết quả này chỉ sàng lọc bao cứng, chưa có dây, dung sai và chuyển động thực. Hộp kiểm ở loadPartial16.ts đặt tâm Z −14,25 nên các biên hiển thị cũng cần kiểm độc lập. Không rút ngắn hộp điện để vừa.

Cách bảo toàn CG khi thêm khối lượng Δm ở r là CG mới = (m·CG + Δm·r)/(m+Δm). Nếu thực sự thêm 24,25 g ở tâm TB1 của P16, CGz ≈−25,17 và tải trước lý tưởng ≈29,89%. Không được chép kết quả này sang P17-D.

## 2. Lỗi có thể tái hiện và giả thuyết cần thử

| ID | Trạng thái và nguồn | Số liệu quan trọng, việc phải làm |
|---|---|---|
| V01 | BLOCKED · Viewport3D.tsx 234–241, 412–421, 494–504 và buildScene.ts 665 trở đi | Bộ xem mặc định tải P16. Khung P17-D và mẫu E07 được dựng bằng primitive. Hộp mở 290 × 466 × 498 chỉ là ngân sách ở một trạng thái. Chiều cao 466 chưa bao trùm tư thế leo. |
| V02 | FAIL nội bộ · CENV1/2, CAST1/2 | Mô hình P16 bảo lưu Ø42 quanh X=±124. Nếu cần Ø56 thì biên hai bên tới ±152, rộng 304. Vùng dự phòng không tự chứng minh bề rộng thật. Để lọt 290 với R28 cần abs(X)≤117, thêm hở 1 mm thì ≤116. Quét va chạm vào má và băng trước khi dời. |
| V03 | FAIL dữ liệu · BSLO, BSHI, BEL/R, BPLOL và loadPartial16.ts 163–201 | C=√(196²+104,2²)=221,977. Đai 36T×2 cần 515,953. Mã cũ dùng nhánh 222, nửa cung 34 và r=10,823 của 34T. Không khớp cấu hình 36T/512. |
| V04 | BLOCKED · JP1/BPLOJ/GR1/GR2/JBD1 | Tâm jack P16 cách BSLO 90,454, tương ứng 220,907 mm cho 20:20. W04 yêu cầu 200 mm, C=80. Bỏ cặp bánh răng đảo chiều rồi chỉ nối đai hở có thể đẩy bóng ra. |
| V05 | FAIL mô tả · ROL1/PET1, W04 | Tâm Y=68,65, R=30. Độ ép bóng Ø40 trên sàn Y=0 chỉ 1,35. Nếu trên mặt PET1 Y=4,65 thì là 6,00. Phải định nghĩa mặt đỡ, góc tiếp cận, khoảng lược và độ võng. |
| V06 | FAIL mô hình động · CH0/CH3/S3 | Tâm hai cửa biểu diễn cách nhau 120 mm. W05 cần ngón cách 51 và dày 6. Khác vị trí/chức năng phải thể hiện bằng khớp riêng. Viewport3D.tsx dòng 394 cho mở khi góc <25°, chưa có chu trình đếm một bóng. |
| V07 | BLOCKED · CH1, pivot (0,190,90) | Thanh trượt S1 từ +82° đến −12° chỉ quét 94°. Mục tiêu W05 khoảng 139,61°. Với dài 180, đầu ở −12° có Y≈152,6. Phải tính quỹ đạo thả tới từng rãnh, không chỉ kéo dài thanh trượt. |
| V08 | BLOCKED · F02/F03, FP1/FP2, S4 | Tâm kẹp so trục có ΔY=−230, ΔZ=26. Z tối đa theo cung tròn là −10+√(230²+26²)=221,46, hơn đầu SUPRX2 khoảng 85,46. Khả năng với tới tâm núi chưa chứng minh. Hai puly có tâm X lệch 2 mm. |
| V09 | FAIL kết nối hình học · DRSH, WP2, BRG_DRUM_L | Trục dài 72, tâm X=0, đầu +36. Puly rộng 9, tâm X=55, mép trong 50,5. Có khoảng hở 14,5 tới mặt puly. Không thấy đoạn nối đồng trục bắc qua khoảng này. M4OUT kết thúc X=56, cần đo chiều ăn moay-ơ. |
| V10 | BLOCKED · C01/C02, RATCH1, PAW1 | Ống dưới dài 360 từ Y40 đến 400. Ống trên dài 340 từ Y80 đến 420. Trượt 260 như viewer thì còn chồng 60 mm, trong khi ghi chú nói 120. Cóc 18 răng, cần thử độ tụt toàn chuỗi. |
| V11 | FAIL logic tham chiếu · W08 và CalculatorsView.tsx 29–81 | Với ga 1, dt=10 ms, mã W08 cho 0,02 và 1. Deadband đang hoạt động ở +0,07 ra âm. 600×0,5 ms bị cắt về 0. Bản TS chỉ so ví dụ, chưa điều khiển chân thật. |
| V12 | BLOCKED chế tạo · P0-01, P1-02, P0-05 trong p17dData.ts | E07 có phép tính mép 18,5−16−2,2=0,30 mm. Kiểm lại STEP thật. E02 gân sát cửa, cổng chưa đo. W09 và giỏ hàng không khớp về số lượng đai, puly, phôi và dự phòng. |
| V13 | FAIL nếu dùng để dự báo · Viewport3D.tsx 380–395, loadPartial16.ts 489–518 | Băng hoạt họa 115 mm/s, bánh 1,4 rad/s tương ứng 0,0455 m/s, hai bên chung một góc. Con lăn 4,5 rad/s độc lập, caster chưa xoay phương, cột tịnh tiến 260. Không dùng các giá trị này làm tốc độ xe đo được. |
| V14 | BLOCKED · loadPartial16.ts 422–435 | Cảnh tham khảo hiện có một khối núi, các thanh rãnh, một ô cam và một xà. Cần sân hai xà chéo, bốn núi, vùng nạp, ranh giới và cơ chế chấm sau ổn định. |

## 3. Mốc vị trí để nhận dạng, không phải tọa độ xuất xưởng

| Cụm | X, Y, Z của tâm bao P16 | Phải đo từ chuẩn gá |
|---|---|---|
| M1 / M2 | (±52, 32,5, −70) | Trục ra, double-D, vai, độ đảo, hub nối và khoảng tháo |
| W1 / W2 | (±128, 32,5, −70) | Vệt bánh thực, Ø lăn có tải, đồng tâm với gối trục |
| M3 / M4 | (−55, 236, −140) / (16, 60, −98) | Tâm puly theo trục thật, kích thước gá, thoát dây |
| S1 / S3 | (67, 159,5, 90) / (35, 324,06, 84,60) | Mặt phẳng đai, horn, ngón, cáp khi quay |
| S2 / S4 | (−100, 112, 12) / (−115, 258, −22) | Quỹ đạo đế cờ và cơ cấu giữ thẳng |
| S5 | (99, 140, −66) | Hành trình cam, khe chốt và trạng thái nhả khi không tải |

Giá trị mô hình là tâm hộp, không dùng làm tâm khoan. Chốt bằng bản vẽ có mặt chuẩn, trục, dung sai lắp, chiều đưa vít và lối rút.
