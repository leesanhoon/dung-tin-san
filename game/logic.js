// Pure game logic (no DOM). Runs in browser and in node for automated playtests.
(function (root) {
  var T = 30, VW = 960, VH = 540;

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function Sim(levels, tune) {
    this.levels = levels; this.tune = tune;
    this.deaths = 0; this.frames = 0; this.levelIdx = 0;
    this.finished = false; this.levelDeaths = [];
  }

  Sim.prototype.load = function (i) {
    var def = this.levels[i], tune = this.tune;
    var map = def.map.map(function (r) { return r.split(''); });
    var groups = {};
    for (var y = 0; y < map.length; y++) for (var x = 0; x < map[y].length; x++) {
      var ch = map[y][x];
      if (/[a-z]/.test(ch)) {
        var g = groups[ch] || (groups[ch] = { x0: x, y0: y, x1: x, y1: y });
        g.x0 = Math.min(g.x0, x); g.y0 = Math.min(g.y0, y);
        g.x1 = Math.max(g.x1, x); g.y1 = Math.max(g.y1, y);
        map[y][x] = '.';
      }
    }
    var traps = (def.traps || []).map(function (t) {
      var g = groups[t.g];
      var tw = g.x1 - g.x0 + 1, th = g.y1 - g.y0 + 1;
      return {
        def: t, kind: t.kind, tw: tw, th: th,
        x: g.x0 * T, y: g.y0 * T, w: tw * T, h: th * T, ox: g.x0 * T, oy: g.y0 * T,
        state: 'idle', timer: 0, vy: 0, frac: t.kind === 'spike' ? (t.visible ? 1 : 0) : 1,
        solid: t.kind === 'block', popT: 0
      };
    });
    var doors = def.doors.map(function (d) {
      return {
        x: d.x * T, y: d.y * T, w: T, h: 2 * T, fake: !!d.fake,
        path: (d.path || []).map(function (q) { return { x: q[0] * T, y: q[1] * T }; }),
        pi: 0, moving: false, trigDist: d.trigDist || 0, tx: 0, ty: 0
      };
    });
    var p = {
      x: def.start[0] * T + 5, y: (def.start[1] + 1) * T - 24, w: 20, h: 24,
      vx: 0, vy: 0, onGround: true, coyote: 0, buf: 0, jumping: false, face: 1, on: null
    };
    this.levelIdx = i;
    this.lv = {
      def: def, map: map, traps: traps, doors: doors, p: p, revealed: {},
      invert: false, status: 'play', timer: 0, prevJ: false, events: [], t: 0, reason: ''
    };
    if (this.levelDeaths[i] == null) this.levelDeaths[i] = 0;
    void tune;
  };

  Sim.prototype.tileAt = function (tx, ty) {
    var m = this.lv.map;
    if (ty < 0 || ty >= m.length || tx < 0 || tx >= m[0].length) return '.';
    return m[ty][tx];
  };

  Sim.prototype.solids = function (r) {
    var out = [], x0 = Math.floor(r.x / T), x1 = Math.floor((r.x + r.w - 0.001) / T);
    var y0 = Math.floor(r.y / T), y1 = Math.floor((r.y + r.h - 0.001) / T);
    for (var ty = y0; ty <= y1; ty++) for (var tx = x0; tx <= x1; tx++) {
      var c = this.tileAt(tx, ty);
      if (c === '#' || c === 'I') out.push({ x: tx * T, y: ty * T, w: T, h: T, c: c, tx: tx, ty: ty });
    }
    var tr = this.lv.traps;
    for (var i = 0; i < tr.length; i++) if (tr[i].solid && overlap(r, tr[i])) out.push({ x: tr[i].x, y: tr[i].y, w: tr[i].w, h: tr[i].h, c: 'trap', trap: tr[i] });
    return out;
  };

  Sim.prototype.ev = function (type, extra) {
    var e = extra || {}; e.type = type; this.lv.events.push(e);
  };

  Sim.prototype.die = function (reason) {
    var lv = this.lv;
    if (lv.status !== 'play') return;
    lv.status = 'dead'; lv.timer = this.tune.deathPause; lv.reason = reason;
    this.deaths++; this.levelDeaths[this.levelIdx]++;
    this.ev('die', { x: lv.p.x + lv.p.w / 2, y: lv.p.y + lv.p.h / 2, reason: reason });
  };

  Sim.prototype.skip = function () { this.die('skip'); };

  Sim.prototype.updateTraps = function () {
    var lv = this.lv, tune = this.tune;
    for (var i = 0; i < lv.traps.length; i++) {
      var t = lv.traps[i], d = t.def;
      if (t.state === 'armed') {
        if (--t.timer <= 0) { t.state = 'active'; this.ev('trap', { kind: t.kind }); }
      }
      if (t.state !== 'active') continue;
      if (t.kind === 'block' && d.act === 'fall') {
        t.solid = false;
        t.vy = Math.min(t.vy + tune.trapFallG, 14);
        t.y += t.vy;
        if (d.land) {
          var row = Math.floor((t.y + t.h) / T), hit = false;
          for (var cx = 0; cx < t.tw; cx++) {
            var c = this.tileAt(Math.floor(t.x / T) + cx, row);
            if (c === '#') hit = true;
          }
          if (hit) { t.y = row * T - t.h; t.state = 'done'; t.solid = true; this.ev('thud'); }
        }
        if (t.y > VH + 60) t.state = 'done';
      } else if (t.kind === 'block' && d.act === 'move') {
        var sp = d.speedKey ? tune[d.speedKey] : d.speed;
        var tx = t.ox + d.dx * T, ty = t.oy + d.dy * T;
        var dx = tx - t.x, dy = ty - t.y, dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= sp) { t.x = tx; t.y = ty; t.state = 'done'; }
        else { t.x += dx / dist * sp; t.y += dy / dist * sp; }
        t.mvx = dist <= sp ? 0 : dx / dist * sp;
      } else if (t.kind === 'spike' && d.act === 'move') { // sliding spike strip
        t.frac = 1;
        var ssp = d.speed, stx = t.ox + d.dx * T, sty = t.oy + (d.dy || 0) * T;
        var sdx = stx - t.x, sdy = sty - t.y, sd = Math.sqrt(sdx * sdx + sdy * sdy);
        if (sd <= ssp) { t.x = stx; t.y = sty; t.state = 'done'; }
        else { t.x += sdx / sd * ssp; t.y += sdy / sd * ssp; }
      } else if (t.kind === 'spike') {
        if (t.frac < 1 && t.popT === 0) t.frac = Math.min(1, t.frac + tune.spikeRise);
        else if (d.pop) {
          t.popT++;
          if (t.popT > d.pop) { t.frac -= 0.08; if (t.frac <= 0) { t.frac = 0; t.state = 'done'; } }
        }
      }
    }
  };

  Sim.prototype.step = function (inp) {
    var lv = this.lv, tune = this.tune;
    lv.events = [];
    this.frames++; lv.t++;
    if (lv.status === 'dead') {
      this.updateTraps();
      if (--lv.timer <= 0) this.load(this.levelIdx);
      return;
    }
    if (lv.status === 'won') {
      if (--lv.timer <= 0) {
        if (this.levelIdx + 1 >= this.levels.length) { this.finished = true; lv.status = 'over'; }
        else { this.load(this.levelIdx + 1); this.ev('level'); }
      }
      return;
    }
    if (lv.status !== 'play') return;
    var p = lv.p, def = lv.def;

    // control-flip zones: one-way latches crossed in order (never un-trigger when pushed back)
    var ptx = Math.floor((p.x + p.w / 2) / T);
    if (def.zones) {
      if (lv.zi == null) lv.zi = 0;
      var inv = lv.invert;
      while (lv.zi < def.zones.length && ptx >= def.zones[lv.zi].at) { inv = def.zones[lv.zi].invert; lv.zi++; }
      if (inv !== lv.invert) { lv.invert = inv; this.ev('flip', { on: inv }); }
    }

    var dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    if (lv.invert) dir = -dir;
    var target = dir * tune.runSpeed;
    p.vx += (target - p.vx) * (p.onGround ? tune.groundAcc : tune.airAcc);
    if (Math.abs(p.vx) < 0.05) p.vx = 0;
    if (dir) p.face = dir;

    var jp = inp.j && !lv.prevJ; lv.prevJ = !!inp.j;
    if (jp) p.buf = tune.jumpBuffer; else if (p.buf > 0) p.buf--;
    if (p.onGround) p.coyote = tune.coyote; else if (p.coyote > 0) p.coyote--;
    if (p.buf > 0 && p.coyote > 0) {
      p.vy = -tune.jumpVel; p.buf = 0; p.coyote = 0; p.jumping = true; p.onGround = false;
      this.ev('jump');
    }
    if (p.jumping && !inp.j && p.vy < 0) { p.vy *= tune.jumpCut; p.jumping = false; }
    if (p.vy >= 0) p.jumping = false;
    p.vy = Math.min(p.vy + tune.gravity, tune.maxFall);

    // traps move first; a solid moving into the player crushes or pushes
    this.updateTraps();
    for (var k = 0; k < lv.traps.length; k++) {
      var tr = lv.traps[k];
      if (!tr.solid || !overlap(p, tr)) continue;
      if (tr.def.kill) { this.die('crush'); return; }
      if (tr.mvx > 0) p.x = tr.x + tr.w; else if (tr.mvx < 0) p.x = tr.x - p.w;
    }

    // move X
    var prev = { x: p.x, y: p.y };
    p.x += p.vx;
    if (p.x < 0) { p.x = 0; p.vx = 0; }
    if (p.x + p.w > VW) { p.x = VW - p.w; p.vx = 0; }
    var s = this.solids(p);
    for (var i = 0; i < s.length; i++) {
      var r = s[i];
      if (!overlap(p, r)) continue;
      if (prev.x + p.w <= r.x + 0.01) p.x = r.x - p.w;
      else if (prev.x >= r.x + r.w - 0.01) p.x = r.x + r.w;
      else continue;
      p.vx = 0;
      if (r.c === 'I') lv.revealed[r.tx + ',' + r.ty] = 1;
    }
    // move Y
    p.y += p.vy; p.onGround = false; p.on = null;
    s = this.solids(p);
    var spring = false;
    for (i = 0; i < s.length; i++) {
      r = s[i];
      if (!overlap(p, r)) continue;
      if (prev.y + p.h <= r.y + 0.01) {
        p.y = r.y - p.h; p.vy = 0; p.onGround = true; p.on = r.trap || null;
      } else if (prev.y >= r.y + r.h - 0.01) {
        p.y = r.y + r.h; if (p.vy < 0) p.vy = 0; p.jumping = false;
      } else continue;
      if (r.c === 'I') lv.revealed[r.tx + ',' + r.ty] = 1;
    }
    // springs: thin pads at the bottom of an 'S' tile; non-solid, launch on contact while falling/walking
    var sx0 = Math.floor(p.x / T), sx1 = Math.floor((p.x + p.w - 0.001) / T), sy = Math.floor((p.y + p.h - 1) / T);
    for (var sxx = sx0; sxx <= sx1; sxx++) {
      if (this.tileAt(sxx, sy) === 'S' && p.vy >= 0 && p.y + p.h >= sy * T + T - 12) spring = true;
    }
    if (spring) {
      p.vy = -tune.springVel; p.onGround = false; p.coyote = 0; p.jumping = false;
      this.ev('spring');
    }

    // triggers
    ptx = Math.floor((p.x + p.w / 2) / T);
    for (k = 0; k < lv.traps.length; k++) {
      tr = lv.traps[k];
      if (tr.state !== 'idle') continue;
      var tg = tr.def.trig, fire = false;
      if (tg.x && ptx >= tg.x[0] && ptx <= tg.x[1]) fire = true;
      if (tg.stand && p.onGround && p.on === tr) fire = true;
      if (fire && tg.air && p.onGround) fire = false;   // only when the player is mid-jump
      if (fire && tg.ground && !p.onGround) fire = false;
      if (fire) { tr.state = 'armed'; tr.timer = tr.def.delay || 0; if (!tr.timer) { tr.state = 'active'; this.ev('trap', { kind: tr.kind }); } }
    }

    // hazards
    var hb = { x: p.x + 2, y: p.y + 2, w: p.w - 4, h: p.h - 2 };
    var x0 = Math.floor(p.x / T), x1 = Math.floor((p.x + p.w) / T);
    var y0 = Math.floor(p.y / T), y1 = Math.floor((p.y + p.h) / T);
    for (var ty = y0; ty <= y1; ty++) for (var tx = x0; tx <= x1; tx++) {
      if (this.tileAt(tx, ty) === '^' && overlap(hb, { x: tx * T + 6, y: ty * T + 13, w: 18, h: 17 })) { this.die('spike'); return; }
    }
    for (k = 0; k < lv.traps.length; k++) {
      tr = lv.traps[k];
      if (tr.kind === 'spike' && tr.frac > 0.4) {
        var sh = 17 * tr.frac;
        if (overlap(hb, { x: tr.x + 6, y: tr.y + T - sh, w: tr.w - 12, h: sh })) { this.die('spike'); return; }
      }
      if (tr.kind === 'block' && tr.def.kill && tr.state === 'active' && overlap(hb, tr)) { this.die('crush'); return; }
    }
    if (p.y > VH + 30) { this.die('fall'); return; }

    // doors
    var pc = { x: p.x + p.w / 2, y: p.y + p.h / 2 };
    for (k = 0; k < lv.doors.length; k++) {
      var d = lv.doors[k];
      if (d.moving) {
        var ddx = d.tx - d.x, ddy = d.ty - d.y, dd = Math.sqrt(ddx * ddx + ddy * ddy);
        if (dd <= tune.doorSpeed) { d.x = d.tx; d.y = d.ty; d.moving = false; }
        else { d.x += ddx / dd * tune.doorSpeed; d.y += ddy / dd * tune.doorSpeed; }
      } else if (d.trigDist && d.pi < d.path.length) {
        var cx = d.x + d.w / 2 - pc.x, cy = d.y + d.h / 2 - pc.y;
        if (Math.sqrt(cx * cx + cy * cy) < d.trigDist) {
          d.tx = d.path[d.pi].x; d.ty = d.path[d.pi].y; d.pi++; d.moving = true;
          this.ev('doorrun');
        }
      }
      if (!d.moving && overlap(hb, { x: d.x + 6, y: d.y + 10, w: d.w - 12, h: d.h - 10 })) {
        if (d.fake) { this.die('fake'); return; }
        lv.status = 'won'; lv.timer = tune.winPause; this.ev('win'); return;
      }
    }
  };

  root.Sim = Sim;
  root.TILE = T; root.VW = VW; root.VH = VH;
  if (typeof module !== 'undefined') module.exports = { Sim: Sim };
})(typeof window !== 'undefined' ? window : globalThis);
