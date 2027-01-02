/* Motor 3D de Titan: cuerpo humano con esqueleto, músculos resaltados y equipo. WebGL2, sin librerías, funciona sin conexión.
   TW.fig3d.render(canvas, {pose, props, main, sec, sex, cam}) dibuja un cuadro; todos los lienzos comparten un solo contexto. */
(function () {
  'use strict';
  var TW = window.TW, PI = Math.PI;
  /* ---------- vectores y matrices 3×3 (columnas) ---------- */
  var add = function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }, sub = function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; };
  var mul = function (a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }, dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
  var cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  var len = function (a) { return Math.sqrt(dot(a, a)); }, norm = function (a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  var mix = function (a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
  var mm = function (A, B) { var o = new Array(9); for (var c = 0; c < 3; c++) for (var r = 0; r < 3; r++) o[c * 3 + r] = A[r] * B[c * 3] + A[3 + r] * B[c * 3 + 1] + A[6 + r] * B[c * 3 + 2]; return o; };
  var mv = function (A, v) { return [A[0] * v[0] + A[3] * v[1] + A[6] * v[2], A[1] * v[0] + A[4] * v[1] + A[7] * v[2], A[2] * v[0] + A[5] * v[1] + A[8] * v[2]]; };
  var tr = function (A) { return [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]]; };
  var axis = function (ax, d) {
    var a = d * PI / 180, k = norm(ax), c = Math.cos(a), s = Math.sin(a), t = 1 - c, x = k[0], y = k[1], z = k[2];
    return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, t * x * y - s * z, t * y * y + c, t * y * z + s * x, t * x * z + s * y, t * y * z - s * x, t * z * z + c];
  };
  /* Marco ortonormal: d manda, h se ortogonaliza. */
  var frame = function (d, h) { d = norm(d); var n = sub(h, mul(d, dot(h, d))); if (len(n) < 1e-4) n = Math.abs(d[1]) < 0.9 ? cross(d, [0, 1, 0]) : cross(d, [1, 0, 0]); n = norm(n); var b = cross(d, n); return d.concat(n, b); };
  var align = function (d0, h0, d1, h1) { return mm(frame(d1, h1), tr(frame(d0, h0))); };
  var I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  /* ---------- malla ---------- */
  var B = null, RIG = {};
  function dec(s, T) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); }
  function mesh() {
    if (B) return B;
    var M = TW.MESH; if (!M) return null;
    B = { n: M.n, tri: dec(M.tri, Uint16Array), bi: dec(M.bi, Uint8Array), bw: dec(M.bw, Uint8Array), bones: M.bones };
    ['m', 'f'].forEach(function (k) {
      var q = dec(M[k].p, Int16Array), p = new Float32Array(q.length), f, i, hi = dec(M[k].hi, Uint16Array), hp = dec(M[k].hp, Int16Array);
      for (i = 0; i < q.length; i++) p[i] = q[i] / M.q;
      f = new Float32Array(p); for (i = 0; i < hi.length; i++) for (var c = 0; c < 3; c++) f[hi[i] * 3 + c] = hp[i * 3 + c] / M.q;
      var dq = dec(M[k].dw, Int16Array), dw = new Float32Array(dq.length); for (i = 0; i < dq.length; i++) dw[i] = dq[i] / M.q;
      B[k] = { dw: dw, p: p, f: f, np: normals(p, B.tri), nf: normals(f, B.tri), J: M[k].J, ex: M[k].ex };
      B[k].palm = {}; ['L', 'R'].forEach(function (s) { var e = M[k].ex; B[k].palm[s] = norm(mul(cross(sub(e['grip' + s], M[k].J['hand' + s]), sub(e['idx' + s], e['pky' + s])), s === 'L' ? 1 : -1)); });
      RIG[k] = makeRig(M[k].J, M[k].ex);
    });
    shoulderTwist();
    TW.MESH = { ok: 1 };
    return B;
  }
  /* Hueso auxiliar en la parte alta de cada brazo: el hombro gira menos que el codo y la piel no se retuerce. */
  function shoulderTwist() {
    var bi = B.bi = new Uint8Array(B.bi), bw = B.bw = new Uint8Array(B.bw), p = B.m.p;
    ['L', 'R'].forEach(function (s) {
      var u = B.bones.indexOf('uarm' + s), h = B.bones.length, A = B.m.J['uarm' + s], ax = sub(B.m.J['farm' + s], A), q = dot(ax, ax); B.bones = B.bones.concat('sh' + s); B.m.J['sh' + s] = B.m.J['uarm' + s]; B.f.J['sh' + s] = B.f.J['uarm' + s];
      for (var i = 0; i < B.n; i++) {
        var a = -1, z = -1, j; for (j = 0; j < 4; j++) { if (bi[i * 4 + j] === u && bw[i * 4 + j]) a = j; }
        if (a < 0) continue; for (j = 0; j < 4; j++) if (j !== a && (z < 0 || bw[i * 4 + j] < bw[i * 4 + z])) z = j;
        var t = Math.max(0, Math.min(1, (dot(sub([p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], A), ax) / q - .1) / .75)), w = bw[i * 4 + a] + bw[i * 4 + z], m = Math.round(w * (1 - t * t * (3 - 2 * t)));
        if (bw[i * 4 + z] > 40) continue; bi[i * 4 + z] = h; bw[i * 4 + z] = m; bw[i * 4 + a] = w - m;
      }
    });
  }
  function normals(p, t) {
    var n = new Float32Array(p.length);
    for (var i = 0; i < t.length; i += 3) {
      var a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      var x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      [a, b, c].forEach(function (k) { n[k] += x; n[k + 1] += y; n[k + 2] += z; });
    }
    for (i = 0; i < n.length; i += 3) { var l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    return n;
  }
  function makeRig(J, ex) {
    var r = { J: J, ex: ex };
    ['L', 'R'].forEach(function (s) {
      var g = s === 'L' ? 1 : -1, A = J['uarm' + s], E = J['farm' + s], H = J['hand' + s], G = ex['grip' + s], T = J['thigh' + s], K = J['shin' + s], N = J['foot' + s], O = J['toes' + s];
      var ua = sub(E, A), fa = sub(H, E), ha = sub(G, H), th = sub(K, T), sh = sub(N, K);
      /* dirección de flexión del codo en reposo = parte del antebrazo perpendicular al brazo */
      var fx = sub(fa, mul(norm(ua), dot(fa, norm(ua))));
      r[s] = { g: g, ua: ua, fa: fa, ha: ha, fx: fx, lu: len(ua), lf: len(fa), lh: len(ha), th: th, sh: sh, lt: len(th), ls: len(sh), ft: sub(O, N) };
    });
    return r;
  }

  /* ---------- pose → matrices de hueso ---------- */
  function ik(A, T, l1, l2, pole, fold) {
    var d = sub(T, A), mn = fold ? Math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * Math.cos(fold * PI / 180)) : Math.abs(l1 - l2) + 1e-3, L = Math.max(mn, Math.min(len(d), l1 + l2 - 1e-3)), u = norm(d);
    var x = (l1 * l1 + L * L - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = sub(pole, mul(u, dot(pole, u))); n = norm(n);
    var M = add(add(A, mul(u, x)), mul(n, h)); /* f: dirección de flexión, perpendicular al primer segmento. No cambia de signo aunque el codo o la rodilla crucen la línea. */
    return { m: M, e: add(A, mul(u, L)), n: n, u: u, f: norm(sub(mul(u, h), mul(n, x))), f2: norm(add(mul(n, L - x), mul(u, h))) };
  }
  /* Dirección de flexión v perpendicular al segmento d. Con la articulación casi recta no está definida: pasa poco a poco a la de referencia r. */
  function soft(v, d, r) { var p = sub(v, mul(d, dot(v, d))), q = norm(sub(r, mul(d, dot(r, d)))), k = Math.max(0, Math.min(1, (len(p) - .1) / .3)); k = k * k * (3 - 2 * k); return k >= 1 ? p : norm(add(mul(norm(len(p) < 1e-5 ? q : p), k), mul(q, 1 - k + .02))); }
  /* Frente del muslo según la pelvis, sin giro propio. */
  function front(W, t) { var d = mv(tr(W), t), k = d[2] / Math.max(.05, 1 - d[1]); return mv(W, [-d[0] * k, -(d[1] - 1) * k, 1 - d[2] * k]); }
  function solve(ps, sex) {
    mesh(); var R = RIG[sex], J = R.J, W = {}, P = {}, out = {};
    var root = mm(mm(axis([0, 1, 0], ps.yaw || 0), axis([1, 0, 0], ps.p || 0)), mm(axis([0, 0, 1], ps.roll || 0), axis([0, 1, 0], ps.ry || 0)));
    W.root = root; var kr = J.root[1] / .938; P.root = ps.root ? [ps.root[0], ps.root[1] * kr, ps.root[2] * kr] : J.root;
    var ch = function (k, par, rot) { P[k] = add(P[par], mv(W[par], sub(J[k], J[par]))); W[k] = rot ? mm(W[par], rot) : W[par]; };
    var sp = (ps.sp || 0) / 3, sw = (ps.st || 0) / 3, sl = (ps.sl || 0) / 3, sr = function (k) { return mm(mm(axis([0, 1, 0], sw), axis([0, 0, 1], sl)), axis([1, 0, 0], sp * k)); };
    ch('spineL', 'root', sr(1)); ch('spineM', 'spineL', sr(1)); ch('spineU', 'spineM', sr(1));
    var nk = (ps.nk || 0) / 2, ny = (ps.ny || 0) / 2, nl = (ps.nl || 0) / 2, nr = mm(mm(axis([0, 1, 0], ny), axis([0, 0, 1], nl)), axis([1, 0, 0], nk));
    ch('neck', 'spineU', nr); ch('head', 'neck', nr);
    out.grip = {}; out.foot = {}; out.el = {}; out.kn = {};
    ['L', 'R'].forEach(function (s) {
      var r = R[s], g = r.g, a = ps['a' + s] || (ps.a && mirA(ps.a, g)) || { u: [g * .12, -1, 0], f: [g * .05, -1, .12] }, C = W.spineU;
      P['clav' + s] = add(P.spineU, mv(C, sub(J['clav' + s], J.spineU)));
      var shr = sub(J['uarm' + s], J['clav' + s]);
      var est = function (Cw) { return add(P['clav' + s], mv(Cw, shr)); };
      var S0 = est(C), tgt = a.to && resolve(a.to, g), dir = a.u ? (a.loc ? mv(C, a.u) : a.u) : sub(tgt, S0);
      /* ritmo escapulohumeral: la clavícula acompaña la elevación del brazo */
      var ld = norm(mv(tr(C), a.u ? dir : elbowDir(S0, tgt, r, a))), el = Math.max(0, ld[1] * .5 + .5), rot = mm(axis([0, 0, 1], g * (30 * el - 4 + (a.shrug || 0))), axis([0, 1, 0], -g * (ld[2] * 16 + (a.pro || 0))));
      W['clav' + s] = mm(C, rot);
      var S = P['uarm' + s] = est(W['clav' + s]), E, H, ux, fl, hd, gp = a.grip == null ? 1 : a.grip, l2 = a.flat ? r.lf : r.lf + r.lh * .92;
      var pole = a.pole ? (a.loc ? mv(C, a.pole) : a.pole) : [g * .5, -.4, -1];
      if (a.to) { var k = ik(S, tgt, r.lu, l2, pole, 36); E = k.m; fl = k.f; var fdr = norm(sub(k.e, E)); H = add(E, mul(fdr, r.lf)); }
      else { E = add(S, mul(norm(dir), r.lu)); var f = a.loc ? mv(C, a.f) : a.f; H = add(E, mul(norm(f), r.lf)); fl = soft(norm(f), norm(dir), mul(pole, -1)); }
      ux = sub(E, S); var fd = norm(sub(H, E));
      /* dirección de flexión respecto al antebrazo */
      var ax = norm(cross(norm(ux), fl)), ff = norm(cross(ax, fd));
      W['uarm' + s] = align(r.ua, r.fx, ux, fl);
      var c0 = W['clav' + s], sw0 = mm(c0, swing(norm(r.ua), norm(mv(tr(c0), ux)))), tq = twist(W['uarm' + s], sw0, norm(ux));
      P['sh' + s] = S; W['sh' + s] = mm(axis(norm(ux), Math.max(-50, Math.min(50, tq * .35))), sw0);
      var rax = norm(cross(norm(r.ua), r.fx)), rff = norm(cross(rax, norm(r.fa)));
      var tw = a.flat ? null : (a.tw || 0), W0 = align(r.fa, rff, fd, ff), thumb0;
      /* pulgar en reposo: aproximado por la normal del eje de la mano */
      if (a.flat) {
        var hv = norm(a.flat === true ? [0, 0, 1] : [a.flat[0] * (ps.a ? g : 1), a.flat[1], a.flat[2]]), pn = a.palm || [0, -1, 0];
        W['hand' + s] = align(r.ha, B[sex].palm[s], hv, pn);
        /* giro del antebrazo a medio camino hacia la mano */
        W['farm' + s] = mm(axis(fd, .5 * twist(W['hand' + s], W0, fd)), W0);
      } else {
        var th = add(mul(ff, Math.cos(tw * PI / 180)), mul(norm(cross(ff, fd)), g * Math.sin(tw * PI / 180)));
        var hdv = a.hd ? norm(a.hd) : fd, pnw = mul(cross(hdv, th), g);
        W['hand' + s] = align(r.ha, B[sex].palm[s], hdv, pnw);
        var q1 = mv(W['hand' + s], B[sex].palm[s]), q0 = mv(W0, B[sex].palm[s]); W['farm' + s] = mm(axis(fd, .55 * sang(q0, q1, fd)), W0);
        out['thumb' + s] = norm(sub(th, mul(hdv, dot(th, hdv))));
      }
      P['farm' + s] = E; P['hand' + s] = H; out.el[s] = E;
      out.grip[s] = add(H, mul(mv(W['hand' + s], sub(R.ex['grip' + s], J['hand' + s])), 1)); out['g' + s] = a.flat ? 0 : gp;
      out['pn' + s] = mv(W['hand' + s], B[sex].palm[s]); out['fd' + s] = fd;
      /* pierna */
      var l = ps['l' + s] || (ps.l && mirL(ps.l, g)) || { to: [g * .13, .072, 0] };
      P['thigh' + s] = add(P.root, mv(root, sub(J['thigh' + s], J.root)));
      var T = P['thigh' + s], K, N, ks, kp = l.pole ? l.pole : [g * .15, 0, 1], kf;
      if (l.to) { var q = ik(T, resolve(l.to, g), r.lt, r.ls, kp); K = q.m; N = q.e; kf = mul(q.f, -1); ks = q.f2; }
      else { K = add(T, mul(norm(l.t), r.lt)); N = add(K, mul(norm(l.s), r.ls)); kf = soft(mul(norm(l.s), -1), norm(l.t), l.pole ? kp : front(root, norm(l.t))); ks = soft(norm(l.t), norm(l.s), kf); }
      W['thigh' + s] = align(r.th, [g * .1, 0, 1], sub(K, T), kf);
      W['shin' + s] = align(r.sh, [g * .1, 0, 1], sub(N, K), ks);
      P['shin' + s] = K; P['foot' + s] = N; out.kn[s] = K;
      var fo = l.fd ? norm(l.fd) : norm([g * .2, 0, 1]), fu = l.fu || (Math.abs(fo[1]) > .8 ? sub(K, N) : [0, 1, 0]);
      var flatDir = norm([r.ft[0], 0, r.ft[2]]);
      W['foot' + s] = align(flatDir, [0, 1, 0], fo, fu);
      P['toes' + s] = add(N, mv(W['foot' + s], sub(J['toes' + s], J['foot' + s])));
      W['toes' + s] = l.toe ? mm(W['foot' + s], align(flatDir, [0, 1, 0], norm(add(mul(flatDir, Math.cos(l.toe * PI / 180)), [0, Math.sin(l.toe * PI / 180), 0])), norm(add([0, Math.cos(l.toe * PI / 180), 0], mul(flatDir, -Math.sin(l.toe * PI / 180)))))) : W['foot' + s];
      out.foot[s] = N;
    });
    function resolve(t, g) { return typeof t === 'function' ? t({ g: g, P: P, W: W, at: function (b, v) { return add(P[b], mv(W[b], v)); } }) : t; }
    function elbowDir(S0, t, r, a) { var k = ik(S0, t, r.lu, a.flat ? r.lf : r.lf + r.lh * .92, a.pole || [r.g * .5, -.4, -1], 36); return sub(k.m, S0); }
    var M = new Float32Array(B.bones.length * 12);
    B.bones.forEach(function (b, i) {
      var w = W[b], t = sub(P[b], mv(w, J[b]));
      M.set([w[0], w[3], w[6], t[0], w[1], w[4], w[7], t[1], w[2], w[5], w[8], t[2]], i * 12);
    });
    out.P = P; out.W = W; out.M = M; return out;
  }
  function sang(a, b, ax) { a = sub(a, mul(ax, dot(a, ax))); b = sub(b, mul(ax, dot(b, ax))); return Math.atan2(dot(cross(a, b), ax), dot(a, b)) * 180 / PI; }
  /* giro de A respecto de B alrededor del eje d, sin contar la flexión de la muñeca */
  function twist(A, B, d) { var q = mm(A, tr(B)), v = dot([q[7] - q[5], q[2] - q[6], q[3] - q[1]], d); return 2 * Math.atan2(v, Math.max(1e-6, 1 + q[0] + q[4] + q[8])) * 180 / PI; }
  /* rotación mínima que lleva a → b */
  function swing(a, b) { var x = cross(a, b), l = len(x); return l < 1e-5 ? I3 : axis(mul(x, 1 / l), Math.atan2(l, dot(a, b)) * 180 / PI); }
  function mx(v, g) { return v && typeof v !== 'function' ? [v[0] * g, v[1], v[2]] : v; }
  function mirA(a, g) { return Object.assign({}, a, { to: mx(a.to, g), pole: mx(a.pole, g), u: mx(a.u, g), f: mx(a.f, g), hd: mx(a.hd, g) }); }
  function mirL(l, g) { return Object.assign({}, l, { to: mx(l.to, g), pole: mx(l.pole, g), t: mx(l.t, g), s: mx(l.s, g), fd: mx(l.fd, g) }); }


  /* ---------- WebGL ---------- */
  var gl = null, cv = null, PB, PP, VA = {}, texD, texM, pb, dead = false, MK = {}, MO = [];
  var VS = '#version 300 es\nprecision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 pf;layout(location=3)in vec3 nf;layout(location=4)in vec4 bi;layout(location=5)in vec4 bw;layout(location=6)in vec3 pr;layout(location=7)in vec3 pn;layout(location=8)in vec3 pm;' +
    'uniform vec4 M[72];uniform mat4 VP;uniform vec2 gr;uniform float shad;out vec3 vr,vn,vw,vrn,vm;' +
    'void main(){float g=p.x>0.?gr.x:gr.y;vec3 q=mix(p,pf,g),m=mix(n,nf,g);vec4 a=vec4(0),b=vec4(0),c=vec4(0);for(int i=0;i<4;i++){int k=int(bi[i])*3;a+=M[k]*bw[i];b+=M[k+1]*bw[i];c+=M[k+2]*bw[i];}' +
    'vec4 h=vec4(q,1);vec3 w=vec3(dot(a,h),dot(b,h),dot(c,h));vn=vec3(dot(a.xyz,m),dot(b.xyz,m),dot(c.xyz,m));vr=pr;vrn=pn;vm=pm;' +
    'if(shad>.5){w.x+=w.y*.2;w.z-=w.y*.06;w.y=.002;}vw=w;gl_Position=VP*vec4(w,1);}';
  var FS = '#version 300 es\nprecision highp float;in vec3 vr,vn,vw,vrn,vm;uniform sampler2D D,H;uniform vec3 eye;uniform float shad,fem,pulse,def,sty,xr;out vec4 o;' +
    'vec2 uvOf(float back){return vec2((vr.x/1.24+.5)*.5+back*.5,1.-vr.y/1.8);}' +
    'void main(){if(shad>.5){o=vec4(0,0,0,.42);return;}' +
    'float bk=smoothstep(.12,-.12,vrn.z);vec4 d=mix(texture(D,uvOf(0.)),texture(D,uvOf(1.)),bk);vec2 cv=smoothstep(vec2(.43),vec2(.55),vm.xy);vec4 hs=vec4(cv*clamp(vm.z,0.,1.),.25+d.b*.6,1.),ht=vrn.z<0.?texture(H,uvOf(1.)):texture(H,uvOf(0.));ht.rg*=smoothstep(1.53,1.51,vr.y);float inr=smoothstep(.1,-.25,vrn.x*sign(vr.x))*smoothstep(.48,.54,vr.y)*smoothstep(.98,.9,vr.y),clf=smoothstep(.5,.46,vr.y)*smoothstep(.2,-.1,vrn.z),sf=max(inr,clf);vec4 h=mix(hs,ht,smoothstep(mix(.34,.72,sf),mix(.62,1.02,sf),abs(vrn.z)));' +
    'vec3 N=normalize(vn),V=normalize(eye-vw);float side=smoothstep(.22,.68,abs(vrn.z));' +
    /* relieve: gradiente en pantalla del mapa de alturas */
    'vec3 dx=dFdx(vw),dy=dFdy(vw);float hx=dFdx(d.b),hy=dFdy(d.b);vec3 r1=cross(dy,N),r2=cross(N,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(hx*r1+hy*r2);N=normalize(abs(dt)*N-g*.0125*side*def);' +
    'float line=min(1.,d.r)*side*def;' +
    'vec3 skin=mix(vec3(.60,.47,.40),vec3(.64,.49,.42),fem);' +
    'vec3 cP=mix(vec3(.78,.09,.07),vec3(.98,.22,.12),h.b),cS=mix(vec3(.86,.45,.10),vec3(1.,.66,.24),h.b);' +
    'vec3 c=skin*(1.-line*.26);c=mix(c,cS*(1.-line*.3),h.g*.92);c=mix(c,cP*(1.-line*.3),h.r*.96);' +
    /* ropa, calzado y cabello */
    'float mus=max(h.r,h.g);vec3 cm=mix(cS,cP,step(h.g,h.r))*(1.-line*.3);vec3 ck=vec3(.075,.08,.10),cg=vec3(.78,.56,.19);float ax=abs(vr.x);' +
    'float w=fwidth(vr.y)*1.2+.0008;float sh=smoothstep(1.03+w,1.03-w,vr.y)*smoothstep(.735-w,.735+w,vr.y)*step(ax,.27);' +
    'vec3 cl=mix(ck,cg,smoothstep(1.0-w,1.0+w,vr.y));cl=mix(cl,cm,mus*.93);float gone=sh*(1.-mus*.8);c=mix(c,cl,sh);' +
    'if(fem>.5){float st=smoothstep(.022+w,.022-w,abs(ax-.085))*step(1.3,vr.y)*step(vr.y,1.48);float tp=max(smoothstep(1.345+w,1.345-w,vr.y)*smoothstep(1.165-w,1.165+w,vr.y)*step(ax,.185),st);vec3 ct=mix(cg,ck,smoothstep(1.185-w,1.185+w,vr.y));c=mix(c,mix(ct,cm,mus*.93),tp);gone=max(gone,tp*(1.-mus*.8));}' +
    'float zp=smoothstep(.10+w,.10-w,vr.y);vec3 cz=mix(vec3(.85,.85,.87),vec3(.11,.115,.14),smoothstep(.02-w,.02+w,vr.y));cz=mix(cz,cg,smoothstep(.004,.0,abs(vr.y-.026)));c=mix(c,cz,zp);gone=max(gone,zp);' +
    'if(vr.y>1.5&&ax<.12){float hl=vr.y-1.668-max(0.,vr.z)*.5+.10*smoothstep(.055,-.035,vr.z);float hr=smoothstep(-.005,.005,hl);c=mix(c,vec3(.07,.055,.05),hr);gone=max(gone,hr);}' +
    /* estilos: 1 = rayos X · 2 = atlas · 3 = foco */
    'if(sty>.5)cm=mix(vec3(.62,.40,.16)*(.8+h.b*.3),cP*(1.-line*.3),step(h.g,h.r));float mk=smoothstep(.25,.6,mus)*(h.r>=h.g?1.:.72);float edge=smoothstep(.10,.34,mus)*(1.-smoothstep(.45,.8,mus));' +
    'if(sty>8.5){o=vec4(mk*step(h.g,h.r),0.,0.,1.);return;}'+
    'if(sty>.5&&sty<1.5){c=mix(vec3(.10,.14,.20)*(1.+d.b*.9)*(1.-line*.35),cm*1.25,mk);gone=mix(.7,0.,mk);}' +
    'else if(sty>1.5&&sty<2.5){vec3 at=vec3(.60,.62,.66)*(.80+d.b*.38)*(1.-line*.55);c=mix(at,cm*1.1,mk);c=mix(c,vec3(1.),edge*.75);gone=.4;}' +
    'else if(sty>2.5){float g=dot(c,vec3(.33));c=mix(mix(vec3(g),c,.35)*.42,cm*1.18,mk);c=mix(c,vec3(1.,.86,.6),edge*.55);}' +
    'if(xr>.5){if(h.r<.5)discard;o=vec4(cm*1.1,1.)*xr*.62;return;}' +
    'vec3 F=normalize(vec3(eye.x-vw.x,0.,eye.z-vw.z)),R=vec3(F.z,0.,-F.x);vec3 L1=normalize(F*.75+R*.55+vec3(0,.85,0)),L2=normalize(-F*.5-R*.85+vec3(0,.35,0)),L3=normalize(F*.8-R*.6+vec3(0,.15,0));' +
    'float a=dot(N,L1),df=max(0.,a*.84+.16),b=max(0.,dot(N,L2)),k=max(0.,dot(N,L3));float ao=.70+.30*N.y;' +
    'vec3 col=c*(df*vec3(1.16,1.07,.98)+k*vec3(.17,.19,.25)+vec3(.17,.18,.22)*ao);' +
    'float sp=pow(max(0.,dot(N,normalize(L1+V))),26.);col+=sp*mix(.20,.06,gone)*(1.+h.r*.9);' +
    'float nv=dot(N,V),fr=pow(1.-abs(nv),3.)*(nv<0.?.35:1.);col+=fr*(vec3(.24,.28,.40)*(.3+b))+b*c*vec3(.4,.46,.62)*.8;' +
    'col+=c*h.r*pulse*.4;if(sty>.5)col+=cm*mk*(sty<1.5?.42:.14);if(sty>.5&&sty<1.5)col+=(1.-mk)*fr*vec3(.10,.34,.55);col=pow(clamp(col,0.,1.),vec3(.9));o=vec4(col,1);}';
  var PV = '#version 300 es\nprecision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 c;uniform mat4 VP;uniform float shad;out vec3 vn,vw;out vec4 vc;' +
    'void main(){vec3 w=p;if(shad>.5){w.x+=w.y*.2;w.z-=w.y*.06;w.y=.002;}vn=n;vw=w;vc=c;gl_Position=VP*vec4(w,1);}';
  var PF = '#version 300 es\nprecision highp float;in vec3 vn,vw;in vec4 vc;uniform vec3 eye;uniform float shad;out vec4 o;' +
    'void main(){if(shad>.5){if(vc.a<.9)discard;o=vec4(0,0,0,.42);return;}vec3 N=normalize(vn),V=normalize(eye-vw);if(dot(N,V)<0.)N=-N;vec3 F=normalize(vec3(eye.x-vw.x,0.,eye.z-vw.z)),R=vec3(F.z,0.,-F.x);vec3 L1=normalize(F*.75+R*.55+vec3(0,.85,0)),L2=normalize(-F*.5-R*.85+vec3(0,.35,0));' +
    'float d=max(0.,dot(N,L1)*.8+.2);vec3 c=vc.rgb*(d*1.05+.24+max(0.,dot(N,L2))*.3);c+=pow(max(0.,dot(N,normalize(L1+V))),42.)*.32;o=vec4(c,1)*vc.a;o.a=vc.a;}';
  function prog(v, f) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(p, i).name; u[nm.replace('[0]', '')] = gl.getUniformLocation(p, nm); }
    return { p: p, u: u };
  }
  function init() {
    if (gl) return true; if (dead) return false;
    try {
      if (!mesh()) throw new Error('sin malla');
      cv = document.createElement('canvas'); cv.width = cv.height = 16;
      gl = cv.getContext('webgl2', { alpha: true, antialias: true, stencil: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
      if (!gl) throw new Error('sin WebGL2');
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); gl = null; MK = {}; MO = []; VA = {}; });
      PB = prog(VS, FS); PP = prog(PV, PF);
      ['m', 'f'].forEach(function (k) { VA[k] = bodyVA(k, 0); });
      VA.p = gl.createVertexArray(); gl.bindVertexArray(VA.p); pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb);
      [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(function (x) { gl.enableVertexAttribArray(x[0]); gl.vertexAttribPointer(x[0], x[1], gl.FLOAT, false, 40, x[2]); });
      gl.bindVertexArray(null);
      texD = tex(TW.musclePaint.relief());
      return true;
    } catch (e) { dead = true; gl = null; if (window.console) console.warn('Figura 3D no disponible:', e.message); return false; }
  }
  function bodyVA(k, fat) {
    var buf = function (d, loc, sz, ty) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, sz, ty || gl.FLOAT, ty && loc === 5, 0, 0); };
    var q = B[k], p = q.p, f = q.f, np = q.np, nf = q.nf;
    if (fat) { p = new Float32Array(q.p); f = new Float32Array(q.f); for (var i = 0; i < p.length; i++) { p[i] += q.dw[i] * fat; f[i] += q.dw[i] * fat; } np = normals(p, B.tri); nf = normals(f, B.tri); }
    var va = gl.createVertexArray(); gl.bindVertexArray(va);
    buf(p, 0, 3); buf(np, 1, 3); buf(f, 2, 3); buf(nf, 3, 3); buf(B.m.p, 6, 3); buf(B.m.np, 7, 3); buf(B.bi, 4, 4, gl.UNSIGNED_BYTE); buf(B.bw, 5, 4, gl.UNSIGNED_BYTE);
    var e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, B.tri, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return va;
  }
  function tex(c, t) {
    t = t || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /* ---------- geometría del equipo ---------- */
  function Geo() { this.v = []; }
  Geo.prototype.quad = function (a, b, c, d, na, nb, nc, nd, col) { var v = this.v; [[a, na], [b, nb], [c, nc], [a, na], [c, nc], [d, nd]].forEach(function (x) { v.push(x[0][0], x[0][1], x[0][2], x[1][0], x[1][1], x[1][2], col[0], col[1], col[2], col[3] == null ? 1 : col[3]); }); };
  Geo.prototype.cyl = function (a, b, r, col, r2, seg) {
    seg = seg || 18; r2 = r2 == null ? r : r2; var d = norm(sub(b, a)), f = frame(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]), u = f.slice(3, 6), w = f.slice(6, 9), nd = mul(d, -1);
    for (var i = 0; i < seg; i++) {
      var t0 = i / seg * 2 * PI, t1 = (i + 1) / seg * 2 * PI, n0 = add(mul(u, Math.cos(t0)), mul(w, Math.sin(t0))), n1 = add(mul(u, Math.cos(t1)), mul(w, Math.sin(t1)));
      var A0 = add(a, mul(n0, r)), A1 = add(a, mul(n1, r)), B0 = add(b, mul(n0, r2)), B1 = add(b, mul(n1, r2));
      this.quad(A0, A1, B1, B0, n0, n1, n1, n0, col); this.quad(a, A1, A0, a, nd, nd, nd, nd, col); this.quad(b, B0, B1, b, d, d, d, d, col);
    }
  };
  Geo.prototype.box = function (c, s, col, W) {
    W = W || I3; var X = mul(mv(W, [1, 0, 0]), s[0] / 2), Y = mul(mv(W, [0, 1, 0]), s[1] / 2), Z = mul(mv(W, [0, 0, 1]), s[2] / 2), me = this;
    [[X, Y, Z], [Y, Z, X], [Z, X, Y]].forEach(function (q) { [1, -1].forEach(function (g) { var n = norm(mul(q[0], g)), o = add(c, mul(q[0], g)); me.quad(add(add(o, q[1]), q[2]), add(sub(o, q[1]), q[2]), sub(sub(o, q[1]), q[2]), sub(add(o, q[1]), q[2]), n, n, n, n, col); }); });
  };
  Geo.prototype.ball = function (c, r, col, sy) {
    var S = 14, T = 9, me = this; sy = sy || 1; var pt = function (i, j) { var a = i / S * 2 * PI, b = j / T * PI; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; };
    for (var i = 0; i < S; i++) for (var j = 0; j < T; j++) { var q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], w = q.map(function (n) { return add(c, [n[0] * r, n[1] * r * sy, n[2] * r]); }); me.quad(w[0], w[1], w[2], w[3], q[0], q[1], q[2], q[3], col); }
  };
  Geo.prototype.tube = function (pts, r, col, seg) { for (var i = 1; i < pts.length; i++) this.cyl(pts[i - 1], pts[i], r, col, r, seg || 8); };

  /* Puntera de la zapatilla (cubre los dedos). */
  function shoe(g, S, s, sex) {
    var J = B[sex].J, t = J['toes' + s], W = S.W['toes' + s], P = S.P['toes' + s], q = function (v) { return add(P, mv(W, sub(v, t))); }, sg = s === 'L' ? 1 : -1, k = sex === 'f' ? .92 : 1;
    [[.018, .050 * k, .030, .082, [.82, .82, .85]], [.034, .046 * k, .034, .076, [.11, .115, .14]]].forEach(function (e, n) { g.ell(q([t[0] + sg * .004, e[0] + (n ? .002 : -.002), t[2] + .012]), [e[1], n ? e[2] : .017, e[3]], e[4], mm(W, axis([0, 1, 0], sg * 6))); });
  }
  Geo.prototype.ell = function (c, r, col, W) {
    var S = 14, T = 8, me = this, pt = function (i, j) { var a = i / S * 2 * PI, b = j / T * PI; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; };
    for (var i = 0; i < S; i++) for (var j = 0; j < T; j++) { var q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], w = q.map(function (n) { return add(c, mv(W, [n[0] * r[0], n[1] * r[1], n[2] * r[2]])); }), nn = q.map(function (n) { return norm(mv(W, [n[0] / r[0], n[1] / r[1], n[2] / r[2]])); }); me.quad(w[0], w[1], w[2], w[3], nn[0], nn[1], nn[2], nn[3], col); }
  };

  /* ---------- cámara ---------- */
  function vp(cam, asp) {
    var y = cam.yaw * PI / 180, p = cam.pitch * PI / 180, t = cam.at, e = add(t, mul([Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], cam.dist));
    var z = norm(sub(e, t)), x = norm(cross([0, 1, 0], z)), u = cross(z, x), f = 1 / Math.tan((cam.fov || 24) * PI / 360), n = .1, fr = 30;
    var fx = asp >= 1 ? f / asp : f, fy = asp >= 1 ? f : f * asp;
    var V = [x[0], u[0], z[0], 0, x[1], u[1], z[1], 0, x[2], u[2], z[2], 0, -dot(x, e), -dot(u, e), -dot(z, e), 1], P = [fx, 0, 0, 0, 0, fy, 0, 0, 0, 0, (fr + n) / (n - fr), -1, 0, 0, 2 * fr * n / (n - fr), 0], o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) for (var k = 0; k < 4; k++) o[c * 4 + r] += P[k * 4 + r] * V[c * 4 + k];
    return { m: o, e: e };
  }
  /* ---------- músculos sobre la superficie ----------
     El contorno se dibuja en dos láminas (frente y espalda). En los costados esa proyección se estira, así que ahí no se usa:
     el valor se completa por difusión entre vértices vecinos. Así el borde queda continuo alrededor del cuerpo.
     Devuelve por vértice [cobertura principal, cobertura de apoyo, intensidad]. */
  var NB = null;
  function neighbors() {
    if (NB) return NB; var T = B.tri, n = B.m.p.length / 3, L = [], i, k; for (i = 0; i < n; i++) L.push([]);
    var link = function (a, b) { if (L[a].indexOf(b) < 0) L[a].push(b); if (L[b].indexOf(a) < 0) L[b].push(a); };
    for (i = 0; i < T.length; i += 3) { link(T[i], T[i + 1]); link(T[i + 1], T[i + 2]); link(T[i + 2], T[i]); }
    var st = new Uint32Array(n + 1), e = []; for (i = 0; i < n; i++) { st[i] = e.length; for (k = 0; k < L[i].length; k++) e.push(L[i][k]); } st[n] = e.length; return NB = { st: st, e: new Uint32Array(e), n: n };
  }
  function paint(c, main, sec, heat) {
    var nb = neighbors(), n = nb.n, out = new Float32Array(n * 3); if (!main.length && !sec.length && !(heat && Object.keys(heat).length)) return out;
    var N = c.width, D = c.getContext('2d').getImageData(0, 0, N, N).data, p = B.m.p, q = B.m.np, w = new Float32Array(n), V = [new Float32Array(n), new Float32Array(n), new Float32Array(n)], O, i, k, it;
    for (i = 0; i < n; i++) {
      var x = p[i * 3], y = p[i * 3 + 1], nz = q[i * 3 + 2], back = nz < 0 ? 1 : 0, px = Math.round(((x / 1.24 + .5) * .5 + back * .5) * N), py = Math.round((1 - y / 1.8) * N), a = (Math.max(0, Math.min(N - 1, py)) * N + Math.max(0, Math.min(N - 1, px))) * 4, r = D[a] / 255, g = D[a + 1] / 255, t = Math.max(0, Math.min(1, (Math.abs(nz) - .18) / .37));
      if (y > 1.52) r = g = 0; w[i] = y > 1.52 ? 1 : t * t * (3 - 2 * t); V[0][i] = Math.min(1, r * (r > .1 ? 4 : 0)); V[1][i] = Math.min(1, g * (g > .1 ? 4 : 0)); V[2][i] = Math.max(r, g);
    }
    O = V.map(function (v) { return v.slice(); });
    var pass = function (v, o, keep) { var u = new Float32Array(n); for (var i = 0; i < n; i++) { var s = 0, a = nb.st[i], b = nb.st[i + 1]; for (var k = a; k < b; k++) s += v[nb.e[k]]; var m = b > a ? s / (b - a) : v[i]; u[i] = keep ? w[i] * o[i] + (1 - w[i]) * m : .5 * v[i] + .5 * m; } return u; };
    for (k = 0; k < 3; k++) { for (i = 0; i < n; i++) if (w[i] < .5) V[k][i] = 0; for (it = 0; it < 36; it++) V[k] = pass(V[k], O[k], true); for (it = 0; it < 5; it++) V[k] = pass(V[k]); }
    /* islas sueltas de pocos vértices: se descartan */
    [0, 1].forEach(function (k) { var v = V[k], seen = new Uint8Array(n); for (var i = 0; i < n; i++) { if (seen[i] || v[i] < .43) continue; var st = [i], g = []; seen[i] = 1; while (st.length) { var a = st.pop(); g.push(a); for (var e = nb.st[a]; e < nb.st[a + 1]; e++) { var b = nb.e[e]; if (!seen[b] && v[b] >= .43) { seen[b] = 1; st.push(b); } } } if (g.length < 9) g.forEach(function (a) { v[a] = 0; }); } });
    for (i = 0; i < n; i++) { var cov = Math.max(V[0][i], V[1][i]); out[i * 3] = V[0][i]; out[i * 3 + 1] = V[1][i]; out[i * 3 + 2] = cov > .05 ? Math.min(1, V[2][i] / cov) : 1; }
    return out;
  }
  function render(canvas, o) {
    if (!init()) return false;
    var w = canvas.width, h = canvas.height, sex = o.sex === 'f' ? 'f' : 'm', S = o.solved || solve(o.pose, sex), g = new Geo();
    if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w); cv.height = Math.max(cv.height, h); }
    if (sex === 'f') { var hq = function (v) { return add(S.P.head, mv(S.W.head, sub(v, B.f.J.head))); }, xr1 = o.sty === 1, hc = xr1 ? [.11, .15, .22] : [.075, .058, .052]; if (xr1) g.ball(hq([0, 1.655, -.070]), .044, hc); else { g.cyl(hq([0, 1.69, -.06]), hq([0, 1.70, -.10]), .022, [.78, .56, .19]); g.ball(hq([0, 1.70, -.115]), .042, hc); } }
    if (o.sty !== 1) ['L', 'R'].forEach(function (s) { shoe(g, S, s, sex); });
    if (o.props) o.props(g, S, o.t || 0);
    var key = (o.main || []).join() + '|' + (o.sec || []).join() + '|' + (o.heat ? JSON.stringify(o.heat) : '');
    var mk = MK[key], mb;
    if (!mk) {
      if (MO.length > 13) { var ok = MO.shift(); gl.deleteBuffer(MK[ok].b); gl.deleteTexture(MK[ok].t); delete MK[ok]; }
      var mc = TW.musclePaint.mask(o.main || [], o.sec || [], o.heat); mk = MK[key] = { t: tex(mc), b: gl.createBuffer() };
      gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, mk.b); gl.bufferData(gl.ARRAY_BUFFER, paint(mc, o.main || [], o.sec || [], o.heat), gl.STATIC_DRAW); MO.push(key);
    }
    mb = mk.b; texM = mk.t;
    var fk = Math.round((o.fat || 0) * 10), va = VA[sex + (fk || '')] || (VA[sex + fk] = bodyVA(sex, fk / 10));
    var C = vp(o.cam, w / h);
    gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    var drawBody = function (sh, xr) {
      gl.useProgram(PB.p); var u = PB.u; gl.uniform4fv(u.M, S.M); gl.uniformMatrix4fv(u.VP, false, C.m); gl.uniform2f(u.gr, S.gL, S.gR); gl.uniform1f(u.shad, sh); gl.uniform1f(u.sty, o.sty || 0); gl.uniform1f(u.xr, xr || 0); gl.uniform1f(u.fem, sex === 'f' ? 1 : 0); gl.uniform1f(u.pulse, o.pulse || 0); gl.uniform3fv(u.eye, C.e);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texD); gl.uniform1i(u.D, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texM); gl.uniform1i(u.H, 1); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1f(u.def, 1 - .8 * (o.fat || 0)); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, mb); gl.enableVertexAttribArray(8); gl.vertexAttribPointer(8, 3, gl.FLOAT, false, 0, 0); gl.drawElements(gl.TRIANGLES, B.tri.length, gl.UNSIGNED_SHORT, 0);
    };
    var np = g.v.length / 10;
    if (np) { gl.bindVertexArray(VA.p); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.DYNAMIC_DRAW); }
    var drawProps = function (sh) { if (!np) return; gl.useProgram(PP.p); gl.uniformMatrix4fv(PP.u.VP, false, C.m); gl.uniform1f(PP.u.shad, sh); gl.uniform3fv(PP.u.eye, C.e); gl.bindVertexArray(VA.p); gl.drawArrays(gl.TRIANGLES, 0, np); };
    if (!o.noShadow) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.depthMask(false);
      drawBody(1); drawProps(1); gl.disable(gl.STENCIL_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    if (o.sty === 9) { gl.colorMask(false, false, false, false); drawProps(0); gl.colorMask(true, true, true, true); np = 0; }   /* medición: el equipo solo tapa */
    drawBody(0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); drawProps(0);
    /* el músculo tapado por el cuerpo o el equipo se ve a través */
    if (o.sty && o.sty < 9) { gl.depthFunc(gl.GREATER); gl.depthMask(false); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); drawBody(0, o.sty === 1 ? 1 : .8); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.depthFunc(gl.LESS); }
    gl.disable(gl.BLEND); gl.bindVertexArray(null);
    var c2 = canvas.getContext('2d'); c2.clearRect(0, 0, w, h); c2.drawImage(cv, 0, cv.height - h, w, h, 0, 0, w, h);
    return true;
  }
  TW.fig3d = { ok: init, render: render, solve: solve, vp: vp };
  TW.f3 = { add: add, sub: sub, mul: mul, dot: dot, cross: cross, len: len, norm: norm, mix: mix, mm: mm, mv: mv, axis: axis, frame: frame, align: align, tr: tr, I3: I3, solve: solve, mesh: mesh, rig: function (s) { mesh(); return RIG[s]; } };
})();
