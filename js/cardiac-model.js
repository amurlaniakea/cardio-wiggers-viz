// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>
//
// Modelo hemodinámico de parámetros concentrados del corazón izquierdo y derecho.
//   · VI, AI, VD y AD: elastancia variable en el tiempo (Suga & Sagawa) con relación P-V pasiva exponencial.
//   · Válvulas: la mitral es un diodo con resistencia; la aórtica incluye inertancia y caída de
//     presión cuadrática. Abren y cierran por GRADIENTE DE PRESIÓN, no por tiempos fijos.
//   · Circulación sistémica y pulmonar: Windkessel de 3 elementos (Zc, C, R) de Westerhof.
//   · Corazón derecho: misma topología que el izquierdo (AD → tricúspide → VD → pulmonar → arteria
//     pulmonar → resistencia pulmonar → venas pulmonares). Se acopla en serie al izquierdo: la presión de
//     llenado del lado derecho se ajusta latido a latido hasta que el gasto del VD iguala al retorno
//     pulmonar del VI; si el VD no puede enviar tanto, el llenado del VI disminuye (interdependencia).
// Unidades: mmHg, mL, s. Modelo didáctico en reposo; no es específico de paciente.

export const CASE_IDS = [
  'normal', 'exercise', 'hypertension', 'heartFailure',
  'aorticStenosis', 'mitralRegurgitation', 'aorticRegurgitation', 'atrialFibrillation',
  'pulmonaryHypertension', 'rightHeartFailure', 'pulmonaryEmbolism', 'tricuspidRegurgitation'
];

// Parámetros de un adulto sano en reposo (calibrados con tests/cardiac-model.test.js).
const BASE = {
  hr: 75,
  V0: 10, Es: 3.0, Aed: 0.30, Bed: 0.028,        // VI: V0 (mL), Emax (mmHg/mL), EDPVR exponencial
  V0a: 15, EaMin: 0.22, EaMax: 0.80,             // AI
  Ppv: 11, Rpv: 0.05,                          // venas pulmonares: presión (precarga) y resistencia
  Rm: 0.012, Rmr: 0,                             // mitral: resistencia; Rmr>0 → regurgitación (resistencia de fuga)
  Ra0: 0.002, Ka: 6.0e-6, La: 0.0003, Rar: 0,    // aórtica: lineal, cuadrática, inertancia; Rar>0 → fuga diastólica
  Zc: 0.04, Cao: 1.7, Rp: 0.9, Pven: 3,          // Windkessel
  atrial: true, s3: false,
  tP: 0.07, tAa: 0.12, Ta: 0.16, PR: 0.16, delayEM: 0.035, Tpk: 0.295, Trel: 0.11
};

export const CASES = {
  normal: {},
  exercise: { hr: 115, Es: 4.8, Rp: 0.55, Ppv: 13.5 },
  hypertension: { Rp: 1.30, Cao: 1.20 },
  heartFailure: { hr: 95, V0: 30, Es: 1.0, Ppv: 17, Rp: 1.05, s3: true },
  aorticStenosis: { Ka: 2.6e-4 },
  mitralRegurgitation: { Rmr: 0.5, EaMin: 0.35, EaMax: 0.9, Ppv: 15, Rp: 1.0 },
  aorticRegurgitation: { Rar: 0.7, Rp: 1.3 },
  atrialFibrillation: { atrial: false, hr: 85 },
  pulmonaryHypertension: {},
  rightHeartFailure: { hr: 88 },
  pulmonaryEmbolism: { hr: 108 },
  tricuspidRegurgitation: {}
};

// Corazón derecho de un adulto sano en reposo. Misma estructura que el izquierdo:
// Rsv = resistencia venosa sistémica de entrada a la AD · Rt/Rtr = tricúspide (directa/regurgitante)
// Rp0/Kp/Lp = válvula pulmonar · Zcp/Cpa/PVR = Windkessel pulmonar · dDelay/dTpk = retraso mecánico del VD.
const BASE_R = {
  V0: 22, Es: 0.55, Aed: 0.26, Bed: 0.025,
  V0a: 10, EaMin: 0.16, EaMax: 0.60,
  Rsv: 0.03, Rt: 0.006, Rtr: 0,
  Rp0: 0.0015, Kp: 5.0e-6, Lp: 1.5e-4, Rpr: 0,
  Zcp: 0.008, Cpa: 4.0, PVR: 0.04,
  dDelay: 0.020, dTpk: 0.010,
  psvMax: 30            // presión de llenado máxima de la AD (límite pericárdico/de volumen)
};
const CASES_R = {
  pulmonaryHypertension: { PVR: 0.25, Cpa: 2.2, Es: 1.30 },
  rightHeartFailure: { Es: 0.16, V0: 30, Bed: 0.031, psvMax: 15 },
  pulmonaryEmbolism: { PVR: 0.30, Cpa: 2.5, Bed: 0.032, psvMax: 11 },
  tricuspidRegurgitation: { Rtr: 0.08, EaMin: 0.13, EaMax: 0.34 }
};
export const RIGHT_CASES = Object.keys(CASES_R);

// Rangos de los controles deslizantes (multiplicadores relativos al caso).
export const SLIDERS = {
  hr: { min: 40, max: 120, step: 1 },
  preload: { min: 4, max: 24, step: 0.5 },      // Ppv, mmHg
  afterload: { min: 0.5, max: 2.0, step: 0.05 },// multiplicador de Rp
  contractility: { min: 0.4, max: 2.2, step: 0.05 }, // multiplicador de Emax
  pvr: { min: 0.5, max: 6, step: 0.1 },              // multiplicador de la resistencia vascular pulmonar
  rvcontractility: { min: 0.3, max: 2.0, step: 0.05 } // multiplicador de Emax del VD
};

export function caseDefaults(id) {
  const c = { ...BASE, ...(CASES[id] || {}) };
  return { hr: c.hr, preload: c.Ppv, afterload: 1, contractility: 1, pvr: 1, rvcontractility: 1 };
}

export function buildParams(id, sl = {}) {
  const c = { ...BASE, ...(CASES[id] || {}) };
  const d = caseDefaults(id);
  const s = { ...d, ...sl };
  const hr = s.hr;
  const T = 60 / hr;
  const k = Math.min(1.3, Math.max(0.62, Math.sqrt(T / 0.8)));   // escala de la sístole con la frecuencia
  return {
    ...c, id, hr, T,
    Ppv: s.preload,
    Es: c.Es * s.contractility,
    Rp: c.Rp * s.afterload,
    k,
    PR: c.PR * Math.pow(T / 0.8, 0.25),
    Tpk: c.Tpk * k, Trel: c.Trel * k
  };
}

/** Parámetros del corazón derecho: reutilizan la estructura del izquierdo (misma ecuación de estado). */
export function buildRightParams(pL, id, sl = {}) {
  const c = { ...BASE_R, ...(CASES_R[id] || {}) };
  return {
    ...pL, s3: false, a1: 0.7, a2: 0.45,
    V0: c.V0, Es: c.Es * (sl.rvcontractility ?? 1), Aed: c.Aed, Bed: c.Bed,
    V0a: c.V0a, EaMin: c.EaMin, EaMax: c.EaMax,
    Ppv: 6.4, Rpv: c.Rsv,                       // presión venosa sistémica (se resuelve) y su resistencia
    Rm: c.Rt, Rmr: c.Rtr, Ra0: c.Rp0, Ka: c.Kp, La: c.Lp, Rar: c.Rpr,
    Zc: c.Zcp, Cao: c.Cpa, Rp: c.PVR * (sl.pvr ?? 1), Pven: pL.Ppv,   // presión de las venas pulmonares
    delayEM: pL.delayEM + c.dDelay, Tpk: pL.Tpk + c.dTpk * pL.k, rise: 0.9, psvMax: c.psvMax, side: 'right'
  };
}

const TWO_PI = 2 * Math.PI;
const gauss = (t, c, w, a) => a * Math.exp(-0.5 * ((t - c) / w) ** 2);

function atrialAct(tau, p) {
  if (!p.atrial) return 0;
  const x = tau - p.tAa;
  return x < 0 || x > p.Ta ? 0 : 0.5 * (1 - Math.cos(TWO_PI * x / p.Ta));
}
function ventAct1(x, p) {
  if (x < 0) return 0;
  if (x <= p.Tpk) return Math.pow(Math.sin(0.5 * Math.PI * x / p.Tpk), p.rise ?? 1.3);
  const y = x - p.Tpk;
  return y < p.Trel ? 0.5 * (1 + Math.cos(Math.PI * y / p.Trel)) : 0;
}
function ventAct(tau, p) {
  const t0 = p.tP - 0.04 + p.PR + p.delayEM;           // inicio de la activación mecánica (tras el QRS)
  return Math.max(ventAct1(tau - t0, p), ventAct1(tau + p.T - t0, p));
}

function lvPressure(V, e, p) {
  const pas = p.Aed * (Math.exp(p.Bed * (V - p.V0)) - 1);
  return e * p.Es * (V - p.V0) + (1 - e) * pas;
}

const Q_CLOSE = -110;   // flujo retrógrado (mL/s) al que se cierra la válvula aórtica → incisura dicrota

function deriv(tau, y, p, out, st) {
  const [V, Pc, Q, Va] = y;
  const e = ventAct(tau, p), ea = atrialAct(tau, p);
  const Plv = lvPressure(V, e, p);
  const Pla = (p.EaMin + (p.EaMax - p.EaMin) * ea) * (Va - p.V0a);
  const dpm = Pla - Plv;
  const Qmf = dpm > 0 ? dpm / p.Rm : 0;
  const Qmr = p.Rmr > 0 && dpm < 0 ? -dpm / p.Rmr : 0;
  const Qpv = (p.Ppv - Pla) / p.Rpv;
  const dQ = st.ao ? (Plv - Pc - (p.Zc + p.Ra0 + p.Ka * Math.abs(Q)) * Q) / p.La : 0;
  const Qleak = p.Rar > 0 && !st.ao && Pc > Plv ? (Pc - Plv) / p.Rar : 0;
  out[0] = Qmf - Qmr - Q + Qleak;
  out[1] = (Q - Qleak - (Pc - p.Pven) / p.Rp) / p.Cao;
  out[2] = dQ;
  out[3] = Qpv - Qmf + Qmr;
  return { Plv, Pla, Qmf, Qmr, Qpv, Qleak };
}

function rk4(tau, y, h, p, st) {
  const k1 = [0, 0, 0, 0], k2 = [0, 0, 0, 0], k3 = [0, 0, 0, 0], k4 = [0, 0, 0, 0];
  const yt = [0, 0, 0, 0];
  if (!st.ao && lvPressure(y[0], ventAct(tau, p), p) > y[1]) st.ao = true;   // apertura: P_VI > P_Ao
  deriv(tau, y, p, k1, st);
  for (let i = 0; i < 4; i++) yt[i] = y[i] + 0.5 * h * k1[i];
  deriv(tau + 0.5 * h, yt, p, k2, st);
  for (let i = 0; i < 4; i++) yt[i] = y[i] + 0.5 * h * k2[i];
  deriv(tau + 0.5 * h, yt, p, k3, st);
  for (let i = 0; i < 4; i++) yt[i] = y[i] + h * k3[i];
  deriv(tau + h, yt, p, k4, st);
  for (let i = 0; i < 4; i++) y[i] += (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  if (st.ao && y[2] <= Q_CLOSE) { y[2] = 0; st.ao = false; }   // cierre tras breve reflujo
}

// Simula latidos hasta alcanzar el régimen estacionario y devuelve el último latido muestreado.
export function simulate(p, opts = {}) {
  const sub = opts.coarse ? 1 : 2;                   // pasos de integración por muestra (h = 1 ms o 0,5 ms)
  const nInt = sub * Math.round(p.T / 0.001);
  const h = p.T / nInt;
  const y = opts.y0 ? opts.y0.slice() : [110, 85, 0, 50], st = { ao: false };
  let prev = null, beats = 0, ctl = null;
  const maxBeats = opts.maxBeats || 80;
  if (opts.target != null) {            // lado derecho: la presión de llenado se ajusta hasta igualar el gasto
    p = { ...p, Ppv: opts.ppv0 ?? p.Ppv }; ctl = { target: opts.target, max: opts.maxPpv || 30, slope: 6, prev: null, limited: false, err: 1 };
  }
  while (beats < maxBeats) {
    let sv = 0;
    for (let i = 0; i < nInt; i++) { rk4(i * h, y, h, p, st); sv += y[2] * h; }
    beats++;
    let moved = 0;
    if (ctl) {
      ctl.err = ctl.target - sv;
      if (ctl.prev && Math.abs(p.Ppv - ctl.prev.ppv) > 1e-7) {
        const sl = (sv - ctl.prev.sv) / (p.Ppv - ctl.prev.ppv); if (sl > 0.3) ctl.slope = sl;
      }
      ctl.prev = { sv, ppv: p.Ppv };
      let nx = Math.min(ctl.max, Math.max(0.3, p.Ppv + Math.max(-4, Math.min(4, ctl.err / ctl.slope))));
      ctl.limited = nx >= ctl.max - 1e-9 && ctl.err > 0.3;
      moved = Math.abs(nx - p.Ppv); p.Ppv = nx;
    }
    if (prev && Math.abs(y[0] - prev[0]) < 0.0005 && Math.abs(y[1] - prev[1]) < 0.0005 &&
        Math.abs(y[3] - prev[3]) < 0.0005 && (!ctl || (Math.abs(ctl.err) < 0.02 && moved < 1e-4) || ctl.limited && moved < 1e-9)) break;
    prev = y.slice();
  }
  const n = nInt / sub;
  const F = () => new Float64Array(n + 1);
  const d = { n, T: p.T, dt: p.T / n, beats, p,
    t: F(), plv: F(), pla: F(), pao: F(), pc: F(), vlv: F(), vla: F(),
    aoOpen: F(), qaf: F(), qleak: F(), qmf: F(), qmr: F(), qpv: F(), qa: F(), qm: F(), elas: F() };
  const o = [0, 0, 0, 0];
  for (let i = 0; i <= nInt; i++) {
    if (i % sub === 0) {
      const j = i / sub, tau = i * h;
      const a = deriv(tau, y, p, o, st);
      d.t[j] = tau; d.plv[j] = a.Plv; d.pla[j] = a.Pla; d.pc[j] = y[1];
      d.pao[j] = y[1] + p.Zc * y[2]; d.vlv[j] = y[0]; d.vla[j] = y[3];
      d.aoOpen[j] = st.ao ? 1 : 0; d.qaf[j] = Math.max(0, y[2]); d.qleak[j] = a.Qleak; d.qmf[j] = a.Qmf; d.qmr[j] = a.Qmr; d.qpv[j] = a.Qpv;
      d.qa[j] = y[2] - a.Qleak; d.qm[j] = a.Qmf - a.Qmr; d.elas[j] = ventAct(tau, p);
    }
    if (i < nInt) rk4(i * h, y, h, p, st);
  }
  d.yEnd = y.slice(); d.beatSv = ctl ? ctl.target - ctl.err : null; d.limited = ctl ? ctl.limited : false; d.ppvSolved = p.Ppv;
  addSignals(d, p);
  return d;
}

/* ───────────── Análisis: eventos valvulares, fases e índices hemodinámicos ───────────── */

const lastWhere = (a, f, from, to) => { for (let i = to; i >= from; i--) if (f(a[i])) return i; return -1; };
const firstWhere = (a, f, from, to) => { for (let i = from; i <= to; i++) if (f(a[i])) return i; return -1; };
const argmax = (a, from, to) => { let m = from; for (let i = from; i <= to; i++) if (a[i] > a[m]) m = i; return m; };

export function findEvents(d) {
  const n = d.n, thr = 0.5;
  // La apertura de la válvula de salida se busca desde el inicio de la activación ventricular: con presión
  // telediastólica ≥ presión diastólica arterial (fallo del VD) la válvula puede abrirse antes de la sístole.
  const iAct0 = Math.max(0, firstWhere(d.elas, (v) => v > 0.004, 0, n));
  const iAVO = firstWhere(d.aoOpen, (v) => v > 0.5, iAct0, n);
  if (iAVO < 0) return null;
  let iAVC = firstWhere(d.aoOpen, (v) => v < 0.5, iAVO, n); if (iAVC < 0) iAVC = n;
  // El cierre de la válvula auriculoventricular no ocurre antes de que empiece la activación ventricular,
  // aunque el flujo ya se haya detenido por equilibrio de presiones (llenado casi completo).
  const iAct = firstWhere(d.elas, (v) => v > 0.004, 0, iAVO);
  const iMVC = Math.max(lastWhere(d.qmf, (v) => v > thr, 0, iAVO), iAct < 0 ? 0 : iAct);
  const iMVO = firstWhere(d.qmf, (v) => v > thr, iAVC, n);
  return { iMVC: Math.max(0, iMVC), iAVO, iAVC, iMVO: iMVO < 0 ? n : iMVO };
}

export function analyze(d) {
  const ev = findEvents(d), p = d.p, n = d.n, dt = d.dt;
  if (!ev) return null;
  const t = (i) => i * dt;
  const iPk = argmax(d.qaf, ev.iAVO, ev.iAVC);
  const iE = argmax(d.qmf, ev.iMVO, n);
  const iRF = firstWhere(d.qmf, (v) => v < 0.25 * d.qmf[iE], iE, n);
  const T = d.T, tAs = p.atrial ? p.tAa : T;
  const events = { MVC: t(ev.iMVC), AVO: t(ev.iAVO), AVC: t(ev.iAVC), MVO: t(ev.iMVO) };
  const bounds = { atrial: tAs, peakFlow: t(iPk), endRapidFill: iRF < 0 ? T : t(iRF), peakE: t(iE) };
  const phaseAt = (tt) => {
    const x = ((tt % T) + T) % T;
    if (x >= events.MVC && x < events.AVO) return 1;
    if (x >= events.AVO && x < bounds.peakFlow) return 2;
    if (x >= bounds.peakFlow && x < events.AVC) return 3;
    if (x >= events.AVC && x < events.MVO) return 4;
    if (x >= events.MVO && x < bounds.endRapidFill) return 5;
    if (p.atrial && x >= tAs && x < events.MVC) return 0;
    return 6;
  };
  // segmentos de fase (para las bandas del Wiggers)
  const segments = [];
  let cur = phaseAt(0), start = 0;
  for (let i = 1; i <= n; i++) {
    const ph = i === n ? -1 : phaseAt(t(i));
    if (ph !== cur) { segments.push({ phase: cur, t0: start, t1: t(i) }); cur = ph; start = t(i); }
  }
  const sum = (a, f, g) => { let s = 0; for (let i = f; i <= g; i++) s += a[i] * dt; return s; };
  const mx = (a, f = 0, g = n) => { let m = -Infinity; for (let i = f; i <= g; i++) if (a[i] > m) m = a[i]; return m; };
  const mn = (a, f = 0, g = n) => { let m = Infinity; for (let i = f; i <= g; i++) if (a[i] < m) m = a[i]; return m; };
  const edv = d.vlv[ev.iMVC], esv = d.vlv[ev.iAVC];
  const svFwd = sum(d.qaf, 0, n), vMR = sum(d.qmr, 0, n), vAR = sum(d.qleak, 0, n);
  let dpdt = 0; for (let i = 1; i <= n; i++) dpdt = Math.max(dpdt, (d.plv[i] - d.plv[i - 1]) / dt);
  let grad = 0; for (let i = ev.iAVO; i <= ev.iAVC; i++) grad = Math.max(grad, d.plv[i] - d.pao[i]);
  let work = 0; for (let i = 1; i <= n; i++) work -= 0.5 * (d.plv[i] + d.plv[i - 1]) * (d.vlv[i] - d.vlv[i - 1]);
  let mapSum = 0; for (let i = 0; i < n; i++) mapSum += d.pao[i]; // media temporal de la presión aórtica
  const iA = argmax(d.pla, Math.round(tAs / dt), ev.iMVC), iV = argmax(d.pla, ev.iAVO, ev.iMVO);
  const idx = {
    hr: p.hr, edv, esv, svNet: edv - esv, svFwd, co: svFwd * p.hr / 1000,
    ef: (edv - esv) / edv, sbp: mx(d.pao), dbp: mn(d.pao), map: mapSum / n,
    lvedp: d.plv[ev.iMVC], lvMax: mx(d.plv), dpdtMax: dpdt, gradPeak: grad,
    laMean: d.pla.reduce((a, b) => a + b, 0) / (n + 1), aWave: p.atrial ? d.pla[iA] : null, vWave: d.pla[iV],
    mrFraction: vMR / (svFwd + vMR), arFraction: vAR / svFwd, strokeWorkJ: work * 1.33322e-4,
    laMax: mx(d.pla), laMin: mn(d.pla)
  };
  idx.pp = idx.sbp - idx.dbp;
  return { events, bounds, segments, phaseAt, idx, tA: t(iA), tV: t(iV) };
}

/* ───────────── Señales sintéticas: ECG y fonocardiograma anclados a los eventos ───────────── */

function addSignals(d, p) {
  const ev = findEvents(d);
  const T = d.T, n = d.n, dt = d.dt;
  d.ecg = new Float64Array(n + 1); d.pcg = new Float64Array(n + 1);
  const tq = p.tP - 0.04 + p.PR, k = p.k;
  for (let i = 0; i <= n; i++) {
    const t = i * dt;
    let e = gauss(t, tq + 0.012, 0.007, -0.12) + gauss(t, tq + 0.036, 0.010, 1.15) +
            gauss(t, tq + 0.062, 0.008, -0.28) + gauss(t, tq + 0.27 * k, 0.05 * k, 0.32);
    if (p.atrial) e += gauss(t, p.tP, 0.02, 0.15);
    else e += 0.03 * Math.sin(TWO_PI * 5 * t / T + 0.4) + 0.022 * Math.sin(TWO_PI * 7 * t / T + 1.9) +
              0.018 * Math.sin(TWO_PI * 9 * t / T + 3.1);
    d.ecg[i] = e;
  }
  if (!ev) return;
  const a1 = p.a1 ?? 1, a2 = p.a2 ?? 0.8, fs = p.side === 'right' ? 0.85 : 1;
  const bursts = [{ t0: ev.iMVC * dt, a: a1, f: 60 * fs, tau: 0.022 },
                  { t0: ev.iAVC * dt + 0.004, a: a2, f: 92 * fs, tau: 0.018 }];
  if (p.s3) bursts.push({ t0: Math.min(ev.iMVO * dt + 0.04, T - 0.04), a: 0.5, f: 34, tau: 0.04 });   // S3: llenado rápido
  const fr = [95, 130, 170, 210, 250, 290].map((f) => Math.max(1, Math.round(f * T)) / T);
  for (let i = 0; i <= n; i++) {
    const t = i * dt;
    let s = 0;
    for (const b of bursts) { const x = t - b.t0; if (x >= 0) s += b.a * Math.exp(-x / b.tau) * Math.sin(TWO_PI * b.f * x); }
    const dPv = Math.max(0, d.plv[i] - d.pao[i]);
    const env = 0.16 * Math.max(0, Math.sqrt(dPv) - 2.2) + 0.045 * Math.sqrt(d.qmr[i]) + 0.05 * Math.sqrt(d.qleak[i]);
    if (env > 0) { let z = 0; for (let j = 0; j < fr.length; j++) z += Math.sin(TWO_PI * fr[j] * t + 1.7 * j * j); s += env * z / 3; }
    d.pcg[i] = s;
  }
}

export function sampleAt(d, t) {
  const x = (((t % d.T) + d.T) % d.T) / d.dt;
  const i = Math.min(d.n - 1, Math.floor(x)), f = x - i;
  const L = (a) => a[i] + (a[i + 1] - a[i]) * f;
  return { t: i * d.dt + f * d.dt, plv: L(d.plv), pla: L(d.pla), pao: L(d.pao), vlv: L(d.vlv), vla: L(d.vla),
    qa: L(d.qa), qaf: L(d.qaf), qm: L(d.qm), qmf: L(d.qmf), qmr: L(d.qmr), qleak: L(d.qleak), qpv: L(d.qpv),
    ecg: L(d.ecg), pcg: L(d.pcg), elas: L(d.elas) };
}

// Relaciones P-V de referencia para el diagrama (ESPVR y EDPVR)
export function espvr(p, V) { return p.Es * (V - p.V0); }
export function edpvr(p, V) { return p.Aed * (Math.exp(p.Bed * (V - p.V0)) - 1); }

/* ───────────── Acoplamiento biventricular ───────────── */

const strokeOf = (d, key) => { let s = 0; for (let i = 0; i < d.n; i++) s += d[key][i] * d.dt; return s; };

/**
 * Resuelve el corazón izquierdo y el derecho acoplados en serie.
 *  1. Se simula el VI con su precarga (presión venosa pulmonar).
 *  2. El retorno pulmonar del VI es el gasto que debe mover el VD: se ajusta la presión venosa sistémica
 *     (llenado de la AD) hasta que el volumen de eyección del VD lo iguala.
 *  3. Si el VD no puede (presión de llenado máxima), baja el llenado del VI y se repite hasta que ambos
 *     gastos coinciden (interdependencia ventricular en serie, p. ej. en el TEP agudo).
 */
export function solveCase(id, sl = {}) {
  let pL = buildParams(id, sl), dL = simulate(pL), dR = null, pR = null, limited = false;
  for (let it = 0; it < 12; it++) {
    const target = strokeOf(dL, 'qpv');
    pR = buildRightParams(pL, id, sl);
    dR = simulate(pR, { coarse: true, target, maxPpv: pR.psvMax, y0: dR ? dR.yEnd : null, ppv0: dR ? dR.ppvSolved : null });
    limited = dR.limited;
    const miss = target - dR.beatSv;
    if (!limited || miss < 0.8) break;
    pL = { ...pL, Ppv: Math.max(2, pL.Ppv - Math.min(5, miss / 4)) };
    dL = simulate(pL, { y0: dL.yEnd });
  }
  // fonocardiograma: ambos lados comparten la misma señal (S1 = M1 + T1, S2 = A2 + P2, soplos de los dos lados)
  const pcg = new Float64Array(dL.n + 1);
  for (let i = 0; i <= dL.n; i++) pcg[i] = dL.pcg[i] + dR.pcg[i];
  dL.pcg = pcg; dR.pcg = pcg; dR.ecg = dL.ecg;
  const aL = analyze(dL), aR = analyze(dR);
  return { id, pL, pR, dL, dR, aL, aR, limited, ppvEff: pL.Ppv, svTarget: strokeOf(dL, 'qpv') };
}
