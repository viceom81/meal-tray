/*
 * tt-tabs.js — 시간표 · 시간표 활동 · 하루 일과 세 창이 같이 쓰는 「고정 큰 탭」 (ES module)
 * 세 창(시간표 보기 · 시간표 활동 · 하루 일과) 제목 바로 아래에 같은 모양·같은 자리로 놓여요. 지금 창의 탭은 색이 진해요.
 * 탭을 누르면 window.JMTimetable.open(탭 id) 로 그 창으로 바로 바뀌어요(js/timetable-board.js 가 내줘요).
 *   tabsHTML(active)   탭 줄 HTML      bindTabs(root, active)   누르면 이동       cssReady   tt-activity.css 가 준비되면 끝나는 약속
 */
const HERE = new URL(import.meta.url);
const asset = (p) => new URL('../' + p, HERE).href.split('?')[0];

export const TABS = [
  { id: 'view', name: '시간표 보기', pic: 'bar/icons/btn_timetable.png' },
  { id: 'activity', name: '시간표 활동', emoji: '🧩' },
  { id: 'day', name: '하루 일과', pic: 'bar/icons/btn_daily.png' }
];

let cssP = null;
export function ensureCss() {
  if (cssP) return cssP;
  if (typeof document === 'undefined') return (cssP = Promise.resolve());
  const old = document.getElementById('ttaCss');
  if (old) return (cssP = Promise.resolve());
  const q = HERE.searchParams.get('v') || window.APP_V;   // 상황판 버전(index.html 의 APP_V)을 따라가요
  const l = document.createElement('link'); l.id = 'ttaCss'; l.rel = 'stylesheet'; l.href = asset('css/tt-activity.css') + (q ? '?v=' + q : '');
  document.head.appendChild(l);
  cssP = new Promise((r) => { l.onload = l.onerror = () => r(); setTimeout(r, 1500); });
  return cssP;
}
export const cssReady = ensureCss();

export function tabsHTML(active) {
  return '<nav class="ttb-tabs" role="tablist" aria-label="시간표 · 시간표 활동 · 하루 일과">' + TABS.map((t) => {
    const on = t.id === active;
    const pic = t.pic ? '<img src="' + asset(t.pic) + '" alt="">' : '<span class="ttb-emo" aria-hidden="true">' + t.emoji + '</span>';
    return '<button type="button" role="tab" class="ttb-tab' + (on ? ' on' : '') + '" data-ttb="' + t.id + '" aria-selected="' + on + '"' + (on ? ' aria-current="page"' : '') + '>' + pic + '<b>' + t.name + '</b></button>';
  }).join('') + '</nav>';
}

export function bindTabs(root, active) {
  if (!root) return;
  root.querySelectorAll('[data-ttb]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.ttb; if (id === active) return;
    const B = window.JMBoard || {}; if (B.chime) B.chime();
    if (window.JMTimetable && window.JMTimetable.open) window.JMTimetable.open(id);
  }));
}
