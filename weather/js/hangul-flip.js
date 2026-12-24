/*
 * hangul-flip.js — 「글자 짝꿍 v2」 초경량 지연-로더 브릿지 (정문 상황판 · 급식판 · 배봉 상황판 공용)
 * -----------------------------------------------------------------------------------------
 * 기존 97KB hangul-flip.js + 25KB hangul-dial.js 를 대체합니다.
 * - 초기 페이지 로드 시에는 가+ 단추와 4KB 브릿지만 로드 → 상황판 속도에 전혀 부담 없음!
 * - 사용자가 글자 짝꿍을 처음 열 때만 ../hangul/ 의 v2 엔진·사전·자석판 UI를 지연 로드(Lazy-Load)
 * - 활동한 낱말은 자동으로 ../hangul/ 의 「🌟 상황판에서 모은 낱말」에 중복 없이 누적!
 */
(function (global) {
  'use strict';

  var doc = global.document;
  var LSK = 'jm.level.hangul';
  var LOGK = 'hangul-v2.logs';
  var VER = (function () { try { return (/[?&]v=([\w.-]+)/.exec(doc.currentScript.src) || [])[1] || 'hg6'; } catch (e) { return 'hg6'; } })(); // 이 파일의 판 번호를 따라가요(판 올리기 도구가 함께 올려요)
  var BASE = (function () {
    try {
      var s = doc && doc.currentScript && doc.currentScript.src;
      if (s) return s.replace(/weather\/js\/hangul-flip\.js.*$/, 'hangul/');
    } catch (e) {}
    return '../hangul/';
  })();

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function loadRec() {
    try {
      var v = JSON.parse(global.localStorage.getItem(LSK) || 'null');
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) { return {}; }
  }

  function saveRec(patch) {
    var r = loadRec();
    Object.keys(patch || {}).forEach(function (k) { r[k] = patch[k]; });
    try { global.localStorage.setItem(LSK, JSON.stringify(r)); } catch (e) {}
    return r;
  }

  // 최소한의 「가+」 단추 및 달력 미니 위젯 스타일만 경량 주입
  function ensureBtnStyle() {
    if (!doc || doc.getElementById('hgv2-bridge-css')) return;
    var s = doc.createElement('style');
    s.id = 'hgv2-bridge-css';
    s.textContent =
      '.hfb{display:inline-flex;align-items:center;justify-content:center;width:58px;height:58px;min-width:56px;min-height:56px;border-radius:50%;border:3px solid #E8CFA6;background:#FFF8EE;color:#B4452A;font-family:Jua,"Noto Sans KR","Malgun Gothic",sans-serif;font-size:26px;font-weight:800;line-height:1;cursor:pointer;box-shadow:0 3px 10px rgba(91,70,54,.12);transition:transform .12s,background .15s}' +
      '.hfb b{font-weight:800;font-size:.78em;color:#16A34A;margin-left:1px}' +
      '.hfb:hover{background:#FFF0EB;transform:scale(1.05)}.hfb:active{transform:scale(.95)}' +
      '.hfw{width:100%;height:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-radius:18px;border:2px solid #EBDAC5;background:#FFF8EE;box-sizing:border-box;font-family:"Noto Sans KR","Malgun Gothic",sans-serif}' +
      '.hfw-w{font-size:28px;font-weight:900;color:#3B2F26;line-height:1.1}.hfw-s{font-size:13px;color:#7C6A5B;font-weight:700;margin-top:4px}' +
      '.hfw-go{flex:none;padding:12px 18px;border-radius:14px;border:none;background:#F0805F;color:#FFF;font-size:16px;font-weight:900;cursor:pointer;box-shadow:0 3px 10px rgba(240,128,95,.3)}' +
      '.hfw-go:hover{background:#D96543}';
    (doc.head || doc.documentElement).appendChild(s);
  }

  // 지연 로더 (처음 글자 짝꿍 열 때 딱 1번만 실행!)
  var loadPromise = null;
  function loadCss(href) {
    return new Promise(function (resolve, reject) {
      if (doc.querySelector('link[data-hgv2="' + href + '"]')) { resolve(); return; }
      var l = doc.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.setAttribute('data-hgv2', href);
      l.onload = function () { resolve(); };
      l.onerror = function () { l.remove(); reject(new Error('load fail: ' + href)); };
      (doc.head || doc.documentElement).appendChild(l);
    });
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (doc.querySelector('script[data-hgv2="' + src + '"]')) { resolve(); return; }
      var sc = doc.createElement('script');
      sc.src = src;
      sc.setAttribute('data-hgv2', src);
      sc.onload = function () { resolve(); };
      sc.onerror = function () { sc.remove(); /* 남겨 두면 다시 눌러도 「이미 받음」으로 알아요 */ reject(new Error('load fail: ' + src)); };
      (doc.head || doc.documentElement).appendChild(sc);
    });
  }

  function ensureV2Loaded() {
    if (global.HangulV2Embed && global.HangulEngine && global.HangulStore) return Promise.resolve();
    if (loadPromise) return loadPromise;
    loadPromise = Promise.all([
      loadCss(BASE + 'css/embed.css?v=' + VER) /* 글자 짝꿍 창 안에서만 통하는 모양(hangul/tools/scope-css.mjs) */,
      loadScript(BASE + 'js/hangul-engine.js?v=' + VER)
        .then(function () { return loadScript(BASE + 'js/curriculum-words.js?v=' + VER); })
        .then(function () { return loadScript(BASE + 'js/word-pics.js?v=' + VER).catch(function () {}); }) // 낱말 그림(못 받아도 예전 그림으로 열려요)
        .then(function () { return loadScript(BASE + 'js/help.js?v=' + VER).catch(function () {}); }) // 도움(촉구) 정하기
        .then(function () { return loadScript(BASE + 'js/store.js?v=' + VER); })
        .then(function () { return loadScript(BASE + 'js/hangul-embed.js?v=' + VER); })
    ]).catch(function (err) {
      loadPromise = null;
      throw err;
    });
    return loadPromise;
  }

  // 처음 열 때 받는 동안의 안내(늦거나 못 받으면 조용히 멈춘 것처럼 보이지 않게)
  function tip(msg, ms) {
    var t = doc.getElementById('hgv2Tip');
    if (!msg) { if (t) t.remove(); return; }
    if (!t) { t = doc.createElement('div'); t.id = 'hgv2Tip'; t.setAttribute('role', 'status'); (doc.body || doc.documentElement).appendChild(t); }
    t.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99991;padding:20px 30px;border-radius:22px;background:#FFF8EE;border:3px solid #EBDAC5;color:#3B2F26;font-size:26px;font-weight:800;box-shadow:0 12px 34px rgba(0,0,0,.25)';
    t.textContent = msg;
    if (ms) setTimeout(function () { if (t.textContent === msg) t.remove(); }, ms);
  }
  var pending = null;
  function cancel() { if (pending) { pending.cancelled = true; pending = null; tip(''); } }

  function open(host, options) {
    options = options || {};
    cancel();
    var handle = { close: null, root: null, state: null, ready: null, cancelled: false };
    handle.close = function () { handle.cancelled = true; if (pending === handle) cancel(); };
    pending = handle;
    var slow = setTimeout(function () { if (pending === handle) tip('글자 짝꿍을 준비하고 있어요…'); }, 500);
    handle.ready = ensureV2Loaded().then(function () {
      clearTimeout(slow);
      if (pending === handle) { pending = null; tip(''); }
      if (handle.cancelled) return;
      var inst = global.HangulV2Embed.open(host || doc.body, options);
      handle.close = inst.close;
      handle.root = inst.root;
      handle.state = inst.state;
      return inst.ready;
    }, function () {
      clearTimeout(slow);
      if (pending === handle) pending = null;
      if (!handle.cancelled) tip('글자 짝꿍을 불러오지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.', 5000);
    });
    return handle;
  }

  function button(el, opts) {
    opts = opts || {};
    ensureBtnStyle();
    var b = doc.createElement('button');
    b.type = 'button';
    b.className = 'hfb';
    b.setAttribute('aria-label', opts.label || '글자 짝꿍 열기');
    b.title = opts.label || '글자 짝꿍';
    b.innerHTML = '가<b>+</b>';
    b.onclick = function (e) {
      e.stopPropagation();
      var openOpt = {
        words: opts.words || opts.provider || (opts.word ? [opts.word] : undefined),
        source: opts.source || (typeof opts.provider === 'string' ? opts.provider : ''),
        title: opts.title || opts.label || '글자 짝꿍',
        startWord: opts.startWord,
        speak: opts.speak,
        chime: opts.chime
      };
      open(doc.body, openOpt);
    };
    if (el) el.appendChild(b);
    return { el: b, destroy: function () { if (b.parentNode) b.parentNode.removeChild(b); } };
  }

  function mount(el, opts) {
    opts = opts || {};
    ensureBtnStyle();
    var word = typeof opts.word === 'string' ? opts.word : (opts.item && opts.item.word) || '오늘';
    var box = doc.createElement('div');
    box.className = 'hfw';
    box.innerHTML =
      '<div><div class="hfw-w">' + esc(word) + '</div><div class="hfw-s">글자 짝꿍으로 만들어 봐요</div></div>' +
      '<button type="button" class="hfw-go">가+ 만들기</button>';
    box.querySelector('.hfw-go').onclick = function () {
      if (typeof opts.openFull === 'function') { opts.openFull({ word: word }); return; }
      open(doc.body, {
        words: opts.provider || [word],
        startWord: word,
        source: opts.source || 'day',
        title: opts.title || '오늘의 글자: ' + word,
        speak: opts.speak,
        chime: opts.chime
      });
    };
    if (el) { el.innerHTML = ''; el.appendChild(box); }
    return { el: box, destroy: function () { if (box.parentNode) box.parentNode.removeChild(box); } };
  }

  var sound = {
    sayMap: {},
    say: function (t) {
      try {
        if (!global.speechSynthesis || !t) return;
        global.speechSynthesis.cancel();
        var u = new global.SpeechSynthesisUtterance(String(t));
        u.lang = 'ko-KR'; u.rate = 0.85;
        global.speechSynthesis.speak(u);
      } catch (e) {}
    },
    ding: function () {},
    praise: function () {}
  };

  global.JMHangulFlip = {
    esc: esc,
    open: open,
    cancel: cancel,
    button: button,
    mount: mount,
    loadRec: loadRec,
    saveRec: saveRec,
    LOGK: LOGK,
    sound: sound
  };
})(window);
