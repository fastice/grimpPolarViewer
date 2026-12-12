// 3D view (Greenland annual, Jakobshavn): "Show this map in 3D" drapes the map over the GrIMP DEM; the view is drawn,
// typed azimuth, tilt and vertical exaggeration change it, BedMachine's bed shows under a see-through surface or takes
// the map, the surface or bed can be colored by height, opt-in flow traces move over it, a drag of the view updates the azimuth and tilt boxes, and Close removes
// it; a flight path drawn on the surface is flown and recorded, and a preset one remakes the view around it. Also on a phone.
import { openViewer, catalogs, check, toMap, zoomTo, hidden, text, sleep, shot, finish } from './lib.mjs';

const until = async (p, fn, secs = 120) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const pixels = p => p.evaluate(() => { const c = document.getElementById('d3Canvas'), x = document.createElement('canvas'); x.width = 64; x.height = 48;
  const g = x.getContext('2d'); g.drawImage(c, 0, 0, 64, 48); return Array.from(g.getImageData(0, 0, 64, 48).data); });
const spread = a => { let lo = 255, hi = 0; for (let i = 0; i < a.length; i += 4) { const v = a[i] + a[i + 1] + a[i + 2]; lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo; };
const diff = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
for (const opts of [{}, { width: 390, height: 844, mobile: true }]) {
  const phone = !!opts.mobile, tag = phone ? 'phone: ' : '', k = phone ? 0.25 : 1;  // the phone's view is smaller: smaller changes
  const { browser, page: p } = await openViewer(catalogs.glAnnual, opts);
  if (phone) await p.evaluate(() => document.getElementById('panelToggle').click());
  await zoomTo(p, await toMap(p, -49.6, 69.15), 60e3); await sleep(3000);
  check(`${tag}the 3D view section is shown in Greenland`, !(await hidden(p, 'd3Sec')));
  await p.evaluate(() => { document.getElementById('d3Sec').open = true; document.getElementById('d3Show').click(); });
  const ok = await until(p, () => /DEM cells/.test(document.getElementById('d3Note').textContent) || /Could not/.test(document.getElementById('d3Note').textContent));
  check(`${tag}the view is made`, ok && /DEM cells/.test(await text(p, 'd3Note')) && !(await hidden(p, 'd3View')), await text(p, 'd3Note'));
  await sleep(500);
  const lay = await p.evaluate(() => { const v = document.getElementById('d3View').getBoundingClientRect(), c = document.querySelector('.d3Ctl').getBoundingClientRect();
    return { widths: [...document.querySelectorAll('.d3Ctl > button')].map(b => Math.round(b.getBoundingClientRect().width)), full: v.top <= 0 && v.left <= 0 && v.width >= innerWidth && v.height >= innerHeight, ctlH: Math.round(c.height), azShown: document.getElementById('d3Az').offsetParent !== null, vh: innerHeight }; });
  if (phone) {
    check('phone: the 3D view fills the screen, its controls folded to one short row', lay.full && !lay.azShown && lay.ctlH < 50, lay);
    await shot(p, 'drape3dPhoneFolded');
    await p.click('#d3Toggle'); await sleep(300);
    check('phone: Controls unfolds the settings', await p.$eval('#d3Az', e => e.offsetParent !== null));
  } else check('desktop: the settings start unfolded', lay.azShown, lay);
  const a = await pixels(p);
  check(`${tag}the view is drawn (not blank)`, spread(a) > 100, spread(a));
  await shot(p, phone ? 'drape3dPhone' : 'drape3d');
  await p.$eval('#d3Az', e => { e.value = 120; e.dispatchEvent(new Event('input')); }); await sleep(300);
  const b = await pixels(p);
  check(`${tag}a typed azimuth turns the view`, diff(a, b) > 5, diff(a, b));
  await p.$eval('#d3Ex', e => { e.value = 20; e.dispatchEvent(new Event('input')); }); await p.$eval('#d3Tilt', e => { e.value = 70; e.dispatchEvent(new Event('input')); }); await sleep(300);
  const c = await pixels(p);
  check(`${tag}typed tilt and exaggeration change it`, diff(b, c) > k * 5, diff(b, c));
  check(`${tag}the bed is read and moved to the DEM's heights`, /Bed: BedMachine Greenland v7, raised -?\d+ m/.test(await text(p, 'd3Note')), await text(p, 'd3Note'));
  await p.select('#d3Mode', 'both'); await sleep(300);
  const d = await pixels(p);
  check(`${tag}the surface over the bed: opacity shown, the view changes`, !(await hidden(p, 'd3OpRow')) && diff(c, d) > k * 3, diff(c, d));
  await shot(p, phone ? 'drape3dBedPhone' : 'drape3dBed');
  await p.$eval('#d3Op', e => { e.value = 0.2; e.dispatchEvent(new Event('input')); }); await sleep(300);
  const f = await pixels(p);
  check(`${tag}a lower opacity shows more of the bed`, diff(d, f) > k * 2, diff(d, f));
  await p.$eval('#d3Raise', e => { e.value = 500; e.dispatchEvent(new Event('input')); }); await sleep(300);
  const r5 = await pixels(p);
  check(`${tag}raising the surface pulls it off the bed`, !(await hidden(p, 'd3RaiseRow')) && diff(f, r5) > k * 2, diff(f, r5));
  if (!phone) await shot(p, 'drape3dRaised');
  await p.$eval('#d3Raise', e => { e.value = 0; e.dispatchEvent(new Event('input')); }); await sleep(300);
  await p.select('#d3Mode', 'bed'); await sleep(300);
  const g = await pixels(p);
  check(`${tag}the map on the bed: opacity and color bar hidden, the view changes`, (await hidden(p, 'd3OpRow')) && (await hidden(p, 'd3RaiseRow')) && (await hidden(p, 'd3Legend')) && diff(f, g) > k * 3, diff(f, g));
  if (!phone) await shot(p, 'drape3dOnBed');
  await p.select('#d3Mode', 'bedColors'); await sleep(300);
  const bc = await pixels(p);
  check(`${tag}the bed colored by height: its color bar shown, the view changes`, !(await hidden(p, 'd3Legend')) && diff(g, bc) > k * 3, diff(g, bc));
  if (!phone) await shot(p, 'drape3dBedColors');
  await p.select('#d3Mode', 'surfaceColors'); await sleep(300);
  const sc = await pixels(p);
  check(`${tag}the surface colored by height: the view changes`, !(await hidden(p, 'd3Legend')) && diff(bc, sc) > k * 3, diff(bc, sc));
  if (!phone) await shot(p, 'drape3dSurfaceColors');
  await p.$eval('#d3LegendOn', e => e.click()); await sleep(200);
  const legendOff = await hidden(p, 'd3Legend');
  await p.$eval('#d3LegendOn', e => e.click()); await sleep(200);
  check(`${tag}Color bar hides and shows the color bar`, legendOff && !(await hidden(p, 'd3Legend')));
  const lb = await p.$eval('#d3Legend', e => { const b = e.getBoundingClientRect(); return [b.left, b.top]; });
  await p.mouse.move(lb[0] + 20, lb[1] + 8); await p.mouse.down(); await p.mouse.move(lb[0] - 80, lb[1] - 150, { steps: 5 }); await p.mouse.up(); await sleep(200);
  const la = await p.$eval('#d3Legend', e => { const b = e.getBoundingClientRect(); return [b.left, b.top]; });
  check(`${tag}a drag moves the color bar`, Math.abs(la[0] - lb[0] + 100) < 3 && Math.abs(la[1] - lb[1] + 158) < 3, { before: lb, after: la });
  await p.select('#d3Mode', 'surface');
  check(`${tag}Flow traces offered for a velocity product`, !(await hidden(p, 'd3DotsRow')));
  await p.click('#d3DotsOn'); await sleep(2500);
  const m1 = await pixels(p); await sleep(700); const m2 = await pixels(p);
  check(`${tag}ticked, the traces move`, diff(m1, m2) > k * 0.03, diff(m1, m2));  // long trails: only their ends change a frame
  if (!phone) await shot(p, 'drape3dDots');
  await p.click('#d3DotsOn'); await sleep(500);
  const s1 = await pixels(p); await sleep(700); const s2 = await pixels(p);
  check(`${tag}unticked, they stop`, diff(s1, s2) === 0, diff(s1, s2));
  if (!phone) {
    // Video: with a turn set, turns the view by that much over the seconds set, stops by itself and saves the video
    // (caught as it is saved). Software WebGL draws the traces too slowly to record them here: their row hidden first.
    await p.evaluate(() => { const make = URL.createObjectURL, click = HTMLAnchorElement.prototype.click;
      URL.createObjectURL = b => { window.blob = b; return make(b); };
      HTMLAnchorElement.prototype.click = function () { if (window.blob && /\.(mp4|webm)$/.test(this.download)) { window.saved = { size: window.blob.size, type: window.blob.type, name: this.download }; return; } click.call(this); }; });
    const az1 = await p.$eval('#d3Az', e => +e.value);
    await p.$eval('#d3DotsRow', e => { e.hidden = true; });
    await p.$eval('#d3RecSecs', e => { e.value = 2; }); await p.$eval('#d3RecTurn', e => { e.value = 90; });
    await p.click('#d3Rec');
    let vid; for (let i = 0; i < 60 && !vid; i++) { await sleep(500); vid = await p.evaluate(() => window.saved); }
    const az2 = await p.$eval('#d3Az', e => +e.value);
    check('Video: a 90 degree turn over 2 s turns the view by 90 degrees and saves the video', vid?.size > 10000 && /\.(mp4|webm)$/.test(vid.name) && Math.abs((az2 - az1 + 360) % 360 - 90) <= 2 && await text(p, 'd3Rec') === 'Video', { az1, az2, vid });
    // and with flow traces offered but not ticked, leaves them off and counts the seconds until a second click stops it
    await p.$eval('#d3DotsRow', e => { e.hidden = false; });
    await p.$eval('#d3RecSecs', e => { e.value = 60; }); await p.$eval('#d3RecTurn', e => { e.value = 0; });
    await p.click('#d3Rec');
    await p.waitForFunction(() => /^Stop/.test(document.getElementById('d3Rec').textContent), { timeout: 120000, polling: 500 }).catch(() => {});
    const during = { label: await text(p, 'd3Rec'), dots: await p.$eval('#d3DotsOn', e => e.checked) };
    await p.click('#d3Rec');
    const stopped = await until(p, () => document.getElementById('d3Rec').textContent === 'Video', 60);
    check('Video leaves unticked flow traces off, counts the seconds, and a second click stops it', !during.dots && /^Stop \d+ s$/.test(during.label) && stopped, during);
    await p.$eval('#d3Az', (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, az1);
    await shot(p, 'drape3dTurned');
    const r = await p.$eval('#d3Canvas', e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await p.mouse.move(r[0], r[1]); await p.mouse.down(); await p.mouse.move(r[0] + 150, r[1] + 40, { steps: 10 }); await p.mouse.up(); await sleep(300);
    const az = await p.$eval('#d3Az', e => +e.value);
    check('a drag turns the view and updates the azimuth box', az !== 120, az);
  }
  // Sharpen: with most of the area in sight it makes the same area on twice the DEM cells, then (at the most) asks to
  // zoom in first; zoomed in, the view is made again for the part in sight, on finer DEM cells, at the same azimuth
  const cellsOf = async () => +(/cells of (\d+) m/.exec(await text(p, 'd3Note')) || [])[1];
  await p.$eval('#d3Tilt', e => { e.value = 20; e.dispatchEvent(new Event('input')); }); await sleep(300);
  const cellsA = await cellsOf();
  await p.click('#d3Sharpen'); await sleep(300);
  for (let i = 0; i < 300 && !(await cellsOf() < cellsA); i++) await sleep(1000);
  const cellsB = await cellsOf();
  check(`${tag}Sharpen with the whole area in sight makes it on twice the DEM cells`, Math.abs(cellsB / cellsA - 0.5) < 0.02, { cellsA, cellsB });
  await p.click('#d3Sharpen'); await sleep(300);
  check(`${tag}again, at the most cells, it asks to zoom in first`, /Zoom in first|zoom in first/.test(await text(p, 'd3ShareNote')), await text(p, 'd3ShareNote'));
  const cells0 = await cellsOf(), az0 = await p.$eval('#d3Az', e => e.value);
  for (let i = 0; i < (phone ? 10 : 5); i++) await p.click('#d3ZoomIn');  // a phone's narrow view starts farther back
  await sleep(300); await p.click('#d3Sharpen'); await sleep(300);
  const said = await text(p, 'd3ShareNote');
  for (let i = 0; i < 120 && !(await cellsOf() < cells0); i++) await sleep(1000);
  const cells1 = await cellsOf();
  check(`${tag}zoomed in, Sharpen makes the part in sight on finer cells at the same azimuth`, cells1 < 0.8 * cells0 && !(await hidden(p, 'd3View')) && await p.$eval('#d3Az', e => e.value) === az0,
    { said, cells0, cells1 });
  if (!phone) await shot(p, 'drape3dSharpened');
  const z0 = await pixels(p); await p.click('#d3ZoomIn'); await p.click('#d3ZoomIn'); await sleep(300);
  const z1 = await pixels(p);
  check(`${tag}+ zooms in (the view changes)`, diff(z0, z1) > k * 3, diff(z0, z1));
  await p.click('#d3ZoomOut'); await p.click('#d3ZoomOut'); await sleep(300);
  if (!phone) {
    // Flight path: Draw path, three clicks on the surface and Done make a path; Fly flies it (the view changes, looking
    // forward and down at the ground ahead) and comes back to Fly; Video records the flight; Clear path removes it.
    // Done makes the 3D view again around the path, and Clear path goes back to the area before it
    const cv = await p.$eval('#d3Canvas', e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
    const remade = () => p.waitForFunction(() => !document.getElementById('d3PathPick').disabled, { timeout: 300000, polling: 500 }).catch(() => {});
    const area = () => p.evaluate(() => window.grimpViewer.map.getView().calculateExtent().map(Math.round).join()), area0 = await area();
    await p.click('#d3PathBtn');
    for (const [fx, fy] of [[0.3, 0.7], [0.5, 0.55], [0.7, 0.65]]) { await p.mouse.click(cv[0] + cv[2] * fx, cv[1] + cv[3] * fy); await sleep(300); }
    const drawn = await text(p, 'd3ShareNote');
    await p.click('#d3PathBtn'); await sleep(300); await remade();
    const area1 = await area();
    check('Draw path: three clicks on the surface and Done make a path and the view around it, Fly offered', /^3 points/.test(drawn) && area1 !== area0
      && /DEM cells/.test(await text(p, 'd3Note')) && await text(p, 'd3PathBtn') === 'Clear path' && !(await hidden(p, 'd3Fly')), { drawn, area0, area1 });
    await shot(p, 'drape3dPath');
    const h0 = await pixels(p); await p.click('#d3PathHide'); await sleep(300); const h1 = await pixels(p), hid = await text(p, 'd3PathHide');
    await p.click('#d3PathHide'); await sleep(300);
    check('Hide path hides it (the view changes) and offers Show path; again shows it', diff(h0, h1) > 0.02 && hid === 'Show path' && await text(p, 'd3PathHide') === 'Hide path', { d: diff(h0, h1), hid });
    const secs = await p.$eval('#d3RecSecs', e => +e.value), f0 = await pixels(p);
    await p.$eval('#d3RecSecs', e => { e.value = 2; }); await p.$eval('#d3DotsRow', e => { e.hidden = true; });  // no traces: see the Video checks
    await p.click('#d3Fly');
    const seen = () => p.evaluate(() => ['d3Az', 'd3Fly', 'd3Rec', 'd3Close', 'd3PathHide'].map(id => document.getElementById(id).offsetParent !== null));
    const midFly = await seen();
    const flew = await until(p, () => document.getElementById('d3Fly').textContent === 'Fly', 60), f1 = await pixels(p), tilt = await p.$eval('#d3Tilt', e => +e.value);
    const afterFly = await seen();
    await p.click('#d3Toggle'); await sleep(200); const foldedFly = await seen(); await p.click('#d3Fly'); const foldedStop = await seen();
    await until(p, () => document.getElementById('d3Fly').textContent === 'Fly', 60); await p.click('#d3Toggle'); await sleep(200);
    check('with the controls folded, Fly and its Stop still show', foldedFly[1] && foldedStop[1] && !foldedStop[0], { foldedFly, foldedStop });
    check('while flying only Stop and Hide path show; the controls come back when it ends', JSON.stringify(midFly) === '[false,true,false,false,true]' && JSON.stringify(afterFly) === '[true,true,true,true,true]', { midFly, afterFly });
    check('Done sets the seconds from the path\'s length; Fly flies it: the view changes, looking forward and down', secs >= 10 && secs <= 120 && flew && diff(f0, f1) > 3 && tilt > 20 && tilt < 85, { secs, d: diff(f0, f1), tilt });
    await shot(p, 'drape3dFlown');
    await p.evaluate(() => { window.saved = null; });
    await p.click('#d3Rec');
    let fv; for (let i = 0; i < 400 && !fv; i++) { await sleep(500); fv = await p.evaluate(() => window.saved); }  // every frame drawn: slow in software WebGL
    check('with a path, Video records the flight', fv?.size > 10000 && await text(p, 'd3Rec') === 'Video', fv);
    await p.$eval('#d3DotsRow', e => { e.hidden = false; });
    await p.click('#d3PathBtn'); await sleep(300); await remade();
    const area2 = await area();
    check('Clear path removes it and goes back to the area before it', await text(p, 'd3PathBtn') === 'Draw path' && await hidden(p, 'd3Fly') && area2 === area0, { area0, area2 });
    // a preset from the pull-down: the 3D view made again around it, Fly offered and the seconds set; Custom path drops it
    const opts = await p.$$eval('#d3PathPick option', o => o.map(e => e.textContent)), cells = async () => (await text(p, 'd3Note')).replace(/\. .*/, ''), before = await cells();
    await p.$eval('#d3RecSecs', e => { e.value = 1; });
    await p.select('#d3PathPick', 'NEGIS, interior to coast');
    await p.waitForFunction(() => !document.getElementById('d3PathPick').disabled, { timeout: 300000, polling: 500 }).catch(() => {});
    const preset = { opts, note: await text(p, 'd3Note'), secs: await p.$eval('#d3RecSecs', e => +e.value), high: await p.$eval('#d3FlyHigh', e => +e.value) };
    check('the pull-down lists Greenland\'s presets; NEGIS makes the view around it, Fly offered', opts.length === 5 && /DEM cells/.test(preset.note) && preset.secs >= 10
      && await text(p, 'd3PathBtn') === 'Clear path' && !(await hidden(p, 'd3Fly')), preset);
    await shot(p, 'drape3dPreset');
    await p.select('#d3PathPick', ''); await sleep(300); await remade();
    const back = await cells();
    check('Custom path drops the preset and goes back to the area before it', await text(p, 'd3PathBtn') === 'Draw path' && await hidden(p, 'd3Fly') && back === before, { before, back });
    // a preset, then the 2D map moved elsewhere and Show: a fresh start, the path and pull-down reset
    await p.select('#d3PathPick', 'NEGIS, interior to coast'); await sleep(300); await remade();
    await zoomTo(p, await toMap(p, -49.6, 69.15), 60e3); await sleep(2000);
    await p.click('#d3Show'); await sleep(500);
    await until(p, () => /DEM cells/.test(document.getElementById('d3Note').textContent) && !document.getElementById('d3Show').disabled, 300);
    check('Show elsewhere drops the preset\'s path and resets the pull-down', await text(p, 'd3PathBtn') === 'Draw path' && await p.$eval('#d3PathPick', e => e.value) === '' && await hidden(p, 'd3Fly'));
  }
  if (phone) { await p.click('#d3Toggle'); await sleep(200);
    check('phone: + and - stay shown with the settings folded', await p.$eval('#d3ZoomIn', e => e.offsetParent !== null) && !(await p.$eval('#d3Az', e => e.offsetParent !== null))); }
  await p.click('#d3Close'); await sleep(300);
  check(`${tag}Close removes the view`, await hidden(p, 'd3View'));
  if (phone) await finish(browser); else await browser.close();
}
