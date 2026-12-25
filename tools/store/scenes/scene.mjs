// 그림 틀 → 상황판 장면 설정. 물건 자리(신호등·간판)는 모든 틀이 같아요.
import { TEMPLATES } from './draw.mjs';
const dir = (id) => 'schools/tpl/' + id + '/';
export const sceneJson = (id) => {
  const u = dir(id) + 'engine/plate_{plate}.webp';
  return {
    todPlates: { dawn: u, day: u, sunset: u, night: dir(id) + 'engine/plate_night.webp' },
    plateMap: { clear: 'clear', mostly_cloudy: 'clear', dust_bad: 'clear', cloudy: 'cloudy', rain: 'cloudy', shower: 'cloudy', snow: 'snow' },
    nightLights: null,
    neon: { pngBox: { x: 52, y: 164.5, w: 388, h: 103 }, textRect: { x: 92.5, y: 200, w: 307, h: 32.3 }, emblemCx: 466 } // 날짜·시계 간판 두 개가 왼쪽 벽 위에 나란히(마크를 가리지 않게)
  };
};
/** 학교 카드의 scene 칸 */
export const sceneCard = (id) => ({ tpl: id, json: dir(id) + 'scene.json', img: {}, horizon: 0.18, sky: null, ground: null, roof: TEMPLATES[id].roofline, layout: { hideGalleryDoor: true }, credit: '학교 그림: 지구별 LAB 그림 틀 「' + TEMPLATES[id].name + '」' });
