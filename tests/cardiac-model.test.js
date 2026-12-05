// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CYCLE_DURATION, evaluateCardiacCycle, sampleFullCycle } from '../js/cardiac-model.js';

describe('Wiggers', () => {
  it('envuelve tiempo', () => {
    assert.equal(evaluateCardiacCycle(0).t, 0);
    assert.ok(Math.abs(evaluateCardiacCycle(CYCLE_DURATION + 0.11).t - 0.11) < 1e-12);
  });
  it('presiones y volumen isovolumétrico', () => {
    assert.ok(evaluateCardiacCycle(0.255).lvP > 100);
    assert.equal(evaluateCardiacCycle(0.255).aorticOpen, true);
    assert.equal(evaluateCardiacCycle(0.12).lvV, evaluateCardiacCycle(0.16).lvV);
  });
  it('ecg, ruidos y muestreo', () => {
    assert.ok(evaluateCardiacCycle(0.11).ecg > 1.0);
    assert.ok(Math.abs(evaluateCardiacCycle(0.12).phono) > 0.2);
    assert.equal(sampleFullCycle(100).length, 101);
  });
  it('el muestreo cubre el ciclo sin volver atrás (sin línea de retorno)', () => {
    const s = sampleFullCycle(400);
    assert.equal(s[0].t, 0);
    assert.equal(s[s.length - 1].t, CYCLE_DURATION);
    for (let i = 1; i < s.length; i++) assert.ok(s[i].t > s[i - 1].t, `t no creciente en ${i}`);
  });
});
