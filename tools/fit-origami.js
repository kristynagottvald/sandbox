// Fits the Wave File Without Fear creature models (SPECS in wave-file-without-fear/index.html) to the silhouettes of the Figma photos in wave-file-without-fear/img.
// usage: NODE_PATH=$(npm root -g) OUT=<dir> node tools/fit-origami.js <dragon|scorpion|spider|snake> [iterations] [seed]   (START=1 continues from OUT/fit_<name>.json)
// Writes OUT/fit_<name>.json: the best spec. Paste its numbers into SPECS. Keep one round: more rounds gain little and start to distort the shapes.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const [, , name, iters = '1500', seed = '1'] = process.argv;
const YAW = { scorpion: -0.16, dragon: -0.2, spider: -0.14, snake: -0.12 }[name];
const IMG = { scorpion: 'scorpion', dragon: 'dragon', spider: 'spider', snake: 'cobra' }[name];
const PORT = 8140 + Math.floor(Math.random() * 500);
const srv = http.createServer((q, r) => {
  let p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p += '/index.html';
  if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  const t = p.endsWith('.html') ? 'text/html' : p.endsWith('.webp') ? 'image/webp' : 'application/octet-stream';
  r.writeHead(200, { 'content-type': t }); fs.createReadStream(p).pipe(r);
});
(async () => {
  await new Promise((r) => srv.listen(PORT, r));
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1280, height: 792 } });
  pg.on('pageerror', (e) => console.log('ERR', e.message));
  await pg.goto(`http://localhost:${PORT}/wave-file-without-fear/index.html#clip`);
  await pg.waitForTimeout(900);
  const res = await pg.evaluate(async ([name, IMG, YAW, iters, seed, startSpec]) => {
    const O = Origami, W = 480, H = 360;
    // photo mask (paper only), 320x240
    const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = `img/creature-${IMG}.webp`; });
    const pc = document.createElement('canvas'); pc.width = 320; pc.height = 240; const pg2 = pc.getContext('2d'); pg2.drawImage(img, 0, 0, 320, 240);
    const pd = pg2.getImageData(0, 0, 320, 240).data, Q = new Uint8Array(320 * 240); let Ap = 0, cpx = 0, cpy = 0;
    for (let y = 0; y < 240; y++) for (let x = 0; x < 320; x++) { const p = y * 320 + x; if (pd[p * 4 + 3] > 128 && (pd[p * 4] + pd[p * 4 + 1] + pd[p * 4 + 2]) / 3 > 70) { Q[p] = 1; Ap++; cpx += x; cpy += y; } }
    cpx /= Ap; cpy /= Ap;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.style.cssText = 'position:fixed;left:-9999px;top:0;width:480px;height:360px';
    document.body.appendChild(cv);
    const sc = new O.Scene(cv, { creature: name, form: 'T2', shadow: null, yaw: YAW, zoom: 0.8, center: true, centerAmt: 1, centerX: 0.5, centerY: 0.5, cx: 0.5, cy: 0.5, fov: 1.25, sway: 0 });
    const g = cv.getContext('2d');
    const score = (spec) => {
      O.rebuild(name, spec); sc.set(name, 'T2'); sc.draw(0, 0);
      const d = g.getImageData(0, 0, W, H).data; let Am = 0, cx = 0, cy = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 24) { Am++; cx += x; cy += y; }
      if (Am < 500) return 0;
      cx /= Am; cy /= Am; const s = Math.sqrt(Am / Ap); let I = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 24) {
        const qx = Math.round(cpx + (x - cx) / s), qy = Math.round(cpy + (y - cy) / s);
        if (qx >= 0 && qx < 320 && qy >= 0 && qy < 240 && Q[qy * 320 + qx]) I++;
      }
      return I / (2 * Am - I);
    };
    // seeded rng
    let st = seed >>> 0 || 1; const rnd = () => ((st = Math.imul(st ^ (st >>> 15), 2246822519) ^ Math.imul(st ^ (st >>> 13), 3266489917), (st >>> 0) / 4294967296));
    const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.7;
    const orig = JSON.parse(JSON.stringify(startSpec || O.SPECS[name]));
    let cur = JSON.parse(JSON.stringify(orig));
    // mutable parameters: [getter, setter, scale, lo, hi]
    const params = [];
    const addNum = (arr, i, scale, rel) => { const v0 = arr[i]; const lo = rel ? v0 * 0.55 : v0 - rel0(scale), hi = rel ? v0 * 1.7 : v0 + rel0(scale); params.push({ arr, i, scale, lo: rel ? Math.min(lo, hi) : lo, hi: rel ? Math.max(lo, hi) : hi, v0 }); };
    const rel0 = (s) => s * 6;
    const walk = (spec) => {
      for (const d of Object.values(spec.parts)) {
        if (d[0] === 'limb') { d[1].forEach((p) => { addNum(p, 0, 14); addNum(p, 1, 14); }); d[2].forEach((r, i) => { if (r > 0) addNum(d[2], i, 5, true); }); }
        else if (d[0] === 'panel') { d[1].forEach((p) => { addNum(p, 0, 14); addNum(p, 1, 14); }); }
        else if (d[0] === 'dome') { addNum(d[1], 0, 12); addNum(d[1], 1, 12); d[2].forEach((p) => { addNum(p, 0, 14); addNum(p, 1, 14); }); d[3].forEach((r, i) => addNum(d[3], i, 8, true)); }
        else if (d[0] === 'ring') { d[1].forEach((p) => { addNum(p, 0, 0.03); addNum(p, 1, 0.03); }); }
      }
    };
    walk(cur);
    let curS = score(cur), best = curS, bestSpec = JSON.parse(JSON.stringify(cur)); const start = curS;
    const log = [start];
    for (let it = 0; it < iters; it++) {
      const T = 0.004 * (1 - it / iters);
      const k = 1 + Math.floor(rnd() * 3), saved = [];
      for (let m = 0; m < k; m++) {
        const p = params[Math.floor(rnd() * params.length)]; saved.push([p, p.arr[p.i]]);
        const sc2 = p.scale * (rnd() < 0.3 ? 0.3 : 1);
        p.arr[p.i] = Math.max(p.lo, Math.min(p.hi, p.arr[p.i] + gauss() * sc2));
      }
      const s = score(cur);
      if (s >= curS - T * rnd()) { curS = s; if (s > best) { best = s; bestSpec = JSON.parse(JSON.stringify(cur)); } }
      else for (const [p, v] of saved.reverse()) p.arr[p.i] = v;
      if (it % 250 === 0) log.push([it, +curS.toFixed(3), +best.toFixed(3)]);
    }
    return { start, best, log, spec: bestSpec };
  }, [name, IMG, YAW, +iters, +seed, process.env.START ? JSON.parse(fs.readFileSync(path.join(process.env.OUT || __dirname, `fit_${name}.json`))) : null]);
  console.log(name, 'start', res.start.toFixed(3), 'best', res.best.toFixed(3), JSON.stringify(res.log));
  fs.writeFileSync(path.join(process.env.OUT || __dirname, `fit_${name}.json`), JSON.stringify(res.spec));
  await b.close(); srv.close();
})();
