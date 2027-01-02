/* Interfaz: pantallas, registro de series, asistente de configuración y ajustes. */
(function () {
  'use strict';
  var TW = window.TW;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var view = $('#view');
  var S = null, W = null, selDay = null, progSel = null, restIv = null, toastTo = null, sheetCtx = null;
  var _unused = null;
  var quoteIdx = null;
  var run = null;
  function bsvg(m, size, heat) { return TW.bodySVG(m, size, (S && S.profile && S.profile.sex) || 'm', heat); }
  function muscleNames(e) { return (e.muscles || []).map(function (m) { return TW.MUSCLES[m]; }).join(' · '); }
  var BLOCKS = [
    { id: 'main', name: 'Fuerza principal', hint: 'Empieza aquí: lo más exigente, con la mente fresca' },
    { id: 'acc', name: 'Accesorios y core', hint: 'Músculos más pequeños y abdomen' },
    { id: 'cardio', name: 'Cardio suave', hint: 'Bajo impacto' },
    { id: 'cool', name: 'Flexibilidad', hint: 'Vuelta a la calma' }
  ];
  function blockOf(e) {
    if (e.type === 'flex') return 'cool';
    if (e.type === 'cardio') return 'cardio';
    return ['sentadilla', 'bisagra', 'empuje', 'tiron', 'zancada'].indexOf(e.pattern) >= 0 ? 'main' : 'acc';
  }
  function orderedExs(exs) {
    var out = [];
    BLOCKS.forEach(function (b) {
      out = out.concat(exs.filter(function (e) { return blockOf(e) === b.id; }).sort(function (x, y) {
        return (y.diff || 1) - (x.diff || 1) || ((y.equip || []).length ? 1 : 0) - ((x.equip || []).length ? 1 : 0);
      }));
    });
    return out;
  }
  function exSub(e) {
    if (e.type === 'cardio') return (e.minutes || 10) + ' min';
    if (e.type === 'flex') return estMin(e) + ' min';
    if (e.ladder) { var t = TW.target(S, e); return e.sets + ' × ' + t.target + (t.unit === 'seg' ? ' s' : ''); }
    return e.sets + ' × ' + (e.range ? e.range[0] + '–' + e.range[1] : '');
  }
  function estMin(e) { return TW.estMin(e); }
  function levelName() { return ['', 'Principiante', 'Intermedio', 'Avanzado'][TW.level(S)]; }
  /* ---------- figuras 3D en pantalla ----------
     <canvas class="f3" data-k="ex|mus|body|pose" ...> se monta solo; las fijas se dibujan al entrar en pantalla y las animadas en bucle. */
  var F3 = { still: {}, q: [], live: [], raf: 0, t0: 0, io: null };
  function sexOf() { return S && S.profile && S.profile.sex === 'f' ? 'f' : 'm'; }
  function kgt(v) { return String(v).replace('.', ','); }
  function f3(o, cls) {
    return '<canvas class="f3 ' + (cls || '') + '"' + Object.keys(o).map(function (k) { return o[k] == null ? '' : ' data-' + k + '="' + esc(String(o[k])) + '"'; }).join('') + ' aria-hidden="true"></canvas>';
  }
  function lensOf(e, pos) { var mo = TW.motion3(e, { pos: pos || 0 }); return paintOf(e, mo)[0][0]; }
  function exFig(e, cls, anim, extra) { return f3(Object.assign({ k: 'ex', ex: e.id, anim: anim ? 1 : null }, extra || {}), cls); }
  function f3Draw(c, t) {
    var d = c.dataset, sx = sexOf(), yaw = c._yaw;
    if (d.k === 'mus') return TW.drawMuscle(c, d.m, { sex: sx, dy: yaw || 0, sty: 1 });
    if (d.k === 'body') return TW.drawBody(c, { sex: sx, yaw: (Number(d.yaw) || 0) + (yaw || 0), sty: d.heat || d.m ? 1 : 0, heat: d.heat ? JSON.parse(d.heat) : null, main: d.m ? d.m.split(',') : [], sec: d.s ? d.s.split(',') : [], fat: Number(d.fat) || 0, noShadow: d.ns });
    if (d.k === 'pose') { var m = TW.M3[d.mo]; return m && TW.drawPose(c, d.mo, { sex: sx, t: t, dy: yaw || 0, sty: 1, near: /\b(mf|nx)\b/.test(c.className), main: d.m ? d.m.split(',') : moMus(d.mo), gear: {} }); }
    var e = TW.getEx(S, d.ex); if (!e) return false;
    var mo = TW.motion3(e, { step: e.ladder ? TW.progOf(S, e).step : null, pos: Number(d.pos) || 0 });
    if (!mo) return TW.drawMuscle(c, (e.muscles || [])[0] || 'cuerpo_completo', { sex: sx, dy: yaw || 0, sty: 1 });
    c._m = TW.M3[mo];
    var mm = paintOf(e, mo); return TW.drawPose(c, mo, { sex: sx, t: t, dy: yaw || 0, sty: 1, near: e.muscles[0] !== 'cuerpo_completo' && /\b(th|np|nx)\b/.test(c.className), main: mm[0], sec: mm[1], gear: TW.gearOf(e) });
  }
  /* Qué se pinta: [principal, apoyo]. Los de cuerpo completo y cardio iluminan los grupos que de verdad cargan. */
  var MOM = { march: 'cuadriceps', walk: 'cuadriceps', arm_circles: 'hombros', hip_circles: 'gluteos', bridge: 'gluteos', s_forward: 'isquiotibiales', s_standfold: 'isquiotibiales', s_heel: 'isquiotibiales', s_hipflexor: 'psoas', s_butterfly: 'aductores', s_fig4: 'gluteos', s_pigeon: 'gluteos', s_doorway: 'pecho', s_latwall: 'dorsal', s_wallangel: 'hombros', s_catcow: 'espalda', s_child: 'espalda', s_twist: 'espalda', s_calfwall: 'gemelos', s_calfstep: 'pantorrillas', s_frog: 'aductores', s_quad: 'cuadriceps', s_couch: 'psoas', s_hang: 'espalda', s_side: 'espalda', s_triceps: 'triceps', s_cross: 'hombros', s_ankle: 'soleo', s_deepsquat: 'pantorrillas', s_openbook: 'espalda', s_thread: 'espalda', s_neckside: 'trap_sup', s_neckfwd: 'trap_sup' };
  function moMus(mo) { return MOM[mo] ? [MOM[mo]] : []; }
  function paintOf(e, mo) {
    var zz = TW.zonesOf(e); if (zz) return [zz.main, zz.sec];
    var m = (e.muscles || []).filter(function (x) { return x !== 'movilidad'; }), f = m[0]; if (e.type === 'flex') return [moMus(mo).length ? moMus(mo) : m.slice(0, 1), []];
    if (f === 'cuerpo_completo') { var r = m.filter(function (x) { return x !== f && x !== 'cardio'; }); return [r.length ? r : ['cuadriceps', 'gluteos', 'pecho', 'hombros', 'abdomen'], []]; }
    if (f === 'cardio') return [['cuadriceps', 'pantorrillas'].concat(m.indexOf('hombros') > 0 ? ['hombros'] : []), ['gluteos', 'isquiotibiales']];
    return [[f], m.slice(1)];
  }
  function f3Fallback(c) {
    var d = c.dataset, e = d.ex && TW.getEx(S, d.ex), w = document.createElement('div'); w.className = 'f3fb ' + c.className.replace('f3', '');
    w.innerHTML = e ? (TW.animSVG(e) || bsvg(e.muscles, 'big')) : bsvg(d.m ? d.m.split(',') : [], 'big', d.heat ? JSON.parse(d.heat) : null); c.replaceWith(w);
  }
  function f3Size(c) { var r = c.getBoundingClientRect(), k = Math.min(2, window.devicePixelRatio || 1); if (r.width < 4) return false; var w = Math.round(r.width * k), h = Math.round(r.height * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return true; }
  function f3Mount() {
    if (!S) return;
    document.querySelectorAll('canvas.f3:not([data-on])').forEach(function (c) {
      c.dataset.on = 1; if (!TW.fig3d.ok()) { f3Fallback(c); return; }
      if (c.dataset.anim || c.dataset.spin) { F3.live.push(c); c._t = performance.now(); f3Drag(c); if (!F3.raf) F3.raf = requestAnimationFrame(f3Loop); }
      else { if (!F3.io) F3.io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { F3.io.unobserve(x.target); F3.q.push(x.target); if (!F3.qr) F3.qr = requestAnimationFrame(f3Queue); } }); }, { rootMargin: '250px' }); F3.io.observe(c); }
    });
  }
  function f3Key(c) { var d = c.dataset, e = d.ex && TW.getEx(S, d.ex); return [d.k, d.ex, d.m, d.s, d.heat, d.yaw, d.mo, d.pos, d.fat, d.ns, c.width, c.height, sexOf(), e && e.ladder ? TW.progOf(S, e).step : ''].join('|'); }
  function f3Queue() {
    F3.qr = 0; var n = 0;
    while (F3.q.length && n < 3) {
      var c = F3.q.shift(); if (!document.contains(c) || !f3Size(c)) continue; var k = f3Key(c), b = F3.still[k];
      if (b) { c.getContext('2d').drawImage(b, 0, 0); continue; }
      if (f3Draw(c, null)) { var cp = document.createElement('canvas'); cp.width = c.width; cp.height = c.height; cp.getContext('2d').drawImage(c, 0, 0); var ks = Object.keys(F3.still); if (ks.length > 90) delete F3.still[ks[0]]; F3.still[k] = cp; } else f3Fallback(c);
      n++;
    }
    if (F3.q.length) F3.qr = requestAnimationFrame(f3Queue);
  }
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function f3Loop(now) {
    F3.live = F3.live.filter(function (c) { return document.contains(c); }); if (!F3.live.length) { F3.raf = 0; return; }
    F3.raf = requestAnimationFrame(f3Loop); if (document.hidden || now - F3.t0 < 30) return; F3.t0 = now;
    F3.live.forEach(function (c) {
      var r = c.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !f3Size(c)) return;
      if (c.dataset.spin && !c._pause && !reduceMotion && !(c._hold > now)) c._yaw = (c._yaw || 0) + .35;
      var t = null; if (c.dataset.anim) { var m = c._m || (c.dataset.k === 'pose' && TW.M3[c.dataset.mo]); if (!c._pause) c._s = (c._s || 0) + Math.min(.1, (now - c._t) / 1000); c._t = now; if (m) { var ck = TW.poseClock(m, c._s); t = ck.t; f3Phase(c, m, ck); } if (reduceMotion && !c._touch) t = null; }
      else if (c._drawn && c._yaw === c._ly) return;
      c._ly = c._yaw; c._drawn = 1; f3Draw(c, t);
    });
  }
  function f3Phase(c, m, ck) { var p = c.parentNode && c.parentNode.querySelector('.f3ph'); if (!p) return; var tx = m.cyc ? 'Ritmo constante' : m.st ? (ck.i ? 'Exhala' : 'Inhala') : m.w[ck.i]; if (p.textContent !== tx) p.textContent = tx; }
  function f3Drag(c) {
    var x0 = null, y0;
    c.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; c._mv = 0; c._hold = performance.now() + 4000; c.setPointerCapture && c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', function (e) { if (x0 == null) return; var dx = e.clientX - x0; c._mv += Math.abs(dx); c._yaw = (c._yaw || 0) - dx * .6; x0 = e.clientX; c._touch = 1; c._hold = performance.now() + 4000; });
    ['pointerup', 'pointercancel'].forEach(function (n) { c.addEventListener(n, function () { if (x0 != null && c._mv < 6 && c.dataset.anim) { c._pause = !c._pause; c.parentNode.classList.toggle('paused', c._pause); } x0 = null; }); });
  }
  new MutationObserver(function () { f3Mount(); }).observe(document.body, { childList: true, subtree: true });
  /* Visor grande de un movimiento: arrastrar gira, tocar pausa. */
  function viewer(inner, cls, mus) { return '<div class="v3 ' + (cls || '') + '">' + inner + (mus && mus !== 'cuerpo_completo' && TW.fig3d.ok() ? '<div class="lens">' + f3({ k: 'mus', m: mus }, 'ln') + '<b>' + TW.zoneName(mus) + '</b></div>' : '') + '<span class="f3ph"></span><span class="v3h">Arrastra para girar · toca para pausar</span></div>'; }
  function legend(e) { var z = TW.zonesOf(e), nz = function (l) { return l.map(TW.zoneName).join(', '); }; if (z) return '<p class="leg3"><span><i class="a"></i>' + nz(z.main) + '</span>' + (z.sec.length ? '<span><i class="b"></i>' + nz(z.sec) + '</span>' : '') + '</p>'; var m = (e.muscles || []).filter(function (x) { return x !== 'cardio' && x !== 'movilidad'; }); if (!m.length) return ''; if (m[0] === 'cuerpo_completo') return '<p class="leg3"><span><i class="a"></i>' + m.map(function (x) { return TW.MUSCLES[x]; }).join(' · ') + '</span></p>'; return '<p class="leg3"><span><i class="a"></i>' + TW.MUSCLES[m[0]] + '</span>' + (m.length > 1 ? '<span><i class="b"></i>' + m.slice(1).map(function (x) { return TW.MUSCLES[x]; }).join(', ') + '</span>' : '') + '</p>'; }
  function cuesOf(e) {
    var mo = TW.MOTION_OF && TW.MOTION_OF[e.id], c = mo && TW.CUES[mo[0]]; if (c) return c;
    return TW.exHow(e).split(/(?<=[.;])\s+/).map(function (s) { s = s.replace(/;$/, '.'); return s.charAt(0).toUpperCase() + s.slice(1); }).filter(Boolean);
  }

  /* ---------- SESIÓN GUIADA ---------- */
  var plIv = null, wake = null;
  function checkin() { return (S.checkin || {})[today()] || null; }
  function dayItems(i) { var exs = TW.dayInfo(S, S.week[i]).exs; return i === todayIdx() ? TW.adapt(S, exs, checkin()) : exs.map(function (e) { return { e: e, sets: e.sets }; }); }
  function doneSets(e) { var L = getLog(today(), e.id); if (!L) return 0; if (e.type === 'fuerza') return (L.sets || []).filter(Boolean).length; return e.type === 'cardio' ? (L.cardio ? 1 : 0) : (L.flexDone ? 1 : 0); }
  function startSession(kind, items) {
    var steps = kind === 'mob' ? TW.mobility(S) : items ? TW.buildSession(S, items, doneSets) : TW.buildSession(S, dayItems(todayIdx()), doneSets);
    if (!steps.length) { toast('No hay ejercicios pendientes para hoy'); return; }
    S.sess = S.sess || {}; var k = today(); if (kind !== 'mob') { if (!S.sess[k]) S.sess[k] = { s: Date.now(), e: Date.now() }; else S.sess[k].fin = false; }
    run = { kind: kind || 'main', steps: steps, i: 0, ph: 'go', start: Date.now(), mob: 0, sets: 0, rate: null }; save(); beep(520, 60); enterStep(); lockScreen(true); renderRun();
  }
  function lockScreen(on) { try { if (on && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { wake = w; }, function () {}); else if (!on && wake) { wake.release(); wake = null; } } catch (e) {} }
  function stepNow() { return run.steps[run.i]; }
  function enterStep() {
    var s = stepNow(); run.ph = 'go'; run.end = null; run.left = null; if (!s) return;
    if (s.k === 'set') {
      var e = TW.getEx(S, s.ex), L = getLog(today(), e.id), prev = L && (L.sets || []).filter(Boolean).slice(-1)[0], sg = TW.suggest(S, e, today());
      run.reps = prev && !isTimed(e) ? prev.reps : (sg.reps != null ? sg.reps : e.range[0]); run.load = prev ? prev.load : sg.load; run.sg = sg;
    }
  }
  function timedStep(s) { return s && (s.k !== 'set' || isTimed(TW.getEx(S, s.ex))); }
  function stepSec(s) { return s.k === 'set' ? run.reps : s.sec; }
  function clearPl() { clearInterval(plIv); plIv = null; }
  function goTimer(sec) { run.end = Date.now() + sec * 1000; run.tot = sec; run.left = null; plHalf = 0; clearPl(); plIv = setInterval(plTick, 200); plTick(); }
  var plBeep = -1, plHalf = 0;
  /* voz opcional: avisa sin mirar la pantalla */
  function speak(t) { try { if (!S.settings.voice || !window.speechSynthesis) return; var u = new SpeechSynthesisUtterance(t); u.lang = 'es-MX'; u.rate = 1.05; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (err) {} }
  function sided(s) { return s && s.k !== 'warm' && s.k !== 'cardio' && (s.k === 'set' ? /lateral|1pierna|una_pierna/.test(s.ex) : /pierna|zancada|pared|figura|talón|cruzado|tríceps|libro/i.test(s.name || '')); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && run && run.ph !== 'end') { lockScreen(true); if (run.end) plTick(); } });
  function plTick() {
    if (!run || !run.end) { clearPl(); return; } var l = Math.max(0, Math.ceil((run.end - Date.now()) / 1000)), el = $('#plT'), rg = $('#plR');
    if (el) el.textContent = TW.fmt(l); if (rg) rg.style.setProperty('--p', String(1 - (run.end - Date.now()) / 1000 / run.tot));
    if (run.pre) { if (l > 0 && plBeep !== l) { plBeep = l; beep(520, 70); } if (l <= 0) { run.pre = false; plBeep = -1; beep(880, 300); if (navigator.vibrate) navigator.vibrate(120); goTimer(stepSec(stepNow())); renderRun(); } return; }
    if (run.ph === 'go' && !plHalf && run.tot >= 20 && run.tot >= stepSec(stepNow()) - 1 && sided(stepNow()) && run.end - Date.now() <= run.tot * 500) { plHalf = 1; beep(740, 180); if (navigator.vibrate) navigator.vibrate([80, 60, 80]); toast('Cambia de lado'); speak('Cambia de lado'); }
    if (l > 0 && l <= 3 && plBeep !== l) { plBeep = l; beep(660, 110); } if (l > 3) plBeep = -1;
    if (l <= 0) { clearPl(); beep(880, 420); if (navigator.vibrate) navigator.vibrate([180, 90, 180]); if (run.ph === 'rest') nextStep(); else doneStep(); }
  }
  function togglePl() { if (run.pre) { run.pre = false; run.end = null; clearPl(); renderRun(); return; } if (!run.end && !run.left && stepNow().k === 'set') { run.pre = true; plBeep = -1; goTimer(5); renderRun(); return; } if (run.end) { run.left = Math.max(1, (run.end - Date.now()) / 1000); run.end = null; clearPl(); } else { var s = stepNow(), sec = run.left || stepSec(s), t = run.tot; goTimer(sec); if (run.left == null && t && sec < t && run.wasLeft) run.tot = t; } renderRun(); }
  function doneStep() {
    var s = stepNow(); clearPl(); run.pre = false; run.end = null; run.left = null; if (!s) return;
    if (s.k === 'set') {
      var e = TW.getEx(S, s.ex), L = getLog(today(), e.id, true), n = s.idx; L.sets[n] = { reps: run.reps, load: run.load == null ? null : run.load, rpe: null };
      for (var i = 0; i < n; i++) if (L.sets[i] === undefined) L.sets[i] = null; if (L.clean == null || L.clean === false) L.clean = true; run.sets++;
      touchSession(); save(); run.rate = s.last ? e.id : null;
      if (run.i >= run.steps.length - 1) { nextStep(); return; }
      run.ph = 'rest'; run.i++; var ns = stepNow(), sec = ns.k === 'set' ? s.rest : 20, r = run.rate; run.restFor = r; goTimer(sec); renderRun(); speak('Descansa. Sigue ' + (ns.k === 'set' ? TW.getEx(S, ns.ex).name : ns.name || 'cardio')); return;
    }
    if (s.k === 'cardio') { var ec = TW.getEx(S, s.ex); var LC = getLog(today(), s.ex, true); LC.cardio = { km: 0, min: Math.max(1, Math.round((s.sec - (run.skipLeft || 0)) / 60)), rpe: null, hr: null, pace: '', zone: null }; touchSession(); }
    if (s.k === 'cool') { run.mob += s.sec; S.mob = S.mob || {}; S.mob[today()] = Math.round(((S.mob[today()] || 0) + s.sec / 60) * 10) / 10; if (s.flex && s.last) { var LF = getLog(today(), s.flex, true); LF.flexDone = true; LF.viaRun = true; } }
    save(); nextStep(true);
  }
  function nextStep(auto) {
    clearPl(); run.pre = false; if (run.ph !== 'rest') run.i++; run.rate = null; enterStep(); var sp = stepNow(); if (sp && run.i < run.steps.length) speak(sp.k === 'set' ? TW.getEx(S, sp.ex).name + (timedStep(sp) ? '' : ', ' + run.reps + ' repeticiones') : stepName(sp));
    if (run.i >= run.steps.length) { finishRun(); return; }
    renderRun(); if (auto && timedStep(stepNow()) && stepNow().k !== 'set') goTimer(stepSec(stepNow()));
  }
  function finishRun() { clearPl(); lockScreen(false); beep(880, 600); if (run.kind !== 'mob') evalDay(); run.ph = 'end'; run.i = run.steps.length; save(); renderRun(); }
  function evalDay() {
    run.msgs = []; S.logs.filter(function (l) { return l.date === today(); }).forEach(function (L) { var e = TW.getEx(S, L.ex); if (!e || e.type !== 'fuerza' || L.evaluated || !(L.sets || []).some(Boolean)) return; L.evaluated = true; var r = TW.evaluateLadder(S, e, L); if (r && r.advanced) run.msgs.push(e.name + ': pasas a ' + r.to); });
    var ss = (S.sess || {})[today()]; if (ss) { ss.e = Date.now(); ss.fin = true; }
  }
  function exitRun() { clearPl(); lockScreen(false); run = null; document.body.classList.remove('playing'); renderToday(); window.scrollTo(0, 0); }
  function leftMin() { return TW.stepsMin(run.steps.slice(run.i)); }
  function stepName(s) { return s.k === 'cardio' ? TW.getEx(S, s.ex).name : s.name; }
  function stepTitle(s) { return s.k === 'set' || s.k === 'cardio' ? TW.exName(TW.getEx(S, s.ex)) : s.name; }
  function stepFig(s, cls, anim) { return s.k === 'set' || s.k === 'cardio' ? exFig(TW.getEx(S, s.ex), cls, anim) : f3({ k: 'pose', mo: s.mo || 'stand', m: s.m || '', anim: anim ? 1 : null }, cls); }
  function renderRun() {
    document.body.classList.add('playing');
    var n = run.steps.length, s = stepNow(), bar = '<header class="plbar"><button class="plx" data-a="plExit" aria-label="Salir">✕</button><div class="segs">' + run.steps.map(function (x, k) { return '<i class="' + (k < run.i ? 'd' : k === run.i ? 'c' : '') + ' s-' + x.k + '"></i>'; }).join('') + '</div><span class="plleft">' + (run.ph === 'end' ? '' : '~' + leftMin() + ' min') + '</span></header>', b = '';
    if (run.ph === 'end') {
      var mins = Math.max(1, Math.round((Date.now() - run.start) / 60000)), g = TW.weekGoals(S, weekDates(0));
      b = '<div class="plend"><div class="okring">✓</div><h2 class="title">' + (run.kind === 'mob' ? 'Movilidad lista' : run.kind === 'free' ? 'Sesión libre lista' : 'Sesión completa') + '</h2><div class="stats3"><div><small>Tiempo</small><b>' + mins + '<i>min</i></b></div><div><small>' + (run.kind === 'mob' ? 'Posturas' : 'Series') + '</small><b>' + (run.kind === 'mob' ? n : run.sets) + '</b></div><div><small>Kcal</small><b>~' + dayKcal(today()) + '</b></div></div>' +
        (run.msgs && run.msgs.length ? '<p class="okmsg">↑ ' + run.msgs.map(esc).join('<br>↑ ') + '</p>' : '') + goalsHTML(g) + '<button class="wide" data-a="plClose">Listo</button></div>';
      view.innerHTML = '<section class="player end">' + bar + b + '</section>'; return;
    }
    if (run.ph === 'rest') {
      var pr = run.restFor && TW.getEx(S, run.restFor), feel = pr ? (getLog(today(), pr.id) || {}).feel : null, e2 = s.k === 'set' ? TW.getEx(S, s.ex) : null;
      b = '<div class="plrest"><div class="ringt" id="plR"><small>Descanso</small><b id="plT">00:00</b><div class="rbt"><button class="ghost sm" data-a="plSub" aria-label="Quitar 15 segundos">−15</button><button class="ghost sm" data-a="plAdd" aria-label="Añadir 15 segundos">+15</button><button class="sm" data-a="plSkipRest">Seguir</button></div></div>' +
        (pr ? '<div class="feel"><p>¿Cómo sentiste <b>' + esc(TW.exName(pr)) + '</b>?</p><div class="seg3">' + [[1, 'Fácil', 'Podía 4 o más'], [2, 'Justo', 'Podía 1–3 más'], [3, 'Muy duro', 'Sin reserva']].map(function (f) { return '<button class="' + (feel === f[0] ? 'on' : '') + '" data-a="plFeel" data-v="' + f[0] + '"><b>' + f[1] + '</b><small>' + f[2] + '</small></button>'; }).join('') + '</div></div>' : '') +
        '<div class="nextc">' + stepFig(s, 'nx') + '<div><small>Sigue</small><b>' + esc(stepTitle(s)) + '</b><span>' + (e2 ? 'Serie ' + (s.idx + 1) + ' de ' + s.of + ' · ' + run.reps + (isTimed(e2) ? ' s' : ' reps') + (run.load != null ? ' · ' + kgt(run.load) + ' kg' : '') : s.sec >= 60 ? Math.round(s.sec / 60) + ' min' : s.sec + ' s') + '</span></div></div></div>';
      view.innerHTML = '<section class="player">' + bar + b + '</section>'; plTick(); return;
    }
    var timed = timedStep(s), going = !!run.end, sec = run.left ? Math.ceil(run.left) : stepSec(s);
    var kind = s.k === 'warm' ? 'Calentamiento' : s.k === 'cool' ? 'Movilidad' : s.k === 'cardio' ? 'Cardio' : 'Bloque ' + s.block + (s.pair ? ' · alterna' : '');
    if (s.k === 'set') {
      var e = TW.getEx(S, s.ex), loads = TW.loadsFor(S, e), tg = e.ladder ? TW.target(S, e) : null, ph = TW.curPhase(S), it = dayItems(todayIdx()).filter(function (x) { return x.e.id === e.id; })[0];
      b = viewer(exFig(e, 'big3', true), '', lensOf(e)) + '<div class="plinfo"><p class="plk"><span>' + kind + '</span><span>Serie <b>' + (s.idx + 1) + '</b> de ' + s.of + '</span></p><h2>' + esc(TW.exName(e)) + '</h2><p class="ples">' + esc(tg ? tg.name : e.name) + (it && it.from ? ' · en lugar de ' + esc(it.from.name) : '') + '</p>' + legend(e) +
        '<div class="pltg' + (loads.length ? ' two' : '') + '">' + (timed ? '<div class="ctl"><button data-a="plRep" data-d="-5" aria-label="Menos">−</button><div class="cv' + (going ? ' run' : '') + '"><b id="plT">' + TW.fmt(sec) + '</b><small>' + (run.pre ? 'prepárate' : 'segundos') + '</small></div><button data-a="plRep" data-d="5" aria-label="Más">+</button></div>'
          : '<div class="ctl"><button data-a="plRep" data-d="-1" aria-label="Menos repeticiones">−</button><div class="cv"><b>' + run.reps + '</b><small>reps</small></div><button data-a="plRep" data-d="1" aria-label="Más repeticiones">+</button></div>') +
        (loads.length && e.prog === 'carga' ? '<div class="ctl"><button data-a="plLoad" data-d="-1" aria-label="Menos peso">−</button><div class="cv"><b>' + (run.load == null ? '—' : String(run.load).replace('.', ',')) + '</b><small>kg</small></div><button data-a="plLoad" data-d="1" aria-label="Más peso">+</button></div>' : '') + '</div>' +
        '<p class="plhint">' + (run.sg && run.sg.upgrade && s.idx === 0 ? '<b>↑ Sube de carga hoy.</b> ' : run.sg && run.sg.down && s.idx === 0 ? '<b>Bajamos una carga</b> para cuidar la técnica. ' : '') + (e.ladder ? 'Objetivo ' + tg.target + (tg.unit === 'seg' ? ' s' : '') : 'Rango ' + e.range[0] + '–' + e.range[1]) + (timed ? ' · para si pierdes la forma' : ' · para cuando aún podrías hacer ' + ((ph && ph.rir) || 2) + ' más') + '</p>' +
        (timed && run.left ? '<button class="wide ghost" data-a="plCut">Guardar ' + Math.max(1, Math.round(stepSec(s) - run.left)) + ' s y seguir</button>' : '') + '<details class="tech"><summary>Técnica</summary><ol>' + cuesOf(e).map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ol></details></div>';
    } else {
      var ec = s.k === 'cardio' ? TW.getEx(S, s.ex) : null;
      b = viewer(stepFig(s, 'big3', true), '', ec ? lensOf(ec) : s.m || moMus(s.mo)[0]) + '<div class="plinfo"><p class="plk"><span>' + kind + '</span><span>' + (run.i + 1) + ' de ' + n + '</span></p><h2 class="esn">' + esc(stepTitle(s)) + '</h2><p class="ples">' + esc(s.tip || (ec ? TW.exHow(ec) : 'Tensión suave, sin dolor ni rebotes. Respira lento' + (/pierna|zancada|pared|figura|talón|cruzado|tríceps|libro/i.test(s.name) ? ' y cambia de lado a la mitad.' : '.'))) + '</p><div class="plclock"><b id="plT">' + TW.fmt(sec) + '</b></div></div>';
    }
    var main = timed ? '<button class="go" data-a="plToggle">' + (run.pre ? 'Cancelar' : going ? 'Pausar' : run.left ? 'Seguir' : 'Iniciar') + '</button>' : '<button class="go" data-a="plDone">Serie hecha</button>';
    view.innerHTML = '<section class="player">' + bar + b + '<footer class="plft"><button class="ghost" data-a="plPrev"' + (run.i ? '' : ' disabled') + ' aria-label="Anterior">‹</button>' + main + '<button class="ghost" data-a="plMenu" aria-label="Opciones">⋯</button></footer></section>';
    if (going) plTick();
  }
  function plMenuHTML() {
    var s = stepNow(), e = s && s.k === 'set' ? TW.getEx(S, s.ex) : null;
    openSheet('<h3>Opciones</h3><button class="wide ghost" data-a="plVoice">Voz guía: ' + (S.settings.voice ? 'sí' : 'no') + '</button><button class="wide ghost" data-a="plSkip">Saltar ' + (e ? 'esta serie' : 'este paso') + '</button>' + (e ? '<button class="wide ghost" data-a="plSwap">Cambiar este ejercicio</button><button class="wide ghost" data-a="plSkipEx">Quitar este ejercicio de hoy</button>' : '<button class="wide ghost" data-a="plSkipBlock">Saltar todo el ' + (s.k === 'warm' ? 'calentamiento' : 'bloque') + '</button>') + '<button class="wide ghost" data-a="plEnd">Terminar sesión aquí</button><button class="wide" data-a="closeSheet">Volver</button>');
  }
  function swapSheet(e, act) {
    var z = zonesNow(), subs = TW.substitutes(S, e).filter(function (x) { return !TW.painHit(z, x).length; }).sort(function (a, b) { return (b.muscles[0] === e.muscles[0]) - (a.muscles[0] === e.muscles[0]); }).slice(0, 12);
    openSheet('<h3>Cambiar ' + esc(TW.exName(e)) + '</h3><p class="meta">Mismo patrón de movimiento, con tu equipo' + (z.length ? ' y sin cargar: ' + z.map(function (k) { return TW.PAINS[k].toLowerCase(); }).join(', ') : '') + '.</p><div class="exl">' + (subs.map(function (x) { return '<button class="exr" data-a="' + act + '" data-ex="' + x.id + '" data-from="' + e.id + '">' + exFig(x, 'th') + exText(x) + '</button>'; }).join('') || '<p class="meta">No hay sustitutos con tu equipo actual.</p>') + '</div>');
  }
  function zonesNow() { var c = checkin(), z = ((S.profile && S.profile.pains) || []).slice(); if (c && c.e === 'dolor') (c.z || []).forEach(function (k) { if (z.indexOf(k) < 0) z.push(k); }); return z; }
  function exText(e, right) { return '<span class="ext"><b>' + esc(TW.exName(e)) + '</b><small>' + esc(TW.EX_EN[e.id] ? e.name : muscleNames(e)) + '</small><em>' + esc(TW.MUSCLES[e.muscles[0]] || '') + ' · ' + exSub(e) + '</em></span>' + (right || ''); }

  function muscleWeek() {
    var skip = ['cuerpo_completo', 'cardio', 'movilidad'], done = {}, plan = {};
    var add = function (map, e, sets) {
      var m = (e.muscles || []).filter(function (x) { return skip.indexOf(x) < 0; });
      m.forEach(function (g, k) { map[g] = (map[g] || 0) + sets * (k < (e.nm || 1) ? 1 : 0.5); });
    };
    var dates = weekDates(0);
    S.logs.forEach(function (l) {
      if (dates.indexOf(l.date) < 0 || !l.sets) return;
      var e = TW.getEx(S, l.ex); if (e && e.type === 'fuerza') add(done, e, l.sets.filter(Boolean).length);
    });
    S.week.forEach(function (d) { d.exs.forEach(function (id) { var e = TW.getEx(S, id); if (e && e.type === 'fuerza') add(plan, e, e.sets || 3); }); });
    return { done: done, plan: plan };
  }
  function addExPhoto(file, id) {
    if (!file) return;
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var m = Math.min(1, 640 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * m); c.height = Math.round(img.height * m);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      S.exPhotos = S.exPhotos || {}; S.exPhotos[id] = c.toDataURL('image/jpeg', 0.75);
      save(); openInfo(id);
    };
    img.src = url;
  }
  function quoteHTML() {
    var Q = TW.QUOTES; if (!Q || !Q.length) return '';
    var i;
    do { i = Math.floor(Math.random() * Q.length); } while (i === quoteIdx && Q.length > 1);
    quoteIdx = i;
    return '<article class="card quote"><p>“' + esc(Q[i][0]) + '”</p><small>— ' + esc(Q[i][1]) + '</small></article>';
  }
  function loadBlock(e) {
    var mode = TW.exMode(e), lvl = TW.level(S), L = TW.loadByLevel(S, e), out = '';
    if (mode.k === 'pc') {
      return '<p class="lbl">Carga</p><p><b>Peso corporal</b>: sin carga externa. Progresas con más repeticiones o con una variante más difícil.</p>';
    }
    if (mode.k === 'bd') {
      return '<p class="lbl">Resistencia</p><p>La <b>banda rosa</b> es más firme y la <b>turquesa</b> más ligera. Elige la que te deje completar todo el rango con técnica limpia y las últimas repeticiones exigentes; si no llegas, usa la más ligera o acorta el rango.</p>';
    }
    if (mode.k === 'mov') return '';
    if (L) {
      var names = ['Principiante', 'Intermedio', 'Avanzado'];
      out = '<p class="lbl">Carga sugerida · ' + L.unit + '</p><div class="lvgrid">' + L.vals.map(function (v, i) {
        var diff = v.got !== v.want ? '<small>(ideal ' + v.want + ')</small>' : '';
        return '<div class="lv' + (i + 1 === lvl ? ' on' : '') + '"><small>' + names[i] + '</small><b>' + v.got + '</b>' + diff + '</div>';
      }).join('') + '</div><p class="meta">Punto de partida, redondeado hacia abajo a las cargas que tienes' + (L.have ? '' : ' (activa tu equipo para ajustarlo)') +
        '. Sube cuando completes el tope de repeticiones en todas las series; si pierdes la técnica, baja una carga.</p>';
    } else if (mode.k === 'eq') {
      out = '<p class="lbl">Carga</p><p>Elige un peso con el que las últimas 2 repeticiones sean exigentes pero limpias.</p>';
    }
    return out;
  }
  /* ---- Selector "Añadir ejercicio": glassbox con sugerencias por zona urgente ---- */
  function myEquipHTML() {
    var keys = Object.keys(TW.EQUIPMENT);
    return '<div class="card"><h3>Mi equipo</h3><p class="meta">Toca un equipo para activarlo o desactivarlo.</p><div class="eqgrid">' +
      keys.map(function (k) {
        var x = S.equipment[k] || { on: false, loads: [] }, loadable = TW.LOADABLE.indexOf(k) >= 0;
        var lv = (x.loads && x.loads.length) ? x.loads : (TW.PRESET_LOADS[k] || []);
        var sub = loadable && lv.length ? (lv[0] === lv[lv.length - 1] ? lv[0] + ' kg' : lv[0] + '–' + lv[lv.length - 1] + ' kg') : '';
        return '<button class="eqtile' + (x.on ? ' on' : '') + '" data-a="toggleEq" data-k="' + k + '" aria-pressed="' + (x.on ? 'true' : 'false') + '">' +
          TW.equipIcon(k, 40) + '<span>' + esc(String(TW.EQUIPMENT[k]).split(' (')[0]) + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</button>';
      }).join('') + '</div>' + newEquipHTML() + '</div>';
  }

  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var today = function () { return TW.ymd(new Date()); };
  var todayIdx = function () { return TW.dowMon(new Date()); };

  function defaults() {
    return {
      profile: null, equipment: {}, assess: {}, status: {}, autoPaused: {}, exProg: {}, custom: [],
      week: [0, 1, 2, 3, 4, 5, 6].map(function () { return { exs: [] }; }), logs: [], body: [], tests: [], phases: [],
      settings: { volMax: 20, protein: [1.6, 2.2] }, focusAreas: [], analysis: null, photo: null, notice: false
    };
  }
  function load() {
    return TW.db.get('key').then(function (k) { SK = k || 'state'; return TW.db.get(SK); }).then(function (saved) { S = Object.assign(defaults(), saved || {}); regEquip(); migrate(); });
  }
  /* v33: fases alineadas al objetivo, mapa de hábitos y ajustes nuevos. No toca registros. */
  function migrate() {
    TW.ALT = !(S.settings && S.settings.alt === false); if (!S.profile) return; var ch = false;
    if (!S.profile.pains) { S.profile.pains = []; ch = true; }
    if (S.phases.length && !S.phases[0].v && S.phases.every(function (p) { return p.targets && 'bici' in p.targets; })) { S.phasesOld = S.phases; S.phases = TW.defaultPhases(S, S.phasesOld[0].start); ch = true; }
    if ((S.profile.minutes || 0) < TW.DAY_MIN) { S.profile.minutes = TW.DAY_MIN; ch = true; }
    if (ch) TW.db.set(SK, S);
  }
  var SK = 'state';   /* clave del espacio de datos activo: 'state' (teléfono) o 'state:uid' (cuenta) */
  function save() { S._at = Date.now(); TW.cloud.touch(); return TW.db.set(SK, S); }

  /* ---------- utilidades de UI ---------- */
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastTo); toastTo = setTimeout(function () { t.classList.add('hidden'); }, 2400);
  }
  function openSheet(html) { $('#sheetBody').innerHTML = html; $('#sheet').classList.remove('hidden'); }
  function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheet').classList.remove('glass'); }
  function collect(root) {
    var out = {};
    root.querySelectorAll('input[name],select[name],textarea[name],input[data-group]').forEach(function (el) {
      if (el.dataset.group) {
        out[el.dataset.group] = out[el.dataset.group] || [];
        if (el.checked) out[el.dataset.group].push(el.value);
        return;
      }
      if (el.type === 'checkbox') { out[el.name] = el.checked; return; }
      out[el.name] = el.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value;
    });
    return out;
  }
  function parseLoads(str) {
    var arr = String(str || '').split(',').map(function (x) { return Number(x.trim().replace(',', '.')); });
    return Array.from(new Set(arr.filter(function (x) { return isFinite(x) && x > 0; }))).sort(function (a, b) { return a - b; });
  }
  function touchSession() {
    var d = today(), n = Date.now();
    S.sess = S.sess || {};
    if (!S.sess[d]) S.sess[d] = { s: n - 60000, e: n }; else { S.sess[d].e = n; S.sess[d].fin = false; }
  }
  function clock(ts) { var d = new Date(ts); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function fmtMin(m) { return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60 ? (m % 60) + ' min' : '') : m + ' min'; }
  function dayMinutes(date) {
    var sess = (S.sess || {})[date], est = 0;
    S.logs.forEach(function (l) {
      if (l.date !== date) return;
      est += (l.sets || []).filter(Boolean).length * 1.5;
      if (l.cardio) est += l.cardio.min || 0;
      if (l.flexDone) est += 5;
    });
    var act = sess ? Math.round((sess.e - sess.s) / 60000) : 0;
    return Math.min(240, Math.round(Math.max(act, est)) + ((S.extraMin || {})[date] || 0) + extraMin(date));
  }

  /* ---------- calorías y actividad adicional (caminata, trote, correr) ---------- */
  function kgOn(date) {
    var list = (S.body || []).filter(function (b) { return b.date <= date && b.kg > 0; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    return list.length ? list[list.length - 1].kg : ((S.profile && S.profile.weight) || 70);
  }
  function dayKcal(date) {
    var kg = kgOn(date), k = 0, other = 0, setMin = 0;
    S.logs.forEach(function (l) {
      if (l.date !== date) return;
      var e = TW.getEx(S, l.ex);
      setMin += (l.sets || []).filter(Boolean).length * 1.5;
      if (l.cardio && l.cardio.min) {
        var met = TW.CARDIO_MET[l.ex] || (/camin/.test(l.ex) ? TW.actMet('caminata', l.cardio.km, l.cardio.min) : (e && /trot|corr/.test(l.ex) ? TW.actMet('trote', l.cardio.km, l.cardio.min) : 5.0));
        k += TW.kcal(met, kg, l.cardio.min); other += l.cardio.min;
      }
      if (l.flexDone) { k += TW.kcal(TW.MET_FLEX, kg, 5); other += 5; }
    });
    var ss = (S.sess || {})[date], sessMin = ss ? Math.round((ss.e - ss.s) / 60000) : 0;
    var str = Math.max(setMin, Math.min(sessMin - other, setMin * 2 + 10));
    k += TW.kcal(TW.MET_STRENGTH, kg, Math.max(0, str));
    k += TW.kcal(TW.MET_GENERIC, kg, (S.extraMin || {})[date] || 0);
    k += extraKcal(date);
    return Math.round(k);
  }
  var ACT_KMH = { caminata: 5, trote: 8, correr: 10 };
  function actKm(a) { return a.km > 0 ? a.km : !ACT_KMH[a.t] ? 0 : Math.round(ACT_KMH[a.t] * a.min / 60 * 10) / 10; }
  function weekKm(dates) {
    var k = 0;
    dates.forEach(function (d) {
      S.logs.forEach(function (l) { if (l.date === d && l.cardio) k += Number(l.cardio.km) || 0; });
      ((S.acts || {})[d] || []).forEach(function (a) { k += actKm(a); });
    });
    return Math.round(k * 10) / 10;
  }
  var actCtx = null;
  function renderActSheet() {
    var c = actCtx, kg = kgOn(today()), met = TW.actMet(c.t, c.km, c.min), kc = Math.round(TW.kcal(met, kg, c.min));
    openSheet('<h3>' + TW.ACT_TYPES[c.t] + '</h3>' + lateWarnHTML() +
      '<div class="chips">' + Object.keys(TW.ACT_TYPES).map(function (t) { return '<button class="chip' + (t === c.t ? ' on' : '') + '" data-a="actType" data-t="' + t + '">' + TW.ACT_TYPES[t] + '</button>'; }).join('') + '</div>' +
      '<p class="lbl">Tiempo (min)</p><div class="stepper"><button data-a="actStep" data-f="min" data-d="-5">−</button><output>' + c.min + '</output><button data-a="actStep" data-f="min" data-d="5">+</button></div>' +
      (TW.ACT_KM.indexOf(c.t) < 0 ? '' : '<p class="lbl">Distancia (km) · estimada si no la ingresas: ≈' + fmt1(Math.round(ACT_KMH[c.t] * c.min / 6) / 10) + ' km</p><div class="stepper"><button data-a="actStep" data-f="km" data-d="-0.5">−</button><output>' + (c.km ? fmt1(c.km) : '—') + '</output><button data-a="actStep" data-f="km" data-d="0.5">+</button></div>') +
      '<p class="meta">Gasto estimado: <b>~' + kc + ' kcal</b> (MET ' + met.toFixed(1) + ' con ' + fmt1(kg) + ' kg)' + (c.km > 0 ? ' · ' + fmt1(c.km / (c.min / 60)) + ' km/h' : '') + '. Estimación con error de ±20–30 %.</p>' +
      '<button class="wide" data-a="actGo">▶ Iniciar con cronómetro (' + c.min + ' min)</button><button class="ghost wide" data-a="actSave">Solo registrar (ya lo hice)</button>');
  }
  function recapHTML(info) {
    return '<h3>Resumen del día</h3><ul class="hist">' + orderedExs(info.exs).map(function (e) {
      var L = getLog(today(), e.id), t;
      if (e.type === 'cardio') t = L && L.cardio ? L.cardio.min + ' min' + (L.cardio.km ? ' · ' + L.cardio.km + ' km' : '') : '—';
      else if (e.type === 'fuerza') t = L ? L.sets.filter(Boolean).map(function (x) { return x.reps + (isTimed(e) ? 's' : '') + (x.load != null ? '×' + x.load + 'kg' : ''); }).join(' · ') || '—' : '—';
      else t = L && L.flexDone ? '✓' : '—';
      return '<li><span>' + esc(TW.exName(e)) + '</span><b>' + esc(t) + '</b></li>';
    }).join('') + '</ul><button class="wide ghost" data-a="closeSheet">Cerrar</button>';
  }
  function weekDates(offset) {
    var st = TW.addDays(TW.weekStart(new Date()), (offset || 0) * 7);
    return [0, 1, 2, 3, 4, 5, 6].map(function (i) { return TW.ymd(TW.addDays(st, i)); });
  }
  function getLog(date, exId, create) {
    var l = S.logs.find(function (x) { return x.date === date && x.ex === exId; });
    if (!l && create) { l = { date: date, ex: exId, sets: [], clean: false }; S.logs.push(l); }
    return l;
  }
  function regEquip() {
    (S.customEquip || []).forEach(function (c) { TW.EQUIPMENT[c.id] = c.name; });
  }
  function addEquip() {
    var inp = $('#newEquip'), name = inp ? inp.value.trim() : '';
    if (!name) { toast('Escribe el nombre del equipo'); return; }
    var id = 'x_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24);
    if (TW.EQUIPMENT[id]) { toast('Ese equipo ya existe'); return; }
    S.customEquip = (S.customEquip || []).concat([{ id: id, name: name }]);
    TW.EQUIPMENT[id] = name; S.equipment[id] = { on: true, loads: [] };
    save(); toast('Equipo agregado');
    if (W) renderWizard(); else renderSettings();
  }
  function newEquipHTML() {
    return '<div class="eqrow"><input id="newEquip" maxlength="40" placeholder="Equipo nuevo (ej: Banco, Barra de dominadas)" aria-label="Nombre del equipo nuevo"><button class="ghost" data-a="addEquip">Agregar</button></div>';
  }
  function activate(id) {
    if (TW.status(S, id) !== 'activo') S.status[id] = 'activo';
    var e = TW.getEx(S, id);
    if (e && e.ladder) TW.progOf(S, e);
  }

  /* ---------- FICHA DE EJERCICIO ---------- */
  function openInfo(id, pos) {
    var e = TW.getEx(S, id), mode = TW.exMode(e), mus = (e.muscles || []).filter(function (m) { return m !== 'cardio' && m !== 'movilidad'; }), ph = (S.exPhotos || {})[id], fav = (S.fav || {})[id], hid = TW.status(S, id) === 'descartado', hit = TW.painHit(zonesNow(), e); pos = pos || 0;
    var why = !TW.hasEquip(S, e) ? 'Te falta: ' + ((e.equip || []).filter(function (q) { return !(S.equipment[q] && S.equipment[q].on); }).map(eqName).join(', ') || 'desactivar bajo impacto en Ajustes') : '';
    var src = TW.refsFor(e).filter(function (x) { return x[1]; }).concat(TW.sourcesFor(e)).filter(function (x, i, L) { return L.findIndex(function (y) { return y[1] === x[1]; }) === i; }).map(function (x) { return '<li><a href="' + x[1] + '" target="_blank" rel="noopener">' + esc(x[0]) + '</a></li>'; }).join('');
    openSheet('<div class="shx"><button class="plx" data-a="closeSheet" aria-label="Cerrar">✕</button></div>' + viewer(exFig(e, 'big3', true, { pos: pos }), 'insheet', lensOf(e, pos)) +
      (e.positions ? '<div class="pchips ps">' + e.positions.map(function (p, i) { return '<button class="pchip' + (i === pos ? ' sel' : '') + '" data-a="infoPos" data-ex="' + id + '" data-i="' + i + '">' + esc(p.name) + ' · ' + p.sec + ' s</button>'; }).join('') + '</div>' : '') +
      '<h2 class="iname">' + esc(TW.exName(e)) + '</h2><p class="ples">' + esc(e.name) + '</p>' + legend(e) +
      '<div class="chips2"><span class="pill">' + exSub(e) + '</span><span class="pill">' + mode.t + '</span><span class="pill">' + ['', 'Básico', 'Intermedio', 'Avanzado'][e.diff || 1] + '</span>' + (e.equip || []).map(function (k) { return '<span class="pill">' + TW.equipIcon(k, 18) + ' ' + esc(eqName(k)) + '</span>'; }).join('') + '</div>' +
      (hit.length ? '<p class="alert">Puede cargar tu ' + hit.map(function (z) { return TW.PAINS[z].toLowerCase(); }).join(' y ') + '. Evítalo si hoy te molesta.</p>' : '') + (why ? '<p class="alert g">' + esc(why) + '</p>' : '') +
      doseHTML(e) + '<div class="grid2"><button data-a="dayPick" data-ex="' + id + '"' + (why ? ' disabled' : '') + '>Añadir a un día</button><button class="ghost' + (fav ? ' on' : '') + '" data-a="fav" data-ex="' + id + '">' + (fav ? '★ Favorito' : '☆ Favorito') + '</button></div>' +
      '<h3 class="sec2">Técnica</h3><ol class="steps">' + cuesOf(e).map(function (c) { return '<li><span>' + esc(c) + '</span></li>'; }).join('') + '</ol>' +
      musHTML(e, mus) +
      loadBlock(e) + (e.type === 'fuerza' ? histHTML(e) : '') +
      '<details class="more"><summary>Fuentes, foto propia y visibilidad</summary><ul class="plain">' + src + '</ul>' + (ph ? '<img class="preview" src="' + ph + '" alt="Mi foto del ejercicio"><button class="ghost" data-a="delExPhoto" data-ex="' + id + '">Quitar mi foto</button>' : '') +
      '<label class="field">Mi foto o imagen<input type="file" id="exPhoto" data-ex="' + id + '" accept="image/*"></label><button class="ghost wide" data-a="hideEx" data-ex="' + id + '">' + (hid ? 'Volver a mostrar en el catálogo' : 'No mostrar este ejercicio') + '</button></details>');
    var sb = $('#sheetBody'); if (sb) sb.scrollTop = 0;
  }
  function musHTML(e, mus) {
    if (!mus.length) return ''; var z = TW.zonesOf(e), p = z ? [z.main, z.sec] : [mus.slice(0, 1), mus.slice(1)];
    return '<h3 class="sec2">Músculos</h3><div class="mus2">' + f3({ k: 'body', yaw: 14, m: p[0].join(','), s: p[1].join(',') }, 'half') + f3({ k: 'body', yaw: 196, m: p[0].join(','), s: p[1].join(',') }, 'half') + '</div>' +
      (z ? '<ul class="anat">' + z.main.map(function (k) { var q = TW.ZONES[k]; return '<li><i class="a"></i><b>' + q[2] + '</b><small>' + q[3] + '</small></li>'; }).join('') + (z.sec.length ? '<li><i class="b"></i><small>Ayudan: ' + z.sec.map(function (k) { return TW.ZONES[k][2].toLowerCase(); }).join('; ') + '.</small></li>' : '') + '</ul>' : '');
  }
  function isMain(e, g) { var i = (e.muscles || []).indexOf(g); return i >= 0 && i < (e.nm || 1); }
  function doseHTML(e) {
    if (e.type !== 'fuerza') return ''; var t = isTimed(e), lad = !!e.ladder, row = function (k, l, v, d) { return '<div class="dz"><small>' + l + '</small><div><button class="ghost" data-a="dose" data-ex="' + e.id + '" data-k="' + k + '" data-d="-1" aria-label="Menos ' + l + '">−</button><b>' + v + '</b><button class="ghost" data-a="dose" data-ex="' + e.id + '" data-k="' + k + '" data-d="1" aria-label="Más ' + l + '">+</button></div></div>'; };
    return '<div class="dose' + (lad ? ' two' : '') + '" id="doseBox">' + row('sets', 'Series', e.sets) + (lad ? '' : row('range', t ? 'Segundos' : 'Repeticiones', e.range[0] + '–' + e.range[1])) + row('rest', 'Descanso', e.rest + ' s') + '</div>' + (S.dose && S.dose[e.id] ? '<button class="lnk" data-a="doseReset" data-ex="' + e.id + '">Volver a lo recomendado</button>' : '');
  }
  function eqName(k) { return String(TW.EQUIPMENT[k] || k).split(' (')[0].replace(/ \d+×\d+ cm/, ''); }
  function histHTML(e) {
    var l = S.logs.filter(function (x) { return x.ex === e.id && x.sets && x.sets.some(Boolean); }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 4); if (!l.length) return '';
    return '<h3 class="sec2">Tus últimas sesiones</h3><ul class="hist">' + l.map(function (x) { return '<li><span>' + niceDate(x.date) + '</span><b>' + x.sets.filter(Boolean).map(function (s) { return s.reps + (isTimed(e) ? ' s' : '') + (s.load ? '×' + s.load : ''); }).join(' · ') + '</b></li>'; }).join('') + '</ul>';
  }
  var MON = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function niceDate(s) { var d = TW.parseYmd(s); return TW.DOW[TW.dowMon(d)] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; }
  function dayPickSheet(id) {
    openSheet('<h3>¿Qué día?</h3><div class="daypick">' + S.week.map(function (d, i) { var has = d.exs.indexOf(id) >= 0, inf = TW.dayInfo(S, d); return '<button class="ghost" data-a="addToDay" data-ex="' + id + '" data-d="' + i + '"' + (has ? ' disabled' : '') + '><b>' + TW.DOW_FULL[i] + '</b><small>' + (has ? 'Ya está incluido' : inf.exs.length ? esc(inf.name) + ' · ' + TW.sessionMin(inf.exs) + ' min' : 'Día sin fuerza') + '</small></button>'; }).join('') + '</div><button class="wide ghost" data-a="info" data-ex="' + id + '">Volver</button>');
  }

  /* ---------- HOY ---------- */
  function goalsHTML(g) {
    var it = [['fuerza', 'Fuerza', ' días', '#FF7A1A'], ['cardio', 'Cardio', ' min', '#4DB2FF'], ['mov', 'Movilidad', ' min', '#7BD389']];
    return '<div class="goals">' + it.map(function (x) { var v = g[x[0]], p = Math.min(1, v.v / Math.max(1, v.t)); return '<div class="' + (v.v ? '' : 'z') + '" style="--c:' + x[3] + '"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27"/><circle class="v" cx="32" cy="32" r="27" stroke-dasharray="' + (169.6 * p).toFixed(1) + ' 170" transform="rotate(-90 32 32)"/></svg><b>' + v.v + '</b><small>de ' + v.t + x[2] + '</small><span>' + x[1] + '</span></div>'; }).join('') + '</div>';
  }
  function checkHTML() {
    var c = checkin(), wk = sleepWeekNow(), ln = lastNight(wk), o = [['bien', 'Bien'], ['cansado', 'Cansado'], ['dolor', 'Molestias']];
    return '<div class="chk"><p>¿Cómo estás hoy?' + (!c && ln && ln.grade === 'mal' ? ' <small>Dormiste poco: «Cansado» quita una serie por ejercicio.</small>' : '') + '</p><div class="seg3 s">' + o.map(function (x) { return '<button class="' + (c && c.e === x[0] ? 'on' : '') + '" data-a="chk" data-e="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (c && c.e === 'dolor' ? '<div class="pchips">' + Object.keys(TW.PAINS).map(function (z) { return '<button class="pchip' + ((c.z || []).indexOf(z) >= 0 ? ' sel' : '') + '" data-a="chkZ" data-z="' + z + '">' + TW.PAINS[z] + '</button>'; }).join('') + '</div><p class="meta">Cambio lo que carga esa zona. Si el dolor es agudo, hay hinchazón o no apoyas bien, no entrenes esa zona y consulta.</p>' : '') + '</div>';
  }
  function listHTML(items) {
    var n = 0; return TW.pairUp(items.filter(function (i) { return !i.drop; })).map(function (b, k) {
      return '<div class="blk3"><p>Bloque ' + (k + 1) + (b.length > 1 ? ' <small>alterna una serie de cada uno</small>' : '') + '</p>' + b.map(function (i) { n++; return rowHTML(i); }).join('') + '</div>';
    }).join('') + items.filter(function (i) { return !i.drop && i.e.type !== 'fuerza'; }).map(rowHTML).join('') +
      items.filter(function (i) { return i.drop; }).map(function (i) { return '<p class="meta">Hoy se omite <b>' + esc(i.e.name) + '</b> por tu molestia: no hay sustituto con tu equipo.</p>'; }).join('');
  }
  function rowHTML(i) {
    var e = i.e, d = doneSets(e), tot = e.type === 'fuerza' ? i.sets : 1, sg = e.type === 'fuerza' ? TW.suggest(S, e, today()) : null, full = d >= tot;
    return '<button class="exr' + (full ? ' done' : '') + '" data-a="info" data-ex="' + e.id + '">' + exFig(e, 'th') + '<span class="ext"><b>' + esc(TW.exName(e)) + '</b><small>' + esc(e.ladder ? TW.target(S, e).name : e.name) + '</small><em>' + (i.from ? '⇄ En lugar de ' + esc(i.from.name) : esc(TW.MUSCLES[e.muscles[0]])) + '</em></span><span class="exn">' + (full ? '✓' : (e.type === 'fuerza' ? i.sets + '×' + (sg.reps || e.range[0]) + (isTimed(e) ? ' s' : '') : exSub(e))) + (sg && sg.load != null && !full ? '<small>' + String(sg.load).replace('.', ',') + ' kg</small>' : d && !full ? '<small>' + d + '/' + tot + '</small>' : '') + '</span></button>';
  }
  function renderToday() {
    if (run) { renderRun(); return; } document.body.classList.remove('playing');
    var ti = todayIdx(), now = new Date(), info = TW.dayInfo(S, S.week[ti]), items = dayItems(ti), act = items.filter(function (i) { return !i.drop; }), g = TW.weekGoals(S, weekDates(0));
    var tot = act.reduce(function (a, i) { return a + (i.e.type === 'fuerza' ? i.sets : 1); }, 0), dn = act.reduce(function (a, i) { return a + Math.min(doneSets(i.e), i.e.type === 'fuerza' ? i.sets : 1); }, 0), full = tot > 0 && dn >= tot;
    var heat = {}; act.forEach(function (i) { (i.e.muscles || []).forEach(function (m, k) { heat[m] = Math.max(heat[m] || 0, k >= (i.e.nm || 1) ? .35 : 1); }); });
    var steps = act.length ? TW.buildSession(S, act, doneSets) : [], hj = JSON.stringify(heat), wm = TW.walkMin(S, weekDates(0), ti), mobd = ((S.mob || {})[today()] || 0) >= 4;
    var hero = act.length ? '<article class="hero3"><div class="h3t"><small>' + (full ? 'Completada' : dn ? 'En curso · ' + dn + ' de ' + tot + ' series' : 'Sesión de hoy') + '</small><h2>' + esc(info.name) + '</h2><p>' + (full ? fmtMin(dayMinutes(today())) + ' · ~' + dayKcal(today()) + ' kcal' : '~' + TW.stepsMin(steps) + ' min · ' + act.length + ' ejercicios') + '</p></div><div class="h3f">' + f3({ k: 'body', yaw: 18, heat: hj }, 'hf') + f3({ k: 'body', yaw: 200, heat: hj }, 'hf') + '</div>' +
      (full ? '<div class="grid2"><button class="ghost" data-a="recap">Ver resumen</button><button class="ghost" data-a="mobStart">Movilidad 6 min</button></div>' : checkHTML() + '<button class="go" data-a="startRun">' + (dn ? 'Continuar' : 'Empezar') + '</button>') + '</article>'
      : '<article class="hero3 libre"><div class="h3t"><small>Hoy</small><h2>Día sin fuerza</h2><p>El músculo se recupera; muévete suave.</p></div><div class="duo"><button data-a="walkGo" data-m="' + (wm || 20) + '">' + f3({ k: 'pose', mo: 'walk' }, 'dk') + '<b>Caminar ' + (wm || 20) + ' min</b><small>' + (wm ? 'Te faltan ' + Math.max(0, g.cardio.t - g.cardio.v) + ' min esta semana' : 'Meta semanal cumplida') + '</small></button><button data-a="mobStart">' + f3({ k: 'pose', mo: 's_hipflexor' }, 'dk') + '<b>' + (mobd ? '✓ ' : '') + 'Movilidad 6 min</b><small>8 posturas guiadas</small></button></div></article>';
    view.innerHTML = '<section class="page home">' + headHTML(ti, now) + pathHTML() + newPlanHTML() + hero +
      '<h3 class="sec2">Más para hoy</h3><div class="quick"><button data-a="freeNew">' + ico('plus') + '<b>Sesión libre</b><small>Elige y entrena</small></button><button data-a="actOpen" data-t="caminata">' + ico('run') + '<b>Actividad</b><small>Caminar, deporte</small></button><button data-a="pvOpen">' + ico('core') + '<b>Suelo pélvico</b><small>' + (pvDone() ? '✓ Hecho hoy' : Math.round(pvMin((S.pelvic || {}).lv || 0)) + ' min') + '</small></button><button data-a="qBody">' + ico('scale') + '<b>Peso</b><small>' + fmt1(TW.metric(S, 'peso')) + ' kg</small></button><button data-a="qSleep">' + ico('moon') + '<b>Sueño</b><small>' + sleepShort() + '</small></button><button data-a="goNut">' + ico('food') + '<b>Nutrición</b><small>' + nutShort() + '</small></button></div>' + doneTodayHTML() + sleepBannerHTML() +
      '<h3 class="sec2">Esta semana</h3>' + goalsHTML(g) + reviewHTML(g) + (act.length ? '<h3 class="sec2">Rutina de hoy <button class="lnk2" data-a="goPlan">Editar</button></h3>' + listHTML(items) : '') + quoteHTML() + '</section>';
  }
  var ICO = { plus: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.5v7M8.5 12h7"/>', run: '<circle cx="14.5" cy="4.8" r="1.8"/><path d="M6 12.5l3.2-3.8 4-.7 2.3 3.3 3 1M12.5 9l-1.6 5 3.3 2.6.6 4.4M10.6 14.6L8.4 18 5 18.6"/>', core: '<path d="M4.5 6c0 7 3 12 7.500 13.500C16.500 18 19.500 13 19.500 6"/><path d="M8 10.500c2 2.600 6 2.600 8 0M9.500 14.500c1.500 1.400 3.500 1.400 5 0"/>', scale: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.500 9.500a5 5 0 0 1 7 0L13 12h-2z"/>', moon: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>', food: '<path d="M7 3.500v6a2.500 2.500 0 0 0 5 0v-6M9.500 12v8.500M17 3.500c-2 1.500-2.500 4-2.500 6.500 0 1.500 1 2.500 2.500 2.500v8"/>' };
  function ico(k) { return '<svg class="qi" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">' + ICO[k] + '</svg>'; }
  /* Encabezado: quién eres y tus minutos de hoy */
  function headHTML(ti, now) {
    var nm = (S.profile.name || (TW.cloud.user && TW.cloud.user.name) || '').trim().split(' ')[0], h = now.getHours(), m = dayMinutes(today()), p = Math.min(1, m / TW.DAY_MIN);
    return '<div class="hh"><div><p>' + TW.DOW_FULL[ti] + ' ' + now.getDate() + ' de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][now.getMonth()] + '</p><h2>' + (h < 5 || h >= 19 ? 'Buenas noches' : h < 12 ? 'Buenos días' : 'Buenas tardes') + (nm ? ', ' + esc(nm) : '') + '</h2></div><div class="mday" role="img" aria-label="' + m + ' de ' + TW.DAY_MIN + ' minutos hoy"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27"/>' + (m ? '<circle class="v" cx="32" cy="32" r="27" stroke-dasharray="' + (169.6 * p).toFixed(1) + ' 170" transform="rotate(-90 32 32)"/>' : '') + '</svg><b>' + m + '</b><small>de ' + TW.DAY_MIN + ' min</small></div></div>';
  }
  function whenTxt(w) { var d = TW.addDays(new Date(), w * 7); return MON[d.getMonth()] + ' ' + d.getFullYear(); }
  function span2(g) { var a = whenTxt(g.w1), b = whenTxt(g.w2); return a === b ? a : a.slice(-4) === b.slice(-4) ? a.slice(0, 3) + '–' + b : a + ' – ' + b; }
  function pathHTML() {
    var g = TW.goalPlan(S), kg = g.k === 'peso', d = weekDates(0), mins = d.map(dayMinutes), ti = todayIdx(), f = TW.bodyPair(S).after;
    var when = g.done ? 'Meta alcanzada' : g.wr ? 'A tu ritmo actual: ' + whenTxt(g.wr) : 'Estimado: ' + span2(g);
    return '<button class="path" data-a="goalOpen"><span class="ptt"><small>' + esc(TW.GOALS[S.profile.goal] || 'Tu meta') + '</small><i>Ver plan ›</i></span><span class="pnums"><span><small>Hoy</small><b>' + fmt1(g.now) + '</b>' + (kg ? '<em>kg</em>' : '') + '</span><span class="parr" aria-hidden="true"></span><span><small>Meta</small><b class="g">' + fmt1(g.to) + '</b><em>' + (kg ? 'kg' : esc(g.unit)) + '</em></span></span><span class="pbar3"><u style="width:' + Math.max(2, g.pct) + '%"></u></span><span class="pwhen"><b>' + when + '</b><small>' + (g.done ? 'Toca para fijar la siguiente' : kg && f.fat.pct != null ? 'Grasa estimada ' + Math.round(f.fat.pct) + ' %' + (f.waist ? ' · cintura ' + fmt1(f.waist) + ' cm' : '') : 'Entrenando 20 min o más al día') + '</small></span><span class="pdots">' + d.map(function (x, i) { return '<i class="' + (mins[i] >= TW.DAY_MIN ? 'ok' : mins[i] ? 'mid' : '') + (i === ti ? ' now' : '') + '">' + TW.DOW[i].charAt(0) + '</i>'; }).join('') + '</span></button>';
  }
  function goalSheet() {
    var g = TW.goalPlan(S), p = S.profile, n = TW.nutrition(S), kg = g.k === 'peso', L = [];
    if (kg && !g.done) {
      L.push('Faltan <b>' + fmt1(Math.abs(g.now - g.to)) + ' kg</b>. A un ritmo realista son de <b>' + g.w1 + ' a ' + g.w2 + ' semanas</b> (' + span2(g) + ').');
      if (g.wr) L.push('Tus registros van a <b>' + fmt1(Math.abs(g.pace)) + ' kg por semana</b>: llegarías hacia <b>' + whenTxt(g.wr) + '</b>.' + (g.fastWarn ? ' Es un ritmo rápido: sube un poco las calorías para no perder músculo.' : ''));
      if (g.stall) L.push('Tu peso casi no se mueve en las últimas semanas. Lo que más lo cambia es la comida: revisa Nutrición antes de alargar las sesiones.');
      if (!g.wr && !g.stall) L.push('Con dos pesos separados por 14 días calculo la fecha con tu ritmo real.');
      if (g.down) L.push('20 min diarios protegen el músculo y mejoran la forma física, pero por sí solos bajan poco peso. La fecha supone también el rango de calorías de Nutrición.');
    } else if (!kg) { L.push(g.done ? 'Ya cumples esta meta. Sube el listón o fija un peso objetivo.' : 'Vas en <b>' + fmt1(g.now) + '</b> de ' + g.to + ' ' + esc(g.unit) + '. Con constancia, un cambio así suele tomar de 8 a 12 semanas.'); if (g.noKg) L.push('Escribe un peso objetivo para ver una fecha.'); } else L.push('Llegaste a tu meta. Mantén el peso unas semanas antes de fijar otra.');
    if (g.floor) L.push('Ajusté la meta a ' + g.floor + ' kg: por debajo, tu peso quedaría bajo el rango saludable para tu estatura.');
    openSheet('<h3>Tu meta</h3><div class="grid2"><label class="field">Objetivo<select id="gGoal">' + opt(TW.ALL_GOALS.map(function (x) { return [x, TW.GOALS[x]]; }), p.goal) + '</select></label><label class="field">Peso objetivo (kg)<input type="number" step="0.5" inputmode="decimal" id="gKg" value="' + (p.targetKg || '') + '"></label></div><button class="wide ghost" data-a="goalSave">Guardar meta</button>' + L.map(function (t) { return '<p>' + t + '</p>'; }).join('') +
      '<h3 class="sec2">Tu día mínimo</h3><ul class="plain"><li><b>20 min de movimiento.</b> Fuerza ' + p.days + ' días; caminata y movilidad los demás.</li>' + (n && !S.settings.noKcal ? '<li><b>' + n.p1 + '–' + n.p2 + ' g de proteína</b>, repartidos en 3 o 4 comidas.</li>' : '') + '<li><b>7 h o más de sueño</b>, a la misma hora.</li></ul><button class="wide" data-a="closeSheet">Listo</button>');
  }

  /* ---------- sesión libre por tipo ---------- */
  var fr = null;
  function freeSheet() {
    if (!fr.t) { openSheet('<h3>Sesión libre</h3><p class="meta">¿Qué quieres entrenar?</p>' + lateWarnHTML() + '<div class="ztiles t2">' + Object.keys(TW.FREE_TYPES).map(function (k) { var T = TW.FREE_TYPES[k], n = TW.freeList(S, k).length; return '<button class="ztile" data-a="frType" data-t="' + k + '">' + f3({ k: 'pose', mo: T[2], m: k === 'core' ? 'abdomen' : k === 'fuerza' ? 'cuadriceps' : k === 'cuerpo' ? 'cuadriceps,hombros,gluteos' : k === 'propios' ? 'biceps' : null }, 'mf') + '<span>' + T[0] + '</span><small>' + (k === 'propios' && !n ? 'Crea el primero' : n + ' ejercicios') + '</small></button>'; }).join('') + '</div><button class="wide ghost" data-a="frAct">Deporte u otra actividad</button><button class="wide ghost" data-a="freeOpen">Anotar algo que ya hice</button>'); return; }
    var l = TW.freeList(S, fr.t), z = zonesNow(); if (fr.t === 'fuerza' && fr.m) l = l.filter(function (e) { return isMain(e, fr.m); });
    var min = fr.sel.reduce(function (a, id) { return a + TW.estMin(TW.getEx(S, id)); }, 0), sb = $('#sheetBody'), y = fr.keep ? sb.scrollTop : 0;
    openSheet('<div class="zhead"><button class="lnk" data-a="frBack">‹ Tipos</button><h3>' + TW.FREE_TYPES[fr.t][0] + '</h3></div>' + (fr.t === 'fuerza' ? '<div class="pchips ps">' + ['pecho', 'espalda', 'hombros', 'biceps', 'triceps', 'antebrazos', 'cuadriceps', 'isquiotibiales', 'gluteos', 'aductores', 'pantorrillas'].map(function (m) { return '<button class="pchip' + (fr.m === m ? ' sel' : '') + '" data-a="frMus" data-m="' + m + '">' + TW.MUSCLES[m] + '</button>'; }).join('') + '</div>' : '') +
      '<div class="exl">' + (l.map(function (e) { var on = fr.sel.indexOf(e.id) >= 0; return '<button class="exr pickr' + (on ? ' on' : '') + '" data-a="frPick" data-ex="' + e.id + '" aria-pressed="' + on + '">' + exFig(e, 'th') + exText(e) + '<span class="ck">' + (on ? '✓' : TW.painHit(z, e).length ? '!' : '+') + '</span></button>'; }).join('') || '<p class="meta">Aún no hay ejercicios aquí con tu equipo.</p>') + '</div><button class="wide ghost" data-a="customNew">Crear ejercicio propio</button><div class="frbar"><button class="go" data-a="frGo"' + (fr.sel.length ? '' : ' disabled') + '>' + (fr.sel.length ? 'Empezar · ' + fr.sel.length + (fr.sel.length === 1 ? ' ejercicio' : ' ejercicios') + ' · ~' + (min + TW.WARM_MIN + 1) + ' min' : 'Elige al menos uno') + '</button></div>');
    sb.scrollTop = y; fr.keep = false;
  }

  /* ---------- suelo pélvico ---------- */
  var pv = null, pvIv = null;
  function pvS() { return S.pelvic = S.pelvic || { lv: 0, days: {}, ok: false }; }
  function pvDone() { return !!((S.pelvic || {}).days || {})[today()]; }
  function pvSheet() {
    var P = pvS(), f = sexOf() === 'f', L = TW.PELVIC[P.lv], n = Object.keys(P.days).length, wk = TW.pelvicWeek(S, weekDates(0));
    if (!P.ok) { openSheet('<h3>Suelo pélvico</h3><p>Son los músculos que sostienen vejiga e intestino e intervienen en la función sexual' + (f ? ', el embarazo y el parto' : ' y la erección') + '. Entrenarlos toma de 2 a 4 minutos.</p><p class="lbl">Antes de empezar, marca lo que te ocurra</p><div class="checks one">' + [['dolor', 'Dolor pélvico, genital o en las relaciones'], ['vaciar', 'Me cuesta empezar a orinar o vaciar la vejiga'], ['cirugia', 'Cirugía pélvica reciente o uso de sonda'], f ? ['emb', 'Embarazo o menos de 6 semanas del parto'] : ['prost', 'Tratamiento de próstata en curso'], ['sangre', 'Sangre en la orina o síntomas nuevos']].map(function (x) { return '<label class="check"><input type="checkbox" class="pvq" value="' + x[0] + '"> ' + x[1] + '</label>'; }).join('') + '</div><button class="wide" data-a="pvOk">Continuar</button><p class="meta">No guardo estas respuestas.</p>'); return; }
    openSheet('<h3>Suelo pélvico</h3>' + (P.soft ? '<p class="alert g">Por lo que marcaste, empieza solo con la respiración y consulta con un médico o fisioterapeuta de suelo pélvico antes de hacer contracciones: si el músculo ya está tenso, contraer más puede empeorarlo.</p>' : '<article class="card pvc"><small>Nivel ' + (P.lv + 1) + ' de 4 · ' + L.w + '</small><b>' + L.n + '</b><p class="meta">' + L.r + ' contracciones de ' + L.on + ' s con ' + L.off + ' s de pausa, y ' + L.q + ' rápidas. ' + L.pos + '.</p><button class="go" data-a="pvGo">Empezar · ' + Math.round(pvMin(P.lv)) + ' min</button></article>') +
      '<button class="wide ghost" data-a="pvRelax">Respiración para soltar · 2 min</button><p class="meta">Esta semana: ' + wk + (wk === 1 ? ' día' : ' días') + '. Lo útil es casi a diario durante 8 a 12 semanas.</p>' + (!P.soft && n >= (P.lv + 1) * 8 && P.lv < 3 ? '<button class="wide" data-a="pvUp">Pasar al nivel ' + (P.lv + 2) + '</button>' : '') + (P.lv > 0 && !P.soft ? '<button class="wide ghost" data-a="pvDown">Volver al nivel anterior</button>' : '') +
      '<details class="tech" ' + (n ? '' : 'open') + '><summary>Cómo encontrar el músculo</summary><ol><li>' + (f ? 'Imagina que cierras a la vez el ano y la vagina y los llevas hacia dentro y arriba.' : 'Imagina que evitas que salga un gas y, a la vez, elevas la base del pene hacia dentro.') + '</li><li>Glúteos, muslos y abdomen quedan sueltos. Pon una mano en el abdomen: no debe empujar hacia fuera.</li><li>Respira normal. Si aguantas el aire, baja la fuerza.</li><li>Suelta por completo entre repeticiones.</li><li>No practiques cortando la orina de forma habitual: puede afectar el vaciado de la vejiga.</li></ol></details>' +
      '<p class="meta">Para y consulta si aparece dolor o empeoran las molestias. Es entrenamiento, no tratamiento: con pérdidas de orina, problemas de erección o dolor persistentes, pide valoración.</p><button class="lnk" data-a="pvReset">Repetir las preguntas de seguridad</button>');
  }
  function pvMin(lv, r) { return TW.pelvicSteps(lv, r).reduce(function (a, x) { return a + x.s; }, 0) / 60; }
  function pvStart(relax) {
    closeSheet(); pv = { relax: relax, st: TW.pelvicSteps(pvS().lv, relax), i: 0, end: 0, start: Date.now() }; pv.end = Date.now() + pv.st[0].s * 1000; beep(520, 60); lockScreen(true); document.body.classList.add('playing');
    view.innerHTML = '<section class="player pvp"><header class="plbar"><button class="plx" data-a="pvQuit" aria-label="Salir">✕</button><span class="pvbar"><u id="pvB"></u></span><span class="plleft" id="pvL"></span></header><div class="orb" id="pvO"><i></i><b id="pvN"></b></div><h2 id="pvT" aria-live="polite"></h2><p class="ples" id="pvD"></p><p class="meta" id="pvC"></p><footer class="plft one"><button class="ghost go" data-a="pvPause" id="pvP">Pausar</button></footer></section>'; pvDraw(); clearInterval(pvIv); pvIv = setInterval(pvTick, 100);
  }
  function pvDraw() { var x = pv.st[pv.i], o = $('#pvO'); if (!o) return; o.className = 'orb ' + x.k; o.style.setProperty('--s', (x.k === 'in' || x.k === 'off' || x.s > 3 ? Math.min(x.s, 6) * .5 : .25) + 's'); $('#pvT').textContent = x.t; $('#pvD').textContent = x.d; $('#pvC').textContent = x.of ? x.n + ' de ' + x.of : ''; }
  function pvTick() {
    if (!pv || !$('#pvO')) { clearInterval(pvIv); return; } if (pv.left != null) return; var now = Date.now();
    while (now >= pv.end) { pv.i++; if (pv.i >= pv.st.length) { pvEnd(); return; } var x = pv.st[pv.i]; pv.end += x.s * 1000; if (pv.end < now - 2000) pv.end = now + x.s * 1000; beep(x.k === 'on' || x.k === 'in' ? 700 : 440, 90); if (navigator.vibrate && x.k === 'on') navigator.vibrate(60); if (x.s >= 3) speak(x.t); pvDraw(); }
    $('#pvN').textContent = Math.max(1, Math.ceil((pv.end - now) / 1000)); var tot = 0, dn = 0; pv.st.forEach(function (x, k) { tot += x.s; if (k < pv.i) dn += x.s; }); dn += pv.st[pv.i].s - (pv.end - now) / 1000; $('#pvB').style.width = dn / tot * 100 + '%'; $('#pvL').textContent = '~' + Math.max(1, Math.ceil((tot - dn) / 60)) + ' min';
  }
  function pvEnd() { clearInterval(pvIv); lockScreen(false); var P = pvS(), m = Math.max(1, Math.round((Date.now() - pv.start) / 60000)); P.days[today()] = (P.days[today()] || 0) + 1; S.mob = S.mob || {}; S.mob[today()] = Math.round(((S.mob[today()] || 0) + m) * 10) / 10; save(); beep(880, 500); pv = null; document.body.classList.remove('playing'); renderToday(); toast('Suelo pélvico: sesión lista'); }

  /* ---------- nutrición ---------- */
  function nutShort() { var n = TW.nutrition(S); return n && !S.settings.noKcal ? n.p1 + '–' + n.p2 + ' g prot.' : 'Guía diaria'; }
  function prNut() {
    var n = TW.nutrition(S), hide = S.settings.noKcal; if (!n) return '<article class="card"><p>Completa peso, estatura y edad en Ajustes para ver tu guía.</p></article>';
    return (hide ? '' : '<article class="card nut"><small>' + { bajar: 'Para bajar grasa sin perder músculo', subir: 'Para ganar músculo', mantener: 'Para mantener tu peso' }[n.k] + '</small><p class="nk"><b>' + n.lo + '–' + n.hi + '</b> kcal al día</p><div class="stats3"><div><small>Proteína</small><b>' + n.p1 + '–' + n.p2 + '<i>g</i></b></div><div><small>Por comida</small><b>~' + n.meal + '<i>g</i></b></div><div><small>Grasa mín.</small><b>' + n.fat + '<i>g</i></b></div></div><p class="meta">Tu gasto estimado es ' + n.tdee + ' kcal' + (n.adj ? '. La proteína usa un peso de referencia de ' + Math.round(n.ref) + ' kg, no tu peso total' : '') + '. Prueba 2 semanas y ajusta 100–150 kcal según tu peso real.</p></article>') +
      '<article class="card"><h3>Un plato que cumple</h3><ul class="plain"><li><b>Medio plato</b> de verduras o ensalada.</li><li><b>Un cuarto</b> de proteína: pollo, pescado, huevos, carne magra, lenteja o fréjol. Unos 150 g de pollo cocido aportan cerca de 45 g.</li><li><b>Un cuarto</b> de arroz, papa, verde, yuca o avena; un poco más el día de fuerza.</li><li><b>Agua</b> como bebida principal. Gaseosas, jugos y alcohol suman calorías sin quitar hambre.</li></ul></article>' +
      '<article class="card"><p class="meta">Es una estimación para adultos sanos, no una dieta. No uses estos números si estás embarazada o dando de lactar, tienes diabetes, enfermedad renal o hepática, o has tenido un trastorno alimentario: pide un plan a tu médico o nutricionista.</p><button class="wide ghost" data-a="nutHide">' + (hide ? 'Mostrar calorías y gramos' : 'Ocultar calorías y gramos') + '</button><button class="wide ghost" data-a="evOpen">Ver fundamentos</button></article>';
  }
  function evSheet() { openSheet('<h3>Fundamentos</h3><p class="meta">Los estudios detrás de lo que Titan te propone y sus límites.</p>' + TW.EVIDENCE.map(function (g) { return '<h3 class="sec2">' + g[0] + '</h3>' + g[1].map(function (x) { return '<div class="ev"><b>' + x[0] + '</b><p>' + x[1] + '</p><a href="' + x[3] + '" target="_blank" rel="noopener">' + x[2] + ' ↗</a></div>'; }).join(''); }).join('') + '<button class="wide" data-a="closeSheet">Cerrar</button>'); }

  /* ---------- cuenta ---------- */
  function acctHTML() {
    var C = TW.cloud, u = C.user; if (!C.on) return '<article class="card acct"><b>Tus datos están en este teléfono</b><p class="meta">Las cuentas con Google aún no están activadas. Mientras tanto, haz un respaldo cada semana.</p></article>';
    if (!u) return '<article class="card acct"><b>Guarda tu progreso</b><p class="meta">Entra con Google para tener tu historial en cualquier teléfono.</p><button class="wide gbtn" data-a="acIn">Continuar con Google</button></article>';
    return '<article class="card acct"><div class="acu">' + (u.pic ? '<img src="' + esc(u.pic) + '" alt="" referrerpolicy="no-referrer">' : '<span>' + esc((u.name || u.mail || '?').charAt(0)) + '</span>') + '<div><b>' + esc(u.name || '') + '</b><small>' + esc(u.mail || '') + '</small></div></div><p class="meta" id="acSt">' + acSt() + '</p><div class="grid2"><button class="ghost" data-a="acSync">Sincronizar</button><button class="ghost" data-a="acOut">Cerrar sesión</button></div><p class="meta">Las fotos se quedan solo en este teléfono.</p><button class="lnk dl" data-a="acDel">Eliminar mi cuenta y sus datos</button></article>';
  }
  function acSt() { var C = TW.cloud; return C.st === 'error' ? 'No se pudo guardar en la nube. Tus datos siguen en este teléfono.' : C.st === 'guardando' ? 'Guardando…' : C.st === 'pendiente' ? 'Cambios por subir' : C.at ? 'Guardado a las ' + clock(C.at) : 'Conectado'; }
  function acIn() { openSheet('<h3>Entrar con Google</h3><p>Se guardarán en Google Firebase, en servidores fuera de Ecuador: tu perfil, peso, medidas, sueño, molestias, suelo pélvico y entrenamientos. Las fotos no se suben.</p><p class="meta">Solo tu cuenta puede leerlos. Puedes borrarlos cuando quieras desde Ajustes.</p><label class="check"><input type="checkbox" id="acOk"> Acepto que se guarden mis datos de salud para sincronizar mi cuenta</label><p><a href="privacidad.html" target="_blank" rel="noopener">Política de privacidad</a></p><button class="wide gbtn" data-a="acGo">Continuar con Google</button><button class="wide ghost" data-a="closeSheet">Ahora no</button>'); }
  /* Cambia al espacio de datos de la cuenta (o al del teléfono si se cierra sesión). */
  function acSession(u) {
    var key = u ? 'state:' + u.uid : 'state'; if (key === SK) { if (u) TW.cloud.sync(); redraw(); return Promise.resolve(); }
    var prev = S, prevK = SK, leave = function (st) { SK = key; W = null; S = Object.assign(defaults(), st || {}); if (u && !S.consent) S.consent = { v: 1, at: today() }; regEquip(); migrate(); return TW.db.set('key', key).then(function () { return TW.db.set(key, S); }).then(function () { if (u) TW.cloud.sync(); closeSheet(); location.hash = S.profile ? '#hoy' : '#config'; route(); }); };
    if (!u) return TW.db.get('state').then(leave);
    return Promise.all([TW.db.get(key), TW.cloud.pull(u.uid)]).then(function (r) {
      var loc = r[0], rem = r[1], mark = rem ? TW.db.set('cloud:' + u.uid, { rev: rem.rev, at: rem.state._at || 0 }) : TW.db.set('cloud:' + u.uid, { rev: 0 }), own = rem ? (loc && loc.profile ? TW.mergeState(loc, rem.state) : rem.state) : loc, guest = prevK === 'state' && prev.profile;
      return mark.then(function () {
        if (!guest) return leave(own);
        return new Promise(function (ok) { acAsk = function (use) { acAsk = null; ok(leave(use ? (own && own.profile ? TW.mergeState(own, prev) : prev) : own).then(function () { return use ? TW.db.del('state') : null; })); }; openSheet('<h3>Este teléfono ya tiene datos</h3><p>Hay ' + prev.logs.length + ' registros de ejercicio guardados aquí. ¿Son tuyos?</p><button class="wide" data-a="acUse">Sí, pasarlos a mi cuenta</button><button class="wide ghost" data-a="acNo">No, entrar sin ellos</button>'); });
      });
    }).catch(function () { return TW.db.get(key).then(function (loc) { if (loc && loc.profile) return leave(loc); toast('No pude leer tu cuenta. Revisa tu conexión e inténtalo de nuevo.'); return TW.cloud.signOut(); }); });
  }
  var acAsk = null;
  function redraw() { var el = $('#acSt'); if (el) el.textContent = acSt(); else if ((location.hash || '').indexOf('ajustes') > 0 && !$('#sheet:not(.hidden)')) renderSettings(); }
  function sleepShort() { var l = lastNight(sleepWeekNow()); return l ? fmt1(Math.round(l.dur / 6) / 10) + ' h' : 'Sin registro'; }
  function doneTodayHTML() {
    var d = today(), act = xActive(), plan = dayItems(todayIdx()).map(function (i) { return i.e.id; }), l = extraItems(d).concat(S.logs.filter(function (x) { return x.date === d && plan.indexOf(x.ex) < 0 && ((x.sets || []).some(Boolean) || x.cardio || x.flexDone); }).map(function (x) { var e = TW.getEx(S, x.ex); return { k: 'l', i: x.ex, label: e ? TW.exName(e) : x.ex, det: x.cardio ? x.cardio.min + ' min' : x.flexDone ? '✓' : x.sets.filter(Boolean).length + ' series' }; })); if (!l.length && !act) return '';
    return '<article class="card"><p class="lbl">Además hoy</p>' + (act ? '<div class="xrun"><div><span class="lbl">En curso desde ' + clock(act.s) + '</span><b id="xClock">' + fmtClk(Date.now() - act.s) + '</b></div><button class="wide" data-a="xEnd">Finalizar adicional</button></div>' + (setTimeout(ensureXIv, 0), '') : '') + '<ul class="hist">' + l.map(function (x) { return '<li><span>' + esc(x.label) + '</span><span>' + x.det + '</span><button class="xdel" data-a="extraDel" data-k="' + x.k + '" data-i="' + x.i + '" aria-label="Quitar">✕</button></li>'; }).join('') + '</ul></article>';
  }
  function reviewHTML(g) {
    var p = S.profile, wk = TW.weekKey(today()); if (p.minCheck === wk || S.logs.length < 4) return ''; var m = p.minutes || 20, c = TW.cardioGoal(S), pg = TW.weekGoals(S, weekDates(-1)), ok = pg.fuerza.v >= pg.fuerza.t;
    if (m >= 60 && c >= TW.CARDIO_MAX) return '';
    return '<article class="card rev"><b>Revisión semanal</b><p class="meta">Semana pasada: ' + pg.fuerza.v + ' de ' + pg.fuerza.t + ' sesiones y ' + pg.cardio.v + ' min de cardio. ' + (ok ? 'Cumpliste: puedes subir un poco.' : 'Conviene mantener hasta completar la semana.') + '</p><div class="pchips">' + (c < TW.CARDIO_MAX ? '<button class="pchip" data-a="cardUp">Cardio a ' + Math.min(TW.CARDIO_MAX, c + 15) + ' min</button>' : '') + (m < 60 ? '<button class="pchip" data-a="minUp">Sesiones de ' + (m + 5) + ' min</button>' : '') + '<button class="pchip sel" data-a="minKeep">Mantener</button></div></article>';
  }
  function newPlanHTML() { return S.v33 ? '' : '<article class="card newp"><b>Titan se reorganizó</b><p class="meta">Tus registros siguen intactos. Puedo proponerte una semana nueva: series alternadas, más carga progresiva y sin ejercicios que molesten a tus articulaciones.</p><div class="grid2"><button data-a="npOpen">Ver propuesta</button><button class="ghost" data-a="npKeep">Mantener mi plan</button></div></article>'; }
  function newPlanSheet() {
    var z = S.profile.pains || [], w = TW.proposeWeek(S); S._np = w;
    openSheet('<h3>Tu semana propuesta</h3><p class="lbl">Molestias habituales (opcional)</p><div class="pchips">' + Object.keys(TW.PAINS).map(function (k) { return '<button class="pchip' + (z.indexOf(k) >= 0 ? ' sel' : '') + '" data-a="painT" data-z="' + k + '" data-r="np">' + TW.PAINS[k] + '</button>'; }).join('') + '</div>' +
      w.map(function (d, i) { var inf = TW.dayInfo(S, d); return inf.exs.length ? '<div class="npd"><p><b>' + TW.DOW_FULL[i] + '</b> · ' + esc(inf.name) + ' · ~' + TW.sessionMin(inf.exs) + ' min</p><div class="npr">' + inf.exs.map(function (e) { return '<figure>' + exFig(e, 'np') + '<figcaption>' + esc(e.name) + '</figcaption></figure>'; }).join('') + '</div></div>' : ''; }).join('') +
      '<p class="meta">Los otros días: caminata y movilidad. Reemplaza tu semana actual; tu historial no cambia.</p><button class="wide" data-a="npApply">Usar esta semana</button><button class="wide ghost" data-a="closeSheet">Cancelar</button>');
  }

  /* ---------- PLAN ---------- */
  var wkSel = null, planTab = 'semana', drag = null;
  function segHTML(cur, list, act) { return '<div class="segc">' + list.map(function (x) { return '<button class="' + (x[0] === cur ? 'on' : '') + '" data-a="' + act + '" data-t="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
  function renderWeek() {
    var head = '<h2 class="title">Plan</h2>' + segHTML(planTab, [['semana', 'Semana'], ['fases', 'Fases']], 'planTab');
    if (planTab === 'fases') { view.innerHTML = '<section class="page">' + head + phasesHTML() + '</section>'; return; }
    var ti = todayIdx(); if (wkSel == null) wkSel = ti; var dates = weekDates(0), tr = TW.trainedDates(S), d = S.week[wkSel], inf = TW.dayInfo(S, d), v = TW.validateWeek(S, S.week), nw = v.block.length;
    var tiles = S.week.map(function (x, i) { var f = TW.dayInfo(S, x), h = {}; f.exs.forEach(function (e) { e.muscles.forEach(function (m, k) { h[m] = Math.max(h[m] || 0, k >= (e.nm || 1) ? .3 : 1); }); }); return '<button class="wd' + (i === wkSel ? ' sel' : '') + (i === ti ? ' today' : '') + '" data-a="wkSel" data-d="' + i + '"><b>' + TW.DOW[i] + '</b>' + (f.exs.length ? f3({ k: 'body', yaw: h.espalda === 1 || h.gluteos === 1 ? 196 : 12, heat: JSON.stringify(h), ns: 1 }, 'wf') : '<span class="wf off">Libre</span>') + '<small>' + (tr.has(dates[i]) ? '✓' : f.exs.length ? TW.sessionMin(f.exs) + '′' : '') + '</small></button>'; }).join('');
    view.innerHTML = '<section class="page">' + head + '<div class="wds">' + tiles + '</div>' + (nw ? '<div class="alert">' + v.block.map(esc).join('<br>') + '</div>' : '') +
      '<div class="dh"><div><h3>' + TW.DOW_FULL[wkSel] + '</h3><p class="meta">' + (inf.exs.length ? esc(inf.name) + ' · ~' + TW.sessionMin(inf.exs) + ' min con calentamiento' : 'Sin fuerza: caminata y movilidad') + '</p></div>' + (inf.exs.length ? '<button class="ghost sm" data-a="moveDay">Mover</button>' : '') + '</div>' +
      '<div class="exl">' + orderedExs(inf.exs).map(function (e) { return '<div class="exw"><button class="exr" data-a="info" data-ex="' + e.id + '">' + exFig(e, 'th') + exText(e) + '</button><button class="mini" data-a="swapDay" data-ex="' + e.id + '" aria-label="Cambiar ' + esc(e.name) + '">⇄</button><button class="mini" data-a="rmEx" data-ex="' + e.id + '" aria-label="Quitar ' + esc(e.name) + '">✕</button></div>'; }).join('') + '</div>' +
      '<button class="wide ghost" data-a="openPicker" data-d="' + wkSel + '">+ Añadir ejercicio</button>' + volumeHTML() +
      '<button class="wide ghost" data-a="npOpen">Proponer semana nueva</button></section>';
  }
  function volumeHTML() {
    var mw = muscleWeek(), u = urgency().slice().sort(function (a, b) { return b.have - a.have; }), heat = {}; u.forEach(function (x) { heat[x.k] = TW.clamp(x.have / x.target, 0, 1); }); Object.keys(heat).forEach(function (k) { if (!heat[k]) delete heat[k]; });
    var low = u.filter(function (x) { return x.def > x.target * .5; }).map(function (x) { return TW.MUSCLES[x.k].toLowerCase(); });
    return '<h3 class="sec2">Volumen por músculo</h3><article class="card vol"><div class="mus2">' + f3({ k: 'body', yaw: 14, heat: JSON.stringify(heat) }, 'half') + f3({ k: 'body', yaw: 196, heat: JSON.stringify(heat) }, 'half') + '</div>' + u.map(function (x) { var dn = Math.round((mw.done[x.k] || 0) * 10) / 10; return '<button class="vrow" data-a="libMuscle" data-g="' + x.k + '"><span>' + TW.MUSCLES[x.k] + '</span><i><u style="width:' + Math.min(100, x.have / x.target * 100) + '%"></u><s style="width:' + Math.min(100, dn / x.target * 100) + '%"></s></i><b>' + fmt1(x.have) + '<small>/' + x.target + '</small></b></button>'; }).join('') + '<p class="meta">Series semanales: planificadas (naranja claro) y hechas (naranja). ' + (low.length ? 'Más bajos: ' + low.join(', ') + '.' : 'Todos los grupos están cubiertos.') + '</p></article>';
  }
  function phasesHTML() {
    if (!S.phases.length) { S.phases = TW.defaultPhases(S); save(); } var cur = TW.curPhase(S), w0 = (S.body.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0] || {}), t = today();
    return S.phases.map(function (p, i) {
      var end = TW.addDays(TW.parseYmd(p.start), Math.round(p.months * 30.4)), on = p === cur, past = TW.ymd(end) <= t, pr = TW.phaseProgress(S, p), wk = Math.max(1, Math.min(Math.round(p.months * 4.35), Math.floor((new Date() - TW.parseYmd(p.start)) / 6048e5) + 1));
      var ms = Object.keys(p.targets || {}).filter(function (k) { return TW.METRICS[k] && p.targets[k] > 0; }).map(function (k) { var M = TW.METRICS[k], v = Number(TW.metric(S, k)) || 0, g = Number(p.targets[k]), s0 = M[1] ? (k === 'peso' ? w0.kg : w0.waist) || S.profile[k === 'peso' ? 'weight' : 'waist'] || v : 0, pc = M[1] ? (v <= g ? 100 : s0 > g ? (s0 - v) / (s0 - g) * 100 : 0) : v / g * 100; pc = TW.clamp(Math.round(pc), 0, 100); return '<div class="mt"><span>' + M[0] + '</span><i><u style="width:' + pc + '%"></u></i><b>' + fmt1(v) + '<small> → ' + fmt1(g) + '</small></b></div>'; }).join('');
      var hd = '<div class="phh"><span class="phn">' + (i + 1) + '</span><div><b>' + esc(p.name.replace(/^Fase \d+ · /, '')) + '</b><small>' + niceDate(p.start).slice(4) + ' – ' + niceDate(TW.ymd(end)).slice(4) + (on ? ' · semana ' + wk : past ? ' · terminada' : '') + '</small></div></div>';
      var bd = '<p class="meta">' + esc(p.criteria) + '</p>' + ms + '<div class="mt"><span>Asistencia</span><i><u style="width:' + pr.pct + '%"></u></i><b>' + pr.pct + '%</b></div><button class="ghost sm" data-a="editPhase" data-id="' + p.id + '">Editar fase</button>';
      return on ? '<article class="card phase on">' + hd + bd + '</article>' : '<details class="card phase"><summary>' + hd + '</summary>' + bd + '</details>';
    }).join('') + '<p class="meta">Objetivo de fondo: ' + esc(TW.GOALS[S.profile.goal] || '') + '. Las metas son orientativas; edítalas si tu ritmo es otro.</p>';
  }
  function openPhaseForm(id) {
    var p = S.phases.find(function (x) { return x.id === id; }), t = p.targets || {};
    openSheet('<h3>Editar fase</h3><label class="field">Nombre<input name="name" value="' + esc(p.name) + '"></label><div class="grid2"><label class="field">Inicio<input type="date" name="start" value="' + p.start + '"></label><label class="field">Meses<select name="months">' + [1, 2, 3, 4, 5, 6].map(function (m) { return '<option' + (m === p.months ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label></div><label class="field">Indicaciones<textarea name="criteria" rows="2">' + esc(p.criteria) + '</textarea></label><p class="lbl">Metas (vacío = no usar)</p><div class="grid2">' +
      Object.keys(TW.METRICS).map(function (k) { return '<label class="field">' + TW.METRICS[k][0] + '<input type="number" min="0" step="0.1" name="t_' + k + '" value="' + (t[k] || '') + '"></label>'; }).join('') + '</div><button class="wide" data-a="savePhase" data-id="' + id + '">Guardar fase</button>');
  }
  function savePhase(id) {
    var p = S.phases.find(function (x) { return x.id === id; }), v = collect($('#sheetBody')); p.name = v.name || p.name; p.start = v.start || p.start; p.months = Number(v.months) || p.months; p.criteria = v.criteria || p.criteria; p.targets = {};
    Object.keys(TW.METRICS).forEach(function (k) { if (v['t_' + k] > 0) p.targets[k] = v['t_' + k]; }); save(); closeSheet(); renderWeek(); toast('Fase guardada');
  }
  /* Selector para añadir a un día: grupo muscular → lista con figuras */
  var pick = { g: null, p: 'all' }, pickDay = null;
  function pd() { return pickDay != null ? pickDay : todayIdx(); }
  var PICK_BASE = { pecho: 10, espalda: 10, hombros: 8, biceps: 6, triceps: 6, aductores: 4, cuadriceps: 10, isquiotibiales: 8, gluteos: 8, abdomen: 6, pantorrillas: 6 };
  function urgency() {
    var mw = muscleWeek(), k0 = TW.clamp((S.profile.minutes || 20) / 40 * ((S.profile.days || 4) / 4), .55, 1.2);
    return Object.keys(PICK_BASE).map(function (k) { var t = Math.max(4, Math.round(PICK_BASE[k] * k0)), have = Math.max(mw.plan[k] || 0, mw.done[k] || 0); return { k: k, have: have, target: t, def: t - have }; }).sort(function (a, b) { return b.def / b.target - a.def / a.target; });
  }
  function musTiles(act, badge) { return '<div class="mgrid">' + Object.keys(TW.MUSCLES).map(function (m) { return '<button class="mt3" data-a="' + act + '" data-g="' + m + '">' + f3({ k: 'mus', m: m }, 'mf') + '<b>' + TW.MUSCLES[m] + '</b><small>' + (badge ? badge(m) : '') + '</small></button>'; }).join('') + '</div>'; }
  function openPicker() {
    var u = {}; urgency().forEach(function (x) { u[x.k] = x; });
    if (!pick.g) { openSheet('<div class="phead"><h3>Añadir a ' + TW.DOW_FULL[pd()].toLowerCase() + '</h3><button class="plx" data-a="closeSheet" aria-label="Cerrar">✕</button></div>' + musTiles('pickG', function (m) { return u[m] ? fmt1(u[m].have) + ' de ' + u[m].target + ' series' : ''; })); return; }
    var day = S.week[pd()].exs, l = catList(pick.g, false).filter(function (e) { return day.indexOf(e.id) < 0; });
    openSheet('<div class="phead"><button class="lnk2" data-a="pickBack">‹ Grupos</button><button class="plx" data-a="closeSheet" aria-label="Cerrar">✕</button></div><h3>' + TW.MUSCLES[pick.g] + '</h3><div class="exl">' + (l.map(function (e) { return '<div class="exw"><button class="exr" data-a="info" data-ex="' + e.id + '">' + exFig(e, 'th') + exText(e) + '</button><button class="mini add" data-a="addPick" data-ex="' + e.id + '" aria-label="Añadir ' + esc(e.name) + '">+</button></div>'; }).join('') || '<p class="meta">No hay más ejercicios de este grupo con tu equipo.</p>') + '</div>');
    var sb = $('#sheetBody'); if (sb) sb.scrollTop = 0;
  }

  /* ---------- EJERCICIOS ---------- */
  var MUS_INFO = {
    pecho: ['Empuja y junta los brazos al frente.', '48–72 h'], espalda: ['Jala los brazos hacia ti y sostiene la columna.', '48–72 h'], hombros: ['Eleva y gira el brazo; ayuda en todo empuje y tirón.', '48 h'], biceps: ['Flexiona el codo. Ya trabaja en cada remo y dominada.', '48 h'], triceps: ['Estira el codo. Ya trabaja en cada press y flexión.', '48 h'],
    cuadriceps: ['Estira la rodilla: sentadillas, zancadas, escaleras.', '48–72 h'], isquiotibiales: ['Flexiona la rodilla y extiende la cadera.', '48–72 h'], gluteos: ['Extiende y estabiliza la cadera.', '48–72 h'], abdomen: ['Estabiliza el tronco. Entrenarlo no quita grasa de la zona.', '24–48 h'], pantorrillas: ['Eleva el talón al caminar y saltar.', '24–48 h'],
    antebrazos: ['Cierran la mano y mueven la muñeca. Ya trabajan al sostener cualquier peso.', '24–48 h'], aductores: ['Cierran las piernas y ayudan en sentadillas profundas.', '48–72 h'],
    cuerpo_completo: ['Movimientos que reúnen piernas, tronco y brazos.', '48 h'], cardio: ['Mejora corazón y gasto calórico.', 'Casi a diario si es suave'], movilidad: ['Mantiene el rango de las articulaciones.', 'A diario']
  };
  var lib = { z: null, g: null, f: 'mio', q: '' };
  function all0(e) { return S.week.some(function (d) { return d.exs.indexOf(e.id) >= 0; }) || S.logs.some(function (l) { return l.ex === e.id; }); }
  function catList(g, all) {
    var lv = TW.level(S), z = zonesNow();
    return TW.allEx(S).filter(function (e) { if (TW.LEGACY[e.id] && !all0(e)) return false; if (TW.status(S, e.id) === 'descartado' && !(all && lib.f === 'ocultos')) return false; if (g && (e.muscles || []).indexOf(g) < 0) return false; if (g !== 'movilidad' && g && e.type === 'flex') return false; return all || TW.hasEquip(S, e); })
      .sort(function (a, b) { var s = function (e) { return ((S.fav || {})[e.id] ? 8 : 0) + (!g || isMain(e, g) ? 4 : 0) + (TW.hasEquip(S, e) ? 3 : 0) - (e.diff > lv ? 2 : 0) - (TW.painHit(z, e).length ? 3 : 0); }; return s(b) - s(a) || (a.diff || 1) - (b.diff || 1); });
  }
  var LF = [['mio', 'Mi equipo'], ['pc', 'Sin equipo'], ['eq', 'Pesas'], ['bd', 'Bandas'], ['gy', 'Gimnasio'], ['fav', 'Favoritos'], ['ocultos', 'Ocultos']];
  function libRows() {
    var q = lib.q.trim().toLowerCase(), nq = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
    var l = catList(q ? null : lib.g, true).filter(function (e) {
      if (q) return nq(TW.exName(e) + ' ' + e.name + ' ' + muscleNames(e)).indexOf(nq(q)) >= 0; var k = TW.exMode(e).k;
      return lib.f === 'mio' ? TW.hasEquip(S, e) : lib.f === 'fav' ? (S.fav || {})[e.id] : lib.f === 'ocultos' ? TW.status(S, e.id) === 'descartado' : k === lib.f || (lib.f === 'pc' && k === 'mov');
    });
    var z = zonesNow(), row = function (e) { var ok = TW.hasEquip(S, e); return '<button class="exr' + (ok ? '' : ' lock') + '" data-a="info" data-ex="' + e.id + '">' + exFig(e, 'th') + exText(e) + '<span class="exn">' + ((S.fav || {})[e.id] ? '★' : '') + (TW.painHit(z, e).length ? '<small class="wr">cuida</small>' : '') + '</span></button>'; };
    if (!l.length) return '<p class="meta">Nada con este filtro.</p>'; if (q || !lib.g) return '<div class="exl">' + l.map(row).join('') + '</div>';
    if (lib.z) { var inZ = function (k) { return l.filter(function (e) { var z = TW.zonesOf(e); return z && z[k].indexOf(lib.z) >= 0; }); }, za = inZ('main'), zb = inZ('sec'); return (za.length ? '<p class="lbl">Principales · ' + za.length + '</p><div class="exl">' + za.map(row).join('') + '</div>' : '<p class="meta">Con este filtro no hay ejercicios principales para esta zona.</p>') + (zb.length ? '<p class="lbl">También la trabajan · ' + zb.length + '</p><div class="exl">' + zb.map(row).join('') + '</div>' : ''); }
    var a = l.filter(function (e) { return isMain(e, lib.g) || lib.g === 'movilidad'; }), b = l.filter(function (e) { return a.indexOf(e) < 0; });
    return (a.length ? '<p class="lbl">Principales · ' + a.length + '</p><div class="exl">' + a.map(row).join('') + '</div>' : '') + (b.length ? '<p class="lbl">También lo trabajan · ' + b.length + '</p><div class="exl">' + b.map(row).join('') + '</div>' : '');
  }
  function renderLibrary() {
    var srch = '<input class="srch" id="libQ" type="search" placeholder="Buscar ejercicio" value="' + esc(lib.q) + '" aria-label="Buscar ejercicio">';
    if (!lib.g) {
      var all = TW.allEx(S).filter(function (e) { return TW.status(S, e.id) !== 'descartado'; });
      view.innerHTML = '<section class="page"><div class="card-h"><h2 class="title">Ejercicios</h2><button class="ghost sm" data-a="customNew">+ Propio</button></div>' + srch + '<div id="libBody">' + (lib.q ? libRows() : musTiles('libMuscle', function (m) { var l = all.filter(function (e) { return isMain(e, m) || (m === 'movilidad' && e.type === 'flex') || ((m === 'cuerpo_completo' || m === 'cardio') && e.muscles.indexOf(m) >= 0); }); return l.filter(function (e) { return TW.hasEquip(S, e); }).length + ' con tu equipo'; })) + '</div></section>'; return;
    }
    var zs = TW.groupZones(lib.g), Z = lib.z && TW.ZONES[lib.z], i = Z ? [Z[2] + '. ' + Z[3], MUS_INFO[lib.g][1]] : MUS_INFO[lib.g], u = urgency().filter(function (x) { return x.k === lib.g; })[0];
    view.innerHTML = '<section class="page"><button class="lnk2 bk" data-a="libBack">‹ Grupos</button><article class="mhero">' + f3({ k: 'mus', m: lib.z || lib.g, spin: ['cuerpo_completo', 'cardio', 'movilidad'].indexOf(lib.g) < 0 ? 1 : null }, 'mh') + '<div><h2>' + (Z ? Z[0] : TW.MUSCLES[lib.g]) + '</h2><p>' + i[0] + '</p><p class="mi"><span>Descanso<b>' + i[1] + '</b></span>' + (u ? '<span>Esta semana<b>' + fmt1(u.have) + ' de ' + u.target + ' series</b></span>' : '') + '</p></div></article>' + (zs.length > 1 ? '<div class="zrow">' + [null].concat(zs).map(function (z) { return '<button class="' + (lib.z === z ? 'sel' : '') + '" data-a="libZ" data-z="' + (z || '') + '">' + f3({ k: 'mus', m: z || lib.g }, 'zf') + '<span>' + (z ? TW.ZONES[z][0] : 'Todo') + '</span></button>'; }).join('') + '</div>' : '') + '<div class="pchips scroll">' + LF.map(function (f) { return '<button class="pchip' + (lib.f === f[0] ? ' sel' : '') + '" data-a="libF" data-f="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div><div id="libBody">' + libRows() + '</div></section>';
  }

  /* ---------- PROGRESO ---------- */
  var prTab = 'resumen';
  function fatK(f) { if (f == null) return 0; return sexOf() === 'f' ? TW.clamp((f - 20) / 28, 0, 1) : TW.clamp((f - 12) / 28, 0, 1); }
  function renderProgress() {
    var R = { nut: prNut, resumen: prSummary, cuerpo: prBody, fuerza: prStrength, sueno: function () { return sleepCardHTML() + '<details class="card"><summary><b>Hábitos y cribado de apnea</b></summary>' + sleepHTML() + '</details>'; } };
    view.innerHTML = '<section class="page"><h2 class="title">Progreso</h2>' + segHTML(prTab, [['resumen', 'Resumen'], ['cuerpo', 'Cuerpo'], ['fuerza', 'Fuerza'], ['sueno', 'Sueño'], ['nut', 'Nutrición']], 'prTab') + R[prTab]() + '</section>';
  }
  function prSummary() {
    var g = TW.weekGoals(S, weekDates(0)), comp = TW.compliance(S, 8), b = S.body.slice().sort(function (a, c) { return a.date < c.date ? -1 : 1; }), a = b[0] || {}, z = b[b.length - 1] || {}, d = weekDates(0), tr = TW.trainedDates(S), st = 0;
    for (var i = comp.length - 1; i >= 0; i--) { if (comp[i].pct >= 75) st++; else if (i < comp.length - 1) break; }
    var wi = b.filter(function (x) { return x.waist > 0; }), dl = function (x, y, u) { if (!x || !y || x === y) return '<small>sin cambio</small>'; var v = y - x; return '<small class="' + (v < 0 ? 'dg' : 'db') + '">' + (v > 0 ? '+' : '') + fmt1(v) + ' ' + u + '</small>'; };
    return '<h3 class="sec2">Esta semana</h3>' + goalsHTML(g) + '<div class="stats3 big"><div><small>Peso</small><b>' + fmt1(TW.metric(S, 'peso')) + '</b>' + dl(a.kg, z.kg, 'kg') + '</div><div><small>Cintura</small><b>' + (wi.length ? fmt1(wi[wi.length - 1].waist) : '—') + '</b>' + (wi.length > 1 ? dl(wi[0].waist, wi[wi.length - 1].waist, 'cm') : '<small>cm</small>') + '</div><div><small>Racha</small><b>' + st + '</b><small>semanas ≥75 %</small></div></div>' +
      '<h3 class="sec2">Constancia</h3><article class="card"><div class="cons">' + comp.map(function (c) { return '<div><i><u style="height:' + c.pct + '%"></u></i><small>' + c.done + '/' + c.planned + '</small></div>'; }).join('') + '</div><p class="meta">Días entrenados por semana, últimas 8.</p></article>' + '<h3 class="sec2">Semana en detalle</h3><article class="card">' + weekTable() + '</article>';
  }
  function weekTable() { return weekDetailHTML().replace('<h3>Detalle de la semana</h3>', '').replace(/<button class="wide ghost" data-a="closeSheet">.*$/, ''); }
  function prBody() {
    var pr = TW.bodyPair(S), A = pr.before, B = pr.after, fa = A.fat, fb = B.fat, p = S.profile, b = S.body.slice().sort(function (x, y) { return x.date < y.date ? -1 : 1; }), ma = TW.ma7(b), pt = S.settings.protein, lw = B.kg || p.weight;
    var row = function (l, x, y, u, dn) { return (x == null && y == null) ? '' : '<tr><th>' + l + '</th><td>' + fmt1(x) + '</td><td>' + fmt1(y) + '</td>' + delta(x, y, u, dn) + '</tr>'; };
    return '<article class="card"><div class="ba"><figure>' + f3({ k: 'body', yaw: 22, spin: 1, fat: fatK(fa.pct).toFixed(1) }, 'baf') + '<figcaption>Inicio<b>' + fmt1(A.kg) + ' kg</b></figcaption></figure><figure>' + f3({ k: 'body', yaw: 22, spin: 1, fat: fatK(fb.pct).toFixed(1) }, 'baf') + '<figcaption>Ahora<b>' + fmt1(B.kg) + ' kg</b></figcaption></figure></div><p class="meta">Figura orientativa según tu % de grasa estimado; no es un retrato.</p><table class="b3t"><thead><tr><th></th><th>Inicio</th><th>Ahora</th><th>Cambio</th></tr></thead><tbody>' + row('Peso (kg)', A.kg, B.kg, '', true) + row('Cintura (cm)', A.waist, B.waist, '', true) + (p.sex === 'f' ? row('Cadera (cm)', A.hip, B.hip, '', true) : '') + row('Cuello (cm)', A.neck, B.neck, '', true) + row('Brazo (cm)', A.arm, B.arm, '', false) + row('Grasa est. (%)', fa.pct, fb.pct, '', true) + row('Masa magra est. (kg)', fa.leanKg, fb.leanKg, '', false) + '</tbody></table><button class="wide" data-a="qBody">Registrar medidas</button></article>' +
      '<article class="card"><h3>Peso</h3>' + lineSVG([{ pts: b.map(function (x) { return { x: x.date, y: x.kg }; }), dots: true, cls: 'raw' }, { pts: ma.map(function (m) { return { x: m.date, y: m.v }; }), cls: 'avg' }], 'Peso corporal') + '<p class="meta">Línea dorada: promedio de 7 registros. Proteína orientativa: ' + Math.round(lw * pt[0]) + '–' + Math.round(lw * pt[1]) + ' g al día.</p></article>' + photosHTML() + fatTipsHTML(lw, pt) + '<article class="card"><h3>Prueba de flexibilidad</h3><p class="meta">Sentado, piernas rectas: cuántos cm pasas (o faltan, en negativo) de la punta del pie.</p><div class="grid2"><input type="number" step="0.5" id="testVal" placeholder="cm" aria-label="Alcance en cm"><button class="ghost" data-a="saveTest">Guardar</button></div></article>' +
      '<details class="srcbox"><summary>Cómo se estima la grasa</summary><p class="meta">Promedio del método de la Marina de EE. UU. y la fórmula de Deurenberg, con error típico de unos 4 puntos. Si tienes un dato mejor (báscula, medición), ingrésalo al registrar medidas.</p><ul class="plain"><li><a href="https://pubmed.ncbi.nlm.nih.gov/2043597" target="_blank" rel="noopener">Deurenberg et al. 1991</a></li><li><a href="https://apps.dtic.mil/sti/pdfs/ADA370158.pdf" target="_blank" rel="noopener">Hodgdon y Friedl 1999</a></li></ul></details>';
  }
  function prStrength() {
    var ids = Array.from(new Set(S.logs.filter(function (l) { return l.sets && l.sets.some(Boolean); }).map(function (l) { return l.ex; }))).filter(function (id) { return TW.getEx(S, id); }); if (!ids.length) return '<article class="card"><p class="meta">Completa tu primera sesión para ver tu evolución.</p></article>';
    var val = function (l) { return l.sets.filter(Boolean).reduce(function (m, s) { return Math.max(m, s.load ? s.load * (1 + s.reps / 30) : s.reps); }, 0); }, ser = function (id) { return S.logs.filter(function (l) { return l.ex === id && l.sets && l.sets.some(Boolean); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (l) { return { x: l.date, y: val(l) }; }); };
    return '<div class="exl">' + ids.map(function (id) { var e = TW.getEx(S, id), p = ser(id), a = p[0].y, z = p[p.length - 1].y, pc = a ? Math.round((z - a) / a * 100) : 0, mn = Math.min.apply(null, p.map(function (q) { return q.y; })), mx = Math.max.apply(null, p.map(function (q) { return q.y; })), path = p.map(function (q, i) { return (i ? 'L' : 'M') + (p.length < 2 ? 30 : i / (p.length - 1) * 60).toFixed(1) + ' ' + (20 - (mx > mn ? (q.y - mn) / (mx - mn) : .5) * 16).toFixed(1); }).join(''); return '<button class="exr" data-a="info" data-ex="' + id + '">' + exFig(e, 'th') + '<span class="ext"><b>' + esc(TW.exName(e)) + '</b><small>' + (e.prog === 'carga' ? 'Fuerza estimada ' + fmt1(z) + ' kg' : 'Mejor serie ' + fmt1(z) + (isTimed(e) ? ' s' : ' reps')) + '</small><em>' + p.length + ' sesiones</em></span><span class="exn sp"><svg viewBox="-2 0 64 24" aria-hidden="true"><path d="' + path + '"/></svg><small class="' + (pc > 0 ? 'dg' : '') + '">' + (pc > 0 ? '+' : '') + pc + ' %</small></span></button>'; }).join('') + '</div><p class="meta">Con carga se estima la fuerza (1RM de Epley); sin carga, la mejor serie.</p>';
  }
  function qBodySheet() {
    var l = S.body.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0] || {}; openSheet('<h3>Registrar medidas</h3><div class="grid2"><label class="field">Peso (kg)<input type="number" step="0.1" id="bodyKg" inputmode="decimal" value="' + (l.kg || S.profile.weight || '') + '"></label><label class="field">Cintura (cm)<input type="number" step="0.5" id="bodyWaist" inputmode="decimal" placeholder="A la altura del ombligo"></label></div><details class="more"><summary>Más medidas</summary><div class="grid2"><label class="field">Cuello (cm)<input type="number" step="0.5" id="bodyNeck"></label>' + (S.profile.sex === 'f' ? '<label class="field">Cadera (cm)<input type="number" step="0.5" id="bodyHip"></label>' : '') + '<label class="field">Brazo (cm)<input type="number" step="0.5" id="bodyArm"></label><label class="field">% de grasa medido<input type="number" step="0.5" id="bodyBf"></label></div></details><button class="wide" data-a="saveBody">Guardar</button>');
  }
  function qSleepSheet() {
    var c = (S.sleep || []).filter(function (x) { return x.date === today(); })[0] || {}; openSheet('<h3>¿Cómo dormiste?</h3><input type="hidden" id="sleepDate" value="' + today() + '"><div class="grid2"><label class="field">Me acosté<input type="time" id="sleepBed" value="' + (c.bed || '23:00') + '"></label><label class="field">Me levanté<input type="time" id="sleepWake" value="' + (c.wake || '06:30') + '"></label></div><label class="field">Al despertar me sentí<select id="sleepQ"><option value="5"' + (c.q === 5 ? ' selected' : '') + '>Bien</option><option value="3"' + (c.q == null || c.q === 3 ? ' selected' : '') + '>Regular</option><option value="1"' + (c.q === 1 ? ' selected' : '') + '>Mal</option></select></label><button class="wide" data-a="saveSleep">Guardar</button>');
  }

  /* ---------- temporizador (descanso y estiramientos) ---------- */
  /* Sonido sin archivos: tonos generados con Web Audio (se activa con el toque que inicia el temporizador). */
  var audioCtx = null;
  function beep(freq, ms) {
    if (S && S.settings && S.settings.mute) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = freq; o.connect(g); g.connect(audioCtx.destination);
      g.gain.value = 0.25; o.start();
      o.stop(audioCtx.currentTime + ms / 1000);
    } catch (err) { /* sin audio disponible: solo vibración */ }
  }
  function startTimer(sec, label) {
    clearInterval(restIv); var bar = $('#restBar'), end = Date.now() + sec * 1000, lb = -1; $('#restLbl').textContent = label || 'Descanso'; bar.classList.remove('hidden');
    var tick = function () {
      var t = Math.max(0, Math.ceil((end - Date.now()) / 1000)); $('#restTime').textContent = TW.fmt(t);
      if (t > 0 && t <= 3 && lb !== t) { lb = t; beep(660, 120); }
      if (t <= 0) { clearInterval(restIv); bar.classList.add('hidden'); beep(880, 500); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); toast((label || 'Descanso') + ' terminado'); }
    };
    tick(); restIv = setInterval(tick, 250);
  }
  function skipTimer() { clearInterval(restIv); $('#restBar').classList.add('hidden'); }


  /* ---------- cronómetro circular (ejercicios por tiempo) ---------- */
  var tmr = null;
  function tmrDraw() {
    var t = tmr, left = Math.max(0, Math.ceil((t.end - Date.now()) / 1000)), tot = t.phase === 'prep' ? 5 : t.total, C = 2 * Math.PI * 90;
    $('#tmrNum').textContent = t.phase === 'prep' ? left : TW.fmt(left);
    $('#tmrRing').setAttribute('stroke-dashoffset', String(C * (1 - left / tot)));
    $('#tmrPhase').textContent = t.phase === 'prep' ? 'Prepárate' : (t.paused ? 'En pausa' : 'Mantén');
    return left;
  }
  function openTimer(sec, label, ctx) {
    clearInterval(tmrIv);
    tmr = { total: sec, label: label, ctx: ctx || null, phase: 'prep', end: Date.now() + 5000, paused: false, left: 0 };
    var C = (2 * Math.PI * 90).toFixed(1);
    $('#tmrBody').innerHTML = '<p class="lbl">' + esc(label) + '</p><div class="tring"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="90" class="rbg"/>' +
      '<circle id="tmrRing" cx="100" cy="100" r="90" class="rfg" stroke-dasharray="' + C + '" stroke-dashoffset="0" transform="rotate(-90 100 100)"/></svg>' +
      '<div class="rc"><b id="tmrNum">5</b><span id="tmrPhase">Prepárate</span></div></div>' +
      '<div class="tmrbtns"><button class="ghost" data-a="tmrPause" id="tmrPauseBtn">Pausa</button><button data-a="tmrDone">' + (ctx ? 'Terminar y guardar' : 'Terminar') + '</button></div>' +
      '<button class="lnk" data-a="tmrCancel">Cancelar</button>';
    $('#tmr').classList.remove('hidden');
    beep(520, 80);
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { tmr.wl = w; }, function () {}); } catch (err) {}
    tmrDraw();
    tmrIv = setInterval(tmrTick, 250);
  }
  var tmrIv = null, lastBeep = -1;
  function tmrTick() {
    if (!tmr || tmr.paused) return;
    var left = tmrDraw();
    if (left > 0 && left <= 3 && lastBeep !== left + tmr.phase) { lastBeep = left + tmr.phase; beep(660, 120); }
    if (left <= 0) {
      if (tmr.phase === 'prep') { tmr.phase = 'go'; tmr.end = Date.now() + tmr.total * 1000; beep(880, 300); if (navigator.vibrate) navigator.vibrate(150); tmrDraw(); }
      else tmrFinish(tmr.total);
    }
  }
  function tmrClose() {
    clearInterval(tmrIv); try { if (tmr && tmr.wl) tmr.wl.release(); } catch (err) {}
    $('#tmr').classList.add('hidden'); tmr = null;
  }
  function tmrFinish(secs) {
    var t = tmr; if (!t) return;
    beep(880, 600); if (navigator.vibrate) navigator.vibrate([250, 100, 250]);
    tmrClose();
    var kind = t.ctx && (t.ctx.kind || 'set');
    if (kind === 'free') {
      var c0 = t.ctx.c, mn = Math.max(1, Math.round(secs / 60));
      S.free = S.free || {}; (S.free[today()] = S.free[today()] || []).push({ name: c0.name, id: c0.id, tm: false, mode: 't', sets: 1, reps: 1, load: null, min: mn, real: true, ts: Date.now(), sid: curSid() });
      save(); renderToday(); toast(c0.name + ' guardado · ' + mn + ' min');
    } else if (kind === 'act') {
      var a0 = t.ctx, am = Math.max(1, Math.round(secs / 60)), akm = a0.km ? Math.round(a0.km * Math.min(1, secs / (a0.min * 60)) * 10) / 10 : null;
      S.acts = S.acts || {}; (S.acts[today()] = S.acts[today()] || []).push({ t: a0.t, min: am, km: akm, ts: Date.now(), sid: curSid() });
      save(); renderToday(); toast(TW.ACT_TYPES[a0.t] + ' guardada · ' + am + ' min');
    } else if (kind === 'xrun') {
      renderXr(); xrSetDone(Math.max(1, Math.round(secs)));
    } else if (kind === 'set') {
      var e = TW.getEx(S, t.ctx.exId), L = getLog(today(), e.id, true);
      L.sets[t.ctx.idx] = { reps: Math.max(1, Math.round(secs)), load: null, rpe: null };
      for (var i = 0; i < e.sets; i++) { if (L.sets[i] === undefined) L.sets[i] = null; }
      touchSession(); save(); renderToday(); toast('Serie guardada: ' + Math.round(secs) + ' s');
      if (e.rest) startTimer(e.rest, 'Descanso');
    } else toast(t.label + ' terminado');
  }

  /* ---------- enrutado ---------- */
  var OLD = { inicio: 'hoy', semana: 'plan', ruta: 'plan', biblioteca: 'ejercicios' };
  function route() {
    var name = (location.hash.slice(1) || 'hoy').split('?')[0]; if (name === 'ruta') planTab = 'fases'; name = OLD[name] || name;
    var gq = /\?g=(\w+)/.exec(location.hash); lib.z = null; lib.g = name === 'ejercicios' && gq && MUS_INFO[gq[1]] ? gq[1] : null;
    if (!S.profile && name !== 'config') { location.hash = '#config'; return; }
    if (name === 'config' && !W && S.profile && S.phases.length) { location.hash = '#hoy'; return; }
    if (run && name !== 'hoy') { clearPl(); lockScreen(false); run = null; } if (!run) document.body.classList.remove('playing');
    document.querySelectorAll('#tabs a').forEach(function (a) { var on = a.dataset.tab === name; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#tabs').classList.toggle('hidden', name === 'config');
    closeSheet(); ({ hoy: renderToday, plan: renderWeek, progreso: renderProgress, ejercicios: renderLibrary, ajustes: renderSettings, config: renderWizard }[name] || renderToday)();
    if (name + lib.g !== route.last) window.scrollTo(0, 0); route.last = name + lib.g;
  }

  /* ---------- Mi cuerpo (figura 3D, antes y después) ---------- */
  function fmt1(x) { return x == null || !isFinite(x) ? '—' : String(Math.round(x * 10) / 10).replace('.', ','); }
  function delta(a, c, unit, goodDown) {
    if (a == null || c == null || !isFinite(a) || !isFinite(c)) return '<td>—</td>';
    var d = Math.round((c - a) * 10) / 10;
    if (d === 0) return '<td class="dz">0</td>';
    var good = goodDown ? d < 0 : d > 0;
    return '<td class="' + (good ? 'dg' : 'db') + '">' + (d > 0 ? '+' : '') + fmt1(d) + unit + '</td>';
  }

  /* ---------- INICIO (dashboard) ---------- */

  /* ---------- Tarjeta de sueño (Inicio) ---------- */
  function skyHTML() {
    var A = [[0, '#0a0f2c'], [5, '#1b2250'], [6, '#e8895a'], [7, '#7fc0ee'], [12, '#4aa3e6'], [17, '#7fb2e0'], [18, '#e0714e'], [19, '#3b2f5e'], [20, '#0a0f2c'], [24, '#0a0f2c']];
    var kt = A.map(function (a) { return (a[0] / 24).toFixed(3); }).join(';'), cols = A.map(function (a) { return a[1]; }).join(';');
    var arc = function (f) { return [Math.round(20 + 280 * f), Math.round(88 - 62 * Math.sin(Math.PI * f))]; };
    var sunV = [], moonV = [], t = [];
    for (var h = 0; h <= 24; h++) {
      t.push((h / 24).toFixed(4));
      var fs = (h - 6) / 12, fm = (((h - 18) % 24) + 24) % 24 / 12;
      sunV.push(fs >= 0 && fs <= 1 ? arc(fs).join(' ') : (h < 6 ? '20 125' : '300 125'));
      moonV.push(fm >= 0 && fm <= 1 ? arc(fm).join(' ') : (fm < 0 ? '20 125' : '300 125'));
    }
    var now = new Date(), off = -((now.getHours() + now.getMinutes() / 60) / 24 * 16).toFixed(2), dur = '16s';
    var tt = t.join(';'), an = function (attr, vals, k) { return '<animate attributeName="' + attr + '" values="' + vals + '" keyTimes="' + k + '" dur="' + dur + '" begin="' + off + 's" repeatCount="indefinite"/>'; };
    var tr = function (v) { return '<animateTransform attributeName="transform" type="translate" values="' + v.join(';') + '" keyTimes="' + tt + '" dur="' + dur + '" begin="' + off + 's" repeatCount="indefinite"/>'; };
    var stars = [[30, 14], [70, 30], [110, 12], [150, 26], [190, 10], [230, 32], [270, 16], [300, 34], [50, 48], [210, 52]].map(function (p, i) {
      return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.3" fill="#fff"><animate attributeName="opacity" values="1;.35;1" dur="' + (2 + i % 3) + 's" repeatCount="indefinite"/></circle>';
    }).join('');
    return '<svg class="skyw" viewBox="0 0 320 110" role="img" aria-label="Animación de día y noche"><rect width="320" height="110" fill="#0a0f2c">' + an('fill', cols, kt) + '</rect>' +
      '<g>' + stars + an('opacity', '1;1;0;0;0;1;1', '0;.2;.27;.5;.73;.8;1') + '</g>' +
      '<g><g><circle r="22" fill="#ffd25e" opacity=".25"/><circle r="11" fill="#ffd25e"/>' + tr(sunV) + '</g></g>' +
      '<g><g><circle r="9" fill="#e9ecff"/><circle cx="-3" cy="-2" r="2" fill="#c9cdee"/><circle cx="3" cy="3" r="1.5" fill="#c9cdee"/>' + tr(moonV) + '</g></g>' +
      '<path d="M0 98 Q60 84 120 95 T240 92 T320 96 V110 H0Z" fill="#0f1014"/></svg>';
  }
  function fmtDur(m) { return Math.floor(m / 60) + ' h ' + (m % 60 ? (m % 60) + ' min' : ''); }
  function sleepGoalText(r) {
    var out = [];
    out.push(r.avgH >= 7 ? 'Con ' + r.avgH + ' h de promedio estás en el rango recomendado (7 h o más). Para tu meta de bajar grasa sin perder músculo, es el mínimo que conviene sostener: en un ensayo con dieta hipocalórica, dormir 5,5 h en vez de 8,5 h redujo 55 % la grasa perdida y aumentó 60 % la masa magra perdida (estudio pequeño, 10 personas).'
      : 'Tu promedio de ' + r.avgH + ' h está bajo las 7 h recomendadas. Dormir poco frena la pérdida de grasa y favorece perder músculo cuando hay déficit de calorías (ensayo pequeño de 10 personas). Acerca tu hora de dormir 15–30 min por semana.');
    if (r.circ) out.push(r.circ.label === 'Alineado' ? 'Tus horarios son regulares: eso ayuda a fijar tu ritmo circadiano. En un estudio con 60 000 personas, la regularidad predijo mejor la mortalidad que la duración.' : 'Tus horarios varían: lo que más corrige el ritmo circadiano es acostarte y levantarte a la misma hora (±30 min), también en fin de semana, y recibir luz natural al despertar.');
    else out.push('Registra al menos 3 noches para medir la regularidad de tu ritmo circadiano.');
    return out.map(function (t) { return '<p class="meta">' + t + '</p>'; }).join('');
  }


  /* ---------- día y noche: rutina programada vs sesión libre opcional ---------- */
  function freeItems(date) { return (S.free || {})[date] || []; }
  function itemMin(it) { return it.mode === 't' || it.real ? it.min : Math.round(it.sets * 1.5); }

  /* ---------- sesión adicional: inicio/fin propios que se suman al total del día ---------- */
  function xList(date) { return (S.xs || {})[date] || []; }
  function xDur(x, date) { var e = x.e || (date === today() ? Date.now() : x.s + 3600000); return Math.min(240, Math.max(0, Math.round((e - x.s) / 60000))); }
  function xActive() { var l = xList(today()), x = l[l.length - 1]; return x && !x.e ? x : null; }
  function xItems(date) {
    var kg = kgOn(date), out = [];
    ((S.acts || {})[date] || []).forEach(function (a) { out.push({ min: a.min, kcal: TW.kcal(TW.actMet(a.t, a.km, a.min), kg, a.min), sid: a.sid }); });
    freeItems(date).forEach(function (it) { out.push({ min: itemMin(it), kcal: TW.kcal(it.mode === 't' ? 5.0 : TW.MET_STRENGTH, kg, itemMin(it)), sid: it.sid }); });
    return out;
  }
  function extraMin(date) {
    var m = 0; xList(date).forEach(function (x) { m += xDur(x, date); });
    xItems(date).forEach(function (i) { if (i.sid == null) m += i.min; });
    return Math.round(m);
  }
  function extraKcal(date) {
    var kg = kgOn(date), k = 0, items = xItems(date);
    items.forEach(function (i) { k += i.kcal; });
    xList(date).forEach(function (x, idx) {
      var inMin = items.filter(function (i) { return i.sid === idx; }).reduce(function (a, i) { return a + i.min; }, 0);
      k += TW.kcal(2.0, kg, Math.max(0, xDur(x, date) - inMin));   // pausas y transiciones: esfuerzo ligero
    });
    return Math.round(k);
  }
  function xStartNow() { if (xActive()) return; S.xs = S.xs || {}; (S.xs[today()] = S.xs[today()] || []).push({ s: Date.now(), e: null }); }
  function curSid() { var l = xList(today()); return xActive() ? l.length - 1 : null; }
  var xIv = null;
  function fmtClk(ms) { var t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + s).slice(-2); }
  function xTick() {
    var x = xActive(), el = $('#xClock');
    if (!x || !el) { clearInterval(xIv); xIv = null; return; }
    el.textContent = fmtClk(Date.now() - x.s);
  }
  function ensureXIv() { if (xActive() && !xIv) xIv = setInterval(xTick, 1000); }
  var freeCtx = null;
  /* Hora de dormir habitual (promedio de los últimos registros) o 23:00 si no hay datos. */
  function usualBedMin() {
    var r = (S.sleep || []).slice().sort(function (x, y) { return x.date < y.date ? -1 : 1; }).slice(-7).map(function (e) { var p = e.bed.split(':'), m = Number(p[0]) * 60 + Number(p[1]); return m < 720 ? m + 1440 : m; });
    return r.length ? Math.round(r.reduce(function (a, x) { return a + x; }, 0) / r.length) : 1380;
  }
  function lateWarnHTML() {
    var n = new Date(), m = n.getHours() * 60 + n.getMinutes(); if (m < 720) m += 1440;
    var bed = usualBedMin();
    if (m < bed - 60 || m > bed + 300) return '';
    var hh = Math.floor((bed % 1440) / 60), mm = bed % 60;
    return '<p class="note late">Estás a menos de 1 h de tu hora habitual de dormir (≈' + ('0' + hh).slice(-2) + ':' + ('0' + mm).slice(-2) + '). Si el ejercicio es intenso, puede retrasar el sueño: mejor hazlo suave (caminata, movilidad, estiramientos).</p>';
  }
  function extraItems(date) {
    var out = [];
    ((S.acts || {})[date] || []).forEach(function (a, i) {
      out.push({ k: 'a', i: i, ts: a.ts || 0, label: TW.ACT_TYPES[a.t], det: a.min + ' min' + (actKm(a) ? ' · ' + (a.km ? '' : '≈') + fmt1(actKm(a)) + ' km' : '') });
    });
    freeItems(date).forEach(function (it, i) {
      out.push({ k: 'f', i: i, ts: it.ts || 0, label: it.name, det: it.mode === 't' ? it.min + ' min' : it.sets + '×' + it.reps + (it.tm ? ' s' : '') + (it.load ? ' · ' + it.load + ' kg' : '') });
    });
    return out.sort(function (x, y) { return x.ts - y.ts; });
  }
  function zoneList(zone) {
    return TW.allEx(S).filter(function (e) { return (e.muscles || []).indexOf(zone) >= 0; })
      .sort(function (x, y) { var px = x.muscles[0] === zone ? 0 : 1, py = y.muscles[0] === zone ? 0 : 1; return px - py || (x.diff || 0) - (y.diff || 0) || TW.exName(x).localeCompare(TW.exName(y)); });
  }
  function renderFreeSheet() {
    var c = freeCtx, st = function (f, l, v, d) { return '<p class="lbl">' + l + '</p><div class="stepper"><button data-a="freeStep" data-f="' + f + '" data-d="-' + d + '">−</button><output>' + v + '</output><button data-a="freeStep" data-f="' + f + '" data-d="' + d + '">+</button></div>'; };
    if (c.step === 'zones') {
      openSheet('<h3>¿Qué zona vas a trabajar?</h3>' + lateWarnHTML() + '<div class="ztiles">' + Object.keys(TW.MUSCLES).map(function (z) {
        return '<button class="ztile" data-a="freeZone" data-z="' + z + '">' + f3({ k: 'mus', m: z }, 'mf') + '<span>' + TW.MUSCLES[z] + '</span></button>';
      }).join('') + '</div><button class="ghost wide" data-a="freeManual">Escribir otro ejercicio</button>');
      return;
    }
    if (c.step === 'pick') {
      var list = zoneList(c.zone);
      openSheet('<div class="zhead"><button class="lnk" data-a="freeZones">← Zonas</button><h3>' + TW.MUSCLES[c.zone] + '</h3></div>' + lateWarnHTML() +
        '<div class="zlist">' + list.map(function (e) {
          return '<button class="zrow" data-a="freePick" data-ex="' + e.id + '">' + exFig(e, 'th') + '<span><b>' + esc(TW.exName(e)) + '</b>' + (TW.EX_EN[e.id] ? '<small>' + esc(e.name) + '</small>' : '') + '</span><em>' + (e.equip && e.equip.length ? esc(eqName(e.equip[0])) : 'sin equipo') + '</em></button>';
        }).join('') + '</div>' +
        '<button class="ghost wide" data-a="freeManual">Escribir otro ejercicio</button>');
      return;
    }
    var ex = c.id ? TW.getEx(S, c.id) : null, kcEst = Math.round(TW.kcal(c.mode === 't' ? 5.0 : TW.MET_STRENGTH, kgOn(today()), c.mode === 't' ? c.min : c.sets * 1.5));
    openSheet('<h3>Ejercicio adicional</h3>' + lateWarnHTML() +
      (ex ? '<div class="chosen"><b>' + esc(c.name) + '</b><button class="lnk" data-a="freeBack">Cambiar</button></div>' + viewer(exFig(ex, 'big3', true), 'insheet', lensOf(ex))
        : '<label class="field">¿Qué hiciste?<input id="freeName" autocomplete="off" placeholder="Nombre del ejercicio" value="' + esc(c.name) + '"></label><button class="lnk" data-a="freeBack">← Elegir de la lista</button>') +
      '<div class="chips"><button class="chip' + (c.mode === 'f' ? ' on' : '') + '" data-a="freeMode" data-m="f">Series y repeticiones</button><button class="chip' + (c.mode === 't' ? ' on' : '') + '" data-a="freeMode" data-m="t">Solo tiempo</button></div>' +
      (c.mode === 'f' ? st('sets', 'Series', c.sets, 1) + st('reps', c.tm ? 'Segundos por serie' : 'Repeticiones', c.reps, c.tm ? 5 : 1) + st('load', 'Peso (kg, opcional)', c.load || '—', 2.5) : st('min', 'Tiempo (min)', c.min, 5)) +
      '<p class="meta">Gasto estimado: <b>~' + kcEst + ' kcal</b>. Estimación con error de ±20–30 %.</p>' +
      '<button class="wide" data-a="freeGo">▶ ' + (c.mode === 't' ? 'Hacer ahora con cronómetro' : 'Hacer ahora (guiado con cronómetro)') + '</button>' +
      '<button class="ghost wide" data-a="freeSave">Solo registrar (ya lo hice)</button>');
  }
  /* Ejecución guiada de un ejercicio por series: reloj de tiempo real, descanso automático y guardado al terminar. */
  var xr = null, xrIv = null;
  function xrTick() { var el = $('#xrClock'); if (!xr || !el) { clearInterval(xrIv); xrIv = null; return; } el.textContent = fmtClk(Date.now() - xr.start); }
  function renderXr() {
    var c = xr.c, n = c.sets, k = xr.done.length + 1;
    openSheet('<h3>' + esc(c.name) + '</h3>' + (c.id ? viewer(exFig(TW.getEx(S, c.id), 'big3', true), 'insheet', lensOf(TW.getEx(S, c.id))) : '') + '<p class="lbl">Serie ' + k + ' de ' + n + ' · <span id="xrClock">' + fmtClk(Date.now() - xr.start) + '</span></p>' +
      (xr.done.length ? '<p class="meta">Hechas: ' + xr.done.map(function (d) { return d.reps + (c.tm ? ' s' : '') + (d.load ? '×' + d.load + ' kg' : ''); }).join(' · ') + '</p>' : '') +
      '<p class="lbl">' + (c.tm ? 'Segundos' : 'Repeticiones') + '</p><div class="stepper"><button data-a="xrStep" data-f="reps" data-d="-' + (c.tm ? 5 : 1) + '">−</button><output>' + xr.reps + '</output><button data-a="xrStep" data-f="reps" data-d="' + (c.tm ? 5 : 1) + '">+</button></div>' +
      '<p class="lbl">Peso (kg, opcional)</p><div class="stepper"><button data-a="xrStep" data-f="load" data-d="-2.5">−</button><output>' + (xr.load || '—') + '</output><button data-a="xrStep" data-f="load" data-d="2.5">+</button></div>' +
      (c.tm ? '<button class="wide" data-a="xrTimer">▶ Iniciar serie (' + xr.reps + ' s)</button>' : '<button class="wide" data-a="xrDone">Serie hecha ✓</button>') +
      '<button class="ghost wide" data-a="xrFinish">Terminar y guardar</button>');
    if (!xrIv) xrIv = setInterval(xrTick, 1000);
  }
  function xrSetDone(reps) {
    xr.done.push({ reps: reps != null ? reps : xr.reps, load: xr.load || null });
    if (xr.done.length >= xr.c.sets) { xrFinish(); return; }
    startTimer(xr.rest, 'Descanso'); renderXr();
  }
  function xrFinish() {
    var c = xr.c; if (!xr.done.length) { xr = null; closeSheet(); return; }
    var tot = xr.done.reduce(function (a, d) { return a + d.reps; }, 0), mx = Math.max.apply(null, xr.done.map(function (d) { return d.load || 0; }));
    var item = { name: c.name, id: c.id || null, tm: !!c.tm, mode: 'f', sets: xr.done.length, reps: Math.round(tot / xr.done.length), load: mx || null, min: Math.max(1, Math.round((Date.now() - xr.start) / 60000)), real: true, ts: Date.now(), sid: curSid() };
    S.free = S.free || {}; (S.free[today()] = S.free[today()] || []).push(item);
    xr = null; clearInterval(xrIv); xrIv = null; save(); closeSheet(); renderToday(); toast('Ejercicio guardado · ' + item.sets + ' series');
  }
  /* ---------- sueño: semana, caras y recomendaciones ---------- */
  var GRADE_TXT = { bien: 'Bien', regular: 'Regular', mal: 'Mal' };
  function faceSVG(g, sz) {
    var col = g === 'bien' ? '#5fcf8a' : g === 'regular' ? '#f0b94a' : g === 'mal' ? '#ee6a5a' : '#555';
    var m = g === 'bien' ? 'M8 15 Q14 21 20 15' : g === 'regular' ? 'M9 17 L19 17' : g === 'mal' ? 'M8 19 Q14 13 20 19' : '';
    return '<svg class="face" width="' + (sz || 30) + '" height="' + (sz || 30) + '" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12" fill="' + (g ? col + '22' : 'none') + '" stroke="' + col + '" stroke-width="2"' + (g ? '' : ' stroke-dasharray="3 3"') + '/>' +
      (g ? '<circle cx="10" cy="11" r="1.6" fill="' + col + '"/><circle cx="18" cy="11" r="1.6" fill="' + col + '"/><path d="' + m + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linecap="round"/>' : '') + '</svg>';
  }
  function sleepWeekNow() { return TW.sleepWeek(S.sleep || [], weekDates(0)); }
  function lastNight(wk) {
    var l = null; wk.nights.forEach(function (n) { if (n.grade && n.date <= today()) l = n; });
    return l && l.date >= TW.ymd(TW.addDays(new Date(), -1)) ? l : null;
  }
  function sleepBannerHTML() {
    var wk = sleepWeekNow(), adv = TW.sleepAdvice(wk, lastNight(wk));
    if (adv.level !== 'mal' && adv.level !== 'regular') return '';
    return '<button class="sleepwarn ' + adv.level + '" data-a="sleepAdvice"><span>' + faceSVG(adv.level, 26) + '</span><span><b>' + adv.head + '</b><small>' + esc(adv.lines[0].split('. ')[0]) + '. Toca para ver.</small></span></button>';
  }
  function adviceHTML() {
    var wk = sleepWeekNow(), adv = TW.sleepAdvice(wk, lastNight(wk));
    return '<h3>Sueño y tu rutina</h3><div class="advh ' + (adv.level || '') + '">' + faceSVG(adv.level, 34) + '<b>' + adv.head + '</b></div>' +
      adv.lines.map(function (t) { return '<p class="meta">' + esc(t) + '</p>'; }).join('') +
      '<p class="meta"><em>Orientación práctica, no diagnóstico. <a href="https://pubmed.ncbi.nlm.nih.gov/33400856/" target="_blank" rel="noopener">Lamon 2021</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/20921542/" target="_blank" rel="noopener">Nedeltcheva 2010</a></em></p>' +
      '<button class="wide ghost" data-a="closeSheet">Cerrar</button>';
  }
  function weekDetailHTML() {
    var dates = weekDates(0), wk = sleepWeekNow(), prev = weekDates(-1).reduce(function (a, d) { return a + dayMinutes(d); }, 0), tot = 0;
    var rows = dates.map(function (d, i) {
      var m = dayMinutes(d), n = wk.nights[i]; tot += m;
      return '<tr><th>' + TW.DOW[i] + '</th><td>' + (m ? m + ' min' : '–') + '</td><td>' + (m ? '~' + dayKcal(d) : '–') + '</td><td>' + (weekKm([d]) ? '≈' + fmt1(weekKm([d])) : '–') + '</td><td>' + faceSVG(n.grade, 20) + ' ' + (n.grade ? fmt1(Math.round(n.dur / 6) / 10) + ' h' : '–') + '</td></tr>';
    }).join('');
    return '<h3>Detalle de la semana</h3><table class="b3t wtab"><thead><tr><th></th><th>Tiempo</th><th>Kcal</th><th>Km</th><th>Sueño</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="meta">' + (prev ? 'Semana pasada: ' + fmtMin(prev) + ' (' + (tot - prev >= 0 ? '+' : '') + (tot - prev) + ' min). ' : '') + 'Calorías y distancia son estimaciones; la distancia de caminata/trote sin dato usa un ritmo medio.</p>' +
      '<button class="wide ghost" data-a="sleepAdvice">Ver recomendaciones de sueño</button><button class="wide ghost" data-a="closeSheet">Cerrar</button>';
  }
  function sleepCardHTML() {
    var arr = S.sleep || [], d = today(), cur = arr.filter(function (x) { return x.date === d; })[0] || {}, r = TW.sleepScore(arr), res = '';
    if (r) {
      var isToday = r.last.date === d;
      var bars = r.parts.map(function (p) { return p.v == null ? '' : '<div class="ms"><span>' + p.k + '</span><div class="pbar small"><i style="width:' + p.v + '%"></i></div><b>' + p.v + '</b></div>'; }).join('');
      var mx = Math.max(600, r.series.reduce(function (a, x) { return Math.max(a, x.durMin); }, 0)), nb = r.series.map(function (x) {
        var ok = x.durMin >= 420 && x.durMin <= 540;
        return '<div class="slb"><i class="' + (ok ? 'ok' : '') + '" style="height:' + Math.round(x.durMin / mx * 100) + '%"></i><small>' + x.date.slice(8) + '</small></div>';
      }).join('');
      res = '<div class="slres"><div class="slbig"><small>' + (isToday ? 'Anoche' : 'Última noche · ' + r.last.date.slice(5)) + '</small><b>' + fmtDur(r.durMin) + '</b>' +
        '<span class="pill sl ' + r.label.toLowerCase() + '">Calidad ' + r.label + ' · ' + r.score + '</span></div>' +
        (r.circ ? '<p class="circ ' + (r.circ.label === 'Alineado' ? 'ok' : r.circ.label === 'En ajuste' ? 'mid' : 'bad') + '">Ritmo circadiano: <b>' + r.circ.label + '</b> (' + r.circ.score + '/100)</p>' : '<p class="meta">Ritmo circadiano: registra 3 noches para medirlo.</p>') +
        '<details class="more"><summary>Ver detalle del sueño</summary>' + bars + '<p class="lbl">Últimas noches (verde = 7–9 h)</p><div class="slbars">' + nb + '</div>' +
        '<p class="lbl">Tu aporte al objetivo</p>' + sleepGoalText(r) +
        '<p class="meta"><em>Estimación orientativa a partir de lo que registras (duración, regularidad, horario y cómo te sentiste); no es un diagnóstico.</em></p></details></div>';
    }
    return '<article class="card sleepcard"><h3>Sueño</h3>' + skyHTML() +
      '<label class="field">Fecha del registro<input type="date" id="sleepDate" value="' + d + '" max="' + d + '" min="' + TW.ymd(TW.addDays(new Date(), -13)) + '"></label>' +
      '<div class="grid2"><label class="field">Me acosté<input type="time" id="sleepBed" value="' + (cur.bed || '') + '"></label>' +
      '<label class="field">Me levanté<input type="time" id="sleepWake" value="' + (cur.wake || '') + '"></label></div>' +
      '<label class="field">Cómo me sentí al despertar<select id="sleepQ"><option value="1"' + (cur.q === 1 ? ' selected' : '') + '>Mal</option><option value="3"' + (cur.q == null || cur.q === 3 ? ' selected' : '') + '>Regular</option><option value="5"' + (cur.q === 5 ? ' selected' : '') + '>Bien</option></select></label>' +
      '<button class="wide" data-a="saveSleep">' + (cur.bed ? 'Actualizar sueño de hoy' : 'Registrar sueño') + '</button>' + res +
      '<details class="srcbox"><summary>Fuentes</summary><ul class="plain">' +
      '<li><a href="https://pubmed.ncbi.nlm.nih.gov/25979105/" target="_blank" rel="noopener">AASM y SRS 2015: 7 h o más de sueño regular</a></li>' +
      '<li><a href="https://pubmed.ncbi.nlm.nih.gov/20921542/" target="_blank" rel="noopener">Nedeltcheva 2010: sueño insuficiente y pérdida de grasa</a></li>' +
      '<li><a href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10782501/" target="_blank" rel="noopener">Windred 2024: regularidad del sueño y mortalidad</a></li></ul></details></article>';
  }

  /* ---------- HOY ---------- */
  /* Título con el nombre en inglés y el español en letra pequeña. */
  function photosHTML() {
    var ph = S.photos || [], last = ph[ph.length - 1];
    var days = last ? Math.floor((TW.parseYmd(today()) - TW.parseYmd(last.date)) / 86400000) : null;
    var due = !last || days >= 28;
    var msg = !last ? 'Aún no hay fotos. Toma la primera: de frente, misma luz y misma distancia.'
      : due ? 'Han pasado ' + days + ' días: toca tu foto de progreso (cada 4 semanas).'
      : 'Última foto hace ' + days + ' días. La próxima toca en ' + (28 - days) + ' días.';
    var cmp = ph.length >= 2 ? '<div class="grid2"><figure><img class="preview" src="' + ph[0].data + '" alt="Primera foto"><figcaption class="meta">Inicio · ' + ph[0].date + '</figcaption></figure>' +
      '<figure><img class="preview" src="' + last.data + '" alt="Última foto"><figcaption class="meta">Última · ' + last.date + '</figcaption></figure></div>' : (last ? '<img class="preview" src="' + last.data + '" alt="Foto">' : '');
    return '<div class="card"><h3>Fotos de progreso</h3><p class="meta">' + msg + '</p>' + cmp +
      '<label class="field">' + (due ? 'Tomar foto ahora' : 'Añadir foto') + '<input type="file" id="progPhoto" accept="image/*" capture="user"></label>' +
      '<p class="meta">La app guarda y compara las fotos en tu teléfono; no las analiza. Para una valoración, sube la foto a Claude junto con tu peso y cintura de ese día.</p></div>';
  }
  function addProgPhoto(file) {
    if (!file) return;
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var w = 480, h = Math.round(img.height * w / img.width), c = document.createElement('canvas');
      c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      S.photos = (S.photos || []).concat([{ date: today(), data: c.toDataURL('image/jpeg', 0.7) }]);
      save(); toast('Foto guardada'); renderProgress();
    };
    img.onerror = function () { toast('No se pudo leer la foto'); };
    img.src = url;
  }
  function isTimed(e) { return e.type === 'fuerza' && (e.prog === 'tiempo' || e.unit === 'seg' || (e.ladder && TW.LADDERS[e.ladder] && TW.LADDERS[e.ladder].unit === 'seg')); }

  /* Registro de serie: peso (1 toque), repeticiones prellenadas y guardar (1 toque). */
  function nearestIdx(loads, v) {
    if (v == null) return -1;
    var bi = 0; loads.forEach(function (x, k) { if (Math.abs(x - v) < Math.abs(loads[bi] - v)) bi = k; });
    return bi;
  }

  /* ---------- SEMANA ---------- */

  /* ---------- RUTA ---------- */

  /* ---------- PROGRESO ---------- */
  function lineSVG(series, label) {
    var all = []; series.forEach(function (s) { s.pts.forEach(function (p) { all.push(p.y); }); });
    if (!all.length) return '<p class="meta">Sin datos todavía.</p>';
    var W = 320, H = 150, P = 26, min = Math.min.apply(null, all), max = Math.max.apply(null, all), span = (max - min) || 1;
    var n = Math.max.apply(null, series.map(function (s) { return s.pts.length; }));
    var x = function (i) { return n < 2 ? W / 2 : P + i * (W - 2 * P) / (n - 1); };
    var y = function (v) { return H - P - (v - min) / span * (H - 2 * P); };
    var paths = series.map(function (s) {
      var d = s.pts.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.y).toFixed(1); }).join(' ');
      return '<path d="' + d + '" class="ln ' + (s.cls || '') + '"/>' + (s.dots ? s.pts.map(function (p, i) {
        return '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.y).toFixed(1) + '" r="3.5" class="dot"><title>' + esc(p.x) + ': ' + Math.round(p.y * 10) / 10 + '</title></circle>';
      }).join('') : '');
    }).join('');
    var first = series[0].pts[0] ? series[0].pts[0].x : '', lastPts = series[0].pts, last = lastPts[lastPts.length - 1] ? lastPts[lastPts.length - 1].x : '';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" role="img" aria-label="' + esc(label) + '">' + paths +
      '<text x="' + P + '" y="' + (H - 6) + '" class="ax">' + esc(first) + '</text>' +
      '<text x="' + (W - P) + '" y="' + (H - 6) + '" text-anchor="end" class="ax">' + esc(last) + '</text>' +
      '<text x="4" y="' + (P) + '" class="ax">' + Math.round(max * 10) / 10 + '</text>' +
      '<text x="4" y="' + (H - P) + '" class="ax">' + Math.round(min * 10) / 10 + '</text></svg>';
  }

  function fatTipsHTML(lw, pr) {
    var last = (S.body || []).filter(function (b) { return b.waist > 0; }).slice(-1)[0];
    var cint = last && last.waist >= 102 && !(S.profile && S.profile.sex === 'f') ? '<p class="note">Tu cintura de ' + last.waist + ' cm supera 102 cm: la cintura es el mejor indicador casero de grasa abdominal, así que mídela cada semana.</p>' : '';
    return '<div class="card fatcard"><h3>Grasa localizada</h3>' +
      '<p class="meta"><b>No se puede elegir de dónde se pierde.</b> Un metaanálisis de 37 comparaciones entrenando un solo lado del cuerpo no halló menos grasa en la zona entrenada (<a href="https://doi.org/10.5114/HM.2022.110373" target="_blank" rel="noopener">Ramírez-Campillo 2022</a>). Dónde baja primero depende de la genética, el sexo y la edad.</p>' + cint +
      '<details class="more"><summary>Qué sí funciona para el abdomen y las zonas rebeldes</summary><ul class="plain">' +
      '<li><b>Aeróbico regular</b>: el ejercicio aeróbico de intensidad moderada o alta redujo la grasa visceral en personas con sobrepeso (<a href="https://pubmed.ncbi.nlm.nih.gov/23409182/" target="_blank" rel="noopener">Vissers 2013</a>) y la cintura unos 3 cm (<a href="https://pubmed.ncbi.nlm.nih.gov/35383401/" target="_blank" rel="noopener">metaanálisis 2022</a>). Camina rápido o trota 3–5 veces por semana.</li>' +
      '<li><b>Fuerza</b>: también ayudó a reducir grasa visceral en hombres con menos de 40 % de grasa corporal (<a href="https://pubmed.ncbi.nlm.nih.gov/38031812/" target="_blank" rel="noopener">red de metaanálisis 2023</a>). Además conserva el músculo mientras bajas de peso.</li>' +
      '<li><b>Déficit moderado y constante</b>: 0,5–0,8 kg por semana. Más rápido suele costar músculo y se abandona antes.</li>' +
      '<li><b>Proteína</b>: ' + Math.round(lw * pr[0]) + '–' + Math.round(lw * pr[1]) + ' g/día repartidos en las comidas, para sostener el músculo.</li>' +
      '<li><b>Pasos diarios</b>: suma movimiento fuera del entrenamiento (caminar 7 000–10 000 pasos); es el gasto que más se pasa por alto.</li>' +
      '<li><b>Sueño, estrés y alcohol</b>: dormir menos de 7 h frena la pérdida de grasa; el alcohol aporta calorías vacías y favorece comer de más.</li>' +
      '<li><b>Mide bien</b>: cintura cada semana, a la misma hora y altura del ombligo, y fotos cada 2–4 semanas. La báscula sola no distingue grasa de músculo.</li>' +
      '<li><b>Ejercicios por zona</b>: sirven para desarrollar el músculo de esa zona (se notará más cuando baje la grasa), no para quemar la grasa que la cubre.</li></ul>' +
      '<p class="meta"><em>Orientación general, no es consejo médico. Si tienes enfermedades o tomas medicación, consulta antes de cambiar dieta o ejercicio.</em></p></details></div>'
  }
  function sleepHTML() {
    var st = TW.sleepStats(S.sleep || []);
    var info = '';
    if (st) {
      info = '<p class="meta">Últimos ' + st.nights + ' registros: promedio ' + st.avgH + ' h; última noche ' + st.lastH + ' h; hora de dormir varía ±' + st.bedSdMin + ' min.</p>' +
        (st.avgH < 7 ? '<p class="note">La AASM recomienda 7 horas o más de forma regular.</p>' : '') +
        (st.bedSdMin > 30 ? '<p class="note">Tu hora de dormir cambia mucho. Criterio práctico: intentar ±30 min.</p>' : '');
    }
    return '<div class="card"><h3>Sueño y ritmo</h3>' +
      '<label class="field">Fecha del registro<input type="date" id="sleepDate" value="' + today() + '" max="' + today() + '" min="' + TW.ymd(TW.addDays(new Date(), -13)) + '"></label>' +
      '<div class="grid2"><label class="field">Hora de dormir<input type="time" id="sleepBed"></label>' +
      '<label class="field">Hora de despertar<input type="time" id="sleepWake"></label>' +
      '<label class="field">Cómo dormiste<select id="sleepQ"><option value="3">Regular</option><option value="1">Mal</option><option value="5">Bien</option></select></label></div>' +
      '<button class="ghost" data-a="saveSleep">Registrar sueño</button>' + info +
      '<p class="lbl">Buenas prácticas</p><ul class="plain">' +
      '<li>Mantén la misma hora de despertar, incluso los fines de semana.</li>' +
      '<li>Expón los ojos a luz natural en la mañana y evita pantallas y cafeína las horas previas a dormir.</li>' +
      '<li>Ajusta la hora de dormir 15–30 min por semana hasta llegar a 7 h o más.</li>' +
      '</ul>' +
      '<p class="lbl">Cuándo consultar a un médico</p><p class="meta">Con sueño corto y cansancio diurno, conviene revisar apnea del sueño. Consulta si roncas fuerte, notas pausas en la respiración mientras duermes o tienes somnolencia que afecta tu día.</p>' +
      '<p class="lbl">Cuestionario STOP-BANG (marca lo que aplique)</p><div class="checks">' +
      [['snore', 'Ronquido fuerte'], ['tired', 'Cansancio o sueño durante el día'], ['observed', 'Te han visto dejar de respirar al dormir'], ['bp', 'Presión alta (tratada o diagnosticada)'], ['bmi', 'IMC mayor a 35'], ['age', 'Mayor de 50 años'], ['neck', 'Cuello mayor a 40 cm'], ['male', 'Hombre']].map(function (q) {
        return '<label class="check"><input type="checkbox" data-group="stop" value="' + q[0] + '"> ' + q[1] + '</label>';
      }).join('') + '</div><button class="ghost" data-a="stopBang">Calcular riesgo</button>' +
      '<p class="meta">Un puntaje de 3 o más indica riesgo alto de apnea y amerita evaluación médica. Es un cuestionario de cribado, no un diagnóstico.</p>' +
      '</div>';
  }
  function stopBang() {
    var n = view.querySelectorAll('input[data-group="stop"]:checked').length;
    toast('STOP-BANG: ' + n + ' de 8' + (n >= 3 ? '. Riesgo alto: consulta médica para evaluar apnea del sueño.' : '. Riesgo bajo según este cribado.'));
  }
  function saveSleep() {
    var bed = $('#sleepBed').value, wake = $('#sleepWake').value, q = Number($('#sleepQ').value);
    if (!bed || !wake) { toast('Ingresa hora de dormir y de despertar'); return; }
    var dEl = $('#sleepDate'), d = dEl && dEl.value && dEl.value <= today() ? dEl.value : today();
    S.sleep = (S.sleep || []).filter(function (x) { return x.date !== d; });
    S.sleep.push({ date: d, bed: bed, wake: wake, q: q });
    save(); route(); toast('Sueño registrado');
  }
  function saveBody() {
    var kg = Number($('#bodyKg').value), waist = Number($('#bodyWaist').value) || null;
    var hipEl = $('#bodyHip'), hip = hipEl ? Number(hipEl.value) || null : null, neck = Number($('#bodyNeck').value) || null, arm = Number($('#bodyArm').value) || null, bf = Number($('#bodyBf').value) || null;
    if (!(kg > 0)) { toast('Ingresa un peso válido'); return; }
    var d = today(), e = { date: d, kg: kg, waist: waist };
    if (hip) e.hip = hip; if (neck) e.neck = neck; if (arm) e.arm = arm; if (bf) e.bf = bf;
    S.body = S.body.filter(function (b) { return b.date !== d; });
    S.body.push(e);
    save(); route(); toast('Medidas registradas');
  }
  function saveTest() {
    var v = Number($('#testVal').value);
    if (!isFinite(v)) { toast('Ingresa un valor'); return; }
    S.tests.push({ date: today(), name: 'sitreach', value: v });
    save(); renderProgress(); toast('Prueba guardada');
  }

  /* ---------- BIBLIOTECA ---------- */

  /* ---------- Biblioteca: mapa muscular, ejercicios por área y recuperación ---------- */
  function setStatus(id, st) {
    var prev = TW.status(S, id);
    S.status[id] = st;
    if (st === 'activo') { activate(id); delete S.autoPaused[id]; }
    if (st === 'pausa' || st === 'descartado') {
      S.week.forEach(function (d) { d.exs = d.exs.filter(function (x) { return x !== id; }); });
    }
    save(); route();
    if (prev !== st) toast(st === 'activo' ? 'Activado' : st === 'pausa' ? 'En pausa' : st === 'descartado' ? 'Descartado' : 'Disponible');
  }
  function openCustomForm() {
    var o = function (T, no) { return Object.keys(T).filter(function (k) { return k !== no; }).map(function (k) { return '<option value="' + k + '">' + esc(eqName2(T[k])) + '</option>'; }).join(''); }, ch = function (g, T) { return '<div class="checks">' + Object.keys(T).map(function (k) { return '<label class="check"><input type="checkbox" data-group="' + g + '" value="' + k + '"> ' + esc(eqName2(T[k])) + '</label>'; }).join('') + '</div>'; };
    openSheet('<h3>Ejercicio propio</h3><label class="field">Nombre<input name="name" maxlength="60"></label><div class="grid2"><label class="field">Tipo<select name="type">' + o(TW.TYPES) + '</select></label><label class="field">Se mide en<select name="prog">' + o(TW.PROGS, 'ladder') + '</select></label><label class="field">Series<input type="number" min="1" max="8" name="sets" value="3"></label><label class="field">Descanso (s)<input type="number" min="0" name="rest" value="60"></label><label class="field">Reps o seg. mín.<input type="number" min="1" name="rmin" value="8"></label><label class="field">Reps o seg. máx.<input type="number" min="1" name="rmax" value="12"></label></div>' +
      '<p class="lbl">Músculo principal y de apoyo, en orden de lista</p>' + ch('muscles', TW.MUSCLES) + '<details class="more"><summary>Equipo, patrón y técnica</summary>' + ch('equip', TW.EQUIPMENT) + '<div class="grid2"><label class="field">Patrón<select name="pattern"><option value="">Automático</option>' + o(TW.PATTERNS) + '</select></label><label class="field">Dificultad<select name="diff"><option value="1">Básico</option><option value="2">Intermedio</option><option value="3">Avanzado</option></select></label></div><label class="field">Nota técnica<textarea name="note" rows="2" maxlength="240"></textarea></label></details><button class="wide" data-a="saveCustom">Guardar ejercicio</button>');
  }
  function eqName2(t) { return String(t).split(' (')[0]; }
  function saveCustom() {
    var v = collect($('#sheetBody'));
    if (!v.name || !v.name.trim()) { toast('Ponle un nombre'); return; }
    var ms = v.muscles || []; if (!ms.length) { ms = [v.type === 'cardio' ? 'cardio' : v.type === 'flex' ? 'movilidad' : 'cuerpo_completo']; } v.muscles = ms; if (!v.pattern) v.pattern = v.type === 'cardio' ? 'cardio' : v.type === 'flex' ? 'flexibilidad' : ms[0] === 'abdomen' ? 'core' : 'aislamiento';
    var rmin = Math.max(1, Number(v.rmin) || 1), rmax = Math.max(rmin, Number(v.rmax) || rmin);
    var e = TW.makeEx({
      id: 'c_' + Date.now(), name: v.name.trim(), pattern: v.pattern, type: v.type, prog: v.prog,
      unit: v.prog === 'tiempo' ? 'seg' : 'reps', range: [rmin, rmax], sets: TW.clamp(Number(v.sets) || 3, 1, 6),
      rest: Math.max(0, Number(v.rest) || 0), diff: Number(v.diff) || 1, muscles: v.muscles || [], equip: v.equip || [],
      goals: TW.ALL_GOALS.slice(), positions: v.type === 'flex' ? [{ name: v.name.trim(), sec: Math.max(20, rmax) }] : null, note: (v.note || '').trim() || 'Sin nota técnica.', custom: true, minutes: 20
    });
    S.custom.push(e); S.status[e.id] = 'disponible';
    save(); toast('Ejercicio creado'); if (fr) { fr.t = 'propios'; if (fr.sel.indexOf(e.id) < 0 && TW.hasEquip(S, e)) fr.sel.push(e.id); freeSheet(); return; } closeSheet(); route();
  }

  /* ---------- AJUSTES ---------- */
  function acc(t, sub, body, open) { return '<details class="card acc"' + (open ? ' open' : '') + '><summary><b>' + t + '</b><small>' + sub + '</small></summary>' + body + '</details>'; }
  function opt(list, cur) { return list.map(function (x) { return '<option value="' + x[0] + '"' + (String(x[0]) === String(cur) ? ' selected' : '') + '>' + x[1] + '</option>'; }).join(''); }
  function painChips(r) { var z = S.profile.pains || []; return '<div class="pchips">' + Object.keys(TW.PAINS).map(function (k) { return '<button type="button" class="pchip' + (z.indexOf(k) >= 0 ? ' sel' : '') + '" data-a="painT" data-z="' + k + '" data-r="' + r + '">' + TW.PAINS[k] + '</button>'; }).join('') + '</div>'; }
  function renderSettings() {
    var p = S.profile, a = S.assess || {}, on = Object.keys(S.equipment).filter(function (k) { return S.equipment[k].on; }).length;
    var eq = Object.keys(TW.EQUIPMENT).filter(function (k) { return TW.LOADABLE.indexOf(k) >= 0 && k !== 'discos'; }).map(function (k) { var x = S.equipment[k] || { loads: [] }, lv = x.loads && x.loads.length ? x.loads : (TW.PRESET_LOADS[k] || []); return '<label class="field">' + TW.EQUIPMENT[k] + ' (kg)<input name="load_' + k + '" value="' + lv.join(', ') + '" placeholder="Ej: 2, 4, 6"></label>'; }).join('');
    view.innerHTML = '<section class="page"><h2 class="title">Ajustes</h2>' + acctHTML() +
      acc('Entrenamiento', (p.days || 4) + ' días · ' + (p.minutes || 20) + ' min', '<label class="field">Objetivo<select name="goal">' + opt(TW.ALL_GOALS.map(function (g) { return [g, TW.GOALS[g]]; }), p.goal) + '</select></label><div class="grid2"><label class="field">Días por semana<select name="days">' + opt([3, 4, 5, 6].map(function (d) { return [d, d]; }), p.days) + '</select></label><label class="field">Minutos por sesión<select name="minutes">' + opt([20, 25, 30, 35, 40, 45, 50, 60].map(function (d) { return [d, d]; }), p.minutes || 20) + '</select></label><label class="field">Cardio semanal (min)<select name="cardioGoal">' + opt([60, 75, 90, 105, 120, 135, 150].map(function (d) { return [d, d]; }), TW.cardioGoal(S)) + '</select></label><label class="field">Saltos y trote<select name="lowImpact">' + opt([['si', 'Evitar'], ['no', 'Permitir']], TW.lowImpact(S) ? 'si' : 'no') + '</select></label><label class="field">Series alternadas<select name="alt">' + opt([['si', 'Sí'], ['no', 'No']], TW.ALT ? 'si' : 'no') + '</select></label></div><p class="lbl">Molestias habituales</p>' + painChips('set') + '<button class="wide" data-a="saveTrain">Guardar</button>', true) +
      acc('Equipo', on + ' activos', myEquipHTML().replace(/^<div class="card"><h3>Mi equipo<\/h3>/, '<div>') + '<p class="lbl">Cargas disponibles</p>' + eq + '<details class="more"><summary>Leer pesos desde una foto</summary>' + equipScanHTML() + '</details><button class="wide ghost" data-a="saveLoads">Guardar cargas</button><p class="meta">' + TW.BANDS_NOTE + '</p>') +
      acc('Perfil', fmt1(TW.metric(S, 'peso')) + ' kg · ' + p.height + ' cm', '<label class="field">Nombre<input name="name" maxlength="30" value="' + esc(p.name || '') + '"></label><div class="grid2"><label class="field">Estatura (cm)<input type="number" name="height" value="' + p.height + '"></label><label class="field">Edad<input type="number" name="age" value="' + p.age + '"></label><label class="field">Peso objetivo (kg)<input type="number" step="0.1" name="targetKg" value="' + (p.targetKg || '') + '"></label><label class="field">Sexo<select name="sex">' + opt([['m', 'Hombre'], ['f', 'Mujer']], p.sex || 'm') + '</select></label><label class="field">Cuello (cm)<input type="number" step="0.5" name="neck" value="' + (p.neck || '') + '"></label><label class="field">Brazo (cm)<input type="number" step="0.5" name="arm" value="' + (p.arm || '') + '"></label></div><button class="wide" data-a="saveProfile">Guardar perfil</button>') +
      acc('Nivel', levelName(), '<p class="meta">Tus mejores marcas con técnica limpia.</p><div class="grid2">' + Object.keys(TW.ASSESS).map(function (k) { return '<label class="field">' + TW.ASSESS[k] + '<input type="number" min="0" name="as_' + k + '" value="' + (a[k] || 0) + '"></label>'; }).join('') + '</div><button class="wide ghost" data-a="saveAssess">Guardar y reajustar escaleras</button><div class="grid2"><label class="field">Proteína mín. (g/kg)<input type="number" step="0.1" name="pmin" value="' + S.settings.protein[0] + '"></label><label class="field">Proteína máx. (g/kg)<input type="number" step="0.1" name="pmax" value="' + S.settings.protein[1] + '"></label></div><input type="hidden" name="volMax" value="' + S.settings.volMax + '"><button class="wide ghost" data-a="saveRanges">Guardar rangos</button>') +
      acc('Sonido y voz', S.settings.mute ? 'En silencio' : S.settings.voice ? 'Tonos y voz' : 'Tonos', '<label class="check"><input type="checkbox" id="sSnd"' + (S.settings.mute ? '' : ' checked') + '> Tonos del cronómetro</label><label class="check"><input type="checkbox" id="sVoz"' + (S.settings.voice ? ' checked' : '') + '> Voz guía durante la sesión</label>') +
      acc('Fundamentos', 'Ejercicio, sueño, nutrición', '<p class="meta">Qué estudios respaldan lo que Titan propone y qué no se sabe con certeza.</p><button class="wide ghost" data-a="evOpen">Ver fundamentos</button>') +
      acc('Respaldo', S.lastBackup ? 'Último: ' + niceDate(S.lastBackup) : 'Aún sin respaldo', '<p class="meta">Todo vive en este teléfono. Haz un respaldo cada semana o antes de cambiar de equipo.</p><button class="wide" data-a="exportJson">Descargar respaldo</button><div class="grid2"><button class="ghost" data-a="importPick">Restaurar</button><button class="ghost" data-a="exportCsv">Exportar CSV</button></div><input type="file" id="importFile" accept="application/json,.json" hidden><button class="wide ghost danger" data-a="resetAll">Borrar todos los datos</button>') +
      acc('Glosario', 'Términos de entrenamiento y sueño', '<dl class="gloss">' + TW.GLOSSARY.map(function (g) { return '<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd>'; }).join('') + '</dl>') +
      '<article class="card"><div class="card-h"><div><b>Titan <span id="verNow">…</span></b><p class="meta">Se actualiza sola al abrirla con internet.</p></div><button class="ghost sm" data-a="updateApp">Buscar actualización</button></div></article>' +
      '<p class="meta">Titan no da recomendaciones médicas. Si tienes una enfermedad, dolor persistente o tomas medicación, consulta antes de cambiar tu entrenamiento o alimentación. Figura 3D basada en MakeHuman (CC0).</p></section>';
    installedVersion().then(function (v) { var el = $('#verNow'); if (el) el.textContent = v; });
  }
  function saveTrain() {
    var v = collect(view), p = S.profile, old = [p.days, p.minutes, p.goal].join(); p.goal = v.goal; p.days = Number(v.days); p.minutes = Number(v.minutes); p.lowImpact = v.lowImpact !== 'no'; S.settings.cardioGoal = Number(v.cardioGoal); S.settings.alt = v.alt !== 'no'; TW.ALT = S.settings.alt;
    save(); renderSettings(); toast('Entrenamiento guardado'); if (old !== [p.days, p.minutes, p.goal].join()) newPlanSheet();
  }
  function saveLoads() { document.querySelectorAll('input[name^="load_"]').forEach(function (i) { var k = i.name.slice(5), x = S.equipment[k] || (S.equipment[k] = { on: false, loads: [] }); x.loads = parseLoads(i.value); }); save(); toast('Cargas guardadas'); }
  /* ---------- Actualización manual desde GitHub Pages ---------- */
  function installedVersion() {
    if (!window.caches) return Promise.resolve('—');
    return caches.keys().then(function (ks) { var k = ks.filter(function (x) { return x.indexOf('titan-workout-') === 0; })[0]; return k ? k.replace('titan-workout-', '') : '—'; }).catch(function () { return '—'; });
  }
  function updateApp() {
    if (!navigator.onLine) { toast('Sin conexión: conéctate a internet e inténtalo de nuevo'); return; }
    var btn = document.querySelector('[data-a="updateApp"]'); if (btn) { btn.disabled = true; btn.textContent = 'Buscando…'; }
    var cur = '—', latest = '—', assets = ['./', './index.html', './styles.css'];
    installedVersion().then(function (v) { cur = v; return fetch('sw.js?x=' + Date.now(), { cache: 'no-store' }); })
      .then(function (r) { if (!r.ok) throw new Error('http'); return r.text(); })
      .then(function (t) {
        var m = /titan-workout-(v\d+)/.exec(t); latest = m ? m[1] : '—';
        var list = t.match(/'\.\/[^']+'/g); if (list) assets = list.map(function (x) { return x.slice(1, -1); });
        return Promise.all(assets.map(function (u) { return fetch(u, { cache: 'reload' }).catch(function () {}); }));
      })
      .then(function () { return window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : null; })
      .then(function () { return navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }) : null; })
      .then(function () {
        toast(cur === latest ? 'Ya tienes la versión ' + latest + '. Recargando…' : 'Actualizando ' + cur + ' → ' + latest + '…');
        setTimeout(function () { location.replace(location.pathname + '?u=' + Date.now() + '#ajustes'); }, 1200);
      })
      .catch(function () { if (btn) { btn.disabled = false; btn.textContent = 'Buscar y descargar actualización'; } toast('No se pudo buscar la actualización. Revisa tu internet.'); });
  }
  function saveProfile() {
    var v = collect(view); Object.assign(S.profile, { name: (v.name || '').trim(), height: v.height || S.profile.height, age: v.age || S.profile.age, targetKg: v.targetKg || null, neck: v.neck || null, arm: v.arm || null, sex: v.sex === 'f' ? 'f' : 'm' });
    save(); toast('Perfil guardado'); renderSettings();
  }
  function saveAssess() {
    if (!confirm('Esto reinicia el paso de las escaleras según tu nueva evaluación. ¿Continuar?')) return;
    var v = collect(view);
    S.assess = {};
    Object.keys(TW.ASSESS).forEach(function (k) { S.assess[k] = Math.max(0, Number(v['as_' + k]) || 0); });
    S.exProg = {};
    save(); renderSettings(); toast('Escaleras reiniciadas');
  }
  function saveRanges() {
    var v = collect(view);
    S.settings.volMax = Math.max(1, Number(v.volMax) || 20);
    S.settings.protein = [Number(v.pmin) || 1.6, Number(v.pmax) || 2.2];
    save(); toast('Rangos guardados');
  }
  function csvCell(v) { var s = v == null ? '' : String(v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function exportCsv() {
    var rows = [['tipo', 'fecha', 'ejercicio', 'serie', 'reps_o_seg', 'carga_kg', 'rpe', 'km', 'min', 'fc', 'ritmo', 'peso_kg', 'cintura_cm']];
    S.logs.forEach(function (l) {
      var e = TW.getEx(S, l.ex), name = e ? e.name : l.ex;
      (l.sets || []).forEach(function (s, i) {
        if (s) rows.push(['fuerza', l.date, name, i + 1, s.reps, s.load, s.rpe, '', '', '', '', '', '']);
      });
      if (l.cardio) rows.push(['cardio', l.date, name, '', '', '', l.cardio.rpe, l.cardio.km, l.cardio.min, l.cardio.hr, l.cardio.pace, '', '']);
    });
    S.body.forEach(function (b) { rows.push(['cuerpo', b.date, '', '', '', '', '', '', '', '', '', b.kg, b.waist]); });
    var text = '﻿' + rows.map(function (r) { return r.map(csvCell).join(';'); }).join('\n');
    download('titan-workout-' + today() + '.csv', text, 'text/csv;charset=utf-8');
  }
  function exportJson() {
    S.lastBackup = today(); save(); download('titan-backup-' + today() + '.json', JSON.stringify(S), 'application/json');
  }
  function importFile(file) {
    if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var data = JSON.parse(r.result);
        if (!data || typeof data !== 'object' || !('logs' in data)) throw new Error('formato');
        S = Object.assign(defaults(), data); regEquip();
        save().then(function () { toast('Respaldo importado'); route(); });
      } catch (err) { toast('El archivo no es un respaldo válido'); }
    };
    r.readAsText(file);
  }
  function resetAll() {
    if (!confirm(TW.cloud.user ? '¿Borrar todos los datos de este teléfono y de tu cuenta? No se puede deshacer.' : '¿Borrar todos los datos de este teléfono? No se puede deshacer.')) return;
    S = defaults(); W = null;
    save().then(function () { location.hash = '#config'; });
  }

  /* ---------- ASISTENTE (4 pasos) ---------- */
  function renderWizard() {
    if (!W) W = { step: 1, week: null }; var s = W.step, body = '', pf = S.profile || {}, T = ['Tu objetivo', 'Tu equipo', 'Tu nivel', 'Tu semana'];
    if (s === 1) body = (TW.cloud.on && !TW.cloud.user ? '<button class="wide gbtn" data-a="acIn">Ya tengo cuenta · Google</button>' : '') + '<p class="meta">Con esto preparo tu primera semana y una fecha realista para tu meta.</p><label class="field">Nombre<input name="name" maxlength="30" autocomplete="given-name" value="' + esc(pf.name || (TW.cloud.user && TW.cloud.user.name || '').split(' ')[0]) + '"></label><div class="grid2"><label class="field">Peso (kg)<input type="number" step="0.1" name="weight" value="' + (pf.weight || '') + '"></label><label class="field">Peso objetivo (kg)<input type="number" step="0.1" name="targetKg" value="' + (pf.targetKg || '') + '"></label><label class="field">Estatura (cm)<input type="number" name="height" value="' + (pf.height || '') + '"></label><label class="field">Edad<input type="number" name="age" value="' + (pf.age || '') + '"></label><label class="field">Cintura (cm, opcional)<input type="number" step="0.5" name="waist" value="' + (pf.waist || '') + '"></label><label class="field">Sexo<select name="sex">' + opt([['m', 'Hombre'], ['f', 'Mujer']], pf.sex || 'm') + '</select></label></div><label class="field">Objetivo<select name="goal">' + opt(TW.ALL_GOALS.map(function (g) { return [g, TW.GOALS[g]]; }), pf.goal || 'definicion') + '</select></label><div class="grid2"><label class="field">Días por semana<select name="days">' + opt([3, 4, 5, 6].map(function (d) { return [d, d]; }), pf.days || 4) + '</select></label><label class="field">Minutos por sesión<select name="minutes">' + opt([20, 25, 30, 40, 50, 60].map(function (d) { return [d, d]; }), pf.minutes || 20) + '</select></label></div><p class="lbl">Molestias habituales</p><div class="checks">' + Object.keys(TW.PAINS).map(function (k) { return '<label class="check"><input type="checkbox" data-group="pains" value="' + k + '"' + ((pf.pains || []).indexOf(k) >= 0 ? ' checked' : '') + '> ' + TW.PAINS[k] + '</label>'; }).join('') + '</div><label class="check"><input type="checkbox" name="jump"' + (pf.lowImpact === false ? ' checked' : '') + '> Incluir saltos y trote</label><label class="check"><input type="checkbox" name="notice"> Entiendo que la app no da recomendaciones médicas</label><button class="wide ghost" data-a="importPick">Ya tengo un respaldo</button><input type="file" id="importFile" accept="application/json,.json" hidden>';
    else if (s === 2) body = '<p class="meta">Toca lo que tienes en casa.</p><div class="eqgrid">' + Object.keys(TW.EQUIPMENT).map(function (k) { var x = S.equipment[k]; return '<button class="eqtile' + (x && x.on ? ' on' : '') + '" data-a="toggleEq" data-k="' + k + '" aria-pressed="' + !!(x && x.on) + '">' + TW.equipIcon(k, 40) + '<span>' + esc(eqName(k)) + '</span></button>'; }).join('') + '</div><p class="meta">Las cargas exactas se ajustan luego en Ajustes.</p>';
    else if (s === 3) body = '<p class="meta">Repeticiones con técnica limpia. Si no sabes, deja 0: la app ajusta sola con tus primeras sesiones.</p><div class="grid2">' + Object.keys(TW.ASSESS).map(function (k) { return '<label class="field">' + TW.ASSESS[k] + '<input type="number" min="0" name="as_' + k + '" value="' + ((S.assess || {})[k] || 0) + '"></label>'; }).join('') + '</div>';
    else body = W.week.map(function (d, i) { var inf = TW.dayInfo(S, d); return inf.exs.length ? '<div class="npd"><p><b>' + TW.DOW_FULL[i] + '</b> · ' + esc(inf.name) + ' · ~' + TW.sessionMin(inf.exs) + ' min</p><div class="npr">' + inf.exs.map(function (e) { return '<figure>' + exFig(e, 'np') + '<figcaption>' + esc(e.name) + '</figcaption></figure>'; }).join('') + '</div></div>' : ''; }).join('') + '<p class="meta">Los otros días: caminata y movilidad guiada. Podrás cambiar cualquier ejercicio en Plan.</p>';
    view.innerHTML = '<section class="wiz page"><div class="wzb">' + T.map(function (t, i) { return '<i class="' + (i < s ? 'd' : '') + '"></i>'; }).join('') + '</div><h2 class="title">' + T[s - 1] + '</h2>' + body + '<div class="row between"><button class="ghost" data-a="wizPrev"' + (s === 1 ? ' disabled' : '') + '>Atrás</button><button data-a="wizNext">' + (s === 4 ? 'Empezar' : 'Siguiente') + '</button></div></section>';
  }
  function wizNext() {
    var s = W.step;
    if (s === 1) {
      var v = collect(view); if (!(v.weight > 0) || !(v.height > 0) || !(v.age > 0)) { toast('Completa peso, estatura y edad'); return; } if (v.age < 18) { toast('Titan está pensada para mayores de 18 años'); return; } if (v.targetKg && v.targetKg < TW.healthyKg(v.height)) { toast('Ese peso objetivo es bajo para tu estatura: mínimo ' + TW.healthyKg(v.height) + ' kg'); return; } if (!v.notice) { toast('Confirma el aviso para continuar'); return; }
      S.profile = Object.assign({ exp: 'principiante', bodyType: 'mixto' }, S.profile || {}, { name: (v.name || '').trim(), weight: v.weight, height: v.height, age: v.age, days: Number(v.days) || 4, minutes: Math.max(TW.DAY_MIN, Number(v.minutes) || 20), goal: v.goal, targetKg: v.targetKg || null, waist: v.waist || null, sex: v.sex === 'f' ? 'f' : 'm', pains: v.pains || [], lowImpact: !v.jump });
      if (!S.body.length) S.body.push({ date: today(), kg: v.weight, waist: v.waist || null }); S.notice = true; W.step = 2;
    } else if (s === 2) W.step = 3;
    else if (s === 3) { var a = collect(view); S.assess = {}; Object.keys(TW.ASSESS).forEach(function (k) { S.assess[k] = Math.max(0, Number(a['as_' + k]) || 0); }); S.exProg = {}; W.week = TW.proposeWeek(S); W.step = 4; }
    else { S.week = W.week; S.week.forEach(function (d) { d.exs.forEach(activate); }); S.phases = TW.defaultPhases(S); S.v33 = 1; save(); W = null; location.hash = '#hoy'; return; }
    save(); renderWizard(); window.scrollTo(0, 0);
  }
  var STEPS = ['Perfil', 'Equipo', 'Evaluación de nivel', 'Revisión', 'Análisis corporal'];

  /* ---------- escaneo del equipo por foto (OCR en el navegador) ---------- */
  var scanPreview = null, tessPromise = null;
  var EQUIP_RULES = {
    mancuernas: /mancuern|dumbbell|pesas? de mano/,
    barra: /\bbarra\b|barbell/,
    discos: /\bdiscos?\b|plate/,
    barra_dominadas: /dominad|pull.?up|chin.?up/,
    banda_rosa: /banda.*rosa|rosa|pink/,
    banda_turquesa: /banda.*turquesa|turquoise|turquesa|celeste/,
    cuerda_saltar: /cuerda|rope|jump/,
    bicicleta: /bicicleta|\bbici\b|\bbike\b|cycle/,
    kettlebell: /kettlebell|pesa rusa|\bkb\b/,
    banco: /\bbanco\b|\bbench\b/,
    mochila: /mochila|backpack/
  };
  function equipScanHTML() {
    return '<div class="scan"><label class="field">Foto del equipo (opcional)<input type="file" id="equipPhoto" accept="image/*" capture="environment"></label>' +
      (scanPreview ? '<img class="preview" src="' + scanPreview + '" alt="Foto del equipo">' : '') +
      '<p id="scanMsg" class="meta">Toma una foto de tu equipo. La app intentará leer los pesos y marcar lo que reconozca; revisa antes de guardar.</p></div>';
  }
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (!tessPromise) {
      tessPromise = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
        s.onload = function () { resolve(window.Tesseract); };
        s.onerror = function () { tessPromise = null; reject(new Error('cdn')); };
        document.head.appendChild(s);
      });
    }
    return tessPromise;
  }
  function fileToDataURL(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }
  function shrink(dataURL, max) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var m = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * m); c.height = Math.round(img.height * m);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = dataURL;
    });
  }
  /* Marca el equipo reconocido y añade los pesos leídos a los campos de carga; el usuario confirma al guardar. */
  function applyEquipScan(text) {
    var t = text.toLowerCase(), keys = [], labels = [], nums = [], m;
    Object.keys(EQUIP_RULES).forEach(function (k) { if (EQUIP_RULES[k].test(t)) keys.push(k); });
    var re = /(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kg|kgs|lb|lbs)?/gi;
    while ((m = re.exec(text))) {
      var v = Number(m[1].replace(',', '.'));
      if (v >= 1 && v <= 100) nums.push(v);
    }
    var loads = Array.from(new Set(nums)).sort(function (a, b) { return a - b; });
    var applied = false;
    keys.forEach(function (k) {
      var x = S.equipment[k] || (S.equipment[k] = { on: false, loads: TW.PRESET_LOADS[k] || [] }), tl = document.querySelector('.eqtile[data-k="' + k + '"]');
      x.on = true; save(); if (tl) tl.classList.add('on');
      labels.push(TW.EQUIPMENT[k]);
      var inp = document.querySelector('input[name="load_' + k + '"]');
      if (inp && loads.length) {
        inp.value = parseLoads(parseLoads(inp.value).concat(loads).join(',')).join(', ');
        applied = true;
      }
    });
    return { labels: labels, loads: loads, applied: applied };
  }
  async function scanEquipPhoto(file) {
    if (!file) return;
    var setMsg = function (t) { var el = $('#scanMsg'); if (el) el.textContent = t; };
    setMsg('Preparando la foto…');
    try {
      scanPreview = await shrink(await fileToDataURL(file), 1280);
      var box = document.querySelector('.scan');
      var img = box.querySelector('.preview') || document.createElement('img');
      img.className = 'preview'; img.alt = 'Foto del equipo'; img.src = scanPreview;
      if (!img.parentNode) box.insertBefore(img, $('#scanMsg'));
    } catch (err) { setMsg('No pude abrir la foto. Intenta de nuevo.'); return; }
    setMsg('Leyendo pesos… la primera vez descarga el reconocimiento de texto.');
    try {
      var T = await loadTesseract();
      var res = await T.recognize(scanPreview, 'spa+eng');
      var r = applyEquipScan(res.data.text || '');
      var parts = [];
      if (r.labels.length) parts.push('Reconocí: ' + r.labels.join(', ') + '.');
      if (r.loads.length && !r.applied) parts.push('Leí los números ' + r.loads.join(', ') + ' kg, pero no sé a qué equipo pertenecen: escríbelos tú.');
      if (r.applied) parts.push('Pesos añadidos a las cargas.');
      setMsg((parts.join(' ') || 'No reconocí equipo ni pesos con claridad. Marca el equipo y escribe las cargas a mano.') + ' Revisa antes de guardar.');
    } catch (err) {
      setMsg('No pude leer la foto (¿hay conexión?). Marca el equipo y escribe las cargas a mano.');
    }
  }

  /* ---------- acciones ---------- */
  var ACT = {
    libZ: function (el, d) { var x = el.parentNode.scrollLeft; lib.z = d.z || null; renderLibrary(); var r = document.querySelector('.zrow'); if (r) r.scrollLeft = x; },
    freeNew: function () { fr = { t: null, m: null, sel: [] }; freeSheet(); }, frType: function (el, d) { fr.t = d.t; freeSheet(); }, frBack: function () { fr.t = null; freeSheet(); }, frMus: function (el, d) { fr.m = fr.m === d.m ? null : d.m; freeSheet(); },
    frPick: function (el, d) { var i = fr.sel.indexOf(d.ex); if (i >= 0) fr.sel.splice(i, 1); else fr.sel.push(d.ex); fr.keep = true; freeSheet(); }, frAct: function () { actCtx = { t: 'ciclismo', min: 30, km: 0 }; renderActSheet(); },
    frGo: function () { var it = fr.sel.map(function (id) { activate(id); var e = TW.getEx(S, id); return { e: e, sets: Math.min(8, e.sets + (doneSets(e) >= e.sets ? doneSets(e) : 0)) }; }); fr = null; closeSheet(); startSession('free', it); },
    dose: function (el, d) { var e = TW.setDose(S, d.ex, d.k, Number(d.d)); save(); var b = $('#doseBox'); if (b) { var t = document.createElement('div'); t.innerHTML = doseHTML(e); b.replaceWith(t.firstChild); } }, doseReset: function (el, d) { delete S.dose[d.ex]; save(); openInfo(d.ex); },
    goalOpen: goalSheet, goalSave: function () { var k = Number($('#gKg').value) || null, f = TW.healthyKg(S.profile.height); if (k && k < f) { toast('Es bajo para tu estatura: mínimo ' + f + ' kg'); return; } S.profile.goal = $('#gGoal').value; S.profile.targetKg = k; S.phases = TW.defaultPhases(S, S.phases[0] && S.phases[0].start); save(); if (location.hash === '#hoy' || !location.hash) renderToday(); goalSheet(); toast('Meta guardada'); },
    goNut: function () { prTab = 'nut'; location.hash = '#progreso'; }, nutHide: function () { S.settings.noKcal = !S.settings.noKcal; save(); renderProgress(); }, evOpen: evSheet,
    pvOpen: pvSheet, pvOk: function () { var P = pvS(); P.soft = document.querySelectorAll('.pvq:checked').length > 0; P.ok = true; save(); pvSheet(); }, pvReset: function () { pvS().ok = false; pvSheet(); }, pvGo: function () { pvStart(false); }, pvRelax: function () { pvStart(true); }, pvUp: function () { pvS().lv++; save(); pvSheet(); }, pvDown: function () { pvS().lv--; save(); pvSheet(); },
    pvPause: function (el) { if (pv.left == null) { pv.left = pv.end - Date.now(); el.textContent = 'Seguir'; } else { pv.end = Date.now() + pv.left; pv.left = null; el.textContent = 'Pausar'; } $('#pvO').classList.toggle('hold', pv.left != null); }, pvQuit: function () { clearInterval(pvIv); lockScreen(false); pv = null; document.body.classList.remove('playing'); renderToday(); },
    acIn: acIn, acGo: function (el) { if (!$('#acOk').checked) { toast('Marca la casilla para continuar'); return; } el.disabled = true; TW.cloud.signIn().then(function () { S.consent = { v: 1, at: today() }; }, function (e) { el.disabled = false; toast(/popup-closed|cancelled/.test(e.code || '') ? 'No terminaste de entrar' : 'No se pudo entrar. Revisa tu conexión.'); }); },
    acUse: function () { if (acAsk) acAsk(true); }, acNo: function () { if (acAsk) acAsk(false); }, acSync: function () { TW.cloud.sync(); },
    acOut: function () { var k = SK; TW.cloud.sync().then(function () { if (TW.cloud.st !== 'al día' && !confirm('Hay cambios sin subir que se quedarán solo en este teléfono. ¿Cerrar sesión?')) return; var ok = TW.cloud.st === 'al día', ph = (S.photos || []).length || Object.keys(S.exPhotos || {}).length; return TW.cloud.signOut().then(function () { if (ok && !ph) return TW.db.del(k).then(function () { return TW.db.del(k.replace('state', 'cloud')); }); }); }); },
    acDel: function () { openSheet('<h3>Eliminar cuenta</h3><p>Se borran tu cuenta de Titan y todo lo guardado en la nube y en este teléfono. No se puede deshacer. Si quieres conservar tu historial, descarga antes un respaldo.</p><button class="wide ghost" data-a="exportJson">Descargar respaldo</button><button class="wide danger ghost" data-a="acDelOk">Eliminar todo</button><button class="wide" data-a="closeSheet">Cancelar</button>'); },
    acDelOk: function (el) { el.disabled = true; var k = SK; TW.cloud.remove().then(function () { return TW.db.del(k); }).then(function () { toast('Cuenta eliminada'); }, function () { el.disabled = false; toast('No se completó. Inténtalo de nuevo.'); }); },
    startRun: function () { startSession(); }, mobStart: function () { startSession('mob'); }, plClose: exitRun,
    plExit: function () { if (run.ph === 'end') { exitRun(); return; } openSheet('<h3>¿Salir de la sesión?</h3><p class="meta">Lo que ya registraste queda guardado y puedes continuar luego.</p><button class="wide" data-a="closeSheet">Seguir entrenando</button><button class="wide ghost" data-a="plLeave">Salir</button>'); },
    plLeave: function () { closeSheet(); exitRun(); }, plEnd: function () { closeSheet(); finishRun(); },
    plDone: function () { doneStep(); }, plToggle: function () { togglePl(); }, plMenu: plMenuHTML,
    plRep: function (el, d) { if (run.end) return; run.reps = Math.max(1, (run.reps || 0) + Number(d.d)); run.left = null; renderNums(); },
    plLoad: function (el, d) { var e = TW.getEx(S, stepNow().ex), L = TW.loadsFor(S, e).filter(function (x) { return x > 0; }), k = nearestIdx(L, run.load); run.load = L[TW.clamp((k < 0 ? 0 : k) + Number(d.d), 0, L.length - 1)]; renderNums(); },
    plCut: function () { run.reps = Math.max(1, Math.round(run.reps - run.left)); doneStep(); }, plAdd: function () { run.end += 15000; run.tot += 15; plTick(); }, plSub: function () { run.end = Math.max(Date.now() + 1000, run.end - 15000); run.tot = Math.max(5, run.tot - 15); plTick(); }, plVoice: function (el) { S.settings.voice = !S.settings.voice; save(); el.textContent = S.settings.voice ? 'Voz guía: sí' : 'Voz guía: no'; if (S.settings.voice) speak('Voz activada'); }, plSkipRest: function () { run.end = null; nextStep(); },
    plPrev: function () { clearPl(); run.ph = 'go'; run.i = Math.max(0, run.i - 1); enterStep(); renderRun(); },
    plSkip: function () { closeSheet(); run.ph = 'go'; nextStep(); },
    plSkipBlock: function () { closeSheet(); var k = stepNow().k; clearPl(); while (run.steps[run.i + 1] && run.steps[run.i + 1].k === k) run.i++; run.ph = 'go'; nextStep(); },
    plSkipEx: function () { var x = stepNow().ex; closeSheet(); clearPl(); run.steps = run.steps.filter(function (s, i) { return i < run.i || s.ex !== x; }); if (run.i >= run.steps.length) { finishRun(); return; } enterStep(); renderRun(); },
    plSwap: function () { swapSheet(TW.getEx(S, stepNow().ex), 'plSwapTo'); },
    plSwapTo: function (el, d) { closeSheet(); clearPl(); activate(d.ex); run.steps.forEach(function (s, i) { if (i >= run.i && s.ex === d.from) s.ex = d.ex; }); enterStep(); renderRun(); toast('Cambiado solo por hoy'); },
    plFeel: function (el, d) { var L = getLog(today(), run.restFor, true); L.feel = Number(d.v); L.clean = L.feel !== 3; save(); document.querySelectorAll('.feel button').forEach(function (b) { b.classList.toggle('on', b === el); }); },
    chk: function (el, d) { S.checkin = S.checkin || {}; var c = S.checkin[today()]; if (c && c.e === d.e) delete S.checkin[today()]; else S.checkin[today()] = { e: d.e, z: (c && c.z) || [] }; save(); renderToday(); },
    chkZ: function (el, d) { var c = S.checkin[today()], i = c.z.indexOf(d.z); if (i >= 0) c.z.splice(i, 1); else c.z.push(d.z); save(); renderToday(); },
    painT: function (el, d) { var z = S.profile.pains = S.profile.pains || [], i = z.indexOf(d.z); if (i >= 0) z.splice(i, 1); else z.push(d.z); save(); if (d.r === 'np') newPlanSheet(); else el.classList.toggle('sel'); },
    npOpen: newPlanSheet, npKeep: function () { S.v33 = 1; save(); renderToday(); },
    npApply: function () { S.weekOld = S.week; S.week = S._np; delete S._np; S.week.forEach(function (d) { d.exs.forEach(activate); }); S.v33 = 1; save(); closeSheet(); route(); toast('Semana nueva lista'); },
    walkGo: function (el, d) { actCtx = { t: 'caminata', min: Number(d.m), km: 0 }; renderActSheet(); },
    qBody: qBodySheet, qSleep: qSleepSheet, goPlan: function () { wkSel = todayIdx(); planTab = 'semana'; location.hash = '#plan'; },
    cardUp: function () { S.settings.cardioGoal = Math.min(TW.CARDIO_MAX, TW.cardioGoal(S) + 15); S.profile.minCheck = TW.weekKey(today()); save(); renderToday(); toast('Meta de cardio: ' + S.settings.cardioGoal + ' min'); },
    minUp: function () { S.profile.minutes = TW.clamp((S.profile.minutes || 20) + 5, 10, 60); S.profile.minCheck = TW.weekKey(today()); save(); renderToday(); newPlanSheet(); },
    minKeep: function () { S.profile.minCheck = TW.weekKey(today()); save(); renderToday(); },
    recap: function () { openSheet(recapHTML(TW.dayInfo(S, S.week[todayIdx()]))); },
    infoPos: function (el, d) { openInfo(d.ex, Number(d.i)); },
    fav: function (el, d) { S.fav = S.fav || {}; if (S.fav[d.ex]) delete S.fav[d.ex]; else S.fav[d.ex] = 1; save(); el.classList.toggle('on', !!S.fav[d.ex]); el.textContent = S.fav[d.ex] ? '★ Favorito' : '☆ Favorito'; },
    hideEx: function (el, d) { closeSheet(); setStatus(d.ex, TW.status(S, d.ex) === 'descartado' ? 'disponible' : 'descartado'); },
    dayPick: function (el, d) { dayPickSheet(d.ex); },
    addToDay: function (el, d) { S.week[Number(d.d)].exs.push(d.ex); activate(d.ex); save(); closeSheet(); route(); toast('Añadido al ' + TW.DOW_FULL[Number(d.d)].toLowerCase()); },
    planTab: function (el, d) { planTab = d.t; renderWeek(); }, prTab: function (el, d) { prTab = d.t; renderProgress(); },
    wkSel: function (el, d) { wkSel = Number(d.d); renderWeek(); },
    openPicker: function (el, d) { pickDay = d.d != null ? Number(d.d) : null; pick = { g: null }; openPicker(); }, pickBack: function () { pick = { g: null }; openPicker(); }, pickG: function (el, d) { pick.g = d.g; openPicker(); },
    addPick: function (el, d) { S.week[pd()].exs.push(d.ex); activate(d.ex); save(); route(); toast('Añadido al ' + TW.DOW_FULL[pd()].toLowerCase()); },
    rmEx: function (el, d) { var day = S.week[wkSel]; day.exs = day.exs.filter(function (x) { return x !== d.ex; }); save(); renderWeek(); toast('Ejercicio quitado'); },
    swapDay: function (el, d) { swapSheet(TW.getEx(S, d.ex), 'swapDayTo'); },
    swapDayTo: function (el, d) { var x = S.week[wkSel].exs, i = x.indexOf(d.from); if (x.indexOf(d.ex) < 0) x[i] = d.ex; activate(d.ex); save(); closeSheet(); renderWeek(); toast('Ejercicio cambiado'); },
    moveDay: function () { openSheet('<h3>Mover sesión del ' + TW.DOW_FULL[wkSel].toLowerCase() + '</h3><p class="meta">Si el día elegido ya tiene sesión, se intercambian.</p><div class="daypick">' + TW.DOW_FULL.map(function (n, i) { return i === wkSel ? '' : '<button class="ghost" data-a="moveTo" data-d="' + i + '"><b>' + n + '</b><small>' + (S.week[i].exs.length ? esc(TW.dayInfo(S, S.week[i]).name) : 'Libre') + '</small></button>'; }).join('') + '</div>'); },
    moveTo: function (el, d) { var j = Number(d.d), t = S.week[j]; S.week[j] = S.week[wkSel]; S.week[wkSel] = t; wkSel = j; save(); closeSheet(); renderWeek(); toast('Sesión movida'); },
    libMuscle: function (el, d) { lib.q = ''; lib.f = 'mio'; location.hash = '#ejercicios?g=' + d.g; },
    libBack: function () { location.hash = '#ejercicios'; }, libF: function (el, d) { lib.f = d.f; renderLibrary(); },
    toggleEq: function (el, d) { var x = S.equipment[d.k] || { on: false, loads: TW.PRESET_LOADS[d.k] || [] }; x.on = !x.on; if (x.on && !(x.loads || []).length) x.loads = TW.PRESET_LOADS[d.k] || []; S.equipment[d.k] = x; save(); el.classList.toggle('on', x.on); el.setAttribute('aria-pressed', x.on); },
    saveTrain: saveTrain, saveLoads: saveLoads,
    rest: function (el, d) { startTimer(Number(d.s), 'Descanso'); },
    flexTimer: function (el, d) { openTimer(Number(d.sec), 'Estiramiento', null); },
    tmrPause: function () {
      if (!tmr) return;
      if (tmr.paused) { tmr.paused = false; tmr.end = Date.now() + tmr.left * 1000; $('#tmrPauseBtn').textContent = 'Pausa'; }
      else { tmr.left = Math.max(0, (tmr.end - Date.now()) / 1000); tmr.paused = true; $('#tmrPauseBtn').textContent = 'Seguir'; $('#tmrPhase').textContent = 'En pausa'; }
    },
    tmrDone: function () {
      if (!tmr) return;
      if (tmr.phase === 'prep') { tmrClose(); return; }
      var el = tmr.total - (tmr.paused ? tmr.left : Math.max(0, (tmr.end - Date.now()) / 1000));
      tmrFinish(Math.max(1, el));
    },
    tmrCancel: function () { tmrClose(); },
    skipTimer: skipTimer,
    editPhase: function (el, d) { openPhaseForm(d.id); },
    savePhase: function (el, d) { savePhase(d.id); },
    saveBody: saveBody,
    saveSleep: saveSleep,
    info: function (el, d) { openInfo(d.ex); },

    actOpen: function (el, d) { actCtx = { t: d.t, min: d.t === 'caminata' ? 30 : 20, km: 0 }; renderActSheet(); },
    actType: function (el, d) { actCtx.t = d.t; renderActSheet(); },
    actStep: function (el, d) { var f = d.f, v = Number(d.d); actCtx[f] = Math.max(f === 'min' ? 5 : 0, Math.round((actCtx[f] + v) * 10) / 10); renderActSheet(); },
    actSave: function () {
      var k = today(); S.acts = S.acts || {}; (S.acts[k] = S.acts[k] || []).push({ t: actCtx.t, min: actCtx.min, km: actCtx.km || null, ts: Date.now(), sid: curSid() });
      save(); closeSheet(); renderToday();
      toast(TW.ACT_TYPES[actCtx.t] + ' guardada · ~' + Math.round(TW.kcal(TW.actMet(actCtx.t, actCtx.km, actCtx.min), kgOn(k), actCtx.min)) + ' kcal');
    },
    actGo: function () {
      var c = actCtx; xStartNow(); save(); closeSheet(); renderToday();
      openTimer(c.min * 60, TW.ACT_TYPES[c.t] + ' · ' + c.min + ' min', { kind: 'act', t: c.t, km: c.km, min: c.min });
    },
    xEnd: function () {
      var x = xActive(); if (!x) return; x.e = Date.now(); save(); renderToday();
      toast('Adicional: ' + clock(x.s) + ' → ' + clock(x.e) + ' · ' + xDur(x, today()) + ' min sumados al día');
    },
    xDel: function (el, d) {
      var k = today(), i = Number(d.i), fix = function (arr) { (arr || []).forEach(function (it) { if (it.sid === i) it.sid = null; else if (it.sid > i) it.sid--; }); };
      S.xs[k].splice(i, 1); if (!S.xs[k].length) delete S.xs[k]; fix((S.acts || {})[k]); fix((S.free || {})[k]); save(); renderToday();
    },
    freeOpen: function () { fr = null; freeCtx = { step: 'zones', zone: 'pecho', id: null, name: '', tm: false, mode: 'f', sets: 3, reps: 12, load: 0, min: 15 }; renderFreeSheet(); },
    freeZones: function () { freeCtx.step = 'zones'; renderFreeSheet(); },
    freeZone: function (el, d) { freeCtx.zone = d.z; freeCtx.step = 'pick'; renderFreeSheet(); },
    freePick: function (el, d) {
      var e = TW.getEx(S, d.ex), c = freeCtx; c.id = e.id; c.name = TW.exName(e); c.step = 'det';
      c.tm = isTimed(e); c.mode = (e.type === 'cardio' || e.type === 'flex') ? 't' : 'f'; c.min = e.type === 'flex' ? 5 : 15;
      c.sets = e.sets || 3; c.reps = c.tm ? 30 : ((e.range && e.range[0]) || 10); c.load = 0; c.rest = e.rest || 60; renderFreeSheet();
    },
    freeManual: function () { freeCtx.step = 'det'; freeCtx.id = null; freeCtx.name = ''; freeCtx.tm = false; renderFreeSheet(); },
    freeBack: function () { freeCtx.step = freeCtx.id ? 'pick' : 'zones'; renderFreeSheet(); },
    freeGo: function () {
      var c = freeCtx, nmEl = $('#freeName'); if (!c.id && nmEl) c.name = nmEl.value;
      if (!(c.name || '').trim()) { toast('Escribe qué ejercicio vas a hacer'); return; }
      xStartNow(); save();
      if (c.mode === 't') { closeSheet(); renderToday(); openTimer(c.min * 60, c.name, { kind: 'free', c: { name: c.name.trim(), id: c.id || null, min: c.min } }); return; }
      xr = { c: { name: c.name.trim(), id: c.id || null, tm: c.tm, sets: c.sets, rest: c.rest || 60 }, reps: c.reps, load: c.load || 0, rest: c.rest || 60, done: [], start: Date.now() };
      renderToday(); renderXr();
    },
    xrStep: function (el, d) { var f = d.f; xr[f] = Math.max(f === 'load' ? 0 : 1, Math.round(((xr[f] || 0) + Number(d.d)) * 10) / 10); renderXr(); },
    xrDone: function () { xrSetDone(); },
    xrTimer: function () { var r = xr.reps; closeSheet(); openTimer(r, xr.c.name + ' · Serie ' + (xr.done.length + 1), { kind: 'xrun', reps: r }); },
    xrFinish: function () { xrFinish(); },
    freeMode: function (el, d) { freeCtx.mode = d.m; renderFreeSheet(); },
    freeStep: function (el, d) { var f = d.f, v = Number(d.d), mn = f === 'min' ? 5 : f === 'load' ? 0 : 1; freeCtx[f] = Math.max(mn, Math.round(((freeCtx[f] || 0) + v) * 10) / 10); renderFreeSheet(); },
    freeSave: function () {
      var c = freeCtx, k = today(), nm = (c.name || '').trim();
      if (!nm) { toast('Escribe qué ejercicio hiciste'); return; }
      S.free = S.free || {}; (S.free[k] = S.free[k] || []).push({ name: nm, id: c.id || null, tm: !!c.tm, mode: c.mode, sets: c.sets, reps: c.reps, load: c.load || null, min: c.min, ts: Date.now(), sid: curSid() });
      save(); closeSheet(); renderToday(); toast('Adicional guardado');
    },
    extraDel: function (el, d) {
      var k = today(), box = d.k === 'a' ? S.acts : S.free; if (d.k === 'l') { S.logs = S.logs.filter(function (x) { return !(x.date === k && x.ex === d.i); }); save(); renderToday(); return; }
      (box[k] || []).splice(Number(d.i), 1); if (!box[k].length) delete box[k]; save(); renderToday();
    },
    weekDetail: function () { openSheet(weekDetailHTML()); },
    sleepAdvice: function () { openSheet(adviceHTML()); },
    addMin: function (el, d) { var k = today(); S.extraMin = S.extraMin || {}; S.extraMin[k] = (S.extraMin[k] || 0) + Number(d.m); touchSession(); save(); renderToday(); toast('+' + d.m + ' min registrados'); },
    delExPhoto: function (el, d) { if (S.exPhotos) delete S.exPhotos[d.ex]; save(); openInfo(d.ex); },
    addEquip: addEquip,
    stopBang: stopBang,
    saveTest: saveTest,
    setStatus: function (el, d) { setStatus(d.ex, d.st); },
    customNew: openCustomForm,
    saveCustom: saveCustom,
    saveProfile: saveProfile,
    saveAssess: saveAssess,
    saveRanges: saveRanges,
    exportCsv: exportCsv,
    exportJson: exportJson,
    updateApp: updateApp,
    importPick: function () { $('#importFile').click(); },
    resetAll: resetAll,
    closeSheet: closeSheet,
    wizPrev: function () { W.step = Math.max(1, W.step - 1); renderWizard(); },
    wizNext: wizNext
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    var fn = ACT[el.dataset.a];
    if (fn) fn.call(el, el, el.dataset);
  });
  /* cambia solo los números del reproductor, sin reiniciar la animación */
  function renderNums() { var c = view.querySelectorAll('.pltg .cv b'); if (c[0]) c[0].textContent = timedStep(stepNow()) ? TW.fmt(run.reps) : run.reps; if (c[1]) c[1].textContent = String(run.load).replace('.', ','); }
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'libQ') { lib.q = e.target.value; var bd = $('#libBody'); if (bd) { if (lib.q) bd.innerHTML = libRows(); else renderLibrary(); if (!lib.q) $('#libQ').focus(); } return; } if (e.target && e.target.id === 'freeName' && freeCtx) freeCtx.name = e.target.value; });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'exPhoto') addExPhoto(t.files[0], t.dataset.ex);
    else if (t.id === 'progPhoto') addProgPhoto(t.files[0]);
    else if (t.id === 'equipPhoto') scanEquipPhoto(t.files[0]);
    else if (t.id === 'sSnd') { S.settings.mute = !t.checked; save(); beep(660, 120); }
    else if (t.id === 'sVoz') { S.settings.voice = t.checked; save(); speak('Voz activada'); }
    else if (t.id === 'importFile') importFile(t.files[0]);
  });
  $('#btnSettings').addEventListener('click', function () { location.hash = '#ajustes'; });
  $('#restSkip').addEventListener('click', skipTimer);

  /* ---------- arranque ---------- */
  load().then(function () {
    if ('serviceWorker' in navigator) {
      var had = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').then(function (reg) { document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () {}); }); }).catch(function () {});
      navigator.serviceWorker.addEventListener('controllerchange', function () { if (had && !window.__twReload) { window.__twReload = 1; location.reload(); } });
    }
    window.addEventListener('hashchange', route);
    route(); TW.cloud.init({ get: function () { return S; }, set: function (n) { S = Object.assign(defaults(), n); regEquip(); return TW.db.set(SK, S).then(function () { if (!run && !pv) route(); }); }, changed: redraw, session: acSession });
  }).catch(function () {
    view.innerHTML = '<section class="page"><p class="warn">No se pudo abrir el almacenamiento local de este navegador.</p></section>';
  });
})();
