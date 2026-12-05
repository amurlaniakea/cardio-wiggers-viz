<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com> -->

# Modelo hemodinámico de Cardio-Wiggers-Viz

Este documento describe el modelo que genera todas las curvas de la aplicación (`js/cardiac-model.js`).
Es un modelo **didáctico de parámetros concentrados** del corazón izquierdo y de la circulación sistémica,
calibrado para un adulto sano en reposo. No es un modelo específico de paciente ni una herramienta clínica.

Unidades: presión en mmHg, volumen en mL, tiempo en s, flujo en mL/s.

## 1. Estructura

```
 venas pulmonares ──Rpv──► AI ──válvula mitral──► VI ──válvula aórtica──► Zc ──► C (aorta) ──Rp──► Pven
   (Ppv, precarga)       E_a(t)                   E(t)     (La, Ra, Ka)                (Windkessel de 3 elementos)
```

Cuatro variables de estado se integran con Runge-Kutta de 4.º orden (paso ≈ 0,5 ms) hasta alcanzar el
régimen estacionario: volumen del VI (`V`), presión en la compliancia aórtica (`Pc`), flujo por la válvula
aórtica (`Q`) y volumen de la AI (`Va`).

## 2. Ecuaciones

**Ventrículo izquierdo** (elastancia variable, Suga y Sagawa) con relación presión-volumen pasiva exponencial:

```
P_vi = e(t)·Es·(V − V0) + [1 − e(t)]·Aed·(exp(Bed·(V − V0)) − 1)
```

`e(t)` es la función de activación (0 a 1). `Es` es la elastancia telesistólica máxima (pendiente de la ESPVR)
y `Aed`, `Bed` definen la EDPVR.

**Aurícula izquierda** con elastancia variable lineal:

```
P_ai = [EaMin + (EaMax − EaMin)·e_a(t)]·(Va − V0a)
Q_pv = (Ppv − P_ai) / Rpv          (entrada desde las venas pulmonares; Ppv es la precarga)
```

**Válvula mitral** (diodo con resistencia; abre por gradiente de presión):

```
Q_m  = max(0, P_ai − P_vi) / Rm
Q_mr = max(0, P_vi − P_ai) / Rmr   (solo en la insuficiencia mitral; Rmr = 0 la desactiva)
```

**Válvula aórtica** con inertancia y caída de presión cuadrática. Se abre cuando `P_vi > Pc` y mientras está abierta:

```
La·dQ/dt = P_vi − Pc − (Zc + Ra0 + Ka·|Q|)·Q
```

Se cierra cuando el flujo se invierte hasta −110 mL/s. Ese breve reflujo de cierre produce la **incisura dicrota**.
Con la válvula cerrada, la insuficiencia aórtica añade una fuga `Q_fuga = (Pc − P_vi)/Rar` (Rar = 0 la desactiva).

**Windkessel de 3 elementos** (Westerhof y cols.):

```
Cao·dPc/dt = Q − Q_fuga − (Pc − Pven)/Rp
P_ao       = Pc + Zc·Q
```

**Balance de volumen**:

```
dV/dt  = Q_m − Q_mr − Q + Q_fuga
dVa/dt = Q_pv − Q_m + Q_mr
```

## 3. Activación y señales eléctricas

El ciclo comienza en el inicio de la onda P (`t = 0`).

| Elemento | Definición |
|---|---|
| Activación auricular `e_a` | `½(1 − cos(2π·x/Ta))` entre `tAa` y `tAa + Ta` (contracción auricular tras la onda P) |
| Activación ventricular `e` | Subida `sin(π/2·x/Tpk)^1,3` hasta `Tpk` y relajación `½(1 + cos(π·y/Trel))` en `Trel` |
| Inicio de la activación | tras el QRS: `tP − 0,04 + PR + retardo electromecánico` |
| Escala con la frecuencia | las duraciones sistólicas escalan con `√(RR/0,8)` y el PR con `(RR/0,8)^¼` |
| ECG | suma de gaussianas P, Q, R, S y T situadas con el mismo reloj; en la fibrilación auricular se sustituye la P por ondas f |
| Fonocardiograma | S1 en el cierre mitral, S2 en el cierre aórtico, S3 opcional en el llenado rápido; los soplos son ruido determinista con envolvente ∝ √(gradiente o caudal de la lesión) |

Las **fases** (siete) se obtienen a partir de los eventos valvulares simulados, no de tiempos fijos:
sístole auricular, contracción isovolumétrica (CM→AA), eyección rápida (AA→pico de flujo), eyección reducida
(pico→CA), relajación isovolumétrica (CA→AM), llenado rápido (AM→flujo mitral < 25 % del pico E) y diástasis.

## 4. Parámetros del adulto sano (caso «Normal»)

| Símbolo | Valor | Significado |
|---|---:|---|
| `V0`, `Es` | 10 mL, 3,0 mmHg/mL | Volumen no tensionado y elastancia telesistólica del VI |
| `Aed`, `Bed` | 0,30 mmHg, 0,028 mL⁻¹ | EDPVR exponencial |
| `V0a`, `EaMin`, `EaMax` | 15 mL, 0,22, 0,80 mmHg/mL | AI |
| `Ppv`, `Rpv` | 11 mmHg, 0,05 mmHg·s/mL | Precarga y resistencia de las venas pulmonares |
| `Rm` | 0,012 mmHg·s/mL | Válvula mitral |
| `Ra0`, `Ka`, `La` | 0,002; 6·10⁻⁶; 3·10⁻⁴ | Válvula aórtica (lineal, cuadrática, inertancia) |
| `Zc`, `Cao`, `Rp`, `Pven` | 0,04; 1,7 mL/mmHg; 0,9; 3 mmHg | Windkessel |
| `PR`, `Tpk`, `Trel` | 0,16 s; 0,295 s; 0,11 s | Temporización a 75 lpm |

## 5. Casos clínicos (cambios sobre el caso normal)

| Caso | Cambios de parámetros |
|---|---|
| Ejercicio moderado | FC 115, `Es` 4,8, `Rp` 0,55, `Ppv` 13,5 |
| Hipertensión | `Rp` 1,30, `Cao` 1,20 |
| IC sistólica | FC 95, `V0` 30, `Es` 1,0, `Ppv` 17, `Rp` 1,05, S3 |
| Estenosis aórtica grave | `Ka` 2,6·10⁻⁴ (apertura restringida en el dibujo y soplo sistólico) |
| Insuficiencia mitral grave | `Rmr` 0,5, AI más rígida (`EaMin` 0,35, `EaMax` 0,9), `Ppv` 15, `Rp` 1,0 |
| Insuficiencia aórtica grave | `Rar` 0,7, `Rp` 1,3 |
| Fibrilación auricular | sin contracción ni onda P, FC 85 (latido representativo con ritmo regular) |

Resultados con los parámetros por defecto (generados con el propio modelo):

| Caso | FC | VTD | VTS | VS | FE | GC | PA | PAM | PTDVI | Gradiente VI–Ao | Fr. reg. |
|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|
| Normal | 75 | 123 | 46 | 78 | 63 % | 5,9 | 120/73 | 94 | 6,8 | 9,3 | — |
| Ejercicio | 115 | 101 | 29 | 73 | 71 % | 8,4 | 117/64 | 84 | 5,2 | 14,2 | — |
| Hipertensión | 75 | 129 | 57 | 72 | 56 % | 5,4 | 147/97 | 123 | 8,0 | 9,4 | — |
| IC sistólica | 95 | 184 | 133 | 52 | 28 % | 4,9 | 108/78 | 92 | 22,4 | 4,4 | — |
| Estenosis aórtica | 75 | 124 | 47 | 78 | 62 % | 5,8 | 114/74 | 94 | 6,9 | 54,2 | — |
| Insuficiencia mitral | 75 | 137 | 36 | 62 | 73 % | 4,7 | 107/61 | 78 | 10,1 | 9,1 | 42 % |
| Insuficiencia aórtica | 75 | 148 | 48 | 104 | 68 % | 7,8 | 126/62 | 94 | 14,2 | 10,8 | 49 % |
| Fibrilación auricular | 85 | 107 | 43 | 65 | 60 % | 5,5 | 110/70 | 88 | 5,0 | 8,5 | — |

Volúmenes en mL, gasto cardíaco (GC) en L/min, presiones en mmHg. VS es el volumen sistólico anterógrado.

## 6. Verificación

`tests/cardiac-model.test.js` comprueba, además de rangos fisiológicos del caso normal:

- convergencia al régimen estacionario, periodicidad y ausencia de valores no finitos en los ocho casos;
- conservación de la masa (entrada pulmonar = salida aórtica neta por latido);
- orden CM < AA < CA < AM, duraciones de las fases y relación con el QRS y la onda T;
- **coherencia válvula-presión**: la mitral solo conduce con gradiente favorable y la aórtica solo está cerrada con `P_vi ≤ Pc`;
- incisura dicrota con rebote, ondas a y v de la AI, siete fases contiguas que cubren todo el ciclo;
- comportamiento cualitativo de cada caso (gradiente en la estenosis, onda v en la insuficiencia mitral, presión de pulso en la insuficiencia aórtica, S3, soplos…);
- estabilidad con los controles en valores extremos.

## 7. Limitaciones

- Es un modelo de **un único latido periódico**: no hay variabilidad R-R, respiración ni arritmias reales.
- El circuito es de **lazo abierto** (la precarga es un control): no hay retroalimentación venosa ni barorreflejo.
- Solo corazón izquierdo y circulación sistémica; no se modelan el ventrículo derecho ni la interacción interventricular.
- La onda c de la AI, el flujo coronario y la mecánica de las valvas son esquemáticos o no se representan.
- ECG y fonocardiograma son **sintéticos**: están anclados a los eventos del modelo, pero no son registros reales.
- Los valores son típicos de un adulto en reposo y las lesiones valvulares son ejemplos graves, no casos clínicos concretos.

## 8. Referencias

1. Suga H, Sagawa K, Shoukas AA. Load independence of the instantaneous pressure-volume ratio of the canine left ventricle and effects of epinephrine and heart rate on the ratio. *Circ Res* 1973;32(3):314-322.
2. Suga H, Sagawa K. Instantaneous pressure-volume relationships and their ratio in the excised, supported canine left ventricle. *Circ Res* 1974;35(1):117-126.
3. Westerhof N, Elzinga G, Sipkema P. An artificial arterial system for pumping hearts. *J Appl Physiol* 1971;31(5):776-781.
4. Westerhof N, Lankhaar JW, Westerhof BE. The arterial Windkessel. *Med Biol Eng Comput* 2009;47(2):131-141. doi:10.1007/s11517-008-0359-2
5. Burkhoff D, Mirsky I, Suga H. Assessment of systolic and diastolic ventricular properties via pressure-volume analysis: a guide for clinical, translational, and basic researchers. *Am J Physiol Heart Circ Physiol* 2005;289(2):H501-H512.
6. Walley KR. Left ventricular function: time-varying elastance and left ventricular aortic coupling. *Crit Care* 2016;20:270.
