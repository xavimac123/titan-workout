/* Mapa muscular: contornos anatómicos (dibujo propio) en cm sobre el cuerpo en reposo, lado izquierdo; el derecho es espejo.
   m = grupo de la app (null = solo relieve) · p = contorno · f = [origen A, origen B, inserción A, inserción B] para las fibras. */
(function () {
  'use strict';
  var TW = window.TW;
  var FRONT = [
    { m: 'pecho', sub: [['pec_sup', [[-2, 150], [26, 150], [26, 138.9], [20, 138.8], [10, 138.2], [2, 136.6], [-2, 136]]], ['pec_est', [[-2, 136], [2, 136.6], [10, 138.2], [20, 138.8], [26, 138.9], [26, 118], [-2, 118]]]], p: [[1, 139], [5, 142], [11, 142.6], [17, 141.2], [21, 139.4], [22.6, 137], [19.5, 133], [16, 128.4], [11, 124.4], [5, 123.8], [1, 126.5]], f: [[1, 141], [2, 124], [23, 138.5], [22, 135]], cut: [[[2, 136.6], [10, 138.2], [20, 138.8]]] },
    { m: 'hombros', sub: [['delt_ant', [[8, 150], [20, 145], [25, 139], [29.6, 131.4], [29, 126], [12, 130]]], ['delt_lat', [[20, 145], [22, 152], [36, 145], [36, 126], [29.6, 128], [29.6, 131.4], [25, 139]]]], p: [[13, 145], [19, 145.8], [24, 143.8], [27.6, 139.6], [30.3, 134.6], [31.4, 130.4], [28.6, 131], [25.4, 133.8], [22.4, 137.4], [18.5, 141.6]], f: [[14, 145], [27, 141], [30, 131], [31.2, 131]], cut: [[[20, 145], [25, 139], [29.6, 131.4]]] },
    { m: 'espalda', z: 'trap_sup', p: [[4.6, 152], [7, 149.6], [16, 146.8], [12, 145.4], [5.6, 146.6]], f: [[5, 151], [6, 147], [15, 147], [13, 145.6]] },
    { m: 'biceps', z: 'biceps', p: [[24.4, 133], [29.4, 131.4], [34.2, 127], [38.8, 122.2], [39.6, 118.8], [36, 118], [32, 121.6], [27.4, 126.6], [23.8, 130.6]], f: [[28.4, 131], [24, 131], [38.6, 119.4], [36.4, 118.4]], cut: [[[26.4, 131], [31, 126.6], [36, 120.6]]] },
    { m: 'abdomen', z: 'recto', p: [[.6, 123], [4, 123.4], [7.4, 121.4], [7.8, 118.2], [4, 117.4], [.6, 117.2]] }, { m: 'abdomen', z: 'recto', p: [[.6, 116.6], [4, 116.8], [7.9, 117.4], [8, 112.4], [4, 111.6], [.6, 111.6]] },
    { m: 'abdomen', z: 'recto', p: [[.6, 111], [4, 111], [8, 111.6], [7.9, 106.2], [4, 105.4], [.6, 105.4]] }, { m: 'abdomen', z: 'recto', p: [[.6, 104.8], [4, 104.8], [7.8, 105.4], [7, 99], [4.6, 94], [.6, 91.5]] },
    { m: 'abdomen', z: 'oblicuos', w: .55, p: [[8.8, 120], [12.6, 117.4], [13.2, 113], [13.8, 108], [14.8, 103], [13.4, 99.4], [9.4, 97], [8.4, 103], [8.8, 112]], f: [[12.6, 118], [15, 102], [8.8, 112], [8.8, 97]] },
    { m: null, p: [[12, 126.6], [16, 127.6], [15.6, 125], [12.4, 123.6]] }, { m: null, p: [[11, 123], [14.8, 124.2], [14, 121.4], [11, 120.4]] },
    { m: 'cuadriceps', z: 'cuad', p: [[10, 89], [13.4, 88], [15.4, 80], [15.9, 70], [15.2, 60.5], [14, 56.4], [12.5, 60], [10.7, 70], [9.4, 80]], f: [[10.4, 88], [13, 88], [13.4, 57.5], [14.6, 57.5]] },
    { m: 'cuadriceps', z: 'cuad', p: [[15.2, 89.5], [18.6, 87], [22, 76], [21, 65], [18.6, 57], [16, 55.8], [16.3, 64], [16.8, 73], [16.2, 82]], f: [[16, 88], [19, 80], [15.8, 57], [17.4, 56.5]] },
    { m: 'cuadriceps', z: 'cuad', p: [[8.6, 75], [10.2, 70], [12, 61], [13.2, 56], [12.6, 52.4], [10.2, 52], [8.6, 56], [7.8, 65]], f: [[8.8, 74], [8, 62], [12.8, 55], [11, 52.4]] },
    { m: 'aductores', z: 'aductores', p: [[2.4, 85], [6, 87], [8.6, 80], [7.6, 70], [6.4, 63], [4.6, 72], [2.8, 80]] },
    { m: null, p: [[12.6, 53.4], [14.6, 54.4], [16.6, 53.2], [16.6, 49.6], [14.8, 48], [12.8, 49.8]] },
    { m: null, z: 'tibial', p: [[17.6, 45], [20.4, 44], [21.4, 34], [21, 24], [20, 15], [19, 24], [18, 34]] },
    { m: 'pantorrillas', z: 'gemelos', p: [[13.4, 43], [15.2, 41], [15.8, 35], [15.4, 30.5], [14.2, 30], [12.8, 35]] }, { m: 'pantorrillas', z: 'gemelos', p: [[22, 43], [23.8, 36], [23.6, 30.5], [22.6, 29.5], [21.9, 33]] },
    { m: 'antebrazos', z: 'ante_flex', p: [[37.6, 118], [42.4, 120.4], [47.5, 114.6], [51.6, 109.2], [49.6, 108], [44, 111], [38.8, 114.4]], f: [[38, 116], [42, 119.6], [49.8, 108.6], [51, 109.4]] },
    /* solo para pintar: músculos profundos o sin contorno propio */
    { m: null, z: 'transverso', k: 1, p: [[.4, 104], [6, 104.5], [12, 104], [13.6, 99.6], [9, 95.5], [4.6, 93], [.4, 91]] }, { m: null, z: 'psoas', k: 1, p: [[5, 99], [9.5, 98], [13.4, 95], [13.2, 86], [11.6, 78], [9.6, 84], [6.4, 90]] }, { m: null, z: 'glut_med', k: 1, p: [[15, 103], [17.6, 102], [19.5, 96], [18.6, 90], [16.4, 94]] }
  ];
  var BACK = [
    { m: 'espalda', sub: [['trap_sup', [[-2, 160], [24, 160], [24, 143.4], [12, 143], [-2, 141]]], ['trap_med', [[-2, 141], [12, 143], [24, 143.4], [24, 110], [-2, 110]]]], p: [[.6, 154], [4.4, 151.4], [8, 148.4], [15, 146.6], [20, 145], [16, 141.8], [10, 139], [6, 134], [3, 126], [.6, 118]], f: [[.6, 153], [.6, 120], [18, 145.4], [11, 139.6]] },
    { m: 'hombros', sub: [['delt_post', [[12, 150], [21, 145], [26, 138.6], [30, 131.6], [29, 126], [10, 132]]], ['delt_lat', [[21, 145], [22, 152], [36, 146], [36, 126], [30, 131.6], [26, 138.6]]]], p: [[17.6, 145.8], [24, 143.8], [27.8, 139.4], [30.4, 134.4], [31, 130.8], [27.2, 132], [23, 135], [18.4, 138.4], [15.8, 141.2]], f: [[17, 144], [26, 142], [29, 131.4], [30.8, 131.6]], cut: [[[21, 145], [26, 138.6], [30, 131.6]]] },
    { m: 'espalda', z: 'manguito', p: [[7.4, 137.6], [11, 139], [17.4, 138.6], [20.4, 135.6], [17.6, 132.4], [12, 131.2], [7.2, 131.6]], f: [[7.6, 137], [8, 131.8], [19.6, 137], [18.8, 133.4]] },
    { m: 'espalda', z: 'dorsal', p: [[1, 124], [5, 129.4], [11, 130.4], [17, 131.8], [19, 130], [16.8, 123], [13.8, 117], [12.8, 111], [8, 106.4], [3.8, 104.4], [1, 108]], f: [[1.4, 122], [9, 107], [17, 131], [19, 129.6]] },
    { m: 'espalda', z: 'lumbar', p: [[.7, 106.6], [3.4, 105], [4.6, 103.4], [3.6, 101.6], [.7, 101]], f: [[1, 106], [3.4, 105], [1, 101.4], [3.6, 102]] },
    { m: 'triceps', z: 'triceps', p: [[25.4, 131.2], [31.4, 132.4], [36.4, 129], [41.6, 123.6], [39.4, 120.6], [36, 118.6], [31, 121.6], [26.2, 126], [23.8, 129.4]], f: [[30, 131], [24.4, 129], [39.4, 122.4], [37.4, 119.6]], cut: [[[27.6, 130.4], [32, 126.4], [35, 122.8]]] },
    { m: 'gluteos', z: 'glut_max', p: [[.8, 96.6], [5, 99.2], [10, 98.4], [15, 94.6], [17.4, 89], [16.6, 84], [12, 80.8], [7, 79.6], [2.6, 81.6], [.8, 87]], f: [[1.4, 97], [1.6, 83], [16.6, 90], [15, 82.6]] },
    { m: 'gluteos', z: 'glut_med', w: .8, p: [[7, 101.4], [12, 103.4], [15.2, 102], [16.6, 95.6], [15.6, 94.8], [10.6, 99.2]], f: [[8, 102], [15, 102], [15, 96], [16.4, 95.8]] },
    { m: 'isquiotibiales', z: 'isquios', p: [[10.6, 80], [15, 80.6], [17, 72], [17.7, 62], [18.6, 54], [17.2, 50.8], [15.2, 58], [12.7, 68]], f: [[11, 80], [14.6, 80], [16.8, 52], [18.2, 53]] },
    { m: 'isquiotibiales', z: 'isquios', p: [[4.6, 79], [10, 80], [12.2, 68], [13.7, 58], [12.4, 50.8], [10, 53], [7.4, 64], [5, 72]], f: [[5, 78], [9.6, 79.6], [10.4, 52.6], [12.4, 52]] },
    { m: 'cuadriceps', z: 'cuad', p: [[17, 82], [21, 78], [21.5, 66], [19, 57], [17.9, 66]] },
    { m: 'pantorrillas', z: 'gemelos', p: [[13.4, 48.6], [17.6, 48.8], [18.2, 40], [18, 31], [16, 27.6], [13.6, 32.6], [12.7, 40]], f: [[14, 48], [17.4, 48], [15, 29], [17.6, 29]] },
    { m: 'pantorrillas', z: 'gemelos', p: [[18.6, 48.8], [21, 46.4], [23.6, 38], [23.8, 32], [21.6, 28], [18.7, 31], [18.8, 40]], f: [[18.8, 48], [21.6, 46], [19.6, 30], [22.6, 30]] },
    { m: 'pantorrillas', z: 'soleo', w: .75, p: [[16, 26.6], [19, 28], [22.8, 27.4], [22.4, 18], [20.8, 9.6], [19.2, 9.6], [18, 18]], f: [[16.6, 26], [22.4, 26.6], [19.6, 11], [20.6, 11]] },
    { m: 'antebrazos', z: 'ante_ext', p: [[37.8, 118], [42.6, 120.6], [47.5, 114.8], [52, 109], [50, 107.6], [44, 111], [38.8, 114.4]], f: [[38, 116], [42, 119.6], [50, 108.4], [51.4, 109.4]] },
    { m: null, z: 'lumbar', k: 1, p: [[.5, 124], [3.4, 123], [5.2, 116], [6, 108], [5.2, 101.5], [.5, 100]] }, { m: 'aductores', z: 'aductores', k: 1, p: [[1.6, 78.5], [4.6, 78.5], [6.4, 70], [7.6, 62], [5.6, 60], [3, 68]] }
  ];
  var N = 1536, W = 768;
  var X = function (x) { return (x / 124 + .5) * W; }, Y = function (y) { return (1 - y / 180) * N; };
  function cnv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
  function path(c, p, g) {   // curva cerrada suave (Catmull-Rom)
    var n = p.length, q = p.map(function (a) { return [X(a[0] * g), Y(a[1])]; }); c.beginPath(); c.moveTo(q[0][0], q[0][1]);
    for (var i = 0; i < n; i++) { var a = q[(i + n - 1) % n], b = q[i], d = q[(i + 1) % n], e = q[(i + 2) % n]; c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); }
    c.closePath();
  }
  function each(fn) { [[FRONT, 0], [BACK, W]].forEach(function (s) { s[0].forEach(function (m) { [1, -1].forEach(function (g) { fn(m, g, s[1]); }); }); }); }
  /* Desenfoque portable: reduce y amplía (ctx.filter no existe en todos los navegadores). */
  function blur(src, k) { var a = cnv(Math.max(2, Math.round(src.width / k)), Math.max(2, Math.round(src.height / k))), b = cnv(a.width / 2 | 0, a.height / 2 | 0), o = cnv(src.width, src.height), x = a.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, a.width, a.height); var y = b.getContext('2d'); y.drawImage(a, 0, 0, b.width, b.height); x.clearRect(0, 0, a.width, a.height); x.drawImage(b, 0, 0, a.width, a.height); var z = o.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(a, 0, 0, o.width, o.height); return o; }
  var DET = null;
  /* rojo = surcos entre músculos · azul = altura (vientre muscular) */
  function relief() {
    if (DET) return DET; N = 1536; W = 768;
    var H = cnv(N), h = H.getContext('2d'), L = cnv(N), l = L.getContext('2d');
    h.fillStyle = l.fillStyle = '#000'; h.fillRect(0, 0, N, N); l.fillRect(0, 0, N, N);
    var F = cnv(N), f = F.getContext('2d');
    f.fillStyle = '#00f'; each(function (m, g, o) { if (m.k) return; f.save(); f.translate(o, 0); path(f, m.p, g); f.fill(); f.lineWidth = 9; f.strokeStyle = '#000'; f.stroke(); f.restore(); });
    var b1 = blur(F, 10), b2 = blur(F, 5);
    h.globalAlpha = .75; h.drawImage(b1, 0, 0); h.globalAlpha = .45; h.drawImage(b2, 0, 0); h.globalAlpha = 1;
    l.strokeStyle = '#f00'; l.lineCap = 'round';
    each(function (m, g, o) {
      if (m.k) return; l.save(); l.translate(o, 0); l.lineWidth = 3.4; path(l, m.p, g); l.stroke();
      (m.cut || []).forEach(function (c) { l.globalAlpha = .6; l.lineWidth = 2.4; l.beginPath(); c.forEach(function (p, i) { l[i ? 'lineTo' : 'moveTo'](X(p[0] * g), Y(p[1])); }); l.stroke(); l.globalAlpha = 1; });
      l.restore();
    });
    /* línea alba y surco de la columna */
    l.lineWidth = 3; l.beginPath(); l.moveTo(X(0), Y(140)); l.lineTo(X(0), Y(93)); l.moveTo(X(0) + W, Y(150)); l.lineTo(X(0) + W, Y(97)); l.stroke();
    h.globalCompositeOperation = 'lighter'; h.globalAlpha = .55; h.drawImage(blur(L, 5), 0, 0); h.globalAlpha = .6; h.drawImage(blur(L, 2.2), 0, 0);
    return DET = H;
  }
  /* rojo = músculo principal · verde = músculo de apoyo · azul = fibras */
  /* main y sec aceptan grupos ('hombros') o zonas ('delt_post'). Un contorno con sub se pinta solo en la porción pedida. */
  function mask(main, sec, heat) {
    N = 1024; W = 512;
    var full = main.indexOf('cuerpo_completo') >= 0, A = cnv(N), a = A.getContext('2d'), o2 = cnv(N), o = o2.getContext('2d'), has = function (L, k) { return k && L.indexOf(k) >= 0; };
    /* → [[principal, apoyo, recorte]] */
    var lv = function (m) {
      if (heat) return heat[m.m] ? [[Math.min(1, .25 + .75 * heat[m.m]), 0]] : []; if (full) return m.m ? [[m.w || 1, 0]] : [];
      if (has(main, m.z)) return [[1, 0]]; if (has(main, m.m)) return [[m.w || 1, 0]]; var r = [];
      (m.sub || []).forEach(function (s) { if (has(main, s[0])) r.push([1, 0, s[1]]); else if (has(sec, s[0])) r.push([0, 1, s[1]]); });
      if (!r.length && has(sec, m.z)) return [[0, 1]]; if (!r.length && has(sec, m.m)) return [[0, m.w || 1]]; return r;
    };
    var clip = function (c, m, s, g) { path(c, m.p, g); c.clip(); if (s) { c.beginPath(); s.forEach(function (q, i) { c[i ? 'lineTo' : 'moveTo'](X(q[0] * g), Y(q[1])); }); c.closePath(); c.clip(); } };
    o.fillStyle = '#000'; o.fillRect(0, 0, N, N); a.globalCompositeOperation = 'lighter';
    each(function (m, g, dx) { lv(m).forEach(function (v) { a.save(); a.translate(dx, 0); clip(a, m, v[2], g); a.fillStyle = 'rgb(' + Math.round(v[0] * 255) + ',' + Math.round(v[1] * 255) + ',0)'; a.fillRect(-W, 0, 3 * W, N); a.restore(); }); });
    o.drawImage(blur(A, 2.2), 0, 0); o.globalCompositeOperation = 'lighter';
    each(function (m, g, dx) {
      if (m.f) lv(m).forEach(function (v) { o.save(); o.translate(dx, 0); clip(o, m, v[2], g); o.strokeStyle = 'rgba(0,0,255,.75)'; o.lineWidth = 1.1; var f = m.f, k = 15;
        for (var i = 0; i <= k; i++) { var t = i / k, p = [f[0][0] + (f[1][0] - f[0][0]) * t, f[0][1] + (f[1][1] - f[0][1]) * t], q = [f[2][0] + (f[3][0] - f[2][0]) * t, f[2][1] + (f[3][1] - f[2][1]) * t]; o.beginPath(); o.moveTo(X(p[0] * g), Y(p[1])); o.lineTo(X(q[0] * g), Y(q[1])); o.stroke(); }
        o.restore(); });
    });
    return o2;
  }
  /* ¿Qué músculo hay en un punto del cuerpo en reposo? (x, y en cm; back = vista de espalda) */
  function hit(x, y, back) {
    x = Math.abs(x); var L = back ? BACK : FRONT, best = null, bd = 6;
    L.forEach(function (m) {
      if (!m.m) return; var ins = false, p = m.p;
      for (var i = 0, j = p.length - 1; i < p.length; j = i++) { if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) ins = !ins; var d = Math.hypot(p[i][0] - x, p[i][1] - y); if (!ins && d < bd) { bd = d; best = m.m; } }
      if (ins) { best = m.m; bd = -1; }
    });
    return best;
  }
  TW.musclePaint = { relief: relief, mask: mask, hit: hit };
})();
