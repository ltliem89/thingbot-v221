# Luật làm việc và chiến thuật 180 giây

Mốc đối chiếu là PDF 65 trang cập nhật 08/12/2026, lưu từ mã QR thể lệ FPT. Số trang dưới đây theo trang in. Dùng làm bộ luật có phiên bản và đợi BTC xác nhận đúng vòng. Hai tài liệu của đội cung cấp các mục tiêu kỹ thuật. Khi có văn bản mới, giữ cả hai phiên bản và ghi điều thay đổi. Xem liên kết, mã kiểm tra trong nguon/CHI_MUC.md.

## Các điểm thay đổi quyết định thiết kế

| Vấn đề | Áp dụng theo bản 08/12 | Hệ quả |
|---|---|---|
| Điểm, trang 23–32 | Cả **4 robot** cùng đóng góp điểm trận và hệ số. Phạt riêng từng đội. Chấm trạng thái cuối sau 5 s. | Tập chia núi và lối đi với cả sân. Không cộng điểm qua số lần ấn nút xả. |
| Kiểm tra, trang 33–37, 64–65 | Có phụ lục tự kiểm 24 mục. Có kiểm tra ban đầu và check-in trước mỗi trận 10 phút. | Dùng bảng 24 dòng trong ZIP, xin riêng biểu mẫu giám khảo áp dụng ở địa phương. |
| Kích thước, R01 | Gập rộng × dài × cao ≤300 × 300 × 500 mm. Tự đứng gọn. Ngoại lệ lá cờ đặt sẵn. Khi mở chỉ một chiều mặt bằng được tới 500, chiều kia ≤300, cao ≤850. | Kiểm phần cứng kể cả vít. Bản này cho phần mềm dẻo dư tối đa 10 mm, đội vẫn đặt mục tiêu dư 0 mm. Không trừ tay kẹp hoặc cơ cấu cờ. Chạy thêm phép đo gồm cả cờ khi có nghi vấn. |
| Dung sai, R07 | Vị trí/cấu kiện sân có thể thay đổi đến ±25 mm trừ chỉ dẫn riêng. | Thử lệch vị trí xà, núi, điểm cập bến. Căn lại theo mốc quan sát được. Không tự đổi đường kính bóng hoặc lỗ cờ ±25 mm. |
| Chế tạo, R03–R11, RC01–04 | Trình toàn bộ cơ cấu, cả phụ kiện. Một robot. Thay đổi phải báo và kiểm lại. Không chi tiết rời, sắc, nguy hiểm, kit thi đấu thương mại bị cấm, cơ cấu bật phóng lên xà. Lấy bóng ra an toàn khi tắt điện. | Bo cạnh, chắn điểm kẹp, nắp bảo trì có giữ, bọc trục. Dự phòng để ngoài xe. Không thêm module sau kiểm tra để đổi chiến thuật. |
| Điện, RE01–05, trang 37–41 | Hai 18650 nối tiếp, tổng danh định ≤9 V, gá chắc, không hàn trực tiếp. ThingBot bắt buộc vòng quốc gia. Tối đa 4 TT, 5 SG90/MG996R. PS2 duy nhất. Cảm biến được cấp từ bo trong bản này. | Đội cố định 1 ThingBot, 1 PS2, công tắc, 4 TT 1:120, 3 MG996R và 2 SG90 loại vị trí. Không thêm cảm biến trong phương án chính. Không MG90S, driver, UBEC, đổi áp, camera, AI, Bluetooth, Wi-Fi hoặc điện thoại hỗ trợ thi. Xác minh các thay đổi điện với BTC. |
| Trình tự, D01–05, G03–17 | 10 s đứng yên ngoài giờ thi, 180 s chạy, dừng tức thì, chờ 5 s. Mỗi liên minh tối đa 2 lái và 1 Human Player là học sinh. HLV không chỉ đạo trong trận. | PS2 kích hoạt sau tín hiệu. Không sửa/chạm xe, đổi pin trong trận. Nếu bị vô hiệu hóa thì dừng, không tính leo. Nhường đường ngay khi vô ý chặn, không quá 5 s. |
| Bóng, P01–12 | Bắt đầu chạm rào, không nạp sẵn bóng. Chọn màu bằng mắt được phép. Cấm đứng/leo núi, làm hỏng bóng, cố đẩy vật ra sân. | Một mẻ một màu. Khi không chắc, trả bóng ở khu xuất phát để Human Player phân loại. Không bắt buộc chở đủ 8 mới đi. |
| Leo, trang 17–18, 25–28, P13 | Xà đúng màu liên minh, tối đa 2 xe mỗi xà. Bám từ Đất. Vạch thuộc Đất, xét cơ cấu bám. Qua hết vạch mới tính Nước. Chỉ xà được đỡ xe. Không dựa cột/rào. | Đất không yêu cầu đã qua Nước trong luật. Chính sách liên động của đội chặt hơn. Không lợi dụng hỗ trợ để vượt khóa. Cấm phóng. Rơi phải bám lại từ Đất nếu đủ an toàn. |

## Sân và vật phẩm cần dựng

- Sân 2.400 × 2.400 mm, rào cao 300 mm, EVA ghép ô 600 × 600. Dựng mối ghép và độ lún, đo riêng vệt lăn. 100 bóng cam, 200 bóng xanh Ø40 mm. Dùng các cảnh nhỏ để kiểm cơ cấu và một cảnh đủ vật phẩm để kiểm tải máy.
- Mỗi liên minh có ô xuất phát 700 × 300, ô tiếp tế 375 × 375 và khu điều khiển 1.200 × 600 mm. Đặt mọi điểm bánh tiếp sàn trong ô xuất phát. Human Player chỉ nhặt bóng đã xuống sàn trong ô xuất phát của mình. Chỉ thả bằng tay vào cơ cấu nhận khi một phần hình chiếu xe nằm trên ô tiếp tế. Không thò tay chỉnh xe, ném bóng, dùng máng, nhặt trực tiếp từ xe hoặc nhặt cờ. Tập cả tuyến trả bóng và tái nạp.
- Hai ô chữa cháy 600 × 600, không thành chắn. Cam trên sàn chạm vạch được tính. Xanh trong ô bị trừ. Bốn núi A–D, chân khoảng 400 × 400, các tầng tính điểm 15/95/130 mm, tầng trang trí khoảng 50 mm, đỉnh 160 mm. Bóng xanh cần ổn định ở rãnh và tựa núi. Trang 15–16 có các kích thước minh họa cần đo lại biên mép, chiều sâu và cây trang trí. Dùng mặt cắt thực thay khối hộp.
- Mỗi xe mang một cờ Việt Nam đúng hình, dài 70–100 mm, rộng bằng 2/3 chiều dài, cán cao 120–150 mm. Mẫu đội 90 × 60, cán 135. Lỗ Ø45 sâu 45 mm. Cờ cần đứng vững nghiêng ≤45° sau rút tay. Cờ rơi chỉ robot nhặt. Chuẩn bị cờ dự phòng.
- Hai xà chéo dài 1.300 mm, cao 650 mm. Đất khoảng 430 mm phía rào, Nước khoảng 870 mm phía hộp. Vạch thực tế quyết định. Ô tiếp cận 375 × 375. Tiết diện xà phải đo. Hình trụ Ø20 trong trình xem chỉ là giả định.

## Cách chấm để Google AI Studio viết kiểm thử

Tổng nhiệm vụ S gồm cam đúng ×5, xanh R1/R2/R3 ×5/10/15, mỗi cờ hợp lệ 20 hoặc 40 khi cả ba rãnh **cùng núi** có xanh. Trừ 3 cho mỗi xanh trong ô chữa cháy hoặc cam trên núi, kể cả tầng trang trí. Bóng còn trên xe, bóng hỏng, xanh tầng trang trí không ghi điểm dương. Tính từng ID một lần theo trạng thái cuối.

Mỗi robot có duy nhất một mức tăng hệ số. Không đạt 0, tiếp xúc xà khi còn chạm sàn 0,05, treo Đất 0,10, treo Nước hợp lệ 0,20. Robot sai xà, bám Nước trực tiếp hoặc bị vô hiệu hóa nhận 0. Bản 08/12 cho hỗ trợ có điều kiện, nhưng phương án kiểm yêu cầu tự treo và không có xe khác đỡ. Bộ tính điểm vẫn phải hiểu thành tích Nước hợp lệ của **robot khác**.

Dùng số nguyên phần trăm. Đặt K = 100 + tổng bốn số tăng thuộc {0,5,10,20}. Điểm chung bằng ceil(S × K / 100). Điểm đội bằng max(0, điểm chung − 5 × số lỗi − 10 × số thẻ vàng). Thẻ đỏ cho đội đó 0, giữ thành tích hợp lệ trong điểm chung. Hai thẻ vàng cùng trận chuyển thành một thẻ đỏ. Không áp dụng luật trò chơi tập lái 60 giây hay điểm Vùng Bảo Vệ cũ.

## Hai kịch bản ưu tiên

1. **Kế hoạch chính khi đủ điều kiện.** Thống nhất núi trước trận. Đặt ít nhất 1 xanh ở mỗi rãnh cùng núi, cắm cờ rồi phân bổ bóng còn lại vào đích dễ giữ. Ví dụ 1/2/5 bóng xanh tương ứng 5+20+75 = 100, cờ 40, thêm 8 cam được 40. Phần đóng góp giả định là 180 trước hệ số. Nếu không có điểm khác và chỉ xe này đạt Đất thì điểm chung là 198. Đây là ca tính mẫu, không là dự báo thành tích.
2. **Khi leo còn khóa hoặc xà bị chắn.** Hoàn thành cờ và ưu tiên giữ điểm. Nếu R1 trống còn R2/R3 đã có xanh và cờ hợp lệ, một bóng vào R1 đem thêm 5+20=25, hơn 15 khi nhồi thêm vào R3. Không áp dụng phần thưởng hai lần. Nếu lẫn màu, trả mẻ bóng đúng quy định. Đường dự phòng không có thao tác móc, kể cả lệnh Chạm qua cơ cấu bị khóa.

Đặt giờ rời tuyến bằng 165 − P90(thời gian từ rời bóng đến khóa tải), tối đa giây 130 với kế hoạch leo. Trước khi có dữ liệu dùng 35 s làm ngân sách, không làm ước lượng đã kiểm. So sánh A/B bằng điểm tăng hợp lệ trung vị, điểm thấp, thời gian, lỗi và số lần phải bỏ việc trên cùng kịch bản. Ghi điểm chung thực tế và phần đóng góp riêng để luyện tập. Không biến phần đóng góp thành điểm chính thức từng đội.
