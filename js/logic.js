/* Lógica pura: fechas, equipo, progresión, nivel, propuesta semanal, validaciones, fases y análisis corporal. */
(function () {
  'use strict';
  var TW = window.TW;

  TW.DOW = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  TW.DOW_FULL = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  TW.clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  TW.ymd = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  TW.parseYmd = function (s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  TW.addDays = function (d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; };
  TW.dowMon = function (d) { return (d.getDay() + 6) % 7; };
  TW.weekStart = function (d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return TW.addDays(x, -TW.dowMon(x)); };
  TW.weekKey = function (s) { return TW.ymd(TW.weekStart(TW.parseYmd(s))); };
  TW.fmt = function (sec) { return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); };

  TW.allEx = function (S) { return TW.CATALOG.concat(S.custom || []); };
  TW.getEx = function (S, id) { return TW.allEx(S).find(function (e) { return e.id === id; }); };
  /* Repetidos del catálogo: siguen disponibles solo si ya los usaste. */
  TW.LEGACY = { remo_banda_sentado: 1 };
  TW.status = function (S, id) { return (S.status && S.status[id]) || 'disponible'; };
  TW.IMPACT = ['saltar_cuerda', 'burpees', 'jumping_jacks', 'high_knees'];
  TW.lowImpact = function (S) { return !S.profile || S.profile.lowImpact !== false; };
  TW.hasEquip = function (S, e) {
    if (TW.lowImpact(S) && TW.IMPACT.indexOf(e.id) >= 0) return false;
    return (e.equip || []).every(function (q) { return S.equipment && S.equipment[q] && S.equipment[q].on; });
  };

  var LOADABLE = TW.LOADABLE;
  TW.loadsFor = function (S, e) {
    var set = new Set();
    (e.equip || []).forEach(function (q) {
      if (LOADABLE.indexOf(q) >= 0 && S.equipment[q] && S.equipment[q].on) {
        (S.equipment[q].loads || []).forEach(function (v) { set.add(v); });
      }
    });
    return Array.from(set).sort(function (a, b) { return a - b; });
  };
  /* Redondea siempre hacia abajo a una carga disponible en el equipo. */
  TW.floorLoad = function (loads, v) {
    if (!loads.length) return null;
    var best = loads[0];
    loads.forEach(function (x) { if (x <= v) best = x; });
    return best;
  };
  TW.nextLoad = function (loads, v) {
    var n = loads.find(function (x) { return x > v; });
    return n === undefined ? null : n;
  };

  /* Escaleras y nivel */
  TW.startStep = function (lad, v) {
    var idx = 0;
    lad.thresholds.forEach(function (t, i) { if (v >= t) idx = i; });
    return idx;
  };
  TW.level = function (S) {
    var ids = Object.keys(TW.LADDERS);
    var avg = ids.reduce(function (s, id) {
      return s + TW.startStep(TW.LADDERS[id], ((S.assess || {})[id]) || 0);
    }, 0) / ids.length;
    return avg < 1.5 ? 1 : avg < 2.75 ? 2 : 3;
  };
  /* Sueño: duración y regularidad de la hora de dormir (últimos 7 registros). Estimación, no diagnóstico. */
  var toMin = function (hhmm) { var p = String(hhmm).split(':'); return Number(p[0]) * 60 + Number(p[1]); };
  TW.sleepStats = function (entries) {
    var recent = (entries || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(-7);
    if (!recent.length) return null;
    var durs = recent.map(function (e) { return ((toMin(e.wake) - toMin(e.bed)) + 1440) % 1440; });
    var beds = recent.map(function (e) { var m = toMin(e.bed); return m < 720 ? m + 1440 : m; });
    var avg = durs.reduce(function (s, x) { return s + x; }, 0) / durs.length;
    var mean = beds.reduce(function (s, x) { return s + x; }, 0) / beds.length;
    var sd = Math.sqrt(beds.reduce(function (s, x) { return s + Math.pow(x - mean, 2); }, 0) / beds.length);
    return { nights: recent.length, avgH: Math.round(avg / 6) / 10, lastH: Math.round(durs[durs.length - 1] / 6) / 10, bedSdMin: Math.round(sd) };
  };
  /* Puntaje de sueño (estimación orientativa, no clínica):
     duración 40 % (7–9 h, consenso AASM/SRS) · regularidad 25 % (desv. de hora de dormir y despertar, ≤30 min = pleno)
     · horario 20 % (dormir 21:00–00:30, despertar 05:00–08:30; criterio práctico de luz matinal) · percepción 15 %. */
  var clamp100 = function (x) { return Math.max(0, Math.min(100, x)); };
  var sdOf = function (a) { var m = a.reduce(function (s, x) { return s + x; }, 0) / a.length; return Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / a.length); };
  var durOf = function (e) { return ((toMin(e.wake) - toMin(e.bed)) + 1440) % 1440; };
  var bedAdj = function (e) { var m = toMin(e.bed); return m < 720 ? m + 1440 : m; };
  var distTo = function (v, lo, hi) { return v < lo ? lo - v : v > hi ? v - hi : 0; };
  var timingOf = function (e) {
    var b = distTo(bedAdj(e), 1260, 1470), w = distTo(toMin(e.wake), 300, 510);
    return clamp100(100 - ((b + w) / 2) / 180 * 100);
  };
  var durScore = function (m) { var h = m / 60; return clamp100(h >= 7 && h <= 9 ? 100 : h < 7 ? (h - 4) / 3 * 100 : (11 - h) / 2 * 100); };
  var QS = { 1: 20, 3: 60, 5: 100 };
  var lab = function (s) { return s >= 80 ? 'Excelente' : s >= 65 ? 'Buena' : s >= 45 ? 'Regular' : 'Baja'; };
  TW.sleepScore = function (entries) {
    var all = (entries || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (!all.length) return null;
    var win = all.slice(-7), last = win[win.length - 1], reg = null, circ = null;
    if (win.length >= 3) {
      var sdB = sdOf(win.map(bedAdj)), sdW = sdOf(win.map(function (e) { return toMin(e.wake); }));
      reg = clamp100(100 - (((sdB + sdW) / 2) - 30) / 90 * 100);
    }
    var tim = timingOf(last), dur = durScore(durOf(last)), per = QS[last.q] != null ? QS[last.q] : 60;
    var parts = [['Duración', dur, 0.4], ['Regularidad', reg, 0.25], ['Horario', tim, 0.2], ['Percepción', per, 0.15]];
    var w = parts.reduce(function (s, p) { return s + (p[1] == null ? 0 : p[2]); }, 0);
    var score = Math.round(parts.reduce(function (s, p) { return s + (p[1] == null ? 0 : p[1] * p[2]); }, 0) / w);
    var capH = durOf(last) < 360 ? 55 : durOf(last) < 420 ? 64 : 100; score = Math.min(score, capH);
    if (reg != null) {
      var ct = win.reduce(function (s, e) { return s + timingOf(e); }, 0) / win.length, cs = Math.round(reg * 0.6 + ct * 0.4);
      circ = { score: cs, label: cs >= 80 ? 'Alineado' : cs >= 55 ? 'En ajuste' : 'Desajustado' };
    }
    var avg = win.reduce(function (s, e) { return s + durOf(e); }, 0) / win.length;
    return { last: last, durMin: durOf(last), score: score, label: lab(score), partial: reg == null, circ: circ, avgH: Math.round(avg / 6) / 10, nights: win.length,
      parts: parts.map(function (p) { return { k: p[0], v: p[1] == null ? null : Math.round(p[1]) }; }),
      series: win.map(function (e) { return { date: e.date, durMin: durOf(e) }; }) };
  };


  /* Sueño por noche y por semana. Criterio práctico (no clínico): <6 h = mal; 6–7 h o >9 h = regular; 7–9 h = bien;
     sentirse mal al despertar baja un nivel. Semana: promedio <6 h o ≥3 noches cortas = mal; <7 h = regular. */
  TW.nightGrade = function (e) {
    var d = durOf(e), g = d < 360 ? 0 : (d < 420 || d > 540) ? 1 : 2;
    if (e.q === 1) g = Math.max(0, g - 1);
    return ['mal', 'regular', 'bien'][g];
  };
  TW.sleepWeek = function (entries, dates) {
    var by = {}; (entries || []).forEach(function (e) { by[e.date] = e; });
    var nights = dates.map(function (d) {
      var e = by[d];
      return e ? { date: d, dur: durOf(e), grade: TW.nightGrade(e), bed: bedAdj(e) } : { date: d, grade: null };
    });
    var rec = nights.filter(function (n) { return n.grade; });
    if (!rec.length) return { nights: nights, n: 0, level: null };
    var avg = rec.reduce(function (s, n) { return s + n.dur; }, 0) / rec.length;
    var short = rec.filter(function (n) { return n.dur < 360; }).length;
    var sdBed = rec.length >= 3 ? Math.round(sdOf(rec.map(function (n) { return n.bed; }))) : null;
    var level = avg < 360 || short >= 3 ? 'mal' : avg < 420 ? 'regular' : 'bien';
    return { nights: nights, n: rec.length, avgMin: Math.round(avg), avgH: Math.round(avg / 6) / 10, short: short, sdBed: sdBed, level: level,
      cnt: { bien: rec.filter(function (n) { return n.grade === 'bien'; }).length, regular: rec.filter(function (n) { return n.grade === 'regular'; }).length, mal: rec.filter(function (n) { return n.grade === 'mal'; }).length } };
  };
  /* Consecuencias para la rutina según el sueño. Devuelve {level, head, lines[]}. */
  TW.sleepAdvice = function (wk, last) {
    var lines = [], lvl = 'bien', head = 'Buen descanso';
    if (!wk || !wk.n) return { level: null, head: 'Sin registros esta semana', lines: ['Registra tu sueño para recibir recomendaciones sobre tu rutina.'] };
    if (last && last.grade === 'mal') { lvl = 'mal'; lines.push('Noche corta: hoy haz una sesión ligera (1 serie menos por ejercicio, sin llegar al fallo) y cuida la técnica. Con poco sueño se rinde menos y se recupera peor; en un estudio, una noche en vela redujo 18 % la síntesis de proteína muscular.'); }
    else if (last && last.grade === 'regular') { lvl = 'regular'; lines.push('Sueño justo: entrena normal pero sin subir cargas ni repeticiones hoy.'); }
    if (wk.short >= 3) { lvl = 'mal'; lines.push('Tres o más noches cortas esta semana: cambia una sesión de fuerza por caminata o movilidad y no subas cargas hasta recuperar 7 h.'); }
    else if (wk.avgMin < 420) { if (lvl === 'bien') lvl = 'regular'; lines.push('Promedio de ' + wk.avgH + ' h, bajo las 7 recomendadas: mantén las cargas actuales esta semana. Dormir poco también frena la pérdida de grasa y favorece perder músculo en déficit.'); }
    if (wk.sdBed != null && wk.sdBed > 60) lines.push('Tu hora de dormir varía más de 1 h: fijar la hora de acostarte (±30 min) mejora el ritmo circadiano y la recuperación.');
    if (wk.cnt.mal >= 4) lines.push('Si llevas varias semanas así, o tienes cansancio durante el día, consulta a un médico.');
    if (!lines.length) lines.push('Descanso adecuado: puedes mantener la progresión prevista.');
    head = lvl === 'mal' ? 'Descanso insuficiente' : lvl === 'regular' ? 'Descanso justo' : 'Buen descanso';
    return { level: lvl, head: head, lines: lines };
  };
  /* Composición corporal estimada (hombre y mujer). Dos métodos independientes y su promedio:
     · Marina de EE. UU.: 86,010·log10(cintura−cuello) − 70,041·log10(estatura) + 36,76, con medidas en pulgadas.
     · Deurenberg 1991: 1,20·IMC + 0,23·edad − 10,8 − 5,4 (sexo masculino = 1).
     Son estimaciones (error típico ≈ 4 puntos); un % ingresado a mano desde una foto o báscula la reemplaza. */
  var cl = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  TW.bodyFat = function (p, e) {
    var h = Number(p.height), age = Number(p.age) || 34, kg = Number(e.kg), w = Number(e.waist), n = Number(e.neck), hip = Number(e.hip), fem = p.sex === 'f', out = { navy: null, dm: null };
    if (!fem && h > 0 && w > n && n > 0) out.navy = 86.010 * Math.log10((w - n) / 2.54) - 70.041 * Math.log10(h / 2.54) + 36.76;
    if (fem && h > 0 && n > 0 && hip > 0 && w + hip > n) out.navy = 163.205 * Math.log10((w + hip - n) / 2.54) - 97.684 * Math.log10(h / 2.54) - 78.387;
    if (h > 0 && kg > 0) out.dm = 1.20 * (kg / Math.pow(h / 100, 2)) + 0.23 * age - (fem ? 0 : 10.8) - 5.4;
    var v = [out.navy, out.dm].filter(function (x) { return x != null && isFinite(x); }).map(function (x) { return cl(x, 4, 60); });
    if (e.bf > 0) { out.pct = cl(Number(e.bf), 4, 60); out.lo = out.hi = out.pct; out.manual = true; }
    else if (v.length) { out.pct = v.reduce(function (s, x) { return s + x; }, 0) / v.length; out.lo = Math.min.apply(null, v); out.hi = Math.max.apply(null, v); }
    else { out.pct = null; out.lo = out.hi = null; }
    if (out.pct != null && kg > 0) { out.fatKg = kg * out.pct / 100; out.leanKg = kg - out.fatKg; }
    return out;
  };
  /* Modelo corporal de una fecha: completa medidas que faltan con la última registrada antes (o el perfil). */
  TW.bodyModel = function (S, entry) {
    var p = S.profile || {}, list = (S.body || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var m = { date: entry.date, kg: entry.kg, waist: entry.waist, neck: entry.neck, arm: entry.arm, hip: entry.hip, bf: entry.bf, h: p.height, age: p.age };
    ['waist', 'neck', 'arm', 'hip', 'bf'].forEach(function (k) {
      if (m[k] > 0) return;
      for (var i = list.length - 1; i >= 0; i--) if (list[i].date <= entry.date && list[i][k] > 0 && (k !== 'bf' || list[i].date === entry.date)) { m[k] = list[i][k]; return; }
      if (k !== 'bf') m[k] = p[k] || null;
    });
    m.fat = TW.bodyFat({ height: m.h, age: m.age, sex: p.sex }, m);
    m.bmi = m.kg > 0 && m.h > 0 ? m.kg / Math.pow(m.h / 100, 2) : null;
    return m;
  };
  TW.bodyPair = function (S) {
    var p = S.profile || {}, list = (S.body || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (!list.length) list = [{ date: TW.ymd(new Date()), kg: p.weight, waist: p.waist }];
    return { before: TW.bodyModel(S, list[0]), after: TW.bodyModel(S, list[list.length - 1]), n: list.length };
  };
  /* Carga inicial orientativa: posición dentro de las cargas disponibles según experiencia.
     No usa 1RM (no lo conocemos); se ajusta con la doble progresión tras 1–2 sesiones. */
  TW.EXP = { principiante: { label: 'Principiante', frac: 0.3 }, retomando: { label: 'He entrenado y retomo', frac: 0.5 }, experto: { label: 'Experto', frac: 0.7 } };
  TW.startLoad = function (loads, exp) {
    if (!loads || !loads.length) return null;
    var f = (TW.EXP[exp] || TW.EXP.principiante).frac;
    return TW.floorLoad(loads, loads[loads.length - 1] * f);
  };
  TW.progOf = function (S, e) {
    S.exProg = S.exProg || {};
    if (!S.exProg[e.id]) {
      var lad = e.ladder && TW.LADDERS[e.ladder];
      S.exProg[e.id] = {
        step: lad ? TW.startStep(lad, ((S.assess || {})[e.ladder]) || 0) : 0,
        streak: 0, stage: 0, flexCount: 0
      };
    }
    return S.exProg[e.id];
  };
  TW.target = function (S, e) {
    var lad = TW.LADDERS[e.ladder], p = TW.progOf(S, e), st = lad.steps[p.step];
    return { name: st.name, target: st.target, unit: lad.unit, step: p.step, total: lad.steps.length };
  };

  /* Última sesión ANTERIOR a hoy (la sesión de hoy no altera la sugerencia de hoy). */
  TW.lastSession = function (S, exId, today) {
    var list = (S.logs || []).filter(function (l) {
      return l.ex === exId && l.date < today && l.sets && l.sets.some(Boolean);
    });
    list.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    return list[0] || null;
  };

  /* Sugerencia: doble progresión (reps dentro del rango → luego siguiente carga disponible). */
  TW.suggest = function (S, e, today) {
    if (e.ladder) return { reps: TW.target(S, e).target, load: null };
    if (e.prog === 'tiempo') return { reps: e.range[0], load: null };
    var loads = TW.loadsFor(S, e), lo = e.range[0], hi = e.range[1];
    var last = TW.lastSession(S, e.id, today);
    if (!last) return { reps: lo, load: loads.length ? (e.lv ? (TW.floorLoad(loads, e.lv[TW.clamp(TW.level(S), 1, 3) - 1]) || loads[0]) : loads[0]) : null, upgrade: false };
    var sets = last.sets.filter(Boolean);
    var minReps = Math.min.apply(null, sets.map(function (s) { return s.reps || 0; }));
    var lastLoad = sets[0].load == null ? null : sets[0].load;
    var allHit = sets.every(function (s) { return (s.reps || 0) >= hi; }), k = loads.indexOf(lastLoad);
    /* sensación registrada al terminar: 1 fácil · 2 justo · 3 muy duro */
    if (e.prog === 'carga' && last.feel === 3 && minReps < lo && k > 0) return { reps: lo, load: loads[k - 1], down: true };
    if (e.prog === 'carga' && last.feel === 3) return { reps: TW.clamp(minReps, lo, hi), load: lastLoad };
    if (e.prog === 'carga' && last.feel === 1 && minReps >= (lo + hi) / 2) allHit = true;
    if (e.prog === 'carga') {
      if (allHit) {
        var nl = lastLoad == null ? null : TW.nextLoad(loads, lastLoad);
        return { reps: lo, load: nl == null ? lastLoad : nl, upgrade: nl != null };
      }
      return { reps: TW.clamp(minReps + 1, lo, hi), load: lastLoad };
    }
    return { reps: allHit ? hi : TW.clamp(minReps + 1, lo, hi), load: null, upgrade: allHit };
  };

  /* Evaluación de escalera al terminar la sesión: dos sesiones seguidas con técnica limpia en la serie objetivo. */
  TW.evaluateLadder = function (S, e, session) {
    if (!e.ladder) return null;
    var p = TW.progOf(S, e), lad = TW.LADDERS[e.ladder], target = lad.steps[p.step].target;
    var sets = (session.sets || []).filter(Boolean);
    var ok = !!session.clean && sets.length > 0 && sets.every(function (s) { return (s.reps || 0) >= target; });
    p.streak = ok ? p.streak + 1 : 0;
    if (p.streak >= 2 && p.step < lad.steps.length - 1) {
      p.step += 1; p.streak = 0;
      return { advanced: true, to: lad.steps[p.step].name };
    }
    return { advanced: false, streak: p.streak };
  };

  /* Sustitutos: mismo patrón, equipo disponible, no descartado, dificultad alcanzable. */
  TW.substitutes = function (S, e) {
    var lvl = TW.level(S);
    return TW.allEx(S).filter(function (x) {
      return x.id !== e.id && x.pattern === e.pattern && TW.hasEquip(S, x) &&
        TW.status(S, x.id) !== 'descartado' && x.diff <= lvl + 1;
    });
  };

  /* Información del día */
  TW.dayName = function (exs) {
    if (exs.every(function (e) { return e.type === 'flex'; })) return 'Flexibilidad';
    var m = new Set();
    exs.forEach(function (e) { e.muscles.forEach(function (x) { m.add(x); }); });
    var has = function (arr) { return arr.some(function (x) { return m.has(x); }); };
    var parts = [];
    if (has(['pecho', 'triceps', 'hombros'])) parts.push('Empuje');
    if (has(['espalda', 'biceps'])) parts.push('Tirón');
    if (has(['cuadriceps', 'isquiotibiales', 'gluteos', 'aductores', 'pantorrillas'])) parts.push('Piernas');
    if (m.has('abdomen')) parts.push('Core');
    if (exs.some(function (e) { return e.type === 'cardio'; })) parts.push('Cardio');
    return parts.length ? parts.join(' + ') : 'Movilidad';
  };
  TW.dayInfo = function (S, day) {
    var exs = day.exs.map(function (id) { return TW.getEx(S, id); }).filter(Boolean);
    if (!exs.length) return { name: 'Descanso activo', type: 'descanso activo', groups: [], exs: [] };
    var groups = Array.from(new Set([].concat.apply([], exs.map(function (e) { return e.muscles; }))));
    var types = new Set(exs.map(function (e) { return e.type; }));
    var type = types.size > 1 ? 'mixto' : types.has('cardio') ? 'cardio' : types.has('flex') ? 'flexibilidad' : 'fuerza';
    return { name: TW.dayName(exs), type: type, groups: groups, exs: exs };
  };

  /* Validaciones de la semana: bloqueos, advertencias y duplicados (que requieren confirmación). */
  TW.validateWeek = function (S, week) {
    var warn = [], block = [], dups = [];
    var days = week.map(function (d) { return d.exs.map(function (id) { return TW.getEx(S, id); }).filter(Boolean); });
    var all = [].concat.apply([], days);
    if (!all.length) return { warn: warn, block: block, dups: dups };

    var pats = new Set(all.map(function (e) { return e.pattern; }));
    [['empuje'], ['tiron'], ['sentadilla', 'bisagra', 'zancada'], ['core']].forEach(function (g) {
      if (!g.some(function (p) { return pats.has(p); })) {
        warn.push('Falta patrón de movimiento: ' + g.map(function (p) { return TW.PATTERNS[p]; }).join(' o ') + '.');
      }
    });
    [['pecho'], ['espalda'], ['hombros'], ['cuadriceps', 'isquiotibiales', 'gluteos'], ['abdomen']].forEach(function (g) {
      var covered = all.some(function (e) { return g.some(function (m) { return e.muscles.indexOf(m) >= 0; }); });
      if (!covered) warn.push('Grupo sin trabajar esta semana: ' + TW.MUSCLES[g[0]] + '.');
    });

    all.forEach(function (e) {
      if (!TW.hasEquip(S, e)) block.push(e.name + ' requiere equipo que no tienes.');
      else if (TW.status(S, e.id) !== 'activo') block.push(e.name + ' no está activo.');
    });

    var vol = {};
    days.forEach(function (list) {
      list.forEach(function (e) {
        if (e.type !== 'fuerza') return;
        e.muscles.forEach(function (m) { vol[m] = (vol[m] || 0) + e.sets; });
      });
    });
    Object.keys(vol).forEach(function (m) {
      if (vol[m] > S.settings.volMax) {
        warn.push('Volumen semanal de ' + TW.MUSCLES[m] + ': ' + vol[m] + ' series (máximo configurado ' + S.settings.volMax + ').');
      }
    });

    var planned = all.filter(function (e) { return e.type === 'cardio'; }).reduce(function (s, e) { return s + e.minutes; }, 0);
    var prev = TW.cardioMinutes(S, TW.weekKey(TW.ymd(TW.addDays(new Date(), -7))));
    if (prev > 0 && planned > prev * 1.1) {
      warn.push('Cardio previsto ' + planned + ' min: supera +10% sobre la semana anterior (' + prev + ' min).');
    }

    var seen = {};
    week.forEach(function (d) {
      d.exs.forEach(function (id) {
        if (seen[id]) { var e = TW.getEx(S, id); if (e) dups.push(e.name); }
        seen[id] = true;
      });
    });
    return { warn: warn, block: block, dups: dups };
  };

  TW.cardioMinutes = function (S, weekKey) {
    return (S.logs || []).filter(function (l) { return l.cardio && TW.weekKey(l.date) === weekKey; })
      .reduce(function (s, l) { return s + (Number(l.cardio.min) || 0); }, 0);
  };

  /* Propuesta semanal: solo ejercicios activables (equipo + nivel), repartidos por patrón. */
  /* Minutos por ejercicio. Con series alternadas (ALT) se descansa ~45 s entre ejercicios distintos: el mismo músculo
     sigue teniendo unos 2 min de pausa (45 s + serie del otro + 45 s) y la sesión rinde más en poco tiempo. */
  TW.ALT = true; TW.ALT_REST = 45; TW.WARM_MIN = 3; TW.COOL_MIN = 2;
  TW.estMin = function (e, sets) {
    if (e.type === 'cardio') return e.minutes || 10;
    if (e.type === 'flex') return Math.max(1, Math.round((e.positions || []).reduce(function (a, p) { return a + p.sec; }, 0) / 60));
    return Math.max(1, Math.round((sets || e.sets || 3) * (40 + (TW.ALT ? TW.ALT_REST : e.rest || 60)) / 60));
  };
  TW.sessionMin = function (exs) { return exs.length ? TW.WARM_MIN + TW.COOL_MIN + exs.reduce(function (a, e) { return a + TW.estMin(e); }, 0) : 0; };

  /* Molestias: ejercicios que conviene evitar según la zona (criterio práctico de carga articular, no diagnóstico). */
  TW.PAINS = { rodilla: 'Rodilla', pie: 'Pie o tobillo', lumbar: 'Espalda baja', hombro: 'Hombro', muneca: 'Muñeca' };
  var AVOID = {
    rodilla: /^(zancad|sentadilla_(bulgara|pared|frontal|barra|sumo|tempo)|goblet_pausa|step_up|gym_extension|gym_prensa|nordico|plancha_copenhague|burpees|saltar|jumping|high_knees|mountain)/,
    pie: /^(saltar|burpees|jumping|high_knees|elevacion_pantorrillas|pantorrilla|step_up|zancada_caminando|mountain)/,
    lumbar: /^(remo_barra|remo_mancuernas_2|remo_mochila|peso_muerto|rdl_|kb_swing|superman|buenos_dias|extension_lumbar|elevacion_piernas|sentadilla_(barra|frontal)|pajaros|patada_triceps|crunch$)/,
    hombro: /^(press_(hombro|arnold|inclinado|banca)|kb_press|pike|fondos|dominadas|elevacion(es)?_(lateral|frontal)|extension_(triceps|mochila)|pullover|gym_(press_hombro|jalon)|flexiones_(pies|diamante|banda))/,
    muneca: /^(flexiones|pike|fondos|mountain|burpees|bird_dog|curl_barra|curl_muneca|curl_inverso|plancha_toques|kb_swing)/
  };
  TW.painHit = function (zones, e) { return (zones || []).filter(function (z) { return AVOID[z] && AVOID[z].test(e.id); }); };

  /* Adapta la sesión al estado del día. ck: { e: 'bien' | 'cansado' | 'dolor', z: [zonas] } */
  TW.adapt = function (S, exs, ck) {
    var zones = ((S.profile && S.profile.pains) || []).slice(), out = [], used = {}; ck = ck || {};
    if (ck.e === 'dolor') (ck.z || []).forEach(function (z) { if (zones.indexOf(z) < 0) zones.push(z); });
    exs.forEach(function (e) { used[e.id] = 1; });
    exs.forEach(function (e) {
      var it = { e: e, sets: e.sets }, hit = TW.painHit(zones, e);
      if (hit.length) {
        var sub = TW.substitutes(S, e).filter(function (x) { return !used[x.id] && !TW.painHit(zones, x).length; })[0];
        if (!sub && ['sentadilla', 'zancada', 'bisagra'].indexOf(e.pattern) >= 0) sub = TW.allEx(S).filter(function (x) { return ['bisagra', 'sentadilla'].indexOf(x.pattern) >= 0 && TW.hasEquip(S, x) && x.diff <= TW.level(S) && !used[x.id] && !TW.painHit(zones, x).length && TW.status(S, x.id) !== 'descartado'; })[0];
        if (!sub) { out.push({ e: e, sets: e.sets, drop: true, why: hit }); return; }
        used[sub.id] = 1; it = { e: sub, sets: sub.sets, from: e, why: hit };
      }
      if (ck.e === 'cansado' && it.e.type === 'fuerza') it.sets = Math.max(2, it.sets - 1);
      out.push(it);
    });
    return out;
  };

  /* Orden de la sesión: grandes primero y parejas de zonas distintas para alternar. */
  TW.pairUp = function (items) {
    var up = { empuje: 1, tiron: 2, sentadilla: 3, bisagra: 4, zancada: 3, core: 5, aislamiento: 6 }, F = items.filter(function (i) { return i.e.type === 'fuerza'; }), big = function (i) { return ['aislamiento', 'core'].indexOf(i.e.pattern) >= 0 ? 1 : 0; }, blocks = [];
    F = F.slice().sort(function (a, b) { return big(a) - big(b) || (b.e.diff || 1) - (a.e.diff || 1); });
    while (F.length) {
      var a = F.shift(), k = -1;
      if (TW.ALT) for (var i = 0; i < F.length; i++) { var same = F[i].e.muscles[0] === a.e.muscles[0] || up[F[i].e.pattern] === up[a.e.pattern]; if (!same) { k = i; break; } }
      if (TW.ALT && k < 0 && F.length) k = 0;
      blocks.push(k >= 0 ? [a, F.splice(k, 1)[0]] : [a]);
    }
    return blocks;
  };
  var COOL = {
    pecho: ['Brazo en marco de puerta'], espalda: ['Postura del niño'], hombros: ['Brazo cruzado al pecho'], biceps: ['Brazo en marco de puerta'], triceps: ['Tríceps sobre la cabeza'],
    cuadriceps: ['De pie, talón al glúteo'], isquiotibiales: ['Sentado, alcanzar punta de pies'], gluteos: ['Figura 4 tumbado'], abdomen: ['Gato-vaca'], aductores: ['Mariposa sentado'], pantorrillas: ['Pared, rodilla estirada']
  };
  TW.coolFor = function (items, zones) {
    var cnt = {}, out = []; items.forEach(function (i) { (i.e.muscles || []).forEach(function (m, k) { if (COOL[m]) cnt[m] = (cnt[m] || 0) + (k ? .5 : 1); }); });
    if (zones && zones.indexOf('rodilla') >= 0) delete cnt.cuadriceps;
    Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).forEach(function (m) { var n = COOL[m][0]; if (out.length < 4 && !out.some(function (x) { return x.name === n; })) out.push({ k: 'cool', name: n, sec: 30, mo: TW.posMotion && TW.posMotion(n), m: m }); });
    return out;
  };
  TW.warmFor = function (items) {
    var leg = items.some(function (i) { return ['sentadilla', 'bisagra', 'zancada'].indexOf(i.e.pattern) >= 0; }), up = items.some(function (i) { return ['empuje', 'tiron'].indexOf(i.e.pattern) >= 0; });
    var w = [{ name: 'Marcha en el sitio', mo: 'march', sec: 60, tip: 'Ritmo cómodo, brazos activos. Sin saltar.' }];
    if (up) w.push({ name: 'Círculos de brazos', mo: 'arm_circles', sec: 30, tip: 'Pequeños y luego amplios; cambia el sentido a la mitad.' });
    if (leg) w.push({ name: 'Círculos de cadera', mo: 'hip_circles', sec: 30, tip: 'Amplios y lentos, cambia el sentido a la mitad.' }, { name: 'Puente de glúteo sin peso', mo: 'bridge', sec: 30, tip: 'Lento, aprieta glúteos arriba.' });
    if (!leg || w.length < 4) w.push({ name: 'Gato-vaca', mo: 's_catcow', sec: 30, tip: 'Acompaña cada movimiento con la respiración.' });
    return w.map(function (x) { return Object.assign({ k: 'warm' }, x); });
  };
  /* Pasos de la sesión guiada: calentamiento → series (alternadas) → estiramiento. done(e) = series ya registradas hoy. */
  TW.buildSession = function (S, items, done) {
    items = items.filter(function (i) { return !i.drop; }); var steps = [], any = items.some(function (i) { return done(i.e) > 0; });
    if (!any) steps = steps.concat(TW.warmFor(items));
    TW.pairUp(items).forEach(function (b, bi) {
      var mx = Math.max.apply(null, b.map(function (i) { return i.sets; }));
      for (var s = 0; s < mx; s++) b.forEach(function (i) { if (s < i.sets && s >= done(i.e)) steps.push({ k: 'set', ex: i.e.id, idx: s, of: i.sets, block: bi + 1, pair: b.length > 1, last: s === i.sets - 1, rest: b.length > 1 ? TW.ALT_REST : (i.e.rest || 60) }); });
    });
    items.filter(function (i) { return i.e.type === 'cardio' && !done(i.e); }).forEach(function (i) { steps.push({ k: 'cardio', ex: i.e.id, sec: (i.e.minutes || 10) * 60 }); });
    var fx = items.filter(function (i) { return i.e.type === 'flex' && !done(i.e); });
    fx.forEach(function (i) { i.e.positions.forEach(function (p, k) { steps.push({ k: 'cool', name: p.name, sec: p.sec, mo: TW.posMotion(p.name), flex: i.e.id, last: k === i.e.positions.length - 1 }); }); });
    if (!fx.length) steps = steps.concat(TW.coolFor(items, S.profile && S.profile.pains));
    return steps;
  };
  TW.stepsMin = function (steps) { return Math.max(1, Math.round(steps.reduce(function (a, s) { return a + (s.k === 'set' ? 40 + s.rest : s.sec + 5); }, 0) / 60)); };
  /* Rutina corta de movilidad de cuerpo completo para días sin fuerza. */
  TW.mobility = function (S) {
    var kn = ((S.profile && S.profile.pains) || []).indexOf('rodilla') >= 0;
    return [['Gato-vaca', 40], ['Postura del niño', 40], ['Libro abierto tumbado de lado', 40], ['Figura 4 tumbado', 40], ['Sentado, alcanzar punta de pies', 40], kn ? ['Mariposa', 40] : ['Zancada baja, rodilla al suelo', 40], ['Brazo en marco de puerta', 40], ['Pared, rodilla estirada', 40]]
      .map(function (x) { return { k: 'cool', name: x[0], sec: x[1], mo: TW.posMotion(x[0]), mob: true }; });
  };

  /* ---------- metas de la semana ----------
     Referencia: 30 min aeróbicos 5 días/semana, fuerza 2 o más días y flexibilidad 2 días × 10 min (ACSM, en el manual del proyecto).
     La meta de cardio empieza baja y sube en la revisión semanal hasta 150 min. */
  TW.CARDIO_MAX = 150;
  TW.cardioGoal = function (S) { return (S.settings && S.settings.cardioGoal) || 90; };
  TW.weekGoals = function (S, dates) {
    var str = {}, card = 0, mob = 0;
    (S.logs || []).forEach(function (l) { if (dates.indexOf(l.date) < 0) return; if (l.sets && l.sets.some(Boolean)) str[l.date] = 1; if (l.cardio) card += Number(l.cardio.min) || 0; if (l.flexDone && !l.viaRun) mob += 4; });
    dates.forEach(function (d) {
      ((S.acts || {})[d] || []).forEach(function (a) { card += Number(a.min) || 0; });
      ((S.free || {})[d] || []).forEach(function (f) { var e = f.id && TW.getEx(S, f.id); if (f.mode === 't' && e && e.type === 'cardio') card += f.min || 0; if (e && e.type === 'flex') mob += f.min || 0; });
      mob += ((S.mob || {})[d]) || 0;
    });
    return { fuerza: { v: Object.keys(str).length, t: (S.week || []).filter(function (d) { return d.exs.length; }).length || Number(S.profile.days) || 3 }, cardio: { v: Math.round(card), t: TW.cardioGoal(S) }, mov: { v: Math.round(mob), t: 20 } };
  };
  /* Caminata sugerida para un día sin fuerza: lo que falta repartido en los días libres que quedan. */
  TW.walkMin = function (S, dates, i) {
    var g = TW.weekGoals(S, dates).cardio, left = Math.max(0, g.t - g.v), free = 0; for (var k = i; k < 7; k++) if (!(S.week[k] && S.week[k].exs.length)) free++;
    return left ? TW.clamp(Math.ceil(left / Math.max(1, free) / 5) * 5, 10, 30) : 0;
  };
  /* Ejercicios extra recomendados si sobra tiempo: mismos grupos del día, equipo disponible, sin impacto. */
  TW.extras = function (S, exs, remaining) {
    var level = TW.level(S), goal = S.profile.goal, inDay = new Set(exs.map(function (e) { return e.id; }));
    var skip = ['cuerpo_completo', 'cardio', 'movilidad'];
    var groups = new Set();
    exs.forEach(function (e) { e.muscles.forEach(function (m) { if (skip.indexOf(m) < 0) groups.add(m); }); });
    var out = [], left = remaining;
    TW.allEx(S).filter(function (e) {
      return e.type === 'fuerza' && !inDay.has(e.id) && TW.hasEquip(S, e) && e.diff <= level &&
        ['disponible', 'activo'].indexOf(TW.status(S, e.id)) >= 0 && e.muscles.some(function (m) { return groups.has(m); });
    }).sort(function (a, b) {
      var sc = function (e) { return (e.goals.indexOf(goal) >= 0 ? 2 : 0) + (groups.has(e.muscles[0]) ? 3 : 0) + (e.pattern === 'aislamiento' || e.pattern === 'core' ? 0 : 1); };
      return sc(b) - sc(a);
    }).forEach(function (e) {
      var m = TW.estMin(e);
      if (out.length < 3 && m <= left) { out.push(e); left -= m; }
    });
    if (left >= 10 && (goal === 'definicion' || goal === 'resistencia')) {
      var cardio = TW.allEx(S).filter(function (e) {
        return e.type === 'cardio' && !inDay.has(e.id) && TW.hasEquip(S, e) && ['disponible', 'activo'].indexOf(TW.status(S, e.id)) >= 0;
      })[0];
      if (cardio && !exs.some(function (e) { return e.type === 'cardio'; })) out.push(cardio);
    }
    return out;
  };
  /* Torso y pierna alternados: cada músculo se entrena 2 veces por semana con 48 h o más entre medias. */
  TW.proposeWeek = function (S) {
    var n = TW.clamp(Number(S.profile.days) || 3, 3, 6), slots = { 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] }[n];
    var level = TW.level(S), goal = S.profile.goal, focus = new Set(S.focusAreas || []), pains = S.profile.pains || [], fav = S.fav || {};
    var pool = TW.allEx(S).filter(function (e) { return e.type === 'fuerza' && TW.hasEquip(S, e) && e.diff <= level && !TW.LEGACY[e.id] && ['disponible', 'activo'].indexOf(TW.status(S, e.id)) >= 0 && !TW.painHit(pains, e).length; });
    var score = function (e) {
      var s = (e.goals.indexOf(goal) >= 0 ? 2 : 0) + (e.muscles.some(function (m) { return focus.has(m); }) ? 1 : 0) + (fav[e.id] ? 3 : 0);
      /* bajar grasa conservando músculo: carga externa progresiva o escalera de calistenia antes que bandas ligeras */
      if (goal === 'definicion' || goal === 'hipertrofia') s += (e.prog === 'carga' && TW.loadsFor(S, e).length ? 2 : e.ladder ? 1.5 : 0) + (e.goals.indexOf('hipertrofia') >= 0 ? .5 : 0);
      if (e.unit === 'seg' && e.pattern !== 'core') s -= 2; if (e.id === 'mountain_climbers') s -= 2;
      return s;
    };
    var zn = function (e, z) { var q = TW.zonesOf && TW.zonesOf(e); return !!q && q.main.indexOf(z) >= 0; };
    var is = function (pat, mus) { return function (e) { return e.pattern === pat && (!mus || mus.indexOf(e.muscles[0]) >= 0); }; };
    var SL = { sq: is('sentadilla'), hinge: is('bisagra'), lunge: is('zancada'), chest: is('empuje', ['pecho']), press: is('empuje', ['hombros']), pull: is('tiron', ['espalda']), core: is('core'),
      delt: function (e) { return e.muscles[0] === 'hombros' && e.pattern !== 'empuje' && !zn(e, 'manguito'); }, bi: is('aislamiento', ['biceps']), tri: function (e) { return e.muscles[0] === 'triceps'; }, calf: function (e) { return e.muscles[0] === 'pantorrillas' && !zn(e, 'tibial') && !zn(e, 'soleo'); }, glute: function (e) { return e.muscles[0] === 'gluteos' && e.pattern !== 'sentadilla' && (!TW.zonesOf || !TW.zonesOf(e) || zn(e, 'glut_max')); }, ham: function (e) { return e.muscles[0] === 'isquiotibiales'; } };
    var TA = ['chest', 'pull', 'press', 'core', 'bi', 'tri'], PA = ['sq', 'hinge', 'core', 'calf', 'glute', 'ham'], TB = ['pull', 'chest', 'delt', 'bi', 'tri', 'core'], PB = ['ham', 'lunge', 'core', 'glute', 'calf', 'sq'];
    var PLAN = { 3: [['sq', 'chest', 'pull', 'core', 'press'], ['hinge', 'press', 'pull', 'core', 'glute'], ['lunge', 'chest', 'pull', 'core', 'ham']], 4: [TA, PA, TB, PB], 5: [TA, PA, TB, PB, ['sq', 'chest', 'pull', 'core', 'delt']], 6: [TA, PA, TB, PB, ['press', 'pull', 'chest', 'bi', 'tri'], ['hinge', 'sq', 'core', 'calf', 'glute']] }[n];
    var ALTN = { lunge: ['sq', 'glute', 'hinge'], sq: ['lunge', 'glute'], press: ['delt', 'chest'], delt: ['press'], ham: ['hinge', 'glute'], hinge: ['ham', 'glute'], chest: ['press', 'tri'], pull: ['bi'], calf: ['glute'] };
    var budget = (Number(S.profile.minutes) || 20), wk = {}, week = [0, 1, 2, 3, 4, 5, 6].map(function () { return { exs: [] }; });
    slots.forEach(function (di, i) {
      var used = {}, picks = [], spent = TW.WARM_MIN + 1;
      PLAN[i].forEach(function (sl) {
        var c = null; [sl].concat(ALTN[sl] || []).some(function (k) { c = pool.filter(function (e) { return SL[k](e) && !used[e.id]; }).sort(function (a, b) { return (score(b) - (wk[b.id] || 0) * 2.6) - (score(a) - (wk[a.id] || 0) * 2.6) || a.diff - b.diff; })[0]; return c; });
        if (!c || (picks.length >= 3 && spent + TW.estMin(c) > budget + 2) || picks.length >= 7) return;
        used[c.id] = 1; wk[c.id] = (wk[c.id] || 0) + 1; picks.push(c.id); spent += TW.estMin(c);
      });
      week[di].exs = picks;
    });
    return week;
  };

  /* Métricas para hitos */
  TW.maxReps = function (S, id) {
    var m = 0;
    (S.logs || []).forEach(function (l) {
      if (l.ex === id && l.sets) l.sets.forEach(function (s) { if (s && s.reps > m) m = s.reps; });
    });
    return m;
  };
  TW.maxKm = function (S, id) {
    var m = 0;
    (S.logs || []).forEach(function (l) { if (l.ex === id && l.cardio && Number(l.cardio.km) > m) m = Number(l.cardio.km); });
    return m;
  };
  TW.trainedDates = function (S) {
    var set = new Set();
    (S.logs || []).forEach(function (l) {
      if ((l.sets && l.sets.some(Boolean)) || l.cardio || l.flexDone) set.add(l.date);
    });
    return set;
  };
  TW.compliance = function (S, weeks) {
    var dates = TW.trainedDates(S), now = new Date(), out = [];
    for (var w = weeks - 1; w >= 0; w--) {
      var start = TW.weekStart(TW.addDays(now, -7 * w)), done = 0;
      for (var k = 0; k < 7; k++) { if (dates.has(TW.ymd(TW.addDays(start, k)))) done++; }
      out.push({ start: TW.ymd(start), done: done, planned: S.profile.days, pct: Math.min(100, Math.round(done / S.profile.days * 100)) });
    }
    return out;
  };

  /* Fases y hitos: un solo objetivo de fondo (bajar grasa conservando músculo) con énfasis distinto. */
  TW.METRICS = { peso: ['Peso (kg)', 1], cintura: ['Cintura (cm)', 1], flexiones: ['Flexiones seguidas', 0], plancha: ['Plancha (s)', 0], cardio: ['Cardio semanal (min)', 0], sitreach: ['Alcance sentado (cm)', 0], dominadas: ['Dominadas', 0], pies: ['Flexiones pies elevados', 0], bici: ['Bici: km en una sesión', 0] };
  var bestReps = function (S, re) { var m = 0; (S.logs || []).forEach(function (l) { if (re.test(l.ex) && l.sets) l.sets.forEach(function (s) { if (s && s.reps > m) m = s.reps; }); }); return m; };
  TW.metric = function (S, key) {
    if (key === 'dominadas') return TW.maxReps(S, 'dominadas');
    if (key === 'pies') return TW.maxReps(S, 'flexiones_pies_elevados');
    if (key === 'bici') return TW.maxKm(S, 'bici_estatica');
    if (key === 'flexiones') return Math.max(Number((S.assess || {}).flexiones) || 0, bestReps(S, /^flexiones$/));
    if (key === 'plancha') return Math.max(Number((S.assess || {}).plancha) || 0, bestReps(S, /^plancha$/));
    if (key === 'cardio') { var st = TW.weekStart(new Date()), best = 0; for (var w = 0; w < 3; w++) { var ds = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return TW.ymd(TW.addDays(st, i - 7 * w)); }); best = Math.max(best, TW.weekGoals(S, ds).cardio.v); } return best; }
    if (key === 'sitreach') { var t = (S.tests || []).filter(function (x) { return x.name === 'sitreach'; }).slice(-1)[0]; return t ? t.value : 0; }
    var by = (S.body || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (key === 'cintura') { var c = by.filter(function (b) { return b.waist > 0; }).slice(-1)[0]; return c ? c.waist : (S.profile.waist || 0); }
    if (key === 'peso') { var b = by.slice(-1)[0]; return b ? b.kg : S.profile.weight; }
    return 0;
  };
  TW.defaultPhases = function (S, start0) {
    var d0 = start0 || TW.ymd(new Date()), at = function (m) { return TW.ymd(TW.addDays(TW.parseYmd(d0), Math.round(m * 30.4))); };
    var w = TW.metric(S, 'peso') || S.profile.weight, T = S.profile.targetKg && S.profile.targetKg < w ? S.profile.targetKg : w, wa = TW.metric(S, 'cintura'), pu = TW.metric(S, 'flexiones'), pl = TW.metric(S, 'plancha'), g = S.profile.goal || 'definicion', r = Math.round;
    var step = function (k) { return Math.round((w - (w - T) * k) * 10) / 10; }, ws = function (k) { return wa ? r(wa - k) : null; }, lose = T < w;
    var mk = function (id, name, m, from, rir, crit, tg) { Object.keys(tg).forEach(function (k) { if (tg[k] == null) delete tg[k]; }); return { id: id, name: name, months: m, goal: g, sessions: S.profile.days, start: at(from), rir: rir, criteria: crit, targets: tg, v: 2 }; };
    return [
      mk('p1', 'Base', 2, 0, 3, 'Crear el hábito y dominar la técnica. Termina cada serie con 3 repeticiones de reserva.', { peso: lose ? step(.35) : null, cintura: ws(2), plancha: Math.max(30, r(pl * 1.3)), cardio: 120 }),
      mk('p2', 'Construcción', 3, 2, 2, 'Subir cargas poco a poco para conservar músculo mientras baja la grasa. Deja 1–2 repeticiones de reserva.', { peso: lose ? step(.8) : null, cintura: ws(5), flexiones: Math.max(10, pu + 5), cardio: 150 }),
      mk('p3', 'Consolidación', 2, 5, 2, 'Sostener lo logrado: mantener fuerza y peso sin aumentar el esfuerzo.', { peso: lose ? T : null, cintura: ws(7), flexiones: Math.max(15, pu + 10), sitreach: 10, cardio: 150 })
    ];
  };
  TW.curPhase = function (S) { var t = TW.ymd(new Date()), c = (S.phases || [])[0]; (S.phases || []).forEach(function (p) { if (p.start <= t) c = p; }); return c; };
  TW.phaseProgress = function (S, ph) {
    var start = TW.parseYmd(ph.start), now = new Date();
    var weeks = Math.max(1, Math.min(ph.months * 4.3, (now - start) / (7 * 864e5) + 1));
    var planned = Math.max(1, Math.round(weeks * ph.sessions)), done = 0;
    TW.trainedDates(S).forEach(function (d) {
      var x = TW.parseYmd(d);
      if (x >= start && x <= now) done++;
    });
    return { done: done, planned: planned, pct: Math.min(100, Math.round(done / planned * 100)) };
  };

  /* Promedio móvil de los últimos 7 registros de peso. */
  TW.ma7 = function (arr) {
    return arr.map(function (p, i) {
      var slice = arr.slice(Math.max(0, i - 6), i + 1);
      return { date: p.date, v: slice.reduce(function (s, x) { return s + x.kg; }, 0) / slice.length };
    });
  };


  /* Gasto energético estimado: kcal = MET × peso (kg) × horas. MET del Compendio de Actividades Físicas
     (Ainsworth et al. 2011). Es una estimación: el error individual suele ser de ±20–30 %. */
  var WALK = [[3.2, 2.8], [4.0, 3.0], [4.8, 3.5], [5.6, 4.3], [6.4, 5.0], [7.2, 6.3]];     // km/h → MET caminando
  var RUN = [[6.4, 6.0], [8.0, 8.3], [9.7, 9.8], [11.3, 11.0], [12.9, 11.8], [14.5, 12.8]]; // km/h → MET corriendo
  var interp = function (tb, v) {
    if (v <= tb[0][0]) return tb[0][1];
    for (var i = 1; i < tb.length; i++) if (v <= tb[i][0]) return tb[i - 1][1] + (tb[i][1] - tb[i - 1][1]) * (v - tb[i - 1][0]) / (tb[i][0] - tb[i - 1][0]);
    return tb[tb.length - 1][1];
  };
  TW.ACT_TYPES = { caminata: 'Caminata', trote: 'Trote', correr: 'Correr' };
  TW.actMet = function (type, km, min) {
    var v = km > 0 && min > 0 ? km / (min / 60) : null;
    if (type === 'caminata') return v ? interp(WALK, Math.min(v, 7.2)) : 3.5;
    if (type === 'trote') return v ? interp(RUN, Math.max(v, 6.4)) : 7.0;
    return v ? interp(RUN, Math.max(v, 8.0)) : 9.8;
  };
  TW.CARDIO_MET = { saltar_cuerda: 11.8, bici_estatica: 7.0, jumping_jacks: 8.0, high_knees: 8.0, marcha_sitio: 3.5, boxeo_sombra: 5.5 };
  TW.MET_STRENGTH = 4.0; TW.MET_FLEX = 2.3; TW.MET_GENERIC = 4.0;
  TW.kcal = function (met, kg, min) { return met * kg * (min / 60); };
  TW.hrZone = function (hr, age) {
    if (!hr || !age) return null;
    var pct = hr / (220 - age) * 100;
    if (pct < 50) return 'Por debajo de Z1';
    var zones = [[60, 'Z1 · Recuperación'], [70, 'Z2 · Base aeróbica'], [80, 'Z3 · Aeróbica'], [90, 'Z4 · Umbral'], [Infinity, 'Z5 · Máximo']];
    for (var i = 0; i < zones.length; i++) {
      if (pct < zones[i][0]) return zones[i][1] + ' (' + Math.round(pct) + '% FCmáx)';
    }
    return null;
  };
})();
