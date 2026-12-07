// Mobile control test: real touch events via CDP on phone-sized viewports.
const { chromium } = require('playwright-core');
const EV = '/home/leesanhoon/projects/dung-tin-san/game/evidence/';
const DEVICES = [
  ['iphone-se-land', 667, 375], ['iphone14-land', 844, 390], ['android-land', 915, 412],
  ['iphone14-portrait', 390, 844], ['iphone-se-portrait', 375, 667]
];
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'], executablePath: process.env.CHS });
  const out = [], errs = [];
  for (const [name, w, h] of DEVICES) {
    const m = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
    m.on('pageerror', e => errs.push(name + ': ' + e.message));
    await m.goto('http://localhost:8765/index.html?scene=play&level=1');
    await m.waitForTimeout(1200);
    const cdp = await m.context().newCDPSession(m);
    const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const box = async id => m.locator('#' + id).boundingBox();
    const L = await box('tl'), R = await box('tr'), J = await box('tj'), C = await box('c');
    const c = bx => ({ x: bx.x + bx.width / 2, y: bx.y + bx.height / 2 });
    const st = () => m.evaluate(() => ({ x: game.state.p.x, y: game.state.p.y, g: game.state.p.onGround }));
    // 1) hold right
    let s0 = await st(); await T('touchStart', [{ ...c(R), id: 1 }]); await m.waitForTimeout(400);
    let s1 = await st();
    // 2) slide finger to left without lifting
    await T('touchMove', [{ ...c(L), id: 1 }]); await m.waitForTimeout(400);
    let s2 = await st();
    // 3) second finger jumps while first still holds
    await T('touchStart', [{ ...c(L), id: 1 }, { ...c(J), id: 2 }]); await m.waitForTimeout(150);
    let s3 = await st();
    await T('touchEnd', []); await m.waitForTimeout(300);
    // 4) tap near (not on) the right button edge: zone should still catch it
    await m.evaluate(() => game.start(0)); await m.waitForTimeout(300);
    let s4 = await st();
    await T('touchStart', [{ x: R.x + R.width + 25, y: R.y - 20, id: 3 }]); await m.waitForTimeout(300); await T('touchEnd', []);
    let s5 = await st();
    await m.evaluate(() => game.start(0)); await m.waitForTimeout(500);
    await m.screenshot({ path: EV + 'mobile-' + name + '.png' });
    const overlapCanvas = (bx) => !(bx.x + bx.width <= C.x || bx.x >= C.x + C.width || bx.y + bx.height <= C.y || bx.y >= C.y + C.height);
    out.push({
      name, btn: [L.width | 0, L.height | 0, J.width | 0], canvas: [C.width | 0, C.height | 0],
      right: (s1.x - s0.x) | 0, slideLeft: (s2.x - s1.x) | 0, jumpWhileMoving: s3.y < s2.y - 3,
      nearMiss: (s5.x - s4.x) | 0, coversGame: overlapCanvas(L) || overlapCanvas(R) || overlapCanvas(J)
    });
    // menu still tappable on title (zones must not swallow taps)
    await m.evaluate(() => { game.scene = 'title'; }); await m.waitForTimeout(200);
    const sc = await m.evaluate(() => { const cv = document.getElementById('c').getBoundingClientRect(); return { x: cv.left + cv.width * (180 + 52) / 960, y: cv.top + cv.height * (206 + 38) / 540 }; });
    await T('touchStart', [{ ...sc, id: 9 }]); await T('touchEnd', []); await m.waitForTimeout(200);
    out[out.length - 1].menuTap = await m.evaluate(() => game.scene);
    await m.close();
  }
  console.log(out.map(o => JSON.stringify(o)).join('\n'));
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
