// Difficulty proxy: take a solver solution and replay it with human-like timing noise.
// Lower survival = tighter level. node tools/difficulty.js [trials]
global.window = undefined;
require('../game/config.js');
require('../game/levels.js');
var Sim = require('../game/logic.js').Sim;
var solve = require('./solve.js').solve;
var ACTS = [{ r: 1 }, { r: 1, j: 1 }, { l: 1 }, { l: 1, j: 1 }, {}, { j: 1 }];
var N = +(process.argv[2] || 150);
function seg(path) { var out = []; path.forEach(function (a) { var l = out[out.length - 1]; if (l && l.a === a) l.n += 5; else out.push({ a: a, n: 5 }); }); return out; }
function replay(idx, segs, jitter) {
  var sim = new Sim(LEVELS, tune); sim.load(idx);
  for (var i = 0; i < segs.length; i++) {
    var n = Math.max(1, segs[i].n + (jitter ? Math.round((Math.random() * 2 - 1) * jitter) : 0));
    for (var f = 0; f < n; f++) {
      sim.step(ACTS[segs[i].a]);
      var ev = sim.lv.events.map(function (e) { return e.type; });
      if (ev.indexOf('die') >= 0) return false;
      if (ev.indexOf('win') >= 0) return true;
    }
  }
  for (f = 0; f < 120; f++) { sim.step({}); if (sim.lv.events.some(function (e) { return e.type === 'win'; })) return true; if (sim.lv.status !== 'play') return false; }
  return false;
}
var tot = 0;
LEVELS.forEach(function (_, i) {
  var best = 0;
  for (var k = 0; k < 3; k++) {
    var r = solve(i); if (!r.ok) continue;
    var s = seg(r.path), ok = 0;
    for (var t = 0; t < N; t++) if (replay(i, s, 3)) ok++;
    best = Math.max(best, ok / N);
  }
  tot += best;
  console.log('L' + (i + 1) + ' survive@±3f ' + (best * 100).toFixed(0) + '%');
});
console.log('avg ' + (tot / LEVELS.length * 100).toFixed(0) + '%');
