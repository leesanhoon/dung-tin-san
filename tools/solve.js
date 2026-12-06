// Beam-search solver: proves each level is beatable with real inputs.
// node tools/solve.js [levelIdx|all]
global.window = undefined;
require('../game/config.js');
require('../game/levels.js');
var Sim = require('../game/logic.js').Sim;

function clone(o) {
  if (o === null || typeof o !== 'object') return o;
  if (Array.isArray(o)) return o.map(clone);
  var c = {};
  for (var k in o) c[k] = (k === 'def') ? o[k] : clone(o[k]);
  return c;
}
var ACTS = [
  { r: 1 }, { r: 1, j: 1 }, { l: 1 }, { l: 1, j: 1 }, {}, { j: 1 }
];
var NAMES = ['R', 'RJ', 'L', 'LJ', 'N', 'J'];
var CH = 5; // frames per decision

function score(sim) {
  var lv = sim.lv, p = lv.p, best = -1e9;
  lv.doors.forEach(function (d) {
    if (d.fake) return;
    var dx = d.x + 15 - (p.x + 10), dy = d.y + 30 - (p.y + 12);
    var s = -Math.sqrt(dx * dx + dy * dy) + d.pi * 2000;
    if (s > best) best = s;
  });
  return best;
}

function solve(idx, opts) {
  opts = opts || {};
  var root = new Sim(globalThis.LEVELS, globalThis.tune);
  root.load(idx);
  var beam = [{ lv: clone(root.lv), path: [] }];
  var W = opts.width || 300, D = opts.depth || 260;
  for (var depth = 0; depth < D; depth++) {
    var next = [], seen = {};
    for (var b = 0; b < beam.length; b++) {
      for (var a = 0; a < ACTS.length; a++) {
        var sim = new Sim(globalThis.LEVELS, globalThis.tune);
        sim.levelIdx = idx; sim.levelDeaths = [0]; sim.levelDeaths[idx] = 0;
        sim.lv = clone(beam[b].lv);
        var dead = false, won = false;
        for (var f = 0; f < CH; f++) {
          sim.step(ACTS[a]);
          var evs = sim.lv.events.map(function (e) { return e.type; });
          if (evs.indexOf('die') >= 0) { dead = true; break; }
          if (evs.indexOf('win') >= 0) { won = true; break; }
        }
        if (dead) continue;
        var path = beam[b].path.concat(a);
        if (won) return { ok: true, frames: (path.length) * CH, path: path };
        var p = sim.lv.p;
        var trapSig = sim.lv.traps.map(function (t) { return t.state[0] + ((t.x / 15) | 0) + ',' + ((t.y / 15) | 0); }).join('|');
        var doorSig = sim.lv.doors.map(function (d) { return d.pi + ',' + ((d.x / 30) | 0); }).join('|');
        var key = ((p.x / 4) | 0) + ',' + ((p.y / 4) | 0) + ',' + ((p.vy / 2) | 0) + ',' + ((p.vx / 2) | 0) + ',' + sim.lv.invert + ',' + trapSig + ',' + doorSig;
        if (seen[key]) continue; seen[key] = 1;
        next.push({ lv: sim.lv, path: path, s: score(sim) + Math.random() * 3 });
      }
    }
    if (!next.length) return { ok: false, reason: 'all dead at depth ' + depth };
    next.sort(function (x, y) { return y.s - x.s; });
    // keep diversity: top W/2 by score + random sample of rest
    var keep = next.slice(0, W / 2), rest = next.slice(W / 2);
    for (var i = 0; i < W / 2 && rest.length; i++) keep.push(rest.splice((Math.random() * rest.length) | 0, 1)[0]);
    beam = keep;
  }
  return { ok: false, reason: 'depth limit, best score ' + (beam[0] && beam[0].s | 0) };
}

function compress(path) {
  var out = [], last = null, n = 0;
  path.forEach(function (a) { if (a === last) n++; else { if (last !== null) out.push(NAMES[last] + n * CH); last = a; n = 1; } });
  if (last !== null) out.push(NAMES[last] + n * CH);
  return out.join(' ');
}
module.exports = { solve: solve, compress: compress };
if (require.main === module) {
  var arg = process.argv[2] || 'all';
  var list = arg === 'all' ? globalThis.LEVELS.map(function (_, i) { return i; }) : [+arg];
  list.forEach(function (i) {
    var t0 = Date.now(), r = solve(i);
    console.log('L' + (i + 1), r.ok ? 'SOLVED ' + r.frames + 'f' : 'FAIL ' + r.reason, ((Date.now() - t0) / 1000).toFixed(1) + 's');
    if (r.ok) console.log('   ', compress(r.path));
  });
}
