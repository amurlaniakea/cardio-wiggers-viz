<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com> -->

# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y versionado semántico.

## [0.3.0] - 2026-12-13

### Añadido
- **Corazón derecho** con la misma física que el izquierdo: AD y VD con elastancia variable, válvulas tricúspide y pulmonar por
  gradiente de presión y Windkessel pulmonar de tres elementos.
- **Acoplamiento en serie** de ambos ventrículos: la presión de llenado derecha se resuelve para igualar el gasto; si el VD no puede,
  baja la precarga efectiva del VI (interdependencia ventricular). La insuficiencia cardíaca izquierda eleva la presión pulmonar.
- **Cuatro casos clínicos**: hipertensión pulmonar precapilar, fallo del VD (infarto), embolia pulmonar aguda masiva e insuficiencia
  tricúspide (doce en total), con «qué observar» y autoevaluación en español, inglés y francés.
- Selector de vista **corazón izquierdo / derecho**: corazón dibujado con pared fina e hipertrofia, sangre venosa azul y arteria
  pulmonar; Wiggers derecho con pulso venoso (ondas a y v de la AD), eventos CT/OP/CP/AT y fonocardiograma con M1/T1 y A2/P2.
- Bucle presión-volumen del VD con ESPVR/EDPVR y, en la vista izquierda, el bucle del VD como referencia.
- Controles de **resistencia vascular pulmonar** y de **contractilidad del VD**; índices del lado derecho (PAP, PVD, PAD, RVP en UW…).
- Tests de fisiología derecha, serie ventricular, casos y controles (47 en total en el modelo) y `CHANGELOG.md`.

### Cambiado
- La detección de eventos valvulares es robusta cuando la presión telediastólica iguala a la presión arterial diastólica.
- Paridad ES/EN/FR verificada también para las nuevas secciones de la vista derecha.
- Archivada en Zenodo (DOI de versión 10.5281/zenodo.25155428).

## [0.2.1] - 2026-12-08

### Cambiado
- Primera versión archivada en Zenodo (DOI 10.5281/zenodo.24965679); metadatos de versión actualizados.
- La firma «MagoPredator SPAIN» del pie enlaza al blog de DEV.

## [0.2.0] - 2026-12-05

### Añadido
- Modelo hemodinámico de elastancia variable con válvulas por presión, diagrama de Wiggers de siete fases, bucle presión-volumen,
  corazón izquierdo en corte longitudinal, ocho casos clínicos y interfaz en ES/EN/FR.
- Estándar de repositorio: README, `docs/MODELO.md`, `CITATION.cff`, CI en Node 20 y 22 y despliegue en GitHub Pages.
