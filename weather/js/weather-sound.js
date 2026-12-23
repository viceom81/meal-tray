/*!
 * weather-sound.js — 정문학교 상황판 소리 모듈 (서울정문학교)
 * ------------------------------------------------------------
 * [구조]
 *  1) 실제 녹음 파일: sounds/manifest.json 에 적힌 파일을 Web Audio(decodeAudioData)로 재생
 *     - 날씨(weather) 배경음 + 대표 효과음(signature), 계절(season) 배경층, UI 딩동(ui.chime)
 *     - 파일별 gain + 자동 음량 맞춤(RMS 기준, 최대 2배까지만 키움)
 *  2) 파일이 없거나 못 불러오면 → Web Audio 합성음으로 자동 대체(fallback)
 *  3) 음성 안내: 브라우저 내장 speechSynthesis (ko-KR) — 목소리 고르기·자연스러운 문장은 js/voice.js(JMVoice)
 *     문장마다 나눠 짧게 쉬며 읽고, sounds/voice/clips.json 에 적힌 열쇠는 사람 목소리 녹음을 먼저 틀어요
 *
 * [소리에 민감한 학생 배려]
 *  - 작은 기본 음량, 1.5초 이상 교차 전환(기본 2초), 최종 출력 소프트 리미터(상한 고정)
 *  - 음성이 나올 때 배경음을 부드럽게 줄임(덕킹)
 *
 * [공개 함수]  window.WeatherSound.*
 *  init({manifest, volume})  첫 터치 안에서 호출 → Promise<boolean>
 *  loadManifest(urlOrObject) 매니페스트 불러오기(언제든 가능) → Promise
 *  setWeather(state)         대표 효과음 1회 → 배경음으로 교차 전환. null 이면 끄기
 *                            state: clear | mostly_cloudy | cloudy | rain | shower | snow | windy | dust_bad | thunder
 *  playSignature(state)      대표 효과음만 한 번 재생
 *  setSeason(season)         spring | summer | autumn | winter | 'auto'(날짜로 자동, 기본) | null
 *  speak(text | {text,key}, opts) / speakWeather(info, opts)
 *  chime()                   딩동(파일 있으면 파일, 없으면 합성)
 *  configure({master, ambient, effect, voice, chime, bell, volume})  소리 설정을 한 번에(설정 메뉴 → 여기 하나로)
 *                            master=false(모두 끄기)면 지금 나는 소리까지 바로 멈추고, 다시 켤 때까지 아무것도 시작하지 않아요.
 *                            ambient(배경: 날씨·계절 반복음) · effect(날씨 효과음) · voice(음성 안내) · chime(버튼 소리) · bell(수업 종 딩동)
 *                            모두 꺼져 있으면 AudioContext 를 멈춰(suspend) 화면 전환·터치로도 다시 깨지 않아요.
 *  setVolume(0..1), mute(bool), stopAll()
 *  보조: isReady(), isMuted(), getState(), getSeason(), getVolume(), getVoiceName(), getStatus(), toState(한글)
 */
(function (global) {
  'use strict';

  // ===== 설정값 =====
  const FADE_SEC = 2.0;          // 배경음 교차 전환 시간(초) — 1.5초 이상 유지
  const MAX_SIGNATURE_SEC = 4;   // 대표 효과음 최대 길이(초)
  const DEFAULT_SIGNATURE_SEC = 3; // 효과음 파일이 따로 없을 때 배경음 파일 앞부분 사용 길이
  const LOAD_WAIT_MS = 2500;     // 파일 로딩을 기다리는 최대 시간(넘으면 합성음으로 먼저 재생)
  const CACHE_LIMIT = 10;        // 메모리에 보관할 디코딩된 파일 수(전자칠판 메모리 보호)
  const LOOKAHEAD = 0.5;         // 합성음 반복 소리 예약 구간(초)
  const TICK_MS = 100;
  const DUCK_LEVEL = 0.35;       // 음성 안내 중 배경음 비율

  const STATES = ['clear', 'mostly_cloudy', 'cloudy', 'rain', 'shower', 'snow', 'windy', 'dust_bad', 'thunder'];
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

  // 자동 음량 맞춤 목표 RMS(소리 크기). 파일 gain 은 여기에 곱해집니다.
  const TARGET_RMS = { ambient: 0.05, season: 0.03, signature: 0.08, chime: 0.07 };

  // 날씨별 계절층 섞는 비율(비·눈·소나기·천둥이면 벌레·새 소리 끔). manifest.seasonMix 로 바꿀 수 있음
  const DEFAULT_SEASON_MIX = {
    none: 1, clear: 1, mostly_cloudy: 0.8, cloudy: 0.6, windy: 0.4, dust_bad: 0.4,
    rain: 0, shower: 0, snow: 0, thunder: 0
  };

  const STATE_WORDS = {
    clear: '맑음', mostly_cloudy: '구름많음', cloudy: '흐림', rain: '비', shower: '소나기',
    snow: '눈', windy: '바람', dust_bad: '미세먼지 나쁨', thunder: '천둥번개'
  };
  // 시간별 예보 문장용 서술어 ("13시에는 흐려요.")
  const PREDICATES = {
    '맑음': '맑아요', '구름많음': '구름이 많아요', '구름 많음': '구름이 많아요',
    '흐림': '흐려요', '비': '비가 와요', '소나기': '소나기가 와요', '눈': '눈이 와요',
    '비/눈': '비나 눈이 와요', '비 또는 눈': '비나 눈이 와요', '진눈깨비': '진눈깨비가 와요',
    '빗방울': '빗방울이 떨어져요', '눈날림': '눈이 날려요', '바람': '바람이 많이 불어요',
    '천둥번개': '천둥 번개가 쳐요'
  };

  // ===== 내부 상태 =====
  const S = {
    ctx: null, master: null, duck: null, ambientBus: null, weatherBus: null,
    seasonBus: null, sigBus: null, fxBus: null, noise: null,
    ready: false, timer: null, volume: 0.7, muted: false, normalize: true,
    // 갈래별 허용(설정 메뉴). 꺼진 갈래는 시작하는 곳마다 막아요
    allow: { ambient: true, effect: true, voice: true, chime: true, bell: true },
    weatherStarting: false, seasonStarting: false, suspendTimer: 0,
    // 매니페스트
    manifest: null, baseUrl: null, manifestPromise: null,
    // 재생 중인 층
    state: null, pending: undefined, weatherLayer: null, weatherToken: 0,
    season: null, seasonAuto: true, seasonLayer: null, seasonToken: 0,
    sigVoice: null, synthLayers: new Set(),
    // 기타
    lastChime: 0, voice: null, speakToken: 0, utterances: []
  };
  const cache = new Map(); // url → {status:'loading'|'ok'|'missing', buffer, rms, used, promise, error}

  const synth = (typeof global.speechSynthesis !== 'undefined') ? global.speechSynthesis : null;
  const Utter = global.SpeechSynthesisUtterance || null;

  // ===== 작은 도우미 =====
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const clamp01 = (v) => clamp(Number(v) || 0, 0, 1);
  const volCurve = (v) => v * v; // 사람 귀에 자연스러운 제곱 곡선
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const withTimeout = (p, ms) => Promise.race([p, sleep(ms).then(() => undefined)]); // undefined = 시간 초과

  function makePanner(ctx, pan) {
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; return p; }
    return ctx.createGain();
  }
  // 오디오 파라미터를 지금 값에서 목표값까지 부드럽게(시작 시각 지정 가능)
  function rampTo(param, value, sec, ctx, at) {
    const now = ctx.currentTime, start = Math.max(now, at || now);
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    if (start > now) param.setValueAtTime(param.value, start);
    param.linearRampToValueAtTime(value, start + Math.max(0.02, sec));
  }

  // =====================================================================
  //  1부. 파일 재생 (매니페스트 · 로딩 · 캐시 · 음량 맞춤)
  // =====================================================================

  /** 매니페스트 불러오기: URL(문자열) 또는 객체 */
  function loadManifest(src) {
    S.manifestPromise = (async () => {
      let m = src, from = (global.document && document.baseURI) || '';
      if (typeof src === 'string') {
        const res = await fetch(src, { cache: 'no-cache' });
        if (!res.ok) throw new Error('manifest ' + res.status);
        m = await res.json();
        from = new URL(src, from || undefined).href;
      }
      S.manifest = m || {};
      try { S.baseUrl = new URL(S.manifest.baseUrl || S.manifest.basePath || './', from || undefined).href; } catch (e) { S.baseUrl = S.manifest.baseUrl || ''; }
      if (S.ready) schedulePreload();
      return S.manifest;
    })().catch((err) => {
      console.warn('[WeatherSound] 매니페스트를 불러오지 못해 합성음만 사용합니다:', err && err.message);
      S.manifest = null;
      return null;
    });
    return S.manifestPromise;
  }

  // src 는 문자열 또는 배열(["a.ogg","a.mp3"] = 앞에서부터 차례로 시도).
  // 반환값은 캐시 키로 쓰는 문자열(여러 개면 '|' 로 이음)
  function resolveUrl(src) {
    if (!src) return null;
    const one = (x) => { try { return new URL(x, S.baseUrl || undefined).href; } catch (e) { return (S.baseUrl || '') + x; } };
    return (Array.isArray(src) ? src : [src]).map(one).join('|');
  }

  // 이 브라우저가 재생할 수 있는 형식만 남김(하나도 없으면 전부 시도)
  const MIME = { ogg: 'audio/ogg; codecs="vorbis"', oga: 'audio/ogg', opus: 'audio/ogg; codecs="opus"', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', webm: 'audio/webm' };
  let probe = null;
  function playableFirst(urls) {
    if (!probe && global.document) probe = document.createElement('audio');
    if (!probe || !probe.canPlayType) return urls;
    const ok = urls.filter((u) => {
      const ext = (u.split('?')[0].split('.').pop() || '').toLowerCase();
      return !MIME[ext] || probe.canPlayType(MIME[ext]) !== '';
    });
    return ok.length ? ok : urls;
  }

  // 매니페스트 항목 읽기 → {src, loop, gain, signature, signatureSec, seamless}
  function getEntry(group, key) {
    const raw = S.manifest && S.manifest[group] && S.manifest[group][key];
    if (!raw) return null;
    const e = (typeof raw === 'string') ? { src: raw } : Object.assign({}, raw);
    if (!e.src && e.ambient) Object.assign(e, typeof e.ambient === 'string' ? { src: e.ambient } : e.ambient);
    if (!e.src && (typeof e.loop === 'string' || Array.isArray(e.loop))) { e.src = e.loop; e.loop = true; } // {loop:"파일"} 형식도 허용
    if (!e.src && group === 'ui' && e.signature) { e.src = e.signature.src || e.signature; e.signature = undefined; }
    if (e.loop === null) e.loop = false;
    if (e.loop === undefined) e.loop = group !== 'ui';
    if (e.gain === undefined) e.gain = 1;
    if (typeof e.signature === 'string') e.signature = { src: e.signature };
    return e;
  }

  function decode(ab) {
    return new Promise((res, rej) => {
      const p = S.ctx.decodeAudioData(ab, res, rej); // 콜백형(구형 사파리) + Promise형 모두 대응
      if (p && p.catch) p.catch(rej);
    });
  }

  // 반복 재생 이음매 '딸깍' 방지: 끝 0.5초와 처음 0.5초를 겹쳐 새 버퍼로
  function makeSeamless(buf, fadeSec) {
    const F = Math.floor(Math.min(fadeSec, buf.duration / 4) * buf.sampleRate);
    const len = buf.length - F;
    if (F < 64 || len < F * 2) return buf;
    const out = S.ctx.createBuffer(buf.numberOfChannels, len, buf.sampleRate);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const a = buf.getChannelData(ch), o = out.getChannelData(ch);
      o.set(a.subarray(0, len));
      for (let i = 0; i < F; i++) {
        const w = i / F;
        o[i] = a[i] * Math.sqrt(w) + a[len + i] * Math.sqrt(1 - w);
      }
    }
    return out;
  }

  function measureRms(buf) {
    let sum = 0, n = 0;
    const step = Math.max(1, Math.floor(buf.length / 200000)); // 표본만 훑어 빠르게
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i += step) { sum += d[i] * d[i]; n++; }
    }
    return n ? Math.sqrt(sum / n) : 0;
  }

  /** 파일 하나 불러오기(캐시). 실패하면 null */
  function loadBuffer(url, opts) {
    if (!url || !S.ctx) return Promise.resolve(null);
    let c = cache.get(url);
    if (c) { c.used = Date.now(); return c.promise; }
    c = { status: 'loading', used: Date.now() };
    // 후보 파일을 차례로: 받기 → 디코딩, 실패하면 다음 후보(예: OGG 실패 → MP3)
    const tryList = async (list) => {
      let lastErr = null;
      for (const u of list) {
        try {
          const r = await fetch(u);
          if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + u.split('/').pop());
          const buf = await decode(await r.arrayBuffer());
          c.used_src = u;
          return buf;
        } catch (err) { lastErr = err; }
      }
      throw lastErr || new Error('no source');
    };
    c.promise = tryList(playableFirst(url.split('|')))
      .then((buf) => {
        c.buffer = (opts && opts.loop && opts.seamless !== false) ? makeSeamless(buf, 0.5) : buf;
        c.rms = measureRms(c.buffer);
        c.status = 'ok';
        evict();
        return c.buffer;
      })
      .catch((err) => {
        c.status = 'missing'; c.error = String(err && err.message || err);
        console.info('[WeatherSound] 파일 없음 → 합성음 사용:', url, c.error);
        return null;
      });
    cache.set(url, c);
    return c.promise;
  }

  // 오래 안 쓴 버퍼부터 메모리에서 비움(지금 재생 중인 것은 제외)
  function evict() {
    const ok = [...cache.entries()].filter(([, c]) => c.status === 'ok');
    if (ok.length <= CACHE_LIMIT) return;
    const busy = new Set([S.weatherLayer, S.seasonLayer, S.sigVoice].filter(Boolean).map((l) => l.url));
    ok.sort((a, b) => a[1].used - b[1].used);
    let count = ok.length;
    for (const [url] of ok) {
      if (count <= CACHE_LIMIT) break;
      if (busy.has(url)) continue;
      cache.delete(url); count--;
    }
  }

  // 파일별 최종 gain = manifest gain × 자동 음량 맞춤(0.25~2배)
  function fileGain(url, entryGain, kind) {
    const c = cache.get(url);
    let k = 1;
    if (S.normalize && c && c.rms > 1e-5) k = clamp(TARGET_RMS[kind] / c.rms, 0.25, 2);
    return (entryGain == null ? 1 : entryGain) * k;
  }

  // 백그라운드 미리 불러오기: 첫 터치 직후 몰리지 않게 잠시 뒤, 지금 필요한 소리(딩동·현재 날씨·현재 계절)만 차례로
  let preloadTimer = 0;
  function schedulePreload() {
    clearTimeout(preloadTimer);
    if (!S.manifest || !S.ctx || allOff()) return;
    preloadTimer = setTimeout(() => { preloadTimer = 0; preload(); }, 5000);
    if (preloadTimer && preloadTimer.unref) preloadTimer.unref();
  }
  async function preload() {
    if (!S.manifest || !S.ctx || allOff()) return;
    const jobs = [], seen = new Set();
    const add = (group, key) => {
      const e = getEntry(group, key);
      if (!e) return;
      const list = [{ url: resolveUrl(e.src), loop: e.loop, seamless: e.seamless }];
      if (e.signature) list.push({ url: resolveUrl(e.signature.src), loop: false });
      list.forEach((j) => {
        if (!j.url || seen.has(j.url)) return;
        seen.add(j.url);
        jobs.push(j);
      });
    };
    add('ui', 'chime');
    if (S.state) add('weather', S.state);
    if (S.season) add('season', S.season);
    let count = 0;
    for (const j of jobs) {
      if (count >= CACHE_LIMIT || allOff()) break;
      await loadBuffer(j.url, j);
      count++;
    }
  }

  // ===== 층(layer): 파일 또는 합성 =====
  function fileLayer(buf, url, dest, opts) {
    const ctx = S.ctx;
    const out = ctx.createGain(); out.gain.value = 0; out.connect(dest);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = opts.loop !== false;
    src.connect(out);
    const offset = opts.offset != null ? opts.offset : (src.loop ? Math.random() * buf.duration * 0.5 : 0);
    src.start(opts.at || ctx.currentTime, offset % buf.duration);
    return {
      kind: 'file', url, out,
      stop(when) { try { src.stop(when); } catch (e) { /* 무시 */ } setTimeout(() => { try { out.disconnect(); } catch (e) { /* 무시 */ } }, (when - ctx.currentTime + 0.5) * 1000); }
    };
  }

  function synthLayer(key, dest) {
    const sc = createScene(S.ctx, S.noise, key);
    if (sc.empty) return null;
    sc.out.connect(dest);
    S.synthLayers.add(sc);
    sc.tick(S.ctx.currentTime, S.ctx.currentTime + LOOKAHEAD);
    const stop = sc.stop;
    sc.stop = (when) => {
      stop(when);
      S.synthLayers.delete(sc);
      setTimeout(() => { try { sc.out.disconnect(); } catch (e) { /* 무시 */ } }, (when - S.ctx.currentTime + 0.5) * 1000);
    };
    sc.kind = 'synth';
    return sc;
  }

  function fadeOutLayer(layer, sec) {
    if (!layer) return;
    rampTo(layer.out.gain, 0, sec, S.ctx);
    layer.stop(S.ctx.currentTime + sec + 0.1);
  }

  // =====================================================================
  //  2부. 날씨 · 대표 효과음 · 계절
  // =====================================================================

  function normState(state) {
    if (state == null || state === 'off' || state === 'none') return null;
    if (STATES.indexOf(state) >= 0) return state;
    return toState(state) || undefined;
  }

  /** 대표 효과음 재생 → 차지하는 시간(초) 반환. ambBuf/sigBuf 를 이미 불러왔으면 넘겨 받음 */
  async function playSignatureInner(state, loaded) {
    const ctx = S.ctx;
    const e = getEntry('weather', state);
    let sigBuf = null, sigUrl = null, ambBuf = null, ambUrl = null;
    if (loaded) ({ sigBuf, sigUrl, ambBuf, ambUrl } = loaded);
    else if (e) {
      sigUrl = e.signature ? resolveUrl(e.signature.src) : null;
      ambUrl = resolveUrl(e.src);
      [sigBuf, ambBuf] = await Promise.all([
        sigUrl ? withTimeout(loadBuffer(sigUrl, { loop: false }), LOAD_WAIT_MS) : null,
        sigUrl ? null : withTimeout(loadBuffer(ambUrl, e), LOAD_WAIT_MS)
      ]);
    }
    // 앞 효과음이 아직 나고 있으면 0.4초에 걸쳐 줄이고 정지(연타 겹침 방지)
    if (S.sigVoice) { fadeOutLayer(S.sigVoice, 0.4); S.sigVoice = null; }

    let layer = null, dur = 0, gain = 1;
    if (sigBuf) {                                  // ① 별도 효과음 파일
      dur = Math.min(sigBuf.duration, MAX_SIGNATURE_SEC);
      layer = fileLayer(sigBuf, sigUrl, S.sigBus, { loop: false, offset: 0 });
      gain = fileGain(sigUrl, e.signature.gain != null ? e.signature.gain : Math.min(1, e.gain * 1.2), 'signature');
    } else if (ambBuf && e) {                      // ② 배경음 파일 앞부분
      dur = Math.min(e.signatureSec || DEFAULT_SIGNATURE_SEC, MAX_SIGNATURE_SEC, ambBuf.duration);
      layer = fileLayer(ambBuf, ambUrl, S.sigBus, { loop: false, offset: 0 });
      gain = fileGain(ambUrl, e.gain, 'signature');
    } else {                                       // ③ 합성음 대체
      layer = synthLayer(state, S.sigBus);
      dur = 3; gain = 1.4;
    }
    if (!layer) return 0;
    const t = ctx.currentTime, fo = Math.min(1, dur * 0.3);
    const g = layer.out.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(gain, t + 0.15);            // 갑자기 크지 않게 0.15초 페이드인
    g.setValueAtTime(gain, t + dur - fo);
    g.linearRampToValueAtTime(0, t + dur);                // 끝은 부드럽게
    layer.stop(t + dur + 0.05);
    S.sigVoice = layer;
    setTimeout(() => { if (S.sigVoice === layer) S.sigVoice = null; }, (dur + 0.2) * 1000);
    return dur;
  }

  /** 대표 효과음만 한 번 (배경음은 그대로) */
  function playSignature(state) {
    state = normState(state || S.state);
    if (!fxOn() || !state) return Promise.resolve(0);
    resumeCtx();
    return playSignatureInner(state);
  }

  /** 날씨 바꾸기: 대표 효과음 1회 → 배경음으로 교차 전환 */
  async function setWeather(state, opts) {
    opts = opts || {};
    const st = normState(state);
    if (st === undefined) { console.warn('[WeatherSound] 알 수 없는 날씨:', state); return; }
    if (!S.ready || !S.ctx) { S.pending = st; S.state = st; return; }
    // S.state 는 '지금 날씨'(바라는 값) — 배경 소리가 꺼져 있어도 기억해 두었다가 다시 켜면 그 날씨로 이어요
    const changed = st !== S.state;
    if (!changed && (!st || !ambOn() || S.weatherLayer || S.weatherStarting)) return;
    const ctx = S.ctx;
    const token = ++S.weatherToken;
    S.state = st;
    if (S.seasonAuto) setSeason('auto');            // 오래 켜 둔 칠판도 계절 자동 갱신

    fadeOutLayer(S.weatherLayer, FADE_SEC);         // 이전 배경음 서서히 끄기
    S.weatherLayer = null; S.weatherStarting = false;
    if (!st) { mixSeason(); return; }
    const wantSig = changed && opts.signature !== false && fxOn();   // 효과음은 날씨가 바뀔 때만
    if (!wantSig && !ambOn()) return;               // 둘 다 꺼져 있으면 아무것도 시작하지 않아요
    resumeCtx();
    if (ambOn() && !S.seasonLayer && !S.seasonStarting) startSeason(); // stopAll·다시 켜기 뒤
    S.weatherStarting = ambOn();

    // 파일 불러오기(최대 2.5초 기다림)
    if (S.manifestPromise) await withTimeout(S.manifestPromise, LOAD_WAIT_MS);
    const e = getEntry('weather', st);
    const ambUrl = e ? resolveUrl(e.src) : null;
    const sigUrl = e && e.signature ? resolveUrl(e.signature.src) : null;
    const ambP = ambUrl ? loadBuffer(ambUrl, e) : Promise.resolve(null);
    const [ambBuf, sigBuf] = await Promise.all([
      withTimeout(ambP, LOAD_WAIT_MS),
      sigUrl ? withTimeout(loadBuffer(sigUrl, { loop: false }), LOAD_WAIT_MS) : null
    ]);
    if (token !== S.weatherToken) return;           // 그 사이 다른 날씨가 눌림(또는 소리를 끔)

    // ① 대표 효과음 (계절층은 그동안 살짝 줄임)
    const sigDur = !(wantSig && fxOn()) ? 0
      : await playSignatureInner(st, { sigBuf: sigBuf || null, sigUrl, ambBuf: ambBuf || null, ambUrl });
    if (token !== S.weatherToken) return;
    S.weatherStarting = false;
    if (!ambOn()) return;                           // 배경 소리는 꺼져 있음(효과음만)
    const ambStart = ctx.currentTime + Math.max(0, sigDur - FADE_SEC * 0.75);
    if (sigDur) rampTo(S.seasonBus.gain, seasonMixFor(st) * 0.4, 0.5, ctx);

    // ② 배경음: 파일 → 없으면 합성
    const layer = ambBuf ? fileLayer(ambBuf, ambUrl, S.weatherBus, { loop: true })
      : synthLayer(st, S.weatherBus);
    if (layer) {
      const target = ambBuf ? fileGain(ambUrl, e.gain, 'ambient') : 1;
      layer.out.gain.setValueAtTime(0, ctx.currentTime);
      layer.out.gain.setValueAtTime(0, ambStart);
      layer.out.gain.linearRampToValueAtTime(target, ambStart + FADE_SEC);
      S.weatherLayer = layer;
    }
    mixSeason(ambStart);

    // 파일이 늦게 도착했으면(시간 초과) → 도착 후 합성음에서 파일로 조용히 교체
    if (ambBuf === undefined && ambUrl) {
      ambP.then((buf) => {
        if (!buf || token !== S.weatherToken || !ambOn() || !S.weatherLayer || S.weatherLayer.kind !== 'synth') return;
        const fl = fileLayer(buf, ambUrl, S.weatherBus, { loop: true });
        rampTo(fl.out.gain, fileGain(ambUrl, e.gain, 'ambient'), FADE_SEC, ctx);
        fadeOutLayer(S.weatherLayer, FADE_SEC);
        S.weatherLayer = fl;
      });
    }
  }

  // ----- 계절 -----
  function seasonFromDate(d) {
    let m;
    try { m = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', month: 'numeric' }).format(d)); }
    catch (e) { m = d.getMonth() + 1; }
    if (m >= 3 && m <= 5) return 'spring';
    if (m >= 6 && m <= 8) return 'summer';
    if (m >= 9 && m <= 11) return 'autumn';
    return 'winter';
  }
  function seasonMixFor(state) {
    const mix = Object.assign({}, DEFAULT_SEASON_MIX, (S.manifest && S.manifest.seasonMix) || {});
    const v = mix[state || 'none'];
    return v == null ? 1 : v;
  }
  function mixSeason(at) {
    if (!S.ctx) return;
    rampTo(S.seasonBus.gain, seasonMixFor(S.state), FADE_SEC, S.ctx, at);
  }

  /** 계절 바꾸기: 'spring'|'summer'|'autumn'|'winter'|'auto'(기본)|null(끄기) */
  function setSeason(season) {
    if (season === undefined || season === 'auto') { S.seasonAuto = true; season = seasonFromDate(new Date()); }
    else S.seasonAuto = false;
    if (season !== null && SEASONS.indexOf(season) < 0) { console.warn('[WeatherSound] 알 수 없는 계절:', season); return; }
    if (season === S.season && (S.seasonLayer || S.seasonStarting || !S.ready || !ambOn())) return;
    S.season = season;
    if (S.ready && S.ctx) startSeason();
  }

  async function startSeason() {
    const ctx = S.ctx, token = ++S.seasonToken, season = S.season;
    fadeOutLayer(S.seasonLayer, FADE_SEC);
    S.seasonLayer = null; S.seasonStarting = false;
    if (!season || !ambOn()) return;                // 배경 소리가 꺼져 있으면 시작하지 않아요
    S.seasonStarting = true;
    if (S.manifestPromise) await withTimeout(S.manifestPromise, LOAD_WAIT_MS);
    const e = getEntry('season', season);
    const url = e ? resolveUrl(e.src) : null;
    const buf = url ? await withTimeout(loadBuffer(url, e), LOAD_WAIT_MS) : null;
    if (token !== S.seasonToken) return;
    S.seasonStarting = false;
    if (!ambOn()) return;
    const layer = buf ? fileLayer(buf, url, S.seasonBus, { loop: true }) : synthLayer('season:' + season, S.seasonBus);
    if (!layer) return; // 이 계절은 합성 대체음 없음(조용히)
    rampTo(layer.out.gain, buf ? fileGain(url, e.gain, 'season') : 1, FADE_SEC, ctx);
    S.seasonLayer = layer;
  }

  // =====================================================================
  //  3부. 합성음(대체용) — 파일이 없을 때만 사용
  // =====================================================================

  // 합성 장면별 음량 보정: 오프라인 측정(RMS)으로 서로 비슷한 크기가 되도록 맞춘 값
  // 바람 계열 ≈ 0.04, 비 ≈ 0.035~0.05, 드문 소리(새·종) ≈ 0.015, 계절층은 더 작게
  const SYNTH_TRIM = {
    clear: 2.7, mostly_cloudy: 0.44, cloudy: 0.35, windy: 0.42, dust_bad: 0.21,
    rain: 2.1, shower: 1.7, thunder: 1.6, snow: 3,
    'season:spring': 3, 'season:winter': 5
  };

  function makeNoiseBuffers(ctx) {
    const sr = ctx.sampleRate, len = Math.floor(sr * 4), fade = Math.floor(sr * 0.25);
    function build(gen) {
      const buf = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const raw = new Float32Array(len + fade);
        gen(raw);
        let mean = 0;
        for (let i = 0; i < raw.length; i++) mean += raw[i];
        mean /= raw.length;
        let peak = 1e-9;
        for (let i = 0; i < raw.length; i++) { raw[i] -= mean; peak = Math.max(peak, Math.abs(raw[i])); }
        const k = 0.9 / peak, out = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) out[i] = raw[i] * k;
        for (let i = 0; i < fade; i++) { const a = i / fade; out[i] = (raw[i] * Math.sqrt(a) + raw[len + i] * Math.sqrt(1 - a)) * k; }
      }
      return buf;
    }
    return {
      white: build((d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }),
      pink: build((d) => { // Paul Kellet 방식
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < d.length; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
          b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
          d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
        }
      }),
      brown: build((d) => { let b = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b; } })
    };
  }

  function noiseSource(ctx, buf, t) {
    const s = ctx.createBufferSource();
    s.buffer = buf; s.loop = true;
    s.start(t, Math.random() * buf.duration * 0.9);
    return s;
  }

  // 합성 장면: key = 날씨 상태 또는 'season:계절'
  function createScene(ctx, noise, key) {
    const out = ctx.createGain();
    out.gain.value = 0;
    const bus = ctx.createGain();            // 장면별 음량 보정(SYNTH_TRIM)
    bus.gain.value = SYNTH_TRIM[key] || 1;
    bus.connect(out);
    const t0 = ctx.currentTime, sources = [], series = [];
    const keep = (n) => { sources.push(n); return n; };

    function wind(o) { // 잡음 → 필터 → 게인 + 느린 LFO 2개(바람결)
      let node = keep(noiseSource(ctx, noise[o.noise || 'brown'], t0));
      if (o.hp) { const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = o.hp; node.connect(hp); node = hp; }
      const f = ctx.createBiquadFilter();
      f.type = o.type || 'lowpass'; f.frequency.value = o.freq; f.Q.value = (o.q != null) ? o.q : 0.7;
      node.connect(f);
      const g = ctx.createGain(); g.gain.value = o.gain;
      f.connect(g); g.connect(bus);
      const rate = o.lfo || 0.08;
      const l1 = keep(ctx.createOscillator()); l1.frequency.value = rate;
      const d1 = ctx.createGain(); d1.gain.value = o.freq * (o.sweep != null ? o.sweep : 0.35);
      l1.connect(d1); d1.connect(f.frequency); l1.start(t0);
      const l2 = keep(ctx.createOscillator()); l2.frequency.value = rate * 0.63;
      const d2 = ctx.createGain(); d2.gain.value = o.gain * (o.sway != null ? o.sway : 0.4);
      l2.connect(d2); d2.connect(g.gain); l2.start(t0);
    }
    function every(minGap, maxGap, fn, first) {
      series.push({ next: t0 + (first != null ? first : rand(minGap, maxGap)), gap: () => rand(minGap, maxGap), fn });
    }
    function poisson(perSec, fn) {
      series.push({ next: t0 + rand(0, 1 / perSec), gap: () => -Math.log(1 - Math.random()) / perSec, fn });
    }
    function chirp(t, f, pan, peak) { // FM 새 지저귐
      const car = ctx.createOscillator(); car.type = 'sine';
      car.frequency.setValueAtTime(f * 0.85, t);
      car.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.05);
      car.frequency.exponentialRampToValueAtTime(f * 0.95, t + 0.11);
      const mod = ctx.createOscillator(); mod.frequency.value = rand(28, 45);
      const md = ctx.createGain(); md.gain.value = f * 0.06;
      mod.connect(md); md.connect(car.frequency);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(peak, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      const p = makePanner(ctx, pan);
      car.connect(env); env.connect(p); p.connect(bus);
      car.start(t); mod.start(t); car.stop(t + 0.16); mod.stop(t + 0.16);
    }
    function birdPhrase(t) {
      const base = rand(2200, 3100), pan = rand(-0.6, 0.6), n = 1 + Math.floor(Math.random() * 3);
      let tt = t;
      for (let i = 0; i < n; i++) { chirp(tt, base * rand(0.95, 1.08), pan, rand(0.018, 0.03)); tt += rand(0.13, 0.22); }
    }
    function drop(t, o) { // 빗방울: 짧은 잡음 조각 → 대역 필터
      const s = ctx.createBufferSource(); s.buffer = noise.white;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rand(o.lo, o.hi); bp.Q.value = rand(4, 10);
      const env = ctx.createGain(), dur = rand(0.02, 0.05);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(rand(o.min, o.max), t + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const p = makePanner(ctx, rand(-0.8, 0.8));
      s.connect(bp); bp.connect(env); env.connect(p); p.connect(bus);
      s.start(t, rand(0, 3)); s.stop(t + dur + 0.02);
    }
    function bell(t, f, pan, peak) { // 반짝 종소리
      const p = makePanner(ctx, pan); p.connect(bus);
      [[1, 1, 1.8], [2.76, 0.25, 0.6]].forEach(([mul, amt, decay]) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mul;
        const e = ctx.createGain();
        e.gain.setValueAtTime(0.0001, t);
        e.gain.exponentialRampToValueAtTime(peak * amt, t + 0.008);
        e.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        o.connect(e); e.connect(p); o.start(t); o.stop(t + decay + 0.05);
      });
    }
    function sparkle(t) {
      const scale = [1046.5, 1174.7, 1318.5, 1568.0, 1760.0], pan = rand(-0.5, 0.5);
      bell(t, pick(scale), pan, rand(0.012, 0.02));
      if (Math.random() < 0.35) bell(t + 0.2, pick(scale), pan, rand(0.008, 0.014));
    }
    function hum(freq, gain) { // 낮은 웅웅거림
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
      const g = ctx.createGain(); g.gain.value = gain;
      [freq, freq * 1.007].forEach((fr) => { const o = keep(ctx.createOscillator()); o.type = 'triangle'; o.frequency.value = fr; o.connect(lp); o.start(t0); });
      lp.connect(g); g.connect(bus);
    }
    function rumble(t) { // 먼 천둥: 아주 천천히 커졌다 작아지는 낮은 울림(놀라지 않게)
      const s = ctx.createBufferSource(); s.buffer = noise.brown;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140;
      const e = ctx.createGain();
      e.gain.setValueAtTime(0, t);
      e.gain.linearRampToValueAtTime(0.18, t + 1.2);
      e.gain.linearRampToValueAtTime(0, t + 4);
      s.connect(lp); lp.connect(e); e.connect(bus);
      s.start(t, rand(0, 3)); s.stop(t + 4.1);
    }

    let empty = false;
    switch (key) {
      case 'clear':
        wind({ noise: 'pink', type: 'bandpass', freq: 900, q: 0.5, gain: 0.05, lfo: 0.07, sway: 0.5 });
        every(3, 8, birdPhrase, rand(0.2, 0.8));
        break;
      case 'mostly_cloudy':
        wind({ noise: 'brown', freq: 700, q: 0.6, gain: 0.32, lfo: 0.07, sway: 0.45 });
        every(8, 15, birdPhrase, rand(1, 2));
        break;
      case 'cloudy':
        wind({ noise: 'brown', freq: 380, q: 0.8, gain: 0.42, lfo: 0.09, sweep: 0.4, sway: 0.5 });
        break;
      case 'windy':
        wind({ noise: 'brown', freq: 650, q: 1.2, gain: 0.45, lfo: 0.13, sweep: 0.6, sway: 0.6 });
        wind({ noise: 'pink', type: 'bandpass', freq: 1200, q: 1.5, gain: 0.03, lfo: 0.11, sweep: 0.5, sway: 0.7 });
        break;
      case 'rain':
        wind({ noise: 'white', hp: 500, freq: 4500, q: 0.5, gain: 0.035, lfo: 0.05, sweep: 0.15, sway: 0.2 });
        poisson(7, (t) => drop(t, { lo: 1800, hi: 5000, min: 0.04, max: 0.1 }));
        break;
      case 'shower':
      case 'thunder':
        wind({ noise: 'white', hp: 300, freq: 3500, q: 0.5, gain: 0.06, lfo: 0.06, sweep: 0.2, sway: 0.25 });
        wind({ noise: 'pink', freq: 700, q: 0.6, gain: 0.05, lfo: 0.04, sway: 0.3 });
        poisson(18, (t) => drop(t, { lo: 1200, hi: 4500, min: 0.04, max: 0.11 }));
        if (key === 'thunder') every(9, 16, rumble, 0.3);
        break;
      case 'snow':
        wind({ noise: 'pink', type: 'bandpass', freq: 1800, q: 0.7, gain: 0.03, lfo: 0.05, sway: 0.5 });
        every(4, 9, sparkle, rand(0.3, 1));
        break;
      case 'dust_bad':
        wind({ noise: 'brown', freq: 180, q: 0.7, gain: 0.5, lfo: 0.05, sweep: 0.3, sway: 0.35 });
        hum(98, 0.012);
        break;
      case 'season:spring': // 봄: 작은 새 합창(조용히) + 산들바람
        wind({ noise: 'pink', type: 'bandpass', freq: 1000, q: 0.5, gain: 0.025, lfo: 0.06, sway: 0.5 });
        every(2, 5, birdPhrase, rand(2, 4));
        break;
      case 'season:winter': // 겨울: 차갑고 가는 바람
        wind({ noise: 'pink', type: 'bandpass', freq: 2200, q: 2, gain: 0.02, lfo: 0.05, sweep: 0.4, sway: 0.6 });
        break;
      default: // season:summer / season:autumn 은 실제 파일 사용(합성 대체 없음)
        empty = true;
    }

    return {
      key, out, empty,
      tick(from, to) {
        for (const s of series) {
          while (s.next < to) {
            if (s.next >= from - 0.05) s.fn(Math.max(s.next, from));
            s.next += s.gap();
          }
        }
      },
      stop(when) {
        for (const n of sources) { try { n.stop(when); } catch (e) { /* 이미 멈춤 */ } }
        series.length = 0;
      }
    };
  }

  function synthChime() {
    const ctx = S.ctx, t = ctx.currentTime + 0.01;
    const tone = (start, f) => {
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, start);
      e.gain.exponentialRampToValueAtTime(0.16, start + 0.012);
      e.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      e.connect(S.fxBus);
      [[1, 1], [2, 0.12], [3, 0.04]].forEach(([mul, amt]) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mul;
        const g = ctx.createGain(); g.gain.value = amt;
        o.connect(g); g.connect(e); o.start(start); o.stop(start + 0.95);
      });
    };
    tone(t, 659.25);        // 딩(미)
    tone(t + 0.28, 523.25); // 동(도)
  }

  // =====================================================================
  //  4부. 오디오 그래프 · 공통
  // =====================================================================
  // weatherBus ┐
  // seasonBus  ├→ ambientBus → duck(음성 중 줄임) ┐
  // sigBus     ┘                fxBus(딩동) ─────┼→ master(음량·음소거) → 소프트 리미터 → 스피커
  function buildGraph(ctx) {
    const g = () => ctx.createGain();
    const weatherBus = g(), seasonBus = g(), sigBus = g(), ambientBus = g(), duck = g(), fxBus = g(), master = g();
    const limiter = ctx.createWaveShaper();
    const n = 4096, curve = new Float32Array(n); // 0.4까지는 그대로, 그 위는 눌러서 최대 0.7
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a <= 0.4 ? a : 0.4 + 0.3 * Math.tanh((a - 0.4) / 0.3));
    }
    limiter.curve = curve;
    master.gain.value = 0;
    seasonBus.gain.value = 1;
    weatherBus.connect(ambientBus); seasonBus.connect(ambientBus); sigBus.connect(ambientBus);
    ambientBus.connect(duck); duck.connect(master); fxBus.connect(master);
    master.connect(limiter); limiter.connect(ctx.destination);
    return { weatherBus, seasonBus, sigBus, ambientBus, duck, fxBus, master };
  }

  function applyMaster(sec) {
    if (!S.ctx) return;
    rampTo(S.master.gain, S.muted ? 0 : volCurve(S.volume), sec, S.ctx);
  }
  function tick() {
    if (!S.ctx) return;
    const now = S.ctx.currentTime;
    S.synthLayers.forEach((sc) => sc.tick(now, now + LOOKAHEAD));
  }
  // 소리가 모두 꺼져 있으면 깨우지 않아요(화면 전환·터치·날씨 갱신이 다시 켜지 않게)
  function resumeCtx() {
    if (allOff()) return Promise.resolve();
    clearTimeout(S.suspendTimer);
    if (S.ctx && S.ctx.state !== 'running' && S.ctx.state !== 'closed') return S.ctx.resume().catch(() => {});
    return Promise.resolve();
  }

  // ----- 소리 설정(갈래별 허용) -----
  function ambOn() { return S.ready && !!S.ctx && !S.muted && S.allow.ambient; }
  function fxOn() { return S.ready && !!S.ctx && !S.muted && S.allow.effect; }
  function allOff() { const a = S.allow; return S.muted || (!a.ambient && !a.effect && !a.voice && !a.chime && !a.bell); }

  function stopVoice() {
    S.speakToken++;
    if (synth) { try { synth.cancel(); } catch (e) { /* 무시 */ } }
    if (S.clipAudio) { try { S.clipAudio.pause(); } catch (e) { /* 무시 */ } S.clipAudio = null; }
    if (S.ctx) unduck();
  }
  // 배경(날씨·계절 반복음)을 멈춤 — 바라는 날씨·계절(S.state, S.season)은 기억해요
  function stopAmbient(sec) {
    S.weatherToken++; S.seasonToken++;              // 불러오는 중인 배경음도 취소
    S.weatherStarting = false; S.seasonStarting = false;
    if (!S.ctx) return;
    fadeOutLayer(S.weatherLayer, sec); S.weatherLayer = null;
    fadeOutLayer(S.seasonLayer, sec); S.seasonLayer = null;
  }
  // 배경 소리를 다시 켤 때: 지금 날씨·계절 배경음 이어 틀기(효과음 없이 서서히)
  function syncAmbient() {
    if (!ambOn()) return;
    if (S.seasonAuto) S.season = seasonFromDate(new Date());
    if (S.season && !S.seasonLayer && !S.seasonStarting) startSeason();
    if (S.state && !S.weatherLayer && !S.weatherStarting) setWeather(S.state, { signature: false });
    else mixSeason();
  }
  // 설정을 소리에 반영: 꺼진 갈래는 지금 나는 소리까지 바로 멈춤
  function applyGates(fast) {
    if (S.muted || !S.allow.voice) stopVoice();
    if (!S.ctx) return;
    if ((S.muted || !S.allow.effect) && S.sigVoice) { fadeOutLayer(S.sigVoice, 0.15); S.sigVoice = null; }
    if (!ambOn()) stopAmbient(0.3);
    applyMaster(S.muted ? 0.3 : (fast ? 0.25 : 1.5));
    clearTimeout(S.suspendTimer);
    if (allOff()) {
      // 줄어드는 소리가 끝난 뒤 AudioContext 를 멈춰요(스피커로 아무것도 안 나가게)
      S.suspendTimer = setTimeout(() => { if (allOff() && S.ctx && S.ctx.state === 'running') S.ctx.suspend().catch(() => {}); }, 450);
    } else {
      resumeCtx().then(syncAmbient);
      schedulePreload(); // 꺼 둔 채 시작했다가 켜면 그때 미리 받아요(이미 받은 것은 다시 받지 않아요)
    }
  }
  function configure(p) {
    p = p || {};
    if (p.volume != null) S.volume = clamp01(p.volume);
    if (p.master != null) S.muted = !p.master;
    Object.keys(S.allow).forEach((k) => { if (p[k] != null) S.allow[k] = !!p[k]; });
    if (S.ready) applyGates(false);
  }

  // =====================================================================
  //  5부. 음성 안내 (speechSynthesis)
  // =====================================================================
  // 목소리 고르기·순위는 js/voice.js(JMVoice)가 맡아요. 없으면 간단 순위로.
  const JV = () => global.JMVoice || null;
  function pickVoice() {
    if (!synth) return null;
    if (JV()) { const c = JV().chosen(); return c ? c.voice : null; }
    const ko = (synth.getVoices() || []).filter((v) => /^ko/i.test(String(v.lang || '').replace('_', '-')));
    if (!ko.length) return null;
    const score = (v) => {
      const nm = v.name || '';
      if (/natural|online/i.test(nm)) return 4;   // Edge 고품질
      if (/google/i.test(nm)) return 3;           // 크롬 구글
      if (/heami/i.test(nm)) return 0;            // 윈도 옛 목소리(기계음)
      return 1;
    };
    return ko.sort((a, b) => score(b) - score(a))[0];
  }
  function refreshVoice() { S.voice = pickVoice(); }

  const HOURS_NATIVE = ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두',
    '열세', '열네', '열다섯', '열여섯', '열일곱', '열여덟', '열아홉', '스무', '스물한', '스물두', '스물세', '스물네'];

  function normalizeForSpeech(text) {
    if (JV()) return JV().clean(text); // 기호·단위를 사람 말로("13시"→"오후 1시", "-2°"→"영하 2도")
    return String(text)
      .replace(/[-−]\s?(\d+(?:\.\d+)?)\s*(?:도|℃|°C?)/g, '영하 $1도')      // -3도 → 영하 3도
      .replace(/(\d+(?:\.\d+)?)\s*(?:℃|°C?)/g, '$1도')
      .replace(/(\d{1,2})\s*시(?!간)/g, (m, h) => (Number(h) <= 24 ? HOURS_NATIVE[Number(h)] + ' 시' : m)) // 13시 → 열세 시
      .replace(/매우나쁨/g, '매우 나쁨')
      .replace(/구름많음/g, '구름 많음');
  }
  function iyeyo(word) { // 받침에 따라 이에요/예요
    const s = String(word).trim(), c = s.charCodeAt(s.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) return ((c - 0xAC00) % 28) ? '이에요' : '예요';
    if (/[0-9]$/.test(s)) return /[013678]$/.test(s) ? '이에요' : '예요';
    return '이에요';
  }
  const endDot = (s) => { s = String(s).trim(); return /[.!?]$/.test(s) ? s : s + '.'; };
  function tempPhrase(temp) {
    const num = parseFloat(String(temp).replace('−', '-'));
    if (isNaN(num)) return String(temp);
    const v = Math.round(num * 10) / 10;
    return v < 0 ? `영하 ${Math.abs(v)}도` : `${v}도`;
  }

  function duck() { if (S.ctx) S.duck.gain.setTargetAtTime(DUCK_LEVEL, S.ctx.currentTime, 0.15); }
  function unduck() { if (S.ctx) S.duck.gain.setTargetAtTime(1, S.ctx.currentTime, 0.5); }

  const SENTENCE_GAP_MS = 260;   // 문장 사이 쉼(사람이 숨 쉬듯)

  /** 사람 목소리 녹음 틀기(sounds/voice/clips.json 에 적힌 열쇠만) → Promise<boolean> */
  function playClip(url) {
    return new Promise((resolve) => {
      if (!global.Audio) return resolve(false);
      const a = new Audio(url); let done = false;
      const fin = (ok) => { if (done) return; done = true; resolve(ok); };
      a.volume = clamp(S.volume * 1.4, 0.05, 1);
      a.onended = () => fin(true); a.onerror = () => fin(false);
      S.clipAudio = a;
      const p = a.play(); if (p && p.catch) p.catch(() => fin(false));
      setTimeout(() => fin(true), 15000);
    });
  }

  /**
   * 문장 읽기. text: 문자열 또는 {text, key}(JMVoice.line.* 결과)
   * opts: {rate, pitch, voice(JMVoice 목록 항목 · 들어 보기), chime:true(딩동 후 읽기), queue:true, force:true(음소거여도 들어 보기), key}
   */
  function speak(text, opts) {
    opts = Object.assign({}, opts || {});
    let tail = '';
    if (text && typeof text === 'object') { if (!opts.key) opts.key = text.key; tail = text.tail || ''; text = text.text; }
    if (!S.ready || ((S.muted || !S.allow.voice) && !opts.force) || !text) return Promise.resolve(false);
    const token = ++S.speakToken;
    const sentences = JV() ? JV().splitSentences(text)
      : normalizeForSpeech(text).split(/(?<=[.!?。])\s+/).map((s) => s.trim()).filter(Boolean);
    if (!sentences.length || (!synth && !opts.key)) return Promise.resolve(false);
    let delay = 0;
    if (opts.chime) { chime(); delay = 450; }
    if (!opts.queue && synth) synth.cancel();
    if (S.clipAudio) { try { S.clipAudio.pause(); } catch (e) { /* 무시 */ } S.clipAudio = null; }

    // 목소리·빠르기·높이: 설정 메뉴(JMVoice) 값 → 자연스러운 목소리 0.95 / 기계음 0.9
    const vs = JV() ? JV().settings(opts.voice) : null;
    const voice = vs ? vs.voice : (S.voice || null);
    const rate = opts.rate || (vs ? vs.rate : 0.9);
    const pitch = opts.pitch || (vs ? vs.pitch : 1.0);
    const clip = !opts.voice && JV() && opts.key ? JV().clipUrl(opts.key) : '';

    return new Promise((resolve) => {
      let done = false;
      const finish = (ok) => { if (done) return; done = true; if (token === S.speakToken) unduck(); resolve(ok); };
      const sayAll = (list) => {
        if (list) sentences.splice(0, sentences.length, ...list);
        if (token !== S.speakToken || ((S.muted || !S.allow.voice) && !opts.force)) return finish(false);
        if (!synth || !Utter) return finish(false);
        if (!S.voice) refreshVoice();
        try { synth.resume(); } catch (e) { /* 무시 */ }
        duck();
        // 문장마다 하나씩 읽고 짧게 쉬어요(긴 글 끊김 방지 + 자연스러운 쉼)
        let i = 0;
        const next = () => {
          if (token !== S.speakToken || done) return;
          if (i >= sentences.length) return finish(true);
          const s = sentences[i++];
          const u = new Utter(s);
          u.lang = (voice && voice.lang) || 'ko-KR';
          if (voice) u.voice = voice;
          u.rate = rate; u.pitch = pitch;
          u.volume = clamp(S.volume * 1.4, 0.05, 1);
          let moved = false;
          const go = () => { if (moved) return; moved = true; setTimeout(next, SENTENCE_GAP_MS); };
          u.onend = go;
          u.onerror = (e) => { if (e && (e.error === 'interrupted' || e.error === 'canceled')) return finish(false); go(); };
          // onend 가 안 오는 기기 대비(문장 길이로 어림)
          setTimeout(go, (s.length * 0.3 / rate + 2.5) * 1000);
          S.utterances = [u];
          try { synth.speak(u); } catch (e) { go(); }
        };
        next();
      };
      setTimeout(() => { // cancel 직후 speak 무시되는 크롬 버그 회피
        if (token !== S.speakToken) return finish(false);
        if ((S.muted || !S.allow.voice) && !opts.force) return finish(false);
        if (clip) { duck(); playClip(clip).then((ok) => {
          if (token !== S.speakToken) return finish(false);
          if (!ok) return sayAll();                       // 녹음을 못 틀면 기기 목소리로
          if (tail) return setTimeout(() => sayAll(JV().splitSentences(tail)), SENTENCE_GAP_MS); // 녹음 + 과목 이름
          finish(true);
        }); }
        else sayAll();
      }, delay + 60);
    });
  }

  /** info = {dateText:'12월 2일 수요일', hourLabel:'13시'(선택), stateWord:'맑음', temp:3, dust:'좋음', tip:'따뜻하게 입어요.' | [...]} */
  function speakWeather(info, opts) {
    return speak(buildWeatherText(info), opts);
  }
  function buildWeatherText(info) {
    info = info || {};
    if (JV()) return JV().line.weather(Object.assign({ stateWord: (S.state && STATE_WORDS[S.state]) || '' }, info)).text; // 자연스러운 말투(js/voice.js)
    const parts = [];
    if (info.dateText) {
      const d = String(info.dateText).trim();
      parts.push(/요\.?$/.test(d) ? endDot(d) : `오늘은 ${d}${iyeyo(d)}.`);
    }
    const word = info.stateWord || (S.state && STATE_WORDS[S.state]) || '';
    const hasTemp = info.temp !== undefined && info.temp !== null && info.temp !== '';
    if (info.hourLabel) {
      const pred = PREDICATES[word] || (word ? `${word}${iyeyo(word)}` : '');
      if (pred) parts.push(`${info.hourLabel}에는 ${pred}.`);
      if (hasTemp) parts.push(`${tempPhrase(info.temp)}예요.`);
    } else {
      if (word) parts.push(`지금 날씨는 ${word}${iyeyo(word)}.`);
      if (hasTemp) parts.push(`기온은 ${tempPhrase(info.temp)}예요.`);
    }
    if (info.dust) parts.push(`미세먼지는 ${info.dust}${iyeyo(info.dust)}.`);
    (Array.isArray(info.tip) ? info.tip : (info.tip ? [info.tip] : [])).forEach((t) => parts.push(endDot(t)));
    return parts.join(' ');
  }

  // =====================================================================
  //  6부. 공개 함수
  // =====================================================================

  /** 첫 터치 안에서 호출. opts: {manifest: 'sounds/manifest.json' | 객체, volume, normalize} */
  function init(opts) {
    opts = opts || {};
    if (opts.volume != null) S.volume = clamp01(opts.volume);
    if (opts.normalize != null) S.normalize = !!opts.normalize;
    if (opts.manifest && !S.manifestPromise) loadManifest(opts.manifest);
    if (S.ready) return resumeCtx().then(() => !!S.ctx);

    const AC = global.AudioContext || global.webkitAudioContext;
    if (AC) { // 반드시 터치 처리 안에서 동기적으로 생성
      try { S.ctx = new AC({ latencyHint: 'playback' }); } catch (e) { S.ctx = new AC(); }
      Object.assign(S, buildGraph(S.ctx));
      S.noise = makeNoiseBuffers(S.ctx);
      const b = S.ctx.createBufferSource(); // iOS 잠금 해제용 무음 1샘플
      b.buffer = S.ctx.createBuffer(1, 1, S.ctx.sampleRate);
      b.connect(S.ctx.destination); b.start(0);
      S.timer = setInterval(tick, TICK_MS);
      if (global.document && document.addEventListener) {
        document.addEventListener('visibilitychange', () => { if (!document.hidden) resumeCtx(); });
      }
    }
    if (synth && Utter) {
      try { const u = new Utter(' '); u.volume = 0; u.lang = 'ko-KR'; synth.speak(u); } catch (e) { /* 무시 */ }
      refreshVoice();
      if (synth.addEventListener) synth.addEventListener('voiceschanged', refreshVoice);
      else synth.onvoiceschanged = refreshVoice;
    }
    if (opts.prefs) configure(opts.prefs);      // 설정을 먼저(꺼져 있으면 처음부터 아무 소리도 시작하지 않게)
    S.ready = true;
    applyMaster(1.5); // 켤 때도 서서히(꺼져 있으면 0)
    if (S.manifest) schedulePreload();
    if (S.season === null && S.seasonAuto) S.season = seasonFromDate(new Date());
    if (S.ctx) {
      startSeason();                            // 배경 소리가 꺼져 있으면 안에서 멈춰요
      if (S.pending !== undefined) { const p = S.pending; S.pending = undefined; S.state = null; setWeather(p); }
      else mixSeason();
      applyGates(false);                        // 모두 꺼져 있으면 AudioContext 멈춤
    }
    return resumeCtx().then(() => !!S.ctx);
  }

  /** 딩동: ui.chime 파일이 준비되어 있으면 파일, 아니면 합성. opts.kind: 'button'(기본, 버튼 소리) | 'bell'(수업 종) */
  function chime(opts) {
    const kind = opts && opts.kind === 'bell' ? 'bell' : 'chime';
    if (!S.ready || !S.ctx || S.muted || !S.allow[kind]) return;
    const nowMs = Date.now();
    if (nowMs - S.lastChime < 150) return; // 연타 겹침 방지
    S.lastChime = nowMs;
    resumeCtx();
    const e = getEntry('ui', 'chime'), url = e && resolveUrl(e.src), c = url && cache.get(url);
    if (c && c.status === 'ok') {
      const src = S.ctx.createBufferSource(); src.buffer = c.buffer;
      const g = S.ctx.createGain(); g.gain.value = fileGain(url, e.gain, 'chime');
      src.connect(g); g.connect(S.fxBus); src.start();
      c.used = nowMs;
    } else {
      synthChime();
      if (url && !c) loadBuffer(url, { loop: false }); // 다음 번엔 파일로
    }
  }

  function setVolume(v) { S.volume = clamp01(v); applyMaster(0.25); if (S.clipAudio) S.clipAudio.volume = clamp(S.volume * 1.4, 0.05, 1); }

  /** 음소거(= 모두 끄기): 끌 때는 빠르게(0.3초) 지금 나는 소리까지 멈춤, 켤 때는 천천히(1.5초) */
  function mute(on) {
    S.muted = !!on;
    if (S.ready) applyGates(false); else if (S.muted) stopVoice();
  }

  /** 모든 소리 서서히 끄기(배경·계절·효과음) + 음성 중단 */
  function stopAll() {
    if (synth) { S.speakToken++; synth.cancel(); }
    if (S.clipAudio) { try { S.clipAudio.pause(); } catch (e) { /* 무시 */ } S.clipAudio = null; }
    if (!S.ctx) { S.state = null; S.pending = undefined; return; }
    unduck();
    S.weatherToken++; S.seasonToken++;
    fadeOutLayer(S.sigVoice, 1.5); S.sigVoice = null;
    fadeOutLayer(S.weatherLayer, FADE_SEC); S.weatherLayer = null;
    fadeOutLayer(S.seasonLayer, FADE_SEC); S.seasonLayer = null;
    S.state = null;
  }

  /** 한글 날씨 낱말 → 상태 키 */
  function toState(word) {
    const w = String(word || '').replace(/\s/g, '');
    if (STATES.indexOf(w) >= 0) return w;
    if (/천둥|번개|뇌우/.test(w)) return 'thunder';
    if (/소나기/.test(w)) return 'shower';
    if (/눈/.test(w) && !/비/.test(w)) return 'snow';
    if (/비|빗/.test(w)) return 'rain';
    if (/미세먼지|황사|나쁨/.test(w)) return 'dust_bad';
    if (/바람|강풍/.test(w)) return 'windy';
    if (/구름많/.test(w)) return 'mostly_cloudy';
    if (/흐림|흐려/.test(w)) return 'cloudy';
    if (/맑/.test(w)) return 'clear';
    return null;
  }

  /** 상태 보기(데모·점검용) */
  function getStatus() {
    const files = [];
    if (S.manifest) {
      const push = (group, key, role, src) => {
        const url = resolveUrl(src), c = cache.get(url);
        files.push({ group, key, role, src: Array.isArray(src) ? src.join(' → ') : src, url, status: c ? c.status : 'idle',
          used: c && c.used_src ? c.used_src.split('/').pop() : null, error: c && c.error });
      };
      ['weather', 'season', 'ui'].forEach((group) => {
        Object.keys(S.manifest[group] || {}).forEach((key) => {
          const e = getEntry(group, key);
          if (!e) return;
          push(group, key, group === 'ui' ? 'ui' : 'ambient', e.src);
          if (e.signature) push(group, key, 'signature', e.signature.src);
        });
      });
    }
    return {
      ready: S.ready, audio: S.ctx ? S.ctx.state : 'none', state: S.state, season: S.season,
      seasonAuto: S.seasonAuto, muted: S.muted, allow: Object.assign({}, S.allow), volume: S.volume, voice: S.voice ? S.voice.name : null,
      master: S.master ? S.master.gain.value : null,
      manifest: !!S.manifest,
      weatherLayer: S.weatherLayer ? S.weatherLayer.kind : null,
      seasonLayer: S.seasonLayer ? S.seasonLayer.kind : null,
      files
    };
  }

  // 테스트용(오프라인 렌더링으로 합성음 크기 측정)
  const _test = {
    renderScene(key, seconds, sampleRate) {
      const sr = sampleRate || 44100;
      const OAC = global.OfflineAudioContext || global.webkitOfflineAudioContext;
      const ctx = new OAC(2, Math.floor(sr * seconds), sr);
      const sc = createScene(ctx, makeNoiseBuffers(ctx), key);
      sc.out.gain.value = 1; sc.out.connect(ctx.destination); sc.tick(0, seconds);
      return ctx.startRendering();
    },
    normalizeForSpeech, iyeyo, tempPhrase, seasonFromDate,
    buildSentences: (info) => normalizeForSpeech(buildWeatherText(info)), // 읽을 문장 미리 보기
    cache
  };

  const api = {
    init, configure, loadManifest, setWeather, playSignature, setSeason, speak, speakWeather, buildWeatherText, chime,
    setVolume, mute, stopAll, toState, getStatus,
    isReady: () => S.ready, isMuted: () => S.muted, getState: () => S.state, getSeason: () => S.season,
    getVolume: () => S.volume, getVoiceName: () => (S.voice ? S.voice.name : null),
    STATES: STATES.slice(), SEASONS: SEASONS.slice(), STATE_WORDS: Object.assign({}, STATE_WORDS),
    _test
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.WeatherSound = api;
})(typeof window !== 'undefined' ? window : globalThis);
