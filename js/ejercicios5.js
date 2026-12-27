/* v34: ejercicios que faltaban (cuerpo completo, isquiotibiales, pantorrillas, core) y revisión de descansos.
   Se carga después de ejercicios4.js; los movimientos 3D están en poses.js (MAP). */
(function () {
  'use strict';
  var TW = window.TW, E = TW.makeEx, G = ['hipertrofia', 'definicion'], GC = ['definicion', 'resistencia', 'calistenia'];
  function X(id, en, es, how, pat, mus, eq, diff, range, rest, o, lv) {
    TW.CATALOG.push(E(Object.assign({ id: id, name: es, pattern: pat, muscles: mus, equip: eq, diff: diff, goals: G, note: how, range: range, rest: rest, src: 'casa' }, o || {}, lv ? { prog: 'carga', lv: lv } : {})));
    TW.EX_EN[id] = [en, how];
  }
  /* cuerpo completo */
  X('thruster_mancuernas', 'Dumbbell thruster', 'Sentadilla con press', 'Mancuernas a los hombros; baja en sentadilla y, al subir, aprovecha el impulso para empujar por encima de la cabeza. Baja con control antes de la siguiente.', 'sentadilla', ['cuerpo_completo', 'cuadriceps', 'hombros'], ['mancuernas'], 2, [8, 12], 90, { goals: GC.concat(G) }, [4, 8, 14]);
  X('thruster_mochila', 'Backpack thruster', 'Sentadilla con press de mochila', 'Mochila contra el pecho; baja en sentadilla y empújala por encima de la cabeza al subir. Costillas abajo, sin arquear la espalda.', 'sentadilla', ['cuerpo_completo', 'cuadriceps', 'hombros'], ['mochila'], 1, [10, 15], 75, { goals: GC.concat(G) });
  X('sentadilla_alcance', 'Squat to reach', 'Sentadilla con alcance', 'Baja en sentadilla con talones apoyados y, al subir, estira los brazos hacia arriba. Ritmo continuo, sin saltar.', 'sentadilla', ['cuerpo_completo', 'cuadriceps', 'hombros'], [], 1, [12, 20], 60, { goals: GC });
  X('paseo_granjero', 'Farmer carry', 'Paseo del granjero', 'Una mancuerna en cada mano, hombros atrás y abdomen firme; camina erguido con pasos cortos. Para cuando pierdas la postura o el agarre.', 'core', ['cuerpo_completo', 'abdomen', 'espalda'], ['mancuernas'], 1, [30, 60], 60, { prog: 'tiempo', unit: 'seg', goals: GC.concat(G) });
  /* isquiotibiales */
  X('rdl_mochila', 'Backpack Romanian deadlift', 'Peso muerto rumano con mochila', 'Mochila colgando de ambas manos; lleva la cadera atrás con la espalda recta y rodillas apenas flexionadas hasta sentir tensión atrás del muslo. Vuelve apretando glúteos.', 'bisagra', ['isquiotibiales', 'gluteos'], ['mochila'], 1, [10, 15], 75);
  X('rdl_kb', 'Kettlebell Romanian deadlift', 'Peso muerto rumano con kettlebell', 'Kettlebell pegada a los muslos; cadera atrás, espalda recta, baja hasta media pantorrilla y sube apretando glúteos.', 'bisagra', ['isquiotibiales', 'gluteos'], ['kettlebell'], 1, [10, 15], 75, null, [8, 12, 20]);
  X('puente_talones', 'Long-lever glute bridge', 'Puente con pies adelantados', 'Tumbado, apoya solo los talones más lejos de la cadera que en el puente normal; sube y baja lento. Al alejar los pies trabaja más la parte posterior del muslo.', 'bisagra', ['isquiotibiales', 'gluteos'], [], 1, [10, 15], 60);
  /* pantorrillas */
  X('pantorrillas_mochila', 'Backpack calf raise', 'Elevación de pantorrillas con mochila', 'Con la mochila puesta o en las manos, sube a puntillas, pausa 1 s arriba y baja en 2–3 s.', 'aislamiento', ['pantorrillas'], ['mochila'], 1, [12, 20], 45);
  X('pantorrillas_pausa', 'Paused calf raise', 'Pantorrillas con pausa', 'Sube a puntillas, sostén 3 s arriba y baja en 3 s. La pausa hace duro el ejercicio sin añadir peso.', 'aislamiento', ['pantorrillas'], [], 1, [8, 15], 45);
  /* core */
  X('plancha_toques', 'Shoulder-tap plank', 'Plancha con toques de hombro', 'En plancha alta con pies separados, toca un hombro y luego el otro sin girar la cadera.', 'core', ['abdomen', 'hombros'], [], 2, [10, 20], 45, { goals: GC });

  /* Descansos según el tipo de esfuerzo: multiarticulares pesados 2 min o más; el resto de multiarticulares 75–90 s;
     aislamiento 60 s; core y banda ligera 45 s. Con series alternadas la pausa entre ejercicios la define ALT_REST. */
  TW.CATALOG.forEach(function (e) {
    if (e.type !== 'fuerza') return; var iso = e.pattern === 'aislamiento', core = e.pattern === 'core';
    if (iso && e.rest > 75) e.rest = 60; if (core && e.rest > 60) e.rest = 60; if (e.id === 'puente_gluteo') e.rest = 60;
    if ((e.equip || []).indexOf('barra') >= 0 && !iso && !core && e.rest < 120) e.rest = 120;
  });
})();
