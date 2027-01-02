// Pruebas de humo de la lógica (sin navegador): node tests/logic-smoke.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { window: {}, console };
ctx.window = ctx;
for (const f of ['js/catalog.js', 'js/figura.js', 'js/nombres.js', 'js/anim.js', 'js/ejercicios2.js', 'js/ejercicios3.js', 'js/ejercicios4.js', 'js/ejercicios5.js', 'js/anatomia.js', 'js/figura3d.js', 'js/poses.js', 'js/logic.js', 'js/salud.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx);
}
const TW = ctx.TW;
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.error('FALLO:', msg); } else console.log('ok -', msg); };

const eqAll = Object.fromEntries(Object.keys(TW.EQUIPMENT).map(k => [k, { on: true, loads: [2, 4, 6, 8, 10, 12, 16, 20] }]));
const eqNone = Object.fromEntries(Object.keys(TW.EQUIPMENT).map(k => [k, { on: false, loads: [] }]));
const base = (equipment, extra = {}) => Object.assign({
  profile: { weight: 80, height: 178, age: 30, days: 4, goal: 'calistenia' }, equipment, assess: { flexiones: 10, dominadas: 2, remo_invertido: 6, bulgara: 5, sentadilla: 12, plancha: 40 },
  status: {}, autoPaused: {}, exProg: {}, custom: [], logs: [], body: [], tests: [], phases: [], focusAreas: [],
  week: Array.from({ length: 7 }, () => ({ exs: [] })), settings: { volMax: 20, protein: [1.6, 2.2] }
}, extra);

// 1) Nivel y escalera de inicio
const S = base(eqAll);
ok(TW.startStep(TW.LADDERS.flexiones, 10) === 2, 'flexiones 10 reps empieza en "Flexiones completas" (paso 3)');
ok(TW.level(S) >= 1 && TW.level(S) <= 3, 'nivel dentro de 1–3');

// 2) Propuesta: solo ejercicios con equipo, todos activados al aceptar
const week = TW.proposeWeek(S);
const ids = week.flatMap(d => d.exs);
ok(ids.length > 0, 'la propuesta genera ejercicios');
ok(ids.every(id => TW.hasEquip(S, TW.getEx(S, id))), 'la propuesta solo usa equipo disponible');
const v1 = TW.validateWeek(Object.assign(S, { status: Object.fromEntries(ids.map(i => [i, 'activo'])) }), week);
ok(v1.block.length === 0, 'propuesta sin bloqueos: ' + JSON.stringify(v1.block));

// 3) Sin equipo: ningún ejercicio que requiera equipo aparece
const S0 = base(eqNone);
const w0 = TW.proposeWeek(S0);
const ids0 = w0.flatMap(d => d.exs);
ok(ids0.every(id => TW.getEx(S0, id).equip.length === 0), 'sin equipo solo se proponen ejercicios de peso corporal/cardio/flex');
ok(!ids0.includes('dominadas'), 'sin barra no aparecen dominadas');

// 4) Bloqueo por equipo ausente y por estado no activo
const bad = [{ exs: ['dominadas'] }, ...Array.from({ length: 6 }, () => ({ exs: [] }))];
const vb = TW.validateWeek(S0, bad);
ok(vb.block.some(m => m.indexOf('Dominadas') === 0), 'dominadas bloqueada sin barra');
const vs = TW.validateWeek(base(eqAll), [{ exs: ['flexiones'] }, ...Array.from({ length: 6 }, () => ({ exs: [] }))]);
ok(vs.block.some(m => m.indexOf('no está activo') >= 0), 'ejercicio no activado no se programa');

// 5) Doble progresión con carga
const SC = base(eqAll);
const exC = TW.getEx(SC, 'curl_biceps');
ok([2, 4, 6, 8].includes(TW.suggest(SC, exC, '2026-11-22').load), 'primera sesión: carga baja disponible según nivel');
SC.logs.push({ date: '2026-11-20', ex: 'curl_biceps', sets: [{ reps: 15, load: 8 }, { reps: 15, load: 8 }, { reps: 15, load: 8 }], clean: true });
const sug = TW.suggest(SC, exC, '2026-11-22');
ok(sug.load === 10 && sug.reps === 10, 'al completar el máximo sube a la siguiente carga y vuelve al mínimo');
SC.logs.push({ date: '2026-11-21', ex: 'curl_biceps', sets: [{ reps: 12, load: 8 }, { reps: 11, load: 8 }, { reps: 11, load: 8 }] });
const s2 = TW.suggest(SC, exC, '2026-11-22');
ok(s2.load === 8 && s2.reps === 12, 'sin completar el máximo sube una repetición con la misma carga (usa la última sesión)');

// 6) Escalera: avanza tras dos sesiones seguidas con técnica limpia
const SL = base(eqAll);
const exF = TW.getEx(SL, 'flexiones');
const sess = { clean: true, sets: [{ reps: 12 }, { reps: 12 }, { reps: 12 }] };
const p0 = TW.progOf(SL, exF).step;
TW.evaluateLadder(SL, exF, sess);
ok(TW.progOf(SL, exF).step === p0, 'una sesión limpia no avanza');
const r2 = TW.evaluateLadder(SL, exF, sess);
ok(r2.advanced && TW.progOf(SL, exF).step === p0 + 1, 'dos sesiones limpias avanzan un paso');
TW.evaluateLadder(SL, exF, { clean: false, sets: [{ reps: 12 }] });
ok(TW.progOf(SL, exF).streak === 0, 'sesión sin técnica limpia reinicia la racha');

// 7) Cardio: crecimiento > 10% se advierte
const SR = base(eqAll);
SR.logs.push({ date: TW.ymd(TW.addDays(new Date(), -7)), ex: 'bici_estatica', sets: [], cardio: { km: 10, min: 30, rpe: 6 } });
const wr = Array.from({ length: 7 }, () => ({ exs: [] })); wr[0].exs = ['bici_estatica'];
wr[2].exs = ['high_knees']; // 30 + 10 min = 40 > 30 * 1.1
const vr = TW.validateWeek(Object.assign(SR, { status: { bici_estatica: 'activo', high_knees: 'activo' } }), wr);
ok(vr.warn.some(m => m.indexOf('+10%') >= 0), 'advierte cardio > +10% semanal');

// 8) Frecuencia cardíaca y análisis corporal
ok(TW.hrZone(140, 30).indexOf('Z') === 0, 'zona de FC calculada');

// 9) Fases y promedio móvil
const ma = TW.ma7([{ date: 'a', kg: 80 }, { date: 'b', kg: 82 }]);
ok(Math.abs(ma[1].v - 81) < 1e-9, 'promedio móvil de los registros');

{ // calorías y composición femenina
  const k = TW.kcal(TW.actMet('caminata', 3, 30), 70, 30);
  ok(k > 150 && k < 175, 'kcal caminata 6 km/h 70 kg 30 min ~' + Math.round(k));
  const r = TW.kcal(TW.actMet('correr', 5, 30), 70, 30);
  ok(r > 300 && r < 380, 'kcal correr 10 km/h ~' + Math.round(r));
  const f = TW.bodyFat({ height: 160, age: 33, sex: 'f' }, { kg: 65, waist: 80, neck: 31, hip: 100 });
  ok(f.navy > 20 && f.navy < 45 && f.dm > 20 && f.dm < 45, 'grasa mujer plausible ' + f.navy.toFixed(1) + '/' + f.dm.toFixed(1));
  const m = TW.bodyFat({ height: 178, age: 40, sex: 'm' }, { kg: 110, waist: 112, neck: 41 });
  ok(m.pct > 30 && m.pct < 40, 'grasa hombre plausible ' + m.pct.toFixed(1));
}

{ // semana de sueño
  const mk = (d, bed, wake, q) => ({ date: d, bed, wake, q });
  const ds = ['2026-11-23','2026-11-24','2026-11-25','2026-11-26','2026-11-27','2026-11-28','2026-11-29'];
  const w = TW.sleepWeek([mk(ds[0],'23:00','05:00',3), mk(ds[1],'23:30','05:00',3), mk(ds[2],'22:30','05:30',5)], ds);
  ok(w.n === 3 && w.short === 1 && w.level === 'regular', 'semana de sueño regular: ' + w.level + ' ' + w.avgH);
  const g = TW.sleepWeek([mk(ds[0],'22:30','06:00',5)], ds);
  ok(g.level === 'bien' && TW.sleepAdvice(g, g.nights[0]).level === 'bien', 'sueño bueno sin advertencia');
  const b = TW.sleepWeek([mk(ds[0],'01:00','05:00',1), mk(ds[1],'01:00','05:00',1), mk(ds[2],'01:00','05:00',1)], ds);
  ok(b.level === 'mal' && TW.sleepAdvice(b, b.nights[2]).lines.length >= 2, 'sueño malo advierte');
}

{ // v33: movimientos 3D, molestias, sesión y metas
  const sin = TW.CATALOG.filter(e => e.type !== 'flex' && !TW.M3[TW.M3MAP[e.id]]).map(e => e.id);
  ok(!sin.length, 'todo el catálogo tiene movimiento 3D ' + sin);
  const pos = TW.CATALOG.filter(e => e.positions).flatMap(e => e.positions.map(p => p.name)).filter(n => !TW.M3[TW.posMotion(n)]);
  ok(!pos.length, 'todas las posturas tienen figura ' + pos);
  for (const pains of [['rodilla'], ['pie'], ['lumbar'], ['hombro'], ['rodilla', 'pie']]) {
    const Q = base(eqAll, { profile: { weight: 90, height: 175, age: 40, days: 4, minutes: 20, goal: 'definicion', pains } });
    const w = TW.proposeWeek(Q), l = w.flatMap(d => d.exs);
    ok(l.length >= 12 && l.every(id => !TW.painHit(pains, TW.getEx(Q, id)).length), 'propuesta sin cargar ' + pains + ' (' + l.length + ' ejercicios)');
    ok(w.filter(d => d.exs.length).every(d => { const m = TW.sessionMin(d.exs.map(i => TW.getEx(Q, i))); return m >= 14 && m <= 25; }), 'sesiones cercanas a 20 min');
  }
  const Q = base(eqAll, { profile: { weight: 90, height: 175, age: 40, days: 4, minutes: 20, goal: 'definicion', pains: [] } });
  const ex = ['sentadilla_barra', 'press_mancuernas', 'remo_mancuerna'].map(i => TW.getEx(Q, i));
  const ad = TW.adapt(Q, ex, { e: 'dolor', z: ['rodilla'] });
  ok(ad[0].from && !TW.painHit(['rodilla'], ad[0].e).length, 'con dolor de rodilla sustituye la sentadilla por ' + ad[0].e.id);
  ok(TW.adapt(Q, ex, { e: 'cansado' }).every(i => i.sets === i.e.sets - 1), 'cansado quita una serie');
  const st = TW.buildSession(Q, TW.adapt(Q, ex, null), () => 0);
  ok(st[0].k === 'warm' && st[st.length - 1].k === 'cool' && st.filter(s => s.k === 'set').length === 9, 'sesión: calentamiento, 9 series y estiramiento');
  const sets = st.filter(s => s.k === 'set'); ok(sets[0].ex !== sets[1].ex && sets[0].ex === sets[2].ex, 'series alternadas');
  const d = TW.ymd(new Date()); Q.acts = { [d]: [{ t: 'caminata', min: 30 }] }; Q.mob = { [d]: 6 };
  const g = TW.weekGoals(Q, [d]); ok(g.cardio.v === 30 && g.mov.v === 6, 'metas semanales suman cardio y movilidad');
  Q.logs.push({ date: '2026-01-01', ex: 'curl_biceps', sets: [{ reps: 7, load: 8 }], feel: 3 });
  ok(TW.suggest(Q, TW.getEx(Q, 'curl_biceps'), '2026-01-03').load === 6, 'muy duro y bajo el rango: baja una carga');
}

// ---------- v34 ----------
{
  const day = n => TW.ymd(TW.addDays(new Date(), n));
  const P = base(eqAll, { profile: { weight: 100, height: 175, age: 35, sex: 'm', days: 4, minutes: 20, goal: 'definicion', targetKg: 90 }, body: [{ date: day(-28), kg: 100 }] });
  let g = TW.goalPlan(P);
  ok(g.k === 'peso' && g.w1 >= 14 && g.w2 <= 28 && g.w1 < g.w2, 'meta 100→90 kg: rango realista ' + g.w1 + '–' + g.w2 + ' semanas');
  P.body.push({ date: day(-14), kg: 99 }, { date: day(0), kg: 98 });
  g = TW.goalPlan(P); ok(Math.abs(g.pace + 0.5) < 0.06 && g.wr === 16, 'usa el ritmo real (' + g.pace + ' kg/sem, ' + g.wr + ' semanas)');
  P.profile.targetKg = 40; ok(TW.goalPlan(P).to === TW.healthyKg(175), 'no acepta metas bajo el rango saludable');
  P.profile.targetKg = 90; const n = TW.nutrition(P);
  ok(n.lo >= 1500 && n.hi < n.tdee && n.adj && n.p2 < 200, 'nutrición: déficit moderado y proteína con peso ajustado');
  ok(TW.nutrition(base(eqAll, { profile: { weight: 50, height: 170, age: 30, sex: 'f', days: 3, goal: 'definicion', targetKg: 45 } })).k === 'mantener', 'sin déficit con peso bajo');
  ok(TW.nutrition(base(eqAll, { profile: { weight: 60, height: 165, age: 16, goal: 'definicion' } })) === null, 'sin calorías para menores');
  const c0 = TW.exBase(P, 'curl_biceps').sets; TW.setDose(P, 'curl_biceps', 'sets', 1); ok(TW.getEx(P, 'curl_biceps').sets === c0 + 1, 'series propias'); TW.setDose(P, 'curl_biceps', 'sets', -1); ok(!P.dose.curl_biceps, 'volver al valor recomendado limpia el ajuste');
  ok(TW.CATALOG.filter(e => e.type === 'fuerza' && e.pattern === 'aislamiento').every(e => e.rest <= 75), 'aislamiento con descansos de 75 s o menos');
  ok(new Set(TW.CATALOG.map(e => e.id)).size === TW.CATALOG.length, 'ids únicos');
  ok(TW.CATALOG.every(e => e.type === 'flex' || TW.M3[TW.M3MAP[e.id]]), 'todo ejercicio tiene figura 3D');
  for (const l of [0, 1, 2, 3]) { const st = TW.pelvicSteps(l); ok(st.filter(x => x.k === 'on').length === TW.PELVIC[l].r + TW.PELVIC[l].q && st.every(x => x.s > 0) && TW.PELVIC[l].off >= TW.PELVIC[l].on, 'suelo pélvico nivel ' + (l + 1)); }
  const A = { _at: 2, profile: { name: 'A' }, logs: [{ date: 'd1', ex: 'x', sets: [1, 1] }, { date: 'd2', ex: 'x', sets: [1] }], body: [{ date: 'd1', kg: 80 }], free: { d1: [{ ts: 1 }] }, photos: [1] };
  const B = { _at: 1, profile: { name: 'B' }, logs: [{ date: 'd1', ex: 'x', sets: [1, 1, 1] }, { date: 'd3', ex: 'x', sets: [1] }], body: [{ date: 'd1', kg: 81 }], free: { d1: [{ ts: 1 }, { ts: 2 }] } };
  const M = TW.mergeState(A, B), N = TW.mergeState(B, A);
  ok(M.logs.length === 3 && M.logs.find(l => l.date === 'd1').sets.length === 3 && M.profile.name === 'A' && M.body[0].kg === 80 && M.free.d1.length === 2, 'unión de dos teléfonos sin perder registros');
  ok(N.logs.length === 3 && N.profile.name === 'A' && N.body[0].kg === 80, 'la unión no depende del orden');
}

// ---------- v35: estructura anatómica ----------
{
  const F = TW.CATALOG.filter(e => e.type === 'fuerza'), miss = F.filter(e => !TW.zonesOf(e)).map(e => e.id);
  ok(!miss.length, 'todo ejercicio de fuerza tiene zona anatómica ' + miss);
  ok(Object.keys(TW.ANAT).every(id => TW.CATALOG.some(e => e.id === id)), 'sin clasificaciones huérfanas');
  ok(F.every(e => { const z = TW.zonesOf(e); return z.main.concat(z.sec).every(k => TW.ZONES[k]) && z.main.every(k => e.muscles.includes(TW.ZONES[k][1])); }), 'zonas válidas y coherentes con su grupo');
  const sin = Object.keys(TW.ZONES).filter(k => k !== 'psoas' && k !== 'transverso' && !F.some(e => TW.zonesOf(e).main[0] === k)); ok(!sin.length, 'cada zona tiene al menos un ejercicio propio ' + sin);
  ok(Object.values(TW.ZONES).every(z => TW.MUSCLES[z[1]] && z[4].every(r => TW.REFS[r])), 'cada zona cita su fuente');
  ok(TW.exBase({ custom: [] }, 'dominadas_supinas').muscles[0] === 'espalda' && TW.exBase({ custom: [] }, 'pullover_mancuerna').muscles[0] === 'pecho', 'correcciones: dominada supina → espalda, pullover → pecho');
}

console.log(fails ? '\n' + fails + ' fallos' : '\nTodas las pruebas pasaron');
process.exit(fails ? 1 : 0);
