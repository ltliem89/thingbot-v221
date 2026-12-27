# ThingBot HG-1 V22 · Lộ trình từ mô hình 3D đến robot thi đấu

**Bàn giao cho Google AI Studio · 26/12/2026 · FAnRoC Robotics THCS 2026–2027**

**Đích kỹ thuật** — Một xe hai bánh chủ động, hai caster, chạy trên EVA. Học sinh dùng PS2 hoàn thành hai lượt bóng, cắm cờ và tự treo Đất. Mục tiêu nội bộ là kết thúc phần việc trong 165 giây ở phân vị 90, còn 15 giây dự phòng. Chỉ đưa leo vào trận khi khóa an toàn đã được mở đúng điều kiện.

**Điểm xuất phát** — [thingbot-v22 tại b2fa3f6](https://github.com/ltliem89/thingbot-v22/tree/b2fa3f675e897f0c80582337343c97c7f7119406). Ứng dụng có mô hình partial-16 gồm 345 mục, 207 mục còn tạm tính. P17-D là bộ số liệu mục tiêu gồm 362 chi tiết và hình minh họa bao. Chưa có bộ hình học P17-D đầy đủ trong commit này. Cả hai đều chưa được nghiệm thu trên xe.

**Lịch đề xuất** — 9 tuần từ 26/12/2026 đến 26/02/2027, lấy ngày 27/02/2027 làm mốc dự kiến theo [thông báo FPT Hậu Giang](https://fschool.fpt.edu.vn/fanroc-2026-2027-truong-fpt-hau-giang/). Khi BTC đổi lịch, dời các mốc theo ngày thi thật, giữ nguyên thứ tự kiểm định. Vòng loại mô phỏng 3D tháng 12–01 là luồng riêng. Kiểm tra hạn nộp và nền tảng BTC ngay T00. Không coi trang V22 là bài dự thi thay thế.

## 1. Những việc quyết định khả năng ghi điểm

| Ưu tiên | Phát hiện ở bản đang có | Quyết định giao Google AI Studio |
|---|---|---|
| P0 · dữ liệu | Tổng partial-16 là 2.394,03 g. P17-D ghi 2.370,82 g. Hai bộ số chỉ cách nhau 23,21 g nhưng đổi hẳn kết luận khi thay khay mạch. | Tách phiên bản, khóa báo cáo theo tệp hình học và số cân. Chỉ in mẫu thử khi có căn cứ. |
| P0 · truyền bóng | Tâm hai trục cách 221,98 mm khiến cặp 36T cần đai 515,95 mm. Đai 512 mm cần 220,00 mm. Đổi sang 516 mm làm sai pha 8 cánh. | Giữ đai 512, chỉnh tâm, tính lại nhánh con lăn và chứng minh chiều kéo bóng vào. |
| P0 · tời | Trục DRSH và puly WP2 cách nhau 14,5 mm theo X. Lùi một răng cóc 18T có thể tụt 2,62 mm với tang 15 mm và cáp 2 nhánh. | Khép kín đường truyền và kiểm khóa cơ trước mọi thử treo. **Nước FAIL hoặc UNKNOWN khóa Đất** theo chính sách đội. |
| P0 · cờ | Với giá trị hiện có, tâm kẹp vươn tối đa khoảng 85,5 mm ra trước mép xe. Tâm núi có thể sâu khoảng 200 mm. | Dựng mặt cắt thật ngay tuần 1. Thử dời khớp hoặc tay gập dẫn hướng, giữ đế cờ thẳng đứng. |
| P0 · điều khiển | Bản W08 tham chiếu tăng ga một bên. Màn hình tính toán V22 hiển thị phép so sánh, chưa có bộ điều khiển phần cứng. | Viết lõi logic có kiểm thử, thử mất PS2 và nguồn yếu trước khi chạy bánh trên sàn. |
| P1 · năng suất | Tốc độ chuyển động trên màn hình chưa được hiệu chuẩn. | Tối ưu giây mỗi lượt có điểm, độ lệch, kẹt và dòng điện. Chỉ giảm khối lượng sau khi đạt độ cứng. |
| P2 · hoàn thiện | Giao diện, bản in, hướng dẫn vận hành, đóng gói. | Hoàn thành bản có thể dựng lại, bản vẽ lắp, sổ kỹ thuật, báo cáo chênh lệch và bằng chứng thi thử. |

## 2. Lịch thực hiện

Các mốc là hạn mong muốn. Việc dựng và kiểm tra bằng số có thể chạy song song với đo kit. Thử máy thật luôn chờ điều kiện ở cột cuối. Mỗi mã T là một lệnh riêng trong bộ ZIP.

| Tuần | Phiên và sản phẩm Google AI Studio phải giao | Công việc đội thực hiện và điều kiện chuyển bước |
|---|---|---|
| 1 · 26/12–01/01 | **T00–T01**. Khóa nguồn, đối chiếu 45 dòng vật tư, dựng luật và sân. Lập ngay mặt cắt tay cờ, đường tời, đai, caster để phát hiện phương án bất khả thi. | Xác nhận hạn vòng loại, xin luật đúng vòng, đo xà, rãnh, lỗ, bóng, TT và caster. Nếu chưa có P17-D, dùng nhánh thử có tên riêng. |
| 2 · 02–08/01 | **T02–T03**. Sửa bao, mẫu in thử, gối trục, mô hình điện và logic PS2. Bản mô phỏng có thể chạy riêng trên máy tính. | Thử mẫu E07/E02, kiểm pinout và nguồn có tải. Không cấp điện cơ cấu khi chưa xác định giới hạn linh kiện. |
| 3 · 09–15/01 | **T04–T05**. Xe vi sai và cụm thu trên bệ thử. Dùng cùng thông số cho hình 3D, tính toán và bảng vật tư. | Chạy thẳng 2 m, quay 90°, thử EVA lún 2 mm. Đo 30 lượt tốc độ băng, 20 lượt thu 8 quả. |
| 4 · 16–22/01 | **T06–T07**. Khay 2×4, cửa hai ngón, bốn đích xả, kẹp và tay cờ. | Đếm 100 lệnh cho mỗi mức khay 1/4/8. Mỗi đích ≥9/10, cờ ≥9/10. Đo lại trọng tâm và dây ở tư thế vươn xa nhất. |
| 5 · 23–29/01 | **T08**. Mô phỏng toàn hành trình cột, tời và khóa. Dựng đồ gá tải giả riêng, cả nhánh thi không leo. | Người phụ trách an toàn kiểm từng trạng thái. Chỉ thử treo xe sau khi gỡ khóa của đội, đạt thử tải và có phê duyệt. Không ép mở theo lịch. |
| 6 · 30/01–05/02 | **T09**. Tích hợp bản ứng viên, quét các tư thế chuyển tiếp, xuất bộ in và hướng dẫn lắp nguyên mẫu. | Ghép nguyên mẫu theo từng cụm đã đạt. Cân 4 điểm với 0/8 bóng, đo kiểm dây, khớp, hành trình. Không in hàng loạt. |
| 7 · 06–12/02 | **Dự phòng**. Chạy lại kiểm thử số, cập nhật bản vẽ, hồ sơ học sinh và dữ liệu còn thiếu. | Chừa lịch nghỉ và chậm linh kiện. Nếu thiếu thời gian, cắt trang trí, hiệu ứng, thử nghiệm mở rộng. Giữ các bài thử an toàn. |
| 8 · 13–19/02 | **T10**. Ghi 10 trận khảo sát, xác định nút thắt, sửa từng biến và khóa phiên bản thử cuối. | Lái thật với kíp học sinh, 2 màu, pin đầy/thấp, phối hợp robot khác. Mỗi sửa đổi phải kiểm lại phần bị ảnh hưởng. |
| 9 · 20–26/02 | **T11**. Chạy 20 trận độc lập, dự kiến 5 trận/ngày trong 20–23/02. Ngày 24–26 rà 24 mục, đóng gói và tập tháo xe. | ≥18/20 không bỏ trận do lỗi robot, 0 vi phạm, 0 sự cố nguy hiểm. Đổi bản ảnh hưởng kết quả phải chạy lại. Không đủ bằng chứng phải ghi BLOCKED. |
| Ngày thi dự kiến · 27/02 | Học sinh dùng cấu hình đã qua kiểm tra. | Trình kiểm tra ban đầu theo lịch BTC. Check-in trước mỗi trận 10 phút. Không đổi cơ cấu chưa trình kiểm lại. |

## 3. Ngân sách cho một trận

Trước giây 0, đứng yên 10 giây và chờ hiệu lệnh. Không khởi động theo đồng hồ tự đếm nếu chưa có tín hiệu.

| Thời gian đã trôi | Việc cần xong | Quyết định khi chậm |
|---|---|---|
| 0–55 s | Lượt xanh. Cố gắng có ít nhất 1 bóng ở mỗi rãnh của cùng một núi, ưu tiên rãnh đang thiếu. | Không cấp thêm khi khay đầy hoặc nghi trộn màu. Mất một rãnh thì cân nhắc bù trước khi rời núi. |
| 55–75 s | Cắm cờ trên núi đã phủ xanh, rút tay, quan sát cờ đứng. | Cờ hợp lệ được 20 hoặc 40 điểm. Không lặp nếu có nguy cơ kéo đổ hoặc chậm mốc về xà. |
| 75–130 s | Lượt hai. Ưu tiên rãnh trống có điểm kỳ vọng cao hoặc đưa cam vào ô nếu nhanh và chắc hơn. | Còn 50 giây thì rời tuyến bóng nếu định leo. Đi sớm hơn nếu thời gian đo yêu cầu. |
| 130–165 s | Tiếp cận xà, móc, nâng và khóa Đất **chỉ khi được phép**. | Khi khóa còn hiệu lực, không vận hành cụm leo. Dùng tuyến bóng/cờ đã kiểm, thoát đường cho đồng đội. |
| 165–180 s | 15 giây dự phòng, ưu tiên bảo toàn kết quả. | Dừng ngay theo hiệu lệnh, không dùng 5 giây ổn định để làm tiếp. |
| 180–185 s | Quan sát trạng thái cuối. | Đếm bóng, cờ, mức leo toàn sân và lỗi riêng. |

Hai lượt 55 s + cờ 20 s + về xà và treo 35 s = 165 s. Hai lượt đều chạm 70 s sẽ cần 195 s. Vì vậy đo phân vị trên **toàn trận**, đồng thời ghi số lần bỏ lượt và thiếu nhiệm vụ. Không cộng các phân vị riêng để tuyên bố đạt.

## 4. Đầu ra cần nghiệm thu

- **Bản số** — 3D có thể xoay, cắt, tháo lớp, xem từng trục, phát lại PS2, theo dõi 8 bóng, cờ, tải và tư thế. Mọi hình học có mã, phiên bản, đơn vị, nguồn và trạng thái. Có tình huống thất bại tái hiện được.
- **Bản chế tạo** — CAD tham số, STEP tổng và từng cụm, STL từng chi tiết in được, bố trí bàn 256³ mm, danh sách vật tư mua/cắt, thứ tự lắp, bảo trì, đi dây. Có bản thử sau từng cụm. Chi tiết chưa đo vẫn để mở.
- **Bản chạy** — Lõi điều khiển được kiểm độc lập, phần ghép ThingBot chỉ bật sau khi xác minh bo thực. Có chế độ an toàn không leo. Không lấy giao diện web làm bộ điều khiển thi.
- **Bằng chứng** — Nhật ký, tệp kết quả thô, ảnh/video, báo cáo kiểm, sổ kỹ thuật của học sinh. Mỗi nhiệm vụ có trạng thái PASS-SỐ, ĐẠT THỬ, FAIL hoặc BLOCKED. Phê duyệt thi thuộc người phụ trách và BTC.

## 5. Giao việc

Mở mã nguồn dự án trong Google AI Studio và dùng GOOGLE_AI_STUDIO.md tại thư mục gốc.

> Đọc 00_BAT_DAU.md cùng TIMELINE_THINGBOT_V22.md. Bắt đầu T00, đi theo phụ thuộc. Chỉ đọc thẻ phiên và các dòng kiểm liên quan. Tự chạy kiểm thử số và cập nhật NHAT_KY.md sau mỗi bước. Thiếu số đo thì chặn đúng phần phụ thuộc và tiếp tục việc độc lập. Không đẩy thay đổi lên GitHub gốc, tự duyệt xe, mua hàng hoặc điều khiển thiết bị thật. Cuối phiên báo bằng chứng, lỗi còn mở và mã phiên tiếp theo trong 120 từ.

**Trạng thái khi bàn giao** — Kế hoạch kỹ thuật đã lập. Chưa triển khai mã, thử tải, in hay xác nhận hợp lệ thi. Bản luật làm việc ngày 08/12/2026 có phụ lục tự kiểm 24 mục. Phiên bản áp dụng tại địa điểm thi và phiếu chính thức của giám khảo vẫn cần xác nhận.
