# ThingBot V22 • Lệnh sửa đường bóng sau chạy thử a608631

Thực hiện trên bản làm việc của ltliem89/thingbot-v22. Đối chiếu SHA a60863183d1a104b0001bba8ed55db86edc5d9bc. Nếu đã đổi HEAD, chạy lại phép đo trên mã mới, giữ thay đổi của chủ dự án. Không tự đẩy main. Giữ hốc bánh, M1–M4, S1–S5, bao điện, cờ, khóa leo, luật và thân thu gọn. Làm theo thứ tự dưới đây, ghi lại lỗi trước/sau trong STUDIO_V22/NHAT_KY.md.

## Kết luận để bắt đầu

Giữ một đường máng chữ U liên tục nếu giải được các điểm vướng. Dài 327,53 mm, 7 bước ×42,5 = 297,5 mm, dư dọc tâm 30,03 mm. Mẻ 8 tại −19° có khoảng tâm nhỏ nhất 41,66 mm trong các bước đo. Nút thắt là giao diện giữa các cụm. Tăng tốc hoặc thay bằng kho lớn hơn chưa giải quyết giao thoa.

Đã chạy 23 kiểm tra của repo, đều xanh. Phép bổ sung dùng Node, tsx và Three.js 0.188.0, chạy trực tiếp PhysicalBallSystem và buildV22MechanicalRobot. Không cần GPU hay Google. Video là hình chiếu dựng từ dữ liệu, không phải ghi màn hình Studio. Bỏ texture nền canvas. Thời điểm dưới đây là chỉ số bước nhân 20 ms, bắt đầu tại 0 sau bước đầu tiên. Video có dừng nên xem đồng hồ bên phải trong video. Kết quả là mô phỏng động học theo đường lập trình sẵn, chưa kiểm chứng lực tiếp xúc hay phần cứng.

## P0 • Đừng để bóng đi xuyên vật cứng

Trong src/scene/buildV22Mechanical.ts và src/domain/ballSystemR2.ts dùng chung một đường tâm và mặt tựa. Đặt tên cố định cho mesh để giữ được kiểm thử khi sửa. Bảng là khoảng cách ngắn nhất từ tâm bóng B1 đến tam giác của chi tiết ở các thời điểm đã lấy mẫu, với R=20. Phần thiếu bằng 20 trừ khoảng cách. Sai số làm tròn 0,01 mm. Không dùng khoảng cách chiếu 2D thay cho đo 3D.

| t mô phỏng (s) | Mặt đo | Khoảng cách mm | Thiếu mm | Hành động |
|---|---|---:|---:|---|
| 0,24 | Sàn khung, khung.2 | 17,06 | 2,94 | Khoét mép theo bao cầu và cánh quét, thêm gân hai bên. Giữ dải cong R66 nối PET, nền lún 0/2 mm. |
| 1,52 | Miệng máng kho, kho.0 | 0,20 | 19,80 | Mở cửa bên nhận bóng từ thang, dẫn bằng lòng cong có đáy. Không để thành ngoài bít hướng đến. |
| 1,62 | Nắp cong trên, thu.2 | 0,13 | 19,87 | Dựng nắp theo bao chuyển động, hở danh nghĩa ≥2 sau dung sai ở mặt không tiếp xúc. |
| 1,66 | Vách gạt, thu.4 | 0,48 | 19,52 | Dời vách theo pháp tuyến của đường dẫn mới. Không quét vách qua đường tâm. |
| 1,68 | Dây tời, leo.21 | 16,66 | 3,34 | Tách cáp bằng gá dẫn, kiểm khi cột nâng và thu. |
| 1,88 | Cánh nâng động | 2,96 | 17,04 | Bóng đã vào U khi cánh kế tiếp đi qua. Dùng lược tách xen giữa hai má và thu hẹp vùng cánh bên kho. Quét đủ 512 mm trước khi chốt. |
| 2,44 | Chân đỡ trước, kho.22 | 17,20 | 2,80 | Dời chân ra ngoài tiết diện, tránh nhô lên qua đáy máng. |
| 2,52 | Thành bên S1 ở −19°, xả.0.1 | 10,76 | 9,24 | Làm đoạn cong hướng +Z trước khi đưa qua khớp, không cho bóng từ +X đi xuyên thành. |

Mốc 1,48 s trên nhánh nâng, carriedPaddleIndex trở thành null tại u=0,52 dù bóng còn phải đi lên. Không dùng tốc độ đai gán cho bóng đã nhả. Tính chuyển tiếp từ vị trí thật của cánh và mặt đỡ. Dùng lược đỡ chỉ khi đã kiểm vùng quét. Kiểm vòng quay dưới, răng, đai, dây, cả cánh sau. Mút rulo cho phép nén có chủ đích, các thanh cứng xuyên mút không được chạm bóng. Ở S1 gập +82° đường chờ còn cắt đáy máng, cần chặn ở vị trí tĩnh trước vùng quét rồi mới mở đường khi hạ xong.

## P0 • Sửa cách nhả bóng

1. Tại −19°, sau khi đủ 8, B1 ở X0 Y211,50 Z92,00. Ngay bước 7,16 s bị gán sang X0 Y190,31 Z155,15, nhảy 66,61 mm khi cả hai chốt đóng. Nếu gọi sớm nhất khi FEEDING được chấp nhận, thử một quả thấy bước nhảy 251,02 mm. Xóa phép gán thẳng vào localZ=61,5 trong ISOLATE_ONE. slotIndex=0 là thứ tự, chưa phải tiếp xúc với cửa.
2. Thêm cầu nối thật và trạng thái chờ ở đoạn cố định trước khớp. Hạ S1 tới góc yêu cầu, sai số mục tiêu ≤0,5° ổn định 0,15 s. Đóng trước rồi mở sau, dẫn một quả liên tục theo đường qua cầu, giữ quả sau bằng cơ cấu cách ly thực. Chỉ đóng sau khi đuôi quả đầu qua và quả sau ngoài vùng kẹp. Chỉ mở trước khi sau đã đóng. Nếu chưa đủ khoảng chèn chốt, thiết kế lại cam/điểm chặn. Không giả định servo tự xác nhận vị trí.
3. Hai chốt ở z local 36 và 87, dày 6. Với R20, tâm nằm trong khoảng 59…64 khi kẹp riêng một quả. Đếm khi đuôi qua z=180. Khóa góc S1 khi đang nạp/xả. Mất nguồn giữa chu kỳ phải có trạng thái khôi phục, không ép ngón qua bóng.
4. src/components/Viewport3D.tsx đang chặn cập nhật khi isSoftwareGl. Hạ tốc độ vẽ khi cần nhưng vẫn tích phân mô phỏng ở bước cố định. Nút Nạp thử 3 đang chạy nhanh 360 bước mà không đồng bộ lại pha đai ngoài. Cho Nạp 1/3/8 vào một hàng đợi, chỉ trừ khi nhận thành công. Đồng bộ Nạp, +1 bước, Xả, Dừng và Reset. Chặn xả trong lúc gập, chưa đủ bóng hoặc mất nguồn.

## Tiêu chí báo kết quả

- Không bỏ test gốc. Bổ sung kiểm thử lưới tam giác sau cập nhật matrixWorld. Quét bán kính 20 trên quỹ đạo, khoảng lấy mẫu ≤1 mm và dùng kiểm tra liên tục quanh vùng sát. Phân biệt mặt tiếp xúc, ép mút và vật cứng. Không cho bóng xuyên thành, nhảy trạng thái qua cửa hay được nâng không có điểm tựa. Báo sai số lưới và vị trí nhỏ nhất.
- Lặp mẻ 1/3/8, cố nạp quả 9, ra lệnh xả sớm, thử góc +82/−57,61/−48/−19/−6 và chuyển góc. Đối chiếu ID, số lượng, thời gian, khoảng cách, chốt. Thử 20/50/60 Hz, tải trang mới, dừng và mất nguồn. Trả video trước/sau, dữ liệu từng bước và lỗi chưa đóng. Không xác nhận thành công vật lý khi chưa thử máy.
- Chạy lại bằng cách chép probe.ts vào thư mục gốc bản sao đúng SHA đã cài ba thư viện three@0.188.0, tsx và esbuild. Dùng node --import tsx tests/v22.test.ts rồi node --import tsx probe.ts trong thư mục thử riêng. Probe tạo hits.json, replay.json. Kết quả tham chiếu trong trace.txt. Probe đọc thứ tự con của bản này, sau thay đổi phải đối chiếu đúng tên mesh. Đây là công cụ dò lỗi, không phải bằng chứng tất cả vùng khác đều an toàn.
