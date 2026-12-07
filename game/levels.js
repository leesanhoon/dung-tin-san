// Level data. Grid 32x18 tiles of 30px (960x540).
// Legend: '#' solid, '^' spike, 'S' spring, 'F' fake (looks solid, is not),
// 'I' invisible solid (revealed on touch), a-z = trap group tiles (see traps).
(function (root) {
  var W = 32, H = 18;
  function grid() {
    var g = [];
    for (var y = 0; y < H; y++) { g.push([]); for (var x = 0; x < W; x++) g[y].push('.'); }
    return {
      g: g,
      fill: function (x0, y0, x1, y1, ch) {
        for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) g[y][x] = ch;
        return this;
      },
      rows: function () { return g.map(function (r) { return r.join(''); }); }
    };
  }

  var L = [];

  // 1 — floor collapses (three times, and the safe spot is not safe)
  (function () {
    var b = grid().fill(0, 15, 31, 17, '#').fill(11, 15, 14, 17, 'a').fill(19, 14, 19, 14, 'c')
      .fill(22, 15, 23, 17, 'b').fill(26, 15, 27, 17, 'd');
    L.push({
      name: 'Dễ thôi mà', map: b.rows(), start: [2, 14],
      doors: [{ x: 29, y: 13 }],
      traps: [
        { g: 'a', kind: 'block', act: 'fall', trig: { x: [11, 14] } },
        { g: 'c', kind: 'spike', act: 'rise', trig: { x: [18, 18], ground: true } },
        { g: 'b', kind: 'block', act: 'fall', trig: { x: [21, 23] } },
        { g: 'd', kind: 'block', act: 'fall', trig: { x: [26, 27] }, delay: 4 }
      ],
      hints: [{ text: 'Màn 1: đi thẳng tới cửa là xong.', x: 3, y: 9 }]
    });
  })();

  // 2 — the door runs away, three times, then comes home
  (function () {
    var b = grid().fill(0, 15, 31, 17, '#').fill(9, 13, 10, 14, '#').fill(13, 11, 18, 11, '#')
      .fill(24, 14, 24, 14, 'a');
    L.push({
      name: 'Cửa ơi đứng yên', map: b.rows(), start: [2, 14],
      doors: [{ x: 28, y: 13, trigDist: 95, path: [[4, 13], [16, 9], [28, 13]] }],
      traps: [
        { g: 'a', kind: 'spike', act: 'rise', trig: { x: [23, 23], ground: true } }
      ],
      hints: [{ text: 'Cửa ngay đó. Chạy lại đi.', x: 19, y: 7 }]
    });
  })();

  // 3 — hidden spikes where you land + two falling ceiling blocks
  (function () {
    var b = grid().fill(0, 15, 31, 17, '#').fill(10, 14, 12, 14, '^')
      .fill(15, 14, 16, 14, 'a').fill(21, 4, 22, 4, 'b').fill(25, 2, 25, 2, 'c').fill(27, 14, 27, 14, 'd');
    L.push({
      name: 'Đất lành', map: b.rows(), start: [2, 14],
      doors: [{ x: 29, y: 13 }],
      traps: [
        { g: 'a', kind: 'spike', act: 'rise', trig: { x: [14, 16] } },
        { g: 'b', kind: 'block', act: 'fall', kill: true, land: true, trig: { x: [19, 19] } },
        { g: 'c', kind: 'block', act: 'fall', kill: true, land: true, trig: { x: [24, 24] } },
        { g: 'd', kind: 'spike', act: 'rise', trig: { x: [26, 26], air: true } }
      ],
      hints: [{ text: 'Nhảy qua gai rồi nghỉ chút cho khỏe.', x: 3, y: 9 }]
    });
  })();

  // 4 — spring + both resting platforms collapse
  (function () {
    var b = grid().fill(0, 15, 31, 17, '#').fill(8, 14, 23, 14, '^')
      .fill(6, 14, 6, 14, 'S').fill(10, 9, 13, 9, 'a').fill(17, 10, 20, 10, 'b');
    L.push({
      name: 'Chỗ nghỉ chân', map: b.rows(), start: [2, 14],
      doors: [{ x: 28, y: 13 }],
      traps: [
        { g: 'a', kind: 'block', act: 'fall', trig: { stand: true }, delay: 16 },
        { g: 'b', kind: 'block', act: 'fall', trig: { stand: true }, delay: 16 }
      ],
      hints: [{ text: 'Bục chắc lắm, đứng nghỉ thoải mái.', x: 9, y: 6 }]
    });
  })();

  // 5 — controls flip, flip back, flip again
  (function () {
    var b = grid().fill(0, 15, 31, 17, '#').fill(7, 14, 7, 14, '^').fill(13, 14, 13, 14, '^')
      .fill(16, 14, 16, 14, '^').fill(20, 14, 20, 14, '^').fill(23, 14, 23, 14, '^').fill(27, 14, 27, 14, '^');
    L.push({
      name: 'Bên nào là phải?', map: b.rows(), start: [2, 14],
      doors: [{ x: 29, y: 13 }],
      traps: [],
      zones: [{ at: 10, invert: true }, { at: 18, invert: false }, { at: 25, invert: true }],
      hints: [{ text: 'Trái là trái, phải là phải. Chắc vậy.', x: 3, y: 9 }]
    });
  })();

  // 6 — fake door + popping spike on the stairs + rock at the top
  (function () {
    var b = grid().fill(0, 15, 31, 17, '#').fill(18, 13, 19, 14, '#').fill(21, 11, 22, 14, '#')
      .fill(24, 9, 31, 14, '#').fill(21, 10, 22, 10, 'a').fill(26, 1, 26, 1, 'b').fill(14, 14, 14, 14, 'c');
    L.push({
      name: 'Hai cánh cửa', map: b.rows(), start: [2, 14],
      doors: [{ x: 11, y: 13, fake: true }, { x: 28, y: 7 }],
      traps: [
        { g: 'c', kind: 'spike', act: 'rise', trig: { x: [13, 13], ground: true } },
        { g: 'a', kind: 'spike', act: 'rise', pop: 60, trig: { x: [20, 20] } },
        { g: 'b', kind: 'block', act: 'fall', kill: true, land: true, trig: { x: [25, 25] } }
      ],
      hints: [{ text: 'LỐI RA ↓', x: 10, y: 11 }, { text: 'Cửa gần nhất là cửa thật.', x: 2, y: 6 }]
    });
  })();

  // 7 — skip button kills, stepping stones run and drop
  (function () {
    var b = grid().fill(0, 15, 31, 17, '#').fill(9, 14, 24, 14, '^')
      .fill(10, 13, 11, 13, '#').fill(14, 13, 15, 13, 'a').fill(19, 13, 20, 13, 'b');
    L.push({
      name: 'Bỏ qua đi', map: b.rows(), start: [2, 14], skip: true,
      doors: [{ x: 28, y: 13 }],
      traps: [
        { g: 'a', kind: 'block', act: 'move', dx: 2, dy: 0, speed: 3, trig: { x: [12, 13] } },
        { g: 'b', kind: 'block', act: 'fall', trig: { stand: true }, delay: 10 }
      ],
      hints: [{ text: 'Khó quá? Bấm "Bỏ qua màn" ở góc phải.', x: 2, y: 7 }]
    });
  })();

  // 8 — fake bricks, invisible bricks, a brick that drops
  (function () {
    var b = grid().fill(0, 15, 31, 17, '#').fill(6, 14, 25, 14, '^').fill(0, 13, 5, 14, '#')
      .fill(8, 13, 9, 13, '#').fill(12, 11, 13, 11, 'F').fill(12, 13, 13, 13, 'I')
      .fill(16, 13, 17, 13, 'a').fill(19, 13, 20, 13, 'F').fill(22, 12, 23, 12, '#')
      .fill(26, 13, 31, 14, '#');
    L.push({
      name: 'Gạch nào thật?', map: b.rows(), start: [2, 12],
      doors: [{ x: 29, y: 11 }],
      traps: [
        { g: 'a', kind: 'block', act: 'fall', trig: { stand: true }, delay: 16 }
      ],
      hints: [{ text: 'Cứ theo bậc mà lên.', x: 2, y: 7 }]
    });
  })();

  // 9 — ceiling comes down, the floor bites back
  (function () {
    var b = grid().fill(0, 15, 31, 17, '#').fill(0, 0, 31, 6, 'a')
      .fill(9, 14, 9, 14, '^').fill(15, 14, 15, 14, '^').fill(21, 14, 21, 14, '^')
      .fill(18, 14, 18, 14, 'b').fill(26, 14, 26, 14, 'c');
    L.push({
      name: 'Trần nhà thấp dần', map: b.rows(), start: [1, 14],
      doors: [{ x: 30, y: 13 }],
      traps: [
        { g: 'a', kind: 'block', act: 'move', dx: 0, dy: 9, speedKey: 'ceilSpeed', speed: 0.7, kill: true, trig: { x: [3, 31] } },
        { g: 'b', kind: 'spike', act: 'rise', trig: { x: [17, 17], ground: true } },
        { g: 'c', kind: 'spike', act: 'rise', trig: { x: [25, 25], ground: true } }
      ],
      hints: [{ text: 'Thong thả thôi, không ai đuổi đâu.', x: 3, y: 11 }]
    });
  })();

  // 10 — everything, plus a spike strip that slides at you
  (function () {
    var b = grid().fill(0, 15, 31, 17, '#').fill(6, 15, 8, 17, 'a').fill(13, 14, 13, 14, '^')
      .fill(18, 14, 18, 14, 'b').fill(22, 3, 22, 3, 'c').fill(26, 13, 29, 13, '#').fill(24, 14, 25, 14, 'e');
    L.push({
      name: 'Tổng ôn', map: b.rows(), start: [2, 14], skip: true,
      doors: [{ x: 30, y: 13, trigDist: 90, path: [[27, 11]] }],
      traps: [
        { g: 'a', kind: 'block', act: 'fall', trig: { x: [6, 8] } },
        { g: 'b', kind: 'spike', act: 'rise', trig: { x: [17, 18] } },
        { g: 'c', kind: 'block', act: 'fall', kill: true, land: true, trig: { x: [21, 21] } },
        { g: 'e', kind: 'spike', act: 'move', visible: true, dx: -5, speed: 2.2, trig: { x: [20, 20] } }
      ],
      zones: [{ at: 11, invert: true }, { at: 16, invert: false }, { at: 23, invert: true }],
      hints: [{ text: 'Màn cuối. Bạn biết hết rồi mà.', x: 3, y: 9 }]
    });
  })();

  root.LEVELS = L;
  root.GRID_W = W; root.GRID_H = H;
})(typeof window !== 'undefined' ? window : globalThis);
