/*
 * setup-core.js — 학교 설정의 순수 함수(화면 없이 node 에서 시험): globalThis.JMSetup
 * 학교 설정 창(setup.html)과 학교 집(house.html)이 같이 써요. 설정은 이 기기에만 저장해요(학생·교사 정보 없음).
 * 설정 모양: { v:1, model:'school|class', tpl:'s1', mark:{day,night}|null, neis:{atpt,code,name}|null, name:'상황판에 쓸 이름',
 *             place:{sido,gu,lat,lon}|null, bell:{low:{…},high:{…}}|null,
 *             room:'low|high'|null(우리 교실이 따르는 종), rooms:['교실 이름',…]|null, done:선생님이 확인했나, at:고친 때(분) }  — 없는 칸은 학교 카드의 처음 값을 써요.
 * 학교 주소(link): 여러 학교가 같이 쓰는 집(card.open)은 주소 뒤 #s=… 로 어느 학교인지 알아요. 서버에 저장하지 않아요.
 */
(function (root) {
  'use strict';
  var DAYS = [1, 2, 3, 4, 5], MARK_MAX = 200000;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function mins(v) { var m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(v || '')); return m ? +m[1] * 60 + +m[2] : -1; }
  function hhmm(t) { return pad(Math.floor(t / 60)) + ':' + pad(t % 60); }
  function int(v, a, b) { v = Number(v); return Math.floor(v) === v && v >= a && v <= b; }
  function line(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F\u200B-\u200F\u2028\u2029\uFEFF<>"`\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }

  var S = {
    KEY: function (id) { return 'jm.setup.' + id; },
    /** 종 시간 묶음(low·high)의 이름 */
    GROUPS: { school: { low: '초등 · 전공과', high: '중학 · 고등' }, class: { low: '1~3학년', high: '4~6학년' } },
    /** 종 시간 처음 값: 점심이 3교시 뒤(low) · 4교시 뒤(high) */
    bellDefault: function (model) {
      var one = function (after, last) { return { arrive: '08:50', start: '09:00', len: 40, rest: 10, after: after, lunch: 50, last: { 1: last, 2: last, 3: last, 4: last, 5: last } }; };
      return { low: one(3, model === 'class' ? 5 : 6), high: one(4, 6) };
    },
    /** 한 묶음 → 시간표 줄. 점심은 수업이 끝나자마자 시작하고, 점심이 끝나면 바로 다음 교시예요. */
    bellRows: function (b) {
      var t = mins(b.start), rows = [{ from: b.arrive, to: b.start, label: '등교', kind: 'arrive' }], n = Math.max.apply(null, DAYS.map(function (d) { return +b.last[d]; }));
      for (var i = 1; i <= n; i++) {
        rows.push({ from: hhmm(t), to: hhmm(t + +b.len), label: i + '교시' }); t += +b.len;
        if (i === +b.after) { rows.push({ from: hhmm(t), to: hhmm(t + +b.lunch), label: '점심시간', kind: 'lunch' }); t += +b.lunch; } else t += +b.rest;
      }
      return rows;
    },
    /** 맞지 않는 곳을 쉬운 말로. 괜찮으면 '' */
    bellProblem: function (b) {
      if (!b || typeof b !== 'object') return '종 시간이 비어 있어요.';
      if (mins(b.arrive) < 0 || mins(b.start) < 0) return '등교와 1교시 시각을 적어 주세요.';
      if (mins(b.arrive) >= mins(b.start)) return '등교는 1교시보다 빨라야 해요.';
      if (!int(b.len, 20, 90)) return '수업은 20분에서 90분 사이로 적어 주세요.';
      if (!int(b.rest, 5, 40)) return '쉬는 시간은 5분에서 40분 사이로 적어 주세요.';
      if (!int(b.lunch, 20, 120)) return '점심은 20분에서 120분 사이로 적어 주세요.';
      if (!DAYS.every(function (d) { return b.last && int(b.last[d], 1, 8); })) return '요일마다 마지막 교시를 골라 주세요.';
      if (!int(b.after, 1, 7)) return '점심이 몇 교시 뒤인지 골라 주세요.';
      var n = Math.max.apply(null, DAYS.map(function (d) { return +b.last[d]; }));
      if (mins(b.start) + n * (+b.len + +b.rest) + +b.lunch >= 1440) return '수업이 밤 12시를 넘어요. 시각을 다시 봐 주세요.';
      return '';
    },
    /** 그 학교만의 그림 틀(pics 의 only 가 학교 이름과 같은 것). 없으면 '' */
    ownPic: function (kit, name) { return Object.keys(kit.pics).filter(function (k) { return kit.pics[k].only && kit.pics[k].only === name; })[0] || ''; },
    /** 이 학교가 고를 수 있는 그림 틀: 다른 학교만의 그림은 빼고, 그 학교만의 그림은 맨 앞에(대신하는 처음 틀은 빼요) */
    picsFor: function (kit, name) {
      var own = S.ownPic(kit, name), all = Object.keys(kit.pics).filter(function (k) { return !kit.pics[k].only && !(own && kit.pics[own].instead === k); });
      return own ? [own].concat(all) : all;
    },
    /** 저장된 설정 읽기: 틀린 칸은 버리고 맞는 칸만 남겨요. kit = { models, pics } */
    clean: function (set, kit) {
      if (!set || typeof set !== 'object' || set.v !== 1) return null;
      var out = { v: 1, model: has(kit.models, set.model) ? set.model : null, tpl: has(kit.pics, set.tpl) ? set.tpl : null, mark: null, neis: null, name: line(set.name, 14), place: null, bell: null, room: set.room === 'low' || set.room === 'high' ? set.room : null, rooms: S.roomNames(set.rooms), done: set.done === true, at: int(set.at, 0, 1e9) ? +set.at : 0 };
      var img = function (u) { return typeof u === 'string' && u.length < MARK_MAX && /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(u); };
      if (set.mark && img(set.mark.day) && img(set.mark.night)) out.mark = { day: set.mark.day, night: set.mark.night };
      var n = set.neis; if (n && /^[A-Z]\d{2}$/.test(n.atpt) && /^\d{7}$/.test(n.code) && line(n.name, 40)) out.neis = { atpt: n.atpt, code: n.code, name: line(n.name, 40) };
      if (out.neis) { // 학교만의 그림: 그 학교에서는 처음 틀 대신 저절로 나오고, 다른 학교에서는 쓰지 않아요
        var own = S.ownPic(kit, out.neis.name);
        if (own && (!out.tpl || out.tpl === kit.pics[own].instead)) out.tpl = own;
        else if (out.tpl && kit.pics[out.tpl].only && out.tpl !== own) out.tpl = null;
      }
      var p = set.place; if (p && typeof p.lat === 'number' && typeof p.lon === 'number' && p.lat > 32 && p.lat < 39.5 && p.lon > 123 && p.lon < 132.5 && line(p.gu, 20)) out.place = { sido: line(p.sido, 6), gu: line(p.gu, 20), lat: p.lat, lon: p.lon };
      if (set.bell && !S.bellProblem(set.bell.low) && !S.bellProblem(set.bell.high)) out.bell = clone({ low: set.bell.low, high: set.bell.high });
      return out;
    },
    /** 교실 이름 1~8개(12자까지, 겹치지 않게). 하나도 없으면 null */
    roomNames: function (a) {
      var out = []; (Array.isArray(a) ? a : []).forEach(function (r) { r = Array.from(line(String(r == null ? '' : r).replace(/[&~]/g, ' '), 40)).slice(0, 12).join('').trim(); if (r && out.indexOf(r) < 0 && out.length < 8) out.push(r); });
      return out.length ? out : null;
    },
    /** 고른 학교 → 학교 id(저장 칸이 학교마다 나뉘어요) */
    idOf: function (n) { return n ? 's' + n.atpt.toLowerCase() + n.code : ''; },
    /** 설정 → 주소 뒤에 붙일 글(학교·이름·건물·날씨 위치·종 시간·교실 이름). 마크 그림은 너무 커서 안 들어가요 */
    toLink: function (set, kit) {
      var s = S.clean(set, kit); if (!s || !s.neis) return '';
      var q = ['s=' + s.neis.atpt + s.neis.code], add = function (k, v) { if (v) q.push(k + '=' + encodeURIComponent(v)); };
      var bell = function (b) { return [b.arrive.replace(':', ''), b.start.replace(':', ''), b.len, b.rest, b.after, b.lunch, DAYS.map(function (d) { return b.last[d]; }).join('')].join('.'); };
      add('f', s.neis.name); if (s.name && s.name !== S.shortName(s.neis.name)) add('n', s.name);
      if (s.place) add('p', s.place.sido + '.' + s.place.gu); add('t', s.tpl);
      if (s.bell) { add('l', bell(s.bell.low)); add('h', bell(s.bell.high)); } add('c', s.room); if (s.rooms) add('r', s.rooms.join('~'));
      if (s.done) add('d', '1'); add('v', s.at ? s.at.toString(36) : '');
      return q.join('&');
    },
    /** 주소 뒤 글 → 설정(틀린 칸은 버려요). 학교를 모르면 null */
    fromLink: function (text, regions, kit) {
      var q; try { q = new URLSearchParams(String(text || '').replace(/^[#?]/, '')); } catch (e) { return null; }
      var m = /^([A-Z]\d{2})(\d{7})$/.exec(q.get('s') || ''); if (!m || !line(q.get('f'), 40)) return null;
      var bell = function (v) { var b = /^(\d\d)(\d\d)\.(\d\d)(\d\d)\.(\d+)\.(\d+)\.(\d)\.(\d+)\.(\d{5})$/.exec(v || ''); return b && { arrive: b[1] + ':' + b[2], start: b[3] + ':' + b[4], len: +b[5], rest: +b[6], after: +b[7], lunch: +b[8], last: { 1: +b[9][0], 2: +b[9][1], 3: +b[9][2], 4: +b[9][3], 5: +b[9][4] } }; };
      var p = (q.get('p') || '').split('.'), r = has(regions, p[0]) && regions[p[0]].filter(function (x) { return x[0] === p[1]; })[0], f = line(q.get('f'), 40);
      return S.clean({ v: 1, tpl: q.get('t'), neis: { atpt: m[1], code: m[2], name: f }, name: q.get('n') || S.shortName(f), place: r ? { sido: p[0], gu: r[0], lat: r[1], lon: r[2] } : null, bell: { low: bell(q.get('l')), high: bell(q.get('h')) },
        room: q.get('c'), rooms: (q.get('r') || '').split('~'), done: q.get('d') === '1', at: parseInt(q.get('v'), 36) || 0 }, kit);
    },
    /** 여러 학교가 같이 쓰는 집: 주소(#s=…)와 이 기기의 값을 합쳐 지금 학교의 설정을 정하고, 이 기기에 적어 둬요. 학교마다 칸이 따로예요 */
    current: function (card, regions, kit) {
      var L = root.localStorage, AT = 'jm.open', read = function (id) { try { return S.clean(JSON.parse(L.getItem(S.KEY(id))), kit); } catch (e) { return null; } };
      var link = S.fromLink(root.location.hash, regions, kit), id = ''; try { id = link ? S.idOf(link.neis) : L.getItem(AT) || ''; } catch (e) {}
      var set = S.merge(id ? read(id) : null, link);
      if (link && S.keep(set)) { try { root.history.replaceState(null, '', root.location.pathname + root.location.search); } catch (e) {} }
      return set;
    },
    keep: function (set) { try { root.localStorage.setItem(S.KEY(S.idOf(set.neis)), JSON.stringify(set)); root.localStorage.setItem('jm.open', S.idOf(set.neis)); return true; } catch (e) { return false; } },
    /** 이 기기에 있던 설정 + 주소로 온 설정. 주소가 더 새것일 때만 주소에 적힌 칸을 덮고, 선생님이 정한 나머지 칸(종 시간·마크)은 그대로 둬요 */
    merge: function (saved, link) {
      if (!link) return saved; if (!saved || !saved.neis || S.idOf(saved.neis) !== S.idOf(link.neis)) return link; if (link.at <= (saved.at || 0)) return saved;
      var o = clone(saved); ['tpl', 'neis', 'name', 'place', 'bell', 'room', 'rooms', 'at'].forEach(function (k) { if (link[k]) o[k] = clone(link[k]); }); o.done = !!(saved.done || link.done); return o;
    },
    /** 학교 카드 + 설정 → 상황판에 줄 카드(원본 카드는 그대로) */
    apply: function (card, set, kit) {
      var c = clone(card), s = S.clean(set, kit); if (!s) return c;
      if (s.model && s.model !== c.model) { delete c.specialClass; Object.assign(c, clone(kit.models[s.model])); }
      if (s.tpl) c.scene = clone(kit.pics[s.tpl]);
      if (s.mark && c.scene.markAt) c.scene.emblem = { rect: { x: c.scene.markAt[0] - 48, y: c.scene.markAt[1] - 48, w: 96, h: 96 }, tinted: s.mark.day, night: s.mark.night };
      if (s.name) { c.name = c.short = s.name; c.boardName = c.appShort = s.name + ' 상황판'; }
      if (c.open && s.neis) { c.id = S.idOf(s.neis); c.storagePrefix = 'jm.sch.' + c.id + ':'; c.name = s.neis.name; }
      if (c.specialClass && s.rooms) { c.specialClass.rooms = s.rooms.slice(); c.specialClass.name = s.rooms.join(' · '); }
      if (s.neis) { c.atpt = s.neis.atpt; c.code = s.neis.code; c.realNeis = true; } // 연습용 학교도 고른 학교의 급식·시간표·학사일정을 나이스에서 받아요
      if (s.place) { c.lat = s.place.lat; c.lon = s.place.lon; c.kma = { nx: null, ny: null }; c.place = (s.place.sido + ' ' + s.place.gu).trim(); c.airStation = s.place.gu.split(' ').pop(); }
      if (s.bell) ['low', 'high'].forEach(function (k) { c.bell.tables[k] = S.bellRows(s.bell[k]); c.bell.dayLast[k] = clone(s.bell[k].last); });
      if (s.room && c.model === 'class') { c.bell.room = c.bell.suggest = s.room; ['전체', '초등', '초저'].forEach(function (k) { c.bell.courseTable[k] = s.room; }); }
      if (s.bell && s.done) c.bell.checked = true; // 선생님이 처음 설정에서 확인했으니 상황판이 「시정표 확인하기」를 또 묻지 않아요
      return c;
    },
    searchUrl: function (name) { return 'https://open.neis.go.kr/hub/schoolInfo?Type=json&pIndex=1&pSize=5&SCHUL_NM=' + encodeURIComponent(line(name, 30)); },
    /** 나이스 답 → [{ atpt, code, name, kind, addr }] · 못 읽으면 null */
    schools: function (j) {
      if (j && j.RESULT && j.RESULT.CODE === 'INFO-200') return [];
      var row = j && Array.isArray(j.schoolInfo) && j.schoolInfo[1] && j.schoolInfo[1].row; if (!Array.isArray(row)) return null;
      return row.map(function (r) { return { atpt: String(r.ATPT_OFCDC_SC_CODE || ''), code: String(r.SD_SCHUL_CODE || ''), name: line(r.SCHUL_NM, 40), kind: line(r.SCHUL_KND_SC_NM, 20), addr: line(r.ORG_RDNMA, 80) }; })
        .filter(function (r) { return /^[A-Z]\d{2}$/.test(r.atpt) && /^\d{7}$/.test(r.code) && r.name; });
    },
    /** 이 갈래에 맞는 학교인가: 특수학교용 = 특수학교, 특수학급용 = 초등학교(중·고등은 아직) */
    fits: function (model, kind) { return model === 'school' ? /특수/.test(kind) : /초등/.test(kind); },
    /** 「지구별초등학교」 → 「지구별초」 */
    shortName: function (n) { return line(String(n).replace(/초등학교$/, '초').replace(/^(서울|부산|대구|인천|광주|대전|울산|세종)(?=..+초$)/, ''), 14); },
    /** 도로명 주소 → 시·군·구(regions.json). 하나로 못 정하면 null */
    placeOf: function (addr, regions) {
      var t = String(addr || '').split(/\s+/), LONG = { 경상남: '경남', 경상북: '경북', 전라남: '전남', 전라북: '전북', 충청남: '충남', 충청북: '충북' }, a = t[0] || '';
      var sido = Object.keys(LONG).filter(function (k) { return a.indexOf(k) === 0; }).map(function (k) { return LONG[k]; })[0] || a.slice(0, 2);
      if (sido === '세종') { t = [a, '세종시']; }
      var find = function (keys) { var out = []; keys.forEach(function (k) { regions[k].forEach(function (r) { if (r[0] === t[1] + ' ' + t[2] || r[0] === t[1]) out.push({ sido: k, gu: r[0], lat: r[1], lon: r[2] }); }); }); return out.length === 1 ? out[0] : null; };
      return (has(regions, sido) && find([sido])) || find(Object.keys(regions));
    }
  };
  root.JMSetup = S;
})(globalThis);
