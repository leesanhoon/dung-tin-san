// Rendering, input, scenes, audio, juice. Game rules live in logic.js; painters in gfx.js.
(function () {
  'use strict';
  var T = TILE, cv = document.getElementById('c'), ctx = cv.getContext('2d');
  var Q = new URLSearchParams(location.search);
  var MANUAL = Q.get('manual') === '1';
  var P = GFX.P;
  var FONT = "'Be Vietnam Pro', system-ui, sans-serif";
  var GAME_NAME = 'TRUST ISSUES';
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

  var touchEl = document.getElementById('touch');
  var isTouch = ('ontouchstart' in window) || matchMedia('(pointer:coarse)').matches || Q.get('touch') === '1';
  if (isTouch) touchEl.classList.add('on');
  // Touch: two big zones. Left zone = move (finger x decides left/right, slide to switch
  // without lifting). Right zone = jump. Multi-touch: one finger moves while another jumps.
  var zl = document.getElementById('zl'), zj = document.getElementById('zj');
  var vis = { l: document.getElementById('tl'), r: document.getElementById('tr'), j: document.getElementById('tj') };
  var ptrs = {}, splitX = 0;
  function syncTouch() {
    var s = { l: false, r: false, j: false };
    for (var id in ptrs) s[ptrs[id]] = true;
    ['l', 'r', 'j'].forEach(function (k) {
      if (s[k] && !touchHeld[k] && navigator.vibrate) { try { navigator.vibrate(8); } catch (e) {} }
      touchHeld[k] = s[k]; vis[k].classList.toggle('down', s[k]);
    });
  }
  function moveDir(e) { return e.clientX < splitX ? 'l' : 'r'; }
  function bindZone(el, pick) {
    el.addEventListener('pointerdown', function (e) {
      e.preventDefault(); audio();
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
      ptrs[e.pointerId] = pick(e); syncTouch();
    });
    el.addEventListener('pointermove', function (e) {
      if (ptrs[e.pointerId] == null) return;
      e.preventDefault(); var d = pick(e);
      if (d !== ptrs[e.pointerId]) { ptrs[e.pointerId] = d; syncTouch(); }
    });
    function up(e) { if (ptrs[e.pointerId] != null) { delete ptrs[e.pointerId]; syncTouch(); } }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  }
  bindZone(zl, moveDir);
  bindZone(zj, function () { return 'j'; });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.getElementById('tp').addEventListener('pointerdown', function (e) {
    e.preventDefault(); audio();
    if (scene === 'play') scene = 'pause'; else if (scene === 'pause') scene = 'play';
  });

  // canvas click regions
  var hits = [];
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
  var DPR = 1, cache = {};
  function px(el, x, y, w, h) { el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px'; }
  function layoutTouch(vw, vh) {
    // returns the rect available to the game canvas
    var rot = document.getElementById('rot');
    if (vw > vh) {
      // landscape: controls live in side gutters (never cover the level), drawn as tall pads.
      // The invisible touch zones are far bigger than the drawings and also reach over the
      // game area, so a thumb that drifts still hits.
      var gut = Math.max(140, Math.min(210, vw * 0.18)), pad = 10, gap = 8;
      var bw = (gut - pad - gap - 6) / 2, bh = Math.min(vh * 0.46, 190);
      var zTop = vh * 0.3, zH = vh - zTop; // stay below the in-game 'skip' button
      px(zl, 0, zTop, vw * 0.42, zH);
      px(zj, vw * 0.62, zTop, vw * 0.38, zH);
      var by = vh - pad - bh - zTop;
      px(vis.l, pad, by, bw, bh); px(vis.r, pad + bw + gap, by, bw, bh);
      var jd = Math.min(gut - 2 * pad + 4, bh); px(vis.j, vw * 0.38 - pad - jd, vh - pad - jd - zTop - (bh - jd) / 2, jd, jd);
      splitX = pad + bw + gap / 2;
      return { w: vw - 2 * gut, h: vh, top: 0 };
    }
    // portrait: game on top, big control pad below
    var top = 52, gameH = Math.min(vh * 0.42, (vw - 8) * VH / VW);
    var padTop = top + gameH + 16, areaH = vh - padTop - 10;
    var bp = Math.max(84, Math.min(140, Math.min(areaH * 0.62, vw * 0.27))), gp = bp * 0.12, p2 = 16;
    var by = Math.max(padTop + 40, vh - bp - Math.max(48, areaH * 0.14)); // low, where thumbs rest
    px(zl, 0, padTop, vw * 0.62, vh - padTop);
    px(zj, vw * 0.62, padTop, vw * 0.38, vh - padTop);
    px(vis.l, p2, by - padTop, bp, bp); px(vis.r, p2 + bp + gp, by - padTop, bp, bp);
    var jp = bp * 1.15; px(vis.j, vw * 0.38 - p2 - jp, by - padTop - (jp - bp) / 2, jp, jp);
    splitX = p2 + bp + gp / 2;
    rot.style.top = (padTop - 4) + 'px';
    return { w: vw - 8, h: gameH, top: top };
  }
  function resize() {
    var vw = window.innerWidth, vh = window.innerHeight, wrap = document.getElementById('wrap');
    var availW = vw, availH = vh;
    wrap.style.alignItems = 'center'; wrap.style.paddingTop = '0';
    if (isTouch) {
      var r = layoutTouch(vw, vh);
      availW = r.w; availH = r.h;
      if (r.top) { wrap.style.alignItems = 'flex-start'; wrap.style.paddingTop = r.top + 'px'; }
    }
    var s = Math.min(availW / VW, availH / VH);
    cv.style.width = Math.floor(VW * s) + 'px'; cv.style.height = Math.floor(VH * s) + 'px';
    DPR = Math.min(2, (window.devicePixelRatio || 1) * s);
    cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
    cache = {};
  }
  window.addEventListener('resize', resize); resize();

  // ---------- text + buttons ----------
  function text(s, x, y, size, color, align, weight, shadow) {
    if (!fontsReady) return;
    ctx.font = (weight || 400) + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    s = String(s).normalize('NFC');
    if (shadow !== false) { ctx.fillStyle = 'rgba(8,6,24,.55)'; ctx.fillText(s, x, y + Math.max(1.5, size * 0.07)); }
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  }
  function btn(x, y, w, h, label, fn, opt) {
    opt = opt || {};
    hits.push({ x: x, y: y, w: w, h: h, fn: fn });
    ctx.save();
    ctx.shadowColor = 'rgba(6,4,22,.5)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    if (opt.accent) { g.addColorStop(0, '#ffe27a'); g.addColorStop(1, '#f0a92a'); }
    else if (opt.danger) { g.addColorStop(0, '#ff7f8a'); g.addColorStop(1, '#c93a55'); }
    else { g.addColorStop(0, 'rgba(70,62,120,.95)'); g.addColorStop(1, 'rgba(38,33,78,.95)'); }
    ctx.fillStyle = g; GFX.rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = opt.accent ? 'rgba(255,255,255,.55)' : 'rgba(246,234,208,.28)'; ctx.lineWidth = 1.5;
    GFX.rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 11); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; GFX.rr(ctx, x + 3, y + 3, w - 6, h / 2 - 3, [9, 9, 4, 4]); ctx.fill();
    text(label, x + w / 2, y + h / 2 + 1, opt.size || 20, opt.accent ? P.ink : P.text, 'center', 800, !opt.accent);
  }

  // ---------- game state ----------
  var scene = 'title', sim = null, parts = [], shake = 0, flash = 0, flipFlash = 0, taunt = '', tauntT = 0;
  var endT = 0, menuSel = 0, gt = 0, iris = 1, deathBump = 0, lastDeaths = 0;
  var fx = { sq: 0, scarf: null, wasGround: true, prevVy: 0, popT: 0, blinkT: 0, ghostF: {} };
  var TAUNTS = {
    fall: ['Sàn đâu rồi nhỉ?', 'Ai bảo tin sàn.', 'Rơi tự do, điểm 10.'],
    spike: ['Gai mọc nhanh ghê.', 'Chỗ đó trống mà...', 'Ui da.'],
    crush: ['Bẹp.', 'Nhìn lên trời chút đi.', 'Trần nhà không thân thiện.'],
    fake: ['Cửa giả đó.', 'Lối ra ↓ ... xuống mồ.', 'Đừng tin biển báo.'],
    skip: ['Bỏ qua cái gì mà bỏ qua.', 'Không có đường tắt đâu.', 'Nút đó để trang trí.']
  };
  var FIREFLIES = [];
  for (var fi = 0; fi < 9; fi++) FIREFLIES.push({ x: GFX.rnd(fi, 9) * VW, y: 120 + GFX.rnd(fi, 8) * 300, ph: GFX.rnd(fi, 7) * 6.28 });

  function resetFx() { fx.scarf = null; fx.sq = 0; fx.wasGround = true; fx.popT = 14; fx.ghostF = {}; }
  function startRun(idx) {
    sim = new Sim(LEVELS, tune); sim.load(idx); sim.startIdx = idx;
    parts = []; scene = 'play'; endT = 0; iris = 0; lastDeaths = 0; resetFx();
  }

  function addP(o) { o.max = o.life; parts.push(o); }
  function burst(x, y, colors, n, sp, g) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = (sp || 5) * (0.4 + Math.random() * 0.8);
      addP({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 40 + Math.random() * 25, c: colors[i % colors.length], sz: 3 + Math.random() * 4, g: g == null ? 0.3 : g, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, k: 'sq' });
    }
  }
  function dust(x, y, n, dir) {
    for (var i = 0; i < n; i++) addP({ x: x + (Math.random() - 0.5) * 12, y: y - 2, vx: (dir || (Math.random() - 0.5) * 2) * (0.5 + Math.random()), vy: -Math.random() * 1.2, life: 22 + Math.random() * 12, c: 'rgba(246,234,208,.7)', sz: 3 + Math.random() * 3, g: -0.02, k: 'dot' });
  }

  function handleEvents() {
    var evs = sim.lv.events, p = sim.lv.p;
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i];
      if (SFX[e.type]) SFX[e.type]();
      if (e.type === 'die') {
        burst(e.x, e.y, [P.hero, P.heroD, P.heroHi, P.scarf], 26, 6);
        shake = 12; flash = 0.5;
        var list = TAUNTS[e.reason] || TAUNTS.spike;
        taunt = list[(Math.random() * list.length) | 0]; tauntT = 0;
      }
      if (e.type === 'jump') { fx.sq = -0.55; dust(p.x + p.w / 2, p.y + p.h, 5); }
      if (e.type === 'spring') { fx.sq = -0.8; burst(p.x + p.w / 2, p.y + p.h, [P.door, '#c9fff2'], 10, 3, 0.1); }
      if (e.type === 'flip') flipFlash = 60;
      if (e.type === 'thud') shake = 7;
      if (e.type === 'trap') shake = Math.max(shake, 3);
      if (e.type === 'doorrun') sim.lv.doors.forEach(function (d) { burst(d.x + 15, d.y + 30, [P.door, '#d5fff5'], 8, 3, 0); });
      if (e.type === 'win') {
        burst(p.x + 10, p.y + 12, [P.door, '#d5fff5', P.hero], 22, 5, 0.05);
        var next = sim.levelIdx + 2;
        if (next > save.unlocked) { save.unlocked = Math.min(LEVELS.length, next); persist(); }
      }
      if (e.type === 'level') { iris = 0; resetFx(); }
    }
  }

  function stepScarf(s, p) {
    var ax = p.x + p.w / 2 - p.face * 6, ay = p.y + p.h * 0.6;
    if (!s) { s = []; for (var i = 0; i < 7; i++) s.push({ x: ax - p.face * i * 3, y: ay }); }
    s[0].x = ax; s[0].y = ay;
    for (i = 1; i < s.length; i++) {
      var q = s[i];
      q.x -= p.vx * 0.12 + p.face * 0.35; q.y += 0.45 - (p.vy || 0) * 0.04 + Math.sin(gt * 0.25 + i) * 0.35;
      var dx = q.x - s[i - 1].x, dy = q.y - s[i - 1].y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      q.x = s[i - 1].x + dx / d * 3.6; q.y = s[i - 1].y + dy / d * 3.6;
    }
    return s;
  }

  function updateFx() {
    var lv = sim.lv, p = lv.p;
    if (lv.status === 'play') {
      if (p.onGround && !fx.wasGround && fx.prevVy > 3) { fx.sq = Math.min(0.7, fx.prevVy * 0.07); dust(p.x + p.w / 2, p.y + p.h, 6); }
      if (p.onGround && Math.abs(p.vx) > 2.5 && gt % 7 === 0) dust(p.x + p.w / 2, p.y + p.h, 1, -Math.sign(p.vx));
      fx.wasGround = p.onGround; fx.prevVy = p.vy;
      fx.scarf = stepScarf(fx.scarf, p);
      // walking through a fake brick shatters its illusion
      var x0 = Math.floor(p.x / T), x1 = Math.floor((p.x + p.w) / T), y0 = Math.floor(p.y / T), y1 = Math.floor((p.y + p.h) / T);
      for (var ty = y0; ty <= y1; ty++) for (var tx = x0; tx <= x1; tx++) if (sim.tileAt(tx, ty) === 'F' && !fx.ghostF[tx + ',' + ty]) {
        fx.ghostF[tx + ',' + ty] = 1; burst(tx * T + 15, ty * T + 15, [P.stone[0], P.stone[2]], 8, 2, 0.2);
      }
    }
    fx.sq *= 0.8; if (Math.abs(fx.sq) < 0.01) fx.sq = 0;
    if (fx.popT > 0) fx.popT--;
    if (--fx.blinkT < -170) fx.blinkT = 8;
    if (sim.deaths !== lastDeaths) { lastDeaths = sim.deaths; deathBump = 1; }
    deathBump *= 0.88;
    lv.doors.forEach(function (d) {
      if (!d.fake && gt % 9 === 0) addP({ x: d.x + 6 + Math.random() * 18, y: d.y + d.h - 4, vx: (Math.random() - 0.5) * 0.3, vy: -0.6 - Math.random() * 0.5, life: 50, c: 'rgba(160,255,232,.9)', sz: 2.2, g: -0.005, k: 'dot' });
    });
  }

  function stepParts() {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life--; if (p.rot != null) p.rot += p.vr;
      if (p.life <= 0) parts.splice(i, 1);
    }
  }

  function update() {
    gt++;
    if (iris < 1) iris = Math.min(1, iris + 0.035);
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
      if (took('KeyR')) { sim.load(sim.levelIdx); resetFx(); scene = 'play'; }
      if (took('KeyQ')) scene = 'title';
      return;
    }
    if (scene === 'end') {
      endT++;
      if (endT > 200 && (took('Enter') || took('KeyR'))) scene = 'title';
      if (endT > 170 && gt % 6 === 0) burst(Math.random() * VW, -10, [P.hero, P.door, P.scarf, P.text], 3, 2, 0.12);
      stepParts();
      return;
    }
    if (scene !== 'play') return;
    if (took('Escape') || took('KeyP')) { scene = 'pause'; return; }
    if (took('KeyM')) muted = !muted;
    if (took('KeyR') && sim.lv.status === 'play') { sim.die('fall'); handleEvents(); taunt = 'Làm lại từ đầu nào.'; }
    var wasStatus = sim.lv.status, lvIdx = sim.levelIdx;
    sim.step(inputState());
    if (wasStatus === 'dead' && sim.lv.status === 'play' && lvIdx === sim.levelIdx) resetFx();
    handleEvents();
    updateFx();
    if (sim.finished) {
      scene = 'end'; endT = 0; parts = [];
      if (sim.startIdx === 0) {
        var sec = sim.frames / 60;
        if (!save.best || sim.deaths < save.best.deaths) { save.best = { deaths: sim.deaths, sec: Math.round(sec) }; persist(); }
      }
    }
    stepParts();
    if (shake > 0) shake *= 0.85;
    if (shake < 0.3) shake = 0;
    if (flash > 0) flash = Math.max(0, flash - 0.04);
    if (flipFlash > 0) flipFlash--;
    tauntT++;
  }

  // ---------- cached layers ----------
  function layer(key, build) { if (!cache[key]) cache[key] = build(); return cache[key]; }
  function staticSolidAt(lv) {
    var m = lv.map, H = m.length, W = m[0].length, cover = {};
    lv.traps.forEach(function (t) {
      if (t.kind === 'block' && t.state === 'idle') {
        var x0 = Math.round(t.ox / T), y0 = Math.round(t.oy / T);
        for (var j = 0; j < t.th; j++) for (var i = 0; i < t.tw; i++) cover[(x0 + i) + ',' + (y0 + j)] = 1;
      }
    });
    return function (x, y) {
      if (y >= H) return true; if (y < 0) return false;
      x = Math.max(0, Math.min(W - 1, x));
      var c = m[y][x];
      if (c === 'F') return !fx.ghostF[x + ',' + y];
      return c === '#' || !!cover[x + ',' + y];
    };
  }
  function drawTrapBlock(t) {
    var x0 = Math.round(t.ox / T), y0 = Math.round(t.oy / T);
    ctx.save(); ctx.shadowColor = 'rgba(6,4,22,.5)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 6;
    for (var j = 0; j < t.th; j++) for (var i = 0; i < t.tw; i++) {
      var n = { u: j > 0 || t.oy === 0, d: j < t.th - 1, l: i > 0, r: i < t.tw - 1 };
      GFX.tile(ctx, t.x + i * T, t.y + j * T, n, Math.min(j, 3), x0 + i, y0 + j);
    }
    ctx.restore();
    if (t.def.kill && t.def.act === 'move') { // teeth under the crushing ceiling
      ctx.save(); ctx.translate(0, t.y + t.h); ctx.scale(1, -1); ctx.translate(0, -(t.y + t.h));
      GFX.spikes(ctx, t.x, t.y + t.h - T + 0, t.w, 0.75);
      ctx.restore();
    }
  }
  var titleMap = (function () {
    var rows = [];
    for (var y = 0; y < 18; y++) { var r = ''; for (var x = 0; x < 32; x++) r += (y >= 16) ? '#' : '.'; rows.push(r); }
    function put(x, y, ch) { rows[y] = rows[y].substring(0, x) + ch + rows[y].substring(x + 1); }
    for (var i = 21; i <= 23; i++) put(i, 15, '^');
    put(4, 15, '#'); put(5, 15, '#'); put(5, 14, '#'); put(28, 15, 'S');
    return rows;
  })();
  function titleLayer() {
    return layer('title', function () {
      return GFX.buildStatic(titleMap, function (x, y) { if (y >= 18) return true; if (y < 0) return false; x = Math.max(0, Math.min(31, x)); return titleMap[y][x] === '#'; }, DPR);
    });
  }
  function vignette() { ctx.drawImage(layer('vig', function () { return GFX.buildVignette(DPR); }), 0, 0, VW, VH); }

  // ---------- render ----------
  function drawBack() {
    ctx.drawImage(layer('bg', function () { return GFX.buildBg(DPR); }), 0, 0, VW, VH);
    GFX.sky(ctx, gt);
    for (var i = 0; i < FIREFLIES.length; i++) {
      var f = FIREFLIES[i], x = f.x + Math.sin(gt * 0.011 + f.ph) * 40, y = f.y + Math.cos(gt * 0.017 + f.ph * 2) * 24;
      var a = 0.25 + 0.25 * Math.sin(gt * 0.05 + f.ph);
      var g = ctx.createRadialGradient(x, y, 0, x, y, 9);
      g.addColorStop(0, 'rgba(220,255,170,' + (a + 0.3) + ')'); g.addColorStop(1, 'rgba(220,255,170,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 9, y - 9, 18, 18);
    }
  }
  function drawParts(kind) {
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i]; if ((p.k === 'dot') !== (kind === 'dot')) continue;
      ctx.globalAlpha = Math.min(1, p.life / (p.max * 0.5));
      ctx.fillStyle = p.c;
      if (p.k === 'dot') { ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * (0.5 + 0.5 * p.life / p.max), 0, 7); ctx.fill(); }
      else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.sz / 2, -p.sz / 2, p.sz, p.sz); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
  }
  function heroShadow(p) {
    var gx0 = Math.floor((p.x + 4) / T), gx1 = Math.floor((p.x + p.w - 4) / T), ty = Math.floor((p.y + p.h) / T), best = 99;
    for (var y = ty; y < ty + 8 && y < 18 && best === 99; y++) {
      for (var x = gx0; x <= gx1; x++) { var c = sim.tileAt(x, y); if (c === '#' || c === 'I') { best = y; break; } }
    }
    if (best === 99) return;
    var gy = best * T, dist = gy - (p.y + p.h), k = Math.max(0, 1 - dist / 200);
    ctx.fillStyle = 'rgba(8,6,24,' + (0.35 * k) + ')';
    ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, gy + 1, 12 * (0.5 + 0.5 * k), 3.5 * (0.5 + 0.5 * k), 0, 0, 7); ctx.fill();
  }
  function drawLevel() {
    var lv = sim.lv;
    (lv.def.hints || []).forEach(function (h) { text(h.text, h.x * T, h.y * T, 20, P.dim, 'left', 400); });
    var sig = lv.traps.map(function (t) { return t.state === 'idle' ? 1 : 0; }).join('') + Object.keys(fx.ghostF).join(';');
    var key = 'lv' + sim.levelIdx + ':' + sig;
    if (!cache[key]) {
      for (var k in cache) if (k.indexOf('lv') === 0) delete cache[k];
      cache[key] = GFX.buildStatic(lv.map, staticSolidAt(lv), DPR);
    }
    lv.doors.forEach(function (d) { GFX.door(ctx, d, gt); });
    ctx.drawImage(cache[key], 0, 0, VW, VH);
    for (var g in fx.ghostF) {
      var xy = g.split(','); ctx.strokeStyle = 'rgba(246,234,208,.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]);
      GFX.rr(ctx, xy[0] * T + 2, xy[1] * T + 2, T - 4, T - 4, 5); ctx.stroke(); ctx.setLineDash([]);
    }
    for (var r in lv.revealed) {
      var q = r.split(','), a = 0.55 + 0.25 * Math.sin(gt * 0.1);
      ctx.fillStyle = 'rgba(79,227,193,' + (a * 0.25) + ')'; GFX.rr(ctx, q[0] * T + 1, q[1] * T + 1, T - 2, T - 2, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(160,255,232,' + a + ')'; ctx.lineWidth = 2; GFX.rr(ctx, q[0] * T + 1, q[1] * T + 1, T - 2, T - 2, 6); ctx.stroke();
    }
    for (var i = 0; i < lv.traps.length; i++) {
      var t = lv.traps[i];
      if (t.kind === 'block') { if (t.state !== 'idle') drawTrapBlock(t); }
      else GFX.spikes(ctx, t.x, t.y, t.w, t.frac);
    }
  }
  function drawHero() {
    var lv = sim.lv, p = lv.p;
    if (lv.status === 'dead' || lv.status === 'over') return;
    heroShadow(p);
    var o = { sq: fx.sq, scarf: fx.scarf, blink: fx.blinkT > 0, dizzy: lv.invert };
    if (lv.status === 'won') {
      o.scale = Math.max(0, lv.timer / tune.winPause); o.scarf = null;
      var d = lv.doors.filter(function (q) { return !q.fake; })[0];
      if (d) p = { x: p.x + (d.x + 5 - p.x) * (1 - o.scale) * 0.5, y: p.y + (d.y + 30 - p.y) * (1 - o.scale) * 0.5, w: p.w, h: p.h, face: p.face };
    } else if (fx.popT > 0) {
      var k = 1 - fx.popT / 14; o.scale = k > 0.85 ? 1 : Math.min(1.15, k * 1.2);
      ctx.strokeStyle = 'rgba(255,210,63,' + (fx.popT / 14) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 30 * k, 0, 7); ctx.stroke();
    }
    GFX.hero(ctx, p, o);
  }
  function drawHud() {
    var lv = sim.lv;
    var label = 'Màn ' + (sim.levelIdx + 1) + ' · ' + lv.def.name;
    ctx.font = '800 17px ' + FONT;
    var w = fontsReady ? ctx.measureText(label.normalize('NFC')).width + 30 : 200;
    GFX.panel(ctx, 12, 10, w, 34, 10);
    text(label, 27, 28, 17, P.text, 'left', 800);
    var b = 1 + deathBump * 0.4;
    GFX.panel(ctx, VW - 112, 10, 100, 34, 10);
    ctx.save(); ctx.translate(VW - 90, 27); ctx.scale(b, b); GFX.skull(ctx, 0, 0, 18); ctx.restore();
    text(String(sim.deaths), VW - 72, 28, 18 * b, deathBump > 0.1 ? P.spike : P.text, 'left', 800);
    if (!isTouch) text('Esc tạm dừng · R chơi lại', VW - 16, 58, 12, P.dim, 'right', 400);
    if (lv.def.skip && lv.status === 'play') {
      btn(VW - 176, 70, 160, 40, 'Bỏ qua màn »', function () { if (sim.lv.status === 'play') sim.skip(); handleEvents(); }, { size: 16, danger: true });
    }
    if (flipFlash > 0) {
      var s = 1 + Math.sin(flipFlash * 0.3) * 0.08;
      ctx.save(); ctx.translate(lv.p.x + 10, lv.p.y - 24); ctx.scale(s, s);
      GFX.panel(ctx, -24, -14, 48, 26, 9); text('Ủa?', 0, 0, 16, P.hero, 'center', 800, false);
      ctx.restore();
    }
  }
  function drawTaunt() {
    if (sim.lv.status !== 'dead') return;
    var k = Math.min(1, tauntT / 8), sc = 0.6 + 0.4 * (1 - Math.pow(1 - k, 3));
    ctx.save(); ctx.translate(VW / 2, VH / 2 - 20); ctx.scale(sc, sc); ctx.globalAlpha = k;
    ctx.font = '800 30px ' + FONT;
    var w = fontsReady ? ctx.measureText(taunt.normalize('NFC')).width + 70 : 300;
    GFX.panel(ctx, -w / 2, -34, w, 68, 16);
    text(taunt, 0, 1, 30, P.text, 'center', 800);
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function drawIris(cx, cy) {
    if (iris >= 1) return;
    var e = 1 - Math.pow(1 - iris, 3), r = e * 1150;
    ctx.fillStyle = P.sky0; ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.arc(cx, cy, r, 0, Math.PI * 2, true); ctx.fill();
  }
  function drawPlay() {
    ctx.save();
    if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawBack(); drawLevel(); drawParts('dot'); drawHero(); drawParts('sq');
    ctx.restore();
    vignette();
    if (flash > 0) { ctx.fillStyle = 'rgba(255,240,240,' + flash + ')'; ctx.fillRect(0, 0, VW, VH); }
    drawHud(); drawTaunt();
    drawIris(sim.lv.p.x + 10, sim.lv.p.y + 12);
  }

  // ---------- title ----------
  var tHero = { x: 230, y: 456, face: 1 }, tScarf = null;
  function drawLogo(cx, cy) {
    if (!fontsReady) return;
    var size = 84; ctx.font = '800 ' + size + 'px ' + FONT;
    var letters = GAME_NAME.split(''), widths = letters.map(function (c) { return ctx.measureText(c).width + (c === ' ' ? 0 : 3); });
    var total = widths.reduce(function (a, b) { return a + b; }, 0), x = cx - total / 2;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (var i = 0; i < letters.length; i++) {
      var c = letters[i];
      if (c !== ' ') {
        var bob = Math.sin(gt * 0.05 + i * 0.6) * 4, rot = 0, dy = 0;
        // the first "I" of ISSUES keeps tipping over: trust nothing
        if (i === 6) {
          var ph = gt % 300;
          if (ph > 220 && ph <= 280) { var k = Math.min(1, (ph - 220) / 18); rot = k * 0.5; dy = k * k * 14; }
          else if (ph > 280) { var u = 1 - (ph - 280) / 20; rot = 0.5 * u; dy = 14 * u; }
        }
        ctx.save(); ctx.translate(x + widths[i] / 2, cy + bob + dy); ctx.rotate(rot);
        ctx.lineWidth = 12; ctx.strokeStyle = P.ink;
        ctx.strokeText(c, -widths[i] / 2, 6); ctx.strokeText(c, -widths[i] / 2, 0);
        var g = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
        g.addColorStop(0, '#fff6cf'); g.addColorStop(0.5, P.hero); g.addColorStop(1, '#f08a24');
        ctx.fillStyle = g; ctx.fillText(c, -widths[i] / 2, 0);
        ctx.restore();
      }
      x += widths[i];
    }
  }
  function drawTitle() {
    drawBack();
    ctx.drawImage(titleLayer(), 0, 0, VW, VH);
    tHero.x += 1.2 * tHero.face;
    if (tHero.x > 600) tHero.face = -1; if (tHero.x < 200) tHero.face = 1;
    var pp = { x: tHero.x, y: tHero.y, w: 20, h: 24, vx: 1.2 * tHero.face, vy: 0, face: tHero.face };
    tScarf = stepScarf(tScarf, pp);
    var bounce = Math.abs(Math.sin(gt * 0.18)) * 2;
    GFX.hero(ctx, { x: pp.x, y: pp.y - bounce, w: 20, h: 24, face: pp.face }, { scarf: tScarf, blink: (gt % 180) < 8 });
    drawLogo(VW / 2, 92);
    text('Nhìn vậy thôi chứ không phải vậy · 10 màn toàn bẫy', VW / 2, 160, 19, P.text, 'center', 400);
    for (var i = 0; i < LEVELS.length; i++) {
      (function (i) {
        var col = i % 5, row = (i / 5) | 0, x = VW / 2 - 300 + col * 124, y = 206 + row * 96;
        var open = i < save.unlocked, sel = i === menuSel;
        var lift = sel ? -4 + Math.sin(gt * 0.12) * 2 : 0;
        if (open) {
          hits.push({ x: x, y: y, w: 104, h: 76, fn: function () { menuSel = i; startRun(i); } });
          GFX.block(ctx, x, y + lift, 104, 76, sel, gt);
          text(String(i + 1), x + 52, y + 42 + lift, 34, P.ink, 'center', 800, false);
        } else {
          ctx.fillStyle = 'rgba(17,20,44,.55)'; GFX.rr(ctx, x, y, 104, 76, 10); ctx.fill();
          ctx.strokeStyle = 'rgba(246,234,208,.15)'; ctx.lineWidth = 1.5; GFX.rr(ctx, x, y, 104, 76, 10); ctx.stroke();
          GFX.lock(ctx, x + 52, y + 38);
        }
      })(i);
    }
    var hint = isTouch ? 'Chạm vào số màn để chơi' : 'Mũi tên chọn màn · Enter để chơi · ←/→ đi · Space nhảy';
    text(hint, VW / 2, 412, 16, P.dim, 'center', 400);
    if (save.best) text('Kỷ lục cả 10 màn: ' + save.best.deaths + ' lần chết', VW / 2, 436, 16, P.hero, 'center', 800);
    vignette();
  }
  function drawPause() {
    drawPlay();
    hits = [];
    ctx.fillStyle = 'rgba(12,10,32,.72)'; ctx.fillRect(0, 0, VW, VH);
    GFX.panel(ctx, VW / 2 - 170, 110, 340, 340, 20);
    text('Tạm dừng', VW / 2, 160, 40, P.text, 'center', 800);
    btn(VW / 2 - 130, 210, 260, 52, 'Tiếp tục (Esc)', function () { scene = 'play'; }, { accent: true });
    btn(VW / 2 - 130, 276, 260, 52, 'Chơi lại màn (R)', function () { sim.load(sim.levelIdx); resetFx(); scene = 'play'; });
    btn(VW / 2 - 130, 342, 260, 52, 'Về menu (Q)', function () { scene = 'title'; });
    text(muted ? 'Âm thanh: tắt (M)' : 'Âm thanh: bật (M)', VW / 2, 422, 15, P.dim, 'center', 400);
  }
  function drawEnd() {
    drawBack();
    ctx.drawImage(titleLayer(), 0, 0, VW, VH);
    var t = endT;
    if (t < 170) {
      GFX.panel(ctx, VW / 2 - 240, 170, 480, 170, 18);
      text('Đang tải màn 11...', VW / 2, 215, 32, P.text, 'center', 800);
      var pct = Math.min(0.99, t / 120);
      ctx.fillStyle = 'rgba(8,6,24,.6)'; GFX.rr(ctx, VW / 2 - 200, 250, 400, 26, 13); ctx.fill();
      var g = ctx.createLinearGradient(VW / 2 - 200, 0, VW / 2 + 200, 0); g.addColorStop(0, P.hero); g.addColorStop(1, '#f08a24');
      ctx.fillStyle = g; GFX.rr(ctx, VW / 2 - 197, 253, Math.max(20, 394 * pct), 20, 10); ctx.fill();
      text(Math.floor(pct * 100) + '%', VW / 2, 305, 18, P.dim, 'center', 400);
    } else {
      drawParts('sq');
      GFX.panel(ctx, VW / 2 - 290, 80, 580, 380, 22);
      text('Đùa đấy. Hết rồi!', VW / 2, 135, 50, P.hero, 'center', 800);
      text('Bạn đã sống sót qua ' + (LEVELS.length - sim.startIdx) + ' màn.', VW / 2, 192, 21, P.text, 'center', 400);
      GFX.skull(ctx, VW / 2 - 110, 244, 28);
      text(sim.deaths + ' lần chết', VW / 2 - 85, 246, 34, P.text, 'left', 800);
      var sec = Math.round(sim.frames / 60);
      text('Thời gian: ' + Math.floor(sec / 60) + ' phút ' + (sec % 60) + ' giây', VW / 2, 295, 19, P.dim, 'center', 400);
      var worst = 0, wi = 0;
      sim.levelDeaths.forEach(function (d, i) { if (d > worst) { worst = d; wi = i; } });
      if (worst) text('Màn ác nhất: Màn ' + (wi + 1) + ' (' + worst + ' lần)', VW / 2, 328, 18, P.dim, 'center', 400);
      if (t > 200) btn(VW / 2 - 120, 370, 240, 54, 'Về menu (Enter)', function () { scene = 'title'; }, { accent: true });
    }
    vignette();
  }
  var lastCtl = null;
  function render() {
    // touch zones only capture input while playing; menus use canvas taps
    var ctl = scene === 'play';
    if (isTouch && ctl !== lastCtl) {
      lastCtl = ctl; zl.style.pointerEvents = zj.style.pointerEvents = ctl ? 'auto' : 'none';
      touchEl.style.opacity = ctl ? '1' : '0.35';
      if (!ctl) { ptrs = {}; syncTouch(); }
    }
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

  window.game = {
    get scene() { return scene; }, set scene(v) { scene = v; },
    get sim() { return sim; },
    get state() { return sim && sim.lv; },
    start: startRun,
    press: function (code) { pressed[code] = true; },
    hold: function (code, on) { keys[code] = !!on; },
    step: function (n, draw) { for (var i = 0; i < (n || 1); i++) update(); if (draw !== false) render(); },
    render: render, save: save, fontsReady: function () { return fontsReady; }
  };
  if (!MANUAL) requestAnimationFrame(frame); else render();
})();
