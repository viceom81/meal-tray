/* PBS 활동 페이지 공통(생각해요·집에서도): 소리·말하기, 익명 횟수 기록(이 기기에만), 「상황판으로」 단추.
   서버로 아무것도 보내지 않아요. 학생 이름·음식 이름·사진은 기록하지 않아요. */
(function () {
  'use strict';
  window.PBSUI = function (opt) {
    var Q = new URLSearchParams(location.search), muted = false, AC = null, getLevel = opt.getLevel || function () { return ''; };
    var $ = function (id) { return document.getElementById(id); };
    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
    var LOG = { events: [], stats: function () { try { return JSON.parse(lsGet(opt.key + '.stats') || '{}'); } catch (e) { return {}; } } };
    function rec(type, extra) {
      var lv = getLevel(), e = Object.assign({ type: type, level: lv, t: Date.now() }, extra || {});
      LOG.events.push(e); if (LOG.events.length > 300) LOG.events.shift();
      var s = LOG.stats(); s.v = 1; s.levels = s.levels || {}; var l = (s.levels[lv] = s.levels[lv] || {});
      l[type] = (l[type] || 0) + 1; s.updated = new Date().toISOString().slice(0, 10); lsSet(opt.key + '.stats', JSON.stringify(s));
      try { window.dispatchEvent(new CustomEvent(opt.event, { detail: e })); } catch (x) {}
    }
    function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
    function tone(freqs, dur, vol, type) {
      if (muted) return; var a = ac(); if (!a) return; var t0 = a.currentTime;
      freqs.forEach(function (f, i) {
        var o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + i * dur); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + i * dur + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (i + 1) * dur);
        o.connect(g); g.connect(a.destination); o.start(t0 + i * dur); o.stop(t0 + (i + 1) * dur + 0.02);
      });
    }
    var sfx = { ok: function () { tone([659, 880, 1175], 0.12, 0.22); }, no: function () { tone([330, 262], 0.18, 0.14, 'triangle'); }, tap: function () { tone([784], 0.06, 0.1); },
      star: function () { tone([880, 1175, 1568], 0.1, 0.2); }, done: function () { tone([523, 659, 784, 1047, 784, 1047], 0.14, 0.22); } };
    function speak(txt) {
      if (muted || !window.speechSynthesis) return;
      try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(txt); u.lang = 'ko-KR'; u.rate = 0.85; speechSynthesis.speak(u); } catch (e) {}
    }
    function josa(name) { var c = name.charCodeAt(name.length - 1); return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0) ? '은' : '는'; }
    function setGuide(txt, cls, talk) { var g = $('guide'); g.textContent = txt; g.className = 'guide' + (cls ? ' ' + cls : ''); if (talk) speak(talk === true ? txt : talk); }
    function setMuted(m) {
      muted = m; lsSet(opt.key + '.muted', m ? '1' : '0'); var b = $('sound'); b.setAttribute('aria-pressed', m ? 'false' : 'true');
      b.querySelector('.tx').textContent = m ? '소리 꺼짐' : '소리 켜짐'; b.querySelector('.ic').innerHTML = m ? '&#128263;' : '&#128266;'; if (m && window.speechSynthesis) try { speechSynthesis.cancel(); } catch (e) {}
    }
    function initSound() {
      setMuted(Q.get('sound') === 'off' || lsGet(opt.key + '.muted') === '1');
      $('sound').addEventListener('click', function () { setMuted(!muted); if (!muted) sfx.tap(); rec(opt.pre + '_sound'); });
    }
    function initBack() {   // PBS 큰 창에서 새 탭으로 왔어요: 돌아올 길(탭 닫기, 안 닫히면 상황판으로 이동)
      if (Q.get('from') !== 'pbs') return; var bk = $('back'); bk.hidden = false;
      bk.addEventListener('click', function (e) { e.preventDefault(); try { window.close(); } catch (x) {} setTimeout(function () { location.href = bk.getAttribute('href'); }, 300); });
    }
    return { Q: Q, $: $, lsGet: lsGet, lsSet: lsSet, el: el, LOG: LOG, rec: rec, sfx: sfx, speak: speak, josa: josa, setGuide: setGuide, setMuted: setMuted, isMuted: function () { return muted; }, initSound: initSound, initBack: initBack };
  };
})();
