// 그림 틀 → 상황판 장면 설정. 전광판·신호등 자리는 모든 틀이 같고, 날짜·시계 간판과 마크 자리는 틀마다 달라요.
import { TEMPLATES } from './draw.mjs';
const dir = (id) => 'schools/tpl/' + id + '/';
export const sceneJson = (id) => {
  const [x, y, x2] = TEMPLATES[id].neon;
  const u = dir(id) + 'engine/plate_{plate}.webp';
  return {
    todPlates: { dawn: u, day: u, sunset: u, night: dir(id) + 'engine/plate_night.webp' },
    plateMap: { clear: 'clear', mostly_cloudy: 'clear', dust_bad: 'clear', cloudy: 'cloudy', rain: 'cloudy', shower: 'cloudy', snow: 'snow' },
    nightLights: null,
    neon: { pngBox: { x: x - 194, y, w: 388, h: 103 }, textRect: { x: x - 153.5, y: y + 35.5, w: 307, h: 32.3 }, emblemCx: (x + x2) / 2 } // 두 간판이 emblemCx 를 가운데로 마주 봐요
  };
};
/** 한 학교만의 그림이면 그 학교 이름(only)과, 그 학교에서 대신할 처음 틀(instead). 학교 마크(mark)와 학급명패(sign)는 그 학교가 다른 건물을 골라도 나와요(setup-core.js 의 apply) */
export const ownPart = (id) => (TEMPLATES[id].only ? { only: TEMPLATES[id].only, instead: TEMPLATES[id].instead, ...(TEMPLATES[id].mark ? { mark: { day: dir(id) + 'engine/mark_day.webp', night: dir(id) + 'engine/mark_night.webp' } } : {}), ...(TEMPLATES[id].sign ? { sign: TEMPLATES[id].sign } : {}) } : {});
// 「에이랩」 문: 그 그림의 입구 유리문 가운데 맨 왼쪽 한 짝 [x, y, 너비](그림 좌표, 아래는 y 842). 우체통은 입구 바로 오른쪽 벽 앞 [x, y].
const S6 = { door: [450, 686, 86], box: [796, 758] };
const SPOT = {
  s1: S6, s2: S6, s3: S6, c1: S6, c2: S6, c3: S6,
  t1: { door: [626, 676, 87], box: [990, 758] }, t2: { door: [676, 676, 82], box: [942, 758] }, t3: { door: [636, 676, 82], box: [982, 758] },
  t4: { door: [646, 676, 77], box: [972, 758] }, t5: { door: [646, 676, 82], box: [992, 758] }, t6: { door: [456, 690, 82], box: [788, 758] },
  p1: { door: [306, 706, 72], box: [610, 758] }, p2: { door: [336, 706, 72], box: [656, 758] }, p3: { door: [346, 694, 79], box: [598, 758] }
};
/** 문·우체통 자리 → 상황판 layout. 문은 무대 좌표(그림×1.2, 위로 60), 우체통은 그림 좌표(js/suggest.js 가 바꿔요) */
export const spots = (id) => { const { door: [x, y, w], box } = SPOT[id]; return { alabDoor: { x: Math.round(x * 1.2), y: Math.round(y * 1.2 - 60), w: Math.round(w * 1.2), h: Math.round((842 - y) * 1.2) }, suggestBox: { x: box[0], y: box[1] } }; };
/** 학교 카드의 scene 칸 */
export const sceneCard = (id) => ({ tpl: id, name: TEMPLATES[id].name, ...ownPart(id), markAt: TEMPLATES[id].emblem, json: dir(id) + 'scene.json', img: {}, horizon: 0.18, sky: null, ground: null, roof: TEMPLATES[id].roofline, layout: { ...spots(id), ...(TEMPLATES[id].flag ? { flag: TEMPLATES[id].flag } : {}) }, credit: '학교 그림: 지구별 LAB 그림 틀 「' + TEMPLATES[id].name + '」' });
