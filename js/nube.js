/* Cuenta con Google y copia en la nube. Firebase se descarga solo si hay configuración (js/config.js).
   Modelo: users/{uid} = {rev, n, at, v}; users/{uid}/partes/{i} = {rev, d} con el estado en JSON troceado.
   Las fotos nunca se suben. */
(function () {
  'use strict';
  var TW = window.TW, F = null, auth = null, dbf = null, H = null, tm = 0, busy = null, SZ = 290000;
  var C = TW.cloud = { on: !!TW.FIREBASE, user: null, st: 'local', at: null, err: null };
  function say(st, err) { C.st = st; C.err = err || null; if (H) H.changed(); }
  function lib() { return window.TWFB ? Promise.resolve() : new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'js/fb.js'; s.onload = ok; s.onerror = function () { no(new Error('red')); }; document.head.appendChild(s); }); }
  /* hooks: { get(): estado, set(estado), changed(), session(user): Promise } */
  C.init = function (hooks) {
    H = hooks; if (!TW.FIREBASE) return Promise.resolve(false); C.on = true;
    return lib().then(function () {
      F = window.TWFB; var app = F.initializeApp(TW.FIREBASE); auth = F.getAuth(app); auth.languageCode = 'es'; dbf = F.getFirestore(app);
      F.onAuthStateChanged(auth, function (u) { var nu = u ? { uid: u.uid, name: u.displayName, mail: u.email, pic: u.photoURL } : null, ch = (nu && nu.uid) !== (C.user && C.user.uid); C.user = nu; if (ch) H.session(nu); else H.changed(); });
      document.addEventListener('visibilitychange', function () { if (C.user) { if (document.hidden) { if (tm) C.sync(); } else C.sync(); } });
      window.addEventListener('online', function () { if (C.user) C.sync(); });
      return true;
    }).catch(function () { say('sin conexión'); return false; });
  };
  C.signIn = function () {
    if (!F) return Promise.reject(new Error('red')); var pv = new F.GoogleAuthProvider(); pv.setCustomParameters({ prompt: 'select_account' });
    return F.signInWithPopup(auth, pv);
  };
  C.signOut = function () { clearTimeout(tm); tm = 0; return F.signOut(auth); };
  var ref = function (u) { return F.doc(dbf, 'users', u); }, part = function (u, i) { return F.doc(dbf, 'users', u, 'partes', String(i)); };
  function strip(s) { var o = Object.assign({}, s); TW.LOCAL_ONLY.forEach(function (k) { delete o[k]; }); return o; }
  /* Lee la copia de la nube: null si la cuenta es nueva. */
  C.pull = function (uid) {
    var go = function (k) {
      return F.getDoc(ref(uid)).then(function (m) {
        if (!m.exists()) return null; var d = m.data(), L = []; for (var i = 0; i < d.n; i++) L.push(F.getDoc(part(uid, i)));
        return Promise.all(L).then(function (P) { if (P.some(function (x) { return !x.exists() || x.data().rev !== d.rev; })) { if (k < 3) return go(k + 1); throw new Error('copia incompleta'); } return { rev: d.rev, state: JSON.parse(P.map(function (x) { return x.data().d; }).join('')) }; });
      });
    }; return go(0);
  };
  /* Sube si nadie más escribió desde nuestra última lectura; si no, une y reintenta. */
  function push(uid, k) {
    var K = 'cloud:' + uid;
    return TW.db.get(K).then(function (meta) {
      meta = meta || { rev: 0 }; var s = H.get(), at = s._at || 0, txt = JSON.stringify(strip(s)), n = Math.max(1, Math.ceil(txt.length / SZ));
      return F.runTransaction(dbf, function (tx) {
        return tx.get(ref(uid)).then(function (m) {
          var d = m.exists() ? m.data() : { rev: 0, n: 0 }; if (d.rev !== meta.rev) throw new Error('conflicto'); var rev = d.rev + 1;
          for (var i = 0; i < n; i++) tx.set(part(uid, i), { rev: rev, d: txt.slice(i * SZ, (i + 1) * SZ) }); for (; i < d.n; i++) tx.delete(part(uid, i));
          tx.set(ref(uid), { rev: rev, n: n, at: at, v: 1 }); return rev;
        });
      }).then(function (rev) { return TW.db.set(K, { rev: rev, at: at }); }).catch(function (e) {
        if (e.message !== 'conflicto' || k > 3) throw e;
        return C.pull(uid).then(function (r) { if (!r) return TW.db.set(K, { rev: 0 }); var cur = H.get(), mg = TW.mergeState(cur, r.state); TW.LOCAL_ONLY.forEach(function (x) { if (cur[x] !== undefined) mg[x] = cur[x]; else delete mg[x]; }); return Promise.resolve(H.set(mg)).then(function () { return TW.db.set(K, { rev: r.rev, at: r.state._at || 0 }); }); }).then(function () { return push(uid, k + 1); });
      });
    });
  }
  C.sync = function () {
    clearTimeout(tm); tm = 0; if (!C.user || !F) return Promise.resolve(); if (busy) return busy.then(function () { return C.sync(); }); var uid = C.user.uid;
    if (navigator.onLine === false) { say('pendiente'); return Promise.resolve(); } say('guardando');
    busy = Promise.all([TW.db.get('cloud:' + uid), F.getDoc(ref(uid))]).then(function (r) {
      var m = r[0] || { rev: 0 }, d = r[1].exists() ? r[1].data() : { rev: 0 };
      if (d.rev === m.rev && (H.get()._at || 0) === m.at) return; return push(uid, 0);
    }).then(function () { busy = null; C.at = Date.now(); say('al día'); }, function (e) { busy = null; say('error', e.code || e.message); });
    return busy;
  };
  C.touch = function () { if (!C.user) return; clearTimeout(tm); tm = setTimeout(C.sync, 5000); if (C.st === 'al día') say('pendiente'); };
  /* Borra la copia y la cuenta. Google pide confirmar la identidad antes. */
  C.remove = function () {
    var u = auth.currentUser, uid = u.uid; clearTimeout(tm);
    return F.reauthenticateWithPopup(u, new F.GoogleAuthProvider()).then(function () { return F.getDoc(ref(uid)); }).then(function (m) { var b = F.writeBatch(dbf), n = m.exists() ? m.data().n : 0; for (var i = 0; i < n; i++) b.delete(part(uid, i)); b.delete(ref(uid)); return b.commit(); }).then(function () { return TW.db.del('cloud:' + uid); }).then(function () { return F.deleteUser(u); });
  };
})();
