/*!
 * voice.js — 상황판 목소리(음성 안내) 고르기 + 자연스러운 안내 문장 (서울정문학교)
 * ------------------------------------------------------------
 * [하는 일]
 *  1) 목소리 목록: 기기에 있는 한국어 목소리를 모아 '자연스러운 목소리'부터 줄 세워요.
 *     Edge 'Microsoft SunHi/InJoon Online (Natural)' → 다른 Online(Natural) → 크롬 'Google 한국의'
 *     → 삼성·안드로이드 신경망 목소리 → 애플 고급(Enhanced/Premium) → 그 밖 → 'Microsoft Heami' 같은 옛 목소리
 *     가장 좋은 목소리를 저절로 고르고, 설정 메뉴에서 바꿀 수 있어요(기기마다 localStorage 에 저장).
 *  2) 안내 문장: 선생님이 말하듯 짧고 따뜻한 문장을 만들어요(같은 상황도 2~3가지 말투 중 하나).
 *     기호·단위는 읽지 않아요("3°"→"3도", "-2°"→"영하 2도", "13시"→"오후 1시", 미세먼지 숫자는 말하지 않음).
 *  3) 사람 목소리 녹음(선택): sounds/voice/clips.json 에 적힌 열쇠(key)는 녹음 파일을 먼저 틀어요.
 *
 * [공개]  window.JMVoice
 *  list() → [{id, label, natural, gender, score, name, voice}]   chosen() → 위 항목 하나(없으면 null)
 *  settings() → {voice, rate, pitch, natural}  prefs()/setPrefs(p)  tip() → 안내 문구 | ''
 *  onChange(fn)  clean(text)  splitSentences(text)
 *  line.<상황>(...) → {text, key}  (weather · bell · neon · timetable · news · dust · outfit · calendar ·
 *                                  day · soundOn · voiceOn · soon · bar)
 *  mount(el, {preview(text, voiceItem, setting)})  설정 메뉴의 '목소리 고르기'
 *  loadClips(url)  clipUrl(key)
 */
(function (global) {
  'use strict';

  var LS_KEY = 'jm-weather.voicePrefs';
  var synth = (typeof global.speechSynthesis !== 'undefined') ? global.speechSynthesis : null;
  var RATES = { natural: { slow: 0.82, normal: 0.95, fast: 1.07 }, basic: { slow: 0.8, normal: 0.9, fast: 1.0 } };
  var PITCHES = { low: 0.9, normal: 1.0, high: 1.12 };
  var RATE_WORD = { slow: '느리게', normal: '보통', fast: '조금 빠르게' };
  var PITCH_WORD = { low: '낮게', normal: '보통', high: '높게' };
  var R = { rand: Math.random };   // 시험할 때 바꿔 끼울 수 있게
  var listeners = [];
  var cached = null;

  // =====================================================================
  //  1부. 목소리 목록 · 순위
  // =====================================================================
  var FEMALE = /sunhi|seonhi|heami|yuna|sora|jimin|seohyeon|soonbok|yujin|seoyeon|kyuri|nara|narae|jian|female|woman|여자|여성|x-ism|x-kob|ko-kr-standard-a|ko-kr-standard-b|ko-kr-wavenet-a|ko-kr-wavenet-b/i;
  var MALE = /injoon|hyunsu|bongjin|gookmin|minsu|jinho|minho|\bmale\b|\bman\b|남자|남성|x-koc|x-kod|ko-kr-standard-c|ko-kr-standard-d|ko-kr-wavenet-c|ko-kr-wavenet-d/i;

  function isKo(v) { return /^ko([-_]|$)/i.test(String(v && v.lang || '')) || /korean|한국/i.test(String(v && v.name || '')); }
  function vid(v) { return String(v.voiceURI || v.name || ''); }

  /** 목소리 점수: 높을수록 자연스러워요 */
  function score(v) {
    var n = String(v.name || '') + ' ' + String(v.voiceURI || '');
    if (/sunhi/i.test(n) && /natural|online|neural/i.test(n)) return 100;
    if (/injoon/i.test(n) && /natural|online|neural/i.test(n)) return 99;
    if (/microsoft/i.test(n) && /online|natural|neural|multilingual/i.test(n)) return 96;
    if (/natural|neural/i.test(n)) return 92;
    if (/google/i.test(n)) return 85;                               // 크롬 'Google 한국의'(인터넷 필요)
    if (/samsung|sec\b|smt/i.test(n)) return 80;                    // 삼성 TTS
    if (/x-[a-z]{3}-network/i.test(n)) return 78;                   // 안드로이드 구글 TTS(인터넷)
    if (/enhanced|premium|고급|향상/i.test(n)) return 74;           // 애플 고급 목소리
    if (/x-[a-z]{3}-local|android/i.test(n)) return 62;             // 안드로이드 기기 안 목소리
    if (/yuna|sora|jian/i.test(n)) return 45;                       // 애플 기본
    if (/heami|microsoft|espeak|robot/i.test(n)) return 10;         // 윈도 옛 목소리(기계음)
    return 30;
  }
  function genderOf(v) {
    var n = String(v.name || '') + ' ' + String(v.voiceURI || '');
    if (FEMALE.test(n)) return 'f';
    if (MALE.test(n)) return 'm';
    if (/google/i.test(n)) return 'f';                              // 'Google 한국의'는 여자 목소리
    return '';
  }

  /** 한국어 목소리 목록(좋은 순서) */
  function list() {
    if (!synth) return [];
    var all = [];
    try { all = synth.getVoices() || []; } catch (e) { all = []; }
    var seen = {}, out = [];
    all.filter(isKo).forEach(function (v) {
      var id = vid(v); if (!id || seen[id]) return; seen[id] = 1;
      out.push({ id: id, name: v.name, voice: v, score: score(v), gender: genderOf(v) });
    });
    out.sort(function (a, b) { return b.score - a.score || (a.voice.localService === b.voice.localService ? 0 : a.voice.localService ? 1 : -1); });
    var cnt = { f: 0, m: 0, '': 0 };
    out.forEach(function (o) {
      cnt[o.gender]++;
      o.natural = o.score >= 60;
      o.label = (o.gender === 'f' ? '여자 목소리 ' : o.gender === 'm' ? '남자 목소리 ' : '목소리 ') + cnt[o.gender];
      o.online = o.voice.localService === false || /online|google|network/i.test(o.name);
    });
    cached = out;
    return out;
  }

  // 목소리는 늦게 도착해요(크롬·엣지: voiceschanged, 일부 안드로이드: 이벤트 없음 → 몇 번 다시 확인)
  function changed() { list(); listeners.forEach(function (f) { try { f(); } catch (e) { /* 무시 */ } }); }
  function onChange(fn) { if (typeof fn === 'function') listeners.push(fn); }
  if (synth) {
    try {
      if (synth.addEventListener) synth.addEventListener('voiceschanged', changed);
      else synth.onvoiceschanged = changed;
    } catch (e) { /* 무시 */ }
    var tries = 0, poll = setInterval(function () {
      tries++;
      var n = (cached || []).length; list();
      if ((cached || []).length !== n) changed();
      if (tries > 12 || (cached && cached.length && tries > 3)) clearInterval(poll);
    }, 500);
  }

  // ===== 저장된 선택(기기마다) =====
  function prefs() {
    var d = { voice: '', rate: 'normal', pitch: 'normal' };
    try { var j = JSON.parse(global.localStorage.getItem(LS_KEY) || 'null'); if (j) { d.voice = j.voice || ''; if (RATE_WORD[j.rate]) d.rate = j.rate; if (PITCH_WORD[j.pitch]) d.pitch = j.pitch; } } catch (e) { /* 무시 */ }
    return d;
  }
  function setPrefs(p) {
    var d = Object.assign(prefs(), p || {});
    try { global.localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch (e) { /* 무시 */ }
    return d;
  }
  /** 지금 쓸 목소리: 고른 것이 있으면 그것, 없으면 가장 자연스러운 것 */
  function chosen() {
    var L = cached && cached.length ? cached : list();
    if (!L.length) return null;
    var id = prefs().voice;
    if (id) for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i];
    return L[0];
  }
  function find(id) { var L = cached || list(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  /** 말하기 설정: 자연스러운 목소리는 0.95, 기계음 목소리는 0.9가 기본 */
  function settings(item) {
    var p = prefs(), v = item || chosen(), nat = !!(v && v.natural);
    return { voice: v ? v.voice : null, item: v, natural: nat, rate: RATES[nat ? 'natural' : 'basic'][p.rate], pitch: PITCHES[p.pitch] };
  }

  function browser() {
    var ua = String(global.navigator && global.navigator.userAgent || '');
    if (/Edg\//.test(ua)) return 'edge';
    if (/SamsungBrowser/.test(ua)) return 'samsung';
    if (/Chrome\//.test(ua)) return 'chrome';
    if (/Safari\//.test(ua)) return 'safari';
    return 'other';
  }
  /** 자연스러운 목소리가 없을 때 살짝 알려 주는 말 */
  function tip() {
    var L = cached && cached.length ? cached : list(), b = browser();
    if (!synth) return '이 브라우저는 음성 안내를 지원하지 않아요. 엣지(Edge)나 크롬으로 열어 주세요.';
    if (!L.length) return '이 기기에서 한국어 목소리를 찾지 못했어요. 엣지(Edge) 브라우저로 열면 자연스러운 목소리를 쓸 수 있어요.';
    if (L[0].natural) return '';
    if (b === 'edge') return '인터넷이 연결되면 엣지의 자연스러운 목소리(Natural)가 나타나요.';
    if (b === 'chrome') return '엣지(Edge) 브라우저로 열면 더 자연스러운 목소리를 쓸 수 있어요. 크롬의 Google 한국어 목소리는 인터넷이 연결되어 있어야 나와요.';
    return '엣지(Edge) 브라우저로 열면 더 자연스러운 목소리를 쓸 수 있어요.';
  }

  // =====================================================================
  //  2부. 말 다듬기 — 기호·단위를 사람 말로
  // =====================================================================
  function hourWord(h, m) { // 13 → '오후 1시', 8 → '아침 8시', 21 → '밤 9시'
    h = Number(h); m = Number(m || 0);
    var part = h < 6 ? '새벽' : h < 12 ? '오전' : h === 12 ? '낮' : h < 18 ? '오후' : h < 21 ? '저녁' : '밤';
    if (h === 24 || h === 0) part = '밤';
    var hh = h % 12 || 12;
    return part + ' ' + hh + '시' + (m ? (m === 30 ? ' 반' : ' ' + m + '분') : '');
  }
  function tempWord(t) {
    var n = parseFloat(String(t).replace('−', '-'));
    if (isNaN(n)) return String(t);
    n = Math.round(n);
    return n < 0 ? '영하 ' + Math.abs(n) + '도' : n + '도';
  }
  function clean(text) {
    return String(text == null ? '' : text)
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')                 // 그림 문자
      .replace(/\b(오전|오후)\s*(\d{1,2}):(\d{2})/g, function (m, ap, h, mi) { h = +h % 12; return hourWord(ap === '오후' ? h + 12 : h, +mi); })
      .replace(/\b(\d{1,2}):(\d{2})\b/g, function (m, h, mi) { return +h <= 24 ? hourWord(+h, +mi) : m; })
      .replace(/(?<!(?:오전|오후|아침|낮|저녁|밤|새벽)\s?)(^|[^\d])(\d{1,2})\s*시(?![간작])/g, function (m, pre, h) { return pre + (+h <= 24 ? hourWord(+h) : h + '시'); })
      .replace(/[-−]\s?(\d+(?:\.\d+)?)\s*(?:℃|°C?|도)/g, function (m, n) { return '영하 ' + Math.round(+n) + '도'; })
      .replace(/(\d+(?:\.\d+)?)\s*(?:℃|°C?)/g, function (m, n) { return Math.round(+n) + '도'; })
      .replace(/\s*\d+(?:\.\d+)?\s*(?:㎍\/㎥|µg\/m³|ug\/m3|㎍|μg\/㎥)/g, '')              // 미세먼지 숫자는 읽지 않아요
      .replace(/\bPM\s?10\b/gi, '미세먼지').replace(/\bPM\s?2\.5\b/gi, '초미세먼지')
      .replace(/(\d+)\s*%/g, '$1퍼센트')
      .replace(/(\d+(?:\.\d+)?)\s*m\/s/g, '초속 $1미터')
      .replace(/매우나쁨/g, '매우 나쁨').replace(/구름많음/g, '구름 많음')
      .replace(/\s*[·•|]\s*/g, ', ')
      .replace(/\s*\/\s*/g, ' ')
      .replace(/\s*\+\s*/g, ', ')
      .replace(/[()[\]{}<>「」『』"“”'‘’*#_~^]/g, ' ')
      .replace(/\s*,\s*,+/g, ',')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  /** 문장마다 나눠 읽기(짧은 쉼표) */
  function splitSentences(text) {
    return clean(text).split(/(?<=[.!?。])\s+|(?<=요)\s*,\s+(?=[가-힣])/).map(function (s) { return dot(s.trim().replace(/,$/, '')); }).filter(function (s) { return s && s !== '.'; });
  }

  // ===== 한국어 조사 =====
  function batchim(word) {
    var s = String(word).replace(/[\s.!?,]+$/, ''), c = s.charCodeAt(s.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28;
    if (/[0-9]$/.test(s)) return /[013678]$/.test(s) ? 1 : 0;
    return 0;
  }
  function josa(word, pair) { // pair: '은는' '이가' '을를' '과와' '이에요예요'
    var has = batchim(word) !== 0;
    var P = { '은는': ['은', '는'], '이가': ['이', '가'], '을를': ['을', '를'], '과와': ['과', '와'], '이에요': ['이에요', '예요'], '으로': [batchim(word) === 8 ? '로' : '으로', '로'] }[pair];
    return word + (has ? P[0] : P[1]);
  }
  function pick(arr) { return arr[Math.floor(R.rand() * arr.length) % arr.length]; }
  function dot(s) { s = String(s || '').trim(); return !s ? '' : /[.!?]$/.test(s) ? s : s + '.'; }
  function join() { return Array.prototype.slice.call(arguments).filter(Boolean).map(dot).join(' '); }
  function L(text, key, tail) { var o = { text: clean(text), key: key || '' }; if (tail) o.tail = clean(tail); return o; } // tail: 녹음 뒤에 기기 목소리로 이어 읽을 말

  // =====================================================================
  //  3부. 상황별 안내 문장
  // =====================================================================
  var SKY = { // [서술형, 명사형]
    '맑음': ['맑아요', '맑은 날씨'], '구름많음': ['구름이 많아요', '구름이 많은 날씨'], '흐림': ['흐려요', '흐린 날씨'],
    '비': ['비가 와요', '비가 오는 날씨'], '소나기': ['소나기가 와요', '소나기가 오는 날씨'], '눈': ['눈이 와요', '눈이 오는 날씨'],
    '비/눈': ['비나 눈이 와요', '비나 눈이 오는 날씨'], '비 또는 눈': ['비나 눈이 와요', '비나 눈이 오는 날씨'],
    '진눈깨비': ['진눈깨비가 내려요', '진눈깨비가 내리는 날씨'], '빗방울': ['빗방울이 조금 떨어져요', '빗방울이 떨어지는 날씨'],
    '눈날림': ['눈이 조금 날려요', '눈이 날리는 날씨'], '바람': ['바람이 많이 불어요', '바람이 많이 부는 날씨'],
    '천둥번개': ['천둥 번개가 쳐요', '천둥 번개가 치는 날씨'], '미세먼지 나쁨': ['공기가 뿌예요', '공기가 뿌연 날씨']
  };
  function sky(word) { var w = String(word || '').replace(/\s+/g, ''); return SKY[w] || SKY[String(word || '').trim()] || null; }
  // 느낌말: 상황판 전체와 같은 체감온도 8구간(js/temp-bands.js) — '조금 쌀쌀해요'처럼 학생 4칸 낱말(더워요·따뜻해요·쌀쌀해요·추워요)이 들어 있어요
  function feel(t, band) {
    var TB = global.JMTempBands; if (!TB) return '';
    if (band && TB.WORDS[band]) return TB.WORDS[band].feel;   // 옷차림이 이미 고른 구간이 있으면 그대로(반올림 차이 없이)
    var n = parseFloat(String(t).replace('−', '-'));
    return isNaN(n) ? '' : TB.feelWord(n);
  }
  function dustGrade(word) {
    var w = String(word || '').replace(/\s/g, '');
    return /매우나쁨/.test(w) ? 4 : /나쁨/.test(w) ? 3 : /보통/.test(w) ? 2 : /좋음/.test(w) ? 1 : 0;
  }
  function dustLine(g) {
    if (g >= 4) return pick(['공기가 많이 나빠요. 마스크를 꼭 써요.', '오늘은 공기가 아주 나빠요. 마스크를 꼭 쓰고, 바깥 놀이는 쉬어요.']);
    if (g === 3) return pick(['공기가 조금 나빠요. 마스크를 써요.', '공기가 조금 나빠요. 밖에 나갈 때는 마스크를 써요.']);
    if (g >= 1) return pick(['공기는 괜찮아요.', '공기도 깨끗해요.']);
    return '';
  }
  function tipLines(tip, hasMask) { // '따뜻하게 입어요, 마스크도 써요' → 문장 나누기(마스크를 이미 말했으면 빼기)
    var arr = (Array.isArray(tip) ? tip : tip ? [tip] : []).join(', ').split(/\s*[,.]\s*/).filter(Boolean);
    if (hasMask) arr = arr.filter(function (s) { return !/마스크/.test(s); });
    return arr.map(dot).join(' ');
  }
  function slotWhen(label) { // '13시' → '오후 1시', '내일 9시' → '내일 오전 9시'
    var m = /^(내일\s*)?(\d{1,2})\s*시/.exec(String(label || '').trim());
    if (!m) return clean(label);
    return (m[1] ? '내일 ' : '') + hourWord(+m[2]);
  }

  var line = {
    /** 날씨: info = {stateWord, temp, band(옷차림 구간, 있으면 느낌말에 써요), hourLabel('13시'·'내일 9시'), dust('좋음'…), dustGrade, tip, dateText} */
    weather: function (info) {
      info = info || {};
      var s = sky(info.stateWord), hasT = info.temp !== undefined && info.temp !== null && info.temp !== '';
      var T = hasT ? tempWord(info.temp) : '', F = hasT ? feel(info.temp, info.band) : '';
      var out = [];
      if (info.dateText) { var d = String(info.dateText).trim(); out.push(/요\.?$/.test(d) ? d : '오늘은 ' + josa(d, '이에요')); }
      if (info.hourLabel) {
        var when = slotWhen(info.hourLabel);
        if (s) out.push(pick([when + '에는 ' + s[0], when + '쯤에는 ' + s[0], when + '에는 ' + josa(s[1], '이에요')]));
        if (hasT) out.push(pick(['기온은 ' + T + '예요', '그때 기온은 ' + T + '쯤이에요']), F);
      } else {
        if (s) out.push(pick(['지금 밖은 ' + s[0], '지금은 ' + josa(s[1], '이에요'), '오늘 하늘은 ' + s[0]]));
        if (hasT) out.push(pick(['기온은 ' + T + '라서 ' + F, '기온은 ' + T + '예요. ' + F, '바깥은 ' + T + '예요. ' + F]));
      }
      var g = info.dustGrade != null ? info.dustGrade : dustGrade(info.dust), dl = dustLine(g);
      out.push(tipLines(info.tip, /마스크/.test(dl)));   // 옷차림 먼저, 공기 이야기는 마지막에
      if (dl) out.push(dl);
      return L(join.apply(null, out));
    },
    /** 교시 바뀜: b = Bell.status(...) 결과, subject = '국어'(있으면) */
    bell: function (b, subject) {
      b = b || {};
      var lab = String(b.label || '').replace(/^(초등|초저|중학|고등|전공과|전공)\s+/, '').trim();
      var subj = subject ? String(subject).trim() : '';
      if (b.kind === 'class') {
        var n = (/(\d+)\s*교시/.exec(lab) || [])[1], P = n ? n + '교시' : lab;
        var head = pick([josa(P, '이가') + ' 시작됐어요', '이제 ' + josa(P, '이에요'), josa(P, '이에요')]);
        var tail = subj ? pick([subj + ' 시간이에요', josa(subj, '을를') + ' 공부해요', '이번 시간은 ' + josa(subj, '이에요')]) : '';
        return L(join(head, tail), n ? 'bell_class_' + n : 'bell_class', tail ? dot(tail) : '');
      }
      if (b.kind === 'break') return L(pick(['쉬는 시간이에요. 화장실에 다녀와요.', '쉬는 시간이에요. 잠깐 쉬어요.', '이제 쉬는 시간이에요. 물도 마셔요.']), 'bell_break');
      if (b.kind === 'lunch') return L(pick(['점심시간이에요. 손을 씻고 밥 먹으러 가요.', '맛있는 점심시간이에요. 손을 깨끗이 씻어요.', '이제 점심 먹을 시간이에요.']), 'bell_lunch');
      if (b.kind === 'arrive') return L(pick(['좋은 아침이에요. 등교 시간이에요.', '안녕하세요. 오늘도 반가워요.', '아침 조회 시간이에요. 자리에 앉아요.']), 'bell_arrive');
      if (b.kind === 'leave') return L(pick(['하교 시간이에요. 가방을 챙기고 버스를 타러 가요.', '오늘도 수고했어요. 이제 집에 갈 시간이에요. 버스를 타요.', '하교 시간이에요. 버스를 타요. 내일 또 만나요.']), 'bell_leave');
      if (b.kind === 'off') return L(pick(['오늘은 쉬는 날이에요. 푹 쉬어요.', '오늘은 학교에 안 오는 날이에요.']), 'bell_off');
      return L(b.say || '', '');
    },
    /** 네온 간판 누르기: 시각 + 지금 상태 + 날짜 */
    neon: function (d, b, season, subject) {
      d = d || new Date(); b = b || {};
      var t = hourWord(d.getHours(), d.getMinutes()), out = [pick(['지금은 ' + josa(t, '이에요'), '지금 시각은 ' + josa(t, '이에요')])];
      var lab = String(b.label || '').replace(/^(초등|초저|중학|고등|전공과|전공)\s+/, '').trim();
      if (b.kind === 'class' && lab) out.push(subject ? lab + ', ' + subject + ' 시간이에요' : lab + ' 시간이에요');
      else if (b.kind === 'off') out.push('오늘은 쉬는 날이에요');
      else if (lab && !b.dim) out.push(josa(lab, '이에요'));
      var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
      var date = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAYS[d.getDay()] + '요일';
      out.push(pick(['오늘은 ' + date + '이에요', '오늘은 ' + date + '이에요' + (season ? '. 지금은 ' + josa(season, '이에요') : '')]));
      return L(join.apply(null, out));
    },
    /** 오늘 시간표: ['자립생활','의사소통',…] */
    timetable: function (subjects, day) {
      var a = (subjects || []).map(function (s) { return String(s || '').trim(); }).filter(Boolean);
      var who = day === 'tomorrow' ? '내일은 ' : '오늘은 ';
      if (!a.length) return L(who + '시간표가 없어요.');
      var last = a[a.length - 1], list2 = a.length > 1 ? a.slice(0, -1).join(', ') + ', ' : '';
      return L(pick([
        who + list2 + josa(last, '을를') + ' 공부해요.',
        (day === 'tomorrow' ? '내일' : '오늘') + ' 배울 과목은 ' + list2 + josa(last, '이에요') + '.',
        (day === 'tomorrow' ? '내일 시간표예요. ' : '오늘 시간표를 알려 줄게요. ') + list2 + josa(last, '을를') + ' 공부해요.'
      ]));
    },
    /** 정문 소식: '내일은 즐거운 음악회가 있어요' 또는 {when:'내일', name:'음악회'} */
    news: function (item) {
      if (item && typeof item === 'object') {
        var w = item.when || '오늘', n = String(item.name || item.text || '').trim();
        var W = josa(w, '은는');
        return L(pick([W + ' ' + josa(n, '이가') + ' 있어요.', W + ' 즐거운 ' + josa(n, '이가') + ' 있어요.', W + ' ' + josa(n, '이에요') + '.']));
      }
      return L(dot(item));
    },
    /** 미세먼지 창: pm10Word, pm25Word */
    dust: function (w10, w25) {
      var g = Math.max(dustGrade(w10), dustGrade(w25));
      if (g >= 4) return L(pick(['오늘은 공기가 많이 나빠요. 마스크를 꼭 써요. 바깥 놀이는 쉬어요.', '공기가 아주 나쁜 날이에요. 마스크를 꼭 쓰고, 교실에서 놀아요.']), 'dust_4');
      if (g === 3) return L(pick(['오늘은 공기가 조금 나빠요. 마스크를 써요.', '공기가 조금 나빠요. 밖에 나갈 때는 마스크를 써요. 바깥 놀이는 줄여요.']), 'dust_3');
      if (g === 2) return L(pick(['오늘 공기는 괜찮아요. 밖에서 놀아도 좋아요.', '공기는 보통이에요. 바깥 활동을 해도 괜찮아요.']), 'dust_2');
      if (g === 1) return L(pick(['오늘은 공기가 아주 깨끗해요. 밖에서 신나게 놀아요.', '공기가 맑아요. 바깥 놀이 하기 좋은 날이에요.']), 'dust_1');
      return L('오늘 공기 소식은 아직 몰라요.');
    },
    /** 옷차림: say = '따뜻하게 입어요' (+', 마스크도 써요'), temp = 체감온도, band = 옷차림 구간(js/temp-bands.js) */
    outfit: function (say, temp, band) {
      var tl = tipLines(say, false), f = (temp != null || band) && !/비옷|우산|장화/.test(tl) ? feel(temp, band) : '';
      return L(pick([
        '오늘은 ' + tl,
        (f ? '오늘은 ' + f.replace(/요$/, '') + '서 ' : '밖에 나갈 때는 ').replace('추워서', '추우니까').replace('더워서', '더우니까') + tl,
        '밖에 나갈 때는 ' + tl
      ]));
    },
    calendar: function (dateText) { return L(join('오늘은 ' + josa(dateText, '이에요'), pick(['오늘의 달력 활동을 해 볼까요?', '다 같이 달력을 알아봐요']))); },
    day: function (which) { return which === 'tomorrow' ? L(pick(['내일 날씨를 알려 줄게요.', '내일 날씨예요.']), 'day_tomorrow') : L(pick(['오늘 날씨를 알려 줄게요.', '오늘 날씨예요.']), 'day_today'); },
    soundOn: function () { return L(pick(['소리를 켰어요.', '이제 소리가 나요.']), 'sound_on'); },
    voiceOn: function () { return L(pick(['음성 안내를 켰어요. 제가 알려 줄게요.', '안녕하세요. 이제 목소리로 알려 줄게요.']), 'voice_on'); },
    soon: function (label) { return L(join(josa(String(label || '이 화면'), '은는') + ' 지금 준비하고 있어요', '곧 만나요!'), 'soon'); },
    /** 하단 바 버튼 이름 대신 짧은 말 */
    bar: function (b) {
      b = b || {};
      var M = {
        btn_weather: ['시간별 날씨를 볼까요?', '시간마다 날씨를 알아봐요.'], btn_outfit: ['오늘 옷차림을 알아봐요.', '무엇을 입을까요?'],
        btn_dust: ['오늘 공기는 어떨까요?', '미세먼지를 알아봐요.'], btn_meal: ['오늘의 급식을 볼까요?', '오늘은 무엇을 먹을까요?'],
        btn_timetable: ['오늘 시간표를 볼까요?', '오늘은 무엇을 공부할까요?'], btn_calendar: ['오늘은 몇 월 며칠일까요?'],
        btn_daily: ['하루 일과를 볼까요?'], btn_worksheet: ['날씨 학습지를 열어요.'], btn_credits: ['출처를 볼까요?'],
        btn_gallery: ['에이랩을 볼까요?', '친구들이 만든 프로그램을 봐요.']
      };
      if (M[b.id]) return L(pick(M[b.id]), 'bar_' + String(b.id).replace(/^btn_/, ''));
      var t = String(b.speak || b.label || '').trim();
      return L(/[요?!.]$/.test(t) ? t : josa(t, '이에요'));
    }
  };

  // =====================================================================
  //  4부. 사람 목소리 녹음(선택) — sounds/voice/clips.json
  // =====================================================================
  var clips = { base: '', map: {} };
  function loadClips(url) {
    if (!url || typeof fetch !== 'function') return Promise.resolve(clips);
    return (global.JMTimeout ? global.JMTimeout(fetch(url, { cache: 'no-cache' }), 12000) : fetch(url, { cache: 'no-cache' })).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j) return clips;
      clips.base = new URL('.', new URL(url, global.location ? global.location.href : undefined)).href;
      clips.map = {};
      var c = j.clips || {};
      if (Array.isArray(c)) c.forEach(function (k) { clips.map[k] = k + '.mp3'; });
      else Object.keys(c).forEach(function (k) { if (c[k]) clips.map[k] = c[k] === true ? k + '.mp3' : String(c[k]); });
      return clips;
    }).catch(function () { return clips; });
  }
  function clipUrl(key) { if (!key) return ''; var f = clips.map[key] || clips.map[String(key).replace(/_\d+$/, '')]; return f ? clips.base + f : ''; }

  // =====================================================================
  //  5부. 설정 메뉴 — 목소리 고르기
  // =====================================================================
  var CSS = [
    '.vc-box{display:flex;flex-direction:column}',
    '.vc-open{height:60px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 8px 0 10px;border:0;border-bottom:2px solid #EEF3F7;background:none;font:inherit;font-size:22px;color:#404040;cursor:pointer;text-align:left}',
    '.vc-open small{font-size:17px;color:#0A7FB0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px}',
    '.vc-open i{font-style:normal;color:#8AA0B4;font-size:24px}',
    '.vc-pane{position:absolute;right:calc(100% + 12px);top:0;width:440px;max-height:900px;overflow:auto;padding:14px 16px;border-radius:22px;background:rgba(255,255,255,0.98);border:3px solid #CFE6F5;box-shadow:0 16px 40px rgba(20,40,70,0.3);display:flex;flex-direction:column;gap:8px}',
    '.vc-pane[hidden]{display:none}',
    '.vc-h{display:flex;align-items:center;justify-content:space-between;font-size:24px;color:#2C6E8C}',
    '.vc-h button{width:56px;height:56px;border:0;border-radius:50%;background:none;font-size:30px;color:#404040;cursor:pointer}',
    '.vc-list{display:flex;flex-direction:column;gap:6px}',
    '.vc-item{display:flex;align-items:center;gap:8px;padding:6px;border-radius:14px;border:3px solid #E3EEF6;background:#FFF}',
    '.vc-item.on{border-color:#00B0F0;background:#E4F6FD}',
    '.vc-pick{flex:1;min-width:0;min-height:52px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;border:0;background:none;font:inherit;font-size:21px;color:#404040;cursor:pointer;text-align:left}',
    '.vc-pick em{font-style:normal;font-size:16px;color:#E08A00}',
    '.vc-pick em.b{color:#8A9AAA}',
    '.vc-try{flex:none;width:104px;height:52px;border-radius:12px;border:3px solid #7CC8EA;background:#FFF;font:inherit;font-size:19px;color:#0A5F86;cursor:pointer}',
    '.vc-sec{margin-top:4px;font-size:20px;color:#2C6E8C}',
    '.vc-seg{display:flex;gap:6px}',
    '.vc-seg button{flex:1;height:52px;border-radius:12px;border:3px solid #CFE6F5;background:#FFF;font:inherit;font-size:19px;color:#404040;cursor:pointer}',
    '.vc-seg button.on{border-color:#00B0F0;background:#E4F6FD;color:#0A5F86}',
    '.vc-tip{margin:2px 2px 0;padding:10px 12px;border-radius:12px;background:#FFF7E6;font-size:17px;line-height:1.4;color:#7A4A06}',
    '.vc-tip[hidden]{display:none}',
    '.vc-none{font-size:18px;color:#6A7A8A}'
  ].join('\n');

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function escH(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var SAMPLE = ['안녕하세요. 오늘도 반가워요.', '지금 밖은 맑아요. 따뜻하게 입어요.', '2교시가 시작됐어요. 국어 시간이에요.'];

  /** 설정 메뉴 안에 '목소리 고르기' 넣기. opts.preview(text, item, setting) 로 들어 보기 */
  function mount(host, opts) {
    if (!host || host.dataset.vcMounted) return null;
    host.dataset.vcMounted = '1'; opts = opts || {};
    if (!document.getElementById('vcStyle')) { var st = el('style'); st.id = 'vcStyle'; st.textContent = CSS; document.head.appendChild(st); }
    var openBtn = el('button', 'vc-open', '<span>목소리 고르기</span><small id="vcCur"></small><i aria-hidden="true">›</i>');
    openBtn.type = 'button'; openBtn.setAttribute('aria-haspopup', 'true'); openBtn.setAttribute('aria-expanded', 'false');
    var pane = el('div', 'vc-pane'); pane.hidden = true; pane.setAttribute('role', 'group'); pane.setAttribute('aria-label', '목소리 고르기');
    pane.innerHTML = '<div class="vc-h"><span>목소리 고르기</span><button type="button" class="vc-x" aria-label="목소리 고르기 닫기">×</button></div>' +
      '<div class="vc-list" role="radiogroup" aria-label="목소리"></div>' +
      '<p class="vc-tip" hidden></p>' +
      '<div class="vc-sec">말 빠르기</div><div class="vc-seg" data-k="rate" role="radiogroup" aria-label="말 빠르기"></div>' +
      '<div class="vc-sec">목소리 높이</div><div class="vc-seg" data-k="pitch" role="radiogroup" aria-label="목소리 높이"></div>';
    host.appendChild(openBtn);
    // 메뉴 오른쪽 위에 붙은 창 왼쪽으로 띄우기
    var menu = host.closest ? (host.closest('.snd-menu') || host) : host;
    menu.appendChild(pane);
    var sampleI = 0;

    function preview(item) {
      var s = settings(item), text = SAMPLE[sampleI++ % SAMPLE.length];
      if (opts.preview) opts.preview(text, item, s);
    }
    function render() {
      var Ls = list(), cur = chosen(), p = prefs();
      host.querySelector('#vcCur') && (host.querySelector('#vcCur').textContent = cur ? cur.label + (cur.natural ? ' ★' : '') : '없음');
      var box = pane.querySelector('.vc-list'); box.innerHTML = '';
      if (!Ls.length) box.appendChild(el('p', 'vc-none', '한국어 목소리를 찾는 중이에요…'));
      Ls.forEach(function (o) {
        var on = cur && cur.id === o.id;
        var row = el('div', 'vc-item' + (on ? ' on' : ''));
        var b = el('button', 'vc-pick', escH(o.label) + ' <em class="' + (o.natural ? '' : 'b') + '">' + (o.natural ? '자연스러움 ★' : '기본 목소리') + (o.online ? ' · 인터넷' : '') + '</em>');
        b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on ? 'true' : 'false'); b.title = o.name;
        b.addEventListener('click', function () { setPrefs({ voice: o.id }); render(); preview(o); if (opts.onChange) opts.onChange(); });
        var t = el('button', 'vc-try', '들어 보기'); t.type = 'button'; t.setAttribute('aria-label', o.label + ' 들어 보기');
        t.addEventListener('click', function () { preview(o); });
        row.appendChild(b); row.appendChild(t); box.appendChild(row);
      });
      var tp = pane.querySelector('.vc-tip'), tx = tip(); tp.textContent = tx; tp.hidden = !tx;
      [['rate', RATE_WORD], ['pitch', PITCH_WORD]].forEach(function (kv) {
        var seg = pane.querySelector('.vc-seg[data-k="' + kv[0] + '"]'); seg.innerHTML = '';
        Object.keys(kv[1]).forEach(function (k) {
          var bb = el('button', p[kv[0]] === k ? 'on' : '', kv[1][k]); bb.type = 'button'; bb.setAttribute('role', 'radio'); bb.setAttribute('aria-checked', p[kv[0]] === k ? 'true' : 'false');
          bb.addEventListener('click', function () { var o = {}; o[kv[0]] = k; setPrefs(o); render(); preview(chosen()); if (opts.onChange) opts.onChange(); });
          seg.appendChild(bb);
        });
      });
    }
    function open(on) { pane.hidden = !on; openBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) render(); }
    openBtn.addEventListener('click', function () { open(pane.hidden); });
    pane.querySelector('.vc-x').addEventListener('click', function () { open(false); });
    onChange(render);
    render();
    return { render: render, open: open, pane: pane };
  }

  // =====================================================================
  //  6부. 지금 과목(교시 안내에 '국어 시간이에요' 붙이기) — js/timetable-core.js(우리 반 시간표) 캐시만 봐요
  // =====================================================================
  var TT = null, subjectFn = null;
  function setSubjectProvider(fn) { subjectFn = typeof fn === 'function' ? fn : null; }
  function subjectAt(d) {
    try {
      if (subjectFn) return String(subjectFn(d) || '');
      var T = TT || global.JMTimetable || global.TimetableCore;
      if (T && T.neonLabelSync) { var m = /·\s*(.+)$/.exec(T.neonLabelSync(d || new Date(), '') || ''); return m ? m[1].trim() : ''; }
    } catch (e) { /* 무시 */ }
    return '';
  }
  try { // 옛 브라우저에서도 문법 오류가 나지 않게 Function 으로 감싼 동적 import
    var me = global.document && document.currentScript && document.currentScript.src;
    if (me && !/[?&]notimetable/.test(global.location ? global.location.search : '')) {
      (new Function('u', 'return import(u)'))(new URL('timetable-core.js', me).href).then(function (m) { TT = m; }).catch(function () { /* 시간표 모듈이 없으면 과목 없이 */ });
    }
  } catch (e) { /* 무시 */ }

  global.JMVoice = {
    subjectAt: subjectAt, setSubjectProvider: setSubjectProvider,
    list: list, chosen: chosen, find: find, settings: settings, prefs: prefs, setPrefs: setPrefs, tip: tip, onChange: onChange,
    clean: clean, splitSentences: splitSentences, hourWord: hourWord, tempWord: tempWord, josa: josa,
    line: line, mount: mount, loadClips: loadClips, clipUrl: clipUrl,
    RATE_WORD: RATE_WORD, PITCH_WORD: PITCH_WORD,
    _r: R, _score: score
  };
})(typeof window !== 'undefined' ? window : globalThis);
