/*
 * sun-position.js — 해·달 위치와 달 모양 계산 (외부 라이브러리 없음, 이 저장소 자체 코드)
 * ------------------------------------------------------------
 * 천문 공식(J2000 기준 평균 궤도 요소 + 저정밀 달 이론, Meeus·Astronomy Answers 에 실린 공개 공식)을
 * 짧게 옮겨 적은 것. 해 고도 오차 약 0.1°, 달 위치 오차 약 0.5° — 상황판 그림에는 충분해요.
 *
 *   JMSun.sun(date, lat, lon)   → { alt, az, dec, ra }           (도, az: 북=0 동=90 남=180 서=270)
 *   JMSun.moon(date, lat, lon)  → { alt, az, dist, phase, fraction, waxing, angle }
 *        phase: 0 새달 → 0.25 상현 → 0.5 보름 → 0.75 하현 → 1  /  fraction: 밝은 부분 비율(0~1)
 *   JMSun.times(date, lat, lon) → { sunrise, sunset, dawn, dusk, noon }  (Date, dawn/dusk = 시민박명 -6°)
 * alt 에는 지평선 근처 대기 굴절(약 0.5°)을 더해요(눈에 보이는 높이).
 */
(function (global) {
  'use strict';
  var PI = Math.PI, RAD = PI / 180, DAY = 86400000, J2000 = 2451545, J1970 = 2440588;
  var E = RAD * 23.4397; // 황도 경사

  function days(date) { return date.valueOf() / DAY - 0.5 + J1970 - J2000; }
  function raOf(l, b) { return Math.atan2(Math.sin(l) * Math.cos(E) - Math.tan(b) * Math.sin(E), Math.cos(l)); }
  function decOf(l, b) { return Math.asin(Math.sin(b) * Math.cos(E) + Math.cos(b) * Math.sin(E) * Math.sin(l)); }
  function sidereal(d, lw) { return RAD * (280.16 + 360.9856235 * d) - lw; }
  function altOf(H, phi, dec) { return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)); }
  function azOf(H, phi, dec) { return Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)); } // 남=0 기준
  function refraction(h) { // h(라디안) → 굴절 보정(라디안), 지평선 아래는 0 근처로
    if (h < -0.01) return 0;
    h = Math.max(h, 0);
    return 0.0002967 / Math.tan(h + 0.00312536 / (h + 0.08901179));
  }
  function norm360(x) { x %= 360; return x < 0 ? x + 360 : x; }

  // ----- 해 -----
  function sunCoords(d) {
    var M = RAD * (357.5291 + 0.98560028 * d);
    var C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    var L = M + C + RAD * 102.9372 + PI; // 황경
    return { dec: decOf(L, 0), ra: raOf(L, 0), M: M, L: L };
  }
  function sun(date, lat, lon) {
    var lw = RAD * -lon, phi = RAD * lat, d = days(date), c = sunCoords(d), H = sidereal(d, lw) - c.ra;
    var h = altOf(H, phi, c.dec);
    return { alt: (h + refraction(h)) / RAD, az: norm360(azOf(H, phi, c.dec) / RAD + 180), dec: c.dec / RAD, ra: c.ra / RAD };
  }

  // ----- 달 -----
  function moonCoords(d) {
    var L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.229350 * d);
    var l = L + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F), dist = 385001 - 20905 * Math.cos(M);
    return { ra: raOf(l, b), dec: decOf(l, b), dist: dist };
  }
  function moon(date, lat, lon) {
    var lw = RAD * -lon, phi = RAD * lat, d = days(date), m = moonCoords(d), H = sidereal(d, lw) - m.ra;
    var h = altOf(H, phi, m.dec);
    h += refraction(h);
    // 밝은 부분: 해·달 사이 각(지구 중심) → 위상각
    var s = sunCoords(d), sdist = 149598000;
    var phiA = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
    var inc = Math.atan2(sdist * Math.sin(phiA), m.dist - sdist * Math.cos(phiA));
    var angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
    var phase = 0.5 + 0.5 * inc * (angle < 0 ? -1 : 1) / PI;
    return { alt: h / RAD, az: norm360(azOf(H, phi, m.dec) / RAD + 180), dist: m.dist,
      phase: phase, fraction: (1 + Math.cos(inc)) / 2, waxing: phase < 0.5, angle: angle / RAD };
  }

  // ----- 해 뜨고 지는 시각(그 날 남중 기준, 반복 없이 한 번 계산) -----
  function times(date, lat, lon) {
    var lw = RAD * -lon, phi = RAD * lat, d = days(date);
    var n = Math.round(d - 0.0009 - lw / (2 * PI));
    var ds = 0.0009 + lw / (2 * PI) + n, c = sunCoords(ds);
    var noon = J2000 + ds + 0.0053 * Math.sin(c.M) - 0.0069 * Math.sin(2 * c.L);
    function at(h0) {
      var w = Math.acos((Math.sin(RAD * h0) - Math.sin(phi) * Math.sin(c.dec)) / (Math.cos(phi) * Math.cos(c.dec)));
      if (isNaN(w)) return [null, null];
      var a = 0.0009 + (w + lw) / (2 * PI) + n, set = J2000 + a + 0.0053 * Math.sin(c.M) - 0.0069 * Math.sin(2 * c.L);
      return [fromJ(noon - (set - noon)), fromJ(set)];
    }
    function fromJ(j) { return new Date((j + 0.5 - J1970) * DAY); }
    var r = at(-0.833), t = at(-6);
    return { noon: fromJ(noon), sunrise: r[0], sunset: r[1], dawn: t[0], dusk: t[1] };
  }

  global.JMSun = { sun: sun, moon: moon, times: times };
})(window);
