# ThingBot HG-1 · F1-610 · Danh sách mua và in

Phiên kiểm tra 27/12/2026 · M4 · Bản đối chiếu cho 3D Studio, chưa duyệt đặt hàng hay leo tải. Giá VND trên kết quả Shopee được lập chỉ mục, chưa gồm vận chuyển. Chưa xác nhận tồn kho, giá của từng tùy chọn hay mẫu thật. Chưa đặt mua. Cập nhật ngay tệp này bằng commit khi đổi mã, ưu tiên lưu ảnh thước đo và khối lượng mẫu.

## M4 · B thử nghiệm trong 3D Studio · danh sách mua ưu tiên

Mua 4 bánh răng trụ răng thẳng, không in bánh chịu lực. Hai cấp cùng module hệ mét 0,8 mm, góc áp lực 20°, bề rộng răng dự kiến 6 mm, lỗ Ø5 mm cho trục ngoài. Đường kính theo biên dạng chuẩn không dịch chỉnh. Chưa xác minh được đủ mã lắp thẳng.

| Vị trí | Vật liệu cần mua | SL | Răng | Ø chia / đỉnh (mm) | Nguồn và giá tham khảo |
|---|---|---:|---:|---:|---|
| B1 · trục vào | Thép | 1 | 16T | 12,8 / 14,4 | [Meetoy.vn](https://shopee.vn/product/697505555/28183514560) · 89.496 đ hiển thị chung |
| B2 · trục giữa, cấp 1 | Nhựa POM | 1 | 48T | 38,4 / 40 | [Rc Acc.vn 11188](https://shopee.vn/product/420009801/21895205655) · 147.489 đ |
| B3 · trục giữa, cấp 2 | Thép | 1 | 18T | 14,4 / 16 | [Meetoy.vn](https://shopee.vn/product/697505555/28183514560) · 89.496 đ hiển thị chung |
| B4 · trục tang | Nhựa POM | 1 | 48T | 38,4 / 40 | [Rc Acc.vn 11188](https://shopee.vn/product/420009801/21895205655) · 147.489 đ |

Ước 473.970 đ cho bốn bánh nếu các phân loại đúng giá trên, chưa gồm vận chuyển, moay-ơ, vít, bạc hay gia công. Không cộng thêm bộ A. B2 và B3 phải khóa cứng trên cùng trục nhưng ở hai mặt phẳng răng riêng.

- Tỷ số (48/16) × (48/18) = 8. Ở đầu vào 90 vòng/phút, trục giữa 30, tang 11,25 vòng/phút, cùng chiều trục vào.
- Tâm danh nghĩa 25,6 / 26,4 mm. So với A, cấp đầu giảm 3,2 mm. Phải dùng má, gối đúng phiên bản B. In thử dưỡng trước khi in hai má. Không dùng lại lỗ gá A.
- Chưa duyệt 16T vì nguy cơ lẹm chân. Xin bản vẽ chân răng, hệ số dịch chỉnh, khoảng tâm làm việc và độ rơ của cặp thực. Không coi khe đỉnh–chân là độ rơ sườn răng. Nếu shop chỉ có 32DP thì dừng ghép với module 0,8.

### Kết quả đối chiếu bản thử B trên toàn xe

| Thông số | Cấp 1 | Cấp 2 |
|---|---:|---:|
| Tọa độ mặt giữa X (mm) | 36 | 28 |
| Bề rộng hữu ích giả định (mm) | 6 | 6 |
| Hệ số trùng khớp lý thuyết | 1,623 | 1,639 |
| Khe đỉnh–chân danh nghĩa (mm) | 0,20 | 0,20 |
| Khối lượng bánh thép gồm bầu và vít (g) | 7,95 | 9,56 |
| Khối lượng bánh POM gồm bầu và vít (g) | 10,66 | 10,66 |

Khe dọc hai mặt phẳng răng 2 mm, rơ sườn răng 0,04–0,08 mm chỉ là giả định. Hệ số trùng khớp theo thân khai lý tưởng chưa trừ phần lẹm chân. Studio quét 1.148 mẫu chu trình bóng, không báo giao thoa ngoài ý muốn trong phạm vi kiểm tra. Phép quét không xác nhận tiếp xúc từng răng chịu tải hay độ bền. Chưa thử tời thật.

**Khóa leo · chưa duyệt mua hàng loạt.** Ca tính 2,4 kg, gia tốc nâng 0,5 m/s², cáp 2:1, bán kính cuốn 18 mm, hiệu suất tổng 0,70, dự phòng 2 lần. Mô-men thiết kế tại TT 0,07953 N·m. Tốc độ 90 vòng/phút ở TT chỉ là giả định, nâng 260 mm khoảng 24,5 giây tại R18.

- Lực tiếp tuyến thiết kế cấp 1 là 12,43 N. Với tổn thất chia đều hai cấp, lực cấp 2 khoảng 27,73 N, ứng suất chân bánh 48T cấp 2 khoảng 13,62 MPa.
- Với hiệu suất 0,96 mỗi cặp và phần còn lại ở tang/cáp (0,70/0,96²), cùng hiệu suất tổng, lực cấp 2 khoảng 31,81 N và ứng suất 15,62 MPa, vượt mức POM 15 MPa giả định. Lewis sơ bộ σ = Ft/(b·m·Y), Y = 0,484 − 2,87/z, đã nhân dự phòng vào Ft. Chưa xét mỏi, va đập, độ rơ và biến dạng nhựa theo thời gian.
- Bề rộng hữu ích tối thiểu theo riêng phép tính thứ hai khoảng 6,25 mm. Có thể khảo sát **cả cặp cấp 2** rộng 8 mm (khoảng 11,72 MPa), phải kiểm tra lại khoảng dọc, vai trục, ổ, khối lượng và giao thoa trước khi thay đổi. Không đặt 8 mm theo gá hiện tại.

### Khối lượng ước tính · cùng giả định để so sánh

| F1-610 | Bộ 4 bánh có bầu và 4 vít M3 | Khô hỗn hợp | Thêm 9 bóng | Dư so 2.400 g |
|---|---:|---:|---:|---:|
| B mặc định thử | 38,8 g | 2.355,6 g | 2.379,9 g | 20,1 g |
| A đối chứng | 43,0 g | 2.359,8 g | 2.384,1 g | 15,9 g |

Hai bản cùng dùng bánh nhỏ thép 7,85 g/cm³ và bánh lớn POM 1,41 g/cm³, trừ lỗ Ø5, bầu và vít tính riêng rồi cộng một lần. Tấm mỏng đặc, khối lớn hệ số đầy 0,52. B nhẹ hơn A 4,2 g, mức dư 20,1 g chưa đảm bảo đạt khi cân thật. B in đặc toàn bộ ước 2.640,2 g. Mốc 2.366,9 g cũ dùng bộ bánh 23,8 g khác vật liệu, không dùng chốt mua.

## A · đối chứng, không mua cùng B

Phương án A dùng bánh trụ răng thẳng module 0,8 mm, góc áp lực 20°, bề rộng răng dự kiến 6 mm và trục ngoài Ø5. Bản so sánh mới dùng thép cho hai bánh 18T và POM cho 54T, 48T. Số răng là số yêu cầu, chưa phải tồn kho.

| Vị trí | Mua | SL | Đường kính chia / đỉnh mm | Tình trạng |
|---|---|---:|---:|---|
| A1 dẫn trên trục vào | 18T | 1 | 14,4 / 16 | Thép, chưa xác minh mã |
| A2 bị dẫn trên trục giữa | 54T | 1 | 43,2 / 44,8 | Chưa xác minh bản nhựa |
| A3 dẫn trên cùng trục giữa | 18T | 1 | 14,4 / 16 | Khóa đồng trục với 54T, khác mặt phẳng |
| A4 trên trục tang | 48T | 1 | 38,4 / 40 | Ứng viên HSP 11188, chưa xác nhận lỗ và khóa trục |

Tỷ số A = (54/18) × (48/18) = 8. Khoảng tâm tiêu chuẩn C = m(z1+z2)/2 lần lượt 28,8 và 26,4 mm. Đường kính đỉnh theo răng tiêu chuẩn không dịch chỉnh.

### Nguồn mua và đối chiếu

- [Shopee · Rc Acc.vn · 11188 nhựa 48T, ghi 0.8m](https://shopee.vn/product/420009801/21895205655) — 147.489 đ/chiếc. Chưa rõ cấp nhựa, đừng mặc định là POM. [BSP Spares](https://www.bspspares.co.uk/collections/spares/products/11188-1-10-scale-rc-car-drive-main-gear-cog-48t-48-teeth-hsp-plastic) ghi 3 mm, [Modelarnia](https://modelarnia.pl/pl/products/zebatka-odbiorcza-48t-0-8m-5mm-11188-himoto-1003555.html) ghi 5 mm và đỉnh 39,9 mm. Phải kiểm từng mẫu.
- [Shopee · Meetoy.vn · thép 13–21T lỗ 5 mm](https://shopee.vn/product/697505555/28183514560) — giá hiển thị sau voucher 89.496 đ, ứng viên B1/B3, chưa xác nhận phân loại 16T/18T. Tiêu đề ghi cả 32P và 0.8. 32 DP tương đương m = 25,4/32 = 0,79375. Không ghép theo tên quảng cáo.
- Tìm bổ sung trên Shopee [18T nhựa](https://shopee.vn/search?keyword=18T%200.8M%20POM%205mm) và [54T nhựa](https://shopee.vn/search?keyword=54T%200.8M%20POM%205mm). Đây là liên kết tìm kiếm. Không thay bằng bộ đồ chơi m0,5, bánh xích hoặc puly GT2.

### Câu hỏi gửi shop trước khi đặt

Xin ảnh thước kẹp đo lỗ xuyên, đường kính ngoài, bề rộng răng, đường kính và chiều dài moay-ơ, ảnh hai mặt và cách khóa trục. Xác nhận số răng, module hệ mét 0,8, góc áp lực 20°, vật liệu, khối lượng, tải/mô-men cho phép và giá từng mã. Lỗ tròn trơn không tự giữ mô-men. Không khoan rộng trước khi kiểm tra chiều dày bầu và độ đồng tâm.

## Danh mục mua và in theo cụm

| Cụm | Mua hoặc gia công ngoài | In 3D tại xưởng |
|---|---|---|
| M4 hộp giảm tốc | 1 bộ B thử hoặc A đối chứng, 3 trục thép Ø5 (vào, giữa, tang), 2 ổ mỗi trục theo thiết kế đỡ hai đầu, vòng chặn, khớp TT dẹt Ø5,4 dày 3,7 sang Ø5, vít xuyên M3 và trụ cách | 2 má giữ ổ, gân và đế tháo rời, nắp che, dưỡng kiểm khoảng tâm. In thử trước khi chốt ổ và độ ép |
| M4 tời và cột | TT vàng 1:90 trục đơn, tang lõi Ø30 rộng 16 mm có khóa trục, bánh cóc 18T và 2 chốt kim loại lệch 10°, lò xo, cáp Ø1,2 dự trù 1,6 m, puly móc, neo, móc, 2 ống ngoài 400 và 2 trong 410 mm | Dẫn dây, che chắn và mẫu kiểm tang. Không dùng mẫu in giữ tải treo |
| M1–M2 | 2 TT cùng loại, 2 bánh Ø65, caster, khớp nối, trục ngoài, ổ và chặn | Nôi, đai kẹp, gân, gá bánh |
| M3 | 1 TT, 4 puly GT2 36T, 2 đai 610×6, puly 16T và 40T, 1 đai 290×6, cặp đảo chiều theo bản lắp, ổ, trục, lò xo, mút con lăn Ø60 và Ø22 | Gá M3, gối chỉnh căng, lõi lăn, 10 vị trí cánh chẻ đôi bước 60/62 xen kẽ, ray và cầu chuyển |
| S1–S5 | 3 MG996R 180° cho máng, tay cờ và nhả cóc. 2 MG90S cho kẹp và định lượng, cần BTC chấp thuận. Mua vít, tay servo, bản lề và trục | Gá servo, máng U, cửa xả, kẹp cờ, tay liên kết, cữ |
| Khung và điện | ThingBot, PS2, 2 pin 18650, công tắc, dây, đầu nối, ốc và đai ốc | Dầm khoét lỗ, sàn, vòm bánh, khay pin, đế mạch và kẹp dây |

Nguồn tham khảo M3: [puly 36T/40T](https://shopee.vn/product/319188722/28306255342), [16T](https://shopee.vn/product/33866900/9193971205), [đai 610](https://shopee.vn/product/971933543/42029469519), [đai 290](https://shopee.vn/product/1680615979/54265378664). Chọn đúng bản 6 mm và kiểm tra trục, vành và moay-ơ. Puly 16T M3 khác bánh răng 16T M4.

## Điều kiện cập nhật bản lắp

- M4 tạm khóa leo. Với 2,4 kg, a = 0,5 m/s², cáp 2:1, R18, η = 0,70, dự phòng ×2, yêu cầu tại TT khoảng 0,0795 N·m và tại tang 0,4454 N·m. Kiểm tra mô-men có tải, lực giữ cóc độc lập, độ võng má, độ rơ và thử trên bệ có giữ tải phụ trước khi duyệt. Không coi khớp tỷ số là đạt tải.
- Khi chốt mã, ghi ngày, shop, SKU, số lượng, giá thực trả, ảnh đo, cân từng món, bản vẽ tâm trục và kết quả thử. Danh mục này chưa phải lệnh đặt hàng hoặc bản chế tạo.
