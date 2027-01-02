/* Meta con fecha realista, nutrición, suelo pélvico, dosis personal, actividades y unión de datos entre dispositivos.
   Lógica pura (sin DOM) para poder probarla con node. */
(function () {
  'use strict';
  var TW = window.TW, r1 = function (x) { return Math.round(x * 10) / 10; };

  /* ---------- dosis personal: series, repeticiones y descanso ajustados por el usuario ---------- */
  var base = TW.getEx;
  TW.exBase = base;
  TW.getEx = function (S, id) { var e = base(S, id), d = e && S && S.dose && S.dose[id]; return d ? Object.assign({}, e, d) : e; };
  TW.setDose = function (S, id, k, delta) {
    var e = TW.getEx(S, id), b = base(S, id), d = (S.dose = S.dose || {})[id] = Object.assign({}, S.dose[id]), t = e.unit === 'seg' || e.prog === 'tiempo';
    if (k === 'sets') d.sets = TW.clamp(e.sets + delta, 1, 8);
    if (k === 'rest') d.rest = TW.clamp(e.rest + delta * 15, 15, 240);
    if (k === 'range') { var st = t ? 5 : 1, lo = TW.clamp(e.range[0] + delta * st, t ? 5 : 1, t ? 180 : 40); d.range = [lo, lo + (b.range[1] - b.range[0])]; }
    if ((d.sets == null || d.sets === b.sets) && (d.rest == null || d.rest === b.rest) && (!d.range || d.range[0] === b.range[0])) delete S.dose[id];
    return TW.getEx(S, id);
  };

  /* ---------- meta con fecha ----------
     Bajar de peso: 0,4–0,7 % del peso por semana, por debajo del 0,5–1 % que se recomienda a deportistas en déficit,
     porque aquí la base son 20 min diarios. Con 2 pesos separados 14 días o más se usa el ritmo real de la persona. */
  TW.DAY_MIN = 20;
  TW.healthyKg = function (h) { return Math.ceil(18.5 * Math.pow(h / 100, 2)); };
  TW.trend = function (S) {
    var t0 = TW.ymd(TW.addDays(new Date(), -49)), b = (S.body || []).filter(function (x) { return x.kg > 0 && x.date >= t0; }).map(function (x) { return { t: TW.parseYmd(x.date).getTime() / 6048e5, v: x.kg }; }).sort(function (a, c) { return a.t - c.t; });
    if (b.length < 2 || b[b.length - 1].t - b[0].t < 1.95) return null;
    var n = b.length, mt = b.reduce(function (a, x) { return a + x.t; }, 0) / n, mv = b.reduce(function (a, x) { return a + x.v; }, 0) / n, nu = 0, de = 0;
    b.forEach(function (x) { nu += (x.t - mt) * (x.v - mv); de += (x.t - mt) * (x.t - mt); }); return de ? nu / de : null;
  };
  TW.goalPlan = function (S) {
    var p = S.profile, w = TW.metric(S, 'peso'), T = Number(p.targetKg) || null, g = p.goal || 'definicion', o = { goal: g }, first = (S.body || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
    if (T && p.height > 0 && T < TW.healthyKg(p.height)) { T = TW.healthyKg(p.height); o.floor = T; }
    if (T && w > 0 && Math.abs(T - w) >= .5) {
      var down = T < w, slow = down ? .004 : .001, fast = down ? .007 : .0025, ln = Math.abs(Math.log(w / T)), s0 = first && first.kg > 0 ? first.kg : w;
      if (down ? s0 < w : s0 > w) s0 = w;
      o.k = 'peso'; o.now = w; o.to = T; o.from = s0; o.unit = 'kg'; o.down = down; o.pct = TW.clamp(Math.round((s0 - w) / (s0 - T) * 100), 0, 100); o.w1 = Math.max(1, Math.ceil(ln / fast)); o.w2 = Math.max(2, Math.ceil(ln / slow));
      var tr = TW.trend(S); if (tr != null) { o.pace = r1(tr); var good = down ? tr < -.1 : tr > .05; if (good) { o.wr = Math.ceil(Math.abs(w - T) / Math.abs(tr)); o.fastWarn = down && -tr / w > .01; } else o.stall = true; }
      return o;
    }
    if (T && w > 0) { o.k = 'peso'; o.now = w; o.to = T; o.from = w; o.unit = 'kg'; o.pct = 100; o.done = true; return o; }
    var M = { calistenia: ['flexiones', 15, 'flexiones seguidas'], hipertrofia: ['flexiones', 15, 'flexiones seguidas'], resistencia: ['cardio', 150, 'min de cardio por semana'], flexibilidad: ['mov', 20, 'min de movilidad por semana'], definicion: ['cardio', 150, 'min de cardio por semana'] }[g] || ['cardio', 150, 'min de cardio por semana'];
    var v = M[0] === 'mov' ? TW.weekGoals(S, [0, 1, 2, 3, 4, 5, 6].map(function (i) { return TW.ymd(TW.addDays(TW.weekStart(new Date()), i)); })).mov.v : TW.metric(S, M[0]) || 0, to = M[1]; while (v >= to && M[0] === 'flexiones') to += 5;
    o.k = M[0]; o.now = v; o.to = to; o.from = 0; o.unit = M[2]; o.pct = TW.clamp(Math.round(v / to * 100), 0, 100); o.done = v >= to; o.w1 = 8; o.w2 = 12; o.noKg = g === 'definicion'; return o;
  };

  /* ---------- nutrición ----------
     Gasto en reposo: Mifflin-St Jeor 1990. Déficit de ~18 %. Proteína por kg de peso de referencia:
     con obesidad se usa un peso ajustado para no inflar los gramos. */
  TW.refKg = function (w, h) { var k25 = 25 * Math.pow(h / 100, 2); return w > 30 * Math.pow(h / 100, 2) ? k25 + .25 * (w - k25) : w; };
  TW.nutrition = function (S) {
    var p = S.profile, w = TW.metric(S, 'peso'), h = Number(p.height), a = Number(p.age); if (!(w > 0) || !(h > 0) || !(a >= 18)) return null;
    var bmi = w / Math.pow(h / 100, 2), rest = 10 * w + 6.25 * h - 5 * a + (p.sex === 'f' ? -161 : 5), f = 1.35 + Math.min(6, Number(p.days) || 3) * .025, tdee = rest * f, gp = TW.goalPlan(S), k = 'mantener', kc = tdee;
    if (p.goal === 'definicion' && gp.k === 'peso' && gp.down && bmi >= 21) { k = 'bajar'; kc = Math.max(tdee * .82, p.sex === 'f' ? 1300 : 1600); }
    else if (p.goal === 'hipertrofia' && bmi < 30) { k = 'subir'; kc = tdee * 1.08; }
    var ref = TW.refKg(w, h), pr = (S.settings && S.settings.protein) || [1.6, 2.2], R = function (x, n) { return Math.round(x / n) * n; };
    return { bmi: bmi, k: k, tdee: R(tdee, 50), lo: R(kc - 100, 50), hi: R(kc + 100, 50), p1: R(ref * pr[0], 5), p2: R(ref * pr[1], 5), meal: R(ref * pr[0] / 4, 5), fat: R(ref * .7, 5), ref: ref, adj: ref !== w };
  };

  /* ---------- suelo pélvico ---------- */
  TW.PELVIC = [
    { n: 'Aprender', w: 'Semanas 1–2', on: 3, off: 5, r: 8, q: 8, pos: 'Tumbado, rodillas flexionadas', mo: 'bridge' },
    { n: 'Sostener', w: 'Semanas 3–5', on: 5, off: 5, r: 10, q: 10, pos: 'Tumbado o sentado', mo: 's_butterfly' },
    { n: 'Resistir', w: 'Semanas 6–8', on: 8, off: 8, r: 10, q: 10, pos: 'Sentado o de pie', mo: 'stand' },
    { n: 'Mantener', w: 'Desde la semana 9', on: 10, off: 10, r: 10, q: 10, pos: 'De pie', mo: 'stand' }
  ];
  TW.pelvicSteps = function (lv, relax) {
    var o = [], i, L = TW.PELVIC[TW.clamp(lv || 0, 0, 3)];
    if (relax) { for (i = 0; i < 12; i++) o.push({ k: 'in', t: 'Inhala', d: 'El abdomen se infla y el suelo pélvico baja y se ablanda', s: 4 }, { k: 'off', t: 'Exhala', d: 'Suelta mandíbula, glúteos y abdomen', s: 6 }); return o; }
    o.push({ k: 'pre', t: 'Respira', d: 'Suelta abdomen, glúteos y muslos', s: 8 });
    for (i = 0; i < L.r; i++) o.push({ k: 'on', t: 'Contrae y eleva', d: 'Sigue respirando, glúteos sueltos', s: L.on, n: i + 1, of: L.r }, { k: 'off', t: 'Suelta del todo', d: 'Tan importante como contraer', s: L.off, n: i + 1, of: L.r });
    o.push({ k: 'pre', t: 'Descansa', d: 'Ahora vienen contracciones cortas y rápidas', s: 15 });
    for (i = 0; i < L.q; i++) o.push({ k: 'on', t: 'Rápida', d: 'Contrae fuerte un segundo', s: 1, n: i + 1, of: L.q }, { k: 'off', t: 'Suelta', d: 'Relaja por completo', s: 2, n: i + 1, of: L.q });
    return o;
  };
  TW.pelvicWeek = function (S, dates) { var d = (S.pelvic && S.pelvic.days) || {}; return dates.filter(function (x) { return d[x]; }).length; };

  /* ---------- otras actividades (MET del Compendio 2011) ---------- */
  Object.assign(TW.ACT_TYPES, { ciclismo: 'Ciclismo', eliptica: 'Elíptica', natacion: 'Natación', futbol: 'Fútbol', basquet: 'Básquet', tenis: 'Tenis o pádel', baile: 'Baile', escaleras: 'Subir escaleras', senderismo: 'Senderismo' });
  TW.ACT_KM = ['caminata', 'trote', 'correr'];
  var MT = { ciclismo: 7.5, eliptica: 5.0, natacion: 5.8, futbol: 7.0, basquet: 6.5, tenis: 7.3, baile: 5.5, escaleras: 4.0, senderismo: 6.0 }, am = TW.actMet;
  TW.actMet = function (t, km, min) { return MT[t] || am(t, km, min); };

  /* ---------- tipos para la sesión libre ---------- */
  TW.FREE_TYPES = {
    fuerza: ['Fuerza', 'Por grupo muscular', 'goblet'], cuerpo: ['Cuerpo completo', 'Piernas, tronco y brazos', 'thruster'], core: ['Core', 'Abdomen y estabilidad', 'plank'],
    cardio: ['Cardio', 'En casa, a tu ritmo', 'march'], movilidad: ['Movilidad', 'Estiramientos', 's_hipflexor'], propios: ['Mis ejercicios', 'Los que tú creaste', 'curl']
  };
  TW.freeList = function (S, type) {
    return TW.allEx(S).filter(function (e) {
      if (TW.LEGACY[e.id] || TW.status(S, e.id) === 'descartado' || !TW.hasEquip(S, e)) return false; var fc = (e.muscles || []).indexOf('cuerpo_completo') >= 0;
      return type === 'propios' ? e.custom : type === 'cardio' ? e.type === 'cardio' : type === 'movilidad' ? e.type === 'flex' : type === 'core' ? e.type === 'fuerza' && e.pattern === 'core' : type === 'cuerpo' ? e.type !== 'flex' && fc : e.type === 'fuerza';
    }).sort(function (a, b) { return ((S.fav || {})[b.id] ? 1 : 0) - ((S.fav || {})[a.id] ? 1 : 0) || (a.diff || 1) - (b.diff || 1); });
  };

  /* ---------- unión de dos copias del mismo usuario ----------
     Gana la copia más reciente en perfil, plan y ajustes; los registros por fecha se suman sin duplicar. */
  TW.LOCAL_ONLY = ['photos', 'exPhotos', 'photo', 'analysis', '_np'];
  TW.mergeState = function (a, b) {
    var n = (a._at || 0) >= (b._at || 0) ? a : b, o = n === a ? b : a, out = Object.assign({}, o, n);
    var uni = function (k, key, better) { var m = {}, L = []; (o[k] || []).concat(n[k] || []).forEach(function (x) { var q = key(x); if (m[q] == null) { m[q] = L.length; L.push(x); } else if (!better || better(x, L[m[q]])) L[m[q]] = x; }); out[k] = L; };
    var sets = function (l) { return (l.sets || []).filter(Boolean).length + (l.cardio ? 1 : 0) + (l.flexDone ? 1 : 0); };
    uni('logs', function (l) { return l.date + '|' + l.ex; }, function (x, y) { return sets(x) >= sets(y); });
    uni('body', function (l) { return l.date; }); uni('sleep', function (l) { return l.date; }); uni('tests', function (l) { return l.date + '|' + l.name; }); uni('custom', function (l) { return l.id; });
    ['acts', 'free', 'xs'].forEach(function (k) { var r = {}; [o[k], n[k]].forEach(function (src) { Object.keys(src || {}).forEach(function (d) { var L = r[d] = r[d] || []; src[d].forEach(function (x) { var id = x.ts || x.s; if (!L.some(function (y) { return (y.ts || y.s) === id; })) L.push(x); }); }); }); out[k] = r; });
    ['sess', 'checkin', 'mob', 'extraMin'].forEach(function (k) { out[k] = Object.assign({}, o[k], n[k]); });
    var pd = Object.assign({}, (o.pelvic || {}).days, (n.pelvic || {}).days); if (o.pelvic || n.pelvic) { out.pelvic = Object.assign({}, o.pelvic, n.pelvic); out.pelvic.days = pd; }
    out._at = Math.max(a._at || 0, b._at || 0); return out;
  };

  /* ---------- fundamentos ---------- */
  TW.EVIDENCE = [
    ['Ejercicio', [
      ['Series por semana', 'Más series semanales por músculo dan más músculo y fuerza, con beneficio decreciente. Titan cuenta como media serie el trabajo indirecto (el bíceps en un remo).', 'Pelland y col.', 'https://sportrxiv.org/index.php/server/preprint/view/460'],
      ['Esfuerzo mínimo', '150 min de actividad moderada por semana y fuerza 2 días o más. 20 min diarios son 140: la caminata del día libre completa el resto.', 'OMS 2020', 'https://pubmed.ncbi.nlm.nih.gov/33239350/'],
      ['Grasa localizada', 'Entrenar una zona desarrolla ese músculo, pero no elige de dónde se pierde la grasa.', 'Ramírez-Campillo 2022', 'https://doi.org/10.5114/HM.2022.110373']]],
    ['Qué músculo trabaja cada ejercicio', [
      ['Clasificación', 'Cada ejercicio se asigna a una zona muscular según un libro de anatomía del entrenamiento y estudios de activación.', 'Directorio ExRx', 'https://exrx.net/Lists/Directory'],
      ['Límite de la electromiografía', 'Más activación eléctrica en un estudio no garantiza más crecimiento. Orienta, no decide.', 'Vigotsky 2022', 'https://link.springer.com/content/pdf/10.1007/s40279-021-01619-2.pdf'],
      ['Sentadilla', 'En entrenamiento de 10 semanas creció cuádriceps, glúteo y aductores, no isquiotibiales. Por eso Titan pide un ejercicio aparte para ellos.', 'Kubo 2019', 'https://pubmed.ncbi.nlm.nih.gov/31230110/'],
      ['Pantorrilla', 'De pie creció mucho más el gemelo que sentado; el sóleo, parecido.', 'Kinoshita 2023', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10753835']]],
    ['Sueño', [
      ['Duración', 'Siete horas o más, de forma regular, para adultos.', 'AASM y SRS 2015', 'https://pubmed.ncbi.nlm.nih.gov/25979105/'],
      ['Pérdida de grasa', 'Con pocas calorías, dormir menos hizo perder menos grasa y más masa magra. Estudio pequeño, 10 personas.', 'Nedeltcheva 2010', 'https://pubmed.ncbi.nlm.nih.gov/20921542/'],
      ['Regularidad', 'Acostarse a la misma hora se asoció a menor mortalidad, incluso más que la duración. Es una asociación, no prueba de causa.', 'Windred 2024', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10782501/']]],
    ['Nutrición', [
      ['Proteína', 'Cerca de 1,6 g por kg al día bastó para el máximo de masa magra en el promedio de los estudios.', 'Morton 2018', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'],
      ['Ritmo de bajada', 'Bajar despacio ayuda a conservar músculo. Titan planifica 0,4–0,7 % del peso por semana.', 'Revisión en deportistas', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8471721/'],
      ['Calorías', 'El gasto en reposo se estima con una ecuación; en una persona concreta puede fallar 10 % o más.', 'Mifflin 1990', 'https://pubmed.ncbi.nlm.nih.gov/2305711/']]],
    ['Suelo pélvico', [
      ['Mujeres', 'Con pérdidas de orina por esfuerzo, el entrenamiento curó o mejoró a muchas más mujeres que no hacer nada.', 'Cochrane', 'https://www.cochrane.org/CD005654'],
      ['Hombres', 'Parece útil en disfunción eréctil y eyaculación precoz, con estudios de calidad baja a moderada y sin un protocolo óptimo definido.', 'Myers y Smith 2019', 'https://pubmed.ncbi.nlm.nih.gov/30979506/'],
      ['Técnica', 'Contraer, sostener y soltar del todo, hasta 10–15 repeticiones, sin aguantar la respiración. En algunos casos no conviene.', 'NIDDK', 'https://www.niddk.nih.gov/health-information/urologic-diseases/kegel-exercises']]]
  ];
})();
