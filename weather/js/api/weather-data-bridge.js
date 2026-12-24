/*
 * weather-data-bridge.js — 지금 웹앱(app.js, 일반 스크립트)에 실시간 자료를 꽂는 연결부
 * ------------------------------------------------------------------
 * index.html 에서 기존 js/weather-data.js 다음 줄에:
 *   <script type="module" src="js/api/weather-data-bridge.js"></script>
 * 모듈 스크립트는 DOMContentLoaded 전에 실행되므로, app.js 의 start() 보다 먼저
 * window.WeatherData.load 를 실시간 버전으로 바꿉니다(sceneState·mockBoard 등 나머지는 그대로).
 *
 * 점검용 주소: ?state=rain|snow|shower|thunder|cloudy|mostly_cloudy|clear|dust_bad  (지금 칸만 바꿔 보기)
 *              ?mock=1  (예시 자료 강제)   ?fresh=1 (캐시 무시)
 */
import CONFIG from './config.js';
import { getBoardData, peekCachedBoard, toLegacyBoard, condition, iconPath, mockSeries, buildBoard, dustInfo } from './weather-data.js?v=20261224-217'; // ?v= : 자료 층이 바뀌면 함께 올려요(브라우저 캐시)

const STATE_KMA = { clear: [1, 0, false], mostly_cloudy: [3, 0, false], cloudy: [4, 0, false], rain: [4, 1, false], shower: [3, 4, false], snow: [4, 3, false], thunder: [4, 4, true], dust_bad: [1, 0, false] };

function applyOverride(board, q) {
  const st = q.get('state');
  if (!st || !STATE_KMA[st]) return board;
  const [sky, pty, th] = STATE_KMA[st];
  const k = condition(sky, pty, th, null, CONFIG);
  Object.assign(board.current, { state: k.state, word: k.word, kmaIcon: k.kmaIcon, iconPath: iconPath(k.kmaIcon, CONFIG), sky, pty, thunder: th, precipitating: k.precipitating });
  if (st === 'snow') board.current.temp = -1;
  if (st === 'dust_bad') board.dust = dustInfo(96, 41, null, null, CONFIG);
  board.current.sceneState = st === 'thunder' ? 'rain' : st;
  Object.assign(board.hourly[0], { state: k.state, word: k.word, kmaIcon: k.kmaIcon, iconPath: board.current.iconPath, sky, pty, thunder: th, temp: board.current.temp });
  return board;
}

async function load() {
  const q = new URLSearchParams(location.search);
  let board;
  if (q.get('mock') === '1') { const m = mockSeries(new Date(), CONFIG); board = buildBoard(m.weather, m.dust, { cfg: CONFIG }); }
  else board = await getBoardData({ force: q.get('fresh') === '1' });
  board = applyOverride(board, q);
  if (board.errors && board.errors.length) console.warn('[날씨] 자료 경고:', board.errors);
  window.WEATHER_BOARD = board;                 // 새 모양(지켜보기·디버그용)
  return toLegacyBoard(board, CONFIG);          // app.js 가 쓰는 모양
}

// 첫 화면용(바로 돌아와요, 네트워크 안 씀): 30분이 지난 보관 날씨가 있으면 그것으로 먼저 그릴 판. 없으면 null
//   (30분 안의 보관 값은 load() 가 어차피 바로 돌려주니 여기서는 다루지 않아요). app.js 가 이 판을 먼저 그리고 load() 로 새 값을 받아 조용히 바꿔요.
function quick() {
  const q = new URLSearchParams(location.search);
  if (q.get('mock') === '1' || q.get('fresh') === '1' || q.get('quick') === 'off') return null;
  let board = peekCachedBoard();
  if (!board || !board.stale) return null;
  board = applyOverride(board, q);
  window.WEATHER_BOARD = board;
  return toLegacyBoard(board, CONFIG);
}

const old = window.WeatherData || {};
window.WeatherData = Object.assign({}, old, { load, quick, legacyLoad: old.load, getBoardData, peekCachedBoard, CONFIG });
