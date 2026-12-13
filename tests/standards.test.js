// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const walk = (dir) => readdirSync(dir).flatMap((f) => {
  if (['node_modules', '.git', '_site'].includes(f)) return [];
  const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = walk(root);
const code = files.filter((f) => ['.js', '.css', '.html', '.yml'].includes(extname(f)));

describe('Estándar del repositorio', () => {
  it('todos los ficheros de código llevan cabecera SPDX y copyright', () => {
    for (const f of code) {
      const head = readFileSync(f, 'utf8').slice(0, 400);
      assert.ok(head.includes('SPDX-License-Identifier: AGPL-3.0-or-later'), `${f}: falta SPDX`);
      assert.ok(head.includes('Pedro Sordo Martínez'), `${f}: falta el copyright (con tilde)`);
    }
  });
  it('LICENSE contiene el texto completo de la AGPL-3.0', () => {
    const t = readFileSync(join(root, 'LICENSE'), 'utf8');
    assert.ok(/GNU AFFERO GENERAL PUBLIC LICENSE/.test(t) && /Version 3, 19 November 2007/.test(t), 'LICENSE no es la AGPL-3.0');
    assert.ok(t.length > 30000, `LICENSE incompleta (${t.length} bytes)`);
  });
  it('existen los ficheros de proyecto esperados', () => {
    for (const f of ['README.md', 'CHANGELOG.md', 'CITATION.cff', '.gitignore', '.nojekyll', 'package.json', 'docs/MODELO.md', '.github/workflows/ci.yml', '.github/workflows/pages.yml']) {
      assert.ok(existsSync(join(root, f)), `falta ${f}`);
    }
  });
  it('el sitio no depende de nada externo (cero dependencias, sin CDN)', () => {
    for (const f of files.filter((x) => /\/(index\.html|css\/.*\.css|js\/.*\.js)$/.test(x))) {
      const t = readFileSync(f, 'utf8');
      assert.ok(!/(?:\bsrc\s*=\s*|<link\b[^>]*\bhref\s*=\s*)["']https?:\/\//i.test(t), `${f}: recurso externo cargado (los enlaces <a> sí se permiten)`);
      assert.ok(!/@import\s+url\(["']?https?:/.test(t), `${f}: @import externo`);
    }
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    assert.equal(pkg.dependencies, undefined); assert.equal(pkg.devDependencies, undefined);
  });
  it('el CSS tiene las llaves equilibradas', () => {
    const css = readFileSync(join(root, 'css/styles.css'), 'utf8');
    assert.equal((css.match(/{/g) || []).length, (css.match(/}/g) || []).length);
  });
});
