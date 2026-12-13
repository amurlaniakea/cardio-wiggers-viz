// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>

/** Ajusta el lienzo a su tamaño CSS y a la densidad de píxeles; devuelve el contexto ya escalado. */
export function fitCanvas(canvas) {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = Math.max(160, Math.round(r.width)), h = Math.max(120, Math.round(r.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h, dpr };
}

const TOKENS = [
  'bg', 'panel', 'ink', 'muted', 'line', 'grid', 'accent',
  'c-ao', 'c-lv', 'c-la', 'c-vol', 'c-qa', 'c-qm', 'c-ecg', 'c-pcg',
  'band0', 'band1', 'band2', 'band3', 'band4', 'band5', 'band6',
  'c-pa', 'c-rv', 'c-ra', 'myo', 'myo-dark', 'myo-light', 'blood', 'blood-dark', 'blood-light', 'blood-v', 'blood-v-dark', 'blood-v-light', 'vessel', 'vessel-dark', 'valve', 'jet', 'halo'
];
/** Lee los tokens de color del tema vigente (variables CSS). */
export function readTheme() {
  const cs = getComputedStyle(document.documentElement);
  const th = {};
  for (const k of TOKENS) th[k] = cs.getPropertyValue('--' + k).trim() || '#888';
  return th;
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

/** Texto con halo para que sea legible sobre cualquier fondo. */
export function haloText(ctx, text, x, y, color, halo, size = 12, weight = 600, align = 'left') {
  ctx.save();
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = halo; ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.restore();
}

/** Valores "bonitos" para ejes: devuelve el paso de la rejilla. */
export function niceStep(range, target = 5) {
  const raw = range / target, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / mag;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * mag;
}
