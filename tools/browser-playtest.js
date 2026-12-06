// Browser playtest: replays solver input for each level through real key events, takes screenshots.
const { chromium } = require('playwright-core');
const path = require('path');
const ROOT = '/home/leesanhoon/projects/dung-tin-san';
const { solve } = require('./solve.js');
const EV = ROOT + '/game/evidence/';
const ACTS = [{ r: 1 }, { r: 1, j: 1 }, { l: 1 }, { l: 1, j: 1 }, {}, { j: 1 }];
(async () => {
  const sols = [];
  for (let i = 0; i < 10; i++) { let r = solve(i); if (!r.ok) r = solve(i); sols.push(r.ok ? r.path : null); }
  const b = await chromium.launch({ args: ['--no-sandbox'], executablePath: process.env.CHS });
  const pg = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('http://localhost:8765/index.html?manual=1');
  await pg.waitForFunction(() => window.game && window.game.fontsReady());
  await pg.evaluate(() => document.fonts.ready);
  await pg.evaluate(() => { game.save.unlocked = 4; game.step(60, true); });
  await pg.screenshot({ path: EV + 'title.png' });
  const report = [];
  for (let i = 0; i < 10; i++) {
    const r = await pg.evaluate(({ i, sol, ACTS }) => {
      const g = window.game; g.start(i);
      const set = a => { g.hold('ArrowRight', !!a.r); g.hold('ArrowLeft', !!a.l); g.hold('Space', !!a.j); };
      let deaths0 = g.sim.deaths, out = 'stuck', shot = null, f = 0;
      for (const a of sol) {
        set(ACTS[a]);
        for (let k = 0; k < 5; k++) {
          g.step(1, false); f++;
          if (g.sim.deaths > deaths0) { out = 'died'; break; }
          if (g.state.status === 'won' || g.sim.levelIdx !== i || g.scene === 'end') { out = 'won'; break; }
        }
        if (out !== 'stuck') break;
      }
      set({});
      return { out, f };
    }, { i, sol: sols[i], ACTS });
    report.push('L' + (i + 1) + ' ' + r.out + ' ' + r.f + 'f');
  }
  // mid-trap screenshots: L1 just after collapse, L2 door running, L5 flipped
  async function snap(level, frames, file) {
    await pg.evaluate(({ level, frames }) => {
      const g = window.game; g.start(level);
      g.hold('ArrowRight', true);
      for (let k = 0; k < frames; k++) { g.step(1, false); }
      g.hold('ArrowRight', false); g.step(1, true);
    }, { level, frames });
    await pg.screenshot({ path: EV + file });
  }
  await snap(0, 80, 'l1-collapse.png');
  await snap(0, 105, 'l1-death.png');
  await snap(6, 20, 'l7.png');
  await snap(7, 5, 'l8.png');
  await snap(5, 40, 'l6.png');
  await snap(3, 30, 'l4.png');
  await snap(8, 90, 'l9-ceiling.png');
  // end screen
  await pg.evaluate(() => { const g = window.game; g.start(9); g.sim.finished = true; g.scene = 'end'; for (let k = 0; k < 240; k++) g.step(1, false); g.step(1, true); });
  await pg.screenshot({ path: EV + 'end.png' });
  // touch layout
  const m = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  m.on('pageerror', e => errs.push('mobile: ' + e.message));
  await m.goto('http://localhost:8765/index.html?scene=play&level=4');
  await m.waitForTimeout(1500);
  await m.screenshot({ path: EV + 'mobile.png' });
  // real-time loop sanity: hold right in non-manual mode for 1s
  const rt = await m.evaluate(() => new Promise(res => { const x0 = game.state.p.x; game.hold('ArrowRight', true); setTimeout(() => res({ moved: game.state.p.x - x0, scene: game.scene }), 1000); }));
  console.log(report.join('\n'));
  console.log('realtime', JSON.stringify(rt));
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
