// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>
import { CYCLE_DURATION, evaluateCardiacCycle, sampleFullCycle } from './cardiac-model.js';
import { I18N, translatePage } from './i18n.js';

const PHASE_KEYS = [
  'atrialSystole', 'isovolumetricContraction', 'ventricularEjection',
  'isovolumetricRelaxation', 'ventricularFilling', 'ventricularFilling'
];
const state = {
  lang: 'es', t: 0, playing: true, speed: 0.5,
  lastTs: null, samples: sampleFullCycle(400)
};
const canvas = document.getElementById('wiggers-canvas');
const ctx = canvas.getContext('2d');
const scrubber = document.getElementById('time-scrubber');
const btnPlay = document.getElementById('btn-play');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const speedSel = document.getElementById('speed-select');
function resizeCanvas() {
  const r = canvas.parentElement.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(300, Math.floor(r.width * dpr));
  canvas.height = Math.max(400, Math.floor(r.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function syncPlayLabel() {
  btnPlay.textContent = state.playing ? I18N[state.lang].btnPause : I18N[state.lang].btnPlay;
}
function stepTime(dt) {
  state.playing = false; syncPlayLabel();
  state.t = (state.t + dt + CYCLE_DURATION) % CYCLE_DURATION;
  render();
}
function scrubAt(clientX) {
  const r = canvas.getBoundingClientRect();
  const plotW = Math.max(10, r.width - 74);
  const ratio = Math.max(0, Math.min(1, (clientX - r.left - 54) / plotW));
  state.playing = false; syncPlayLabel();
  state.t = ratio * CYCLE_DURATION; render();
}
function setValve(id, label, open, dict) {
  const el = document.getElementById(id);
  el.textContent = `${label}: ${open ? dict.open : dict.closed}`;
  el.className = `pill ${open ? 'open' : 'closed'}`;
}
function updateSvgHeart(d) {
  const lvScale = 0.84 + ((d.lvV - 50) / 70) * 0.22;
  const laScale = 0.92 + ((d.laP - 3) / 14) * 0.14;
  document.getElementById('svg-lv-group').style.transform = `scale(${lvScale.toFixed(3)})`;
  document.getElementById('svg-la-group').style.transform = `scale(${laScale.toFixed(3)})`;
  document.getElementById('svg-lv-v').textContent = `${Math.round(d.lvV)} mL`;
  const mAngle = d.mitralOpen ? 24 : 0;
  const aAngle = d.aorticOpen ? 22 : 0;
  document.getElementById('valve-mitral-l').style.transform = `rotate(${mAngle}deg)`;
  document.getElementById('valve-mitral-r').style.transform = `rotate(${-mAngle}deg)`;
  document.getElementById('valve-aortic-l').style.transform = `rotate(${-aAngle}deg)`;
  document.getElementById('valve-aortic-r').style.transform = `rotate(${aAngle}deg)`;
}
function drawCurve(samples, getter, color, x0, plotW, y0, h, minV, maxV) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.shadowColor = color; ctx.shadowBlur = 8; ctx.beginPath();
  samples.forEach((s, idx) => {
    const x = x0 + (s.t / CYCLE_DURATION) * plotW;
    const norm = (getter(s) - minV) / (maxV - minV);
    const y = y0 + h - norm * h;
    if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke(); ctx.restore();
}
function drawWiggersCanvas(d) {
  const w = canvas.clientWidth || 700, h = canvas.clientHeight || 430;
  const top = 18, gap = 10, bottom = 12;
  const usable = Math.max(100, h - top - bottom - 3 * gap);
  const x0 = 54, plotW = Math.max(10, w - 74);
  const pH = usable * 0.46, vH = usable * 0.22, sH = usable * 0.16;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = '#141e30'; ctx.lineWidth = 1;
  [0, 40, 80, 120].forEach((p) => {
    const y = top + pH - (p / 140) * pH;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + plotW, y); ctx.stroke();
    ctx.fillStyle = '#7c8da6'; ctx.font = '10px monospace'; ctx.fillText(`${p}`, 14, y + 3);
  });
  const vY0 = top + pH + gap, ecgY0 = vY0 + vH + gap, phY0 = ecgY0 + sH + gap;
  drawCurve(state.samples, (s) => s.aoP, '#ff2a6d', x0, plotW, top, pH, 0, 140);
  drawCurve(state.samples, (s) => s.lvP, '#00f3ff', x0, plotW, top, pH, 0, 140);
  drawCurve(state.samples, (s) => s.laP, '#fcee09', x0, plotW, top, pH, 0, 140);
  drawCurve(state.samples, (s) => s.lvV, '#05ffa1', x0, plotW, vY0, vH, 40, 130);
  drawCurve(state.samples, (s) => s.ecg, '#39ff14', x0, plotW, ecgY0, sH, -0.5, 1.5);
  drawCurve(state.samples, (s) => s.phono, '#b967ff', x0, plotW, phY0, sH, -1.2, 1.2);
  const cx = x0 + (d.t / CYCLE_DURATION) * plotW;
  ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(cx, 12); ctx.lineTo(cx, h - 10);
  ctx.stroke(); ctx.restore();
}
function render() {
  const d = evaluateCardiacCycle(state.t), dict = I18N[state.lang] || I18N.es;
  const phase = dict.phases[PHASE_KEYS[d.phaseIndex]] || dict.phases.atrialSystole;
  scrubber.value = d.t.toFixed(3);
  document.getElementById('time-readout').textContent = `t = ${d.t.toFixed(3)} s`;
  document.getElementById('phase-title').textContent = phase.title;
  document.getElementById('phase-desc').textContent = phase.desc;
  document.getElementById('val-aop').textContent = `${d.aoP.toFixed(1)} mmHg`;
  document.getElementById('val-lvp').textContent = `${d.lvP.toFixed(1)} mmHg`;
  document.getElementById('val-lap').textContent = `${d.laP.toFixed(1)} mmHg`;
  document.getElementById('val-lvv').textContent = `${d.lvV.toFixed(1)} mL`;
  setValve('pill-mitral', dict.mitral, d.mitralOpen, dict);
  setValve('pill-aortic', dict.aortic, d.aorticOpen, dict);
  updateSvgHeart(d); drawWiggersCanvas(d);
}
let dragging = false;
canvas.addEventListener('pointerdown', (e) => { dragging = true; scrubAt(e.clientX); });
window.addEventListener('pointermove', (e) => { if (dragging) scrubAt(e.clientX); });
window.addEventListener('pointerup', () => { dragging = false; });
scrubber.addEventListener('input', () => {
  state.playing = false; syncPlayLabel(); state.t = parseFloat(scrubber.value) || 0; render();
});
btnPlay.addEventListener('click', () => { state.playing = !state.playing; syncPlayLabel(); });
btnPrev.addEventListener('click', () => stepTime(-0.005));
btnNext.addEventListener('click', () => stepTime(0.005));
speedSel.addEventListener('change', () => { state.speed = parseFloat(speedSel.value) || 0.5; });
document.querySelectorAll('.lang-btn').forEach((btn) => btn.addEventListener('click', () => {
  state.lang = btn.dataset.lang;
  document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('active', b === btn));
  translatePage(state.lang); syncPlayLabel(); render();
}));
window.addEventListener('resize', () => { resizeCanvas(); render(); });
function tick(ts) {
  if (state.lastTs !== null && state.playing) {
    state.t = (state.t + ((ts - state.lastTs) / 1000) * state.speed) % CYCLE_DURATION;
  }
  state.lastTs = ts; render(); requestAnimationFrame(tick);
}
resizeCanvas(); translatePage(state.lang); syncPlayLabel(); render(); requestAnimationFrame(tick);
