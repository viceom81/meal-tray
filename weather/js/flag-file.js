/*
 * flag-file.js — 특수학급이 있는 학교 전용 「설정 파일로 보관하기 · 불러오기」
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요). 여는 곳: 「선생님」 서랍.
 * 기기를 바꾸거나 브라우저 기록이 지워져도 다시 정하지 않게, 정해 둔 것을 파일 하나로 이 기기에 내려받아요. 서버로 보내지 않아요.
 * 담는 것: 교실, 친구 수, 학년·반, 오는 교시, 캐릭터, 수준과 내 할 일, 칸, 이 시간 공부, 배울 말, 순서 그림 카드, 고친 시간표
 * 담지 않는 것: 별칭, 마음 기록, 칭찬 별, 오늘만의 것(결석·✓·노는 시간·오늘 목표)
 * 불러올 때: 같은 학교 파일인지 보고, 아는 열쇠만 받아요. 이 기기에 적어 둔 별칭은 그대로 두어요(파일에는 없으니까요).
 * API: window.JMFlagFile { open(), pack() → 파일 내용, check(o) → 문제 글 또는 '', apply(o) }
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit; if (!KT) return;
  var D = G.document, esc = KT.esc, P = 'jm-weather.flag.', OVR = 'jm-weather.tt.ovr.', APP = 'jigu-special-class', V = 1;
  var KEYS = ['room', 'counts', 'students', 'prof', 'visit', 'hub', 'slots', 'start', 'lesson', 'tools', 'tt.custom', 'setup', 'move', 'visit1'];
  function school() { return (G.JMSchool && G.JMSchool.id) || ''; }
  function raw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function parse(v) { if (v == null) return null; try { return JSON.parse(v); } catch (e) { return null; } }
  function each(p, fn) { if (isObj(p)) Object.keys(p).forEach(function (r) { if (isObj(p[r])) Object.keys(p[r]).forEach(function (no) { fn(p[r][no], r, no); }); }); }

  /** 오늘만의 것과 별칭을 빼고 담아요(내보낼 때도 들여올 때도 같은 체) */
  function sift(k, v) {
    if (!isObj(v)) return v;
    v = JSON.parse(JSON.stringify(v));
    if (k === 'prof') each(v, function (x) { if (isObj(x)) delete x.nick; });
    if (k === 'hub') delete v.done;
    if (k === 'slots') delete v.ok;
    if (k === 'start') delete v.d;
    if (k === 'visit1') Object.keys(v).forEach(function (id) { if (isObj(v[id])) Object.keys(v[id]).forEach(function (y) { if (y <= KT.ymd(KT.realNow())) delete v[id][y]; }); }); // 앞날 것만(다른 날 수업을 가져온 날, js/flag-move.js)
    if (k === 'lesson') delete v.goal;
    return v;
  }
  function ttKeys(stu) { // 이 교실 친구들의 반 시간표 열쇠(js/timetable-core.js 와 같은 꼴: 과정-학년-반)
    var t = G.JMTT && G.JMTT.core, out = []; if (!t || !t.classKey || !isObj(stu)) return out;
    Object.keys(stu).forEach(function (no) { var s = stu[no]; if (!isObj(s) || !(s.g > 0) || !(s.c > 0)) return; var k = t.classKey({ course: (t.COURSES && t.COURSES[0] && t.COURSES[0].id) || '초등', grade: +s.g, classNo: +s.c }); if (out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  function pack() {
    var o = { app: APP, v: V, school: school(), at: KT.ymd(new Date()), s: {}, tt: {} };
    KEYS.forEach(function (k) { var v = parse(raw(P + k)); if (v != null) o.s[k] = sift(k, v); });
    ttKeys((o.s.students || {})[o.s.room]).forEach(function (k) { var v = parse(raw(OVR + k)); if (isObj(v)) o.tt[k] = v; }); // 친구들 반 시간표 가운데 선생님이 고친 것
    return o;
  }
  function check(o) {
    if (!isObj(o) || o.app !== APP || !isObj(o.s)) return '이 파일은 특수학급 설정 파일이 아니에요.';
    if (o.v > V) return '더 새로운 화면에서 만든 파일이에요. 화면을 새로고침한 뒤 다시 해 주세요.';
    if (o.school !== school()) return '다른 학교에서 만든 파일이라 불러올 수 없어요.';
    if (!o.s.room || KT.F().rooms().indexOf(o.s.room) < 0) return '이 학교에 없는 교실의 설정이에요.';
    return '';
  }
  function put(k, v) { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); }
  function apply(o) {
    var nick = {}; each(parse(raw(P + 'prof')), function (x, r, no) { if (isObj(x) && x.nick) nick[r + '|' + no] = x.nick; });
    KEYS.forEach(function (k) {
      var v = o.s[k] == null ? null : sift(k, o.s[k]);
      if (k === 'prof') Object.keys(nick).forEach(function (id) { var a = id.split('|'), no = a.pop(), r = a.join('|'); if (r !== o.s.room) return; v = isObj(v) ? v : {}; v[r] = v[r] || {}; v[r][no] = v[r][no] || {}; v[r][no].nick = nick[id]; });
      put(P + k, v);
    });
    if (isObj(o.tt)) ttKeys((o.s.students || {})[o.s.room]).forEach(function (k) { if (isObj(o.tt[k])) put(OVR + k, o.tt[k]); });
  }

  function save() {
    var t = new Date(), a = D.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(pack(), null, 1)], { type: 'application/json' }));
    a.href = u; a.download = '특수학급_설정_' + KT.ymd(t).replace(/-/g, '') + '.json'; D.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 1500);
  }
  function open() {
    var step = 'home', msg = '', got = null, ST = G.JMFlagStart;
    function b(k, t, s, main) { return '<button type="button" class="fbd-di fff-b' + (main ? ' fbd-on' : '') + '" data-s="' + k + '"><b>' + t + '</b><small>' + s + '</small></button>'; }
    var S = ST.sheet('fff', '설정 파일', function () {
      var h = '<header><h3>' + (step === 'ask' ? '이 설정으로 바꿀까요?' : '설정 파일') + '</h3><span class="fbd-sp"></span><button type="button" class="fbd-pill" data-back data-s="x">닫기</button></header>';
      if (step === 'ask') return h + '<p class="fff-p"><b>' + esc(got.s.room) + ', 친구 ' + esc((isObj(got.s.counts) && +got.s.counts[got.s.room]) || 0) + '명</b> (' + esc(String(got.at || '').slice(0, 10)) + '에 보관한 파일)</p><p class="fff-p">지금 이 기기에 정해 둔 교실, 시간표, 칸, 공부 단계가 파일 내용으로 바뀌어요. 이 기기에 적어 둔 별칭은 그대로예요.</p><div class="fff-g">' + b('yes', '네, 바꿀게요', '화면이 새로 열려요', true) + b('no', '아니요', '그대로 두어요') + '</div>';
      return h + '<div class="fff-g">' + b('save', '파일로 보관하기', '이 기기에 내려받아요', true) + b('load', '파일 불러오기', '보관해 둔 파일을 골라요') + '</div>' + (msg ? '<p class="fbd-err fff-p" role="alert">' + esc(msg) + '</p>' : '') +
        '<p class="fff-p">별칭, 마음 기록, 칭찬 별은 담지 않아요. 인터넷으로 보내지도 않아요. 학년과 반, 오는 시간은 들어 있으니 파일은 학교 안에서만 써 주세요.</p>';
    }, function (k) {
      if (k === 'save') { save(); S.end(); KT.toast('설정 파일을 내려받았어요'); }
      else if (k === 'load') pick();
      else if (k === 'no') { step = 'home'; got = null; S.paint(); KT.hush(); }
      else if (k === 'yes') { apply(got); S.end(); G.location.reload(); }
    });
    function pick() {
      var inp = D.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json'; inp.hidden = true; D.body.appendChild(inp);
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
        f.text().then(function (t) { var o = null; try { o = JSON.parse(t); } catch (e) {} msg = check(o); if (!msg) { got = o; step = 'ask'; } S.paint(); KT.hush(); }, function () { msg = '파일을 읽지 못했어요.'; S.paint(); });
      });
      inp.click();
    }
  }
  G.JMFlagFile = { open: open, pack: pack, check: check, apply: apply };
})(window);
