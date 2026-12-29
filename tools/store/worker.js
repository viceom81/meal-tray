/* 학교 집의 앱 설치 정보(/app.webmanifest 만 여기로 와요, _routes.json). 여러 학교가 집 하나를 같이 써서, 어느 학교인지 주소에 적힌 대로 만들어 줘요.
 * 그래야 설치한 앱이 「마지막에 연 학교」가 아니라 늘 그 학교로 열려요. 저장하거나 다른 곳에 묻지 않아요. */
const LOOK = /*__LOOK__*/null; // { icons: [그림 이름], color, bg } — build.mjs 가 넣어요
const KEEP = ['s', 'm', 'f', 'n', 'p', 't', 'g', 'b', 'c', 'd', 'v']; // 교실 이름(r)은 여기로 오지 않게 하고, 와도 쓰지 않아요

export function manifest(url) {
  const q = new URL(url).searchParams, name = (q.get('n') || '').trim();
  if (url.length > 3000 || !/^[A-Z]\d{2}\d{7}$/.test(q.get('s') || '') || !q.get('f') || !name || name.length > 14 || /[<>\u0000-\u001f]/.test(name)) return null;
  const go = new URLSearchParams(); for (const k of KEEP) if (q.get(k)) go.set(k, q.get(k));
  const icon = LOOK.icons.includes(q.get('i')) ? q.get('i') : LOOK.icons[0];
  return {
    id: '/app/' + q.get('s'), name: name + ' 상황판', short_name: name, lang: 'ko', start_url: '/?' + go, scope: '/', display: 'standalone',
    background_color: LOOK.bg, theme_color: LOOK.color,
    icons: [192, 512].map((n) => ({ src: `/icons/${icon}-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' }))
  };
}
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/app.webmanifest') return env.ASSETS.fetch(request);
    const m = manifest(request.url);
    return m ? Response.json(m, { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' } }) : new Response('', { status: 404 });
  }
};
