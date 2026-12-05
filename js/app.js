// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>

import { CASE_IDS, SLIDERS, buildParams, caseDefaults, simulate, analyze, sampleAt } from './cardiac-model.js';
import { I18N, LANGS } from './i18n.js';
import { fitCanvas, readTheme } from './draw/common.js';
import { drawHeart, advanceFlow } from './draw/heart.js';
import { layoutWiggers, drawWigStatic, drawWigCursor } from './draw/wiggers.js';
import { drawPV } from './draw/pvloop.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* almacenamiento no disponible */ } }
};
const MURMUR = { aorticStenosis: 'sys', mitralRegurgitation: 'holo', aorticRegurgitation: 'dia' };
const LESION = (id) => ({ as: id === 'aorticStenosis', mr: id === 'mitralRegurgitation', ar: id === 'aorticRegurgitation' });

const state = {
  lang: LANGS.includes(store.get('cw-lang')) ? store.get('cw-lang') : (navigator.language || 'es').slice(0, 2),
  theme: store.get('cw-theme') || 'auto', caseId: 'normal', sl: {}, d: null, an: null, lay: null,
  t: 0, playing: !matchMedia('(prefers-reduced-motion: reduce)').matches, speed: 0.25, last: null, dragging: false,
  lastPhase: -1, lastValves: '', th: null, dirty: true, snap: true
};
if (!LANGS.includes(state.lang)) state.lang = 'es';
const L = () => I18N[state.lang];
const cv = { heart: $('heart'), wig: $('wiggers'), pv: $('pvloop') };
const view = {};
const layer = document.createElement('canvas');

/* ───────── textos ───────── */
function resolve(path) { return path.split('.').reduce((o, k) => (o ? o[k] : undefined), L()); }
function translatePage() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => { const v = resolve(el.dataset.i18n); if (typeof v === 'string') el.textContent = v; });
  document.querySelectorAll('.lang-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
  const sel = $('case-select'), cur = state.caseId; sel.innerHTML = '';
  for (const id of CASE_IDS) { const o = document.createElement('option'); o.value = id; o.textContent = L().cases[id].n; sel.append(o); }
  sel.value = cur;
  $('btn-prev').setAttribute('aria-label', L().ui.back); $('btn-next').setAttribute('aria-label', L().ui.fwd);
  $('btn-theme').setAttribute('aria-label', `${L().ui.theme}: ${L().ui['theme' + state.theme[0].toUpperCase() + state.theme.slice(1)]}`);
  $('heart').setAttribute('aria-label', L().ui.heart); $('wiggers').setAttribute('aria-label', L().ui.wiggers); $('pvloop').setAttribute('aria-label', L().ui.pv);
  syncPlay(); renderCaseText(); renderLegends(); renderIndices(); renderSliderLabels(); state.lastPhase = -1; state.lastValves = ''; state.dirty = true;
}
function renderCaseText() {
  const c = L().cases[state.caseId];
  $('case-desc').textContent = c.d;
  $('observe').innerHTML = ''; for (const o of c.o) { const li = document.createElement('li'); li.textContent = o; $('observe').append(li); }
  $('quiz-q').textContent = c.q; $('quiz-a').textContent = c.a; setAnswer(false);
}
function setAnswer(open) { $('quiz-a').hidden = !open; $('btn-answer').textContent = open ? L().ui.hideAnswer : L().ui.showAnswer; $('btn-answer').setAttribute('aria-expanded', String(open)); }
function syncPlay() { $('btn-play').textContent = state.playing ? `⏸ ${L().ui.pause}` : `▶ ${L().ui.play}`; }

/* ───────── controles ───────── */
const FMT = { hr: (v) => `${Math.round(v)} ${L().ui.bpm}`, preload: (v) => `${(+v).toFixed(1)} mmHg`, afterload: (v) => `×${(+v).toFixed(2)}`, contractility: (v) => `×${(+v).toFixed(2)}` };
function renderSliderLabels() { for (const k of Object.keys(SLIDERS)) $('o-' + k).textContent = FMT[k](current()[k]); }
function current() { return { ...caseDefaults(state.caseId), ...state.sl }; }
function initSliders() {
  for (const [k, r] of Object.entries(SLIDERS)) { const el = $('s-' + k); el.min = r.min; el.max = r.max; el.step = r.step; el.addEventListener('input', () => { state.sl[k] = parseFloat(el.value); renderSliderLabels(); schedule(); }); }
}
function loadSliders() { const c = current(); for (const k of Object.keys(SLIDERS)) $('s-' + k).value = c[k]; renderSliderLabels(); }
let pending = false;
function schedule() { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; recompute(true); }); }

function recompute(keepPhase) {
  const frac = state.d ? state.t / state.d.T : 0;
  const p = buildParams(state.caseId, state.sl);
  state.d = simulate(p); state.an = analyze(state.d);
  state.t = keepPhase ? frac * state.d.T : 0;
  const sc = $('scrub'); sc.max = state.d.T; sc.step = state.d.T / 2000;
  renderLegends(); renderIndices(); state.dirty = true; state.lastPhase = -1; state.lastValves = '';
}

/* ───────── paneles HTML ───────── */
function renderLegends() {
  if (!state.an) return;
  const ol = $('phase-legend'); ol.innerHTML = '';
  L().phases.forEach((ph, i) => {
    const seg = state.an.segments.find((s) => s.phase === i); if (!seg) return;
    const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.dataset.phase = i;
    b.innerHTML = `<span class="chip" style="background:var(--band${i}); border-color:var(--muted)">${i + 1}</span><span></span>`;
    b.lastChild.textContent = `${ph.n} · ${Math.round((seg.t1 - seg.t0) * 1000)} ms`;
    b.addEventListener('click', () => { state.playing = false; syncPlay(); state.t = (seg.t0 + seg.t1) / 2; });
    li.append(b); ol.append(li);
  });
  const ul = $('event-legend'); ul.innerHTML = ''; for (const t of L().wig.evLegend) { const li = document.createElement('li'); li.textContent = t; ul.append(li); }
}
function renderIndices() {
  if (!state.an) return;
  const i = state.an.idx, x = L().idx, f = (v, n = 0) => Number(v).toFixed(n);
  const rows = [
    [x.hr, `${f(i.hr)} <small>${L().ui.bpm}</small>`], [x.sv, `${f(i.svFwd)} <small>mL</small>`], [x.co, `${f(i.co, 1)} <small>L/min</small>`],
    [x.edv, `${f(i.edv)} <small>mL</small>`], [x.esv, `${f(i.esv)} <small>mL</small>`], [x.ef, `${f(i.ef * 100)} <small>%</small>`],
    [x.bp, `${f(i.sbp)}/${f(i.dbp)} <small>mmHg</small>`], [x.map, `${f(i.map)} <small>mmHg</small>`], [x.pp, `${f(i.pp)} <small>mmHg</small>`],
    [x.lvedp, `${f(i.lvedp, 1)} <small>mmHg</small>`], [x.lvmax, `${f(i.lvMax)} <small>mmHg</small>`], [x.dpdt, `${f(i.dpdtMax, 0)} <small>mmHg/s</small>`],
    [x.grad, `${f(i.gradPeak, 1)} <small>mmHg</small>`], [x.la, `${f(i.laMean, 1)} <small>mmHg</small>`],
    [x.av, `${i.aWave == null ? x.none : f(i.aWave)} / ${f(i.vWave)} <small>mmHg</small>`], [x.sw, `${f(i.strokeWorkJ, 2)} <small>J</small>`]
  ];
  if (i.mrFraction > 0.02) rows.push([x.mr, `${f(i.mrFraction * 100)} <small>%</small>`]);
  if (i.arFraction > 0.02) rows.push([x.ar, `${f(i.arFraction * 100)} <small>%</small>`]);
  $('indices').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}

/* ───────── lienzos ───────── */
function fit(name) { const r = fitCanvas(cv[name]); view[name] = r; }
function rebuildLayer() {
  const v = view.wig, dpr = v.dpr;
  layer.width = Math.round(v.w * dpr); layer.height = Math.round(v.h * dpr);
  const lctx = layer.getContext('2d'); lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  state.lay = layoutWiggers(v.w, v.h, state.d);
  drawWigStatic(lctx, state.lay, state.d, state.an, state.th, { L: L().wig, murmur: MURMUR[state.caseId] });
}
function frame(ts) {
  const dtReal = state.last == null ? 0 : Math.min(0.1, (ts - state.last) / 1000); state.last = ts;
  if (state.dirty) {
    state.th = readTheme(); for (const n of ['heart', 'wig', 'pv']) fit(n); rebuildLayer(); state.dirty = false;
  }
  const d = state.d, an = state.an;
  let dtSim = 0;
  if (state.playing && !state.dragging) { dtSim = dtReal * state.speed; state.t = (state.t + dtSim) % d.T; }
  const s = sampleAt(d, state.t);
  if (dtSim) advanceFlow(dtSim, s);
  $('scrub').value = s.t;

  const vh = view.heart; vh.ctx.clearRect(0, 0, vh.w, vh.h);
  drawHeart(vh.ctx, vh.w, vh.h, s, state.th, { lesion: LESION(state.caseId), L: L().lbl, dtReal, snap: state.snap || !state.playing }); state.snap = false;
  const vw = view.wig; vw.ctx.clearRect(0, 0, vw.w, vw.h); vw.ctx.drawImage(layer, 0, 0, vw.w, vw.h);
  drawWigCursor(vw.ctx, state.lay, d, an, s, state.th, {});
  const vp = view.pv; drawPV(vp.ctx, vp.w, vp.h, d, an, s, state.th, { L: L().pv });

  const ph = an.phaseAt(s.t);
  if (ph !== state.lastPhase) {
    state.lastPhase = ph; $('phase-title').textContent = `${ph + 1}. ${L().phases[ph].n}`; $('phase-desc').textContent = L().phases[ph].d;
    document.querySelectorAll('#phase-legend button').forEach((b) => b.setAttribute('aria-current', String(+b.dataset.phase === ph)));
  }
  const mo = s.qmf > 0.5, ao = d.aoOpen[Math.min(d.n, Math.round(s.t / d.dt))] > 0.5, key = `${mo}${ao}`;
  if (key !== state.lastValves) {
    state.lastValves = key;
    for (const [id, name, open] of [['pill-mitral', L().ui.mitral, mo], ['pill-aortic', L().ui.aortic, ao]]) {
      const el = $(id); el.textContent = `${name}: ${open ? L().ui.open : L().ui.closed}`; el.className = 'pill ' + (open ? 'open' : 'closed');
    }
  }
  requestAnimationFrame(frame);
}

/* ───────── eventos ───────── */
function bind() {
  $('case-select').addEventListener('change', (e) => { state.caseId = e.target.value; state.sl = {}; loadSliders(); recompute(false); renderCaseText(); state.snap = true; });
  $('btn-reset').addEventListener('click', () => { state.sl = {}; loadSliders(); recompute(true); });
  $('btn-play').addEventListener('click', () => { state.playing = !state.playing; syncPlay(); });
  const step = (dt) => { state.playing = false; syncPlay(); state.t = (((state.t + dt) % state.d.T) + state.d.T) % state.d.T; state.snap = true; };
  $('btn-prev').addEventListener('click', () => step(-0.005)); $('btn-next').addEventListener('click', () => step(0.005));
  $('speed').addEventListener('change', (e) => { state.speed = parseFloat(e.target.value) || 0.25; });
  $('scrub').addEventListener('input', (e) => { state.playing = false; syncPlay(); state.t = parseFloat(e.target.value) || 0; state.snap = true; });
  $('btn-answer').addEventListener('click', () => setAnswer($('quiz-a').hidden));
  document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { state.lang = b.dataset.lang; store.set('cw-lang', state.lang); translatePage(); }));
  $('btn-theme').addEventListener('click', () => {
    state.theme = { auto: 'light', light: 'dark', dark: 'auto' }[state.theme]; store.set('cw-theme', state.theme); applyTheme(); translatePage();
  });
  const wig = cv.wig, at = (e) => { const r = wig.getBoundingClientRect(); return state.lay.xt(e.clientX - r.left); };
  wig.addEventListener('pointerdown', (e) => { state.dragging = true; state.playing = false; syncPlay(); wig.setPointerCapture(e.pointerId); state.t = at(e); state.snap = true; });
  wig.addEventListener('pointermove', (e) => { if (state.dragging) { state.t = at(e); state.snap = true; } });
  const up = () => { state.dragging = false; }; wig.addEventListener('pointerup', up); wig.addEventListener('pointercancel', up);
  window.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase(); if (['input', 'select', 'textarea'].includes(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ' && tag !== 'button') { e.preventDefault(); $('btn-play').click(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-0.005); } else if (e.key === 'ArrowRight') { e.preventDefault(); step(0.005); }
  });
  new ResizeObserver(() => { state.dirty = true; }).observe(document.body);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { state.dirty = true; });
}
function applyTheme() {
  if (state.theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', state.theme);
  $('theme-ico').textContent = { auto: '◐', light: '☀', dark: '☾' }[state.theme]; state.dirty = true;
}

applyTheme(); initSliders(); bind(); loadSliders(); recompute(false); translatePage();
requestAnimationFrame(frame);
