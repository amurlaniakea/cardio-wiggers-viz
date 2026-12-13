// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { I18N, LANGS } from '../js/i18n.js';
import { CASE_IDS } from '../js/cardiac-model.js';

const keys = (o) => Object.keys(o).sort().join('|');

describe('Internacionalización ES/EN/FR', () => {
  it('los tres idiomas tienen exactamente las mismas claves', () => {
    assert.deepEqual(LANGS, ['es', 'en', 'fr']);
    for (const l of ['en', 'fr']) {
      for (const sec of ['ui', 'idx', 'lbl', 'wig', 'pv', 'lblR', 'wigR', 'idxR']) assert.equal(keys(I18N[l][sec]), keys(I18N.es[sec]), `${l}.${sec}`);
      assert.equal(I18N[l].phases.length, 7);
      assert.equal(keys(I18N[l].cases), keys(I18N.es.cases));
    }
  });
  it('cada caso clínico tiene nombre, descripción, 3 observaciones y una pregunta con respuesta', () => {
    for (const l of LANGS) for (const id of CASE_IDS) {
      const c = I18N[l].cases[id];
      assert.ok(c, `${l}/${id}`);
      for (const k of ['n', 'd', 'q', 'a']) assert.ok(typeof c[k] === 'string' && c[k].length > 10, `${l}/${id}/${k}`);
      assert.equal(c.o.length, 3, `${l}/${id} observaciones`);
    }
  });
  it('no hay textos vacíos ni marcadores pendientes', () => {
    const walk = (v, path) => {
      if (typeof v === 'string') { assert.ok(v.trim().length > 0, path); assert.ok(!/TODO|FIXME|undefined/.test(v), path); }
      else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
      else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], `${path}.${k}`);
    };
    walk(I18N, 'I18N');
  });
  it('las siete fases tienen nombre y descripción en cada idioma', () => {
    for (const l of LANGS) I18N[l].phases.forEach((p, i) => { assert.ok(p.n && p.d.length > 60, `${l} fase ${i + 1}`); });
  });
});
