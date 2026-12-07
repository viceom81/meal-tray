/*
 * control.js — 「정문 관리자」 앱의 「상황판」 탭(원격 조절 · 행사 자료 · 개발자 노트), 「에이랩」 탭, 설정의 「메일 알림」, 홈의 상황판 카드.
 * ------------------------------------------------------------------------------------------------
 * 서버: 기존 메시지함 웹 앱(Code.gs) 하나. 로그인 열쇠(atk)는 shim.js(JMAdminAuth.api)가 본문에만 실어 보내요. PIN 은 여기서 다루지 않아요.
 *   원격 조절: ctlGet(읽기) · ctlSet {set:{…}}(atk). 값 null = 「기기 설정 따르기」(그 칠판에 저장된 설정 그대로). 칠판(js/remote-ctl.js)은 수업 시간대 10분마다 + 종 시각 · 밤·주말 60분마다 읽어요(../js/poll-plan.js, config pollPlan).
 *     모아서 보내기(2026-12-07): 켜면 바꾸는 것을 목록에 담았다가 「보내기」 한 번에 ctlSet 하나로 보내요(서버는 그대로 — 여러 칸 patch 는 원래 받아요).
 *     보낸 뒤 「교실 화면에 10분 안에 저절로 반영돼요(밤·주말은 1시간 안)」 안내(JMPollPlan.sendHint). 교실 쪽에 조작을 요구하지 않아요.
 *     새로고침 = reloadNonce 를 새 숫자(지금 시각)로, 강제 재시작 = hardReload 를 새 숫자로. 칠판은 열린 창이 닫힌 뒤에 다시 열어요.
 *   행사 자료: evtList · evtSet {row} · evtDelete {id} (atk). 링크 규칙·길이는 서버(evtValidate_)가 최종 검사해요(여기 검사는 미리 알려 주기만).
 *   개발자 노트: 초안 = 저장소 weather/devnotes/pending/*.json(공개 파일), 보낸 것 = noteList. 「보내기」 = noteSend(atk, 같은 id 는 한 번만 저장). 상황판 승인 팝업(js/devnote-admin.js)과 같은 규칙.
 *   에이랩: 기존 승인 창(../js/gallery-admin.js)의 목록(galleryList)을 그대로 보고, 숨기기·다시 공개·삭제는 galleryHide · galleryDelete(atk), 규칙은 기존 「주의사항 고치기」 창.
 *     긴급 정지 = 규칙(galleryRules)의 killSwitch 만 바꿔 새 판으로 저장(reconsent:false, 다시 동의 묻지 않음). 켜면 새 프로그램 올리기가 멈춰요(전시는 그대로).
 *   메일 알림: ctlNotify {op:'get'|'set'|'test', on}(atk). 받는 주소는 서버가 가려서(앞 두 글자만) 보여 줘요.
 * 서버 글은 HTML 로 넣을 때 모두 esc() 를 거쳐요. 올라온 프로그램은 여기서 열지 않아요(미리보기는 기존 승인 창의 격리 칸에서만).
 * 새 서버로 올리기 전(옛 서버)에는 ctl·evtList 를 몰라 'action' 오류 → 「서버를 새 판으로 올리면 쓸 수 있어요」 안내만 보여요.
 * 시험: ?mock (시험 서버: ../js/msgbox-mock.js · ../js/gallery-admin-mock.js, 진짜 자료 아님).
 */
(function (g) {
  'use strict';
  var X = g.JMAdminApp; if (!X || !X.panels) return;
  var E = X.ext, A = E.A, $ = E.$, esc = E.esc, S = X.state, P = X.panels, ACT = E.ACT;
  var OLD_MSG = '서버를 새 판으로 올리면 쓸 수 있어요. (선생님이 서버 배포를 해야 해요)';
  var OK_URL = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
  var BREAK = [['recess', '쉬는 시간 안내창', '쉬는 시간마다 뜨는 「쉬는 시간이에요」 창'], ['song', '쉬는 시간 동요', '쉬는 시간 동요 듣기 창'], ['studyready', '공부 준비', '수업 전 「공부 준비」 창'], ['breaktodo', '쉬는 시간 할 일', '화장실·물 마시기 같은 할 일 창'], ['lunch', '점심시간 영상', '점심시간 영상 창']];
  var SUBS = [['ctl', '🖥️ 원격'], ['ev', '🗓️ 행사 자료'], ['dn', '📝 개발자 노트']];
  function codeOld(e) { var c = e && e.code; return c === 'pin' || c === 'nopin' || c === 'action'; }
  function ssGet(k) { try { return sessionStorage.getItem('jm-admin-app.' + k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem('jm-admin-app.' + k, v); } catch (e) {} }
  function failAuth(e) { if (e && e.code === 'auth') { E.fail(e); return true; } return false; }
  function setHtml(el, h) { if (el && el._h !== h) { var top = el.scrollTop; el._h = h; el.innerHTML = h; el.scrollTop = top; } }
  function pad(n) { return E.pad(n); }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function today() { return ymd(new Date()); }
  function pd(y) { return new Date(+y.slice(0, 4), +y.slice(4, 6) - 1, +y.slice(6, 8)); }
  function plus(y, n) { var d = pd(y); d.setDate(d.getDate() + n); return ymd(d); }
  function dash(y) { return /^\d{8}$/.test(y || '') ? y.slice(0, 4) + '-' + y.slice(4, 6) + '-' + y.slice(6, 8) : ''; }
  function undash(v) { return String(v || '').replace(/-/g, ''); }
  function md(y) { if (!/^\d{8}$/.test(y || '')) return ''; var d = pd(y); return (d.getMonth() + 1) + '/' + d.getDate(); }
  var V = { sub: /^(ctl|ev|dn)$/.test(ssGet('ctlsub') || '') ? ssGet('ctlsub') : 'ctl' };

  /* ═══════════════ 원격 조절 ═══════════════ */
  var C = { rev: null, at: 0, c: null, by: '', loaded: false, loading: false, err: '', old: false, tried: false, pend: {}, vol: 60, batch: ssGet('ctlbatch') === '1', q: {}, ql: [], sentAt: 0 };
  function hint() { try { if (g.JMPollPlan) return JMPollPlan.sendHint(); } catch (e) {} return '교실 화면에 10분 안에 저절로 반영돼요(밤·주말은 1시간 안).'; }
  /* 모아서 보내기: 켜져 있으면 담기만, 꺼져 있으면 바로 보내기 */
  function qKeyHas(key) { var p = key.split('.'); return p.length === 2 ? !!(C.q[p[0]] && Object.prototype.hasOwnProperty.call(C.q[p[0]], p[1])) : Object.prototype.hasOwnProperty.call(C.q, key); }
  function qGet(key) { var p = key.split('.'); return p.length === 2 ? C.q[p[0]][p[1]] : C.q[key]; }
  function shown(key) { return qKeyHas(key) ? qGet(key) : getv(key); }
  function put(patch, label, key, okMsg) {
    if (!C.batch) return ctlSet(patch, key, okMsg);
    Object.keys(patch).forEach(function (k) {
      var v = patch[k];
      if (v && typeof v === 'object') { C.q[k] = C.q[k] || {}; Object.keys(v).forEach(function (k2) { C.q[k][k2] = v[k2]; }); } else C.q[k] = v;
    });
    C.ql = C.ql.filter(function (x) { return x.key !== key; }).concat([{ key: key, label: label }]);
    E.toast('보낼 목록에 담았어요(' + C.ql.length + '개). 다 고르면 「보내기」를 눌러요.');
    paintCtl();
    return Promise.resolve();
  }
  function triWord(v, offWord) { return v === null ? '기기 설정 따르기' : v ? '켜기' : (offWord || '끄기'); }
  function ctlLoad() {
    if (!A.loggedIn() || C.loading) return Promise.resolve();
    C.loading = true; C.tried = true; paintCtl();
    return A.api({ action: 'ctlGet' }).then(function (j) {
      C.rev = j.rev; C.at = +j.at || 0; C.c = j.c || null; C.loaded = !!C.c; C.err = ''; C.old = false;
      if (C.c && C.c.sound && typeof C.c.sound.volume === 'number') C.vol = C.c.sound.volume;
    }, function (e) {
      if (failAuth(e)) return;
      C.old = codeOld(e); C.err = C.old ? OLD_MSG : A.friendly(e);
    }).then(function () { C.loading = false; paintCtl(); E.renderHome(); });
  }
  function ctlSet(patch, key, okMsg) {
    if (C.pend[key]) return Promise.resolve();
    C.pend[key] = true; paintCtl();
    return A.api({ action: 'ctlSet', set: patch, by: '관리자 앱' }).then(function (j) {
      C.rev = j.rev; C.at = +j.at || Date.now(); C.c = j.c || C.c; C.by = j.by || ''; C.loaded = true; C.err = ''; C.old = false;
      C.sentAt = Date.now();
      if (okMsg) E.toast(okMsg + ' ' + hint());
    }, function (e) {
      if (failAuth(e)) return;
      if (codeOld(e)) { C.old = true; C.err = OLD_MSG; }
      E.toast(codeOld(e) ? OLD_MSG : '바꾸지 못했어요. ' + A.friendly(e), true);
    }).then(function () { delete C.pend[key]; paintCtl(); E.renderHome(); });
  }
  function fixedCount() {
    if (!C.c) return 0; var n = 0, s = C.c.sound || {}, w = C.c.breakWins || {};
    ['master', 'voice', 'volume'].forEach(function (k) { if (s[k] != null) n++; });
    BREAK.forEach(function (b) { if (w[b[0]] != null) n++; });
    return n;
  }
  function getv(key) { var p = key.split('.'), o = C.c || {}; return o[p[0]] ? (o[p[0]][p[1]] === undefined ? null : o[p[0]][p[1]]) : null; }
  function tri(key, label, offWord) {
    var v = shown(key), busy = !!C.pend[key] || !!C.pend.batch, queued = qKeyHas(key);
    var opts = [[null, '기기 설정 따르기', 'dev'], [true, '켜기', 'on'], [false, offWord || '끄기', 'off']]; // 모양 이름은 v-… (선택 표시 'on' 과 겹치지 않게)
    return '<div class="ctl-row"><div class="ctl-lab">' + label + (busy ? ' <small class="ctl-busy">저장 중…</small>' : queued ? ' <small class="ctl-busy">담김(아직 안 보냄)</small>' : v === null ? '' : ' <small class="ctl-fix">관리자가 정함</small>') + '</div>' +
      '<div class="seg ctl-seg" role="radiogroup" aria-label="' + esc(label) + '">' + opts.map(function (o) {
        var on = v === o[0];
        return '<button type="button" role="radio" aria-checked="' + on + '" class="v-' + o[2] + (on ? ' on' : '') + '" data-act="ctlTri" data-k="' + key + '" data-v="' + o[2] + '"' + (busy ? ' disabled' : '') + '>' + o[1] + '</button>';
      }).join('') + '</div></div>';
  }
  function volRow() {
    var v = shown('sound.volume'), busy = !!C.pend['sound.volume'] || !!C.pend.batch, dev = v === null, shownV = dev ? C.vol : v, queued = qKeyHas('sound.volume');
    return '<div class="ctl-row"><div class="ctl-lab">볼륨 <b class="ctl-volv" id="ctlVolV">' + (dev ? '' : shownV) + '</b>' + (busy ? ' <small class="ctl-busy">저장 중…</small>' : queued ? ' <small class="ctl-busy">담김(아직 안 보냄)</small>' : dev ? '' : ' <small class="ctl-fix">관리자가 정함</small>') + '</div>' +
      '<div class="seg ctl-seg two" role="radiogroup" aria-label="볼륨"><button type="button" role="radio" aria-checked="' + dev + '" class="v-dev' + (dev ? ' on' : '') + '" data-act="ctlVolMode" data-v="dev"' + (busy ? ' disabled' : '') + '>기기 설정 따르기</button>' +
      '<button type="button" role="radio" aria-checked="' + !dev + '" class="v-on' + (!dev ? ' on' : '') + '" data-act="ctlVolMode" data-v="set"' + (busy ? ' disabled' : '') + '>여기서 정하기</button></div>' +
      (dev ? '' : '<div class="ctl-vol"><span aria-hidden="true">🔈</span><input type="range" id="ctlVol" min="0" max="100" step="5" value="' + shownV + '" aria-label="볼륨(0~100)"' + (busy ? ' disabled' : '') + '><span aria-hidden="true">🔊</span></div><p class="ctl-hint">손을 떼면 저장돼요. 0이면 소리가 안 나요.</p>') + '</div>';
  }
  function paintCtl() {
    var el = $('ctlScroll'); if (!el) return;
    var h = '<div class="ctl-wrap">';
    if (!C.loaded) {
      h += '<div class="empty">' + (C.err ? esc(C.err) + '<br><button type="button" class="btn sm" data-act="ctlRetry" style="margin-top:10px">다시 확인</button>' : '불러오는 중…') + '</div>';
    } else {
      var c = C.c, rn = c.reloadNonce, hr = c.hardReload;
      h += '<div class="card ctl-card ctl-stat"><div class="ctl-st1"><b>' + (C.err ? '⚠️ ' + esc(C.err) : '✅ 서버에 저장된 설정') + '</b><button type="button" class="btn sm" data-act="ctlRetry" aria-label="원격 설정 다시 읽기">↻</button></div>' +
        '<div class="kv"><span>마지막 적용</span><b>' + (C.at ? esc(E.full(C.at)) : '아직 없음') + '</b></div><div class="kv"><span>설정 번호(rev)</span><b>' + esc(String(C.rev == null ? '-' : C.rev)) + '</b></div>' +
        (C.by ? '<div class="kv"><span>바꾼 곳</span><b>' + esc(C.by) + '</b></div>' : '') +
        '<p class="ctl-hint">' + esc(hint()) + ' 「기기 설정 따르기」는 칠판마다 저장된 설정을 그대로 써요.</p>' +
        (C.sentAt ? '<p class="ctl-hint ctl-sent">✅ ' + esc(new Date(C.sentAt).toTimeString().slice(0, 5)) + '에 보냈어요. ' + esc(hint()) + '</p>' : '') +
        '<div class="ctl-row"><div class="ctl-lab">모아서 보내기 <small class="ctl-busy">' + (C.batch ? '켜짐: 바꾸는 것을 목록에 담았다가 한 번에 보내요' : '꺼짐: 누르면 바로 보내요') + '</small></div>' +
        '<div class="seg ctl-seg two" role="radiogroup" aria-label="모아서 보내기"><button type="button" role="radio" aria-checked="' + !C.batch + '" class="v-dev' + (!C.batch ? ' on' : '') + '" data-act="ctlBatch" data-v="0">바로 보내기</button>' +
        '<button type="button" role="radio" aria-checked="' + C.batch + '" class="v-on' + (C.batch ? ' on' : '') + '" data-act="ctlBatch" data-v="1">모아서 보내기</button></div></div></div>';
      if (C.batch) h += '<div class="card ctl-card ctl-stat ctl-queue"><h2>📦 보낼 목록 ' + C.ql.length + '개</h2>' +
        (C.ql.length ? '<ul class="ctl-ql">' + C.ql.map(function (x) { return '<li>' + esc(x.label) + '</li>'; }).join('') + '</ul>' : '<p class="ctl-hint">아래에서 바꾸면 여기에 담겨요.</p>') +
        '<div class="ctl-two"><button type="button" class="btn main" data-act="ctlQSend"' + (C.ql.length && !C.pend.batch ? '' : ' disabled') + '>📤 보내기(' + C.ql.length + '개 한 번에)</button>' +
        '<button type="button" class="btn" data-act="ctlQClear"' + (C.ql.length ? '' : ' disabled') + '>비우기</button></div></div>';
      h += '<div class="ctl-col"><div class="card ctl-card"><h2>🔄 전자칠판 다시 열기</h2><div class="ctl-two">' +
        '<button type="button" class="btn main" data-act="ctlReload" data-k="soft"' + (C.pend.reloadNonce ? ' disabled' : '') + '>🔄 새로고침</button>' +
        '<button type="button" class="btn danger" data-act="ctlReload" data-k="hard"' + (C.pend.hardReload ? ' disabled' : '') + '>⚡ 강제 재시작</button></div>' +
        '<p class="ctl-hint">새로고침: 열린 창이 닫힌 뒤 모든 칠판이 조용히 다시 열려요. 강제 재시작: 저장해 둔 화면 파일을 버리고 새로 받아요(화면이 이상할 때).</p>' +
        (rn > 1e12 || hr > 1e12 ? '<p class="ctl-hint">' + (rn > 1e12 ? '마지막 새로고침 신호 ' + esc(E.full(rn)) : '') + (rn > 1e12 && hr > 1e12 ? ' · ' : '') + (hr > 1e12 ? '마지막 강제 재시작 ' + esc(E.full(hr)) : '') + '</p>' : '') + '</div>';
      h += '<div class="card ctl-card"><h2>🔊 소리</h2>' + tri('sound.master', '전체 소리', '모두 끄기') + tri('sound.voice', '음성 안내') + volRow() + '</div></div>';
      h += '<div class="ctl-col"><div class="card ctl-card"><h2>☕ 쉬는 시간 창</h2>' + BREAK.map(function (b) { return tri('breakWins.' + b[0], b[1]); }).join('') +
        '<p class="ctl-hint">끄면 모든 칠판에서 그 창이 뜨지 않아요. 칠판 설정 화면에는 「관리자가 정함」으로 보여요.</p></div></div>';
      h += '<button type="button" class="btn ctl-alldev" data-act="ctlAllDev"' + (fixedCount() ? '' : ' disabled') + '>↩️ 소리·쉬는 시간 창을 모두 「기기 설정 따르기」로</button>';
    }
    h += '</div><div class="pad-b"></div>';
    setHtml(el, h);
  }
  ACT.ctlRetry = function () { C.old = false; ctlLoad(); };
  ACT.ctlTri = function (el) {
    var key = el.getAttribute('data-k'), w = el.getAttribute('data-v'), v = w === 'dev' ? null : w === 'on';
    var p = key.split('.'), patch = {}; patch[p[0]] = {}; patch[p[0]][p[1]] = v;
    if (shown(key) === v) return;
    put(patch, el.closest('.ctl-row').querySelector('.ctl-lab').firstChild.textContent.trim() + ': ' + triWord(v, el.parentNode.querySelector('.v-off').textContent), key, '바꿨어요.');
  };
  ACT.ctlVolMode = function (el) {
    var dev = el.getAttribute('data-v') === 'dev';
    if (dev === (shown('sound.volume') === null)) return;
    put({ sound: { volume: dev ? null : C.vol } }, '볼륨: ' + (dev ? '기기 설정 따르기' : C.vol), 'sound.volume', dev ? '볼륨은 칠판마다 정한 대로 써요.' : '볼륨을 ' + C.vol + '(으)로 정했어요.');
  };
  ACT.ctlReload = function (el) {
    var hard = el.getAttribute('data-k') === 'hard', key = hard ? 'hardReload' : 'reloadNonce';
    var go = function () {
      var cur = (C.c && C.c[key]) || 0, n = Math.max(Date.now(), cur + 1), patch = {}; patch[key] = n;
      put(patch, hard ? '⚡ 강제 재시작' : '🔄 새로고침', key, hard ? '강제 재시작 신호를 보냈어요. 열린 창이 닫히면 칠판이 다시 열려요.' : '새로고침 신호를 보냈어요. 열린 창이 닫히면 칠판이 다시 열려요.');
    };
    if (C.batch) { go(); return; } // 보내기 누를 때 한 번에 확인
    E.ask(hard ? '모든 전자칠판을 강제 재시작할까요? 화면 파일을 새로 받아 다시 열어요. 수업 중이면 화면이 잠깐 하얘져요.' : '모든 전자칠판을 새로고침할까요? 열린 창이 닫히면 다시 열려요. ' + hint(), go);
  };
  ACT.ctlAllDev = function () {
    E.ask('소리와 쉬는 시간 창을 모두 「기기 설정 따르기」로 되돌릴까요? 칠판마다 저장된 설정을 다시 써요.', function () {
      var w = {}; BREAK.forEach(function (b) { w[b[0]] = null; });
      put({ sound: { master: null, voice: null, volume: null }, breakWins: w }, '↩️ 소리·쉬는 시간 창 모두 「기기 설정 따르기」', 'all', '모두 기기 설정 따르기로 되돌렸어요.');
    });
  };
  ACT.ctlBatch = function (el) {
    var on = el.getAttribute('data-v') === '1'; if (on === C.batch) return;
    if (!on && C.ql.length) { E.ask('담아 둔 ' + C.ql.length + '개를 보내지 않고 버릴까요?', function () { C.q = {}; C.ql = []; C.batch = false; ssSet('ctlbatch', '0'); paintCtl(); }); return; }
    C.batch = on; ssSet('ctlbatch', on ? '1' : '0'); paintCtl();
  };
  ACT.ctlQClear = function () { C.q = {}; C.ql = []; paintCtl(); };
  ACT.ctlQSend = function () {
    if (!C.ql.length) return;
    var list = C.ql.map(function (x) { return x.label; }).join(' · ');
    E.ask('모든 전자칠판에 ' + C.ql.length + '개를 한 번에 보낼까요? (' + list + ')', function () {
      var patch = C.q, n = C.ql.length, before = C.sentAt;
      ctlSet(patch, 'batch', n + '개를 한 번에 보냈어요.').then(function () { if (C.sentAt !== before) { C.q = {}; C.ql = []; paintCtl(); } });
    });
  };
  document.addEventListener('input', function (e) { if (e.target.id === 'ctlVol') { var v = $('ctlVolV'); if (v) v.textContent = e.target.value; } });
  document.addEventListener('change', function (e) {
    if (e.target.id !== 'ctlVol') return;
    var n = Math.max(0, Math.min(100, Math.round(+e.target.value || 0))); C.vol = n;
    if (shown('sound.volume') === n) return;
    put({ sound: { volume: n } }, '볼륨: ' + n, 'sound.volume', '볼륨을 ' + n + '(으)로 정했어요.');
  });

  /* ═══════════════ 행사 자료 ═══════════════ */
  var TYPES = ['포스터', '사진', '영상', '문서'], AUD = [['student', '학생'], ['both', '모두'], ['teacher', '교사']], AUDN = { student: '학생', both: '모두', teacher: '교사' };
  var EV = { items: [], loaded: false, loading: false, err: '', old: false, tried: false, at: 0, filter: 'now', sel: null, orig: null, f: null, busy: false, key: '', rv: 0, opened: false };
  function evState(it) { var t = today(); return it.to < t ? 'past' : it.from > t ? 'soon' : 'now'; }
  function evLoad() {
    if (!A.loggedIn() || EV.loading) return Promise.resolve();
    EV.loading = true; EV.tried = true; if (!EV.loaded) paintEv();
    return A.api({ action: 'evtList' }).then(function (j) {
      EV.items = (j.items || []).map(function (o) { return { id: String(o.id), date: String(o.date || ''), title: String(o.title || ''), type: TYPES.indexOf(o.type) >= 0 ? o.type : '포스터', link: String(o.link || ''), from: String(o.from || o.date || ''), to: String(o.to || o.date || ''), aud: AUDN[o.aud] ? o.aud : 'teacher', ref: String(o.ref || ''), by: String(o.by || '') }; });
      EV.loaded = true; EV.err = ''; EV.old = false; EV.at = Date.now();
    }, function (e) {
      if (failAuth(e)) return;
      EV.old = codeOld(e); EV.err = EV.old ? OLD_MSG : A.friendly(e);
    }).then(function () { EV.loading = false; paintEv(); E.renderHome(); });
  }
  /** 링크 미리 알려 주기(서버 evtParseLink_ 의 큰 줄기만; 최종 검사는 서버) */
  function linkKind(raw) {
    var s = String(raw || '').trim(), m;
    if (!s) return { ok: false, msg: '' };
    if (/\s/.test(s)) return { ok: false, msg: '링크 안에 띄어쓰기가 있어요. 주소만 붙여 넣어 주세요.' };
    if (/^drive:[\w-]{10,120}$/.test(s) || (!/^https?:/i.test(s) && /^[\w-]{20,120}$/.test(s))) return { ok: true, msg: '✓ 드라이브 파일' };
    if (/^yt:[\w-]{11}$/.test(s)) return { ok: true, msg: '✓ 유튜브 영상' };
    if (!/^https:\/\//i.test(s)) return { ok: false, msg: 'https:// 로 시작하는 링크를 넣어 주세요.' };
    if (/^https:\/\/(drive|docs)\.google\.com\//i.test(s)) {
      if (/\/folders?\//.test(s)) return { ok: false, msg: '폴더 링크는 쓸 수 없어요. 폴더 안 파일 하나의 공유 링크를 넣어 주세요.' };
      return /\/d\/[\w-]{10,}|[?&]id=[\w-]{10,}/.test(s) ? { ok: true, msg: '✓ 드라이브 파일' } : { ok: false, msg: '드라이브 링크에서 파일을 찾지 못했어요. 「공유 → 링크 복사」로 받은 주소를 넣어 주세요.' };
    }
    if ((m = /^https:\/\/(?:www\.|m\.)?(youtu\.be|youtube\.com)\//i.exec(s))) return { ok: true, msg: '✓ 유튜브 영상' };
    if (/^https:\/\/[^?#]+\.(png|jpe?g|gif|webp|avif|svg)(\?[^#]*)?$/i.test(s)) return { ok: true, msg: '✓ 그림 주소' };
    return { ok: false, msg: '그림 파일 주소(.png, .jpg …)나 드라이브·유튜브 링크만 쓸 수 있어요.' };
  }
  var EVF = [['now', '보이는 중'], ['soon', '곧 보임'], ['past', '지난 것'], ['all', '전체']];
  function paintEv() {
    var chEl = $('evChips'); if (!chEl) return;
    var cnt = { all: EV.items.length, now: 0, soon: 0, past: 0 }; EV.items.forEach(function (it) { cnt[evState(it)]++; });
    var ch = EVF.map(function (f) { return '<button type="button" role="tab" class="chip' + (EV.filter === f[0] ? ' on' : '') + '" aria-selected="' + (EV.filter === f[0]) + '" data-act="evFilter" data-f="' + f[0] + '">' + f[1] + (cnt[f[0]] ? ' <i>' + cnt[f[0]] + '</i>' : '') + '</button>'; }).join('');
    if (chEl._h !== ch) { chEl._h = ch; chEl.innerHTML = ch; }
    var rows = EV.items.filter(function (it) { return EV.filter === 'all' || evState(it) === EV.filter; });
    rows.sort(function (a, b) { return EV.filter === 'past' ? (a.date < b.date ? 1 : -1) : (a.date < b.date ? -1 : a.date > b.date ? 1 : 0); });
    var h;
    if (!EV.loaded) h = '<div class="empty">' + (EV.err ? esc(EV.err) + '<br><button type="button" class="btn sm" data-act="evRetry" style="margin-top:10px">다시 확인</button>' : '불러오는 중…') + '</div>';
    else if (!rows.length) h = '<div class="empty">' + (EV.filter === 'now' ? '지금 칠판에 보이는 행사 자료가 없어요.<br>「새 자료」로 포스터·사진·영상을 올려 볼까요?' : '여기에는 자료가 없어요.') + '</div>';
    else h = rows.map(function (it) {
      var st = evState(it);
      var tags = '<i class="tag">' + esc(it.type) + '</i><i class="tag">' + AUDN[it.aud] + '</i>' + (st === 'past' ? '<i class="tag off">지남</i>' : st === 'soon' ? '<i class="tag">' + esc(md(it.from)) + '부터</i>' : '');
      return '<button type="button" class="mi tk-i' + (st === 'past' ? ' off' : '') + (EV.sel === it.id ? ' sel' : '') + '" role="listitem" data-act="evOpen" data-id="' + esc(it.id) + '"><b>' + esc(it.title || it.ref) + '</b><span class="t">행사 ' + esc(md(it.date)) + '</span><span class="s">' + tags + '</span></button>';
    }).join('');
    h += '<div class="pad-b"></div>';
    setHtml($('evList'), h);
    paintEvEdit(); $('evWrap').setAttribute('data-pane', EV.sel ? 'detail' : 'list');
  }
  function evNewForm() { var t = today(); return { title: '', ref: '', date: dash(t), type: '포스터', link: '', aud: 'student', from: dash(plus(t, -7)), to: dash(t) }; }
  function evFormFrom(it) { return { title: it.title, ref: it.ref, date: dash(it.date), type: it.type, link: it.link, aud: it.aud, from: dash(it.from), to: dash(it.to) }; }
  function evEditHtml() {
    var f = EV.f, ex = !!EV.orig, lk = linkKind(f.link);
    return '<div class="dhead"><button type="button" class="btn sm back" data-act="evBack" aria-label="목록으로">‹ 목록</button><b class="dwho">' + (ex ? '행사 자료 고치기' : '새 행사 자료') + '</b></div>' +
      '<div class="tkbody">' +
      '<label class="fl" for="evTitle">제목</label><input id="evTitle" class="ctl-in" maxlength="100" autocomplete="off" placeholder="예: 학예회 포스터">' +
      '<label class="fl" for="evRef">행사 이름 <small>(없어도 돼요)</small></label><input id="evRef" class="ctl-in" maxlength="100" autocomplete="off" placeholder="예: 학예회">' +
      '<label class="fl" for="evDate">행사 날짜<input type="date" id="evDate" class="ctl-in" value="' + esc(f.date) + '"></label>' +
      '<div class="fl" id="evTypeL">종류</div><div class="seg" role="group" aria-labelledby="evTypeL">' + TYPES.map(function (t) { return '<button type="button" data-act="evSeg" data-k="type" data-v="' + t + '" class="' + (f.type === t ? 'on' : '') + '" aria-pressed="' + (f.type === t) + '">' + t + '</button>'; }).join('') + '</div>' +
      '<label class="fl" for="evLink">링크 <small id="evLk" class="' + (f.link && !lk.ok ? 'over' : '') + '">' + esc(lk.msg) + '</small></label><input id="evLink" class="ctl-in" type="url" inputmode="url" maxlength="500" autocomplete="off" spellcheck="false" placeholder="드라이브 공유 링크 · 유튜브 주소 · 그림 주소">' +
      '<p class="tk-hint">드라이브는 파일을 「링크가 있는 모든 사용자」로 공유한 뒤 「링크 복사」를 붙여 넣어요.</p>' +
      '<div class="fl" id="evAudL">누구에게 보일까요?</div><div class="seg" role="group" aria-labelledby="evAudL">' + AUD.map(function (o) { return '<button type="button" data-act="evSeg" data-k="aud" data-v="' + o[0] + '" class="' + (f.aud === o[0] ? 'on' : '') + '" aria-pressed="' + (f.aud === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
      '<div class="tk-dates"><label class="fl" for="evFrom">보이기 시작<input type="date" id="evFrom" value="' + esc(f.from) + '"></label><label class="fl" for="evTo">보이기 끝<input type="date" id="evTo" value="' + esc(f.to) + '"></label></div>' +
      '<div class="chips tk-quick" role="group" aria-label="보이는 기간 빠르게 고르기"><button type="button" class="chip" data-act="evRange" data-n="7">행사 1주 전부터</button><button type="button" class="chip" data-act="evRange" data-n="0">행사 날만</button></div>' +
      '</div>' +
      '<div class="tkdock"><div class="note" id="evNote" role="status" aria-live="polite"></div><div class="tkacts">' + (ex ? '<button type="button" class="btn danger" data-act="evDel">🗑 지우기</button>' : '') + '<button type="button" class="btn" data-act="evBack">취소</button><button type="button" class="btn main" data-act="evSave">저장하기</button></div></div>';
  }
  function paintEvEdit() {
    var box = $('evEdit'); if (!box) return;
    if (!EV.sel) { if (EV.key !== 'none') { EV.key = 'none'; box.innerHTML = '<div class="nodetail"><img src="../img/mascot/mascot_idle.png" alt="">왼쪽에서 자료를 고르거나<br>「새 자료」를 눌러요.</div>'; } return; }
    if (EV.key !== 'edit:' + EV.sel + ':' + EV.rv) {
      EV.key = 'edit:' + EV.sel + ':' + EV.rv; box.innerHTML = evEditHtml();
      $('evTitle').value = EV.f.title; $('evRef').value = EV.f.ref; $('evLink').value = EV.f.link;
    }
  }
  function evRedraw() { EV.rv++; paintEvEdit(); }
  function evNote(t, kind) { var n = $('evNote'); if (n) { n.textContent = t || ''; n.className = 'note' + (kind ? ' ' + kind : ''); } }
  function evOpen(id, it) { EV.sel = id; EV.orig = it || null; EV.f = it ? evFormFrom(it) : evNewForm(); EV.key = ''; EV.rv = 0; E.pushDetail(); EV.opened = true; paintEv(); }
  function evClose() { EV.sel = null; EV.orig = null; EV.f = null; EV.key = ''; EV.opened = false; paintEv(); }
  function evCheck() {
    var f = EV.f;
    if (!f.title.trim() && !f.ref.trim()) return '제목이나 행사 이름을 하나는 적어 주세요.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return '행사 날짜를 골라 주세요.';
    if (!f.link.trim()) return '링크를 넣어 주세요.';
    var lk = linkKind(f.link); if (!lk.ok) return lk.msg;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.from) || !/^\d{4}-\d{2}-\d{2}$/.test(f.to)) return '보이는 기간을 골라 주세요.';
    if (f.to < f.from) return '보이기 끝이 시작보다 앞이에요.';
    if ((pd(undash(f.to)) - pd(undash(f.from))) / 86400000 > 120) return '보이는 기간은 120일까지만 정할 수 있어요.';
    return '';
  }
  ACT.evFilter = function (el) { EV.filter = el.getAttribute('data-f'); paintEv(); };
  ACT.evRetry = function () { EV.old = false; evLoad(); };
  ACT.evNew = function () { evOpen('__new', null); };
  ACT.evOpen = function (el) { var id = el.getAttribute('data-id'), it = EV.items.filter(function (x) { return x.id === id; })[0]; if (it) evOpen(id, it); };
  ACT.evBack = function () { if (EV.sel) { var had = EV.opened; evClose(); if (had) { try { history.back(); } catch (e) {} } } };
  ACT.evSeg = function (el) { if (!EV.f) return; EV.f[el.getAttribute('data-k')] = el.getAttribute('data-v'); evRedraw(); };
  ACT.evRange = function (el) {
    if (!EV.f || !/^\d{4}-\d{2}-\d{2}$/.test(EV.f.date)) return;
    var d = undash(EV.f.date), n = +el.getAttribute('data-n'); EV.f.from = dash(plus(d, -n)); EV.f.to = EV.f.date; evRedraw();
  };
  ACT.evSave = function (el) {
    if (EV.busy || !EV.f) return; var bad = evCheck(); if (bad) { evNote(bad, 'err'); return; }
    var f = EV.f, o = EV.orig, row = { date: f.date, title: f.title.trim(), ref: f.ref.trim(), type: f.type, link: f.link.trim(), aud: f.aud, from: f.from, to: f.to };
    if (o) row.id = o.id;
    EV.busy = true; el.disabled = true; evNote('저장하는 중…');
    A.api({ action: 'evtSet', row: row, by: '관리자 앱' }).then(function () { return evLoad(); }).then(function () {
      EV.busy = false; var had = EV.opened; evClose(); E.toast(o ? '고쳤어요' : '행사 자료를 올렸어요'); if (had) { try { history.back(); } catch (e) {} }
    }, function (e) {
      EV.busy = false; el.disabled = false;
      if (failAuth(e)) return;
      evNote(codeOld(e) ? OLD_MSG : '저장하지 못했어요. ' + A.friendly(e), 'err');
    });
  };
  ACT.evDel = function () {
    var o = EV.orig; if (!o || EV.busy) return;
    var nm = o.title || o.ref;
    E.ask('「' + nm.slice(0, 30) + (nm.length > 30 ? '…' : '') + '」 행사 자료를 지울까요? 시트에서도 지워지고 칠판에서 사라져요.', function () {
      EV.busy = true; evNote('지우는 중…');
      A.api({ action: 'evtDelete', id: o.id }).then(function () { return evLoad(); }).then(function () { EV.busy = false; var had = EV.opened; evClose(); E.toast('지웠어요'); if (had) { try { history.back(); } catch (e) {} } },
        function (e) { EV.busy = false; if (failAuth(e)) return; evNote(codeOld(e) ? OLD_MSG : '지우지 못했어요. ' + A.friendly(e), 'err'); });
    });
  };
  document.addEventListener('input', function (e) {
    if (!EV.f) return; var id = e.target.id;
    if (id === 'evTitle') EV.f.title = e.target.value;
    else if (id === 'evRef') EV.f.ref = e.target.value;
    else if (id === 'evLink') { EV.f.link = e.target.value; var lk = linkKind(EV.f.link), s = $('evLk'); if (s) { s.textContent = lk.msg; s.className = EV.f.link && !lk.ok ? 'over' : ''; } if (lk.ok && /유튜브/.test(lk.msg) && EV.f.type !== '영상' && !EV.orig) { EV.f.type = '영상'; evRedraw(); } }
    else return;
    var n = $('evNote'); if (n && n.className.indexOf('err') >= 0) evNote('');
  });
  document.addEventListener('change', function (e) {
    if (!EV.f) return; var id = e.target.id, v = e.target.value;
    if (id === 'evDate') { var old = EV.f.date; EV.f.date = v; if (/^\d{4}-\d{2}-\d{2}$/.test(v) && (!old || EV.f.to === old)) { EV.f.to = v; if (!EV.orig) EV.f.from = dash(plus(undash(v), -7)); } evRedraw(); }
    else if (id === 'evFrom') { EV.f.from = v; if (EV.f.to && EV.f.to < v) EV.f.to = v; evRedraw(); }
    else if (id === 'evTo') EV.f.to = v;
  });

  /* ═══════════════ 개발자 노트(초안 승인) ═══════════════ */
  var DN_DROP = 'jm-weather.devnote.dropped'; // 상황판 승인 팝업과 같은 열쇠(같은 기기에서 「버리기」가 함께 맞춰져요)
  var DN_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{2,48}$/, DN_IMG = /^devnotes\/img\/[A-Za-z0-9][A-Za-z0-9._-]{0,60}\.(jpg|jpeg|png|webp)$/;
  var DN_TITLE = 40, DN_LINE = 120, DN_LINES = 8;
  var DN = { drafts: [], sent: [], loaded: false, loading: false, err: '', old: false, tried: false, sel: null, busy: false, key: '', opened: false };
  function dropped() { try { return JSON.parse(localStorage.getItem(DN_DROP) || '[]') || []; } catch (e) { return []; } }
  function dropAdd(id) { try { var a = dropped(); if (a.indexOf(id) < 0) a.push(id); localStorage.setItem(DN_DROP, JSON.stringify(a.slice(-200))); } catch (e) {} }
  function getJson(u) { return fetch(u + (u.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  function cleanDraft(j, id) {
    if (!j || typeof j !== 'object' || String(j.id) !== id || !DN_ID.test(id)) return null;
    var lines = (Array.isArray(j.lines) ? j.lines : []).map(String).filter(function (x) { return x.trim(); });
    var imgs = (Array.isArray(j.images) ? j.images : []).map(function (x) { return typeof x === 'string' ? x : (x && x.src); }).map(String).filter(function (u) { return DN_IMG.test(u); });
    if (!j.title || !lines.length) return null;
    return { id: id, date: String(j.date || ''), title: String(j.title).slice(0, 200), lines: lines, images: imgs.slice(0, 2), ver: String(j.ver || j.version || ''), skip: {} };
  }
  function dnLoad() {
    if (!A.loggedIn() || DN.loading) return Promise.resolve();
    DN.loading = true; DN.tried = true; if (!DN.loaded) paintDn();
    var sentP = A.api({ action: 'noteList' }).then(function (j) { DN.old = false; return j.notes || []; }, function (e) { if (e && e.code === 'auth') throw e; DN.old = codeOld(e); DN.err = DN.old ? OLD_MSG : A.friendly(e); return null; });
    var idxP = getJson('../devnotes/pending/index.json').then(function (j) { return (j && Array.isArray(j.ids) ? j.ids : []).map(String).filter(function (i) { return DN_ID.test(i); }).slice(0, 12); }, function () { return []; });
    return Promise.all([sentP, idxP]).then(function (r) {
      var sent = r[0], ids = r[1];
      if (sent) { DN.sent = sent.map(function (n) { return { id: String(n.id), date: String(n.date || ''), title: String(n.title || '') }; }); DN.err = ''; }
      var have = {}; DN.sent.forEach(function (n) { have[n.id] = 1; }); var dr = dropped();
      ids = ids.filter(function (i) { return !have[i] && dr.indexOf(i) < 0; });
      return Promise.all(ids.map(function (i) { return getJson('../devnotes/pending/' + i + '.json').then(function (j) { return cleanDraft(j, i); }, function () { return null; }); }));
    }).then(function (arr) {
      var old = {}; DN.drafts.forEach(function (d) { old[d.id] = d; });
      DN.drafts = arr.filter(Boolean).map(function (d) { return old[d.id] || d; }); // 고치던 글은 그대로
      DN.loaded = true;
      if (DN.sel && !dnCur()) DN.sel = null;
    }, function (e) { failAuth(e); }).then(function () { DN.loading = false; paintDn(); E.renderHome(); });
  }
  function dnCur() { for (var i = 0; i < DN.drafts.length; i++) if (DN.drafts[i].id === DN.sel) return DN.drafts[i]; return null; }
  function fmtD(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? (+m[2]) + '월 ' + (+m[3]) + '일' : ''; }
  function paintDn() {
    var l = $('dnList'); if (!l) return;
    var h = '';
    if (DN.old) h += '<div class="card ctl-warn">' + esc(OLD_MSG) + '<br><small>개발자 노트를 보내려면 서버가 noteSend 를 알아야 해요.</small></div>';
    h += '<div class="sec dn-sec">보낼 초안 <i class="ctl-n">' + DN.drafts.length + '건</i></div>';
    if (!DN.loaded) h += '<div class="empty">' + (DN.err && !DN.old ? esc(DN.err) : '불러오는 중…') + '</div>';
    else if (!DN.drafts.length) h += '<div class="empty">보낼 초안이 없어요. 상황판이 새로 좋아지면 Claude가 초안을 올려요.</div>';
    else h += DN.drafts.map(function (d) { return '<button type="button" class="mi tk-i' + (DN.sel === d.id ? ' sel' : '') + '" role="listitem" data-act="dnOpen" data-id="' + esc(d.id) + '"><b>' + esc(d.title) + '</b><span class="t">' + esc(fmtD(d.date)) + '</span><span class="s">' + esc(d.lines[0] || '') + '</span></button>'; }).join('');
    h += '<div class="sec dn-sec">이미 보낸 노트 <i class="ctl-n">' + DN.sent.length + '건</i></div>';
    h += DN.sent.length ? '<ul class="dn-sent">' + DN.sent.slice(0, 20).map(function (n) { return '<li><b>' + esc(n.title) + '</b><span>' + esc(fmtD(n.date)) + '</span></li>'; }).join('') + '</ul>' : '<div class="empty">' + (DN.old ? '서버를 새로 올린 뒤부터 보여요.' : '아직 보낸 노트가 없어요.') + '</div>';
    h += '<div class="pad-b"></div>';
    setHtml(l, h);
    paintDnEdit(); $('dnWrap').setAttribute('data-pane', DN.sel ? 'detail' : 'list');
  }
  function dnNote(d) { return { id: d.id, date: d.date, title: d.title, lines: d.lines, images: d.images.filter(function (u) { return !d.skip[u]; }), ver: d.ver }; }
  function dnPreview() {
    var d = dnCur(), box = $('dnPrev'); if (!d || !box) return;
    var n = dnNote(d);
    box.innerHTML = '<div class="dn-card"><div class="dn-ch"><span class="dn-badge">📝 개발자 노트</span><span class="dn-dt">' + esc(fmtD(n.date)) + '</span></div><b class="dn-tt">' + esc(n.title) + '</b><ul>' + n.lines.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      n.images.map(function (u) { return '<img src="../' + esc(u) + '" alt="">'; }).join('') + '</div>';
  }
  function dnEditHtml(d) {
    var imgs = d.images.map(function (u) { return '<button type="button" class="dn-img' + (d.skip[u] ? ' off' : '') + '" data-act="dnImg" data-u="' + esc(u) + '" aria-pressed="' + (!d.skip[u]) + '"><img src="../' + esc(u) + '" alt=""><span>' + (d.skip[u] ? '뺌 · 눌러서 넣기' : '넣음 · 눌러서 빼기') + '</span></button>'; }).join('');
    return '<div class="dhead"><button type="button" class="btn sm back" data-act="dnBack" aria-label="목록으로">‹ 목록</button><b class="dwho">초안 확인하고 보내기</b></div>' +
      '<div class="tkbody">' +
      '<p class="tk-hint">「보내기」를 누르면 모든 기기의 메시지함 「개발자 노트」에 나타나요. 보내기 전에는 아무에게도 안 보여요.</p>' +
      '<label class="fl" for="dnTitle">제목 <small id="dnTc">' + d.title.length + ' / ' + DN_TITLE + '</small></label><input id="dnTitle" class="ctl-in" maxlength="' + DN_TITLE + '" autocomplete="off">' +
      '<label class="fl" for="dnBody">본문 <small>한 줄에 한 가지 · ' + DN_LINES + '줄까지</small></label><textarea id="dnBody" class="ctl-ta" rows="5"></textarea>' +
      (imgs ? '<div class="fl">그림</div><div class="dn-imgs">' + imgs + '</div>' : '') +
      '<div class="fl">미리보기 — 선생님들께 이렇게 보여요</div><div class="dn-prev" id="dnPrev"></div>' +
      '</div>' +
      '<div class="tkdock"><div class="note" id="dnNote" role="status" aria-live="polite"></div><div class="tkacts"><button type="button" class="btn danger" data-act="dnDrop">버리기</button><button type="button" class="btn" data-act="dnBack">나중에</button><button type="button" class="btn main" data-act="dnSend"' + (DN.busy ? ' disabled' : '') + '>보내기 ✉️</button></div></div>';
  }
  function paintDnEdit() {
    var box = $('dnEdit'); if (!box) return;
    var d = dnCur();
    if (!d) { if (DN.key !== 'none') { DN.key = 'none'; box.innerHTML = '<div class="nodetail"><img src="../img/mascot/mascot_idle.png" alt="">왼쪽에서 초안을 눌러<br>확인하고 보내요.</div>'; } return; }
    if (DN.key !== 'd:' + d.id + ':' + (DN.rv || 0)) {
      DN.key = 'd:' + d.id + ':' + (DN.rv || 0); box.innerHTML = dnEditHtml(d);
      $('dnTitle').value = d.title; $('dnBody').value = d.lines.join('\n');
    }
    dnPreview();
  }
  function dnMsg(t, kind) { var n = $('dnNote'); if (n) { n.textContent = t || ''; n.className = 'note' + (kind ? ' ' + kind : ''); } }
  function dnCheck(d) {
    if (!d.title) return '제목을 적어 주세요.';
    if (d.title.length > DN_TITLE) return '제목은 ' + DN_TITLE + '자까지예요.';
    if (!d.lines.length) return '본문을 적어 주세요.';
    if (d.lines.length > DN_LINES) return '본문은 ' + DN_LINES + '줄까지예요.';
    for (var i = 0; i < d.lines.length; i++) if (d.lines[i].length > DN_LINE) return (i + 1) + '번째 줄이 너무 길어요(' + DN_LINE + '자까지).';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return '초안의 날짜가 이상해요. Claude에게 고쳐 달라고 해 주세요.';
    return '';
  }
  function dnClose() { DN.sel = null; DN.key = ''; DN.opened = false; paintDn(); }
  ACT.dnOpen = function (el) { DN.sel = el.getAttribute('data-id'); DN.key = ''; E.pushDetail(); DN.opened = true; paintDn(); };
  ACT.dnBack = function () { if (DN.sel) { var had = DN.opened; dnClose(); if (had) { try { history.back(); } catch (e) {} } } };
  ACT.dnImg = function (el) { var d = dnCur(); if (!d) return; var u = el.getAttribute('data-u'); d.skip[u] = !d.skip[u]; DN.rv = (DN.rv || 0) + 1; paintDnEdit(); };
  ACT.dnDrop = function () {
    var d = dnCur(); if (!d) return;
    E.ask('이 초안을 버릴까요? 이 기기에서만 숨겨요. (저장소의 파일은 Claude에게 말하면 지워 줘요)', function () {
      dropAdd(d.id); DN.drafts = DN.drafts.filter(function (x) { return x.id !== d.id; }); var had = DN.opened; dnClose(); E.toast('버렸어요(이 기기에서 숨김)'); E.renderHome(); if (had) { try { history.back(); } catch (e) {} }
    });
  };
  ACT.dnSend = function (el) {
    var d = dnCur(); if (!d || DN.busy) return;
    var bad = dnCheck(d); if (bad) { dnMsg(bad, 'err'); return; }
    E.ask('「' + d.title + '」 노트를 모든 기기의 메시지함으로 보낼까요?', function () {
      DN.busy = true; el.disabled = true; dnMsg('보내는 중…');
      A.api({ action: 'noteSend', note: dnNote(d) }).then(function (j) {
        DN.busy = false; DN.drafts = DN.drafts.filter(function (x) { return x.id !== d.id; });
        var had = DN.opened; dnClose(); E.toast(j && j.dup ? '이미 보낸 노트였어요.' : '보냈어요! 모든 기기 메시지함에 나타나요 🎉'); if (had) { try { history.back(); } catch (e) {} }
        return dnLoad();
      }, function (e) {
        DN.busy = false; el.disabled = false;
        if (failAuth(e)) return;
        dnMsg(codeOld(e) ? OLD_MSG : '보내지 못했어요. ' + A.friendly(e), 'err');
      });
    });
  };
  document.addEventListener('input', function (e) {
    var d = dnCur(); if (!d) return;
    if (e.target.id === 'dnTitle') { d.title = e.target.value.replace(/\s+/g, ' ').trim(); var c = $('dnTc'); if (c) c.textContent = d.title.length + ' / ' + DN_TITLE; }
    else if (e.target.id === 'dnBody') d.lines = e.target.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    else return;
    dnPreview(); var n = $('dnNote'); if (n && n.className.indexOf('err') >= 0) dnMsg('');
  });

  /* ═══════════════ 상황판 탭 틀 ═══════════════ */
  function paintSub() {
    var ch = SUBS.map(function (s) {
      var n = s[0] === 'dn' ? DN.drafts.length : 0;
      return '<button type="button" role="tab" class="chip' + (V.sub === s[0] ? ' on' : '') + '" aria-selected="' + (V.sub === s[0]) + '" data-act="ctlSub" data-s="' + s[0] + '">' + s[1] + (n ? ' <i>' + n + '</i>' : '') + '</button>';
    }).join('');
    var el = $('ctlChips'); if (el && el._h !== ch) { el._h = ch; el.innerHTML = ch; }
    $('ctlScroll').hidden = V.sub !== 'ctl'; $('evWrap').hidden = V.sub !== 'ev'; $('dnWrap').hidden = V.sub !== 'dn';
  }
  function showSub() {
    paintSub();
    if (V.sub === 'ctl') { paintCtl(); if (!C.loaded ? !(C.old && C.tried) : true) ctlLoad(); }
    else if (V.sub === 'ev') { paintEv(); if (!EV.loaded || (!EV.old && Date.now() - EV.at > 60000)) { if (!(EV.old && EV.tried)) evLoad(); } }
    else { paintDn(); dnLoad(); }
  }
  ACT.ctlSub = function (el) {
    var s = el.getAttribute('data-s'); if (!/^(ctl|ev|dn)$/.test(s)) return;
    if (S.view === 'ctl' && V.sub !== s) { if (EV.sel) evClose(); if (DN.sel) dnClose(); }
    V.sub = s; ssSet('ctlsub', s);
    if (S.view !== 'ctl') E.setView('ctl'); else showSub();
  };

  /* ═══════════════ 에이랩 탭 ═══════════════ */
  var L = { rules: null, rulesErr: '', rulesLoading: false, busy: '', note: '' };
  function GA() { return g.JMGalleryAdmin && g.JMGalleryAdmin._state; }
  function galBase() {
    var W = g.WEATHER_CONFIG || {}, u = String((W.gallery && (W.gallery.backend || W.gallery.apiUrl)) || '').trim();
    if (OK_URL.test(u)) return u;
    u = String((W.suggestBox && W.suggestBox.msgApiUrl) || '').trim();
    return OK_URL.test(u) ? u : '';
  }
  function galMock(body) { return E.loadGa().then(function () { return g.JMGalleryAdminMock.call(body); }).then(function (j) { if (!j || j.ok !== true) { var e = new Error((j && j.message) || '실패했어요.'); e.code = (j && j.error) || 'server'; throw e; } return j; }); }
  /** 관리자 동작(열쇠 필요): 진짜 서버는 shim 의 A.api(열쇠를 본문에), 시험은 승인 창과 같은 시험 서버 */
  function galAdmin(body) { if (A.mock) { body.atk = 'mock-admin-key'; return galMock(body); } return A.api(body); }
  /** 규칙 읽기(열쇠 없이 보내야 공개 읽기예요: galleryRules 에 열쇠가 있으면 서버가 저장으로 알아요) */
  function galRulesRead() {
    if (A.mock) return galMock({ action: 'galleryRules' });
    var b = galBase(); if (!b) return Promise.reject(new Error('서버 주소가 없어요.'));
    return Promise.race([fetch(b, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'galleryRules' }) }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }),
      new Promise(function (_, no) { setTimeout(function () { no(new Error('서버가 늦게 답해요.')); }, 20000); })]).then(function (j) { if (!j || j.ok !== true || !j.rules) throw new Error((j && j.message) || '규칙을 읽지 못했어요.'); return j; });
  }
  function labRules() {
    if (L.rulesLoading) return; L.rulesLoading = true;
    galRulesRead().then(function (j) { L.rules = { version: j.version, rules: j.rules }; L.rulesErr = ''; }, function (e) { L.rulesErr = (e && e.message) || '규칙을 읽지 못했어요.'; }).then(function () { L.rulesLoading = false; paintLab(); });
  }
  function galRow(r, kind) {
    var when = r.byAt || r.at, m = /^\d{4}-(\d{2})-(\d{2})/.exec(when || '');
    return '<div class="lab-row"><div class="lab-t"><b>' + esc(r.title) + '</b><span>' + esc(r.showName === false ? '이름 숨김' : r.name || '') + (m ? ' · ' + (+m[1]) + '/' + (+m[2]) : '') + '</span></div><div class="lab-b">' +
      (kind === 'pub' ? '<button type="button" class="btn sm" data-act="labHide" data-id="' + esc(r.id) + '"' + (L.busy ? ' disabled' : '') + '>🙈 숨기기</button>' : '<button type="button" class="btn sm" data-act="labShow" data-id="' + esc(r.id) + '"' + (L.busy ? ' disabled' : '') + '>👀 다시 공개</button>') +
      '<button type="button" class="btn sm danger" data-act="labDel" data-id="' + esc(r.id) + '"' + (L.busy ? ' disabled' : '') + '>🗑 삭제</button></div></div>';
  }
  function paintLab() {
    var el = $('labScroll'); if (!el) return;
    var s = E.gaState(), n = s.n || 0, D = GA(), done = (D && D.done) || [];
    var pub = done.filter(function (r) { return r.status === '게시'; }), hid = done.filter(function (r) { return r.status === '비공개'; });
    var cls = s.st === 'err' ? 'err' : n > 0 ? 'hot' : 'zero';
    var h = '<div class="lab-wrap"><button type="button" class="bigcard ga ' + cls + '" data-act="ga" aria-label="에이랩 승인 대기 ' + n + '건 열기"><span class="bc-l">' + (n > 0 ? '🔔 ' : '') + '에이랩 승인 대기</span><span class="bc-n">' + (s.st === 'ok' ? n + '<small>건</small>' : s.st === 'err' ? '!' : '…') + '</span><span class="bc-s">' + (s.st === 'err' ? esc(S.gaErr || (D && D.srvErr) || '확인하지 못했어요 · 눌러서 다시') : n > 0 ? '눌러서 미리보고 승인·반려해요' : '기다리는 프로그램이 없어요 · 눌러서 승인 창 열기') + '</span></button>';
    h += '<div class="card ctl-card"><h2>✏️ 프로그램 고치기</h2><button type="button" class="btn" data-act="labManage">✏️ 글·코드 고치기 · 숨기기/나타내기</button><p class="ctl-hint">카드의 제목·설명·그림, 올린 프로그램의 코드(HTML), 바깥 프로그램 주소를 고쳐요. 숨긴 카드는 흐리게 남아 있어서 다시 나타낼 수 있어요.</p></div>';
    if (L.note) h += '<div class="lab-note" role="status">' + esc(L.note) + '</div>';
    h += '<div class="card ctl-card"><h2>🎨 전시 중 <i class="ctl-n">' + pub.length + '개</i></h2>' + (s.st !== 'ok' && !done.length ? '<p class="ctl-hint">불러오는 중…</p>' : pub.length ? pub.map(function (r) { return galRow(r, 'pub'); }).join('') : '<p class="ctl-hint">전시 중인 프로그램이 없어요.</p>') +
      '<p class="ctl-hint">숨기기: 지우지 않고 갤러리에서만 안 보이게 해요(다시 공개할 수 있어요). 삭제: 저장소 파일까지 지워요.</p></div>';
    if (hid.length) h += '<div class="card ctl-card"><h2>🙈 숨긴 프로그램 <i class="ctl-n">' + hid.length + '개</i></h2>' + hid.map(function (r) { return galRow(r, 'hid'); }).join('') + '</div>';
    var R = L.rules && L.rules.rules, kill = !!(R && R.killSwitch === true);
    h += '<div class="card ctl-card"><h2>📋 규칙</h2><button type="button" class="btn" data-act="rules">📋 주의사항 고치기' + (L.rules ? ' (지금 판 ' + esc(String(L.rules.version)) + ')' : '') + '</button>' +
      '<button type="button" class="tk-sw lab-kill' + (kill ? ' on' : '') + '" role="switch" aria-checked="' + kill + '" data-act="labKill"' + (!R || L.busy ? ' disabled' : '') + '><span class="bx" aria-hidden="true"></span><span>🚨 긴급 정지(올리기 멈춤)<small>' +
      (!R ? (L.rulesErr ? '규칙을 읽지 못했어요: ' + esc(L.rulesErr) : '규칙을 읽는 중…') : kill ? '켜져 있어요. 새 프로그램을 올릴 수 없어요(전시는 그대로).' : '꺼져 있어요. 문제가 생기면 켜서 올리기를 바로 멈춰요.') + '</small></span></button></div>';
    h += '</div><div class="pad-b"></div>';
    setHtml(el, h);
  }
  function labAct(action, extra, okMsg) {
    if (L.busy) return; L.busy = action; L.note = '처리하는 중…'; paintLab();
    var body = { action: action }; Object.keys(extra).forEach(function (k) { body[k] = extra[k]; });
    galAdmin(body).then(function () {
      L.note = ''; E.toast(okMsg);
      var D = GA(); if (D) D.rev = '';
      return g.JMGalleryAdmin ? Promise.resolve(JMGalleryAdmin.peek(true)) : null;
    }, function (e) {
      if (failAuth(e)) return;
      L.note = e && e.code === 'state' ? '이미 처리된 프로그램이에요. 목록을 새로 불러요.' : '하지 못했어요. ' + (e && e.message ? e.message : A.friendly(e));
      if (g.JMGalleryAdmin) return Promise.resolve(JMGalleryAdmin.peek(true));
    }).then(function () { L.busy = ''; paintLab(); E.renderHome(); });
  }
  function galTitle(id) { var D = GA(), r = ((D && D.done) || []).filter(function (x) { return x.id === id; })[0]; return r ? r.title : id; }
  ACT.labHide = function (el) { var id = el.getAttribute('data-id'); E.ask('「' + galTitle(id) + '」을(를) 숨길까요? 갤러리에서 안 보이고, 나중에 다시 공개할 수 있어요.', function () { labAct('galleryHide', { id: id, hide: true }, '숨겼어요(갤러리에서 안 보여요).'); }); };
  ACT.labManage = function () { E.loadGa().then(function () { return JMGalleryAdmin.openManage(); }).catch(function () { E.toast('고치기 화면을 불러오지 못했어요.', true); }); };
  ACT.labShow = function (el) { var id = el.getAttribute('data-id'); labAct('galleryHide', { id: id, hide: false }, '다시 공개했어요.'); };
  ACT.labDel = function (el) { var id = el.getAttribute('data-id'); E.ask('「' + galTitle(id) + '」을(를) 삭제할까요? 저장소에서 파일이 지워지고 갤러리에서도 없어져요. (GitHub 기록에는 남아요)', function () { labAct('galleryDelete', { id: id }, '삭제했어요.'); }); };
  ACT.labKill = function () {
    var R = L.rules && L.rules.rules; if (!R || L.busy) return;
    var on = R.killSwitch !== true;
    E.ask(on ? '긴급 정지를 켤까요? 선생님들이 새 프로그램을 올릴 수 없게 돼요. 전시 중인 것은 그대로예요.' : '긴급 정지를 끌까요? 다시 프로그램을 올릴 수 있어요.', function () {
      var nr = JSON.parse(JSON.stringify(R)); nr.killSwitch = on;
      L.busy = 'kill'; paintLab();
      galAdmin({ action: 'galleryRules', rules: nr, reconsent: false }).then(function (j) {
        L.rules = { version: j.version, rules: j.rules || nr }; E.toast(on ? '긴급 정지를 켰어요. 올리기가 멈췄어요.' : '긴급 정지를 껐어요. 다시 올릴 수 있어요.');
        var D = GA(); if (D) D.rules = null; // 승인 창이 다음에 열릴 때 새 판을 읽어요
      }, function (e) { if (failAuth(e)) return; E.toast('바꾸지 못했어요. ' + ((e && e.message) || A.friendly(e)), true); }).then(function () { L.busy = ''; paintLab(); });
    });
  };
  g.addEventListener('jm-gallery-admin-count', function () { if (S.view === 'lab') paintLab(); });

  /* ═══════════════ 메일 알림(설정) ═══════════════ */
  var NT = { st: null, loading: false, err: '', old: false, busy: '', at: 0 };
  function ntLoad(force) {
    if (!A.loggedIn() || NT.loading) return Promise.resolve();
    if (!force && NT.st && Date.now() - NT.at < 60000) return Promise.resolve();
    if (NT.old && !force) return Promise.resolve();
    NT.loading = true;
    return A.api({ action: 'ctlNotify', op: 'get' }).then(function (j) { NT.st = j; NT.err = ''; NT.old = false; NT.at = Date.now(); }, function (e) {
      if (failAuth(e)) return; NT.old = codeOld(e); NT.err = NT.old ? OLD_MSG : A.friendly(e);
    }).then(function () { NT.loading = false; E.renderSet(); });
  }
  function mailHtml() {
    var t = NT.st, h = '<div class="card set-card" id="setMail"><h2>📧 메일 알림</h2>' +
      '<p>에이랩에 새 프로그램이 올라오거나 새 메시지가 오면 선생님 메일로 알려 줘요. 10분 안에 온 것은 한 통으로 모으고, 하루 50통까지예요. 메일에는 숫자와 프로그램 제목만 들어가요(메시지 내용·이름은 안 들어가요).</p>';
    if (!t) return h + '<p class="' + (NT.err ? 'ntf-err' : '') + '">' + (NT.err ? esc(NT.err) : '불러오는 중…') + '</p>' + (NT.err ? '<button type="button" class="btn" data-act="ntfRetry">다시 확인</button>' : '') + '</div>';
    var on = !!t.on;
    h += '<button type="button" class="tk-sw' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" data-act="ntfSw"' + (NT.busy ? ' disabled' : '') + '><span class="bx" aria-hidden="true"></span><span>메일 알림 받기<small>' + (on ? '켜져 있어요.' : '꺼져 있어요. 메일을 보내지 않아요.') + '</small></span></button>' +
      '<div class="kv"><span>받는 주소</span><b>' + (t.hasTo ? esc(t.to) + (t.own ? ' (배포한 계정)' : '') : '없음') + '</b></div>' +
      '<div class="kv"><span>오늘 보낸 메일</span><b>' + (+t.today || 0) + ' / ' + (+t.cap || 50) + '통</b></div>' +
      '<div class="kv"><span>모아 둔 알림</span><b>에이랩 ' + ((t.pending && +t.pending.gal) || 0) + ' · 메시지 ' + ((t.pending && +t.pending.msg) || 0) + '</b></div>' +
      '<div class="kv"><span>마지막 메일</span><b>' + (t.sentAt ? esc(E.full(t.sentAt)) : '-') + '</b></div>' +
      (t.err ? '<p class="ntf-err">⚠️ ' + esc(t.err) + '</p>' : '') +
      '<button type="button" class="btn" data-act="ntfTest"' + (NT.busy ? ' disabled' : '') + '>' + (NT.busy === 'test' ? '보내는 중…' : '✉️ 시험 메일 보내기') + '</button>' +
      '<p>시험 메일이 안 오면: 구글 시트 → 확장 프로그램 → Apps Script 편집기에서 <b>galNotifyAuthorize</b> 를 한 번 실행하고 권한을 허락해요.</p></div>';
    return h;
  }
  ACT.ntfRetry = function () { NT.old = false; ntLoad(true); E.renderSet(); };
  ACT.ntfSw = function () {
    if (!NT.st || NT.busy) return; var on = !NT.st.on;
    NT.busy = 'set'; E.renderSet();
    A.api({ action: 'ctlNotify', op: 'set', on: on }).then(function (j) { NT.st = j; NT.at = Date.now(); E.toast(on ? '메일 알림을 켰어요.' : '메일 알림을 껐어요.'); }, function (e) { if (failAuth(e)) return; E.toast(codeOld(e) ? OLD_MSG : '바꾸지 못했어요. ' + A.friendly(e), true); })
      .then(function () { NT.busy = ''; E.renderSet(); });
  };
  ACT.ntfTest = function () {
    if (!NT.st || NT.busy) return;
    NT.busy = 'test'; E.renderSet();
    A.api({ action: 'ctlNotify', op: 'test' }).then(function (j) { NT.st = j; NT.at = Date.now(); E.toast('시험 메일을 ' + (j.tested || '선생님 메일') + ' 로 보냈어요. 메일함을 확인해 주세요.'); }, function (e) { if (failAuth(e)) return; E.toast(codeOld(e) ? OLD_MSG : A.friendly(e), true); })
      .then(function () { NT.busy = ''; E.renderSet(); });
  };

  /* ═══════════════ 홈 카드 ═══════════════ */
  function ctlHomeHtml() {
    var n = fixedCount(), c = C.c, s = c && c.sound;
    var sum = !C.loaded ? (C.err ? esc(C.err) : '불러오는 중…') : (s && s.master === false ? '🔇 소리 모두 끔 · ' : '') + (n ? '관리자가 정한 설정 ' + n + '개' : '모두 기기 설정 따르기') + ' · 눌러서 새로고침·소리·쉬는 시간 창';
    var evN = EV.loaded ? EV.items.filter(function (it) { return evState(it) === 'now'; }).length : null;
    return '<button type="button" class="bigcard ctlcard' + (C.old ? ' err' : '') + '" data-act="ctlSub" data-s="ctl" aria-label="전자칠판 원격 조절 열기"><span class="bc-l">🖥️ 전자칠판 원격</span><span class="bc-n">' + (C.loaded ? n + '<small>개 정함</small>' : '…') + '</span><span class="bc-s">' + sum + '</span></button>' +
      '<div class="mini4 mini2"><button type="button" class="mini" data-act="ctlSub" data-s="ev"><span class="l">🗓️ 행사 자료(보이는 중)</span><b>' + (evN == null ? '-' : evN) + (evN == null ? '' : '<small>개</small>') + '</b></button>' +
      '<button type="button" class="mini' + (DN.drafts.length ? ' hot' : '') + '" data-act="ctlSub" data-s="dn"><span class="l">📝 개발자 노트 초안</span><b>' + (DN.loaded ? DN.drafts.length : '-') + (DN.loaded ? '<small>건</small>' : '') + '</b></button></div>';
  }

  /* ═══════════════ 등록(panels.js 위에 덧붙여요) ═══════════════ */
  var homeBase = P.homeHtml, refBase = P.refresh, backBase = P.back, resetBase = P.reset;
  P.homeHtml = function () { return (homeBase ? homeBase() : '') + ctlHomeHtml(); };
  P.ctl = { show: showSub };
  P.lab = { show: function () { paintLab(); E.loadGa().then(function () { try { return JMGalleryAdmin.peek(false); } catch (e) {} }).then(paintLab, paintLab); if (!L.rules || L.rulesErr) labRules(); } };
  P.set = { show: function () { ntLoad(false); } };
  P.setHtml = mailHtml;
  P.refresh = function (manual) {
    var ps = [refBase ? refBase(manual) : Promise.resolve()];
    if (manual || !C.tried) { if (manual) C.old = false; ps.push(ctlLoad()); }
    if (manual ? (EV.loaded || (S.view === 'ctl' && V.sub === 'ev')) : !EV.tried) { if (manual) EV.old = false; ps.push(evLoad()); }
    if (manual || !DN.tried) ps.push(dnLoad());
    if (manual && S.view === 'set') ps.push(ntLoad(true));
    if (manual && S.view === 'lab') { labRules(); }
    return Promise.all(ps).then(function () { if (S.view === 'ctl') paintSub(); if (S.view === 'lab') paintLab(); });
  };
  P.back = function () {
    if (backBase && backBase()) return true;
    if (S.view === 'ctl' && V.sub === 'ev' && EV.sel) { EV.opened = false; evClose(); return true; }
    if (S.view === 'ctl' && V.sub === 'dn' && DN.sel) { DN.opened = false; dnClose(); return true; }
    return false;
  };
  P.reset = function () {
    if (resetBase) resetBase();
    C.rev = null; C.at = 0; C.c = null; C.by = ''; C.loaded = false; C.err = ''; C.old = false; C.tried = false; C.pend = {};
    EV.items = []; EV.loaded = false; EV.err = ''; EV.old = false; EV.tried = false; EV.sel = null; EV.f = null; EV.key = '';
    DN.drafts = []; DN.sent = []; DN.loaded = false; DN.err = ''; DN.old = false; DN.tried = false; DN.sel = null; DN.key = '';
    NT.st = null; NT.err = ''; NT.old = false; L.note = ''; L.busy = '';
  };
  // 이 파일이 늦게 불러와졌을 때: 이미 열린 화면을 한 번 맞춰 그려요
  if (!$('main').hidden) { if (S.view === 'ctl') showSub(); else if (S.view === 'lab') P.lab.show(); else if (S.view === 'set') { E.renderSet(); ntLoad(false); } E.renderHome(); }
  X.control = { state: { C: C, EV: EV, DN: DN, NT: NT, L: L, V: V } };
})(window);
