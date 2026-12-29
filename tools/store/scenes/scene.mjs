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
/** 한 학교만의 그림이면 그 학교 이름(only)과, 그 학교에서 대신할 처음 틀(instead) */
export const ownPart = (id) => (TEMPLATES[id].only ? { only: TEMPLATES[id].only, instead: TEMPLATES[id].instead } : {});
/** 학교 카드의 scene 칸 */
export const sceneCard = (id) => ({ tpl: id, name: TEMPLATES[id].name, ...ownPart(id), markAt: TEMPLATES[id].emblem, json: dir(id) + 'scene.json', img: {}, horizon: 0.18, sky: null, ground: null, roof: TEMPLATES[id].roofline, layout: { hideGalleryDoor: true, ...(TEMPLATES[id].flag ? { flag: TEMPLATES[id].flag } : {}) }, credit: '학교 그림: 지구별 LAB 그림 틀 「' + TEMPLATES[id].name + '」' });
