# Trust Issues — game brief

## Pitch
Game nhảy vượt chướng ngại 2D, mỗi màn vừa một màn hình, nhìn thì dễ nhưng đầy bẫy ẩn: sàn sụp, gai trồi, cửa ra bỏ chạy, phím bị đảo, nút "bỏ qua màn" là bẫy. Chết là hồi sinh ngay, có đếm số lần chết. Người chơi thắng bằng trí nhớ và sự nghi ngờ.

## Điều khiển
- Máy tính: ←/→ hoặc A/D để đi, Space/↑/W để nhảy (giữ lâu nhảy cao hơn), R chơi lại màn, Esc/P tạm dừng, M tắt tiếng.
- Điện thoại: nút ◀ ▶ bên trái, nút nhảy bên phải (hiện khi máy có màn cảm ứng).

## Hình ảnh và âm thanh
- Khối màu phẳng, tối giản: nền xanh đêm, gạch màu kem, gai đỏ san hô, nhân vật khối vàng có mắt, cửa xanh ngọc. Mọi hình vẽ bằng code, không dùng ảnh ngoài.
- Chữ tiếng Việt dùng font Be Vietnam Pro tự host.
- Tiếng bíp WebAudio: nhảy, chết, bẫy kích hoạt, cửa chạy.

## Phút đầu tiên
Màn 1 là sàn phẳng, chữ "Dễ thôi mà" và cửa ở cuối. Đi tới giữa thì một đoạn sàn sụp, người chơi chết lần đầu và hiểu luật chơi: không tin cái gì hết.

## Đường cong độ khó (10 màn)
1. Sàn sụp (1 bẫy).
2. Cửa chạy trốn 2 lần.
3. Gai núp ngay chỗ tiếp đất + khối trần rơi.
4. Lò xo + "chỗ nghỉ chân" sụp sau nửa giây.
5. Phím trái/phải bị đảo giữa màn, rồi trả lại đúng lúc gai.
6. Hai cửa, cửa gần là cửa giả.
7. Nút "Bỏ qua màn" giết người chơi; bậc thang có bậc chạy mất.
8. Gạch giả (đi xuyên) và gạch tàng hình.
9. Trần sập dần, phải chạy hết hành lang.
10. Tổng hợp: sàn sụp, đảo phím, gai núp, cửa chạy, khối rơi.
Kết thúc: màn hình thắng có "đang tải màn 11..." rồi "Đùa đấy".

## Tính năng
- Bước thời gian cố định 1/60, nhảy có coyote time và bộ đệm nhảy.
- Lưu màn đã mở khoá trong localStorage, đếm tổng số lần chết và thời gian.
- Hook `window.game` để test tự động; `?manual=1`, `?scene=`, `?level=`.

## Ngoài phạm vi (v1)
Trình sửa màn, bảng xếp hạng online, nhạc nền, nhiều nhân vật.

## Avoid
Chỉ mượn *cảm giác* của dòng game troll-platformer (như Level Devil). Không chép tên, nhân vật, màu sắc đặc trưng hay bố cục màn của game đó.
