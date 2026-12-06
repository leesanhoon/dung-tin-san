// Rendering, input, scenes, audio. Game rules live in logic.js.
(function () {
  'use strict';
  var T = TILE, cv = document.getElementById('c'), ctx = cv.getContext('2d');
  var Q = new URLSearchParams(location.search);
  var MANUAL = Q.get('manual') === '1';
  var COL = { bg: '#1d2340', bg2: '#232a4d', tile: '#f3e6c8', tileEdge: '#d9c9a3', spike: '#ff6b5b',
    door: '#3fd1b5', doorDark: '#23917d', hero: '#ffd23f', heroDark: '#c99d12', ink: '#1d2340', text: '#f3e6c8', dim: 'rgba(243,230,200,.45)' };
  var FONT = "'Be Vietnam Pro', system-ui, sans-serif";
  var fontsReady = false;

  // ---------- save ----------
  var SAVE_KEY = 'dung-tin-san-v1';
  var save = { unlocked: 1, best: null };
  try { var sv = JSON.parse(localStorage.getItem(SAVE_KEY)); if (sv) save = Object.assign(save, sv); } catch (e) {}
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

  // ---------- audio ----------
  var AC = null, muted = false;
  function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); }
  function beep(f0, f1, dur, type, vol) {
    if (!AC || muted) return;
    var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol || 0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  var SFX = {
    jump: function () { beep(380, 720, 0.12, 'square', 0.05); },
    spring: function () { beep(300, 1200, 0.25, 'triangle', 0.09); },
    die: function () { beep(420, 60, 0.4, 'sawtooth', 0.09); },
    trap: function () { beep(160, 90, 0.15, 'square', 0.07); },
    thud: function () { beep(90, 40, 0.2, 'triangle', 0.12); },
    doorrun: function () { beep(900, 1500, 0.08, 'square', 0.05); setTimeout(function () { beep(1500, 900, 0.08, 'square', 0.05); }, 70); },
    win: function () { beep(520, 520, 0.08, 'square', 0.06); setTimeout(function () { beep(780, 780, 0.12, 'square', 0.06); }, 90); },
    flip: function () { beep(600, 200, 0.18, 'triangle', 0.07); },
    click: function () { beep(700, 700, 0.04, 'square', 0.04); }
  };

  // ---------- input ----------
  var keys = {}, pressed = {};
  var KMAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'j', ArrowUp: 'j', KeyW: 'j', KeyZ: 'j' };
  window.addEventListener('keydown', function (e) {
    audio();
    if (KMAP[e.code] || e.code === 'Space') e.preventDefault();
    if (!e.repeat) pressed[e.code] = true;
    keys[e.code] = true;
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { keys = {}; touchHeld = {}; if (scene === 'play') scene = 'pause'; });
  var touchHeld = {};
  function inputState() {
    var s = { l: false, r: false, j: false };
    for (var k in keys) if (keys[k] && KMAP[k]) s[KMAP[k]] = true;
    for (k in touchHeld) if (touchHeld[k]) s[k] = true;
    return s;
  }
  function took(code) { var v = pressed[code]; pressed[code] = false; return v; }

  // touch buttons
  var touchEl = document.getElementById('touch');
  var isTouch = ('ontouchstart' in window) || matchMedia('(pointer:coarse)').matches || Q.get('touch') === '1';
  if (isTouch) touchEl.classList.add('on');
  [['tl', 'l'], ['tr', 'r'], ['tj', 'j']].forEach(function (pair) {
    var el = document.getElementById(pair[0]);
    function on(e) { e.preventDefault(); audio(); touchHeld[pair[1]] = true; el.classList.add('down'); }
    function off(e) { e.preventDefault(); touchHeld[pair[1]] = false; el.classList.remove('down'); }
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
  });
  document.getElementById('tp').addEventListener('pointerdown', function (e) {
    e.preventDefault(); audio();
    if (scene === 'play') scene = 'pause'; else if (scene === 'pause') scene = 'play';
  });

  // canvas click regions
  var hits = [];
  function btn(x, y, w, h, label, fn, opt) {
    opt = opt || {};
    hits.push({ x: x, y: y, w: w, h: h, fn: fn });
    ctx.fillStyle = opt.bg || 'rgba(243,230,200,.12)';
    roundRect(x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = opt.edge || 'rgba(243,230,200,.5)'; ctx.lineWidth = 2; roundRect(x, y, w, h, 10); ctx.stroke();
    text(label, x + w / 2, y + h / 2 + 1, opt.size || 20, opt.color || COL.text, 'center', opt.weight || 800);
  }
  cv.addEventListener('pointerdown', function (e) {
    audio();
    var r = cv.getBoundingClientRect();
    var x = (e.clientX - r.left) / r.width * VW, y = (e.clientY - r.top) / r.height * VH;
    for (var i = hits.length - 1; i >= 0; i--) {
      var h = hits[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { SFX.click(); h.fn(); return; }
    }
  });

  // ---------- layout ----------
  var DPR = 1;
  var touchEls = ['tl', 'tr', 'tj'].map(function (id) { return document.getElementById(id); });
  function resize() {
    var vw = window.innerWidth, vh = window.innerHeight, wrap = document.getElementById('wrap');
    var availW = vw, availH = vh;
    wrap.style.alignItems = 'center';
    if (isTouch) {
      if (vw > vh) {
        // landscape: game in the middle, buttons in side gutters
        var gut = Math.min(150, Math.max(110, vw * 0.15));
        availW = vw - gut * 2;
        var bs = Math.min(64, (gut - 18) / 2 * 1.0 + 8), bsz = Math.min(gut - 24, 96);
        touchEls[0].style.cssText = 'left:8px;width:' + ((gut - 22) / 2) + 'px;height:' + bsz + 'px';
        touchEls[1].style.cssText = 'left:' + (14 + (gut - 22) / 2) + 'px;width:' + ((gut - 22) / 2) + 'px;height:' + bsz + 'px';
        touchEls[2].style.cssText = 'right:8px;width:' + (gut - 16) + 'px;height:' + (gut - 16) + 'px';
        void bs;
      } else {
        // portrait: game on top, buttons below
        availH = vh - 150;
        wrap.style.alignItems = 'flex-start'; wrap.style.paddingTop = '60px';
        touchEls.forEach(function (el) { el.style.cssText = ''; });
      }
    }
    var s = Math.min(availW / VW, availH / VH);
    cv.style.width = Math.floor(VW * s) + 'px'; cv.style.height = Math.floor(VH * s) + 'px';
    DPR = Math.min(2, (window.devicePixelRatio || 1) * s);
    cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
  }
  window.addEventListener('resize', resize); resize();

  // ---------- drawing helpers ----------
  function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function text(s, x, y, size, color, align, weight) {
    if (!fontsReady) return;
    ctx.font = (weight || 400) + ' ' + size + 'px ' + FONT;
    ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(String(s).normalize('NFC'), x, y);
  }
  function tileRect(x, y, w, h) {
    ctx.fillStyle = COL.tile; ctx.fillRect(x - 0.5, y - 0.5, w + 1, h + 1);
    if (y + h < VH - 1) { ctx.fillStyle = COL.tileEdge; ctx.fillRect(x, y + h - 4, w, 4); }
  }
  function spikes(x, y, w, frac) {
    if (frac <= 0) return;
    var n = Math.max(1, Math.round(w / T)), h = 17 * frac;
    ctx.fillStyle = COL.spike;
    for (var i = 0; i < n; i++) {
      var bx = x + i * T;
      ctx.beginPath(); ctx.moveTo(bx + 3, y + T); ctx.lineTo(bx + 9, y + T - h); ctx.lineTo(bx + 15, y + T);
      ctx.lineTo(bx + 21, y + T - h); ctx.lineTo(bx + 27, y + T); ctx.closePath(); ctx.fill();
    }
  }
  function door(d, t) {
    ctx.fillStyle = COL.doorDark; ctx.fillRect(d.x + 2, d.y, d.w - 4, d.h);
    ctx.fillStyle = COL.door; ctx.fillRect(d.x + 5, d.y + 4, d.w - 10, d.h - 4);
    ctx.fillStyle = COL.ink; ctx.fillRect(d.x + d.w - 12, d.y + d.h / 2, 3, 3);
    void t;
  }
  function hero(p, lv) {
    var squash = p.onGround ? 0 : Math.max(-3, Math.min(3, p.vy * 0.4));
    var w = p.w - squash, h = p.h + squash, x = p.x + (p.w - w) / 2, y = p.y + p.h - h;
    ctx.fillStyle = COL.heroDark; ctx.fillRect(x, y + h - 4, w, 4);
    ctx.fillStyle = COL.hero; ctx.fillRect(x, y, w, h - 4);
    var ex = x + w / 2 + p.face * 3, ey = y + 8;
    ctx.fillStyle = COL.ink;
    if (lv.invert) { ctx.fillRect(ex - 6, ey, 4, 2); ctx.fillRect(ex + 2, ey, 4, 2); }
    else { ctx.fillRect(ex - 5, ey - 1, 3, 4); ctx.fillRect(ex + 2, ey - 1, 3, 4); }
  }

  // ---------- game state ----------
  var scene = 'title', sim = null, parts = [], shake = 0, flipFlash = 0, taunt = '', endT = 0, menuSel = 0;
  var TAUNTS = {
    fall: ['Sàn đâu rồi nhỉ?', 'Ai bảo tin sàn.', 'Rơi tự do, điểm 10.'],
    spike: ['Gai mọc nhanh ghê.', 'Chỗ đó trống mà...', 'Ui da.'],
    crush: ['Bẹp.', 'Nhìn lên trời chút đi.', 'Trần nhà không thân thiện.'],
    fake: ['Cửa giả đó.', 'Lối ra ↓ ... xuống mồ.', 'Đừng tin biển báo.'],
    skip: ['Bỏ qua cái gì mà bỏ qua.', 'Không có đường tắt đâu.', 'Nút đó để trang trí.']
  };
  function startRun(idx) {
    sim = new Sim(LEVELS, tune); sim.load(idx); sim.startIdx = idx;
    parts = []; scene = 'play'; endT = 0;
  }
  function particles(x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 5;
      parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 40 + Math.random() * 20, c: color, sz: 3 + Math.random() * 4 });
    }
  }

  function handleEvents() {
    var evs = sim.lv.events;
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i];
      if (SFX[e.type]) SFX[e.type]();
      if (e.type === 'die') {
        particles(e.x, e.y, COL.hero, 22); shake = 10;
        var list = TAUNTS[e.reason] || TAUNTS.spike;
        taunt = list[(Math.random() * list.length) | 0];
      }
      if (e.type === 'flip') flipFlash = 50;
      if (e.type === 'thud') shake = 6;
      if (e.type === 'win') {
        particles(sim.lv.p.x + 10, sim.lv.p.y + 12, COL.door, 14);
        var next = sim.levelIdx + 2;
        if (next > save.unlocked) { save.unlocked = Math.min(LEVELS.length, next); persist(); }
      }
    }
  }

  function update() {
    if (scene === 'title') {
      if (took('ArrowRight') || took('KeyD')) menuSel = Math.min(save.unlocked - 1, menuSel + 1);
      if (took('ArrowLeft') || took('KeyA')) menuSel = Math.max(0, menuSel - 1);
      if (took('ArrowDown') || took('KeyS')) menuSel = Math.min(save.unlocked - 1, menuSel + 5);
      if (took('ArrowUp') || took('KeyW')) menuSel = Math.max(0, menuSel - 5);
      if (took('Enter') || took('Space')) startRun(menuSel);
      return;
    }
    if (scene === 'pause') {
      if (took('Escape') || took('KeyP')) scene = 'play';
      if (took('KeyR')) { sim.load(sim.levelIdx); scene = 'play'; }
      if (took('KeyQ')) scene = 'title';
      return;
    }
    if (scene === 'end') {
      endT++;
      if (endT > 200 && (took('Enter') || took('KeyR'))) scene = 'title';
      return;
    }
    if (scene !== 'play') return;
    if (took('Escape') || took('KeyP')) { scene = 'pause'; return; }
    if (took('KeyM')) muted = !muted;
    if (took('KeyR') && sim.lv.status === 'play') { sim.die('fall'); taunt = 'Làm lại từ đầu nào.'; }
    sim.step(inputState());
    handleEvents();
    if (sim.finished) {
      scene = 'end'; endT = 0;
      if (sim.startIdx === 0) {
        var sec = sim.frames / 60;
        if (!save.best || sim.deaths < save.best.deaths) { save.best = { deaths: sim.deaths, sec: Math.round(sec) }; persist(); }
      }
    }
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.3; p.life--;
      if (p.life <= 0) parts.splice(i, 1);
    }
    if (shake > 0) shake *= 0.85;
    if (shake < 0.3) shake = 0;
    if (flipFlash > 0) flipFlash--;
  }

  // ---------- render ----------
  function drawBg() {
    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = COL.bg2;
    for (var i = 0; i < 9; i++) ctx.fillRect(((i * 137) % 960), 40 + ((i * 71) % 300), 3, 3);
  }
  function drawLevel() {
    var lv = sim.lv, m = lv.map, x, y;
    (lv.def.hints || []).forEach(function (h) { text(h.text, h.x * T, h.y * T, 20, COL.dim, 'left', 400); });
    for (y = 0; y < m.length; y++) for (x = 0; x < m[y].length; x++) {
      var c = m[y][x], px = x * T, py = y * T;
      if (c === '#' || c === 'F') {
        ctx.fillStyle = COL.tile; ctx.fillRect(px - 0.5, py - 0.5, T + 1, T + 1);
        var below = y + 1 < m.length ? m[y + 1][x] : '#';
        if (below !== '#' && below !== 'F') { ctx.fillStyle = COL.tileEdge; ctx.fillRect(px, py + T - 4, T, 4); }
      }
      else if (c === 'I' && lv.revealed[x + ',' + y]) {
        ctx.strokeStyle = COL.tile; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.strokeRect(px + 1, py + 1, T - 2, T - 2); ctx.setLineDash([]);
      } else if (c === '^') spikes(px, py, T, 1);
      else if (c === 'S') {
        ctx.fillStyle = COL.door; ctx.fillRect(px + 3, py + T - 8, T - 6, 8);
        ctx.fillStyle = COL.doorDark; ctx.fillRect(px + 8, py + T - 14, T - 16, 6);
      }
    }
    for (var i = 0; i < lv.traps.length; i++) {
      var t = lv.traps[i];
      if (t.kind === 'block') tileRect(t.x, t.y, t.w, t.h);
      else spikes(t.x, t.y, t.w, t.frac);
    }
    lv.doors.forEach(function (d) { door(d, lv.t); });
  }
  function drawHud() {
    var lv = sim.lv;
    text('Màn ' + (sim.levelIdx + 1) + ' · ' + lv.def.name, 18, 22, 18, COL.text, 'left', 800);
    text('Chết: ' + sim.deaths, VW - 18, 22, 18, COL.text, 'right', 800);
    if (!isTouch) text('Esc: tạm dừng · R: chơi lại', VW - 18, 46, 13, COL.dim, 'right', 400);
    if (lv.def.skip && lv.status === 'play') {
      btn(VW - 168, 60, 150, 38, 'Bỏ qua màn ⏭', function () { if (sim.lv.status === 'play') sim.skip(); handleEvents(); }, { size: 16 });
    }
    if (flipFlash > 0 && (flipFlash >> 3) % 2 === 0) text('Ủa?', lv.p.x + 10, lv.p.y - 18, 18, COL.hero, 'center', 800);
  }
  function drawPlay() {
    ctx.save();
    if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawBg(); drawLevel();
    var lv = sim.lv;
    if (lv.status === 'play' || lv.status === 'won') hero(lv.p, lv);
    parts.forEach(function (p) { ctx.globalAlpha = Math.min(1, p.life / 20); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.sz, p.sz); });
    ctx.globalAlpha = 1;
    ctx.restore();
    drawHud();
    if (lv.status === 'dead') {
      ctx.fillStyle = 'rgba(18,22,43,.35)'; ctx.fillRect(0, VH / 2 - 40, VW, 80);
      text(taunt, VW / 2, VH / 2, 30, COL.text, 'center', 800);
    }
  }
  function drawTitle() {
    drawBg();
    ctx.fillStyle = COL.tile; ctx.fillRect(0, 480, VW, 60);
    spikes(600, 450, 90, 1);
    text('ĐỪNG TIN SÀN', VW / 2, 110, 76, COL.text, 'center', 800);
    text('10 màn. Vô số cái bẫy. Chết là chơi lại ngay.', VW / 2, 170, 20, COL.dim, 'center', 400);
    for (var i = 0; i < LEVELS.length; i++) {
      (function (i) {
        var col = i % 5, row = (i / 5) | 0, x = VW / 2 - 290 + col * 120, y = 215 + row * 92;
        var open = i < save.unlocked;
        if (open) {
          btn(x, y, 100, 72, String(i + 1), function () { menuSel = i; startRun(i); },
            { size: 30, bg: i === menuSel ? 'rgba(255,210,63,.3)' : 'rgba(243,230,200,.1)', edge: i === menuSel ? COL.hero : 'rgba(243,230,200,.5)' });
        } else {
          ctx.fillStyle = 'rgba(243,230,200,.05)'; roundRect(x, y, 100, 72, 10); ctx.fill();
          text('🔒︎', x + 50, y + 37, 22, COL.dim, 'center', 400);
        }
      })(i);
    }
    var hint = isTouch ? 'Chạm vào số màn để chơi' : 'Mũi tên chọn màn · Enter để chơi · ←/→ đi · Space nhảy';
    text(hint, VW / 2, 420, 16, COL.dim, 'center', 400);
    if (save.best) text('Kỷ lục cả 10 màn: ' + save.best.deaths + ' lần chết', VW / 2, 446, 16, COL.hero, 'center', 800);
    hero({ x: 140, y: 456, w: 20, h: 24, face: 1, onGround: true, vy: 0 }, { invert: false });
  }
  function drawPause() {
    drawPlay();
    hits = [];
    ctx.fillStyle = 'rgba(18,22,43,.75)'; ctx.fillRect(0, 0, VW, VH);
    text('Tạm dừng', VW / 2, 150, 48, COL.text, 'center', 800);
    btn(VW / 2 - 130, 220, 260, 54, 'Tiếp tục (Esc)', function () { scene = 'play'; });
    btn(VW / 2 - 130, 290, 260, 54, 'Chơi lại màn (R)', function () { sim.load(sim.levelIdx); scene = 'play'; });
    btn(VW / 2 - 130, 360, 260, 54, 'Về menu (Q)', function () { scene = 'title'; });
    text(muted ? 'Âm thanh: tắt (M)' : 'Âm thanh: bật (M)', VW / 2, 450, 16, COL.dim, 'center', 400);
  }
  function drawEnd() {
    drawBg();
    ctx.fillStyle = COL.tile; ctx.fillRect(0, 480, VW, 60);
    var t = endT;
    if (t < 170) {
      text('Đang tải màn 11...', VW / 2, 220, 34, COL.text, 'center', 800);
      var pct = Math.min(0.99, t / 120);
      ctx.strokeStyle = COL.text; ctx.lineWidth = 3; ctx.strokeRect(VW / 2 - 200, 260, 400, 28);
      ctx.fillStyle = COL.hero; ctx.fillRect(VW / 2 - 196, 264, 392 * pct, 20);
      text(Math.floor(pct * 100) + '%', VW / 2, 310, 18, COL.dim, 'center', 400);
    } else {
      text('Đùa đấy. Hết rồi!', VW / 2, 140, 56, COL.hero, 'center', 800);
      text('Bạn đã sống sót qua ' + (LEVELS.length - sim.startIdx) + ' màn.', VW / 2, 210, 22, COL.text, 'center', 400);
      text('Số lần chết: ' + sim.deaths, VW / 2, 260, 34, COL.text, 'center', 800);
      var sec = Math.round(sim.frames / 60);
      text('Thời gian: ' + Math.floor(sec / 60) + ' phút ' + (sec % 60) + ' giây', VW / 2, 305, 20, COL.dim, 'center', 400);
      var worst = 0, wi = 0;
      sim.levelDeaths.forEach(function (d, i) { if (d > worst) { worst = d; wi = i; } });
      if (worst) text('Màn ác nhất: Màn ' + (wi + 1) + ' (' + worst + ' lần)', VW / 2, 340, 18, COL.dim, 'center', 400);
      if (t > 200) btn(VW / 2 - 120, 380, 240, 54, 'Về menu (Enter)', function () { scene = 'title'; });
    }
    hero({ x: VW / 2 - 10, y: 456, w: 20, h: 24, face: 1, onGround: true, vy: 0 }, { invert: false });
  }
  function render() {
    hits = [];
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (scene === 'title') drawTitle();
    else if (scene === 'play') drawPlay();
    else if (scene === 'pause') drawPause();
    else if (scene === 'end') drawEnd();
  }

  // ---------- loop ----------
  var acc = 0, last = performance.now();
  function frame(now) {
    acc += Math.min(100, now - last); last = now;
    while (acc >= 1000 / 60) { update(); acc -= 1000 / 60; }
    render();
    requestAnimationFrame(frame);
  }

  Promise.all([
    document.fonts.load('400 20px "Be Vietnam Pro"', 'ăâđêôơư Ự'),
    document.fonts.load('800 20px "Be Vietnam Pro"', 'ăâđêôơư Ự')
  ]).then(function () { fontsReady = true; }, function () { fontsReady = true; });
  setTimeout(function () { fontsReady = true; }, 2500);

  var qs = Q.get('scene'), ql = Q.get('level');
  if (qs === 'play') startRun(ql ? Math.max(0, Math.min(LEVELS.length - 1, +ql - 1)) : 0);

  // automation hook
  var held = {};
  window.game = {
    get scene() { return scene; }, set scene(v) { scene = v; },
    get sim() { return sim; },
    get state() { return sim && sim.lv; },
    start: startRun,
    press: function (code) { pressed[code] = true; },
    hold: function (code, on) { keys[code] = !!on; held[code] = !!on; },
    step: function (n, draw) { for (var i = 0; i < (n || 1); i++) update(); if (draw !== false) render(); },
    render: render, save: save, fontsReady: function () { return fontsReady; }
  };
  if (!MANUAL) requestAnimationFrame(frame); else render();
})();
