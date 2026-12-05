// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>

export const CYCLE_DURATION = 0.8;

const gauss = (t, c, w, a) => a * Math.exp(-0.5 * ((t - c) / w) ** 2);
const smooth = (e0, e1, x) => {
  const u = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return u * u * (3 - 2 * u);
};

export function evaluateCardiacCycle(rawT) {
  const t = ((rawT % CYCLE_DURATION) + CYCLE_DURATION) % CYCLE_DURATION;

  const ecg =
    gauss(t, 0.045, 0.016, 0.24) +
    gauss(t, 0.095, 0.005, -0.18) +
    gauss(t, 0.110, 0.006, 1.35) +
    gauss(t, 0.125, 0.006, -0.32) +
    gauss(t, 0.340, 0.026, 0.38);

  const laP =
    5.5 +
    gauss(t, 0.075, 0.022, 6.5) +
    gauss(t, 0.145, 0.014, 3.8) +
    gauss(t, 0.440, 0.038, 7.2);

  let lvP = 5.0 + gauss(t, 0.078, 0.022, 5.2);
  if (t >= 0.11 && t <= 0.46) {
    const rise = smooth(0.11, 0.18, t);
    const fall = 1 - smooth(0.36, 0.44, t);
    lvP = Math.max(lvP, 8.0 + rise * fall * 96 + gauss(t, 0.255, 0.068, 118) * 0.22);
  }
  if (t > 0.43 && t < 0.56) lvP -= gauss(t, 0.48, 0.035, 3.2);
  lvP = Math.max(2.5, lvP);

  let aoP;
  if (t < 0.165) aoP = 86 * Math.exp(-t * 0.62);
  else if (t <= 0.40) aoP = 78.5 + Math.sin(((t - 0.165) / 0.235) * Math.PI) * 41.5;
  else {
    const notch = -gauss(t, 0.405, 0.007, 4.5) + gauss(t, 0.422, 0.012, 4.8);
    aoP = 99.0 * Math.exp(-(t - 0.40) * 0.36) + notch;
  }

  const mitralOpen = t < 0.115 || (t > 0.445 && laP >= lvP);
  const aorticOpen = t >= 0.165 && t <= 0.40;

  let lvV = 112.0;
  if (t < 0.115) lvV = 112.0 + smooth(0.02, 0.11, t) * 8.0;
  else if (t < 0.165) lvV = 120.0;
  else if (t <= 0.40) lvV = 120.0 - smooth(0.165, 0.395, t) * 70.0;
  else if (t <= 0.445) lvV = 50.0;
  else lvV = 50.0 + smooth(0.445, 0.58, t) * 48.0 + smooth(0.58, 0.80, t) * 14.0;

  const phono =
    gauss(t, 0.120, 0.014, 1.0) * Math.sin(2 * Math.PI * 55 * t) +
    gauss(t, 0.405, 0.011, 0.85) * Math.sin(2 * Math.PI * 85 * t);

  const phaseIndex =
    t < 0.115 ? 0 : t < 0.165 ? 1 : t <= 0.40 ? 2 : t <= 0.445 ? 3 : t <= 0.60 ? 4 : 5;

  return {
    t,
    aoP: +aoP.toFixed(2),
    lvP: +lvP.toFixed(2),
    laP: +laP.toFixed(2),
    lvV: +lvV.toFixed(2),
    ecg: +ecg.toFixed(4),
    phono: +phono.toFixed(4),
    mitralOpen,
    aorticOpen,
    phaseIndex
  };
}

export function sampleFullCycle(steps = 400) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const s = evaluateCardiacCycle((i / steps) * CYCLE_DURATION);
    // La última muestra cae en t = CYCLE_DURATION: evaluateCardiacCycle la envuelve a 0
    // (mismo valor por continuidad), pero el eje X debe terminar en CYCLE_DURATION.
    return i === steps ? { ...s, t: CYCLE_DURATION } : s;
  });
}
