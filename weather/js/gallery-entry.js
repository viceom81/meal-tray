/*
 * gallery-entry.js — 갤러리 입구 「에이랩」 (왼쪽 작은 유리문 주변 — 장식 없이 글씨 한 줄만, 작은 네온 한 줄) · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------------
 *  · 새 작품 수는 window.JMGallery.newCount() 로 읽어요(0이면 숫자 배지·말풍선 숨김). 눌렀을 때는 JMGallery.open().
 *    JMGallery 가 아직 없으면 「곧 열려요」 안내만 잠깐 보여요.
 *  · 새 작품 수가 바뀌면 window 에 'jm-gallery-new' 이벤트를 보내 주면 바로 고쳐 그려요(없어도 30초마다·화면이 다시 보일 때 읽어요).
 *  · 하단 바 「에이랩」 버튼은 bar/bar_spec.json(btn_gallery, type: gallery) → app.js barPress() 에서 같은 JMGallery.open() 을 불러요.
 *  · 좌표는 무대(1920×1080) 기준: 유리문 x228~312, y768~948.
 */
(function (global) {
  'use strict';
  var NAME = '에이랩', root, bd, tip, tipTxt;
  function V(u) { return global.APP_V && !/^https?:/.test(u) ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + global.APP_V : u; }
  function log(t, d) { try { global.UsageLog && UsageLog.log(t, d); } catch (e) {} }
  function av(cx, cy) { // 정이·무니 얼굴(마스코트 그림에서 잘라 써요)
    var s = 44 / 190;
    return '<span class="av" style="background-image:url(\'' + V('img/mascot/mascot_idle.png') + '\');background-size:' + (376 * s) + 'px ' + (352 * s) + 'px;background-position:' + (-(cx - 95) * s) + 'px ' + (-(cy - 95) * s) + 'px"></span>';
  }
  function count() {
    var n = 0;
    try { n = global.JMGallery && typeof JMGallery.newCount === 'function' ? Number(JMGallery.newCount()) : 0; } catch (e) { n = 0; }
    return n > 0 ? Math.floor(n) : 0;
  }
  var last = -1;
  function render() {
    var n = count(); if (n === last) return; last = n;
    var show = n > 0, txt = n > 99 ? '99+' : String(n);
    bd.hidden = !show; tip.hidden = !show; root.classList.toggle('lit', show);
    if (show) { bd.textContent = txt; tipTxt.innerHTML = '새 작품 <b>' + (n > 99 ? '99개 넘게' : n + '개') + '</b> 도착!'; }
    root.querySelector('.hit').setAttribute('aria-label', NAME + (show ? ', 새 작품 ' + n + '개 도착. 눌러서 구경해요' : ''));
  }
  function toast(msg) {
    var st = document.getElementById('stage') || document.body, t = document.createElement('div');
    t.className = 'ge-toast'; t.setAttribute('role', 'status'); t.textContent = msg; st.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2200);
  }
  function open() {
    if (global.JMGallery && typeof JMGallery.open === 'function') { try { JMGallery.open(); return; } catch (e) {} }
    toast(NAME + '은 곧 열려요!');
  }
  function build() {
    var host = document.getElementById('sceneLayer'); if (!host || document.getElementById('geEntry')) return;
    root = document.createElement('div'); root.id = 'geEntry'; root.className = 'ge';
    root.innerHTML = '<button type="button" class="hit" aria-label="' + NAME + '"></button><div class="nm" aria-hidden="true">' + NAME + '</div>' +
      '<span class="bd" hidden></span>' +
      '<div class="tip" hidden><div class="r">' + av(105, 125) + '<span class="tt"></span></div><div class="r">' + av(275, 125) + '<span>눌러서 구경해요!</span></div><u></u></div>';
    if (global.JMSchool && !JMSchool.isDefault) { // 다른 학교(그림에 유리문이 있는 배봉초): 정이·무니 얼굴은 빼고, 유리문에 빛 한 줄 + 「눌러요」 — 모양은 그 학교 css(baebong-plate.css)
      if (!JMSchool.has('mascot')) [].forEach.call(root.querySelectorAll('.av'), function (a) { a.parentNode.removeChild(a); });
      root.insertAdjacentHTML('beforeend', '<span class="dr" aria-hidden="true"></span><span class="jm-tap" aria-hidden="true">눌러요</span>');
    }
    host.appendChild(root);
    bd = root.querySelector('.bd'); tip = root.querySelector('.tip'); tipTxt = root.querySelector('.tt');
    var hit = root.querySelector('.hit');
    hit.addEventListener('click', function () { log('btn', 'gallery_entry'); open(); });
    hit.addEventListener('focus', function () { root.classList.add('focus'); });
    hit.addEventListener('blur', function () { root.classList.remove('focus'); });
    render();
    global.addEventListener('jm-gallery-new', render);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) render(); });
    setInterval(function () { if (!document.hidden) render(); }, 30000);
    setTimeout(render, 1500); setTimeout(render, 6000); // JMGallery 가 늦게 올라오는 경우
    try { if (global.JMLate && JMLate.ready) JMLate.ready.then(function () { last = -1; render(); }); } catch (e) {} // 에이랩 코드는 첫 화면 뒤에 와요(js/late-load.js)
  }
  global.JMGalleryEntry = { refresh: function () { last = -1; if (root) render(); }, open: open };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})(window);
