# Phiên E · T08 · Tời M4, cam S5 và an toàn đu xà

**Trạng thái mặc định.** Nước FAIL, Đất bị khóa bởi chính sách đội. Luật trang 25–28 cho Đất độc lập, còn W08 ràng buộc quyền ra lệnh Đất với mức Nước. Giữ liên động đội trên xe. Ưu tiên chứng minh an toàn bằng phép tính, mô phỏng, đồ gá riêng và tải giả. Không cho người, học sinh hoặc xe thật làm tải thử ban đầu. Không dùng nhãn PASS-SỐ để mở khóa.

## Lệnh và đường truyền

Sửa mô hình ứng viên có DRSH, WP1/2, WPBD1/2, DR1, DEP_SPOOL, ANCH1, GPUL1, C01/02, PINL/R, RATCH1, PAW1, S5CAM, BRK1 và C05/06/07. Nối trạng thái vào src/scene/loadPartial16.ts qua bộ nạp ứng viên, src/components/CalculatorsView.tsx, ProductionView.tsx và lõi điều khiển. Giữ nguồn P16 bất biến.

1. M4 → khớp chuyển trục đã đo → puly chủ động 20 → đai → 80 hoặc 60 → moay-ơ khóa quay → trục qua hai gối → tang. Xóa mọi đoạn truyền lực bị hở. P16 còn trống 14,5 mm giữa đầu DRSH và mép WP2. Ưu tiên đưa puly sát gối. Nếu chỉ kéo dài trục đến mép ngoài X59,5, đầu trục phải dài thêm ít nhất 23,5 mm so với X36, chưa kể chặn. Tính uốn do công xôn và lực căng đai, không nối bằng thanh nhựa chịu xoắn. Kiểm moay-ơ M4OUT. Tách các nhãn cũ 16:96, 24:72 khỏi cấu hình thực.
2. Kiểm cáp hai nhánh về khung, đầu neo, tỉ lệ dịch chuyển, tang rãnh và chống chồng lớp. Khi neo trên khung và puly ở móc cố định, xác minh phương lực, sự thay đổi chiều dài cáp và vị trí tải trong từng trạng thái. Chỉ dùng lợi lực 2 khi cả hai nhánh thật sự cùng đỡ xe. Đường cáp nâng và tang triển khai r7,5 phải không chống nhau. Lập bảng chiều dài theo góc tang và khi chuyển tải. Đo bán kính quấn nhỏ nhất/lớn nhất, số vòng giữ đầu cáp, tải danh định từng phần tử và cách ép đầu theo nhà sản xuất. Chưa có định mức hoặc chưa biết độ bền mối ép thì dừng tại mô hình.
3. Khi giữ, tải truyền từ xà qua móc đóng, tai và trục puly, hai nhánh cáp, đầu neo và tang, ratchet–pawl, gối và dầm xuống khung. Xét song song tải qua chốt cột nếu có. S5 chỉ điều khiển cam, khóa dương phải tự gài ngay cả không điện. Không dựa vào lực servo, tự hãm hộp TT, ma sát thuần hoặc cáp kéo servo. Bố trí chỉ thị cơ thấy được của cả hai chốt cột. Không dùng lò xo, dây thun hay khí nén phóng cơ cấu lên xà.

## Tính sàng lọc trước khi mua puly

Giả thiết minh họa m=2,400 kg, g=9,81, r hiệu dụng 0,015 m, n=2 nhánh thẳng đứng, hiệu suất tổng từ TT tới tải η=0,70, hệ số giảm i=N_ra/N_vào. F=23,54 N. Mỗi nhánh lý tưởng 11,77 N. Tang tĩnh lý tưởng 0,1766 N·m. Đây chưa gồm va đập, tải lệch, tự trọng cột, ma sát và quả còn trong khay.

T_TT = m(g+a)r/(n·η·i). Tốc độ nâng lý tưởng v=2πr·rpm_TT/(60·i·n). Tính lại với khối lượng treo xấu nhất, góc cáp, bán kính lớp ngoài cùng, điện áp thấp, tỷ số thực và vận tốc chịu tải. Hệ số 2 dưới đây là dự trữ mô-men thiết kế, không phải lệnh thử quá tải hoặc hệ số chứng nhận an toàn.

| Phương án | T_TT tĩnh | Mục tiêu dự trữ ×2 | v ở 70 rpm tải giả thiết | Thời gian nếu nâng 260 mm |
|---|---:|---:|---:|---:|
| 20→80, i=4 | 0,0631 N·m | 0,1261 N·m | 13,74 mm/s | 18,92 s |
| 20→60, i=3 | 0,0841 N·m | 0,1682 N·m | 18,33 mm/s | 14,19 s |

Không đánh đồng hành trình mở cột 260 với độ cần nhấc xe. Đo hành trình nâng ngắn nhất để mọi phần thoát sàn. Thử đích khoảng hở ≥20 mm khi ổn định, trên mọi cấu hình tải duyệt. Nếu cùng tạm dùng 0,0981 N·m như giả định bộ tính M3, cả hai chưa đạt dự trữ 2. Đo M4 riêng, không coi 70 rpm và mô-men tối đa đạt cùng lúc. Ưu tiên 4:1 nếu đủ. Nếu thiếu, xem lại tỷ số, cơ cấu cáp, ma sát và khối lượng rồi kiểm lại tốc độ, không tăng điện áp trái phép.

### Ba kiểm tra dễ bỏ sót

- **Độ tụt.** Với ratchet 18 răng và r=15, độ lùi một bước quy đổi xe là 2π·15/(18·2)=2,62 mm. Đây là biên bắt răng xấu nhất, khác độ trượt sau khi đã gài. Thử gài trước khi bỏ lực, hai lẫy lệch nửa bước hoặc vành có số răng phù hợp. 24 răng chỉ còn 1,96 mm, hầu như không dư cho đàn hồi. Hai lẫy đúng nửa bước 18T về lý thuyết 1,31 mm. Kiểm bền chân răng, trục, độ dày tai, lực bật lẫy và độ rơ. Không nhầm số răng ratchet với danh mục puly GT2.
- **Chồng ống.** Khoảng chồng lý tưởng max(0,320−h) mm với h là độ nâng ống trên P16, h=260 còn 60. Thiết lập độ chồng tối thiểu từ tải lệch, mô-men, ứng suất ép mặt, độ võng và chống tuột. Quét Y xà 625/650/675 để khảo sát R07, đo tiết diện và đường vào móc. Tâm C05 Y445 cần tăng khoảng 205 mm để ngang mốc 650, chưa tính miệng móc và khoảng vượt. Kiểm cả độ cao tuyệt đối khi thân xe rời sàn. Không dựa vào thông số 120 mm cũ.
- **Tải lệch.** Tâm xà và đường trọng lực có thể không trùng. Tính M=mge ở độ lệch e đo được, ví dụ e=50 mm và 2,4 kg cho 1,18 N·m. Tính ứng suất uốn, cắt, ép mặt và biến dạng cả cụm, kể tải động. Đối chiếu vật liệu, chiều lớp, tải cho phép của cáp/móc, gối và giá thử. Nếu thiếu giới hạn đáng tin cậy thì giữ BLOCKED.

## Trình tự chứng minh

- Trên mô hình, khóa lệnh treo nếu mất PS2, chưa gài chốt, chưa xác nhận đúng xà, khay/máng chưa an toàn hoặc Nước khác PASS. Không giả lập cảm biến là đã có trên xe. Khi không có tín hiệu thật, chỉ dẫn người lái xác nhận bằng quan sát và PS2 trong quy trình đã kiểm. Rủi ro không thể kiểm soát thì giữ khóa.
- Người có chuyên môn kiểm đồ gá chịu lực độc lập, chắn vùng rơi và trang bị đỡ phụ trước mọi thử tải. Dùng tải giả gần mặt đỡ, tăng từng mức 25/50/75/100% tải làm việc đã cân, không vượt định mức yếu nhất. Không có người bên dưới hoặc trong quỹ đạo. Ghi ít nhất 3 lần mỗi mức, kiểm biến dạng sau tháo tải. Dừng ngay nếu trượt tự do, nứt, cáp sờn, bung chốt, đai nhảy, quá dòng hoặc nóng bất thường.
- Khi đủ điều kiện, thử ngắt nguồn và mất liên lạc trên bệ có đỡ phụ, từng pha triển khai, bắt xà, tiếp nhận tải, giữ. Không thể rơi tự do. Đo cả tụt từ lúc bỏ lực và trượt trong 60 s, mục tiêu tổng ≤2 mm, 10/10 lượt ở tải làm việc. Chốt cơ khí tự giữ, không tì vào giá phụ trong lượt đạt. Cứu hộ bằng cách **đỡ tải độc lập và xác nhận hết lực** trước nhả lẫy. Không nhả đang treo.
- **Điều kiện mở lệnh thật.** Bằng chứng riêng về bám Đất, traverse hợp lệ từ Đất sang Nước trên đồ gá độc lập, khóa chịu tải thụ động, nguồn, kích thước, cứu hộ và người phụ trách ký mở theo quy định đội. Không cho firmware tự sửa điều kiện theo điểm mô phỏng. Có thể nghiên cứu trên đồ gá tách biệt khi xe vẫn khóa. Nếu chưa có cơ cấu traverse hoạt động với đúng 4 TT + 5 servo hoặc chưa đạt, ghi BLOCKED cho kế hoạch leo. Không tạo động cơ thứ năm, không tự bỏ liên động.
- Sau mở hợp lệ, tối thiểu 9/10 lần vào đúng xà, tự nâng và giữ, mỗi lần đã móc đều phải an toàn. Sau khi dừng phải tự giữ qua 5 giây chấm. Đo P90 toàn chu trình từ rời tuyến bóng đến gài khóa ≤35 s. Không đạt thời gian thì rút sớm hoặc không leo. Cấu hình dự phòng phải cất, chốt chắc hoặc tháo cụm nguy hiểm và kiểm lại bao, CG, lái, hồ sơ trước khi trình BTC.
