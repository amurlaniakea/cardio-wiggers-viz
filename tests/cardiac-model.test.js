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
});
