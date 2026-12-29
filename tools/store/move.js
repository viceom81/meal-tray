/*
 * move.js — 학교가 새 집(자기만의 주소)으로 옮길 때 이 기기의 설정을 그대로 가져가요: globalThis.JMMove   설명: docs/school-own-home.md
 * 브라우저는 주소가 다르면 저장 칸도 따로 둬요. 그래서 옛 집이 자기 칸의 것을 꺼내 새 집 창에 직접 건네줘요.
 *  · 주소에 싣지 않아요(학생 별칭이 방문 기록에 남지 않게). 서버로도 보내지 않아요. 창에서 창으로만 가요.
 *  · 옮기는 것은 「그 학교 것」뿐이에요. 다른 학교 칸은 꺼내지도 넣지도 않아요.
 *  · 베끼기만 하고 옛 집의 것은 지우지 않아요. 그래서 옛 집으로 되돌릴 수 있어요(옛 주소 뒤에 ?old=1).
 *  · 새 집에 이미 설정이 있으면 덮지 않아요. 하나라도 못 옮기면 「옮겼다」고 적지 않고 옛 집을 그대로 써요.
 * 창고 쪽(move.html)과 학교 집 쪽(house.html)이 같이 써요. 상황판의 설정은 창고 화면의 저장 칸에 있어서 창고 쪽이 꺼내고 넣어요.
 */
(function (W) {
  'use strict';
  var ID = /^[a-z][a-z0-9]{1,23}$/, DBS = ['jm-weather-calhide', 'jm-weather-calboard', 'jm-weather-song', 'meal-tray']; // 상황판이 쓰는 보관함 이름(뒤에 -학교 id 가 붙어요). 새로 만들면 여기에도 적어요
  function done(req) { return new Promise(function (ok, no) { req.onsuccess = function () { ok(req.result); }; req.onerror = function () { no(req.error); }; }); }
  function openDb(idb, name, make) { // make 가 없으면 있는 것만 열어요(없으면 null)
    return new Promise(function (ok, no) {
      var r = make ? idb.open(name, make.version) : idb.open(name), none = false;
      r.onupgradeneeded = function () { if (!make) { none = true; r.transaction.abort(); return; } make.stores.forEach(function (s) { if (!r.result.objectStoreNames.contains(s.name)) r.result.createObjectStore(s.name, { keyPath: s.keyPath, autoIncrement: s.auto }); }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function (e) { if (none) { if (e && e.preventDefault) e.preventDefault(); ok(null); } else no(r.error); }; r.onblocked = function () { no(new Error('blocked')); };
    });
  }
  var CHOSEN = ['jm-weather.user.v1', 'jm-weather.flag.room', 'jm-weather.flag.students', 'jm-weather.flag.setup', 'jm-weather.tt.class', 'jm-weather.bell.set']; // 열기만 해서는 안 생기고, 선생님이 고르거나 적어야 생기는 칸
  var M = {
    DBS: DBS,
    /** 이 저장 칸에 선생님이 정한 것이 있나(반·교실·학생·종 시간) */
    chosen: function (ls, id) { return CHOSEN.some(function (k) { return ls.getItem('jm.sch.' + id + ':' + k) != null; }); },
    /** 이 저장 칸에서 그 학교 것만 꺼내요 → { v, id, ls: {칸: 값}, dbs: [...] } */
    dump: function (ls, idb, id) {
      if (!ID.test(id) || id === 'jeongmun') return Promise.reject(new Error('id'));
      var P = 'jm.sch.' + id + ':', out = { v: 1, id: id, ls: {}, dbs: [] };
      for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k && k.indexOf(P) === 0) out.ls[k.slice(P.length)] = ls.getItem(k); }
      return DBS.reduce(function (p, base) {
        return p.then(function () { return openDb(idb, base + '-' + id); }).then(function (db) {
          if (!db) return;
          var one = { base: base, version: db.version, stores: [] };
          return [].slice.call(db.objectStoreNames).reduce(function (q, name) {
            return q.then(function () { var s = db.transaction(name).objectStore(name); return Promise.all([done(s.getAllKeys()), done(s.getAll())]).then(function (a) { one.stores.push({ name: name, keyPath: s.keyPath, auto: !!s.autoIncrement, keys: a[0], values: a[1] }); }); });
          }, Promise.resolve()).then(function () { db.close(); out.dbs.push(one); });
        });
      }, Promise.resolve()).then(function () { return out; });
    },
    /** 꺼낸 것을 이 저장 칸에 넣고, 정말 들어갔는지 다시 읽어 봐요 → 넣은 개수 */
    fill: function (ls, idb, id, data) {
      if (!ID.test(id) || id === 'jeongmun' || !data || data.v !== 1 || data.id !== id || !data.ls || !Array.isArray(data.dbs)) return Promise.reject(new Error('data'));
      var P = 'jm.sch.' + id + ':', ks = Object.keys(data.ls), n = 0;
      try { ks.forEach(function (k) { ls.setItem(P + k, data.ls[k]); if (ls.getItem(P + k) !== String(data.ls[k])) throw new Error('save'); n++; }); } catch (e) { return Promise.reject(e); }
      return data.dbs.filter(function (d) { return DBS.indexOf(d.base) >= 0; }).reduce(function (p, d) {
        return p.then(function () { return openDb(idb, d.base + '-' + id, d); }).then(function (db) {
          return d.stores.reduce(function (q, s) {
            return q.then(function () { return new Promise(function (ok, no) { var t = db.transaction(s.name, 'readwrite'), o = t.objectStore(s.name); s.values.forEach(function (v, i) { if (s.keyPath == null) o.put(v, s.keys[i]); else o.put(v); n++; }); t.oncomplete = ok; t.onerror = t.onabort = function () { no(t.error || new Error('idb')); }; }); });
          }, Promise.resolve()).then(function () { db.close(); });
        });
      }, Promise.resolve()).then(function () { return n; });
    },
    /** 창고 쪽: 약속한 학교 집에서 온 부탁만 들어줘요(allow = 학교 집 주소들) */
    store: function (allow) {
      if (W.parent === W) return;
      W.addEventListener('message', function (e) {
        var d = e.data; if (e.source !== W.parent || allow.indexOf(e.origin) < 0 || !d || !/^jm-move-(get|put)$/.test(d.type)) return;
        var say = function (o) { o.type = 'jm-move-' + (d.type === 'jm-move-get' ? 'got' : 'saved'); W.parent.postMessage(o, e.origin); };
        Promise.resolve().then(function () { return d.type === 'jm-move-get' ? M.dump(W.localStorage, W.indexedDB, d.id) : d.keep && ID.test(d.id) && M.chosen(W.localStorage, d.id) ? 'kept' : M.fill(W.localStorage, W.indexedDB, d.id, d.data); })
          .then(function (r) { say({ ok: true, result: r }); }, function (x) { say({ ok: false, why: String(x && x.message || x).slice(0, 60) }); });
      });
      allow.forEach(function (o) { try { W.parent.postMessage({ type: 'jm-move-here' }, o); } catch (x) {} });
    },
    /** 학교 집에서 창고 쪽에 부탁하기 */
    ask: function (store, msg) {
      return new Promise(function (ok, no) {
        var f = W.document.createElement('iframe'), t = W.setTimeout(function () { end(no, new Error('시간이 지났어요')); }, 60000);
        function end(fn, v) { W.clearTimeout(t); W.removeEventListener('message', on); f.remove(); fn(v); }
        function on(e) {
          if (e.origin !== store || e.source !== f.contentWindow || !e.data) return;
          if (e.data.type === 'jm-move-here') f.contentWindow.postMessage(msg, store);
          else if (/^jm-move-(got|saved)$/.test(e.data.type)) { if (e.data.ok) end(ok, e.data.result); else end(no, new Error(e.data.why)); }
        }
        W.addEventListener('message', on); f.hidden = true; f.title = '설정 옮기기'; f.src = store + '/move.html'; W.document.body.appendChild(f);
      });
    },
    /** 학교 집이 열릴 때 가장 먼저 물어봐요. true 면 상황판을 띄우지 않고 이쪽이 이어받아요.
     *  map = { to: { 학교 id: 새 집 주소 } }(옛 집) · { from: [옛 집 주소] }(새 집) · done = 이 기기에 이 학교 설정이 있나
     *  map.get = 옛 집이 창고 화면이 아니라 상황판 자신일 때(배봉초의 옛 주소) 꺼내는 법 · map.keep = 새 집 창고 칸에 선생님이 정한 것이 있으면 덮지 않기 */
    house: function (map, id, done1, store, hash) {
      var L = W.localStorage, $ = function (i) { return W.document.getElementById(i); }, q = new URLSearchParams(W.location.search), to = map.to && Object.prototype.hasOwnProperty.call(map.to, id) ? map.to[id] : '', FLAG = 'jm.moved.' + id, b;
      if (to) { // 옛 집
        var gone = ''; try { if (q.has('old')) L.removeItem(FLAG); gone = L.getItem(FLAG); } catch (e) {}
        if (gone === to || (!done1 && !q.has('old'))) { W.location.replace(to + '/' + (hash || '')); return true; } // 이미 옮긴 기기이거나, 이 기기에 옮길 것이 없으면 새 집으로
        b = $('move'); if (!b) return false; b.hidden = false; W.setTimeout(function () { if (!b.disabled) b.hidden = true; }, 30000);
        b.onclick = function () {
          var w = W.open(to + '/?move=1', '_blank'), origin = new URL(to).origin; if (!w) { b.textContent = '새 창이 막혔어요. 막기를 풀고 다시 눌러 주세요'; return; }
          b.disabled = true; b.textContent = '옮기고 있어요…';
          var fail = function (t) { W.removeEventListener('message', on); W.clearTimeout(tm); b.disabled = false; b.textContent = '못 옮겼어요. 지금 상황판은 그대로예요. 다시 하기'; if (t) try { w.postMessage({ type: 'jm-move-stop' }, origin); } catch (e) {} };
          var tm = W.setTimeout(fail, 120000);
          function on(e) {
            if (e.origin !== origin || e.source !== w || !e.data) return;
            if (e.data.type === 'jm-move-ready') (map.get ? map.get() : M.ask(store, { type: 'jm-move-get', id: id })).then(function (data) { w.postMessage({ type: 'jm-move', id: id, setup: L.getItem('jm.setup.' + id), told: L.getItem('jm.told.' + id), quiet: L.getItem('jm.quiet'), data: data }, origin); }).catch(function () { fail(true); });
            else if (e.data.type === 'jm-move-done') { W.removeEventListener('message', on); W.clearTimeout(tm); try { L.setItem(FLAG, to); } catch (x) {} b.textContent = '새 주소로 옮겼어요. 이 창은 닫아도 돼요'; }
            else if (e.data.type === 'jm-move-fail') fail(false);
          }
          W.addEventListener('message', on);
        };
        return false;
      }
      if (map.from && q.has('move') && W.opener) { // 새 집: 옛 집이 연 창
        var say = $('say'), src = '', back = function (t) { W.opener.postMessage({ type: t }, src); };
        say.textContent = '쓰던 설정을 옮기고 있어요…';
        W.addEventListener('message', function (e) {
          var d = e.data; if (map.from.indexOf(e.origin) < 0 || e.source !== W.opener || !d) return; src = e.origin;
          if (d.type === 'jm-move-stop') { say.textContent = '옮기지 못했어요. 이 창을 닫고 쓰던 상황판을 그대로 써 주세요.'; return; }
          if (d.type !== 'jm-move' || d.id !== id) return;
          if (done1) { back('jm-move-done'); say.textContent = '이 기기는 이미 옮겼어요. 새 주소의 설정을 그대로 써요.'; W.setTimeout(function () { W.location.replace('/'); }, 2500); return; }
          M.ask(store, { type: 'jm-move-put', id: id, data: d.data, keep: !!map.keep }).then(function (r) { // 학교 설정은 맨 나중에 적어요. 그 앞에서 끊기면 「아직 안 옮긴 기기」로 남아요
            if (d.told) L.setItem('jm.told.' + id, d.told); if (d.quiet) L.setItem('jm.quiet', d.quiet); if (d.setup) L.setItem('jm.setup.' + id, d.setup);
            back('jm-move-done'); say.textContent = r === 'kept' ? '이 기기는 새 주소에서 이미 쓰고 있어요. 새 주소의 설정을 그대로 써요.' : '다 옮겼어요. 여기가 우리 학교 새 주소예요.'; W.setTimeout(function () { W.location.replace('/'); }, 2500);
          }).catch(function () { back('jm-move-fail'); say.textContent = '옮기지 못했어요. 이 창을 닫고 쓰던 상황판을 그대로 써 주세요.'; });
        });
        map.from.forEach(function (u) { try { W.opener.postMessage({ type: 'jm-move-ready' }, u); } catch (e) {} });
        return true;
      }
      return false;
    }
  };
  W.JMMove = M;
})(globalThis);
