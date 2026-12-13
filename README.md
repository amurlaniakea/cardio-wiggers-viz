<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com> -->

# Cardio-Wiggers-Viz

[![CI](https://github.com/amurlaniakea/cardio-wiggers-viz/actions/workflows/ci.yml/badge.svg)](https://github.com/amurlaniakea/cardio-wiggers-viz/actions/workflows/ci.yml)
[![Pages](https://github.com/amurlaniakea/cardio-wiggers-viz/actions/workflows/pages.yml/badge.svg)](https://amurlaniakea.github.io/cardio-wiggers-viz/)
[![Licencia: AGPL-3.0-or-later](https://img.shields.io/badge/licencia-AGPL--3.0--or--later-blue.svg)](LICENSE)
![Dependencias: 0](https://img.shields.io/badge/dependencias-0-brightgreen.svg)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24965678.svg)](https://doi.org/10.5281/zenodo.24965678)

**Simulador educativo del ciclo cardíaco del corazón izquierdo y derecho.** Un modelo hemodinámico real —no una animación
dibujada a mano— genera el **diagrama de Wiggers**, el **bucle presión-volumen** y doce **casos clínicos**, con un
corazón en corte longitudinal cuyas cámaras y válvulas responden a las presiones y flujos calculados.

### ▶ Demo en vivo: <https://amurlaniakea.github.io/cardio-wiggers-viz/>

![Diagrama de Wiggers, corazón y bucle presión-volumen en el caso normal](docs/img/wiggers-normal-es.png)

![Vista del corazón derecho en hipertensión pulmonar precapilar: VD hipertrófico, presiones pulmonares elevadas y bucle P-V cuadrado](docs/img/corazon-derecho-hipertension-pulmonar.png)

## Para qué sirve

Está pensado para aulas de **fisiología, medicina, enfermería y ciencias de la salud**, y para el estudio autónomo.
El estudiante puede recorrer el ciclo milisegundo a milisegundo, ver qué válvula está abierta y por qué, relacionar
cada fase con el ECG y los ruidos cardíacos, y comprobar cómo cambia todo al variar frecuencia, precarga, poscarga y
contractilidad o al pasar a una valvulopatía.

## Qué incluye

- **Diagrama de Wiggers de siete fases** con eje temporal común: presiones (aorta, VI, AI), volumen del VI, flujos
  aórtico y mitral, ECG y fonocardiograma. Bandas de fase, eventos valvulares (CM, AA, CA, AM), ondas *a* y *v*,
  incisura dicrota, VTD/VTS y ondas P, QRS, T, S1, S2 (y S3 y soplos en los casos que los tienen).
- **Corazón izquierdo en corte longitudinal**: el volumen de la cavidad dimensiona el VI con pared de volumen
  constante (engrosamiento sistólico), la presión distiende la aorta, las valvas se abren según el flujo, las cuerdas
  tendinosas se tensan y las partículas de flujo se mueven proporcionalmente al caudal. Chorros de regurgitación y
  apertura restringida en la estenosis.
- **Bucle presión-volumen** con ESPVR, EDPVR, volumen sistólico, fracción de eyección y trabajo sistólico.
- **Corazón derecho acoplado en serie al izquierdo**: misma física (elastancia variable, válvulas por presión, Windkessel pulmonar), vista izquierda/derecha, pulso venoso de la AD, desdoblamiento de S1 y S2 y bucle P-V del VD. Si el VD no puede mover el retorno, baja la precarga efectiva del VI (interdependencia ventricular).
- **Doce casos clínicos** (cuatro del lado derecho) con «qué observar» y una pregunta de autoevaluación cada uno.
- **Controles hemodinámicos**: frecuencia, precarga, poscarga y contractilidad; el modelo se recalcula al instante.
- **Interfaz en español, inglés y francés**, tema claro/oscuro, accesible por teclado, responsive, **sin dependencias**
  (HTML, CSS y ES Modules; cualquier servidor estático sirve).

| Caso | Qué enseña |
|---|---|
| Normal | Referencia: eventos valvulares en orden, incisura dicrota, S1/S2 |
| Ejercicio | Acortamiento de la diástole, ↑ contractilidad, ↓ resistencia |
| Hipertensión | Poscarga elevada, mayor trabajo sistólico |
| Insuficiencia cardíaca sistólica | FE baja, presiones de llenado altas, S3 |
| Estenosis aórtica | Gradiente VI–Ao, eyección prolongada, soplo de eyección |
| Insuficiencia mitral | Onda *v* gigante, FE engañosa, soplo holosistólico |
| Insuficiencia aórtica | Presión de pulso amplia, reflujo diastólico, soplo diastólico |
| Fibrilación auricular | Pérdida de la onda P y de la onda *a* (patada auricular) |
| Hipertensión pulmonar | PAP media elevada, VD hipertrófico, bucle P-V cuadrado |
| Fallo del VD (infarto) | AD con onda *a* grande, presiones pulmonares igualadas, el VI se llena menos |
| Embolia pulmonar masiva | Poscarga aguda del VD, VD dilatado y shock obstructivo por interdependencia |
| Insuficiencia tricúspide | Onda *v* prominente en la AD, VD dilatado, soplo holosistólico |

## Idea para el aula: predecir y comprobar

1. Elige un caso y **pide que predigan** qué le pasará a la presión aórtica, al VTS o al bucle P-V antes de mover nada.
2. Mueve un control (por ejemplo la poscarga ×1,6) y compara con el caso normal.
3. Pausa en una fase y pregunta qué válvulas están abiertas y qué se oiría en el fonocardiograma.
4. Cierra con la autoevaluación del caso.

## El modelo

VI y AI con **elastancia variable en el tiempo** (Suga y Sagawa) y relación presión-volumen pasiva exponencial;
árbol arterial como **Windkessel de tres elementos** (Westerhof); válvulas que abren y cierran por **gradiente de
presión** (la aórtica con inercia y cierre por reflujo breve). Los eventos, las fases y los índices salen de la
simulación, no de tiempos fijos. Detalle de ecuaciones, parámetros, casos, verificación y limitaciones en
[`docs/MODELO.md`](docs/MODELO.md).

> **Aviso.** Modelo didáctico simplificado con valores típicos de un adulto en reposo. Es una herramienta
> educativa: no sirve para diagnosticar ni para tomar decisiones clínicas. ECG y fonocardiograma son sintéticos.

## Uso local

```bash
git clone https://github.com/amurlaniakea/cardio-wiggers-viz.git
cd cardio-wiggers-viz
python3 -m http.server 8000      # abre http://localhost:8000
node --test tests/*.test.js      # pruebas (Node 20 o 22)
```

Atajos: `Espacio` reproduce/pausa, `←` `→` avanzan ±5 ms; clic o arrastre sobre el diagrama para recorrer el ciclo.

## Estructura

```
index.html            Página única
css/styles.css        Estilos y temas (claro/oscuro)
js/cardiac-model.js   Modelo hemodinámico, eventos, fases e índices
js/draw/              Corazón, diagrama de Wiggers y bucle P-V (Canvas 2D)
js/i18n.js            Textos en ES/EN/FR (incluye casos clínicos y fases)
js/app.js             Controlador
tests/                Fisiología del modelo, i18n y estándar del repositorio
docs/MODELO.md        Documentación del modelo
CHANGELOG.md          Registro de cambios
```

## Cómo citar

Si lo usas en docencia o investigación, cita el repositorio (hay metadatos en [`CITATION.cff`](CITATION.cff)):

```bibtex
@software{sordo_martinez_cardio_wiggers_viz_2026,
  author  = {Sordo Martínez, Pedro},
  title   = {Cardio-Wiggers-Viz: simulador educativo del ciclo cardíaco y del diagrama de Wiggers},
  year    = {2026},
  version = {0.3.0},
  url     = {https://github.com/amurlaniakea/cardio-wiggers-viz},
  doi     = {10.5281/zenodo.24965678},
  license = {AGPL-3.0-or-later}
}
```

**DOI.** Cita de todas las versiones: [10.5281/zenodo.24965678](https://doi.org/10.5281/zenodo.24965678) (siempre resuelve a la última). Versión v0.3.0: [10.5281/zenodo.25155428](https://doi.org/10.5281/zenodo.25155428). Versión v0.2.1: [10.5281/zenodo.24965679](https://doi.org/10.5281/zenodo.24965679). Cada versión tiene su propio DOI; el DOI de concepto no cambia.

## Referencias

Suga H, Sagawa K, Shoukas AA. *Circ Res* 1973;32:314-322 · Suga H, Sagawa K. *Circ Res* 1974;35:117-126 ·
Westerhof N, Elzinga G, Sipkema P. *J Appl Physiol* 1971;31:776-781 · Westerhof N, Lankhaar JW, Westerhof BE.
*Med Biol Eng Comput* 2009;47:131-141 · Burkhoff D, Mirsky I, Suga H. *Am J Physiol Heart Circ Physiol*
2005;289:H501-H512 · Walley KR. *Crit Care* 2016;20:270. Referencias completas en [`docs/MODELO.md`](docs/MODELO.md).

## English summary

Cardio-Wiggers-Viz is a dependency-free, trilingual (ES/EN/FR) teaching simulator of the left-heart cardiac cycle. A
lumped-parameter hemodynamic model (time-varying elastance, pressure-driven valves, 3-element Windkessel) drives a
seven-phase Wiggers diagram, a pressure-volume loop, an anatomical heart cross-section and twelve clinical cases (four of them right-heart cases)
(aortic stenosis, mitral and aortic regurgitation, heart failure, hypertension, exercise, atrial fibrillation).
Educational use only. Live demo above; see `docs/MODELO.md` for the model.

## Licencia

[GNU AGPL-3.0-or-later](LICENSE). Si ofreces una versión modificada como servicio en red, debes ofrecer su código
fuente a los usuarios.

## 📧 Contacto

- **Autor**: Pedro Sordo Martínez
- **e-mail**: amurlaniakea@gmail.com
- **DEV Blog**: [MagoPredator Blog](https://dev.to/magopredator)

---

*Tecnósfera al servicio de la Biósfera. · La Paz Es El Camino.*

© 2026 Pedro Sordo Martínez · [**MagoPredator SPAIN**](https://dev.to/magopredator)
