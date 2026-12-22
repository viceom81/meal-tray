/* util.js — 상황판 공용 작은 함수(가장 먼저 불러요). 새 파일은 esc·pad·ymd 를 다시 만들지 말고 이것을 써요.
 *   JMUtil.esc(v)  글자를 HTML 안(글·"속성"·'속성' 모두)에 안전하게 — & < > " ' 다섯 글자를 바꿔요. null·undefined 는 빈 글자.
 *   JMUtil.pad(n)  두 자리 숫자(7 → '07')
 *   JMUtil.ymd(d)  'YYYY-MM-DD' (기기 시각 기준, d 를 안 주면 오늘) · JMUtil.ymd(d, '') 는 'YYYYMMDD'
 * 새 esc 복사본이 늘면 weather/test/util/util.test.mjs 가 실패해요. */
(function (global) {
  'use strict';
  var MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return MAP[c]; }); }
  function pad(n) { n = +n || 0; return (n >= 0 && n < 10 ? '0' : '') + n; }
  function ymd(d, sep) { d = d || new Date(); if (sep == null) sep = '-'; return d.getFullYear() + sep + pad(d.getMonth() + 1) + sep + pad(d.getDate()); }
  global.JMUtil = { esc: esc, pad: pad, ymd: ymd };
})(typeof window !== 'undefined' ? window : globalThis);
