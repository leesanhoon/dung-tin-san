// Art: every visual is drawn with canvas code (no image files).
// Painters take a 2D context in world units (960x540). main.js decides what/when.
(function (root) {
  var T = 30, VW = 960, VH = 540;
  var P = {
    sky0: '#11142c', sky1: '#272350', sky2: '#4b3468', sky3: '#7a4a6e',
    moon: '#fff1c9',
    mtnFar: '#2a2858', mtnMid: '#302b62', mtnNear: '#3a2f6b',
    stone: ['#efe0bd', '#e0cda6', '#d0bb92', '#c2ab82'],
    stoneBot: '#a68c64', speck: 'rgba(110,84,52,.20)', mortar: 'rgba(110,84,52,.13)',
    grass: '#78d891', grassD: '#3c9f63', grassHi: '#c2f5cd',
    spike: '#ff5d6c', spikeD: '#a8284a', spikeHi: '#ffd3d8', spikeBase: '#6e2342',
    door: '#4fe3c1', doorD: '#16806f', arch: '#9a87a8', archD: '#5f5274', archHi: '#c3b2cf',
    hero: '#ffd23f', heroD: '#e0901a', heroHi: '#fff4b0', ink: '#1b1f3b', cheek: 'rgba(255,110,120,.6)', scarf: '#ff5d6c', scarfD: '#c63a55',
    text: '#f6ead0', dim: 'rgba(246,234,208,.55)', panel: 'rgba(17,20,44,.62)', panelEdge: 'rgba(246,234,208,.22)'
  };

  function rnd(x, y, s) { var n = Math.sin(x * 127.1 + y * 311.7 + (s || 0) * 74.7) * 43758.5453; return n - Math.floor(n); }

  // rounded rect with per-corner radius [tl,tr,br,bl]
  function rr(c, x, y, w, h, r) {
    if (typeof r === 'number') r = [r, r, r, r];
    c.beginPath();
    c.moveTo(x + r[0], y); c.lineTo(x + w - r[1], y); c.quadraticCurveTo(x + w, y, x + w, y + r[1]);
    c.lineTo(x + w, y + h - r[2]); c.quadraticCurveTo(x + w, y + h, x + w - r[2], y + h);
    c.lineTo(x + r[3], y + h); c.quadraticCurveTo(x, y + h, x, y + h - r[3]);
    c.lineTo(x, y + r[0]); c.quadraticCurveTo(x, y, x + r[0], y); c.closePath();
  }
  function archPath(c, x, y, w, h) {
    var r = w / 2; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + r); c.arc(x + r, y + r, r, Math.PI, 0); c.lineTo(x + w, y + h); c.closePath();
  }
  function mk(w, h) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }

  // ---------- stone tile with grass cap (autotiled by neighbour flags) ----------
  function tile(c, px, py, n, depth, sx, sy) {
    var R = 7;
    var r = [(!n.u && !n.l) ? R : 0, (!n.u && !n.r) ? R : 0, (!n.d && !n.r) ? R : 0, (!n.d && !n.l) ? R : 0];
    c.fillStyle = P.stone[Math.min(3, depth)];
    rr(c, px, py, T, T, r); c.fill();
    c.save(); rr(c, px, py, T, T, r); c.clip();
    if (depth > 0) {
      c.fillStyle = P.mortar;
      var off = (sy % 2) ? 15 : 0;
      c.fillRect(px, py, T, 1.5); c.fillRect(px + off, py, 1.5, T);
    }
    for (var i = 0; i < 3; i++) {
      c.fillStyle = P.speck;
      c.fillRect(px + 4 + (rnd(sx, sy, i) * 21 | 0), py + 9 + (rnd(sx, sy, i + 7) * 16 | 0), 2 + (rnd(sx, sy, i + 3) * 3 | 0), 2);
    }
    if (!n.l) { c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(px, py, 3, T); }
    if (!n.r) { c.fillStyle = 'rgba(80,50,25,.18)'; c.fillRect(px + T - 4, py, 4, T); }
    if (!n.d) { c.fillStyle = P.stoneBot; c.fillRect(px, py + T - 5, T, 5); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(px, py + T - 5, T, 1); }
    c.restore();
    if (!n.u) {
      var gx = px - (n.l ? 0 : 1), gw = T + (n.l ? 0 : 1) + (n.r ? 0 : 1);
      var gr = [r[0] ? 6 : 0, r[1] ? 6 : 0, 3, 3];
      c.fillStyle = P.grassD; rr(c, gx, py - 1, gw, 10, gr); c.fill();
      c.fillStyle = P.grass; rr(c, gx, py - 1, gw, 7, gr); c.fill();
      c.fillStyle = P.grassHi; c.fillRect(px + (n.l ? 0 : 5), py, T - (n.l ? 0 : 5) - (n.r ? 0 : 5), 1.5);
      c.fillStyle = P.grassD;
      for (var k = 0; k < 3; k++) { rr(c, px + 3 + rnd(sx, sy, k + 20) * 23, py + 7, 3, 2 + rnd(sx, sy, k + 30) * 5, 1.5); c.fill(); }
      if (rnd(sx, sy, 40) > 0.55) {
        var tx = px + 4 + rnd(sx, sy, 41) * 18;
        c.fillStyle = P.grass; c.beginPath();
        c.moveTo(tx, py); c.lineTo(tx + 1.5, py - 6); c.lineTo(tx + 3, py);
        c.moveTo(tx + 3, py); c.lineTo(tx + 6, py - 5); c.lineTo(tx + 6.5, py); c.fill();
      }
      if (rnd(sx, sy, 50) > 0.86) { // tiny flower
        var fx = px + 6 + rnd(sx, sy, 51) * 16;
        c.fillStyle = P.grassD; c.fillRect(fx, py - 5, 1.2, 5);
        c.fillStyle = rnd(sx, sy, 52) > 0.5 ? '#ffd1e0' : '#fff2a0';
        c.beginPath(); c.arc(fx + 0.6, py - 6, 2, 0, 7); c.fill();
      }
    }
  }

  // ---------- static level layer (tiles + spikes + springs, with soft drop shadow) ----------
  function buildStatic(map, solidAt, scale) {
    var W = map[0].length, H = map.length;
    var raw = mk(Math.round(VW * scale), Math.round(VH * scale)), c = raw.getContext('2d');
    c.setTransform(scale, 0, 0, scale, 0, 0);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (!solidAt(x, y)) continue;
      var n = { u: solidAt(x, y - 1), d: solidAt(x, y + 1), l: solidAt(x - 1, y), r: solidAt(x + 1, y) };
      var depth = 0; while (depth < 3 && solidAt(x, y - depth - 1)) depth++;
      tile(c, x * T, y * T, n, depth, x, y);
    }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var ch = map[y][x];
      if (ch === '^') spikes(c, x * T, y * T, T, 1);
      else if (ch === 'S') spring(c, x * T, y * T, 0);
    }
    var out = mk(raw.width, raw.height), o = out.getContext('2d');
    o.shadowColor = 'rgba(6,4,22,.55)'; o.shadowBlur = 14 * scale; o.shadowOffsetY = 7 * scale;
    o.drawImage(raw, 0, 0);
    return out;
  }

  function spikes(c, x, y, w, frac) {
    if (frac <= 0) return;
    var n = Math.max(1, Math.round(w / T)), h = 18 * frac;
    for (var i = 0; i < n; i++) {
      var bx = x + i * T, base = y + T;
      for (var s = 0; s < 2; s++) {
        var sx = bx + 2 + s * 13;
        var g = c.createLinearGradient(sx, 0, sx + 13, 0);
        g.addColorStop(0, P.spikeHi); g.addColorStop(0.3, P.spike); g.addColorStop(1, P.spikeD);
        c.fillStyle = g; c.beginPath(); c.moveTo(sx, base); c.lineTo(sx + 6.5, base - h); c.lineTo(sx + 13, base); c.closePath(); c.fill();
      }
      c.fillStyle = P.spikeBase; rr(c, bx + 1, base - 3, T - 2, 3, 1); c.fill();
    }
  }

  function spring(c, x, y, k) { // k: 0..1 compression
    var top = y + T - 14 + k * 6;
    c.strokeStyle = '#d7d2e6'; c.lineWidth = 2; c.beginPath();
    for (var i = 0; i <= 4; i++) { var yy = y + T - 3 - (y + T - 3 - top) * i / 4; c.lineTo(x + (i % 2 ? 9 : 21), yy); }
    c.stroke();
    c.fillStyle = '#6b5f86'; rr(c, x + 4, y + T - 4, T - 8, 4, 2); c.fill();
    var g = c.createLinearGradient(0, top - 4, 0, top + 3); g.addColorStop(0, '#9ff7e4'); g.addColorStop(1, P.doorD);
    c.fillStyle = g; rr(c, x + 2, top - 4, T - 4, 6, 3); c.fill();
  }

  // ---------- door (stone arch + glowing portal) ----------
  function door(c, d, t) {
    var x = d.x, y = d.y, w = d.w, h = d.h, cx = x + w / 2, cy = y + h / 2 + 4;
    var pulse = 0.4 + 0.12 * Math.sin(t * 0.08);
    var g = c.createRadialGradient(cx, cy, 4, cx, cy, 56);
    g.addColorStop(0, 'rgba(79,227,193,' + pulse + ')'); g.addColorStop(1, 'rgba(79,227,193,0)');
    c.fillStyle = g; c.fillRect(cx - 60, cy - 60, 120, 120);
    c.fillStyle = P.archD; archPath(c, x - 4, y - 3, w + 8, h + 3); c.fill();
    c.fillStyle = P.arch; archPath(c, x - 2, y - 1, w + 4, h + 1); c.fill();
    c.fillStyle = P.archHi; c.fillRect(x - 2, y + 16, 2, h - 17);
    var ig = c.createLinearGradient(0, y + 4, 0, y + h);
    ig.addColorStop(0, '#d5fff5'); ig.addColorStop(0.45, P.door); ig.addColorStop(1, P.doorD);
    c.fillStyle = ig; archPath(c, x + 3, y + 4, w - 6, h - 4); c.fill();
    c.save(); archPath(c, x + 3, y + 4, w - 6, h - 4); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.6;
    for (var i = 0; i < 3; i++) {
      var yy = y + h - ((t * 0.7 + i * 20) % h);
      c.beginPath(); c.moveTo(x + 3, yy); c.quadraticCurveTo(cx, yy - 7, x + w - 3, yy); c.stroke();
    }
    c.restore();
    // keystone
    c.fillStyle = P.archHi; rr(c, cx - 3, y - 4, 6, 6, 1.5); c.fill();
  }

  // ---------- hero ----------
  function hero(c, p, o) {
    var sq = o.sq || 0, sc = o.scale == null ? 1 : o.scale;
    var w = p.w * (1 - sq * 0.28) * sc, h = p.h * (1 + sq * 0.28) * sc;
    var x = p.x + (p.w - w) / 2, y = p.y + p.h - h;
    if (o.scarf) {
      var s = o.scarf;
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = P.scarfD; c.lineWidth = 4.5; c.beginPath(); c.moveTo(s[0].x, s[0].y);
      for (var i = 1; i < s.length; i++) c.lineTo(s[i].x, s[i].y);
      c.stroke();
      c.strokeStyle = P.scarf; c.lineWidth = 3; c.stroke();
    }
    var g = c.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, P.heroHi); g.addColorStop(0.28, P.hero); g.addColorStop(1, P.heroD);
    c.fillStyle = g; rr(c, x, y, w, h, 6); c.fill();
    c.strokeStyle = 'rgba(27,31,59,.6)'; c.lineWidth = 1.5; rr(c, x, y, w, h, 6); c.stroke();
    c.fillStyle = P.scarf; c.fillRect(x + 0.8, y + h * 0.56, w - 1.6, 3.5);
    c.fillStyle = 'rgba(255,255,255,.5)'; rr(c, x + 3, y + 2.5, 4, 3, 1.5); c.fill();
    var ex = x + w / 2 + p.face * 3.5, ey = y + h * 0.3;
    c.fillStyle = P.ink;
    if (o.dizzy) {
      c.lineWidth = 1.6; c.strokeStyle = P.ink;
      [ex - 4, ex + 4].forEach(function (q) { c.beginPath(); c.moveTo(q - 2, ey - 1); c.lineTo(q + 2, ey + 3); c.moveTo(q + 2, ey - 1); c.lineTo(q - 2, ey + 3); c.stroke(); });
    } else if (o.blink) {
      c.fillRect(ex - 6, ey + 1.5, 4, 1.6); c.fillRect(ex + 2, ey + 1.5, 4, 1.6);
    } else {
      rr(c, ex - 5.5, ey - 1, 3.2, 5, 1.4); c.fill(); rr(c, ex + 2.3, ey - 1, 3.2, 5, 1.4); c.fill();
      c.fillStyle = '#fff'; c.fillRect(ex - 4.6, ey - 0.3, 1.2, 1.2); c.fillRect(ex + 3.2, ey - 0.3, 1.2, 1.2);
    }
    c.fillStyle = P.cheek; c.fillRect(ex - 8.5, ey + 5, 3, 2); c.fillRect(ex + 5.5, ey + 5, 3, 2);
  }

  // ---------- background ----------
  function ridge(c, base, amp, freq, seed, color) {
    c.fillStyle = color; c.beginPath(); c.moveTo(0, VH);
    for (var x = 0; x <= VW; x += 8) {
      var y = base - amp * (0.55 * Math.sin(x * freq + seed) + 0.3 * Math.sin(x * freq * 2.3 + seed * 2) + 0.15 * Math.sin(x * freq * 5.1 + seed * 3));
      c.lineTo(x, y);
    }
    c.lineTo(VW, VH); c.closePath(); c.fill();
  }
  function buildBg(scale) {
    var cv = mk(Math.round(VW * scale), Math.round(VH * scale)), c = cv.getContext('2d');
    c.setTransform(scale, 0, 0, scale, 0, 0);
    var g = c.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, P.sky0); g.addColorStop(0.45, P.sky1); g.addColorStop(0.8, P.sky2); g.addColorStop(1, P.sky3);
    c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    var mg = c.createRadialGradient(820, 95, 10, 820, 95, 140);
    mg.addColorStop(0, 'rgba(255,241,201,.35)'); mg.addColorStop(1, 'rgba(255,241,201,0)');
    c.fillStyle = mg; c.fillRect(640, 0, 320, 260);
    c.fillStyle = P.moon; c.beginPath(); c.arc(820, 95, 30, 0, 7); c.fill();
    c.fillStyle = 'rgba(200,180,150,.35)';
    c.beginPath(); c.arc(810, 88, 6, 0, 7); c.fill(); c.beginPath(); c.arc(830, 106, 4, 0, 7); c.fill(); c.beginPath(); c.arc(828, 82, 3, 0, 7); c.fill();
    ridge(c, 330, 70, 0.006, 1.3, P.mtnFar);
    ridge(c, 390, 55, 0.009, 4.1, P.mtnMid);
    ridge(c, 450, 40, 0.013, 7.7, P.mtnNear);
    var fg = c.createLinearGradient(0, 360, 0, VH);
    fg.addColorStop(0, 'rgba(122,74,110,0)'); fg.addColorStop(1, 'rgba(122,74,110,.35)');
    c.fillStyle = fg; c.fillRect(0, 360, VW, VH - 360);
    return cv;
  }
  function buildVignette(scale) {
    var cv = mk(Math.round(VW * scale), Math.round(VH * scale)), c = cv.getContext('2d');
    c.setTransform(scale, 0, 0, scale, 0, 0);
    var g = c.createRadialGradient(VW / 2, VH / 2, VH * 0.45, VW / 2, VH / 2, VW * 0.65);
    g.addColorStop(0, 'rgba(5,4,18,0)'); g.addColorStop(1, 'rgba(5,4,18,.5)');
    c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    return cv;
  }
  var STARS = [];
  for (var i = 0; i < 70; i++) STARS.push({ x: rnd(i, 1) * VW, y: rnd(i, 2) * 300, r: 0.6 + rnd(i, 3) * 1.3, ph: rnd(i, 4) * 6.28, sp: 0.02 + rnd(i, 5) * 0.04 });
  function sky(c, t) {
    for (var i = 0; i < STARS.length; i++) {
      var s = STARS[i], a = 0.35 + 0.45 * Math.sin(t * s.sp + s.ph);
      c.fillStyle = 'rgba(255,248,225,' + Math.max(0.05, a) + ')';
      c.fillRect(s.x, s.y, s.r * 1.6, s.r * 1.6);
    }
    c.fillStyle = 'rgba(255,255,255,.045)';
    for (var k = 0; k < 4; k++) {
      var cx = ((k * 290 + t * (0.12 + k * 0.04)) % (VW + 300)) - 150, cy = 60 + k * 45;
      c.beginPath(); c.ellipse(cx, cy, 90, 16, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(cx + 40, cy - 9, 50, 14, 0, 0, 7); c.fill();
    }
  }

  // ---------- UI ----------
  function panel(c, x, y, w, h, r) {
    c.fillStyle = P.panel; rr(c, x, y, w, h, r || 12); c.fill();
    c.strokeStyle = P.panelEdge; c.lineWidth = 1.5; rr(c, x, y, w, h, r || 12); c.stroke();
  }
  function skull(c, x, y, s) {
    c.fillStyle = P.text;
    c.beginPath(); c.arc(x, y - s * 0.15, s * 0.5, 0, 7); c.fill();
    rr(c, x - s * 0.3, y + s * 0.1, s * 0.6, s * 0.38, 2); c.fill();
    c.fillStyle = P.ink;
    c.beginPath(); c.arc(x - s * 0.18, y - s * 0.12, s * 0.13, 0, 7); c.arc(x + s * 0.18, y - s * 0.12, s * 0.13, 0, 7); c.fill();
  }
  function lock(c, x, y) {
    c.strokeStyle = P.dim; c.lineWidth = 3; c.beginPath(); c.arc(x, y - 4, 7, Math.PI, 0); c.stroke();
    c.fillStyle = P.dim; rr(c, x - 10, y - 4, 20, 15, 3); c.fill();
  }
  // stone block button face (used on menus)
  function block(c, x, y, w, h, sel, t) {
    c.save();
    c.shadowColor = sel ? 'rgba(255,210,63,.75)' : 'rgba(6,4,22,.5)';
    c.shadowBlur = sel ? 18 + 4 * Math.sin(t * 0.1) : 10; c.shadowOffsetY = sel ? 0 : 5;
    var g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, P.stone[0]); g.addColorStop(1, P.stone[2]);
    c.fillStyle = g; rr(c, x, y, w, h, 10); c.fill();
    c.restore();
    c.fillStyle = P.grass; rr(c, x - 1, y - 1, w + 2, 9, [9, 9, 3, 3]); c.fill();
    c.fillStyle = P.grassHi; c.fillRect(x + 8, y, w - 16, 1.5);
    c.fillStyle = P.stoneBot; rr(c, x, y + h - 6, w, 6, [0, 0, 10, 10]); c.fill();
    if (sel) { c.strokeStyle = P.hero; c.lineWidth = 3; rr(c, x - 2, y - 2, w + 4, h + 4, 12); c.stroke(); }
  }

  root.GFX = {
    P: P, rr: rr, rnd: rnd, tile: tile, buildStatic: buildStatic, spikes: spikes, spring: spring, door: door,
    hero: hero, buildBg: buildBg, buildVignette: buildVignette, sky: sky, panel: panel, skull: skull, lock: lock, block: block
  };
})(window);
