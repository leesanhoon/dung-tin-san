// Node playtest harness: node tools/sim-test.js [level] [script]
// Script: space-separated segments like R30 RJ12 N10 L5 (keys R/L/J, frame count).
global.window = undefined;
require('../game/config.js');
require('../game/levels.js');
var Sim = require('../game/logic.js').Sim;

function run(levelIdx, script, opts) {
  opts = opts || {};
  var sim = new Sim(globalThis.LEVELS, globalThis.tune);
  sim.load(levelIdx);
  var segs = script.trim().split(/\s+/).filter(Boolean).map(function (s) {
    var m = s.match(/^([RLJN]+)(\d+)$/); if (!m) throw new Error('bad seg ' + s);
    return { k: m[1], n: +m[2] };
  });
  var trace = [], result = 'timeout', f = 0;
  outer:
  for (var i = 0; i < segs.length; i++) {
    for (var n = 0; n < segs[i].n; n++) {
      var k = segs[i].k;
      sim.step({ r: k.indexOf('R') >= 0, l: k.indexOf('L') >= 0, j: k.indexOf('J') >= 0 });
      f++;
      var lv = sim.lv;
      var evs = lv.events.map(function (e) { return e.type + (e.reason ? ':' + e.reason : ''); });
      if (opts.trace && (f % (opts.every || 10) === 0 || evs.length)) {
        trace.push(f + ' x' + (lv.p.x | 0) + ' y' + (lv.p.y | 0) + ' t' + Math.floor((lv.p.x + 10) / 30) + (lv.p.onGround ? ' G' : '') + (evs.length ? ' ' + evs.join(',') : ''));
      }
      if (evs.some(function (e) { return e.indexOf('die') === 0; })) { result = 'died:' + evs.filter(function (e) { return e.indexOf('die') === 0; })[0] + '@' + f + ' x' + (lv.p.x | 0); break outer; }
      if (evs.indexOf('win') >= 0) { result = 'win@' + f; break outer; }
    }
  }
  return { result: result, trace: trace };
}
module.exports = run;
if (require.main === module) {
  var r = run(+process.argv[2], process.argv[3], { trace: process.argv[4] !== 'q', every: +(process.argv[5] || 10) });
  console.log(r.trace.join('\n'));
  console.log('RESULT', r.result);
}
