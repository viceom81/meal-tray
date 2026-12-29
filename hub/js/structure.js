/*
 * structure.js — 「구조도 · 연결표」 순수 함수(화면·서버 없이 node 에서 시험): window.JMHubStructure
 * ------------------------------------------------------------------------------------------------
 * 새 점검을 하지 않아요. hub-health(health.js)가 이미 계산하는 값을 「칸」과 「선」의 상태로 옮기기만 해요.
 * 읽기만 해요(쓰기·반영 없음). 못 읽은 값은 'unknown'(확인 못 함).
 * 지금 실제로 있는 것만 그려요. 계획은 칸으로 만들지 않아요(units.json 에 status 가 live 가 아닌 줄은 health.js unitRows 가 건너뛰어요).
 * 'plan' 은 학교가 아직 하지 않은 일(처음 설정 저장 전 · 서버 연결 안 함)에만 써요.
 *
 * 상태 5가지(색 + 모양 + 글자를 함께 써요):  ok 정상 ✓ 동그라미 · warn 주의 ! 삼각형 · bad 고장 ✕ 네모(선은 가위표) · unknown 확인 못 함 ? 점선 동그라미 · plan 아직 안 함 … 옅은 점선
 * 심각도 순서: bad > warn > unknown > ok > plan
 *
 * ── 매핑표(어떤 점검 결과가 어떤 칸의 어떤 상태가 되는지) ─────────────────────────────────────
 * 학교 칸의 조각(part)                 입력(출처)                                         → 상태
 *  profile  설정 파일                  H.profileHealth(프로필 읽기·id·이름·학교급 규칙)    ok·warn(확인 필요 n가지, 참고만)→정상 / bad→고장 / 못 불러옴(net)→확인 못 함
 *  storage  저장칸(저장 접두어·메시지함 값) 프로필 storagePrefix · msgboxSchool, H.mixRisks(kind=storagePrefix|msgboxSchool 겹침)
 *                                      규칙(정문=비어 있음, 그 밖=jm.sch.<id>: / id)에 맞고 겹침 없음→정상 / 어긋나거나 겹침→고장 / 프로필 못 읽음→확인 못 함
 *  manifest 설치 앱(정문 제외)         H.manifestHealth(start_url·id 에 ?school=<id>), mixRisks(kind=manifest 겹침) → ok / bad / unknown
 *  server   서버 연결                  H.serverModes: own(전용)→정상 / shared(다른 학교와 같은 주소)→정상(글은 학교 값으로 나뉘어요) / mock(연습용, 서버에 안 보냄)→정상 / none→아직 안 함(연결 안 함) / unknown→확인 못 함
 *                                      mixRisks(kind=borrow: 정문 서버 주소를 빌려 씀)→고장.  ※ 서버가 붐비는지는 서버 칸에서 한 번만 세요
 *  features 정문 전용 기능이 꺼져 있음(정문 제외) mixRisks(kind=features) → bad, 없으면 ok, 프로필 못 읽으면 unknown
 *  hash     정문 파일(정문만)          H.compareHashes: 승인값과 다름→고장 / 승인 기록 없음(approved.json 에 그 파일이 없음)→주의 / 지금 값·승인 파일을 못 읽음→확인 못 함 / 모두 같음→정상
 *  link:<창고>  학교×창고 선           아래 「연결」 규칙으로 연결됨/연결 안 함/확인 못 함을 정하고, 연결됐으면 그 창고 칸의 상태를 그대로 물려받아요(창고마다 따로)
 * 학교 칸 전체 상태 = 학교 자기 조각(link 제외) 중 가장 나쁜 것. 창고가 고장 나면 그 창고 칸과 그 학교의 해당 선·칸만 빨갛고, 학교 칸 자체와 다른 창고·학교는 그대로예요(문제를 한 곳에서 한 번만 셈). 서버 공유 주의도 서버 칸에서만 셈
 *
 * 창고 칸(unit)  입력: hub/data/units.json + health.json 의 units + 폴더 용량(H.capacity)
 *  site  사이트 응답     snap.units[].siteOk: true→정상 / false→고장(읽는 길이 막힘 — 목록 화면은 「주의」, 구조도는 막힌 선이라 고장으로 올려요) / null→확인 못 함 / 주소 없음→조각 없음
 *  cap   용량(paths 있는 창고) H.capacity().folders 중 같은 경로: 경고선 넘음→주의 / 한도 넘음→고장 / 크기를 못 읽음→확인 못 함 / 아니면 정상
 *  칸 상태 = 위 조각 중 가장 나쁜 것.
 *  점검 자료(health.json)가 staleDays 보다 오래됐으면, 점검 자료에서 온 조각은 「마지막 성공 내용 표시 중」이라 정상을 주의로 한 칸 올려요.
 *  점검 자료가 아예 없으면 점검 자료에서 오는 조각은 확인 못 함.
 * 그 밖의 칸
 *  rule  학교 구분 규칙 시험   H.testState(snap,'school')(pass→정상 / fail→고장 / 결과 없음→확인 못 함)
 *  repo  게시 파일 용량        H.capacity(snap,cfg).status
 *  server(서버 칸)            통합 관리 목록은 SCHOOL_MAX(40)곳까지. 같이 쓰는 학교가 SCHOOL_WARN(32)곳부터→주의, 40곳부터→고장, 그 아래→정상 / borrow→고장
 *  lab   지구별 LAB(새 기능 보내기)  공동 창고 판을 읽었으면 정상 / 못 읽었으면 확인 못 함 / 창고가 목록에 없으면 칸을 안 그려요
 *
 * 학교 집(공동 창고를 쓰는 학교, ctx.houses = data/houses.json ← tools/store/schools.mjs)
 *  home  학교 집 주소     snap.houses[].siteOk: true→정상 / false→고장 / null→확인 못 함
 *  ring  쓰는 판          snap.store 를 읽었으면 정상(글자로 판 날짜) / 못 읽었으면 확인 못 함
 *  profile·storage·server·features 는 지금 자리 학교와 같은 뜻이고, 다른 모든 학교와 겹치는지도 함께 봐요
 * 주소로 연결한 학교(ctx.links ← app.js 의 학교 목록. 「학교 더하기」나 처음 설정 저장으로 저절로 늘어요)
 *  setup 처음 설정        저장 소식이 왔으면 정상 / 아직이면 아직 안 함(학교 전체 상태에는 안 올려요)
 *  neis  학교 확인        날씨 위치를 못 정했거나 나이스에서 못 찾은 학교→주의 / 아니면 정상
 *  home  은 갈래마다 같이 쓰는 집(anyclass·anyschool)의 응답, ring·server 는 위와 같은 뜻
 * 갈래(model.groups): 학교는 실제로 열리는 페이지에 따라 own(깃허브 페이지) · school(특수학교 페이지) · class(특수학급 페이지) 셋으로 묶어요. pages 는 어느 학교들이 한 페이지를 같이 쓰는지 적은 글이에요. 구조도의 선은 갈래마다 하나라 학교가 늘어도 선이 늘지 않아요
 * 창고 칸 store 의 ver 조각과 lab 칸: snap.store(창고 version.json)를 읽었으면 정상 / 못 읽었으면 확인 못 함
 *
 * ── 연결(학교→창고) 규칙 ──────────────────────────────────────────────────────────────
 *  1) 학교 프로필에 packs: ["alab", ...] 가 있으면 그 목록이 곧 연결(창고 id).  ← 앞으로 권장하는 방식
 *  2) 없으면 units.json 창고의 linkedBy 규칙을 프로필 값에 대 봐요:
 *       { "profile": "servers.galleryBase", "sameAs": "site" }       프로필 값이 창고 사이트 주소와 같으면 연결
 *       { "profile": "trayPhotos.base", "startsWith": ["photos"] }   값이 이 글자로 시작하면 연결
 *     규칙이 가리키는 프로필 칸이 하나라도 값이 있는데(빈 글자 포함) 맞는 게 없으면 「연결 안 함」, 가리키는 칸이 프로필에 아예 없으면 「확인 못 함」.
 *       { ..., "ifMissing": "linked", "feature": "tray" }            칸이 아예 없으면 공용 기본값을 쓰는 것이라 「연결」(feature 가 false 로 꺼져 있으면 「연결 안 함」)
 *       { ..., "ifMissing": "none" }                                칸이 아예 없으면 「연결 안 함」
 *  3) packs 도 linkedBy 도 없는 창고 → 모든 학교에서 「확인 못 함」.
 * 시험: node hub/test/structure.test.mjs
 */
(function (root, factory) {
  var api = factory(root.JMHubHealth || (typeof require === 'function' ? require('./health.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.JMHubStructure = api;
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';
  var ORD = { bad: 4, warn: 3, unknown: 2, ok: 1, plan: 0 };
  var LABEL = { ok: '정상', warn: '주의', bad: '고장', unknown: '확인 못 함', plan: '아직 안 함' };
  var GLYPH = { ok: '✓', warn: '!', bad: '✕', unknown: '?', plan: '…' };
  var PART_LABEL = { profile: '설정 파일', storage: '저장칸', manifest: '설치 앱', server: '서버 연결', features: '정문 전용 기능', hash: '정문 파일', home: '학교 집', ring: '쓰는 판', setup: '처음 설정', neis: '학교 확인' };
  var SCHOOL_MAX = 40, SCHOOL_WARN = 32; // 통합 관리 서버(Code.gs hubIds_)가 한 번에 보여 주는 학교 수. 여기에 가까워지면 미리 알려요
  var GROUPS = [{ id: 'own', name: '깃허브 페이지' }, { id: 'school', name: '특수학교 페이지' }, { id: 'class', name: '특수학급 페이지' }];
  function str(v) { return v == null ? '' : String(v); }
  function worst(list) { var w = null; (list || []).forEach(function (s) { if (!s || s === 'none') return; if (w == null || ORD[s] > ORD[w]) w = s; }); return w || 'unknown'; }
  function worstKnown(list) { var l = (list || []).filter(function (s) { return s && s !== 'plan'; }); return l.length ? worst(l) : 'plan'; }
  function bump(st) { return st === 'ok' ? 'warn' : st; } // 옛 점검 자료: 정상 → 주의
  function getPath(o, p) { var cur = o, a = str(p).split('.'); for (var i = 0; i < a.length; i++) { if (cur == null || typeof cur !== 'object') return undefined; cur = cur[a[i]]; } return cur; }
  function normUrl(u) { return str(u).trim().replace(/\/+$/, '').toLowerCase(); }

  /** 학교 프로필 p 와 창고 u(units.json 한 줄) → { link:'linked'|'none'|'unknown', via } */
  function linkOf(p, u) {
    if (!p) return { link: 'unknown', via: '' };
    if (Array.isArray(p.packs)) return { link: p.packs.indexOf(u.id) >= 0 ? 'linked' : 'none', via: 'packs' };
    var rules = Array.isArray(u.linkedBy) ? u.linkedBy : [];
    if (!rules.length) return { link: 'unknown', via: '' };
    var seen = false, via = '';
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i] || {}, v = getPath(p, r.profile);
      if (v === undefined || v === null) {
        // 칸이 없으면 기본값을 쓰는 창고(예: trayPhotos 가 없으면 공용 photos/ 를 씀): ifMissing "linked" — feature 가 꺼져 있으면 「연결 안 함」
        if (r.ifMissing === 'none') { seen = true; continue; }
        if (r.ifMissing === 'linked') {
          var fo = r.feature && p.features && typeof p.features === 'object' && Object.prototype.hasOwnProperty.call(p.features, r.feature) ? p.features[r.feature] : null;
          if (fo === false) { seen = true; continue; }
          return { link: 'linked', via: r.profile + ' 없음 → 공용 기본값' };
        }
        continue;
      }
      seen = true;
      if (r.sameAs === 'site' && str(v) && normUrl(v) === normUrl(u.site)) return { link: 'linked', via: r.profile };
      if (Array.isArray(r.startsWith) && str(v) && r.startsWith.some(function (x) { return str(v).indexOf(x) === 0; })) return { link: 'linked', via: r.profile };
    }
    return { link: seen ? 'none' : 'unknown', via: '' };
  }

  /** 날짜(한국시간) 12월 25일 15:28 */
  function when(iso) { var t = Date.parse(iso || ''); if (!isFinite(t)) return '날짜 모름'; var d = new Date(t + 9 * 3600000), m = d.getUTCMinutes(); return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일 ' + d.getUTCHours() + ':' + (m < 10 ? '0' : '') + m; }
  function storeText(st) { return '시범 판 ' + when(st.nextAt) + (st.next === st.now ? ' (모두 쓰는 판과 같아요)' : ' · 모두 쓰는 판 ' + when(st.nowAt)); }
  function waitText(st) { return st.waiting == null ? '' : st.waiting ? '시범에 아직 안 보낸 변경이 ' + st.waiting + '번 있어요' : '새 변경을 모두 시범에 보냈어요'; }

  var SRV_ST = { own: 'ok', shared: 'ok', mock: 'ok', none: 'plan' };
  function srvText(sv) { return sv.mode === 'shared' ? '다른 ' + sv.with.length + '곳과 같은 서버를 써요(글은 학교마다 나뉘어요)' : sv.mode === 'own' ? '전용 서버' : sv.mode === 'mock' ? '연습용이라 글이 서버로 가지 않아요' : sv.mode === 'none' ? '메시지 서버를 연결하지 않았어요' : ''; }
  /** 주소로 연결한 학교의 설정: 같은 갈래 시범학교 카드가 바탕이고(docs/new-school.md) 서버만 진짜 메시지 서버예요 */
  function linkProfile(x, houses, url) {
    var lane = x.lane === 'school' ? 'school' : 'class', b = houses.filter(function (h) { return h.model === lane && h.p; })[0], p = {}, k;
    if (b) for (k in b.p) p[k] = b.p[k];
    p.id = x.id; p.name = x.name; p.short = x.short; p.model = lane; p.storagePrefix = 'jm.sch.' + x.id + ':';
    p.servers = { msgApiUrl: url || '', galleryBase: b && b.p.servers ? b.p.servers.galleryBase : undefined };
    return p;
  }

  var MIXK = { prefix: '저장칸 이름표', msgbox: '메시지함 학교 값', manifest: '설치 앱 설정' };
  function mixText(r, id) {
    var others = (r.ids || []).filter(function (x) { return x !== id; }).join('·');
    if (r.kind === 'borrow') return '정문의 서버 주소를 같이 써서 정문 자료와 섞일 수 있어요';
    return (MIXK[r.kind] || '설정') + '이(가) ' + others + '와(과) 같아서 두 학교 기록이 섞일 수 있어요';
  }
  function snapState(snap, cfg, now) {
    if (!snap) return { has: false, stale: false, age: null };
    var age = H.ageDays(snap.generatedAt, now), lim = (cfg && cfg.staleDays) || 10;
    return { has: true, stale: age != null && age > lim, age: age };
  }

  /**
   * ctx = { entries, defaultId, snap, approved, live, cfg, manifests, sharedUrl, unitsDoc, unitLive:{창고 id: 사이트 응답 true|false}, effFn, jmIds, now, net:{approved:bool} }
   * → { schools, units, servers, lab, rule, repo, counts, problems, linkCount }
   */
  function build(ctx) {
    var entries = ctx.entries || [], def = ctx.defaultId || 'jeongmun', snap = ctx.snap, cfg = ctx.cfg, now = ctx.now;
    var ss = snapState(snap, cfg, now);
    var cl = H.buildChecklist({ entries: entries, defaultId: def, snap: snap, approved: ctx.approved, live: ctx.live, cfg: cfg, manifests: ctx.manifests, sharedUrl: ctx.sharedUrl, effFn: ctx.effFn, jmIds: ctx.jmIds, now: now });
    var houses = ctx.houses || [], hEntries = houses.map(function (h) { return { id: h.id, name: h.name, short: h.short, p: h.p, err: '' }; }), moved = houses.map(function (h) { return h.moves; }).filter(Boolean);
    var links = (ctx.links || []).filter(function (x) { return x && x.id && moved.indexOf(x.id) < 0; }); // 자기 집으로 옮긴 학교는 학교 집 칸에서만 세요
    var lEntries = links.map(function (x) { return { id: x.id, name: x.name, short: x.short, p: linkProfile(x, houses, ctx.sharedUrl), err: '' }; }), all = entries.concat(hEntries, lEntries);
    var store = (snap && snap.store) || null, modes = H.serverModes(all, def, ctx.sharedUrl);
    all.forEach(function (e) { if (e.p && e.p.servers && e.p.servers.msgApiUrl === 'mock') modes[e.id] = { mode: 'mock', with: [], tail: '' }; }); // 연습용 학교는 서버에 안 보내요
    var cap = H.capacity(snap, cfg), urows = H.unitRows(ctx.unitsDoc, snap, ctx.unitLive);
    var unitDefs = {}; ((ctx.unitsDoc && ctx.unitsDoc.units) || []).forEach(function (u) { if (u && u.id) unitDefs[u.id] = u; });

    /* ── 창고 ── */
    var units = urows.map(function (ur) {
      var def_ = unitDefs[ur.id] || {}, parts = [], stNote = '';
      if (def_.site) {
        var s = ur.siteState === 'ok' ? 'ok' : ur.siteState === 'fail' ? 'bad' : 'unknown';
        if (s === 'ok' && ss.stale) { s = bump(s); stNote = '점검 자료가 ' + ss.age + '일 지나 마지막 성공 내용을 보여 줘요'; }
        parts.push({ key: 'site', label: '사이트 응답', state: s, note: stNote });
      }
      var paths = def_.paths || [];
      if (paths.length) {
        var lv = paths.map(function (p) { var f = cap.folders.filter(function (x) { return x.path === p; })[0]; return f ? f.level : null; }).filter(Boolean);
        var cs = lv.length ? worst(lv) : (ur.size != null ? 'ok' : 'unknown');
        if (cs === 'ok' && ss.stale) cs = bump(cs);
        parts.push({ key: 'cap', label: def_.pathsName ? def_.pathsName + ' 용량' : '용량', state: cs, note: cs === 'ok' || cs === 'unknown' ? '' : '경고선·한도는 health-config.json' });
      }
      if (def_.program) parts.push({ key: 'ver', label: '프로그램 판', state: store ? (ss.stale ? 'warn' : 'ok') : 'unknown', note: store ? storeText(store) : '' });
      var st = parts.length ? worst(parts.map(function (p) { return p.state; })) : 'unknown';
      return { kind: 'unit', id: ur.id, name: ur.name, short: ur.name, repo: ur.repo, site: ur.site, program: !!def_.program, what: str(def_.what), about: str(def_.about), size: ur.size, sizeNote: ur.sizeNote, note: ur.note, parts: parts, state: st, readers: [] };
    });
    var unitById = {}; units.forEach(function (u) { unitById[u.id] = u; });

    function linksOf(id, p) { // 학교×창고 선
      var links = {};
      units.forEach(function (u) {
        var lk = linkOf(p, unitDefs[u.id] || { id: u.id }), st = lk.link === 'linked' ? u.state : lk.link === 'unknown' ? 'unknown' : null;
        links[u.id] = { link: lk.link, via: lk.via, state: st };
        if (lk.link === 'linked') u.readers.push(id);
      });
      return links;
    }
    function count(links, k) { return Object.keys(links).filter(function (x) { return links[x].link === k; }).length; }

    /* ── 학교 ── */
    var risks = cl.mix, rk = function (id, kinds) { return risks.filter(function (r) { return kinds.indexOf(r.kind) >= 0 && (r.ids || []).indexOf(id) >= 0; }); };
    var rows = H.schoolRows(entries, def, cl, snap), rowById = {}; rows.forEach(function (r) { rowById[r.id] = r; });
    var hash = cl.hash;
    var schools = entries.map(function (e) {
      var id = e.id, p = e.p, r = rowById[id], ph = cl.profiles[id], isDef = id === def, parts = [];
      function add(key, state, now_, extra) { var o = { key: key, label: PART_LABEL[key], state: state, now: now_ || '' }; if (extra) for (var k in extra) o[k] = extra[k]; parts.push(o); return o; }
      // 설정 파일
      add('profile', ph.status === 'bad' ? 'bad' : ph.status === 'unknown' ? 'unknown' : 'ok', (ph.problems || []).concat(ph.notes || []).join(' · '));
      // 저장칸
      if (!p) add('storage', 'unknown', '프로필을 읽지 못해 알 수 없어요');
      else {
        var sp = str(p.storagePrefix), ms = str(p.msgboxSchool), bad = [];
        if (isDef) { if (sp) bad.push('저장칸 이름표가 비어 있어야 해요'); if (ms) bad.push('메시지함 학교 값이 비어 있어야 해요'); }
        else { if (sp !== 'jm.sch.' + id + ':') bad.push('저장칸 이름표가 jm.sch.' + id + ': 이 아니에요'); if (ms !== id) bad.push('메시지함 학교 값이 학교 id 와 달라요'); }
        rk(id, ['prefix', 'msgbox']).forEach(function (x) { bad.push(mixText(x, id)); });
        add('storage', bad.length ? 'bad' : 'ok', bad.join(' · ') || '저장 이름표 ' + (sp || '(정문은 비움)'));
      }
      // 설치 앱 / 정문 파일
      if (!isDef) {
        var mh = H.manifestHealth(id, (ctx.manifests || {})[id]), md = rk(id, ['manifest']);
        add('manifest', !p ? 'unknown' : md.length ? 'bad' : mh.status === 'ok' ? 'ok' : mh.status === 'bad' ? 'bad' : 'unknown', md.length ? mixText(md[0], id) : mh.text);
      } else {
        var changed = hash.rows.filter(function (x) { return x.state === 'changed'; }), noApp = hash.rows.filter(function (x) { return !x.approved; }), noCur = hash.rows.filter(function (x) { return x.approved && !(x.live || x.snap); });
        var netOff = ctx.net && ctx.net.approved === false;
        var hs = !hash.rows.length ? 'unknown' : changed.length ? 'bad' : (netOff ? 'unknown' : noApp.length ? 'warn' : noCur.length ? 'unknown' : 'ok');
        add('hash', hs, changed.length ? changed.length + '개 파일이 승인값과 달라요: ' + changed.slice(0, 3).map(function (x) { return x.path; }).join(', ') : hs === 'warn' ? '승인 기록이 없는 파일 ' + noApp.length + '개' : hs === 'unknown' ? '승인 파일이나 지금 값을 읽지 못했어요' : hash.same + '/' + hash.rows.length + '개 같음');
      }
      // 서버 연결
      var sv = modes[id] || { mode: 'unknown', with: [], tail: '' }, bw = rk(id, ['borrow']);
      var svState = bw.length ? 'bad' : SRV_ST[sv.mode] || 'unknown';
      add('server', svState, bw.length ? mixText(bw[0], id) : srvText(sv) || '프로필을 읽지 못했어요', { mode: sv.mode, tail: sv.tail, with: sv.with });
      // 정문 전용 기능(정문 제외)
      if (!isDef) { var fr = rk(id, ['features']); add('features', !p ? 'unknown' : fr.length ? 'bad' : 'ok', fr.length ? '정문에서만 쓰는 기능이 켜져 있어요' : '정문 전용 기능은 꺼져 있어요'); }

      var links = linksOf(id, p);
      var roll = parts.filter(function (x) { return x.rollup !== false; }).map(function (x) { return x.state; });
      var state = worstKnown(roll);
      if (state === 'plan') state = 'ok';
      var nm = (p && p.name) || e.name || id, shortNm = (p && p.short) || e.short || id;
      return { kind: 'school', group: 'own', id: id, name: nm, short: shortNm, isDefault: isDef, state: state, parts: parts, links: links, lastCommit: r ? r.lastCommit : null, search: (nm + ' ' + shortNm + ' ' + id).toLowerCase(),
        linkedCount: count(links, 'linked'), unkLinks: count(links, 'unknown'),
        mix: risks.filter(function (x) { return (x.ids || []).indexOf(id) >= 0 && x.kind !== 'features'; }).map(function (x) { return mixText(x, id); }) };
    });

    /* ── 학교 집(공동 창고를 쓰는 학교) ── */
    var siteOf = {}; ((snap && snap.houses) || []).forEach(function (x) { siteOf[x.id] = x; });
    var hRisks = houses.length ? H.mixRisks(entries.filter(function (e) { return e.id === def; }).concat(hEntries), def, ctx.effFn, ctx.jmIds) : [];
    houses.forEach(function (h) {
      var id = h.id, p = h.p || null, parts = [], si = siteOf[id], mix = [];
      function add(key, state, now_, extra) { var o = { key: key, label: PART_LABEL[key], state: state, now: now_ || '' }; if (extra) for (var k in extra) o[k] = extra[k]; parts.push(o); }
      function risk(k) { return hRisks.filter(function (r) { return r.kind === k && r.ids.indexOf(id) >= 0; })[0]; }
      var hst = !si || si.siteOk == null ? 'unknown' : si.siteOk ? (ss.stale ? 'warn' : 'ok') : 'bad';
      add('home', hst, hst === 'bad' ? '학교 집 주소가 열리지 않아요. 아직 안 올렸을 수 있어요.' : hst === 'unknown' ? '학교 집이 열리는지 아직 확인하지 못했어요' : hst === 'warn' ? '점검 자료가 ' + ss.age + '일 지나 마지막 결과를 보여 줘요' : '학교 집이 잘 열려요');
      add('ring', store ? 'ok' : 'unknown', !store ? '공동 창고의 판을 읽지 못했어요' : h.ring === 'next' ? '새 기능을 먼저 보는 시범 판이에요(' + when(store.nextAt) + ')' : '모두 쓰는 판이에요(' + when(store.nowAt) + ')');
      var lack = !p ? ['설정 카드'] : ['id', 'name', 'short', 'boardName', 'level', 'features'].filter(function (k) { return !p[k]; });
      add('profile', lack.length ? 'bad' : 'ok', lack.length ? '설정 카드에 빠진 것이 있어요: ' + lack.join(', ') : '설정 카드가 잘 채워져 있어요');
      var sp = p ? str(p.storagePrefix) : '', twin = all.filter(function (e) { return e.id !== id && e.p && str(e.p.storagePrefix) === sp; }).map(function (e) { return e.id; });
      if (all.filter(function (e) { return e.id === id; }).length > 1) mix.push('같은 학교 id 가 두 번 있어요');
      else if (twin.length) mix.push('저장칸 이름표가 ' + twin.join('·') + '와(과) 같아서 두 학교 기록이 섞일 수 있어요');
      var spOk = sp === 'jm.sch.' + id + ':';
      add('storage', mix.length || !spOk ? 'bad' : 'ok', mix[0] || (spOk ? '저장 이름표 ' + sp : '저장칸 이름표가 jm.sch.' + id + ': 이 아니에요'));
      var sv = modes[id] || { mode: 'unknown', with: [], tail: '' }, bw = risk('borrow'), bt = bw ? mixText(bw, id) : ''; if (bw) mix.push(bt);
      add('server', bw ? 'bad' : SRV_ST[sv.mode] || 'unknown', bt || srvText(sv) || '확인하지 못했어요', { mode: sv.mode, tail: sv.tail, with: sv.with });
      add('features', risk('features') ? 'bad' : 'ok', risk('features') ? '정문에서만 쓰는 기능이 켜져 있어요' : '정문 전용 기능은 꺼져 있어요');
      var links = linksOf(id, p), state = worstKnown(parts.filter(function (x) { return x.rollup !== false; }).map(function (x) { return x.state; }));
      schools.push({ kind: 'school', house: true, group: h.model === 'school' ? 'school' : 'class', practice: !!h.practice, id: id, name: h.name, short: h.short, url: h.url, tagline: h.modelLabel + (h.practice ? ' · 연습용' : ''), isDefault: false, state: state, parts: parts, links: links, lastCommit: null, search: (h.name + ' ' + h.short + ' ' + id).toLowerCase(), linkedCount: count(links, 'linked'), unkLinks: count(links, 'unknown'), mix: mix });
    });

    /* ── 주소로 연결한 학교(「학교 더하기」·처음 설정 저장) ── */
    links.forEach(function (x, i) {
      var id = x.id, lane = x.lane === 'school' ? 'school' : 'class', p = lEntries[i].p, parts = [], si = siteOf[lane === 'school' ? 'anyschool' : 'anyclass'];
      function add(key, state, now_, extra) { var o = { key: key, label: PART_LABEL[key], state: state, now: now_ }; if (extra) for (var k in extra) o[k] = extra[k]; parts.push(o); }
      add('setup', x.reported ? 'ok' : 'plan', x.reported ? '그 학교 선생님이 처음 설정을 저장했어요' + (x.at ? '(' + when(new Date(x.at).toISOString()) + ')' : '') : '아직 처음 설정을 저장했다는 소식이 없어요. 그 학교 선생님이 저장하면 저절로 바뀌어요');
      add('neis', x.checked === 'bad' || !x.place ? 'warn' : 'ok', x.checked === 'bad' ? '나이스에서 찾지 못한 학교예요. 모르는 학교면 「학교」 화면에서 목록에서 빼 주세요' : !x.place ? '날씨 위치가 정해지지 않았어요' : x.checked === 'wait' ? '나이스에 있는 학교인지 확인하고 있어요' : '학교 번호와 날씨 위치(' + x.place + ')가 정해져 있어요');
      var hst = !si || si.siteOk == null ? 'unknown' : si.siteOk ? (ss.stale ? 'warn' : 'ok') : 'bad';
      add('home', hst, hst === 'bad' ? '같이 쓰는 학교 집이 열리지 않아요. 이 갈래의 학교가 모두 안 열려요' : hst === 'unknown' ? '학교 집이 열리는지 아직 확인하지 못했어요' : hst === 'warn' ? '점검 자료가 ' + ss.age + '일 지나 마지막 결과를 보여 줘요' : '같은 갈래 학교들과 같이 쓰는 집이 잘 열려요');
      add('ring', store ? 'ok' : 'unknown', store ? '「모두에게 보내기」로 보낸 판을 써요' : '공동 창고의 판을 읽지 못했어요');
      add('storage', 'ok', '저장칸이 학교 번호로 나뉘어 있어요');
      var sv = modes[id] || { mode: 'unknown', with: [], tail: '' };
      add('server', SRV_ST[sv.mode] || 'unknown', srvText(sv) || '확인하지 못했어요', { mode: sv.mode, tail: sv.tail, with: sv.with });
      var lk = linksOf(id, p), state = worstKnown(parts.map(function (y) { return y.state; }));
      schools.push({ kind: 'school', linked: true, group: lane, waiting: !x.reported, id: id, name: x.name, short: x.short || x.name, url: x.url, tagline: lane === 'school' ? '특수학교용' : '특수학급용', isDefault: false, state: state, parts: parts, links: lk, lastCommit: null, search: (x.name + ' ' + (x.short || '') + ' ' + id).toLowerCase(), linkedCount: count(lk, 'linked'), unkLinks: count(lk, 'unknown'), mix: [] });
    });

    units.forEach(function (u) { u.practice = schools.filter(function (s) { return s.practice && u.readers.indexOf(s.id) >= 0; }).length; u.real = u.readers.length - u.practice; });
    /* ── 갈래 ── */
    var groups = GROUPS.map(function (d) {
      var ms = schools.filter(function (s) { return s.group === d.id; }), lk = {};
      units.forEach(function (u) { var on = ms.filter(function (s) { return s.links[u.id].link === 'linked'; }); if (on.length) lk[u.id] = { n: on.length, state: u.state }; });
      return { id: d.id, name: d.name, members: ms.map(function (s) { return s.id; }), real: ms.filter(function (s) { return !s.practice; }).length, practice: ms.filter(function (s) { return s.practice; }).length, pages: pagesText(ms), links: lk };
    }).filter(function (x) { return x.members.length; });

    /* ── 서버 칸(같은 주소를 쓰는 학교끼리 묶음) ── */
    var gm = {}, order = [];
    schools.forEach(function (s) {
      var sv = s.parts.filter(function (x) { return x.key === 'server'; })[0];
      if (!sv || (sv.mode !== 'own' && sv.mode !== 'shared')) return;
      var key = sv.tail + '|' + (sv.mode === 'own' ? s.id : '');
      if (!gm[key]) { gm[key] = { kind: 'server', id: 'srv' + order.length, tail: sv.tail, members: [], states: [] }; order.push(key); }
      gm[key].members.push(s.id); gm[key].states.push(sv.state);
    });
    var servers = order.map(function (k) {
      var g = gm[k], shared = g.members.length > 1;
      g.shared = shared; g.max = SCHOOL_MAX; g.state = worst(g.states.concat([g.members.length >= SCHOOL_MAX ? 'bad' : g.members.length >= SCHOOL_WARN ? 'warn' : 'ok']));
      g.name = shared ? '메시지 서버' : '전용 서버'; g.short = shared ? '메시지 서버' : '서버 ' + g.tail; delete g.states;
      return g;
    });

    /* ── 그 밖의 칸 ── */
    var ts = H.testState(snap, 'school'), ruleSt = ts.status === 'ok' ? (ss.stale ? 'warn' : 'ok') : ts.status === 'bad' ? 'bad' : 'unknown';
    var rule = { kind: 'rule', id: 'rule', name: '학교 구분 규칙 시험', short: '구분 규칙', state: ruleSt, now: ts.text + (ss.stale ? ' (' + ss.age + '일 전 결과 — 마지막 성공 내용)' : '') };
    var capSt = cap.known ? (cap.status === 'ok' && ss.stale ? 'warn' : cap.status) : 'unknown';
    var repo = { kind: 'repo', id: 'repo', name: '상황판 저장소 용량', short: '저장소 용량', state: capSt, cap: cap };
    var hasStore = units.some(function (u) { return u.program; });
    var lab = { kind: 'lab', id: 'lab', name: '지구별 LAB 새 기능 보내기', short: '새 기능 보내기', state: !hasStore ? 'plan' : store ? 'ok' : 'unknown', now: store ? storeText(store) : '', wait: store ? waitText(store) : '' };

    /* ── 요약 ── */
    var counts = { bad: 0, warn: 0, ok: 0, unknown: 0, plan: 0 }, problems = [];
    function cnt(n) { counts[n.state]++; if (n.state === 'bad' || n.state === 'warn') problems.push({ kind: n.kind, id: n.id, state: n.state, name: n.name }); }
    schools.concat(units, servers, [rule, repo], hasStore ? [lab] : []).forEach(cnt);
    problems.sort(function (a, b) { return ORD[b.state] - ORD[a.state]; });
    var linkCount = { linked: 0, none: 0, unknown: 0 }; schools.forEach(function (s) { Object.keys(s.links).forEach(function (k) { linkCount[s.links[k].link]++; }); });
    return { schools: schools, groups: groups, units: units, servers: servers, lab: lab, rule: rule, repo: repo, counts: counts, problems: problems, mixCount: cl.mix.length + schools.reduce(function (a, s) { return a + (s.house ? s.mix.length : 0); }, 0), linkCount: linkCount, checklist: cl, snapInfo: ss };
  }

  /** 어느 학교들이 실제로 한 페이지를 같이 쓰나. 지금 자리 학교는 상황판 한 페이지, 주소로 연결한 학교는 갈래마다 한 페이지, 자기 집이 있는 학교는 따로예요 */
  function pagesText(ms) {
    var nm = function (l) { return l.length > 4 ? l.length + '곳' : l.map(function (s) { return s.short; }).join('·'); }, one = ms.filter(function (s) { return !s.house; }), alone = ms.filter(function (s) { return s.house && !s.practice; }), t = [];
    if (one.length > 1) t.push('한 페이지를 같이 써요: ' + nm(one)); else if (one.length) t.push('한 곳만 써요: ' + nm(one));
    if (alone.length) t.push('자기 페이지가 따로 있어요: ' + nm(alone));
    if (ms.some(function (s) { return s.practice; })) t.push(t.length ? '연습용은 페이지가 따로예요' : '연습용만 있어요');
    return t.join(' · ');
  }
  /** 학교 수: 진짜 학교와 연습용을 섞어 세지 않아요 */
  function countText(real, practice) { return practice ? (real ? real + '곳 · ' : '') + '연습용 ' + practice + '곳' : real + '곳'; }

  /** 정렬: 나쁜 순(고장 → 주의 → 확인 못 함 → 정상) 뒤에 이름순 */
  function sortNodes(list) { return list.slice().sort(function (a, b) { return (ORD[b.state] - ORD[a.state]) || String(a.name).localeCompare(String(b.name), 'ko'); }); }
  /** 필터: opt = { state:'all'|'bad'|'warn'|'unknown'|'ok'|'plan', q:'' } — 글자 검색은 이름·약칭·id */
  function filterNodes(list, opt) {
    var q = str(opt && opt.q).trim().toLowerCase(), st = (opt && opt.state) || 'all';
    return list.filter(function (n) { if (st !== 'all' && n.state !== st) return false; if (!q) return true; return (n.search || (str(n.name) + ' ' + str(n.short) + ' ' + str(n.id)).toLowerCase()).indexOf(q) >= 0; });
  }
  /** 「고장 1 · 주의 2 · 정상 N」 (0 인 확인 못 함·아직 안 함은 생략) */
  function summaryText(c) {
    var s = '고장 ' + c.bad + ' · 주의 ' + c.warn + ' · 정상 ' + c.ok;
    if (c.unknown) s += ' · 확인 못 함 ' + c.unknown;
    if (c.plan) s += ' · 아직 안 함 ' + c.plan;
    return s;
  }

  /* ───── 쉬운 말 설명: { title, state, meaning, now, todo } ───── */
  var TODO_UNK = '인터넷을 확인하고 위쪽 「다시 확인」을 눌러 보세요. 그래도 같으면 Claude 에게 알려 주세요.';
  var PART_TXT = {
    profile: { meaning: '학교 설정 파일(이름·학교급·저장 이름표)이 제대로 읽히고, 정한 규칙에 맞는지 봐요.', bad: 'Claude 에게 「이 학교 설정 파일 점검」을 맡겨 주세요. 고치기 전에는 이 학교 화면이 어긋날 수 있어요.' },
    storage: { meaning: '이 학교가 쓰는 「저장칸 이름표」가 학교마다 따로인지 봐요. 이름표가 같으면 두 학교의 기록이 섞여요.', bad: '이름표가 겹치거나 규칙과 달라요. 새 학교 설정을 만들 때 복사한 값일 수 있어요. Claude 에게 「저장 이름표 고치기」를 맡겨 주세요.' },
    manifest: { meaning: '폰·태블릿에 「앱으로 설치」했을 때 이 학교 화면으로 열리는지 봐요.', bad: '설치 앱 설정에 이 학교 표시(?school=…)가 빠졌어요. 그대로 두면 설치 앱이 다른 학교 화면으로 열릴 수 있어요. Claude 에게 맡겨 주세요.' },
    server: { meaning: '메시지함·원격 제어 같은 서버를 이 학교가 전용으로 쓰는지, 다른 학교와 같이 쓰는지 보여 줘요.', bad: '이 학교가 정문의 서버 주소를 빌려 쓰고 있어요. 정문 자료와 섞일 수 있으니 Claude 에게 바로 알려 주세요.' },
    features: { meaning: '정문에서만 쓰는 기능이 다른 학교에서 꺼져 있는지 봐요.', bad: '정문 전용 기능이 이 학교에서 켜져 있어요. Claude 에게 「이 학교 기능 끄기」를 맡겨 주세요.' },
    hash: { meaning: '정문 상황판 핵심 파일이 「승인해 둔 모양」 그대로인지 봐요. 선생님이 합친 변경은 저절로 승인돼요.', bad: '선생님이 합친 기록 없이 정문 파일이 바뀌었어요. 일부러 바꾼 게 맞다면 Claude 에게 「정문 승인값 갱신」을 맡기고, 아니라면 바로 알려 주세요.', warn: '승인 기록(approved.json)에 없는 파일이 있어요. 기록을 만들어 두면 바뀌었는지 알 수 있어요. Claude 에게 「정문 승인값 갱신」을 맡겨 주세요.' }
  };
  PART_TXT.home = { meaning: '이 학교 상황판이 열리는 페이지(학교 집)가 지금 열리는지 봐요. 주소로 연결한 학교는 같은 갈래 학교들과 한 페이지를 같이 써요.', bad: 'GitHub 의 「상황판 창고 보내기」에서 「학교 집 올리기」를 눌러 주세요. 그래도 안 열리면 Claude 에게 맡겨 주세요.' };
  PART_TXT.ring = { meaning: '이 학교가 상황판의 어느 판을 쓰는지 보여 줘요. 시범학교는 새 기능을 먼저 봐요.' };
  PART_TXT.setup = { meaning: '그 학교 선생님이 종 시간과 교실을 확인하고 「저장」을 눌렀는지 봐요. 누르면 통합 관리로 소식이 저절로 와요.' };
  PART_TXT.neis = { meaning: '나이스(교육청 자료)에 있는 학교인지, 날씨 위치가 정해졌는지 봐요.', warn: '왼쪽 메뉴 「학교」에서 이 학교의 「관리」를 눌러 확인해 주세요.' };
  var GEN = { ok: '지금 문제 없어요.', warn: '지금은 쓸 수 있지만 눈여겨볼 점이 있어요.', bad: '고쳐야 해요.', unknown: '지금은 확인하지 못했어요(인터넷이 없거나 자료가 없어요). 「고장」이라는 뜻은 아니에요.', plan: '아직 하지 않았어요. 고장은 아니에요.' };
  function todoFor(txt, st) { if (st === 'ok') return '할 일 없어요.'; if (st === 'unknown') return TODO_UNK; if (st === 'plan') return txt === PART_TXT.setup ? '할 일 없어요. 저장하지 않아도 상황판은 열려요. 오래 소식이 없으면 그 학교 선생님께 물어봐 주세요.' : '할 일 없어요. 지금은 연결하지 않고 쓰고 있어요.'; return (txt && txt[st]) || (st === 'warn' ? '급하지 않아요. 알아 두고 지켜보세요.' : 'Claude 에게 이 칸 이름을 알려 주고 고쳐 달라고 하세요.'); }

  /** sel = { kind:'school'|'unit'|'server'|'rule'|'repo'|'lab', id, part? } → 설명 */
  function explain(model, sel) {
    if (!model || !sel) return null;
    var n, i;
    if (sel.kind === 'school') {
      n = model.schools.filter(function (x) { return x.id === sel.id; })[0]; if (!n) return null;
      if (sel.part && sel.part.indexOf('link:') === 0) {
        var uid = sel.part.slice(5), u = model.units.filter(function (x) { return x.id === uid; })[0], l = n.links[uid]; if (!u || !l) return null;
        if (l.link === 'none') return { title: n.name + ' × ' + u.name, state: 'none', glyph: '', stateLabel: '연결 안 함', meaning: '이 학교는 여기를 쓰지 않아요. 그래서 둘 사이에는 선이 없어요.', now: '연결: 안 함(학교 설정에서 읽었어요).', todo: '할 일 없어요.' };
        if (l.link === 'unknown') return { title: n.name + ' × ' + u.name, state: 'unknown', meaning: '이 학교가 여기를 쓰는지 학교 설정에서 알아내지 못했어요.', now: '학교 설정에 「어느 창고를 쓰는지」가 적혀 있지 않거나 설정을 읽지 못했어요. 그래서 선을 그리지 않았어요.', todo: n.parts[0].state === 'unknown' ? TODO_UNK : '학교 설정에 packs(쓰는 창고 목록)를 적어 두면 확실해져요. Claude 에게 「이 학교 packs 채우기」를 맡겨 주세요.' };
        return { title: n.name + ' → ' + u.name, state: l.state, meaning: n.name + '이(가) ' + u.name + '에서 자료를 가져와요(읽기만, 올리지 않아요). 이 선의 색은 창고 상태를 따라가요.', now: l.state === 'ok' ? '연결되어 있고 창고도 정상이에요.' : (u.state === 'bad' ? '창고가 고장이라 이 학교에서 이 자료를 못 가져올 수 있어요. 다른 창고와 다른 학교는 영향이 없어요.' : u.state === 'warn' ? '창고에 주의할 점이 있어요: ' + u.parts.filter(function (x) { return x.state === 'warn'; }).map(function (x) { return x.label; }).join(', ') : GEN[l.state]), todo: todoFor(null, l.state) + (l.state === 'bad' ? ' 위쪽 「' + u.name + '」 칸을 눌러 자세한 이유를 보세요.' : '') };
      }
      var pt = sel.part && n.parts.filter(function (x) { return x.key === sel.part; })[0];
      if (pt) { var tx = PART_TXT[pt.key] || {}; return { title: n.name + ' · ' + pt.label, state: pt.state, meaning: tx.meaning || '', now: pt.now || GEN[pt.state], todo: todoFor(tx, pt.state) }; }
      var bad = n.parts.filter(function (x) { return x.state === 'bad' || x.state === 'warn' && x.rollup !== false; }), badL = Object.keys(n.links).filter(function (k) { return n.links[k].state === 'bad' || n.links[k].state === 'warn'; });
      var one = n.house ? [n] : model.schools.filter(function (x) { return !x.house && x.group === n.group; });
      return { title: n.name, state: n.state, meaning: '학교 한 곳의 칸이에요. 이 학교의 설정·저장칸·서버·연결된 창고를 한눈에 보여 줘요. ' + (one.length > 1 ? '지금은 ' + one.map(function (s) { return s.short; }).slice(0, 4).join('·') + (one.length > 4 ? ' 등' : '') + ' ' + one.length + '곳이 한 페이지를 같이 쓰고, 저장칸은 학교마다 나뉘어 있어요.' : '지금은 이 학교만 이 페이지를 써요.'),
        now: n.state === 'ok' ? '이 학교의 칸은 모두 정상이에요(연결된 창고 ' + n.linkedCount + '곳).' + (n.unkLinks ? ' 창고 ' + n.unkLinks + '곳은 연결 여부를 확인하지 못했어요.' : '') + (badL.length ? ' 다만 연결한 창고 중 ' + badL.map(function (k) { var u = model.units.filter(function (y) { return y.id === k; })[0]; return (u ? u.name : k) + '(' + LABEL[n.links[k].state] + ')'; }).join(', ') + ' 쪽에 문제가 있어요.' : '') : (bad.map(function (x) { return x.label + ' ' + LABEL[x.state]; }).concat(badL.map(function (k) { var u = model.units.filter(function (y) { return y.id === k; })[0]; return (u ? u.name : k) + ' 연결 ' + LABEL[n.links[k].state]; })).join(' · ') || GEN[n.state]),
        todo: n.state === 'ok' ? (badL.length ? '이 학교 자체는 문제없어요. 빨간·노란 연결선은 창고 쪽 문제예요 — 해당 창고 칸을 눌러 보세요.' : '할 일 없어요.') : n.state === 'unknown' ? TODO_UNK : '아래 칸 중 색이 다른 것을 눌러 자세한 이유와 할 일을 보세요.', mix: n.mix };
    }
    if (sel.kind === 'unit') {
      n = model.units.filter(function (x) { return x.id === sel.id; })[0]; if (!n) return null;
      var rd = n.readers.map(function (id) { var s = model.schools.filter(function (x) { return x.id === id; })[0]; return s ? s.short : id; });
      var pp = sel.part && n.parts.filter(function (x) { return x.key === sel.part; })[0];
      var bits = n.parts.filter(function (x) { return x.state !== 'ok'; }).map(function (x) { return x.label + ' ' + LABEL[x.state] + (x.note ? '(' + x.note + ')' : ''); });
      var why = pp ? (pp.key === 'site' ? (pp.state === 'bad' ? '창고 사이트가 응답하지 않아요.' : pp.state === 'unknown' ? '사이트가 켜져 있는지 확인하지 못했어요.' : pp.state === 'warn' ? '응답은 되지만 점검 자료가 오래됐어요.' : '사이트가 잘 응답해요.') : pp.key === 'ver' ? (pp.state === 'unknown' ? '창고에 어떤 판이 있는지 읽지 못했어요.' : pp.note + '.') : (pp.state === 'ok' ? '용량에 여유가 있어요.' : pp.state === 'warn' ? '용량이 경고선을 넘었어요.' : pp.state === 'bad' ? '용량이 한도를 넘었어요.' : '용량을 읽지 못했어요.')) : '';
      return { title: pp ? n.name + ' · ' + pp.label : n.name, state: pp ? pp.state : n.state,
        meaning: (n.about || '학교들이 같이 쓰는 자료가 있는 곳이에요.') + ' 학교는 여기서 읽기만 해요.',
        now: (why ? why + ' ' : '') + (bits.length ? (pp ? '' : '문제: ' + bits.join(' · ') + '. ') : '모든 조각이 정상이에요. ') + '연결한 학교: ' + (rd.length ? rd.join(', ') : '없음(또는 확인 못 함)') + '.',
        todo: n.state === 'ok' ? '할 일 없어요.' : n.state === 'unknown' ? TODO_UNK : n.parts.some(function (x) { return x.key === 'site' && x.state === 'bad'; }) ? '창고 사이트 주소(' + (n.site || '') + ')를 브라우저로 열어 보세요. 열리지 않으면 Claude 에게 「' + n.name + ' 창고 복구」를 맡겨 주세요.' : n.parts.some(function (x) { return x.key === 'cap' && x.state !== 'ok'; }) ? '용량이 찼어요. Claude 에게 「' + n.name + ' 용량 줄이기」를 맡겨 주세요.' : '급하지 않아요. 알아 두고 지켜보세요.' };
    }
    if (sel.kind === 'server') {
      n = model.servers.filter(function (x) { return x.id === sel.id; })[0]; if (!n) return null;
      var mem = n.members.map(function (id) { var s = model.schools.filter(function (x) { return x.id === id; })[0]; return s ? s.short : id; });
      return { title: n.name + ' …' + n.tail, state: n.state, meaning: '메시지함·원격 제어를 맡는 서버예요. ' + (n.shared ? '여러 학교가 같이 써요.' : '이 학교만 써요.'),
        now: (n.shared ? '지금 ' + mem.join('·') + ' 이렇게 ' + mem.length + '곳이 같은 서버를 써요. 글은 학교마다 나뉘어 섞이지 않지만, 서버가 멈추면 함께 멈춰요. 통합 관리 목록은 ' + n.max + '곳까지 돼요.' : '전용이에요.') + (n.state === 'bad' ? ' 정문 서버 주소를 빌려 쓰는 학교가 있어요.' : ''),
        todo: n.state === 'ok' ? '할 일 없어요. ' + SCHOOL_WARN + '곳이 되면 여기에 미리 알려 드려요.' : n.members.length >= SCHOOL_WARN ? '학교가 한도에 가까워요. Claude 에게 「통합 관리 학교 수 한도 늘리기」를 맡겨 주세요(서버를 새로 배포해야 해요).' : 'Claude 에게 알려 주세요.' };
    }
    if (sel.kind === 'rule') return { title: model.rule.name, state: model.rule.state, meaning: '학교가 서로 섞이지 않는지 자동으로 확인하는 시험(학교 지정 규칙)이에요. 정기 점검이 돌릴 때 결과가 남아요.', now: model.rule.now, todo: model.rule.state === 'ok' ? '할 일 없어요.' : model.rule.state === 'unknown' ? '점검 자료가 없어요. GitHub 에서 「허브 종합 점검」을 한 번 돌려 주세요.' : model.rule.state === 'warn' ? '정기 점검이 멈췄을 수 있어요. GitHub Actions 「허브 종합 점검」을 한 번 돌려 주세요.' : '시험이 실패했어요. Claude 에게 「학교 구분 시험 실패 고치기」를 맡겨 주세요.' };
    if (sel.kind === 'repo') { var c = model.repo.cap; return { title: model.repo.name, state: model.repo.state, meaning: '상황판·사진 같은 파일이 이 저장소(GitHub)에 얼마나 쌓였는지 봐요. 한도에 닿으면 게시가 막혀요.', now: c.known ? '지금 ' + H.fmtBytes(c.publish.bytes) + ' / 한도 ' + H.fmtBytes(c.publish.limit) + '.' : '점검 자료를 읽지 못해 크기를 몰라요.', todo: model.repo.state === 'ok' ? '할 일 없어요.' : model.repo.state === 'unknown' ? TODO_UNK : '「종합 점검」 목록 화면의 용량 칸에서 큰 폴더를 확인하고, Claude 에게 별도 저장소로 나누기를 의논하세요.' }; }
    if (sel.kind === 'lab') { n = model.lab; if (n.state === 'plan') return null; return { title: n.name, state: n.state, meaning: '새 기능은 시범학교에 먼저 보내서 보고, 괜찮으면 공동 창고를 쓰는 모든 학교에 보내요.', now: n.state === 'unknown' ? '창고에 어떤 판이 있는지 읽지 못했어요.' : n.now + '.' + (n.wait ? ' ' + n.wait + '.' : ''), todo: n.state === 'unknown' ? TODO_UNK : '보내고 싶을 때 왼쪽 메뉴 「새 기능 보내기」를 눌러 주세요.' }; }
    return null;
  }

  return { SCHOOL_MAX: SCHOOL_MAX, SCHOOL_WARN: SCHOOL_WARN, GROUPS: GROUPS, linkProfile: linkProfile, countText: countText, pagesText: pagesText, ORD: ORD, LABEL: LABEL, GLYPH: GLYPH, PART_LABEL: PART_LABEL, worst: worst, linkOf: linkOf, build: build, sortNodes: sortNodes, filterNodes: filterNodes, summaryText: summaryText, explain: explain };
});
