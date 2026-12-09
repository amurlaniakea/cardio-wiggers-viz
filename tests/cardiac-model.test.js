// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CASE_IDS, SLIDERS, buildParams, caseDefaults, simulate, analyze, sampleAt, espvr, edpvr, solveCase
} from '../js/cardiac-model.js';

const cache = new Map();
function run(id, sl) {
  const key = id + JSON.stringify(sl || {});
  if (!cache.has(key)) {
    const d = simulate(buildParams(id, sl));
    cache.set(key, { d, a: analyze(d) });
  }
  return cache.get(key);
}
const within = (v, lo, hi, what) => assert.ok(v >= lo && v <= hi, `${what} = ${v.toFixed(2)} fuera de [${lo}, ${hi}]`);
const energy = (arr, d, t0, t1) => {
  let e = 0; for (let i = Math.round(t0 / d.dt); i <= Math.round(t1 / d.dt); i++) e += arr[i] * arr[i] * d.dt; return e;
};

describe('Régimen estacionario y conservación', () => {
  it('converge y el latido es periódico (sin saltos al envolver)', () => {
    for (const id of CASE_IDS) {
      const { d } = run(id);
      assert.ok(d.beats < 80, `${id}: no converge`);
      for (const k of ['plv', 'pla', 'pao', 'vlv', 'vla']) {
        assert.ok(Math.abs(d[k][0] - d[k][d.n]) < 0.02, `${id}: ${k} no es periódica`);
      }
      for (const k of ['plv', 'pla', 'pao', 'vlv', 'qmf', 'qa', 'ecg', 'pcg']) {
        assert.ok(d[k].every(Number.isFinite), `${id}: ${k} contiene valores no finitos`);
      }
    }
  });
  it('conserva la masa: entrada pulmonar = salida aórtica neta por latido', () => {
    for (const id of CASE_IDS) {
      const { d } = run(id);
      let vin = 0, vout = 0;
      for (let i = 0; i < d.n; i++) { vin += d.qpv[i] * d.dt; vout += d.qa[i] * d.dt; }
      assert.ok(Math.abs(vin - vout) < 0.6, `${id}: Δ = ${(vin - vout).toFixed(2)} mL`);
    }
  });
});

describe('Adulto sano en reposo', () => {
  const { a } = run('normal');
  it('volúmenes, gasto y fracción de eyección', () => {
    within(a.idx.edv, 110, 140, 'VTD'); within(a.idx.esv, 35, 55, 'VTS');
    within(a.idx.svFwd, 65, 90, 'VS'); within(a.idx.co, 4.5, 6.5, 'GC');
    within(a.idx.ef, 0.58, 0.70, 'FE');
    assert.ok(Math.abs(a.idx.svNet - a.idx.svFwd) < 3, 'VS neto ≈ VS anterógrado');
  });
  it('presiones', () => {
    within(a.idx.sbp, 105, 130, 'PAS'); within(a.idx.dbp, 65, 85, 'PAD'); within(a.idx.map, 80, 105, 'PAM');
    within(a.idx.lvedp, 4, 12, 'PTDVI'); within(a.idx.lvMax, 110, 135, 'PVI máx');
    within(a.idx.laMean, 4, 10, 'PAI media'); within(a.idx.dpdtMax, 1200, 2000, 'dP/dt máx');
    assert.ok(a.idx.gradPeak < 12, `gradiente VI–Ao normal ${a.idx.gradPeak.toFixed(1)}`);
  });
  it('ondas a y v de la aurícula izquierda', () => {
    assert.ok(a.idx.aWave > a.idx.laMean + 1.5, 'onda a visible');
    assert.ok(a.idx.vWave > a.idx.laMean + 1.5, 'onda v visible');
    assert.ok(a.tA < a.events.MVC + 0.02, 'onda a antes del cierre mitral');
    assert.ok(a.tV > a.events.AVO && a.tV < a.events.MVO + 0.01, 'onda v durante la sístole ventricular');
  });
});

describe('Eventos valvulares y fases', () => {
  const { d, a } = run('normal');
  const ms = (x) => x * 1000;
  it('orden y duraciones de los eventos', () => {
    const e = a.events;
    assert.ok(e.MVC < e.AVO && e.AVO < e.AVC && e.AVC < e.MVO, 'CM < AA < CA < AM');
    within(ms(e.AVO - e.MVC), 30, 80, 'contracción isovolumétrica (ms)');
    within(ms(e.AVC - e.AVO), 220, 320, 'tiempo de eyección (ms)');
    within(ms(e.MVO - e.AVC), 40, 100, 'relajación isovolumétrica (ms)');
  });
  it('la mecánica sigue a la eléctrica (S1 tras el QRS, S2 en la onda T)', () => {
    const p = d.p, tq = p.tP - 0.04 + p.PR;
    within(ms(a.events.MVC - tq), 20, 70, 'QRS→CM (ms)');
    assert.ok(a.events.AVC > tq + 0.27 * p.k && a.events.AVC < tq + 0.27 * p.k + 0.19, 'CA en el tramo final de la onda T');
    within(ms(p.PR), 120, 200, 'intervalo PR (ms)');
  });
  it('las válvulas se rigen por gradiente de presión', () => {
    const { plv, pla, pao, pc, qmf, aoOpen } = d;
    for (let i = 0; i <= d.n; i++) {
      if (aoOpen[i] < 0.5) assert.ok(plv[i] <= pc[i] + 0.5, `aórtica cerrada con P_VI > P_Ao en ${i} ms`);
      if (qmf[i] > 0) assert.ok(pla[i] > plv[i], `mitral abierta sin gradiente en ${i} ms`);
      else assert.ok(pla[i] <= plv[i] + 1e-9, `mitral cerrada con gradiente favorable en ${i} ms`);
    }
    for (let i = Math.round(a.events.AVO / d.dt) + 5; i < Math.round(a.events.AVC / d.dt); i++) {
      // con la válvula abierta el VI supera a la aorta; al final de la eyección la inercia sostiene
      // el flujo unos milisegundos contra un gradiente adverso pequeño
      assert.ok(plv[i] > pao[i] - (i < Math.round(a.events.AVC / d.dt) - 25 ? 1 : 10), `aórtica abierta con P_VI < P_Ao en ${i} ms`);
    }
  });
  it('incisura dicrota en la presión aórtica', () => {
    const i = Math.round(a.events.AVC / d.dt);
    let hi = -Infinity, lo = Infinity;
    for (let k = i - 20; k <= i; k++) hi = Math.max(hi, d.pao[k]);
    for (let k = i - 6; k <= i + 10; k++) lo = Math.min(lo, d.pao[k]);
    assert.ok(hi - lo >= 2, `incisura de ${(hi - lo).toFixed(1)} mmHg`);
    assert.ok(d.pao[i + 12] - lo >= 1, 'rebote dicroto tras el cierre');
  });
  it('siete fases, contiguas y que cubren todo el ciclo', () => {
    const seen = new Set(a.segments.map((s) => s.phase));
    assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4, 5, 6]);
    let sum = 0; for (const s of a.segments) { assert.ok(s.t1 > s.t0); sum += s.t1 - s.t0; }
    assert.ok(Math.abs(sum - d.T) < 1e-6);
    assert.equal(a.segments[0].t0, 0);
    assert.equal(a.phaseAt(a.events.AVO + 0.001), 2);
    assert.equal(a.phaseAt(a.events.AVC + 0.001), 4);
  });
});

describe('Casos clínicos', () => {
  const n = run('normal').a.idx;
  it('ejercicio: más frecuencia y gasto, menos VTS', () => {
    const e = run('exercise').a.idx;
    assert.ok(e.hr > n.hr && e.co > 1.3 * n.co && e.esv < n.esv && e.ef > n.ef);
  });
  it('hipertensión: PAS > 140 y PAD > 90', () => {
    const h = run('hypertension').a.idx; assert.ok(h.sbp > 140 && h.dbp > 90);
  });
  it('insuficiencia cardíaca sistólica: FE < 35 %, VTD alto, presiones de llenado elevadas, S3', () => {
    const h = run('heartFailure'); const i = h.a.idx;
    assert.ok(i.ef < 0.35 && i.edv > 150 && i.lvedp > 15 && i.laMean > 10 && i.co < n.co);
    const w = (r) => [r.a.events.MVO + 0.02, Math.min(r.d.T - 0.001, r.a.events.MVO + 0.14)];
    const nn = run('normal');
    assert.ok(energy(h.d.pcg, h.d, ...w(h)) > 3 * energy(nn.d.pcg, nn.d, ...w(nn)), 'S3 presente');
  });
  it('estenosis aórtica: gran gradiente, eyección prolongada, soplo sistólico', () => {
    const s = run('aorticStenosis'), i = s.a.idx, nn = run('normal');
    assert.ok(i.gradPeak > 40 && i.lvMax > i.sbp + 30);
    assert.ok(s.a.events.AVC - s.a.events.AVO > nn.a.events.AVC - nn.a.events.AVO);
    const m = energy(s.d.pcg, s.d, s.a.events.AVO + 0.03, s.a.events.AVC - 0.03);
    const m0 = energy(nn.d.pcg, nn.d, nn.a.events.AVO + 0.03, nn.a.events.AVC - 0.03);
    assert.ok(m > 4 * m0, 'soplo de eyección');
  });
  it('insuficiencia mitral: fracción regurgitante, onda v gigante, soplo holosistólico', () => {
    const m = run('mitralRegurgitation'), i = m.a.idx;
    assert.ok(i.mrFraction > 0.25 && i.vWave > 1.6 * n.vWave && i.laMean > n.laMean + 3);
    assert.ok(i.svFwd < i.svNet, 'parte del volumen eyectado regresa a la aurícula');
    const nn = run('normal');
    const sys = energy(m.d.pcg, m.d, m.a.events.MVC + 0.03, m.a.events.AVC - 0.03);
    assert.ok(sys > 4 * energy(nn.d.pcg, nn.d, nn.a.events.MVC + 0.03, nn.a.events.AVC - 0.03));
  });
  it('insuficiencia aórtica: presión de pulso amplia, PAD baja, soplo diastólico', () => {
    const r = run('aorticRegurgitation'), i = r.a.idx, nn = run('normal');
    assert.ok(i.arFraction > 0.25 && i.pp > 55 && i.dbp < n.dbp - 5 && i.edv > n.edv + 10);
    const dia = energy(r.d.pcg, r.d, r.a.events.AVC + 0.05, r.a.events.AVC + 0.25);
    assert.ok(dia > 4 * energy(nn.d.pcg, nn.d, nn.a.events.AVC + 0.05, nn.a.events.AVC + 0.25));
  });
  it('fibrilación auricular: sin onda a ni onda P; menos llenado que con ritmo sinusal a igual frecuencia', () => {
    const f = run('atrialFibrillation'), s = run('normal', { hr: 85 });
    assert.equal(f.a.idx.aWave, null);
    assert.ok(f.a.idx.edv < s.a.idx.edv - 3);
    assert.equal(f.d.p.atrial, false);
  });
});

describe('Controles', () => {
  const base = run('normal').a.idx;
  it('contractilidad ↑ → VTS ↓; poscarga ↑ → PAS ↑; precarga ↑ → VTD ↑; FC ↑ → ciclo más corto', () => {
    assert.ok(run('normal', { contractility: 1.6 }).a.idx.esv < base.esv);
    assert.ok(run('normal', { afterload: 1.6 }).a.idx.sbp > base.sbp + 15);
    assert.ok(run('normal', { preload: 16 }).a.idx.edv > base.edv + 10);
    assert.ok(run('normal', { hr: 100 }).d.T < run('normal').d.T);
  });
  it('rangos de los controles y valores por defecto coherentes', () => {
    for (const id of CASE_IDS) {
      const c = caseDefaults(id);
      within(c.hr, SLIDERS.hr.min, SLIDERS.hr.max, id + ' FC');
      within(c.preload, SLIDERS.preload.min, SLIDERS.preload.max, id + ' precarga');
    }
  });
  it('combinaciones extremas siguen siendo estables', () => {
    for (const sl of [{ hr: 120, preload: 24, afterload: 0.5, contractility: 2.2 }, { hr: 40, preload: 4, afterload: 2, contractility: 0.3 }]) {
      const { d, a } = run('normal', sl);
      assert.ok(a && d.beats < 80 && a.events.MVC < a.events.AVO && a.events.AVO < a.events.AVC);
    }
  });
});

describe('Relaciones P-V y utilidades', () => {
  it('ESPVR y EDPVR: puntos del bucle entre ambas líneas', () => {
    const { d, a } = run('normal'), p = d.p;
    const iC = Math.round(a.events.AVC / d.dt), iA = Math.round(a.events.MVC / d.dt);
    assert.ok(Math.abs(d.plv[iC] - espvr(p, d.vlv[iC])) < 0.15 * d.plv[iC], 'fin de sístole sobre la ESPVR');
    assert.ok(Math.abs(d.plv[iA] - edpvr(p, d.vlv[iA])) < 8, 'fin de diástole próximo a la EDPVR');
  });
  it('trabajo sistólico ≈ ΔP·VS', () => {
    const { a } = run('normal');
    const est = (a.idx.map - a.idx.lvedp) * a.idx.svFwd * 1.33322e-4;
    assert.ok(a.idx.strokeWorkJ > 0.8 * est && a.idx.strokeWorkJ < 1.4 * est, `${a.idx.strokeWorkJ} vs ${est}`);
  });
  it('sampleAt interpola y envuelve el tiempo', () => {
    const { d } = run('normal');
    const s0 = sampleAt(d, 0.3), s1 = sampleAt(d, 0.3 + d.T), s2 = sampleAt(d, 0.3 - d.T);
    assert.ok(Math.abs(s0.plv - s1.plv) < 1e-9 && Math.abs(s0.plv - s2.plv) < 1e-9);
    const mid = sampleAt(d, 0.3005);
    assert.ok(mid.plv >= Math.min(sampleAt(d, 0.3).plv, sampleAt(d, 0.301).plv) - 1e-9);
  });
});

/* ───────────── Corazón derecho acoplado al izquierdo ───────────── */

const bcache = new Map();
const runB = (id, sl) => { const k = id + JSON.stringify(sl || {}); if (!bcache.has(k)) bcache.set(k, solveCase(id, sl)); return bcache.get(k); };
const integral = (arr, dt, f = 0, g = arr.length - 1) => { let t = 0; for (let i = f; i < g; i++) t += arr[i] * dt; return t; };

describe('Corazón derecho: adulto sano en reposo', () => {
  const { aR, aL, dR, dL } = runB('normal');
  it('presiones, volúmenes y fracción de eyección del VD', () => {
    within(aR.idx.lvMax, 18, 32, 'PVD sistólica'); within(aR.idx.lvedp, 1, 8, 'PTDVD');
    within(aR.idx.sbp, 18, 32, 'PAP sistólica'); within(aR.idx.dbp, 6, 15, 'PAP diastólica'); within(aR.idx.map, 10, 20, 'PAP media');
    within(aR.idx.edv, 110, 150, 'VTD del VD'); within(aR.idx.esv, 40, 70, 'VTS del VD'); within(aR.idx.ef, 0.5, 0.68, 'FE del VD');
    within(aR.idx.laMean, 1, 7, 'PAD media'); assert.ok(aR.idx.gradPeak < 8, 'gradiente VD–pulmonar normal');
  });
  it('ondas a y v de la aurícula derecha (pulso venoso)', () => {
    assert.ok(aR.idx.aWave > aR.idx.laMean + 0.5 && aR.idx.vWave > aR.idx.laMean + 0.5);
  });
  it('los ventrículos están en serie: el VS del VD iguala al retorno pulmonar del VI', () => {
    assert.ok(Math.abs(aR.idx.svFwd - aL.idx.svFwd) < 1.5, `VS VD ${aR.idx.svFwd.toFixed(1)} vs VI ${aL.idx.svFwd.toFixed(1)}`);
    assert.ok(Math.abs(integral(dR.qpv, dR.dt) - integral(dR.qa, dR.dt)) < 0.6, 'masa en el lado derecho');
  });
  it('orden de eventos y relaciones con el lado izquierdo (S1 y S2 desdoblados)', () => {
    const e = aR.events, l = aL.events;
    assert.ok(e.MVC <= e.AVO && e.AVO < e.AVC && e.AVC <= e.MVO, 'CT ≤ AP < CP ≤ AT');
    assert.ok(e.AVO - e.MVC < l.AVO - l.MVC, 'la contracción isovolumétrica derecha es más corta');
    within((e.MVC - l.MVC) * 1000, 0, 40, 'T1 tras M1 (ms)'); within((e.AVC - l.AVC) * 1000, 0, 60, 'P2 tras A2 (ms)');
  });
  it('las válvulas derechas se rigen por gradiente de presión', () => {
    for (let i = 0; i <= dR.n; i++) {
      if (dR.aoOpen[i] < 0.5) assert.ok(dR.plv[i] <= dR.pc[i] + 0.5, `pulmonar cerrada con P_VD > P_AP en ${i} ms`);
      if (dR.qmf[i] > 0) assert.ok(dR.pla[i] > dR.plv[i], `tricúspide abierta sin gradiente en ${i} ms`);
    }
  });
  it('el fonocardiograma contiene los sonidos de ambos lados', () => {
    assert.strictEqual(dL.pcg, dR.pcg);
    const w = (t) => dL.pcg[Math.round(t / dL.dt)];
    let e1 = 0, e0 = 0; for (let i = Math.round(aL.events.MVC / dL.dt); i < Math.round((aR.events.MVC + 0.05) / dL.dt); i++) e1 += dL.pcg[i] ** 2;
    for (let i = Math.round(0.3 / dL.dt); i < Math.round(0.4 / dL.dt); i++) e0 += dL.pcg[i] ** 2;
    assert.ok(e1 > 5 * e0 && Number.isFinite(w(0.2)));
  });
});

describe('Corazón derecho: casos clínicos', () => {
  const n = runB('normal');
  it('el lado izquierdo no cambia cuando solo enferma el derecho (hipertensión pulmonar)', () => {
    const h = runB('pulmonaryHypertension');
    assert.ok(Math.abs(h.aL.idx.svFwd - n.aL.idx.svFwd) < 1.5 && Math.abs(h.aL.idx.sbp - n.aL.idx.sbp) < 2);
  });
  it('hipertensión pulmonar precapilar: PAP media > 25 y PVD sistólica > 40', () => {
    const r = runB('pulmonaryHypertension').aR.idx;
    assert.ok(r.map > 25 && r.lvMax > 40 && r.laMean < 7 && r.dbp > n.aR.idx.dbp + 8);
  });
  it('la insuficiencia cardíaca izquierda eleva la presión pulmonar (hipertensión poscapilar emergente)', () => {
    const r = runB('heartFailure').aR.idx;
    assert.ok(r.map > 19 && r.dbp > 14 && runB('heartFailure').aR.idx.svFwd < n.aR.idx.svFwd);
    assert.ok(runB('mitralRegurgitation').aR.idx.map > n.aR.idx.map + 1.5);
  });
  it('fallo del VD: AD elevada con onda a grande, presiones pulmonares igualadas y caída del gasto izquierdo', () => {
    const f = runB('rightHeartFailure'), r = f.aR.idx;
    assert.ok(r.laMean > n.aR.idx.laMean + 4 && r.aWave > 14 && r.ef < 0.3 && r.edv > 150);
    assert.ok(r.sbp - r.dbp < 10, 'presión de pulso pulmonar estrecha');
    assert.ok(f.ppvEff < f.pL.Ppv || f.aL.idx.svFwd < n.aL.idx.svFwd - 8, 'interdependencia: el VI se llena menos');
    assert.ok(f.aL.idx.sbp < n.aL.idx.sbp - 10);
  });
  it('embolia pulmonar masiva: PAP media > 28, VD dilatado y shock obstructivo por interdependencia', () => {
    const e = runB('pulmonaryEmbolism'), r = e.aR.idx;
    assert.ok(r.map > 28 && r.edv > n.aR.idx.edv && r.ef < 0.45 && r.laMean > n.aR.idx.laMean + 1.5);
    assert.ok(e.ppvEff < 10, `precarga efectiva del VI ${e.ppvEff.toFixed(1)}`);
    assert.ok(e.aL.idx.svFwd < n.aL.idx.svFwd - 20 && e.aL.idx.sbp < n.aL.idx.sbp - 15);
  });
  it('insuficiencia tricúspide: fracción regurgitante, AD y VD dilatados, ondas auriculares altas y soplo holosistólico', () => {
    const t = runB('tricuspidRegurgitation'), r = t.aR.idx;
    assert.ok(r.mrFraction > 0.2 && r.mrFraction < 0.55 && r.edv > 150 && r.laMean > n.aR.idx.laMean + 3 && r.vWave > 10);
    const w = (x) => energy(x.dL.pcg, x.dL, x.aR.events.MVC + 0.03, x.aR.events.AVC - 0.03);
    assert.ok(w(t) > 3 * w(n), 'soplo holosistólico');
  });
  it('la presión venosa pulmonar y el gasto compartido se mantienen coherentes en los doce casos', () => {
    for (const id of CASE_IDS) {
      const r = runB(id);
      assert.ok(r.dR.beats < 90 && r.aR && r.aL, `${id}: sin convergencia`);
      assert.ok(Math.abs(r.dR.beatSv - r.svTarget) < 1.5 || r.limited, `${id}: gastos desiguales`);
      assert.ok(r.dR.pcg.every(Number.isFinite) && r.dR.plv.every(Number.isFinite), `${id}: valores no finitos`);
    }
  });
});

describe('Corazón derecho: controles', () => {
  const n = runB('normal').aR.idx;
  it('↑ resistencia vascular pulmonar → ↑ PAP; ↓ contractilidad del VD → ↑ VTS', () => {
    assert.ok(runB('normal', { pvr: 3 }).aR.idx.map > n.map + 6);
    assert.ok(runB('normal', { rvcontractility: 0.5 }).aR.idx.esv > n.esv + 10);
  });
  it('la precarga del VI se traslada a la presión pulmonar (poscarga del VD)', () => {
    assert.ok(runB('normal', { preload: 18 }).aR.idx.map > n.map + 5);
  });
});

