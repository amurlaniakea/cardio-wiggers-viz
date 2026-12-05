// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>
//
// Diagrama de Wiggers: presiones (aorta, VI, AI), volumen del VI, flujos aórtico y mitral, ECG y
// fonocardiograma sobre un eje temporal común, con fases sombreadas y eventos valvulares marcados.

import { haloText, niceStep, clamp } from './common.js';

const FR = [0.34, 0.15, 0.17, 0.17, 0.17];
const TOP = 36, BOTTOM = 40, GAP = 9, LEFT = 66, RIGHT = 14;

function range(arr, f = 0, g = arr.length - 1) {
  let lo = Infinity, hi = -Infinity;
  for (let i = f; i <= g; i++) { if (arr[i] < lo) lo = arr[i]; if (arr[i] > hi) hi = arr[i]; }
  return [lo, hi];
}
const roundUp = (x, s) => Math.ceil(x / s) * s, roundDn = (x, s) => Math.floor(x / s) * s;

/** Calcula la disposición (paneles, escalas) a partir del tamaño y de los datos. */
export function layoutWiggers(w, h, d) {
  const usable = h - TOP - BOTTOM - GAP * 4;
  const x0 = LEFT, x1 = w - RIGHT;
  const panels = []; let y = TOP;
  for (let i = 0; i < 5; i++) { const hh = usable * FR[i]; panels.push({ y0: y, y1: y + hh, h: hh }); y += hh + GAP; }
  const [pmin, pmax] = [Math.min(range(d.plv)[0], range(d.pla)[0], range(d.pao)[0], 0), Math.max(range(d.plv)[1], range(d.pao)[1], range(d.pla)[1])];
  const pTop = roundUp(pmax + 6, 20), pStep = pTop > 160 ? 40 : 20;
  const [vlo, vhi] = range(d.vlv), vStep = vhi - vlo > 120 ? 40 : 20;
  const vMin = Math.max(0, roundDn(vlo - 8, vStep)), vMax = roundUp(vhi + 8, vStep);
  const [q0, q1] = [Math.min(range(d.qa)[0], range(d.qm)[0], 0), Math.max(range(d.qa)[1], range(d.qm)[1])];
  const qStep = Math.max(100, Math.round(niceStep(q1 - q0, 3) / 100) * 100);
  const qMin = q0 < -1 ? roundDn(q0 - 20, qStep) : 0, qMax = roundUp(q1 * 1.05, qStep);
  const pc = Math.max(0.2, range(d.pcg)[1], -range(d.pcg)[0]) * 1.15;
  const sc = { p: [0, pTop, pStep], v: [vMin, vMax, vStep], q: [qMin, qMax, qStep], e: [-0.5, 1.4, 0.5], c: [-pc, pc, 0] };
  const T = d.T, tx = (t) => x0 + (t / T) * (x1 - x0);
  return { w, h, x0, x1, panels, sc, T, tx, xt: (x) => clamp(((x - x0) / (x1 - x0)) * T, 0, T) };
}
const yOf = (lay, k, i, v) => { const [a, b] = lay.sc[k], p = lay.panels[i]; return p.y1 - ((v - a) / (b - a)) * p.h; };

function line(ctx, lay, arr, d, k, i, color, lw = 2) {
  ctx.beginPath();
  for (let j = 0; j <= d.n; j++) { const x = lay.tx(d.t[j]), y = yOf(lay, k, i, arr[j]); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
}

/** Capa estática: fondo, bandas de fase, rejilla, curvas, eventos y anotaciones. */
export function drawWigStatic(ctx, lay, d, an, th, o) {
  const { w, h, x0, x1, panels, tx, sc } = lay, L = o.L, p = d.p;
  ctx.clearRect(0, 0, w, h);
  const yTop = panels[0].y0, yBot = panels[4].y1;
  // bandas de fase
  for (const sg of an.segments) {
    ctx.fillStyle = th['band' + sg.phase]; ctx.fillRect(tx(sg.t0), yTop - 2, tx(sg.t1) - tx(sg.t0), yBot - yTop + 4);
  }
  // paneles: fondo y rejilla
  const titles = [L.pPress, L.pVol, L.pFlow, L.pEcg, L.pPcg];
  const fmt = (v, st) => (st < 1 ? v.toFixed(1) : String(Math.round(v)));
  ctx.font = '600 10.5px system-ui, "Segoe UI", sans-serif';
  const keys = ['p', 'v', 'q', 'e', 'c'];
  panels.forEach((pn, i) => {
    ctx.fillStyle = th.panel; ctx.globalAlpha = 0.55; ctx.fillRect(x0, pn.y0, x1 - x0, pn.h); ctx.globalAlpha = 1;
    ctx.strokeStyle = th.line; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, pn.y0 + 0.5, x1 - x0, pn.h);
    const [a, b, st] = sc[keys[i]];
    if (st > 0) {
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (let v = Math.ceil(a / st) * st; v <= b + 1e-9; v += st) {
        const y = yOf(lay, keys[i], i, v);
        ctx.strokeStyle = v === 0 && i !== 3 ? th.muted : th.grid; ctx.lineWidth = v === 0 ? 1.1 : 0.8;
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
        ctx.fillStyle = th.muted; ctx.fillText(fmt(v, st), x0 - 6, y);
      }
    } else { ctx.strokeStyle = th.grid; const y = yOf(lay, 'c', 4, 0); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = th.muted; ctx.font = '700 10.5px system-ui, "Segoe UI", sans-serif';
    ctx.fillText(titles[i], x0 + 6, pn.y0 + 4);
  });
  // eje de tiempo
  const tStep = d.T > 1.15 ? 0.2 : 0.1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = '600 10.5px system-ui, "Segoe UI", sans-serif';
  for (let t = 0; t <= d.T + 1e-9; t += tStep) {
    const x = tx(t); ctx.strokeStyle = th.grid; ctx.lineWidth = 0.8; ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(x, yTop); ctx.lineTo(x, yBot); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x, yBot); ctx.lineTo(x, yBot + 4); ctx.strokeStyle = th.muted; ctx.stroke();
    if (Math.round(t / tStep) % 2 === 0 || tStep === 0.2) { ctx.fillStyle = th.muted; ctx.fillText(t.toFixed(1), x, yBot + 6); }
  }
  ctx.textAlign = 'right'; ctx.fillStyle = th.muted; ctx.fillText(L.time, x1, yBot + 16);

  // números de fase
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const sg of an.segments) {
    const xa = tx(sg.t0), xb = tx(sg.t1);
    if (xb - xa < 17) continue;
    const cx = (xa + xb) / 2;
    ctx.beginPath(); ctx.arc(cx, 11, 8, 0, 6.3); ctx.fillStyle = th.panel; ctx.fill(); ctx.strokeStyle = th.muted; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = th.ink; ctx.font = '700 10.5px system-ui, "Segoe UI", sans-serif'; ctx.fillText(String(sg.phase + 1), cx, 11.5);
  }
  // eventos valvulares
  const evs = [['MVC', L.evMVC], ['AVO', L.evAVO], ['AVC', L.evAVC], ['MVO', L.evMVO]];
  evs.forEach(([k, name]) => {
    const x = tx(an.events[k]);
    ctx.strokeStyle = th.ink; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.setLineDash([5, 3]);
    ctx.beginPath(); ctx.moveTo(x, 27); ctx.lineTo(x, yBot); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.font = '700 10px system-ui, "Segoe UI", sans-serif'; const tw = ctx.measureText(name).width + 8;
    ctx.fillStyle = th.ink; ctx.beginPath(); ctx.roundRect(x - tw / 2, 21, tw, 13, 3); ctx.fill();
    ctx.fillStyle = th.panel; ctx.textAlign = 'center'; ctx.fillText(name, x, 27.8);
  });

  // curvas
  line(ctx, lay, d.pla, d, 'p', 0, th['c-la'], 2);
  line(ctx, lay, d.pao, d, 'p', 0, th['c-ao'], 2.3);
  line(ctx, lay, d.plv, d, 'p', 0, th['c-lv'], 2.6);
  line(ctx, lay, d.vlv, d, 'v', 1, th['c-vol'], 2.4);
  line(ctx, lay, d.qm, d, 'q', 2, th['c-qm'], 2);
  line(ctx, lay, d.qa, d, 'q', 2, th['c-qa'], 2);
  line(ctx, lay, d.ecg, d, 'e', 3, th['c-ecg'], 1.8);
  line(ctx, lay, d.pcg, d, 'c', 4, th['c-pcg'], 1.4);

  // leyendas de los paneles
  const legend = (items, pnl) => {
    ctx.font = '700 10.5px system-ui, "Segoe UI", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    let total = 0; for (const [txt] of items) total += ctx.measureText(txt).width + 44;
    const free = (x1 - 6) - (x0 + 6 + ctx.measureText(titles[pnl]).width + 14);
    let x = x1 - 6; const y = panels[pnl].y0 + (total > free ? 26 : 12);
    for (const [txt, col] of items.slice().reverse()) {
      const tw = ctx.measureText(txt).width; x -= tw; ctx.fillStyle = col; ctx.fillText(txt, x, y);
      x -= 8; ctx.fillStyle = col; ctx.fillRect(x - 14, y - 1.5, 14, 3); x -= 22;
    }
  };
  legend([[L.ao, th['c-ao']], [L.lv, th['c-lv']], [L.la, th['c-la']]], 0);
  legend([[L.qAo, th['c-qa']], [L.qMi, th['c-qm']]], 2);

  // anotaciones
  const ann = (txt, t, k, i, v, dx = 0, dy = -12, col = th.ink, align = 'center') =>
    haloText(ctx, txt, tx(t) + dx, yOf(lay, k, i, v) + dy, col, th.halo, 11, 800, align);
  const dot = (t, k, i, v, col) => { ctx.beginPath(); ctx.arc(tx(t), yOf(lay, k, i, v), 3.2, 0, 6.3); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = th.panel; ctx.lineWidth = 1.2; ctx.stroke(); };
  const at = (arr, t) => arr[clamp(Math.round(t / d.dt), 0, d.n)];
  if (p.atrial && an.idx.aWave != null) { ann('a', an.tA, 'p', 0, an.idx.aWave, 0, -9, th['c-la']); }
  ann('v', an.tV, 'p', 0, an.idx.vWave, 0, -9, th['c-la']);
  const iAVC = an.events.AVC;
  dot(iAVC, 'p', 0, at(d.pao, iAVC), th['c-ao']);
  haloText(ctx, L.notch, tx(iAVC) + 9, yOf(lay, 'p', 0, at(d.pao, iAVC)) - 20, th['c-ao'], th.halo, 10.5, 800, 'left');
  dot(an.events.MVC, 'v', 1, an.idx.edv, th['c-vol']); dot(an.events.AVC, 'v', 1, an.idx.esv, th['c-vol']);
  ann(`${L.edv} ${Math.round(an.idx.edv)}`, an.events.MVC, 'v', 1, an.idx.edv, -4, -9, th['c-vol'], 'right');
  ann(`${L.esv} ${Math.round(an.idx.esv)}`, an.events.AVC, 'v', 1, an.idx.esv, 6, 11, th['c-vol'], 'left');
  // flujo: onda E y A
  let iE = Math.round(an.events.MVO / d.dt), iA0 = 0;
  for (let j = iE; j <= d.n; j++) if (d.qmf[j] > d.qmf[iE]) iE = j;
  ann('E', iE * d.dt, 'q', 2, d.qm[iE], 0, -9, th['c-qm']);
  if (p.atrial) { const lo = Math.round(p.tAa / d.dt), hi = Math.round(an.events.MVC / d.dt); iA0 = lo; for (let j = lo; j <= hi; j++) if (d.qmf[j] > d.qmf[iA0]) iA0 = j; ann('A', iA0 * d.dt, 'q', 2, d.qm[iA0], 0, -9, th['c-qm']); }
  // ECG
  const tq = p.tP - 0.04 + p.PR;
  if (p.atrial) ann('P', p.tP, 'e', 3, at(d.ecg, p.tP), 0, -9);
  ann('QRS', tq + 0.036, 'e', 3, at(d.ecg, tq + 0.036), 12, 2, th.ink, 'left');
  ann('T', tq + 0.27 * p.k, 'e', 3, at(d.ecg, tq + 0.27 * p.k), 0, -9);
  // fonocardiograma
  const pcgY = (t) => at(d.pcg, t);
  ann('S1', an.events.MVC, 'c', 4, 0, 0, -panels[4].h * 0.42 + 4, th['c-pcg']);
  ann('S2', an.events.AVC + 0.004, 'c', 4, 0, 0, -panels[4].h * 0.42 + 4, th['c-pcg']);
  if (p.s3) ann('S3', Math.min(an.events.MVO + 0.04, d.T - 0.04), 'c', 4, 0, 0, -panels[4].h * 0.42 + 4, th['c-pcg']);
  if (o.murmur) {
    const [ka, kb] = o.murmur === 'sys' ? [an.events.AVO, an.events.AVC] : o.murmur === 'holo' ? [an.events.MVC, an.events.AVC] : [an.events.AVC + 0.02, Math.min(d.T - 0.05, an.events.AVC + 0.3)];
    const xa = tx(ka), xb = tx(kb), yy = panels[4].y1 - 8;
    ctx.strokeStyle = th['c-pcg']; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(xa, yy - 4); ctx.lineTo(xa, yy); ctx.lineTo(xb, yy); ctx.lineTo(xb, yy - 4); ctx.stroke();
    haloText(ctx, L['murmur_' + o.murmur], (xa + xb) / 2, yy - 10, th['c-pcg'], th.halo, 10.5, 800, 'center');
  }
}

/** Capa dinámica: cursor, fase activa y marcadores sobre cada curva. */
export function drawWigCursor(ctx, lay, d, an, s, th, o) {
  const { x0, x1, panels, tx } = lay, x = tx(s.t);
  const ph = an.phaseAt(s.t);
  for (const sg of an.segments) {
    if (sg.phase === ph && s.t >= sg.t0 && s.t < sg.t1 + 1e-9) {
      ctx.fillStyle = th.accent; ctx.globalAlpha = 0.13; ctx.fillRect(tx(sg.t0), panels[0].y0 - 2, tx(sg.t1) - tx(sg.t0), panels[4].y1 - panels[0].y0 + 4); ctx.globalAlpha = 1;
      const cx = (tx(sg.t0) + tx(sg.t1)) / 2;
      if (tx(sg.t1) - tx(sg.t0) >= 17) { ctx.beginPath(); ctx.arc(cx, 11, 8, 0, 6.3); ctx.fillStyle = th.accent; ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '700 10.5px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(ph + 1), cx, 11.5); }
    }
  }
  ctx.strokeStyle = th.accent; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x, panels[0].y0 - 4); ctx.lineTo(x, panels[4].y1 + 4); ctx.stroke();
  const mk = (k, i, v, col) => { ctx.beginPath(); ctx.arc(x, yOf(lay, k, i, v), 4, 0, 6.3); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = th.panel; ctx.lineWidth = 1.6; ctx.stroke(); };
  mk('p', 0, s.pla, th['c-la']); mk('p', 0, s.pao, th['c-ao']); mk('p', 0, s.plv, th['c-lv']);
  mk('v', 1, s.vlv, th['c-vol']); mk('q', 2, s.qm, th['c-qm']); mk('q', 2, s.qa, th['c-qa']); mk('e', 3, s.ecg, th['c-ecg']); mk('c', 4, s.pcg, th['c-pcg']);
  const label = `${s.t.toFixed(3)} s`;
  ctx.font = '700 10.5px system-ui, "Segoe UI", sans-serif'; const tw = ctx.measureText(label).width + 10;
  const px = clamp(x, x0 + tw / 2, x1 - tw / 2), py = panels[4].y1 + 29;
  ctx.fillStyle = th.accent; ctx.beginPath(); ctx.roundRect(px - tw / 2, py - 7, tw, 14, 4); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, px, py + 0.5);
}
