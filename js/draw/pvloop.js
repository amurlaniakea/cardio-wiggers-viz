// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>
//
// Bucle presión-volumen del ventrículo izquierdo con ESPVR y EDPVR (Suga, Sagawa, Burkhoff).

import { haloText, clamp } from './common.js';
import { espvr, edpvr } from '../cardiac-model.js';

const M = { l: 50, r: 16, t: 16, b: 40 };

export function drawPV(ctx, w, h, d, an, s, th, o) {
  const L = o.L, p = d.p, right = o.side === 'right', col = right ? th['c-rv'] : th['c-lv'];
  ctx.clearRect(0, 0, w, h);
  let vmax = 0, pmax = 0;
  for (let i = 0; i <= d.n; i++) { vmax = Math.max(vmax, d.vlv[i]); pmax = Math.max(pmax, d.plv[i]); }
  vmax = Math.max(160, Math.ceil((vmax + 16) / 20) * 20);
  pmax = right ? Math.max(40, Math.ceil((pmax + 8) / 10) * 10) : Math.max(140, Math.ceil((pmax + 14) / 20) * 20);
  const x0 = M.l, x1 = w - M.r, y0 = M.t, y1 = h - M.b;
  const X = (v) => x0 + (v / vmax) * (x1 - x0), Y = (pr) => y1 - (pr / pmax) * (y1 - y0);
  const vs = vmax > 200 ? 40 : 20, ps = pmax > 160 ? 40 : pmax > 60 ? 20 : 10;

  ctx.font = '600 10.5px system-ui, "Segoe UI", sans-serif'; ctx.fillStyle = th.muted; ctx.textBaseline = 'middle';
  ctx.strokeStyle = th.grid; ctx.lineWidth = 0.8;
  ctx.textAlign = 'right';
  for (let v = 0; v <= pmax; v += ps) { ctx.beginPath(); ctx.moveTo(x0, Y(v)); ctx.lineTo(x1, Y(v)); ctx.stroke(); ctx.fillText(String(v), x0 - 6, Y(v)); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let v = 0; v <= vmax; v += vs) { ctx.beginPath(); ctx.moveTo(X(v), y0); ctx.lineTo(X(v), y1); ctx.stroke(); ctx.fillText(String(v), X(v), y1 + 5); }
  ctx.strokeStyle = th.muted; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.fillStyle = th.muted; ctx.font = '700 10.5px system-ui, "Segoe UI", sans-serif';
  ctx.fillText(L.pvX, (x0 + x1) / 2, y1 + 22);
  ctx.save(); ctx.translate(12, (y0 + y1) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText(L.pvY, 0, 0); ctx.restore();

  // ESPVR y EDPVR
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  ctx.setLineDash([6, 4]); ctx.lineWidth = 1.6;
  ctx.strokeStyle = col; ctx.globalAlpha = 0.7; ctx.beginPath();
  ctx.moveTo(X(p.V0), Y(0)); ctx.lineTo(X(p.V0 + pmax / p.Es), Y(pmax)); ctx.stroke();
  ctx.strokeStyle = th['c-vol']; ctx.beginPath();
  for (let v = p.V0; v <= vmax; v += 2) { const pr = edpvr(p, v); v === p.V0 ? ctx.moveTo(X(v), Y(pr)) : ctx.lineTo(X(v), Y(pr)); } ctx.stroke();
  ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.restore();
  const vEs = clamp(p.V0 + (pmax * 0.9) / p.Es, 0, vmax * 0.97);
  haloText(ctx, L.espvr, X(vEs) - 6, Y(espvr(p, vEs)) - 2, col, th.halo, 10.5, 800, 'right');
  const vEd = Math.min(vmax * 0.97, p.V0 + Math.log(1 + 0.8 * pmax / p.Aed) / p.Bed);
  haloText(ctx, L.edpvr, X(vEd) - 4, Math.min(y1 - 8, Y(Math.min(pmax * 0.85, edpvr(p, vEd))) - 8), th['c-vol'], th.halo, 10.5, 800, 'right');

  // bucle del otro ventrículo (referencia) y leyenda
  const nameMain = right ? L.rvName : L.lvName;
  if (o.other) {
    const od = o.other.d, oc = th['c-rv'];
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
    ctx.beginPath();
    for (let i = 0; i <= od.n; i++) { const x = X(od.vlv[i]), y = Y(od.plv[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.fillStyle = oc; ctx.globalAlpha = 0.12; ctx.fill(); ctx.globalAlpha = 0.9;
    ctx.strokeStyle = oc; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
    let ix = 0, ip = 0; for (let i = 0; i <= od.n; i++) { if (od.plv[i] > ip) { ip = od.plv[i]; ix = od.vlv[i]; } }
    haloText(ctx, L.rvName, X(ix) + 8, Y(ip) - 8, oc, th.halo, 11, 800, 'left');
  }
  const lgX = x1 - 8; ctx.font = '700 11px system-ui, "Segoe UI", sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillStyle = col; ctx.fillText(nameMain, lgX, y0 + 8); ctx.fillRect(lgX - ctx.measureText(nameMain).width - 22, y0 + 7, 16, 3);
  // bucle
  ctx.beginPath();
  for (let i = 0; i <= d.n; i++) { const x = X(d.vlv[i]), y = Y(d.plv[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.closePath(); ctx.fillStyle = th.accent; ctx.globalAlpha = 0.14; ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = col; ctx.lineWidth = 2.8; ctx.lineJoin = 'round'; ctx.stroke();

  // flecha de sentido en la eyección
  const iM = Math.round((an.events.AVO + an.events.AVC) / 2 / d.dt);
  const a0 = { x: X(d.vlv[iM - 2]), y: Y(d.plv[iM - 2]) }, a1 = { x: X(d.vlv[iM + 2]), y: Y(d.plv[iM + 2]) };
  const ang = Math.atan2(a1.y - a0.y, a1.x - a0.x);
  ctx.save(); ctx.translate(a1.x, a1.y); ctx.rotate(ang); ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-5, -5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill(); ctx.restore();

  // puntos A–D
  const pts = [['A', an.events.MVC], ['B', an.events.AVO], ['C', an.events.AVC], ['D', an.events.MVO]];
  const off = { A: [-13, -2], B: [-13, -6], C: [12, -6], D: [12, 4] };
  for (const [name, t] of pts) {
    const i = Math.round(t / d.dt), x = X(d.vlv[i]), y = Y(d.plv[i]);
    ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.3); ctx.fillStyle = th.ink; ctx.fill();
    haloText(ctx, name, x + off[name][0], y + off[name][1], th.ink, th.halo, 12, 800, 'center');
  }
  // volumen sistólico y datos
  const ySV = Y(pmax * 0.06);
  ctx.strokeStyle = th.ink; ctx.lineWidth = 1.2;
  const xa = X(an.idx.esv), xb = X(an.idx.edv);
  ctx.beginPath(); ctx.moveTo(xa, ySV); ctx.lineTo(xb, ySV); ctx.moveTo(xa, ySV - 4); ctx.lineTo(xa, ySV + 4); ctx.moveTo(xb, ySV - 4); ctx.lineTo(xb, ySV + 4); ctx.stroke();
  haloText(ctx, `${L.sv} ${Math.round(an.idx.svNet)} mL`, (xa + xb) / 2, ySV - 10, th.ink, th.halo, 11, 800, 'center');
  const cx = X((an.idx.esv + an.idx.edv) / 2), cy = Y((an.idx.lvMax + an.idx.lvedp) / 2.3);
  haloText(ctx, `${L.ef} ${Math.round(an.idx.ef * 100)} %`, cx, cy - 8, th.ink, th.halo, 12, 800, 'center');
  haloText(ctx, `${L.sw} ${an.idx.strokeWorkJ.toFixed(2)} J`, cx, cy + 8, th.muted, th.halo, 11, 700, 'center');
  // punto actual
  const px = X(s.vlv), py = Y(s.plv);
  ctx.beginPath(); ctx.arc(px, py, 8, 0, 6.3); ctx.fillStyle = th.accent; ctx.globalAlpha = 0.25; ctx.fill(); ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(px, py, 4.6, 0, 6.3); ctx.fillStyle = th.accent; ctx.fill(); ctx.strokeStyle = th.panel; ctx.lineWidth = 1.8; ctx.stroke();
}
