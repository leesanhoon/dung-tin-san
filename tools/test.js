// Regression tests: node tools/test.js
global.window = undefined;
require('../game/config.js');
require('../game/levels.js');
var Sim = require('../game/logic.js').Sim;
var fails = 0;
function check(name, ok, info) { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++; }

// Bug: holding a direction across a control-flip boundary made the hero jitter forever
// (flip -> pushed back across the line -> unflip -> pushed forward -> flip ...).
LEVELS.forEach(function (def, idx) {
  if (!def.zones) return;
  [{ r: 1 }, { l: 1 }].forEach(function (inp) {
    // walk to just before each zone boundary, then hold the given key for 3s
    def.zones.forEach(function (z) {
      var sim = new Sim(LEVELS, tune); sim.load(idx);
      var p = sim.lv.p;
      p.x = z.at * 30 - 25; p.y = (def.start[1] + 1) * 30 - p.h; // stand next to the line
      // find floor at that x
      while (sim.tileAt(Math.floor((p.x + 10) / 30), Math.floor((p.y + p.h) / 30)) !== '#' && p.y < 500) p.y += 30;
      var flips = 0;
      for (var f = 0; f < 180 && sim.lv.status === 'play'; f++) {
        sim.step(inp);
        flips += sim.lv.events.filter(function (e) { return e.type === 'flip'; }).length;
      }
      check('L' + (idx + 1) + ' zone@' + z.at + ' hold ' + Object.keys(inp)[0] + ': no flip-flop', flips <= def.zones.length, flips + ' flips');
    });
  });
});

// Every level must be beatable (beam-search solver).
var solve = require('./solve.js').solve;
LEVELS.forEach(function (_, i) {
  var r = solve(i); if (!r.ok) r = solve(i);
  check('L' + (i + 1) + ' solvable', r.ok, r.ok ? r.frames + 'f' : r.reason);
});
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
