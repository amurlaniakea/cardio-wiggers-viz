// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>
//
// Corazón izquierdo en corte longitudinal (esquema anatómico). La geometría deriva del modelo:
//   · el volumen de la cavidad del VI y de la AI dimensiona las cámaras (pared miocárdica de volumen
//     constante → engrosamiento sistólico), · la presión aórtica distiende la raíz, · el flujo de cada
//   válvula decide su apertura, · las partículas se mueven proporcionalmente al caudal.

import { clamp, lerp, smooth01, haloText } from './common.js';

const VB = { w: 440, h: 520 };                       // espacio de diseño
const TH = 3 * Math.PI / 180;                        // inclinación del eje largo del VI
const A = { x: -Math.sin(TH), y: Math.cos(TH) };      // eje base→ápex
const N = { x: Math.cos(TH), y: Math.sin(TH) };       // eje septo-pared libre (hacia la derecha)
const BC = { x: 198, y: 262 };                        // centro del plano valvular
const G = { W0c: 70, L0c: 185 };
// Configuración por lado: volumen de referencia de la cavidad, volumen de miocardio, grosor de pared,
// distensión de la arteria (presión de referencia, escala, ganancia) y calibre de la arteria.
const CFG = {
  left: { Vref: 120, Vwall: 140, wall: 26, dist: [85, 50, 0.12], r0: 25 },
  right: { Vref: 135, Vwall: 55, wall: 14, dist: [15, 30, 0.16], r0: 28 }
};

const BEND = 40;                                     // curvatura del eje largo (el ápex se desplaza a la izquierda)
const P = (u, v) => { const b = BEND * Math.pow(Math.max(u, 0) / G.L0c, 2); return { x: BC.x + A.x * u + N.x * v - b, y: BC.y + A.y * u + N.y * v }; };
const mix = (p, q, t) => ({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) });

function lvDims(V, c, f = 1) {
  const x = Math.max(0.25, V / c.Vref), vw = c.Vwall * f, xo = (V + vw) / (c.Vref + vw), wl = c.wall * Math.sqrt(f);
  return {
    Wc: G.W0c * Math.pow(x, 0.3), Lc: G.L0c * Math.pow(x, 0.4),
    Wo: (G.W0c + wl) * Math.pow(xo, 0.3), Lo: (G.L0c + wl * 1.1) * Math.pow(xo, 0.4)
  };
}
const halfW = (W, u) => W * Math.pow(1 - Math.pow(u, 1.85), 0.6);

function lvPath(W, L, n = 28) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push(P(u * L, -halfW(W, u))); }       // lado izquierdo (pared libre)
  for (let i = n; i >= 0; i--) { const u = i / n; pts.push(P(u * L, halfW(W, u))); }       // lado derecho (septo)
  return pts;
}
function trace(ctx, pts) { ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath(); }

// ───────── estado visual (suavizado de válvulas y partículas) ─────────
const vis = { mo: 0, ao: 0, init: false, parts: {} };
const PATHS = {
  pv1: () => [{ x: 6, y: 150 }, { x: 60, y: 158 }, { x: 100, y: 170 }, { x: 140, y: 196 }],
  pv2: () => [{ x: 6, y: 218 }, { x: 56, y: 222 }, { x: 96, y: 222 }, { x: 138, y: 212 }],
  mitral: (g) => [{ x: 146, y: 200 }, P(-14, g.vm), P(26, g.vm), P(g.Lc * 0.55, g.vm * 0.9), P(g.Lc * 0.8, g.vm * 0.55)],
  aortic: (g) => [P(g.Lc * 0.55, g.vm * 0.2), P(14, g.va * 0.9), P(-26, g.va), ...g.cl.slice(2)],
  mr: (g) => [P(g.Lc * 0.55, g.vm * 0.5), P(18, g.vm), P(-18, g.vm), { x: 150, y: 195 }, { x: 140, y: 165 }],
  ar: (g) => [...g.cl.slice(1, 4).reverse(), P(-14, g.va), P(30, g.va * 0.8), P(g.Lc * 0.45, g.va * 0.4)]
};
function along(path, s) {
  const n = path.length - 1, x = clamp(s, 0, 0.9999) * n, i = Math.floor(x), f = x - i;
  return mix(path[i], path[i + 1], f);
}

/** Avanza las partículas de flujo (dtSim en segundos de tiempo simulado). */
export function advanceFlow(dtSim, s) {
  const q = { pv1: s.qpv * 0.5, pv2: s.qpv * 0.5, mitral: s.qmf, aortic: s.qaf, mr: s.qmr, ar: s.qleak };
  for (const k in q) {
    const arr = vis.parts[k] || (vis.parts[k] = Array.from({ length: 9 }, (_, i) => i / 9));
    const v = q[k] / 380;                                   // 380 mL/s ≈ 1 recorrido/s
    for (let i = 0; i < arr.length; i++) { arr[i] = (arr[i] + v * dtSim + 1) % 1; }
  }
}

function aortaCenterline(g) {
  const base = [P(14, g.va), P(-30, g.va + 2), P(-76, g.va + 8), P(-118, g.va + 20), P(-158, g.va + 44), P(-186, g.va + 80), P(-199, g.va + 124), P(-201, g.va + 172), P(-203, g.va + 220)];
  // Catmull-Rom → muestreo denso
  const out = [], seg = 12;
  for (let i = 0; i < base.length - 1; i++) {
    const p0 = base[Math.max(0, i - 1)], p1 = base[i], p2 = base[i + 1], p3 = base[Math.min(base.length - 1, i + 2)];
    for (let k = 0; k < seg; k++) {
      const t = k / seg, t2 = t * t, t3 = t2 * t;
      out.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
      });
    }
  }
  out.push(base[base.length - 1]);
  return out;
}

function leaflet(ctx, hinge, ctrl, tip, th, wDark = 7, wLight = 4.2) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(hinge.x, hinge.y); ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
  ctx.strokeStyle = th['vessel-dark']; ctx.lineWidth = wDark; ctx.stroke();
  ctx.strokeStyle = th.valve; ctx.lineWidth = wLight; ctx.stroke();
}

function jet(ctx, p0, p1, w0, w1, alpha, color) {
  if (alpha <= 0.02) return;
  const dx = p1.x - p0.x, dy = p1.y - p0.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const g = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,200,60,0)');
  ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 0.85); ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(p0.x + nx * w0 / 2, p0.y + ny * w0 / 2); ctx.lineTo(p1.x + nx * w1 / 2, p1.y + ny * w1 / 2);
  ctx.lineTo(p1.x - nx * w1 / 2, p1.y - ny * w1 / 2); ctx.lineTo(p0.x - nx * w0 / 2, p0.y - ny * w0 / 2); ctx.closePath();
  ctx.fill(); ctx.restore();
}

/**
 * Dibuja el corazón izquierdo.
 * s: muestra del modelo (sampleAt) · th: tema · o: { lesion:{as,mr,ar}, L: etiquetas, dtReal, snap }
 */
export function drawHeart(ctx, w, h, s, th, o) {
  const sc = Math.min(w / VB.w, h / VB.h);
  ctx.save();
  ctx.translate((w - VB.w * sc) / 2, (h - VB.h * sc) / 2); ctx.scale(sc, sc);
  ctx.beginPath(); ctx.rect(-4, -4, VB.w + 8, VB.h + 8); ctx.clip();
  const L = o.L, les = o.lesion || {};
  const side = o.side === 'right' ? 'right' : 'left', c = CFG[side];
  const bl = side === 'right' ? { b: th['blood-v'], d: th['blood-v-dark'], l: th['blood-v-light'] }
                              : { b: th.blood, d: th['blood-dark'], l: th['blood-light'] };

  // ── estado visual de las válvulas (suavizado para que no «salten») ──
  let tm = s.qmf > 0.5 ? clamp(0.3 + 0.7 * Math.sqrt(s.qmf / 450), 0, 1) : 0;
  let ta = s.qaf > 0.5 ? clamp(0.3 + 0.7 * Math.sqrt(s.qaf / 480), 0, 1) : 0;
  if (les.as) ta *= 0.42;
  const k = o.snap || !vis.init ? 1 : 1 - Math.exp(-(o.dtReal || 0.016) * 30);
  vis.mo += (tm - vis.mo) * k; vis.ao += (ta - vis.ao) * k; vis.init = true;
  const om = smooth01(vis.mo), oa = smooth01(vis.ao);

  // ── geometría ──
  const d = lvDims(s.vlv, c, o.hyper || 1);
  const g = { Wc: d.Wc, Lc: d.Lc, vm: -0.41 * d.Wc, va: 0.6 * d.Wc };
  const dist = clamp(1 + c.dist[2] * (s.pao - c.dist[0]) / c.dist[1], 0.88, 1.2);
  const cl = aortaCenterline(g); g.cl = cl;
  const sa = clamp(Math.pow(s.vla / 55, 0.42), 0.8, 1.25);

  // ── venas pulmonares ──
  for (const key of ['pv1', 'pv2']) {
    const p = PATHS[key]();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
    ctx.strokeStyle = th['vessel-dark']; ctx.lineWidth = 27; ctx.stroke();
    ctx.strokeStyle = th.vessel; ctx.lineWidth = 24; ctx.stroke();
    ctx.strokeStyle = bl.b; ctx.lineWidth = 16; ctx.stroke();
  }

  // ── aorta (distensible) ──
  const n = cl.length, left = [], right = [], oleft = [], oright = [];
  for (let i = 0; i < n; i++) {
    const a0 = cl[Math.max(0, i - 1)], a1 = cl[Math.min(n - 1, i + 1)];
    let tx = a1.x - a0.x, ty = a1.y - a0.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const f = i / (n - 1), bulge = 1 + 0.36 * Math.exp(-Math.pow((f - 0.075) / 0.042, 2)) - 0.1 * Math.exp(-Math.pow((f - 0.15) / 0.035, 2));
    const r = c.r0 * dist * bulge, nx = -ty, ny = tx;
    left.push({ x: cl[i].x + nx * r, y: cl[i].y + ny * r }); right.push({ x: cl[i].x - nx * r, y: cl[i].y - ny * r });
    oleft.push({ x: cl[i].x + nx * (r + 6), y: cl[i].y + ny * (r + 6) }); oright.push({ x: cl[i].x - nx * (r + 6), y: cl[i].y - ny * (r + 6) });
  }
  const poly = (a, b) => { ctx.beginPath(); ctx.moveTo(a[0].x, a[0].y); for (const p of a) ctx.lineTo(p.x, p.y); for (let i = b.length - 1; i >= 0; i--) ctx.lineTo(b[i].x, b[i].y); ctx.closePath(); };
  poly(oleft, oright); ctx.fillStyle = th.vessel; ctx.fill(); ctx.strokeStyle = th['vessel-dark']; ctx.lineWidth = 1.6; ctx.stroke();
  poly(left, right); ctx.fillStyle = bl.b; ctx.fill();
  ctx.beginPath(); for (let i = 4; i < n - 4; i++) { const p = left[i]; i === 4 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y); }
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3; ctx.stroke();

  // ── aurícula izquierda ──
  const anL = P(0, -g.Wc), anR = P(0, 0.2 * g.Wc), C = { x: 146, y: 200 };
  const T = { x: C.x + 2 * sa, y: C.y - 66 * sa }, Lp = { x: C.x - 66 * sa, y: C.y - 2 * sa }, Rp = { x: C.x + 66 * sa, y: C.y - 6 * sa };
  const laPath = () => {
    ctx.beginPath(); ctx.moveTo(anL.x, anL.y);
    ctx.bezierCurveTo(anL.x - 24 * sa, anL.y - 30 * sa, Lp.x - 6 * sa, Lp.y + 40 * sa, Lp.x, Lp.y);
    ctx.bezierCurveTo(Lp.x + 2 * sa, Lp.y - 42 * sa, T.x - 38 * sa, T.y, T.x, T.y);
    ctx.bezierCurveTo(T.x + 38 * sa, T.y, Rp.x - 2 * sa, Rp.y - 34 * sa, Rp.x, Rp.y);
    ctx.bezierCurveTo(Rp.x + 2 * sa, Rp.y + 32 * sa, anR.x + 12, anR.y - 36 * sa, anR.x, anR.y);
    ctx.closePath();
  };
  laPath(); ctx.lineJoin = 'round'; ctx.strokeStyle = th['vessel-dark']; ctx.lineWidth = 15; ctx.stroke();
  ctx.strokeStyle = th.vessel; ctx.lineWidth = 12; ctx.stroke();
  const lg = ctx.createRadialGradient(C.x - 14, C.y - 30, 6, C.x, C.y, 80 * sa);
  lg.addColorStop(0, bl.l); lg.addColorStop(1, bl.b);
  laPath(); ctx.fillStyle = lg; ctx.fill();

  // ── ventrículo izquierdo: miocardio (volumen constante) y cavidad ──
  const outer = lvPath(d.Wo, d.Lo), cav = lvPath(d.Wc, d.Lc);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.22)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.beginPath(); trace(ctx, outer); trace(ctx, cav);
  const mg = ctx.createLinearGradient(BC.x - 110, BC.y, BC.x + 110, BC.y + d.Lo);
  mg.addColorStop(0, th['myo-light']); mg.addColorStop(0.55, th.myo); mg.addColorStop(1, th['myo-dark']);
  ctx.fillStyle = mg; ctx.fill('evenodd'); ctx.restore();
  ctx.save(); ctx.beginPath(); trace(ctx, outer); trace(ctx, cav); ctx.clip('evenodd');
  ctx.strokeStyle = th['myo-dark']; ctx.globalAlpha = 0.28; ctx.lineWidth = 1.1;
  for (let j = 1; j <= 3; j++) {
    const f = j / 4, pts = lvPath(lerp(d.Wc, d.Wo, f), lerp(d.Lc, d.Lo, f));
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); trace(ctx, outer); ctx.strokeStyle = th['myo-dark']; ctx.lineWidth = 1.8; ctx.stroke();

  const bg = ctx.createLinearGradient(P(0, 0).x, P(0, 0).y, P(d.Lc, 0).x, P(d.Lc, 0).y);
  bg.addColorStop(0, bl.l); bg.addColorStop(0.45, bl.b); bg.addColorStop(1, bl.d);
  ctx.beginPath(); trace(ctx, cav); ctx.fillStyle = bg; ctx.fill();
  ctx.beginPath(); ctx.moveTo(cav[0].x, cav[0].y); for (let i = 1; i < cav.length; i++) ctx.lineTo(cav[i].x, cav[i].y);   // endocardio (sin el plano valvular)
  ctx.strokeStyle = bl.d; ctx.lineWidth = 2; ctx.stroke();

  // músculos papilares y cuerdas tendinosas
  const hw = (u) => halfW(d.Wc, u);
  const pmA = { b: P(d.Lc * 0.6, -hw(0.6) + 1), t: P(d.Lc * 0.5, -hw(0.5) + 17) };
  const pmB = { b: P(d.Lc * 0.66, hw(0.66) - 1), t: P(d.Lc * 0.56, hw(0.56) - 15) };
  const tipA = P(lerp(-5, 46, om), lerp(g.vm, 0.2 * g.Wc - 5, om)), tipP = P(lerp(-5, 34, om), lerp(g.vm, -g.Wc + 6, om));
  const taut = 1 - om, slack = om * 7;
  ctx.lineCap = 'round'; ctx.strokeStyle = th['vessel-dark']; ctx.lineWidth = 0.9;
  for (const [pm, tip, off] of [[pmA, tipP, -1], [pmB, tipA, 1], [pmA, tipA, -1], [pmB, tipP, 1]]) {
    const mid = mix(tip, pm.t, 0.5);
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(mid.x + off * slack * N.x * 1.2, mid.y + off * slack * N.y * 1.2, pm.t.x, pm.t.y); ctx.stroke();
  }
  for (const pm of [pmA, pmB]) {
    ctx.beginPath(); ctx.moveTo(pm.b.x, pm.b.y); ctx.lineTo(pm.t.x, pm.t.y);
    ctx.strokeStyle = th['myo-dark']; ctx.lineWidth = 15; ctx.stroke();
    ctx.strokeStyle = th.myo; ctx.lineWidth = 12; ctx.stroke();
  }

  // ── chorros (lesiones valvulares) ──
  const gapM = les.mr ? clamp(s.qmr / 260, 0, 1) : 0;
  if (les.mr) jet(ctx, P(-4, g.vm), { x: C.x + 6 * sa, y: C.y - 44 * sa }, 8, 44 * sa, 0.2 + 0.7 * Math.sqrt(s.qmr / 330), th.jet);
  if (les.ar) jet(ctx, P(6, g.va), P(d.Lc * 0.5, g.va * 0.55), 7, 40, 0.2 + 0.7 * Math.sqrt(s.qleak / 200), th.jet);
  if (les.as && s.qaf > 5) jet(ctx, P(-6, g.va), cl[Math.min(n - 1, 13)], 10, 30, 0.25 + 0.6 * s.qaf / 600, th.jet);

  // ── válvula mitral ──
  const coap = (gp) => P(-5, g.vm + gp);
  const mAntTip = P(lerp(-5, 46, om), lerp(g.vm + gapM * 9, 0.2 * g.Wc - 5, om)), mPostTip = P(lerp(-5, 34, om), lerp(g.vm - gapM * 9, -g.Wc + 6, om));
  const mAntCtl = om < 0.02 ? P(-13, lerp(anR.y * 0 + 0.2 * g.Wc, g.vm, 0.5)) : P(lerp(-12, 22, om), lerp((0.2 * g.Wc + g.vm) / 2, 0.2 * g.Wc + 1, om));
  const mPostCtl = om < 0.02 ? P(-11, lerp(-g.Wc, g.vm, 0.5)) : P(lerp(-10, 16, om), lerp((-g.Wc + g.vm) / 2, -g.Wc + 1, om));
  leaflet(ctx, anR, mAntCtl, mAntTip, th); leaflet(ctx, anL, mPostCtl, mPostTip, th, 6.2, 3.6);

  // ── válvula aórtica ──
  const aL = P(0, 0.2 * g.Wc), aR = P(0, g.Wc), gapA = les.ar ? clamp(s.qleak / 160, 0, 1) * 7 : 0;
  const aTipL = mix(P(9, g.va - gapA), P(-30, g.va - 31), oa), aTipR = mix(P(9, g.va + gapA), P(-30, g.va + 31), oa);
  const aCtlL = mix(P(12, lerp(aL.x * 0 + 0.2 * g.Wc, g.va, 0.5)), P(-12, g.va - 32), oa), aCtlR = mix(P(12, lerp(g.Wc, g.va, 0.5)), P(-12, g.va + 32), oa);
  const wA = les.as ? 8 : 6.6;
  leaflet(ctx, aL, aCtlL, aTipL, th, wA, wA - 3); leaflet(ctx, aR, aCtlR, aTipR, th, wA, wA - 3);
  if (les.as) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; for (const p of [mix(aL, aTipL, 0.45), mix(aR, aTipR, 0.5), mix(aL, aTipL, 0.8), mix(aR, aTipR, 0.85)]) { ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, 6.3); ctx.fill(); } }
  for (const p of [anL, anR, aR]) { ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, 6.3); ctx.fillStyle = th['vessel-dark']; ctx.fill(); }

  // ── partículas de flujo ──
  const paths = { pv1: PATHS.pv1(), pv2: PATHS.pv2(), mitral: PATHS.mitral(g), aortic: PATHS.aortic(g), mr: PATHS.mr(g), ar: PATHS.ar(g) };
  const amp = { pv1: s.qpv * 0.5, pv2: s.qpv * 0.5, mitral: s.qmf, aortic: s.qaf, mr: s.qmr, ar: s.qleak };
  for (const key in paths) {
    const q = amp[key]; if (q < 4) continue;
    const arr = vis.parts[key] || [];
    ctx.fillStyle = key === 'mr' || key === 'ar' ? th.jet : 'rgba(255,255,255,0.85)';
    for (const sp of arr) {
      const p = along(paths[key], sp), a = Math.sin(Math.PI * sp);
      ctx.globalAlpha = clamp(a * Math.min(1, q / 90), 0, 0.9);
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 6.3); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // ── rótulos ──
  const ink = th.ink, halo = th.halo;
  const num = (x, y, big, small, col = '#fff') => {
    ctx.save(); ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 4;
    ctx.fillStyle = col; ctx.font = '700 24px system-ui, "Segoe UI", sans-serif'; ctx.fillText(big, x, y);
    ctx.font = '600 13px system-ui, "Segoe UI", sans-serif'; ctx.fillText(small, x, y + 17); ctx.restore();
  };
  const cLV = P(d.Lc * 0.42, -d.Wc * 0.05); num(cLV.x, cLV.y, `${Math.round(s.vlv)} mL`, `${Math.round(s.plv)} mmHg`);
  num(C.x - 8, C.y + 10, `${Math.round(s.pla)}`, 'mmHg');
  const cAo = cl[Math.min(n - 1, 40)]; num(cAo.x, cAo.y - 4, `${Math.round(s.pao)}`, 'mmHg');
  haloText(ctx, L.lv, P(d.Lc * 0.8, -d.Wc * 0.18).x, P(d.Lc * 0.8, 0).y, ink, halo, 16, 800, 'center');
  haloText(ctx, L.la, C.x - 8, C.y - 24, ink, halo, 16, 800, 'center');
  haloText(ctx, L.ao, cl[22].x + 44, cl[22].y - 4, ink, halo, 16, 800, 'left');
  haloText(ctx, L.pv, 8, 126, ink, halo, 13, 700, 'left');
  haloText(ctx, L.sys, VB.w - 6, 22, th.muted, halo, 13, 600, 'right');
  const lead = (x, y, p, txt, align) => {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(p.x, p.y); ctx.strokeStyle = th.muted; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, 6.3); ctx.fillStyle = th.muted; ctx.fill();
    haloText(ctx, txt, x, y, ink, halo, 13, 700, align);
  };
  lead(8, 300, P(6, g.vm), L.mitral, 'left');
  lead(VB.w - 8, 322, P(6, g.va + 10), L.aortic, 'right');
  ctx.restore();
}
