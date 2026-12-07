# Trust Issues

Game nhảy 2D chơi trên trình duyệt, gồm 10 màn toàn bẫy ẩn: sàn sụp, gai trồi, cửa bỏ chạy, phím bị đảo, cửa giả, gạch giả. Chết là chơi lại ngay.

**Chơi:** https://trustissues.tanninh.id.vn

![title](game/evidence/title.png)

## Điều khiển
- Máy tính: ←/→ hoặc A/D để đi, Space/↑/W để nhảy (giữ lâu nhảy cao hơn), R chơi lại, Esc tạm dừng, M tắt tiếng.
- Điện thoại: nút ◀ ▶ và ▲ trên màn hình (xoay ngang để chơi thoải mái hơn).

## Cấu trúc
- `game/`: toàn bộ game tĩnh (HTML + JS thuần, không cần build). Thư mục này được deploy lên GitHub Pages.
  - `logic.js`: vật lý, bẫy, va chạm (không dùng DOM, chạy được trong node).
  - `levels.js`: dữ liệu 10 màn.
  - `config.js`: các thông số tinh chỉnh (trọng lực, tốc độ...).
  - `main.js`: vẽ, điều khiển, âm thanh, menu.
- `tools/solve.js`: bộ giải tự động, chứng minh từng màn qua được bằng thao tác thật (`node tools/solve.js all`).
- `tools/test.js`: test hồi quy (lỗi giật khi đảo phím + mọi màn đều qua được).
- `tools/difficulty.js`: đo độ khó bằng cách chạy lời giải với sai lệch thời gian kiểu người thật.
- `tools/browser-playtest.js`: chạy lời giải trong Chromium headless và chụp ảnh.
- `game/gfx.js`: toàn bộ đồ hoạ vẽ bằng code (nền trời đêm nhiều lớp, gạch đá có cỏ, cổng phát sáng, nhân vật có khăn bay).
- `design/game-brief.md`: thiết kế.

## Chạy local
```
python3 -m http.server 8765 --directory game
```

Lấy cảm hứng từ dòng game platformer "troll" (như Level Devil). Toàn bộ code, hình ảnh và màn chơi là bản tự làm.
