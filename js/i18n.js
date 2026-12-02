// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Pedro Sordo Martínez <amurlaniakea@gmail.com>

export const I18N = {
  "es": {
    "badgeZero": "0 DEPENDENCIAS · 75 LPM",
    "heartTitle": "BOMBA CARDÍACA (CORAZÓN IZQ.)",
    "wiggersTitle": "DIAGRAMA DE WIGGERS SINCRONIZADO",
    "scrubHint": "Click o arrastra en el lienzo",
    "btnPlay": "▶ REPRODUCIR",
    "btnPause": "⏸ PAUSA",
    "lblSpeed": "VEL:",
    "lblAoP": "PRESIÓN AÓRTICA",
    "lblLvP": "PRESIÓN VENTRÍCULO IZQ.",
    "lblLaP": "PRESIÓN AURÍCULA IZQ.",
    "lblLvV": "VOLUMEN VENTRICULAR",
    "mitral": "MITRAL",
    "aortic": "AÓRTICA",
    "open": "ABIERTA",
    "closed": "CERRADA",
    "phases": {
      "atrialSystole": {
        "title": "1. Sístole Auricular",
        "desc": "La onda P precede a la contracción auricular (onda a) hasta ~120 mL."
      },
      "isovolumetricContraction": {
        "title": "2. Contracción Isovolumétrica",
        "desc": "Cierre mitral (S1 lub) y subida de presión a volumen constante."
      },
      "ventricularEjection": {
        "title": "3. Eyección Ventricular",
        "desc": "Apertura aórtica; el volumen cae de 120 mL a 50 mL."
      },
      "isovolumetricRelaxation": {
        "title": "4. Relajación Isovolumétrica",
        "desc": "Cierre aórtico (S2 dub, incisura dicrótica) a volumen fijo (~50 mL)."
      },
      "ventricularFilling": {
        "title": "5. Llenado Ventricular",
        "desc": "Apertura mitral al caer la presión ventricular bajo la auricular."
      }
    }
  },
  "en": {
    "badgeZero": "0 DEPENDENCIES · 75 BPM",
    "heartTitle": "CARDIAC PUMP (LEFT HEART)",
    "wiggersTitle": "SYNCHRONIZED WIGGERS DIAGRAM",
    "scrubHint": "Click or drag on canvas",
    "btnPlay": "▶ PLAY",
    "btnPause": "⏸ PAUSE",
    "lblSpeed": "SPD:",
    "lblAoP": "AORTIC PRESSURE",
    "lblLvP": "LEFT VENTRICULAR P.",
    "lblLaP": "LEFT ATRIAL P.",
    "lblLvV": "VENTRICULAR VOLUME",
    "mitral": "MITRAL",
    "aortic": "AORTIC",
    "open": "OPEN",
    "closed": "CLOSED",
    "phases": {
      "atrialSystole": {
        "title": "1. Atrial Systole",
        "desc": "P wave precedes atrial contraction (a wave) toward ~120 mL."
      },
      "isovolumetricContraction": {
        "title": "2. Isovolumetric Contraction",
        "desc": "Mitral closes (S1 lub) and pressure rises at constant volume."
      },
      "ventricularEjection": {
        "title": "3. Ventricular Ejection",
        "desc": "Aortic valve opens; volume drops from 120 mL to 50 mL."
      },
      "isovolumetricRelaxation": {
        "title": "4. Isovolumetric Relaxation",
        "desc": "Aortic closes (S2 dub, dicrotic notch) at fixed volume (~50 mL)."
      },
      "ventricularFilling": {
        "title": "5. Ventricular Filling",
        "desc": "Mitral valve opens once ventricular pressure drops below atrial."
      }
    }
  },
  "fr": {
    "badgeZero": "0 DÉPENDANCE · 75 BPM",
    "heartTitle": "POMPE CARDIAQUE (CŒUR GAUCHE)",
    "wiggersTitle": "DIAGRAMME DE WIGGERS SYNCHRONISÉ",
    "scrubHint": "Cliquer ou glisser sur le canevas",
    "btnPlay": "▶ LECTURE",
    "btnPause": "⏸ PAUSE",
    "lblSpeed": "VIT:",
    "lblAoP": "PRESSION AORTIQUE",
    "lblLvP": "PRESSION VENTRICULE G.",
    "lblLaP": "PRESSION OREILLETTE G.",
    "lblLvV": "VOLUME VENTRICULAIRE",
    "mitral": "MITRALE",
    "aortic": "AORTIQUE",
    "open": "OUVERTE",
    "closed": "FERMÉE",
    "phases": {
      "atrialSystole": {
        "title": "1. Systole Auriculaire",
        "desc": "Onde P avant contraction auriculaire (onde a) vers ~120 mL."
      },
      "isovolumetricContraction": {
        "title": "2. Contraction Isovolumétrique",
        "desc": "Fermeture mitrale (B1) et montée de pression à volume constant."
      },
      "ventricularEjection": {
        "title": "3. Éjection Ventriculaire",
        "desc": "Ouverture aortique ; le volume passe de 120 mL à 50 mL."
      },
      "isovolumetricRelaxation": {
        "title": "4. Relaxation Isovolumétrique",
        "desc": "Fermeture aortique (B2, incisure dicrote) à volume fixe (~50 mL)."
      },
      "ventricularFilling": {
        "title": "5. Remplissage Ventriculaire",
        "desc": "Ouverture mitrale quand la pression ventriculaire passe sous l’auriculaire."
      }
    }
  }
};

export function translatePage(lang) {
  const dict = I18N[lang] || I18N.es;
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    if (dict[el.dataset.i18n]) el.textContent = dict[el.dataset.i18n];
  });
}
