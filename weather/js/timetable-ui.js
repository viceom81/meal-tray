/*
 * timetable-ui.js — 시간표 설정 화면들(상황판·시간표 페이지 공통, ES module)
 *   openWizard({ host, onSave, onClose, initial, user, tab })   첫 설정 · 우리 반 바꾸기 (과정 → 학년 → 반, 반 별명)
 *     user = window.JMClassUser(상황판)이면 맨 위 「사용자」 탭: 담임(우리 반) · 교과 선생님 · 개발자(메시지함 관리자 PIN)
 *     개발자 모드면 개발자 탭에 「외부인 둘러보기 주소」(복사 · QR, js/tour.js). 둘러보기 모드에서는 개발자 탭이 「쓸 수 없어요」 안내만.
 *   openPlacePicker({ host, cls, onChange })          장소 카드 고르기(과목마다 · 요일·교시마다)
 *   openManualEditor({ host, cls, onSave })           전공과 시간표 직접 입력(이 기기)
 * host: 1920×1080 무대 요소(상황판 #ui) 또는 document.body(이때는 화면에 맞춰 줄여요)
 */
import * as TT from './timetable-core.js';

const IMG = (p) => new URL(p, TT.BASE).href;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const X = '<svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="#404040" stroke-width="3.2" stroke-linecap="round"/></svg>';
const COURSE_SVG = {
  '초등': '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="14" y="18" width="36" height="38" rx="9" fill="#FFB84D" stroke="#C77A12" stroke-width="3"/><path d="M24 18v-4a8 8 0 0 1 16 0v4" fill="none" stroke="#C77A12" stroke-width="3"/><rect x="21" y="32" width="22" height="13" rx="4" fill="#FFE2A8" stroke="#C77A12" stroke-width="3"/></svg>',
  '중학': '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 16c9-3 17-2 24 3 7-5 15-6 24-3v34c-9-3-17-2-24 3-7-5-15-6-24-3z" fill="#BDEBFC" stroke="#007FAF" stroke-width="3" stroke-linejoin="round"/><path d="M32 19v34" stroke="#007FAF" stroke-width="3"/></svg>',
  '고등': '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M4 24l28-12 28 12-28 12z" fill="#7B4FD6" stroke="#4B2C93" stroke-width="3" stroke-linejoin="round"/><path d="M16 30v12c8 7 24 7 32 0V30" fill="#B79BEE" stroke="#4B2C93" stroke-width="3"/><path d="M56 26v14" stroke="#4B2C93" stroke-width="3"/><circle cx="56" cy="42" r="3" fill="#FFB000"/></svg>',
  '전공과': '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="22" width="48" height="32" rx="7" fill="#7FD3A0" stroke="#1F7A4A" stroke-width="3"/><path d="M24 22v-6h16v6" fill="none" stroke="#1F7A4A" stroke-width="3"/><path d="M8 36h48" stroke="#1F7A4A" stroke-width="3"/><rect x="28" y="32" width="8" height="8" rx="2" fill="#FFF" stroke="#1F7A4A" stroke-width="2.5"/></svg>'
};

let cssDone = false;
function css() {
  if (cssDone) return; cssDone = true;
  if (!document.querySelector('link[href*="nameplate.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('css/nameplate.css', TT.BASE).href; document.head.appendChild(l); } // 반 이름표 모양
  const s = document.createElement('style'); s.id = 'ttu-css';
  s.textContent = `
.ttu-wrap{position:absolute;inset:0;z-index:60;font-family:'Jua',sans-serif;color:#404040}
.ttu-wrap.fixed{position:fixed;z-index:9999;background:rgba(20,28,40,.55)}
.ttu-stage{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0}
.ttu-wrap button{font-family:inherit;cursor:pointer}
.ttu-wrap button:focus-visible,.ttu-wrap input:focus-visible{outline:5px solid #FFB000;outline-offset:3px}
.ttu-x{width:64px;height:64px;border-radius:50%;border:4px solid #D5DEE3;background:#fff;display:flex;align-items:center;justify-content:center;flex:none}
/* 첫 설정 */
.ttu-wiz{position:absolute;inset:0;background:#EAF7FD;display:flex;flex-direction:column;padding:44px 72px;gap:26px;box-sizing:border-box;overflow:hidden}
.ttu-wiz .bgimg{position:absolute;left:0;right:0;bottom:0;width:100%;height:360px;object-fit:cover;object-position:center 92%;opacity:.22;pointer-events:none}
.ttu-top{display:flex;align-items:center;gap:24px;position:relative}
.ttu-top .t{flex:1;display:flex;flex-direction:column;gap:6px}
.ttu-top .k{font-size:26px;color:#007FAF}.ttu-top h1{margin:0;font-size:64px;font-weight:400;line-height:1.1}
.ttu-top .tip{font-family:'Gowun Dodum','Jua',sans-serif;font-size:22px;background:#fff;border:4px solid #00B0F0;border-radius:24px;padding:16px 24px;max-width:520px;line-height:1.45}
.ttu-body{display:flex;gap:28px;position:relative;flex:1;min-height:0}
.ttu-card{background:#fff;border-radius:40px;padding:34px 40px;box-shadow:0 10px 0 #CBEAF7;display:flex;flex-direction:column;gap:20px;box-sizing:border-box}
.ttu-step{display:flex;align-items:center;gap:16px;font-size:38px}.ttu-step i{font-style:normal;width:52px;height:52px;border-radius:50%;background:#0878A8;color:#fff;font-size:30px;display:flex;align-items:center;justify-content:center}
.ttu-courses{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:22px}
.ttu-course{display:flex;flex-direction:column;align-items:center;gap:10px;padding:26px 12px;border-radius:36px;color:#404040;background:#fff;border:4px solid #D5DEE3}
.ttu-course svg{width:120px;height:120px}.ttu-course b{font-weight:400;font-size:52px}.ttu-course small{font-family:'Gowun Dodum','Jua',sans-serif;font-size:20px;color:#5A5A5A}
.ttu-course.on{background:#E5F7FE;border:8px solid #00B0F0;box-shadow:0 0 0 8px #BDEBFC;padding:22px 8px}
.ttu-pills{display:flex;gap:12px;flex-wrap:wrap}
.ttu-pill{width:92px;height:92px;border-radius:28px;font-size:44px;color:#404040;background:#fff;border:4px solid #D5DEE3}
.ttu-pill.on{color:#fff;background:#0878A8;border:6px solid #0878A8}
.ttu-row2{display:flex;gap:44px}
.ttu-helper{margin-top:auto;display:flex;align-items:flex-end;gap:16px}.ttu-helper img{width:150px;height:150px;object-fit:contain}
.ttu-helper div{font-size:30px;background:#FFF8D9;border:4px solid #F2C94C;border-radius:28px 28px 28px 6px;padding:16px 24px;margin-bottom:50px}
.ttu-side{width:520px;flex:none}
.ttu-side .lab{font-size:30px;color:#5A5A5A}.ttu-side{gap:14px!important}.ttu-side .ttl{font-size:72px;line-height:1;color:#007FAF}
.ttu-side .line{font-family:'Gowun Dodum','Jua',sans-serif;font-size:22px;line-height:1.4}
.ttu-side label{font-size:28px;margin-top:6px}.ttu-side label small{font-family:'Gowun Dodum','Jua',sans-serif;font-size:20px;color:#5A5A5A}
.ttu-side input{font-family:'Jua',sans-serif;font-size:32px;color:#404040;border:4px solid #00B0F0;border-radius:20px;padding:14px 20px}
.ttu-save{margin-top:auto;font-size:40px;color:#fff;background:#0878A8;border:0;border-radius:28px;padding:26px 20px;box-shadow:0 8px 0 #0089BC}
.ttu-save:disabled{background:#9FD8EE;box-shadow:0 8px 0 #7FB8CE}
.ttu-later{font-size:24px;background:none;border:0;color:#007FAF;text-decoration:underline;padding:6px}
.ttu-ok{font-size:26px;color:#1F7A4A;background:#E3F6EA;border-radius:18px;padding:14px 18px;text-align:center}
/* 사용자 탭(담임 · 교과 선생님 · 개발자) — 상황판에서만 */
.ttu-wiz.has-tabs{padding-top:26px;gap:18px}
.ttu-wiz.has-tabs .ttu-top h1{font-size:54px}
.ttu-wiz.has-tabs .ttu-top .tip{font-size:20px;padding:12px 20px}
.cu-tabs{display:flex;align-items:center;gap:12px;position:relative}
.cu-tabs-lab{font-size:24px;color:#5A5A5A;margin-right:4px}
.cu-tabs-sp{flex:1}
.cu-tab{display:inline-flex;align-items:center;gap:10px;font-size:32px;padding:10px 30px;border-radius:999px;border:4px solid #CFE6F5;background:#fff;color:#404040}
.cu-tab small{font-size:22px;color:#5A5A5A}
.cu-tab.on{background:#0878A8;border-color:#0878A8;color:#fff;box-shadow:0 6px 0 #065A80}.cu-tab.on small{color:#fff}
.cu-tab.dev{font-size:20px;padding:6px 16px;border-width:3px;border-color:#DDE4E8;color:#5A5A5A}
.cu-tab.dev.on{background:#404040;border-color:#404040;color:#fff;box-shadow:0 4px 0 #222}
.cu-now{font-style:normal;font-size:17px;line-height:1;padding:4px 10px;border-radius:999px;background:#FFF1C2;color:#7A5A00;border:2px solid #F2C94C}
.cu-now.dev{background:#64A048;border-color:#64A048;color:#fff}
.cu-tab.on .cu-now{background:#fff}
.cu-tab.on .cu-now.dev{background:#64A048;border-color:#9FD08A;color:#fff}
.cu-hint{font-family:'Gowun Dodum','Jua',sans-serif;font-size:20px;color:#5A5A5A;margin-left:8px;display:inline-flex;align-items:center;gap:6px}
.cu-dot{display:inline-block;width:12px;height:12px;border-radius:50%;background:#2FA84F;flex:none}
.ttu-courses.sm{gap:14px}
.ttu-course.sm{flex-direction:row;justify-content:center;padding:10px 12px;gap:12px;border-radius:26px}
.ttu-course.sm svg{width:64px;height:64px}.ttu-course.sm b{font-size:38px}
.ttu-course.sm.on{border-width:6px;padding:8px 10px;box-shadow:0 0 0 6px #BDEBFC}
.cu-scard{gap:14px!important;padding:26px 34px!important}
.cu-subjs{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.cu-subj{display:inline-flex;align-items:center;gap:8px;font-size:27px;padding:8px 20px;border-radius:18px;border:4px solid #D5DEE3;background:#fff;color:#404040}
.cu-subj.on{background:#0878A8;border-color:#0878A8;color:#fff}.cu-subj.on .cu-dot{background:#fff}
.cu-subj.add{font-size:24px;padding:8px 16px;border-color:#00B0F0;color:#007FAF}
.cu-custom{display:inline-flex;gap:8px;align-items:center}
.cu-custom input{font-family:'Jua',sans-serif;font-size:26px;width:200px;border:4px solid #CFE6F5;border-radius:18px;padding:8px 14px;color:#404040}
.ttu-pill.sm{width:80px;height:80px;font-size:40px}
.ttu-helper.inline{margin:0 0 0 auto;align-items:center}.ttu-helper.inline img{width:96px;height:96px}.ttu-helper.inline div{margin:0;font-size:24px;padding:10px 18px}
.cu-cls{color:#007FAF}
.cu-devprev{display:flex;align-items:center;gap:14px;background:#F3FBEE;border:3px solid #9FD08A;border-radius:22px;padding:10px 14px;font-family:'Gowun Dodum','Jua',sans-serif;font-size:19px;line-height:1.35}
.cu-devprev b{font-family:'Jua',sans-serif;font-weight:400;font-size:21px}
.cu-np-sm{width:150px;flex:none}
.cu-combo{display:flex;align-items:center;gap:14px;font-size:24px;color:#5A5A5A}
/* 깃발 미리보기(교과 · 개발자): 흰 판 + 초록 띠에 큰 글씨 + 작은 칩 */
.ttu-wrap .cu-pl{width:250px;flex:none;align-self:flex-start}
.ttu-wrap .cu-pl.sm{width:120px}
.ttu-wrap .cu-pl-main{position:absolute;left:44.5%;top:40%;transform:translate(-50%,-50%);font-size:23.5cqw;font-weight:700;line-height:1;white-space:nowrap;color:var(--np-ink,#1A1A1A)}
.ttu-wrap .cu-pl-main[data-n="3"]{font-size:20cqw}.ttu-wrap .cu-pl-main[data-n="4"]{font-size:16cqw}.ttu-wrap .cu-pl-main[data-n="5"],.ttu-wrap .cu-pl-main[data-n="6"]{font-size:13cqw}
.ttu-wrap .cu-pl-sub{position:absolute;left:44.5%;top:69%;transform:translate(-50%,-50%);white-space:nowrap;font-size:10.5cqw;line-height:1.2}
.ttu-wrap .cu-pl-chip{padding:.08em .6em .12em;border-radius:99px;background:#64A048;color:#fff;font-weight:700}
.ttu-wrap .cu-pl-chip.blue{background:#2E8BE6}
.cu-devcard{gap:18px!important}
.cu-devp{font-family:'Gowun Dodum','Jua',sans-serif;font-size:24px;line-height:1.5;margin:0;color:#404040}.cu-devp.sm{font-size:19px;color:#5A5A5A}
.cu-devform{display:flex;gap:14px;align-items:center;margin:6px 0}
.cu-pin{font-family:'Jua',sans-serif;font-size:30px;width:300px;border:4px solid #404040;border-radius:18px;padding:12px 18px;letter-spacing:.2em;color:#404040}
.cu-devgo{font-size:30px;color:#fff;background:#404040;border:0;border-radius:18px;padding:16px 34px;box-shadow:0 6px 0 #222}
.cu-devgo:disabled{opacity:.6}
.cu-devmsg{font-size:24px;min-height:30px;color:#5A5A5A}.cu-devmsg.err{color:#D40000}.cu-devmsg.ok{color:#1F7A4A}
.cu-devbtns{display:flex;gap:14px;flex-wrap:wrap}
.cu-devbtn{font-size:28px;padding:14px 26px;border-radius:20px;border:4px solid #00B0F0;background:#fff;color:#007FAF}
.cu-devbtn.off{border-color:#C9CFD3;color:#5A5A5A;background:#F2F6F8}
/* 장소 · 전공과 창 */
.ttu-panel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:1560px;max-height:1000px;background:#fff;border-radius:40px;border:5px solid #FF0000;box-shadow:0 20px 50px rgba(0,0,0,.35);padding:26px 34px;box-sizing:border-box;display:flex;flex-direction:column;gap:14px}
.ttu-panel.blue{border-color:#00B0F0}
.ttu-ph{display:flex;align-items:center;gap:16px}.ttu-ph .tt{flex:1;font-size:44px}.ttu-ph .tt small{font-size:26px;color:#5A5A5A;margin-left:10px}
.ttu-note{font-family:'Gowun Dodum','Jua',sans-serif;font-size:20px;color:#5A5A5A;line-height:1.4}
.ttu-tabs{display:flex;gap:10px}.ttu-tab{font-size:28px;padding:10px 24px;border-radius:20px;border:4px solid #DDE4E8;background:#F2F6F8;color:#404040}.ttu-tab.on{background:#FF0000;border-color:#FF0000;color:#fff}
.ttu-scroll{overflow:auto;min-height:0;flex:1;padding-right:6px}
.ttu-prow{display:flex;align-items:center;gap:14px;padding:10px 0;border-bottom:2px dashed #E3E8EB}
.ttu-prow img{width:64px;height:64px;border-radius:14px;flex:none}
.ttu-prow .nm{width:200px;flex:none;font-size:32px;line-height:1.05}.ttu-prow .nm small{display:block;font-family:'Gowun Dodum','Jua',sans-serif;font-size:16px;color:#8A9AAA;margin-top:4px}
.ttu-chips{display:flex;flex-wrap:wrap;gap:8px;flex:1}
.ttu-chip{font-size:22px;padding:6px 16px;border-radius:999px;border:3px solid #DDE4E8;background:#fff;color:#404040}
.ttu-chip{display:inline-flex;align-items:center;gap:6px}.ttu-chip .pi{width:34px;height:34px;border-radius:8px;object-fit:cover}
.ttu-np{width:132px;flex:none}.ttu-np-big{width:250px;flex:none;align-self:flex-start;margin:2px 0}
.ttu-wrap .np-pick[aria-pressed="true"]{box-shadow:0 0 0 6px #00B0F0,0 6px 14px rgb(0 0 0 / .25)}
.ttu-chip.on{border-color:#FF0000;color:#D40000;background:#FFF2F2;box-shadow:0 0 0 3px #FFD0D0}
.ttu-chip.none.on{border-color:#7A8A96;color:#404040;background:#EEF1F3;box-shadow:none}
.ttu-grid{display:grid;grid-template-columns:110px repeat(5,minmax(0,1fr));gap:8px}
.ttu-gh{font-size:28px;text-align:center;padding:6px;color:#007FAF}
.ttu-cell{min-height:64px;border-radius:18px;border:3px solid #CFE6F5;background:#F4FBFE;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:24px;color:#404040;padding:6px}
.ttu-cell.sel{border-color:#FF0000;box-shadow:0 0 0 4px #FFD0D0}.ttu-cell:disabled{opacity:.35;cursor:default}
.ttu-cell .pc{font-size:17px;color:#D40000;border:2px solid #FF0000;border-radius:999px;padding:1px 10px;background:#fff}.ttu-cell .pc.b{color:#7A5A00;border-color:#F2C94C}
.ttu-sgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.ttu-sbtn{display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:18px;border:3px solid #CFE6F5;background:#F4FBFE;color:#404040;text-align:left;min-width:0}
.ttu-sbtn.sel{border-color:#FF0000;box-shadow:0 0 0 4px #FFD0D0}
.ttu-sbtn img{width:52px;height:52px;flex:none}.ttu-sbtn .nm{font-size:26px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ttu-sbtn .pc,.ttu-cell .pc{font-size:17px;color:#D40000;border:2px solid #FF0000;border-radius:999px;padding:1px 10px;background:#fff;white-space:nowrap}
.ttu-sbtn .pc.b{color:#7A5A00;border-color:#F2C94C}.ttu-sbtn .pc.none{color:#A0AAB4;border-color:#DDE4E8}
.ttu-pcards{display:flex;flex-wrap:wrap;gap:9px;max-height:300px;overflow:auto;padding:4px}
.ttu-pcard{width:104px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:5px 5px 6px;border-radius:14px;border:4px solid #FF0000;background:#fff;color:#404040}
.ttu-pcard .ph{width:86px;height:86px;border-radius:9px;object-fit:cover;background:#F4F6F8;display:flex;align-items:center;justify-content:center;font-size:40px;color:#9AA3A9}
.ttu-pcard .nm{font-size:17px;line-height:1.1;text-align:center;word-break:keep-all}
.ttu-pcard.none{border-color:#C9CFD3}.ttu-pcard.on{box-shadow:0 0 0 5px #FFC531;background:#FFF8E0}
.ttu-cellpick{display:flex;flex-direction:column;gap:10px;background:#FFF8F8;border:3px solid #FFD0D0;border-radius:22px;padding:14px 18px}
.ttu-cellpick .t{font-size:26px}
.ttu-man{display:grid;grid-template-columns:90px repeat(5,minmax(0,1fr));gap:8px}
.ttu-man input{font-family:'Jua',sans-serif;font-size:24px;border:3px solid #CFE6F5;border-radius:14px;padding:8px 10px;min-width:0;color:#404040}
.ttu-foot{display:flex;align-items:center;gap:16px;justify-content:flex-end}
.ttu-btn{font-size:30px;color:#fff;background:#0878A8;border:0;border-radius:22px;padding:14px 34px;box-shadow:0 6px 0 #0089BC}
.ttu-btn.gray{background:#F2F6F8;color:#404040;box-shadow:0 6px 0 #DDE4E8}
.ttu-msg{font-size:24px;color:#1F7A4A}
`;
  document.head.appendChild(s);
}

function mount(host, cls) {
  css();
  host = host || document.body;
  const fixed = host === document.body;
  const wrap = document.createElement('div');
  wrap.className = 'ttu-wrap' + (fixed ? ' fixed' : '') + (cls ? ' ' + cls : '');
  const stage = document.createElement('div'); stage.className = 'ttu-stage'; wrap.appendChild(stage);
  const fit = () => { if (!fixed) return; const s = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = 'translate(' + (innerWidth - 1920 * s) / 2 + 'px,' + (innerHeight - 1080 * s) / 2 + 'px) scale(' + s + ')'; };
  fit(); if (fixed) addEventListener('resize', fit);
  host.appendChild(wrap);
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  let closed = false, onClose = null;
  function close() { if (closed) return; closed = true; document.removeEventListener('keydown', onKey, true); if (fixed) removeEventListener('resize', fit); wrap.remove(); if (onClose) onClose(); }
  return { wrap, stage, close, set onClose(f) { onClose = f; } };
}
const placeImg = (name) => { const ic = TT.placeIcon(name); return ic ? '<img class="pi" src="' + esc(ic.src) + '" data-alt="' + esc(ic.alt || '') + '" data-fallback="' + esc(ic.fallback) + '" alt="">' : ''; };
const iconImg = (ic, cls) => ic ? '<img class="' + (cls || '') + '" src="' + esc(ic.src) + '" data-alt="' + esc(ic.alt || '') + '" data-fallback="' + esc(ic.fallback) + '" alt="">' : '';
function wireIcons(root) { root.querySelectorAll('img[data-fallback]').forEach((im) => { im.addEventListener('error', () => TT.iconOnError(im)); }); }

// ───────────────────────── 첫 설정 · 우리 반·사용자 바꾸기 ─────────────────────────
// o.user = window.JMClassUser(상황판에만) 이면 맨 위에 「사용자」 탭: 담임(우리 반) · 교과 선생님 · (오른쪽 끝 작게) 개발자.
//   시간표 페이지처럼 o.user 가 없으면 예전 그대로 반 고르기만 보여요.
// o.tab: 처음 열 탭('homeroom'|'subject'|'dev'). 없으면 지금 사용자(개발자 모드면 개발자 탭).
const SUBJ_SKIP = /^(점심|점심시간|쉬는 시간|등교·조회|하교 지도|하교)$/;
function devPlate(name, small) {
  return '<div class="np cu-pl cu-pl-dev' + (small ? ' sm' : '') + '" aria-label="' + esc((name ? name + ' · ' : '') + '개발자') + '"><span class="cu-pl-main" data-n="' + [...(name || '개발자')].length + '">' + esc(name || '개발자') + '</span>' +
    (name ? '<span class="cu-pl-sub"><span class="cu-pl-chip">개발자</span></span>' : '') + '</div>';
}
function subjPlate(U, s, small) {
  const nm = s.subject.length > 6 ? s.subject.slice(0, 5) + '…' : s.subject;
  return '<div class="np cu-pl cu-pl-subj' + (small ? ' sm' : '') + '" aria-label="' + esc(U.subjLabel(s, 12)) + '"><span class="cu-pl-main" data-n="' + [...nm].length + '">' + esc(nm) + '</span>' +
    '<span class="cu-pl-sub"><span class="cu-pl-chip blue">' + esc(U.gradesText(s)) + '</span></span></div>';
}
function clsPlate(lb, small) { return '<div class="np ' + (small ? 'cu-np-sm' : 'ttu-np-big') + '" data-len="' + [...lb].length + '" aria-label="' + esc(lb) + '"><span class="np__label">' + esc(lb) + '</span></div>'; }

export function openWizard(opts) {
  const o = opts || {};
  const U = o.user || null;
  const m = mount(o.host, 'ttu-wizard');
  const saved = o.initial || TT.getClass() || TT.getSavedClass() || (U && U.savedHomeroom && U.savedHomeroom());
  const shared = TT.courseFromShared(TT.sharedCourse());
  const ss = U ? (U.subject() || U.savedSubject()) : null;
  const st = {
    course: (saved && saved.course) || shared || '초등', grade: saved ? +saved.grade : 0, classNo: saved ? +saved.classNo : 0, nickname: (saved && saved.nickname) || '', done: false,
    tab: o.tab || (U ? (U.dev() ? 'dev' : U.isSubject() ? 'subject' : 'homeroom') : 'homeroom'),
    sCourse: (ss && ss.course) || shared || '초등', sSubject: (ss && ss.subject) || '', sGrades: ss ? ss.grades.slice() : [], sNick: (ss && ss.nickname) || '', sCustom: '',
    devMsg: '', devKind: '', devBusy: false
  };
  let list = null;
  TT.getClassList({ cacheOnly: true }).then((l) => { list = l; render(); return TT.getClassList(); }).then((l) => { list = l; render(); });
  const first = !TT.getSavedClass() && !(U && (U.isSubject() || U.dev()));
  m.stage.innerHTML = '<div class="ttu-wiz' + (U ? ' has-tabs' : '') + '" role="dialog" aria-modal="true" aria-label="우리 반·사용자 고르기"></div>';
  const box = m.stage.firstChild;
  function grades() { return TT.courseInfo(st.course).grades; }
  function classesOf(course, g) { const l = list && list[course]; const a = l && l[g]; return a && a.length ? a : [1, 2, 3, 4].slice(0, course === '전공과' ? 4 : 2); }
  function classes() { return classesOf(st.course, st.grade); }
  // 나이스에 없거나 못 받은 반을 직접 더하기(정문이 아닌 학교만 — 정문 화면은 그대로)
  function moreHTML() {
    if (!(window.JMSchool && window.JMSchool.strict)) return '';
    const L = classes(), last = TT.classExtraLast(st.course, st.grade), b = (k, x) => '<button type="button" class="ttu-later" style="flex:none" data-act="' + k + '">' + x + '</button>';
    return b('clsmore', '＋ ' + ((L[L.length - 1] || 0) + 1) + '반 더하기') + (last ? b('clsless', '더한 ' + last + '반 빼기') : '');
  }
  const isDev = () => !!(U && U.dev());
  const curType = () => (U ? U.type() : (TT.getClass() ? 'homeroom' : ''));
  const MB = () => window.MsgBox || null;
  const mock = () => /[?&](mockmsg|mocknote)\b/.test(location.search);

  function tabsHTML() {
    if (!U) return '';
    const cur = curType(), dv = isDev();
    const t = (id, label, extra) => '<button type="button" role="tab" class="cu-tab' + (id === 'dev' ? ' dev' : '') + (st.tab === id ? ' on' : '') + '" data-tab="' + id + '" data-k="t' + id + '" aria-selected="' + (st.tab === id) + '">' + label + (extra || '') + '</button>';
    return '<div class="cu-tabs" role="tablist" aria-label="사용자"><span class="cu-tabs-lab">사용자</span>' +
      t('homeroom', '담임 <small>(우리 반)</small>', cur === 'homeroom' ? '<i class="cu-now">지금</i>' : '') +
      t('subject', '교과 선생님', cur === 'subject' ? '<i class="cu-now">지금</i>' : '') +
      '<span class="cu-tabs-sp"></span>' + t('dev', '개발자', dv ? '<i class="cu-now dev">켜짐</i>' : '') + '</div>';
  }
  function topHTML(h1, k) {
    return '<div class="ttu-top"><div class="t"><div class="k">서울정문학교 상황판 · ' + (first ? '처음 한 번만' : (U ? '우리 반·사용자 바꾸기' : '우리 반 바꾸기')) + (k ? ' · ' + k : '') + '</div><h1>' + h1 + '</h1></div>' +
      '<div class="tip">한 번 고르면 이 기기가 기억해요.<br>나중에 <b>설정 › ' + (U ? '우리 반·사용자 바꾸기' : '우리 반 바꾸기') + '</b>나 <b>오른쪽 네온 간판</b>을 눌러 바꿀 수 있어요.</div>' +
      '<button type="button" class="ttu-x" data-act="close" aria-label="닫기">' + X + '</button></div>';
  }
  // 개발자 모드일 때 미리보기 위에: 깃발은 개발자, 시간표·하루 열기는 아래에서 고르는 것
  function devNote(what) {
    if (!isDev()) return '';
    return '<div class="cu-devprev">' + devPlate(U.get().devName, true) + '<div><b>깃발은 「' + esc(U.get().devName) + ' · 개발자」</b><br>' + esc(what) + '</div></div>';
  }
  function sideBottom(ready, saveLabel) {
    return (st.done ? '<div class="ttu-ok" role="status">저장했어요! 상황판으로 가요</div>' : '') +
      '<button type="button" class="ttu-save" data-act="save"' + (ready ? '' : ' disabled') + '>' + saveLabel + '</button>' +
      (first ? '<button type="button" class="ttu-later" data-act="close">나중에 할게요</button>' : '');
  }

  function renderHomeroom() {
    const ci = TT.courseInfo(st.course);
    if (st.grade && grades().indexOf(st.grade) < 0) st.grade = 0;
    if (st.classNo && classes().indexOf(st.classNo) < 0) st.classNo = 0;
    const ready = st.grade && st.classNo;
    const title = ready ? TT.formatClassLabel(st.course, st.grade, st.classNo) : '반을 골라요';
    const say = !st.grade ? '몇 학년인가요?' : !st.classNo ? '몇 반인가요?' : '좋아요! 저장을 눌러 주세요';
    return topHTML('이 교실은 어느 반인가요?', U ? '담임' : '') +
      '<div class="ttu-body"><div class="ttu-card" style="flex:1;min-width:0">' +
      '<div class="ttu-step"><i>1</i>과정</div><div class="ttu-courses">' +
      TT.COURSES.map((c) => '<button type="button" class="ttu-course' + (c.id === st.course ? ' on' : '') + '" data-k="c' + c.id + '" data-course="' + c.id + '" aria-pressed="' + (c.id === st.course) + '">' + COURSE_SVG[c.id] + '<b>' + c.label + '</b><small>' + c.sub + '</small></button>').join('') +
      '</div><div class="ttu-row2"><div style="display:flex;flex-direction:column;gap:14px"><div class="ttu-step"><i>2</i>학년</div><div class="ttu-pills">' +
      grades().map((g) => '<button type="button" class="ttu-pill' + (g === st.grade ? ' on' : '') + '" data-k="g' + g + '" data-grade="' + g + '" aria-pressed="' + (g === st.grade) + '" aria-label="' + g + '학년">' + g + '</button>').join('') +
      '</div></div><div style="display:flex;flex-direction:column;gap:14px"><div class="ttu-step"><i>3</i>반</div><div class="ttu-pills">' +
      (st.grade ? classes().map((n) => { const lb = TT.formatClassLabel(st.course, st.grade, n); return '<button type="button" class="np np-pick ttu-np" data-len="' + [...lb].length + '" data-k="n' + n + '" data-cls="' + n + '" aria-pressed="' + (n === st.classNo) + '" aria-label="' + esc(lb) + '"><span class="np__label">' + esc(lb) + '</span></button>'; }).join('') + moreHTML() : '<span class="ttu-note" style="font-size:24px;padding-top:30px">학년을 먼저 골라요</span>') +
      '</div></div></div>' +
      '<div class="ttu-helper"><img src="' + IMG('img/mascot/mascot_idle.png') + '" alt="정이와 무니"><div>' + esc(say) + '</div></div></div>' +
      '<div class="ttu-card ttu-side">' + devNote('시간표·하루 열기는 이 반: ' + (ready ? title : '(반을 골라요)')) +
      '<div class="lab">' + (isDev() ? '시간표에 쓸 반' : '우리 반') + '</div>' + (ready ? clsPlate(title, isDev()) : '<div class="ttl">' + esc(title) + '</div>') + (ready ? '<div class="line">' + esc(TT.classSpoken({ course: st.course, grade: st.grade, classNo: st.classNo })) + '</div>' : '') +
      '<div class="line">' + (ci.manual ? '전공과는 나이스 시간표가 없어요 · 선생님이 설정에서 한 번 직접 입력해요' : '서울정문학교 ' + ci.label + ' 과정 · 나이스 시간표와 자동 연결') + '</div>' +
      '<label for="ttuNick">반 별명 <small>(안 써도 돼요)</small></label><input id="ttuNick" type="text" maxlength="12" placeholder="예: 햇살반" value="' + esc(st.nickname) + '">' +
      // 일반 학교(초등 elsTimetable)의 특수학급: 나이스 반 목록에 없어서 2단계에서 학생별 일과로 넣어요(docs/baebong-plan.md ⑤) — 지금은 자리만
      (TT.SCHOOL.level && TT.SCHOOL.level !== 'sps' ? '<div class="line ttu-special" style="margin-top:10px;padding:10px 12px;border:2px dashed #9bb8a0;border-radius:12px;color:#33553a">특수학급 <b>직접 입력</b> · 준비 중(2단계)<br><small>지금은 통합학급(학년·반) 시간표를 골라 두세요. 특수학급 이름·학생별 일과는 다음 단계에서 넣어요.</small></div>' : '') +
      sideBottom(ready, '이 교실 기기에 저장') + '</div></div>';
  }

  function subjectList() {
    const seen = new Set(), out = [], k = (s) => s.replace(/\s/g, '');
    const neis = TT.cachedSubjects ? TT.cachedSubjects(st.sCourse) : [];
    const add = (s, fromNeis) => { s = TT.cleanSubject(s); if (!s || SUBJ_SKIP.test(s) || seen.has(k(s))) return; seen.add(k(s)); out.push({ s, neis: fromNeis }); };
    neis.forEach((s) => add(s, true));
    (U.DEFAULT_SUBJECTS || []).forEach((s) => add(s, false));
    if (st.sSubject) add(st.sSubject, false);
    return { list: out, neis: neis.length };
  }
  function renderSubject() {
    const ci = TT.courseInfo(st.sCourse), gs = ci.grades;
    st.sGrades = st.sGrades.filter((g) => gs.indexOf(g) >= 0);
    const ready = !!(st.sSubject && st.sGrades.length);
    const sl = subjectList();
    const s = ready ? { course: st.sCourse, subject: st.sSubject, grades: st.sGrades.slice().sort((a, b) => a - b), nickname: st.sNick } : null;
    const cls = s ? s.grades.flatMap((g) => classesOf(st.sCourse, g).map((n) => TT.formatClassLabel(st.sCourse, g, n))) : [];
    const say = !st.sSubject ? '어떤 교과인가요?' : !st.sGrades.length ? '들어가는 학년을 골라요(여러 개)' : '좋아요! 저장을 눌러 주세요';
    return topHTML('어떤 교과를 가르치나요?', '교과 선생님') +
      '<div class="ttu-body"><div class="ttu-card cu-scard" style="flex:1;min-width:0">' +
      '<div class="ttu-step"><i>1</i>과정 <small class="cu-hint">하나만 골라요</small></div><div class="ttu-courses sm">' +
      TT.COURSES.map((c) => '<button type="button" class="ttu-course sm' + (c.id === st.sCourse ? ' on' : '') + '" data-k="sc' + c.id + '" data-scourse="' + c.id + '" aria-pressed="' + (c.id === st.sCourse) + '">' + COURSE_SVG[c.id] + '<b>' + c.label + '</b></button>').join('') + '</div>' +
      '<div class="ttu-step"><i>2</i>교과 <small class="cu-hint">' + (sl.neis ? '<span class="cu-dot"></span> 표시는 이 기기에 받아 둔 나이스 시간표에 있는 과목' : '나이스 시간표 과목을 아직 못 모았어요 · 기본 목록') + '</small></div>' +
      '<div class="cu-subjs">' + sl.list.map((x) => '<button type="button" class="cu-subj' + (x.neis ? ' neis' : '') + (TT.cleanSubject(x.s) === st.sSubject ? ' on' : '') + '" data-k="s' + esc(x.s) + '" data-subj="' + esc(x.s) + '" aria-pressed="' + (x.s === st.sSubject) + '">' + (x.neis ? '<span class="cu-dot"></span>' : '') + esc(x.s) + '</button>').join('') +
      '<span class="cu-custom"><input id="cuCustom" type="text" maxlength="12" placeholder="직접 입력" value="' + esc(st.sCustom) + '" aria-label="교과 직접 입력"><button type="button" class="cu-subj add" data-act="custom">넣기</button></span></div>' +
      '<div class="ttu-step"><i>3</i>들어가는 학년 <small class="cu-hint">여러 개 골라요</small></div><div class="ttu-pills">' +
      gs.map((g) => '<button type="button" class="ttu-pill sm' + (st.sGrades.indexOf(g) >= 0 ? ' on' : '') + '" data-k="sg' + g + '" data-sgrade="' + g + '" aria-pressed="' + (st.sGrades.indexOf(g) >= 0) + '" aria-label="' + ci.label + ' ' + g + '학년">' + g + '</button>').join('') +
      '<div class="ttu-helper inline"><img src="' + IMG('img/mascot/mascot_idle.png') + '" alt="정이와 무니"><div>' + esc(say) + '</div></div></div></div>' +
      '<div class="ttu-card ttu-side">' + devNote('시간표는 「오늘 내 수업」(' + (s ? U.subjLabel(s) : '교과를 골라요') + ')') +
      '<div class="lab">' + (isDev() ? '시간표에 쓸 교과' : '교과 선생님') + '</div>' + (s ? subjPlate(U, s, isDev()) : '<div class="ttl">교과를 골라요</div>') +
      (s ? '<div class="line"><b>' + esc(s.subject) + '</b> · ' + esc(ci.label) + ' ' + s.grades.join('·') + '학년</div>' : '') +
      '<div class="line">' + (ci.manual ? '전공과는 나이스 시간표가 없어요 · 각 반 기기에 직접 넣은 시간표만 찾을 수 있어요' : '서울정문학교 ' + ci.label + ' 과정 · 나이스 시간표와 자동 연결') + '</div>' +
      (s ? '<div class="line cu-cls">' + esc(cls.join(' · ')) + ' 시간표에서 <b>' + esc(s.subject) + '</b> 시간을 찾아 「오늘 내 수업」에 보여 줘요</div>' : '') +
      '<label for="cuNick">교과 선생님 별명 <small>(안 써도 돼요)</small></label><input id="cuNick" type="text" maxlength="12" placeholder="예: 노래 선생님" value="' + esc(st.sNick) + '">' +
      sideBottom(ready, '이 기기에 저장') + '</div></div>';
  }

  function renderDev() {
    const dv = isDev(), g = U.get(), mb = MB(), can = !!(mb && mb.available && mb.available());
    const msg = st.devMsg ? '<div class="cu-devmsg ' + st.devKind + '" role="status" aria-live="polite">' + esc(st.devMsg) + '</div>' : '<div class="cu-devmsg" role="status" aria-live="polite"></div>';
    const combo = g.cls ? '담임 반 <b>' + esc(TT.formatClassLabel(g.cls)) + '</b>' : g.subj ? '교과 <b>' + esc(U.subjLabel(g.subj)) + '</b>' : '아직 안 정했어요';
    let card;
    const TR = window.JMTour;
    if (TR && TR.on) { // 둘러보기: 개발자 로그인 없음
      card = '<div class="ttu-step"><i>🔒</i>둘러보기에서는 쓸 수 없어요</div>' +
        '<p class="cu-devp">개발자(관리자) 로그인은 학교 선생님 기기에서만 할 수 있어요.<br>둘러보기에서는 <b>담임</b>·<b>교과 선생님</b> 탭을 눌러 반·교과를 바꿔 볼 수 있어요. 바꾼 것은 저장되지 않아요.</p>';
      return topHTML('개발자로 들어가기', '개발자') +
        '<div class="ttu-body"><div class="ttu-card cu-devcard" style="flex:1;min-width:0">' + card + '</div>' +
        '<div class="ttu-card ttu-side"><div class="lab">둘러보기 중</div><div class="np cu-pl cu-pl-dev" aria-label="둘러보기"><span class="cu-pl-main" data-n="4">둘러보기</span></div><div class="line">깃발은 「둘러보기」로 보여요.</div></div></div>';
    }
    if (!dv) {
      card = '<div class="ttu-step"><i>🔑</i>개발자 비밀번호</div>' +
        '<p class="cu-devp">메시지함 관리자 PIN(시트 메뉴 「메시지 관리자 PIN 설정」, 숫자 6~12자리)으로 확인해요.<br>맞으면 서버가 관리자 열쇠(30일)를 주고 이 기기가 개발자 기기가 돼요. PIN 은 이 기기에 저장하지 않아요.' + (mock() ? '<br><b>(시험용 서버 · PIN 246810)</b>' : '') + '</p>' +
        (can ? '<form class="cu-devform" autocomplete="off" onsubmit="return false"><input id="cuPin" class="cu-pin" type="password" inputmode="numeric" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="12" aria-label="개발자 비밀번호" placeholder="비밀번호"' + (st.devBusy ? ' disabled' : '') + '>' +
          '<button type="submit" class="cu-devgo" data-act="devin"' + (st.devBusy ? ' disabled' : '') + '>' + (st.devBusy ? '확인하는 중…' : '들어가기') + '</button></form>' : '<p class="cu-devmsg err">메시지함 서버가 아직 없어서 개발자로 들어갈 수 없어요(DEPLOY.md).</p>') + msg +
        '<p class="cu-devp sm">8번 틀리면 15분 동안 잠겨요(서버 규칙). 관리 화면 비밀번호와는 다른 비밀번호예요.</p>';
    } else {
      card = '<div class="ttu-step"><i>✓</i>지금 개발자 모드예요</div>' +
        '<p class="cu-devp">이 기기는 반 설정과 상관없이 깃발에 <b>「' + esc(g.devName) + ' · 개발자」</b>가 보여요.<br>시간표·하루 열기 등은 함께 정해 둔 것을 써요: ' + combo + '</p>' +
        '<div class="cu-devbtns"><button type="button" class="cu-devbtn" data-tab="homeroom">담임 반 정하기</button><button type="button" class="cu-devbtn" data-tab="subject">교과로 정하기</button><button type="button" class="cu-devbtn off" data-act="devoff">개발자 모드 끄기</button></div>' + msg + tourShare();
    }
    return topHTML(dv ? '개발자 모드예요' : '개발자로 들어가기', '개발자') +
      '<div class="ttu-body"><div class="ttu-card cu-devcard" style="flex:1;min-width:0">' + card + '</div>' +
      '<div class="ttu-card ttu-side"><div class="lab">' + (dv ? '이 기기 깃발' : '들어가면 깃발이') + '</div>' + devPlate(dv ? g.devName : '', false) +
      '<div class="line">' + (dv ? '시간표·하루 열기: ' + combo.replace(/<\/?b>/g, '') : '선생님 이름과 「개발자」가 깃발에 보여요. 담임 반이나 교과도 함께 정해 둘 수 있어요.') + '</div>' +
      (dv && g.cls ? '<div class="cu-combo">' + clsPlate(TT.formatClassLabel(g.cls), true) + '<span>시간표는 이 반</span></div>' : '') +
      (dv && g.subj ? '<div class="cu-combo">' + subjPlate(U, g.subj, true) + '<span>시간표는 「오늘 내 수업」</span></div>' : '') +
      '</div></div>';
  }

  // 개발자 모드에서만: 외부인에게 보낼 「둘러보기 주소」(복사 · QR) — js/tour.js
  function tourShare() {
    const TR = window.JMTour; if (!TR || TR.on || !TR.shareUrl) return '';
    const u = TR.shareUrl();
    return '<div class="cu-tour"><div class="cu-tqr">' + (TR.qrSvg ? TR.qrSvg(u) : '') + '</div><div class="cu-tbody"><div class="cu-tt">외부인 둘러보기 주소</div>' +
      '<code class="cu-turl">' + esc(u) + '</code><div class="cu-tnote">이 주소로 들어온 사람은 자유롭게 만져 볼 수 있지만 설정은 저장되지 않아요. 통계에는 「외부인 둘러보기」 방문 수만 남아요.</div>' +
      '<button type="button" class="cu-tcopy' + (st.tourCopied ? ' ok' : '') + '" data-act="tourcopy">' + (st.tourCopied ? '복사했어요 ✓' : '둘러보기 주소 복사') + '</button></div></div>';
  }
  function render() {
    if (!U && st.tab !== 'homeroom') st.tab = 'homeroom';
    const focusId = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
    const pinFocus = document.activeElement && document.activeElement.id === 'cuPin';
    const pinOld = box.querySelector('#cuPin'), pinVal = pinOld ? pinOld.value : ''; // 다시 그려도 입력 중인 글자는 그대로(기기에는 저장하지 않아요)
    box.innerHTML = '<img class="bgimg" src="' + IMG('img/plates/clear.png') + '" alt="" onerror="this.remove()">' + tabsHTML() +
      (st.tab === 'subject' ? renderSubject() : st.tab === 'dev' ? renderDev() : renderHomeroom());
    box.dataset.tab = st.tab;
    if (focusId) { const f = box.querySelector('[data-k="' + (window.CSS && CSS.escape ? CSS.escape(focusId) : focusId) + '"]'); if (f) f.focus({ preventScroll: true }); }
    const pinNew = box.querySelector('#cuPin'); if (pinNew && pinVal) pinNew.value = pinVal;
    if (pinFocus && pinNew) pinNew.focus({ preventScroll: true });
  }
  function devLogin() {
    if (window.JMTour && JMTour.on) { if (JMTour.deny) JMTour.deny('개발자 로그인'); return; }
    const p = box.querySelector('#cuPin'); const pin = p ? String(p.value || '').trim() : '';
    if (p) p.value = '';                                   // PIN 은 화면에도 남기지 않아요
    if (!pin) { st.devMsg = '비밀번호를 넣어 주세요.'; st.devKind = 'err'; render(); return; }
    const mb = MB(); if (!mb || !mb.note || !mb.note.login) { st.devMsg = '메시지함이 아직 준비되지 않았어요.'; st.devKind = 'err'; render(); return; }
    st.devBusy = true; st.devMsg = '확인하는 중…'; st.devKind = ''; render();
    mb.note.login(pin).then(() => {
      st.devBusy = false;
      try { if (window.JMAdminMode && !JMAdminMode.on()) JMAdminMode.set(true, 'msg'); } catch (e) {}
      st.devMsg = '개발자 모드가 켜졌어요. 담임 반이나 교과도 함께 정해 둘 수 있어요.'; st.devKind = 'ok'; render();
      o.onPick && o.onPick('dev', true);
    }, (er) => {
      st.devBusy = false; st.devMsg = (mb.note.friendly ? mb.note.friendly(er) : (er && er.message)) || '잘 안 됐어요.'; st.devKind = 'err'; render();
      const q = box.querySelector('#cuPin'); if (q) q.focus();
    });
  }
  box.addEventListener('input', (e) => {
    if (e.target.id === 'ttuNick') st.nickname = e.target.value;
    else if (e.target.id === 'cuNick') st.sNick = e.target.value;
    else if (e.target.id === 'cuCustom') st.sCustom = e.target.value;
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'cuCustom') { e.preventDefault(); box.querySelector('[data-act="custom"]').click(); } });
  box.addEventListener('submit', (e) => { e.preventDefault(); });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) { st.tab = b.dataset.tab; st.done = false; st.devMsg = ''; o.onPick && o.onPick('tab', st.tab); }
    else if (b.dataset.course) { st.course = b.dataset.course; st.grade = 0; st.classNo = 0; st.done = false; o.onPick && o.onPick('course', st.course); }
    else if (b.dataset.grade) { st.grade = +b.dataset.grade; st.classNo = 0; st.done = false; o.onPick && o.onPick('grade', st.grade); }
    else if (b.dataset.cls) { st.classNo = +b.dataset.cls; st.done = false; o.onPick && o.onPick('class', st.classNo); }
    else if (b.dataset.scourse) { if (st.sCourse !== b.dataset.scourse) { st.sCourse = b.dataset.scourse; st.sGrades = []; } st.done = false; o.onPick && o.onPick('course', st.sCourse); }
    else if (b.dataset.subj) { st.sSubject = TT.cleanSubject(b.dataset.subj); st.done = false; o.onPick && o.onPick('subject', st.sSubject); }
    else if (b.dataset.sgrade) { const g = +b.dataset.sgrade, i = st.sGrades.indexOf(g); if (i >= 0) st.sGrades.splice(i, 1); else st.sGrades.push(g); st.done = false; o.onPick && o.onPick('grade', g); }
    else if (b.dataset.act === 'custom') { const v = TT.cleanSubject(st.sCustom).slice(0, 12); if (!v) return; st.sSubject = v; st.sCustom = ''; st.done = false; }
    else if (b.dataset.act === 'close') { m.close(); return; }
    else if (b.dataset.act === 'clsmore' || b.dataset.act === 'clsless') { TT.addClassNo(st.course, st.grade, b.dataset.act === 'clsless'); TT.getClassList({ cacheOnly: true }).then((l) => { list = l; render(); }); return; }
    else if (b.dataset.act === 'devin') { devLogin(); return; }
    else if (b.dataset.act === 'tourcopy') { const TR = window.JMTour; if (TR && TR.copy) TR.copy().then((ok) => { st.tourCopied = !!ok; render(); setTimeout(() => { st.tourCopied = false; if (box.isConnected) render(); }, 2500); }); return; }
    else if (b.dataset.act === 'devoff') { try { if (window.JMAdminMode) JMAdminMode.off(); } catch (er) {} st.devMsg = '개발자 모드를 껐어요.'; st.devKind = 'ok'; st.tab = U && U.isSubject() ? 'subject' : 'homeroom'; }
    else if (b.dataset.act === 'save') {
      let c;
      if (st.tab === 'subject' && U) c = U.saveSubject({ course: st.sCourse, subject: st.sSubject, grades: st.sGrades, nickname: st.sNick });
      else c = TT.saveClass({ course: st.course, grade: st.grade, classNo: st.classNo, nickname: st.nickname });
      st.done = true; render();
      o.onSave && o.onSave(c);
      setTimeout(() => m.close(), 1100);
      return;
    }
    render();
  });
  // 다른 곳(메시지함 로그인·관리자 모드 끄기·다른 탭)에서 바뀌어도 탭 표시를 바로 맞춰요
  const onCU = () => { if (!st.done && !st.devBusy) render(); };
  window.addEventListener('jm-class-change', onCU);
  m.onClose = () => { window.removeEventListener('jm-class-change', onCU); o.onClose && o.onClose(); };
  render();
  return m;
}

// ───────────────────────── 장소 카드 고르기 ─────────────────────────
export function openPlacePicker(opts) {
  const o = opts || {};
  const cls = o.cls || TT.getClass();
  if (!cls) return openWizard({ host: o.host });
  const m = mount(o.host, 'ttu-places');
  const st = { tab: 'subject', sel: null, week: null };
  m.stage.innerHTML = '<div class="ttu-panel" role="dialog" aria-modal="true" aria-label="장소 카드 고르기"></div>';
  const box = m.stage.firstChild;
  const places = TT.placeList();
  Promise.all([TT.loadPlacesBase(), TT.getWeek(cls, TT.now(), { cacheOnly: false }), TT.loadPlacePhotos()]).then(([, w]) => { st.week = w; render(); });
  function subjects() {
    const set = new Set();
    if (st.week) Object.values(st.week.days).forEach((a) => a.forEach((s) => s && set.add(s)));
    Object.keys(TT.getClassPlaces(cls).subjects).forEach((s) => set.add(s));
    return [...set].sort((a, b) => a.localeCompare(b, 'ko'));
  }
  // 장소 카드: 빨간 테두리 + 사진(없으면 그림) + 아래 이름
  function cards(cur, attrs, extras) {
    return '<div class="ttu-pcards">' + (extras || []).map(([v, t]) => '<button type="button" class="ttu-pcard none' + (cur === v ? ' on' : '') + '" ' + attrs + ' data-place="' + v + '"><span class="ph">' + (v === '-' ? '∅' : '·') + '</span><span class="nm">' + esc(t) + '</span></button>').join('') +
      places.map((p) => { const ic = TT.placeIcon(p); return '<button type="button" class="ttu-pcard' + (cur === p ? ' on' : '') + '" ' + attrs + ' data-place="' + esc(p) + '">' + (ic ? '<img class="ph" src="' + esc(ic.src) + '" data-alt="' + esc(ic.alt || '') + '" data-fallback="' + esc(ic.fallback) + '" alt="">' : '<span class="ph"></span>') + '<span class="nm">' + esc(p) + '</span></button>'; }).join('') + '</div>';
  }
  function chips(cur, attrs, extra) {
    return '<div class="ttu-chips">' + (extra || '') + '<button type="button" class="ttu-chip none' + (!cur ? ' on' : '') + '" ' + attrs + ' data-place="">없음</button>' +
      places.map((p) => '<button type="button" class="ttu-chip' + (cur === p ? ' on' : '') + '" ' + attrs + ' data-place="' + esc(p) + '">' + placeImg(p) + esc(p) + '</button>').join('') + '</div>';
  }
  function render() {
    const P = TT.getClassPlaces(cls);
    let body = '', pick = '';
    if (!st.week) body = '<div class="ttu-note" style="font-size:28px">시간표를 불러오는 중…</div>';
    else if (st.tab === 'subject') {
      const subs = subjects();
      body = subs.length ? '<div class="ttu-sgrid">' + subs.map((s) => {
        const baseOnly = TT.basePlace(cls, null, 0, s); // 학교 기본표(과목만 맞춘 줄)
        const cur = P.subjects[s] ? TT.placeLabel(P.subjects[s]) : '';
        return '<button type="button" class="ttu-sbtn' + (st.selSub === s ? ' sel' : '') + '" data-pick-sub="' + esc(s) + '">' + iconImg(TT.subjectIcon(s)) + '<span class="nm">' + esc(s) + '</span>' +
          (cur ? '<span class="pc">' + esc(cur) + '</span>' : baseOnly ? '<span class="pc b">학교: ' + esc(TT.placeLabel(baseOnly)) + '</span>' : '<span class="pc none">장소 없음</span>') + '</button>';
      }).join('') + '</div>' : '<div class="ttu-note" style="font-size:26px">이번 주 시간표가 없어요. 시간표가 들어오면 과목이 보여요.</div>';
      if (st.selSub) {
        const cur = P.subjects[st.selSub] ? TT.placeLabel(P.subjects[st.selSub]) : '';
        pick = '<div class="ttu-cellpick"><div class="t">' + esc(st.selSub) + ' — 이 과목의 장소(매번)</div>' + cards(cur, 'data-subj="' + esc(st.selSub) + '"', [['', '없음']]) + '</div>';
      }
    } else {
      const dates = TT.weekDates(TT.now());
      let maxP = 6; dates.forEach((d) => { const a = st.week.days[TT.ymd(d)]; if (a && a.length > maxP) maxP = a.length; });
      body = '<div class="ttu-grid"><div></div>' + dates.map((d) => '<div class="ttu-gh">' + TT.WEEKDAYS[d.getDay()] + '</div>').join('');
      for (let p = 1; p <= maxP; p++) {
        body += '<div class="ttu-gh" style="align-self:center">' + p + '교시</div>';
        dates.forEach((d) => {
          const s = (st.week.days[TT.ymd(d)] || [])[p - 1] || '';
          const pl = s ? TT.placeFor(cls, d, p, s) : { place: '', from: '' };
          const key = d.getDay() + '-' + p;
          body += '<button type="button" class="ttu-cell' + (st.sel === key ? ' sel' : '') + '" data-cell="' + key + '"' + (s ? '' : ' disabled') + '>' + esc(s || '·') +
            (pl.place ? '<span class="pc' + (pl.from === 'slot' || pl.from === 'date' ? '' : ' b') + '">' + esc(pl.place) + '</span>' : '') + '</button>';
        });
      }
      body += '</div>';
      if (st.sel) { pick = '';
        const [wd, p] = st.sel.split('-').map(Number);
        const d = dates[wd - 1], s = (st.week.days[TT.ymd(d)] || [])[p - 1] || '';
        const cur = P.slots['w' + wd + 'p' + p] || '';
        pick = '<div class="ttu-cellpick"><div class="t">' + TT.WEEKDAYS[wd] + '요일 ' + p + '교시 · ' + esc(s) + ' — 매주 이 칸의 장소</div>' +
          cards(cur === '-' ? '-' : (cur ? TT.placeLabel(cur) : ''), 'data-slot="' + st.sel + '"', [['', '과목 기본 따르기'], ['-', '이 칸은 장소 없음']]) + '</div>';
      }
    }
    box.innerHTML = '<div class="ttu-ph"><div class="tt">장소 카드 고르기<small>' + esc(TT.classLabel(cls, { full: true })) + '</small></div><button type="button" class="ttu-x" data-act="close" aria-label="닫기">' + X + '</button></div>' +
      '<div class="ttu-note">고른 장소는 시간표에 빨간 테두리 카드로 보여요. 이 기기에만 저장돼요. 순서: 요일·교시 &gt; 과목 기본 &gt; 학교 기본표(관리자) &gt; 없음.</div>' +
      '<div class="ttu-tabs"><button type="button" class="ttu-tab' + (st.tab === 'subject' ? ' on' : '') + '" data-tab="subject">과목마다</button><button type="button" class="ttu-tab' + (st.tab === 'slot' ? ' on' : '') + '" data-tab="slot">요일·교시마다</button></div>' +
      '<div class="ttu-scroll">' + body + '</div>' + pick +
      '<div class="ttu-foot"><span class="ttu-msg" role="status">' + (st.tab === 'slot' && !st.sel ? '칸을 누르면 매주 그 칸의 장소를 고를 수 있어요' : st.tab === 'subject' && !st.selSub ? '과목을 누르면 장소 카드를 고를 수 있어요' : '') + '</span><button type="button" class="ttu-btn" data-act="close">다 했어요</button></div>';
    wireIcons(box);
  }
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'close') { m.close(); return; }
    if (b.dataset.tab) { st.tab = b.dataset.tab; st.sel = null; st.selSub = null; }
    else if (b.dataset.pickSub != null) { st.selSub = st.selSub === b.dataset.pickSub ? null : b.dataset.pickSub; }
    else if (b.dataset.subj != null && b.dataset.place != null) { TT.setSubjectPlace(cls, b.dataset.subj, b.dataset.place); o.onChange && o.onChange(); }
    else if (b.dataset.cell) { st.sel = st.sel === b.dataset.cell ? null : b.dataset.cell; }
    else if (b.dataset.slot) { const [wd, p] = b.dataset.slot.split('-').map(Number); TT.setSlotPlace(cls, wd, p, b.dataset.place); o.onChange && o.onChange(); }
    else return;
    const sc = box.querySelector('.ttu-scroll'), top = sc ? sc.scrollTop : 0;
    render();
    const sc2 = box.querySelector('.ttu-scroll'); if (sc2) sc2.scrollTop = top;
  });
  m.onClose = () => { o.onClose && o.onClose(); };
  render();
  return m;
}

// ───────────────────────── 전공과 시간표 직접 입력 ─────────────────────────
export function openManualEditor(opts) {
  const o = opts || {};
  const cls = o.cls || TT.getClass();
  if (!cls) return openWizard({ host: o.host });
  const m = mount(o.host, 'ttu-manual');
  const cur = TT.getManual(cls).days;
  const subs = Object.keys(TT.SUBJECTS).filter((s) => !/점심|쉬는|등교|하교/.test(s));
  let html = '<div class="ttu-panel blue" role="dialog" aria-modal="true" aria-label="전공과 시간표 직접 입력"><div class="ttu-ph"><div class="tt">시간표 직접 입력<small>' + esc(TT.classLabel(cls, { full: true })) + '</small></div><button type="button" class="ttu-x" data-act="close" aria-label="닫기">' + X + '</button></div>' +
    '<div class="ttu-note">전공과는 나이스 시간표가 없어서 한 주 시간표를 한 번 넣어 두면 매주 같은 시간표로 보여요. 빈 칸은 수업 없음. (지금은 이 기기에만 저장 · 학교 전체 공유는 관리자 화면 연결 예정)</div>' +
    '<datalist id="ttuSubs">' + subs.map((s) => '<option value="' + esc(s) + '">').join('') + '</datalist>' +
    '<div class="ttu-scroll"><div class="ttu-man"><div></div>' + ['월', '화', '수', '목', '금'].map((w) => '<div class="ttu-gh">' + w + '</div>').join('');
  for (let p = 1; p <= 7; p++) {
    html += '<div class="ttu-gh" style="align-self:center">' + p + '교시</div>';
    for (let w = 1; w <= 5; w++) html += '<input list="ttuSubs" data-w="' + w + '" data-p="' + p + '" aria-label="' + ['', '월', '화', '수', '목', '금'][w] + '요일 ' + p + '교시" value="' + esc(((cur[w] || [])[p - 1]) || '') + '">';
  }
  html += '</div></div><div class="ttu-foot"><span class="ttu-msg" role="status"></span><button type="button" class="ttu-btn gray" data-act="close">닫기</button><button type="button" class="ttu-btn" data-act="save">저장</button></div></div>';
  m.stage.innerHTML = html;
  const box = m.stage.firstChild;
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'close') { m.close(); return; }
    if (b.dataset.act === 'save') {
      const days = { 1: [], 2: [], 3: [], 4: [], 5: [] };
      box.querySelectorAll('input[data-w]').forEach((i) => { days[+i.dataset.w][+i.dataset.p - 1] = i.value.trim(); });
      Object.keys(days).forEach((w) => { for (let i = 0; i < 7; i++) if (days[w][i] == null) days[w][i] = ''; });
      await TT.saveManual(cls, days);
      box.querySelector('.ttu-msg').textContent = '저장했어요!';
      o.onSave && o.onSave();
    }
  });
  m.onClose = () => { o.onClose && o.onClose(); };
  return m;
}
