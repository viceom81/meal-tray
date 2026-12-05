#!/usr/bin/env python3
"""「오늘 뭐 입을까?」 헤드리스 흐름 시험 — ?mockweather 6가지 × 캐릭터(정이·무니 — 율이·별이는 config.js dressUp.kids 로 켜면 ?dresskids=1 과 함께 시험해요)
   창밖(4칸 = 기온 공용 모듈) → 누가 나갈까요 → 현관(그대로 나가기: 피드백 = 규칙 결과) → 다시 입어 볼래요 → 정답대로 입기 → 「딱 좋아요!」
   쓰는 법: (저장소 맨 위에서) python3 -m http.server 8731 &  →  python3 weather/test/dress/flow_headless.py [http://127.0.0.1:8731] [--shots 폴더]
   크롬 경로: 환경 변수 CHROME(기본 /usr/bin/google-chrome)"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].startswith('http') else 'http://127.0.0.1:8731') + '/weather/index.html'
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
WX = ['clear', 'rain', 'snow', 'heat', 'coldwave', 'dust']
KIDS = '--kids' in sys.argv
WHO = (['boy', 'girl'] if KIDS else []) + ['j', 'm']
NAME = {'boy': '율이', 'girl': '별이', 'j': '정이', 'm': '무니'}
GA = {'boy': '율이가', 'girl': '별이가', 'j': '정이가', 'm': '무니가'}
fails, n = [], 0

def ok(c, m):
    global n
    n += 1
    if not c:
        fails.append(m); print('FAIL', m)

async def state(pg):
    return await pg.evaluate("() => { const s = JMDressUp.current.state(); return { phase: s.phase, worn: s.worn, ev: s.ev && { ok: s.ev.ok, kind: s.ev.kind, item: s.ev.item, say: s.ev.say }, items: (s.cplan || s.plan).items, band: s.plan.band, said: s.said, choice: s.choice && s.choice.items, sky: s.sky.kind } }")

async def run(b, wx, who):
    pg = await b.new_page(viewport={'width': 1920, 'height': 1080})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script("try{localStorage.removeItem('jm-weather.dressUp')}catch(e){}")
    await pg.goto(f'{BASE}?dressup=1&mockweather={wx}&dresschar={who}&dresslevel=all' + ('&dresskids=1' if KIDS else ''), wait_until='load')
    await pg.wait_for_selector('.jmdu .du-win', timeout=20000)
    await pg.wait_for_timeout(500)
    tag = f'{wx}/{who}'
    # ① 창밖: 4칸 = 기온 공용 모듈(JMTempBands) · 연습 날씨 표시
    w = await pg.evaluate("() => { const s = JMDressUp.current.state(); return { on: document.querySelector('.du-thermo li.on b').textContent, want: JMTempBands.s4OfBand(s.plan.band).word, badge: document.querySelector('.du-badge').className, sent: document.querySelector('.du-sent').textContent } }")
    ok(w['on'] == w['want'], f'{tag} 4칸 {w}')
    ok('practice' in w['badge'], f'{tag} 연습 날씨 표시')
    if SHOTS and who == 'j' and wx == 'rain': await pg.screenshot(path=os.path.join(SHOTS, 'window.png'))
    # ② 누가 나갈까요
    await pg.keyboard.press('Tab')  # 키보드로도 움직여요
    await pg.click('[data-act="next"]', force=True)
    await pg.wait_for_selector('.du-pick', timeout=5000)
    if SHOTS and who == 'j' and wx == 'clear': await pg.wait_for_timeout(500); await pg.screenshot(path=os.path.join(SHOTS, 'character-pick.png'))
    names = await pg.eval_on_selector_all('.du-pc b', 'els => els.map(e => e.textContent)')
    ok(names == [NAME[w] for w in WHO], f'{tag} 캐릭터 이름 {names}')
    await pg.click(f'.du-pc[data-who="{who}"]', force=True)
    await pg.wait_for_selector('.du-closet', timeout=5000)
    await pg.wait_for_timeout(400)
    s = await state(pg)
    ok(any(GA[who] + ' 나가요' in t for t in s['said']), f'{tag} 이름 조사 {s["said"][-3:]}')
    # ③ 그대로 나가기 → 피드백 = 규칙 결과(부족한 것 하나)
    await pg.click('[data-act="out"]', force=True)
    await pg.wait_for_selector('.du-bubble:not([hidden])', timeout=6000)
    await pg.wait_for_timeout(300)
    s = await state(pg)
    want = await pg.evaluate("() => { const s = JMDressUp.current.state(); const e = JMDressRules.evaluate(s.cplan || s.plan, s.worn, null); return { ok: e.ok, kind: e.kind, item: e.item, say: e.say } }")
    say = await pg.text_content('.du-say')
    res = await pg.get_attribute('.du-out', 'data-result')
    ok(s['ev'] == want, f'{tag} 피드백 = 규칙 {s["ev"]} / {want}')
    ok(say.rstrip('.') == want['say'].rstrip('.'), f'{tag} 말풍선 {say}')
    if want['ok']:  # 필수는 다 갖춘 날(권장만 없음): 「딱 좋아요!」 + 있으면 더 좋은 것 한 가지
        ok(res == 'good' and await pg.query_selector('.du-tip') is not None, f'{tag} 권장만 없으면 딱 좋아요 + 한마디 {res}')
    else:
        ok(res == want['kind'], f'{tag} 장면 {res}')
        ok(await pg.query_selector('.du-retry') is not None, f'{tag} 다시 입어 볼래요 단추')
    body = await pg.text_content('.du-out')
    ok('틀렸' not in body and '점' not in say and '✗' not in body, f'{tag} 벌점·X 없음')
    ok(any(GA[who] + ' 밖으로 나가요' in t for t in s['said']), f'{tag} 나가요 음성')
    if SHOTS and who == 'j' and wx == 'rain': await pg.screenshot(path=os.path.join(SHOTS, 'outside-rain.png'))
    if SHOTS and who == 'm' and wx == 'coldwave': await pg.screenshot(path=os.path.join(SHOTS, 'outside-cold.png'))
    # ④ 다시 입어 볼래요 → 정답(규칙 결과)대로 입기 → 딱 좋아요
    if want['ok']: await pg.evaluate("() => JMDressUp.current.go('closet')")
    else: await pg.click('.du-retry', force=True)
    await pg.wait_for_selector('.du-closet', timeout=5000)
    await pg.wait_for_timeout(450)
    s = await state(pg)
    for k in s['items']:
        on = await pg.evaluate(f"() => {{ const b = document.querySelector('.du-item[data-k=\"{k}\"]'); return b ? b.classList.contains('on') : null }}")
        if on is False:
            await pg.click(f'.du-item[data-k="{k}"]', force=True)
            await pg.wait_for_timeout(60)
    s = await state(pg)
    missing = [k for k in s['items'] if k not in s['worn'] and k not in ('tshirt', 'shorts')]
    ok(not missing, f'{tag} 입을 옷이 칸에 있어요 {missing}')
    if SHOTS and who == 'm' and wx == 'snow': await pg.wait_for_timeout(300); await pg.screenshot(path=os.path.join(SHOTS, 'closet.png'))
    # 다시 누르면 벗기(우산은 접어요) → 다시 입기
    k0 = None
    for k in ('umbrella', 'gloves', 'beanie', 'mask', 'longsleeve'):
        if k in s['worn'] and await pg.query_selector(f'.du-item[data-k="{k}"]'):
            k0 = k; break
    if k0:
        await pg.click(f'.du-item[data-k="{k0}"]', force=True); await pg.wait_for_timeout(80)
        s2 = await state(pg)
        ok(k0 not in s2['worn'] and s2['said'][-1].endswith('접어요' if k0 == 'umbrella' else '벗어요'), f'{tag} 다시 누르면 벗기 {k0} {s2["said"][-1]}')
        await pg.click(f'.du-item[data-k="{k0}"]', force=True); await pg.wait_for_timeout(80)
    await pg.click('[data-act="out"]', force=True)
    await pg.wait_for_selector('.du-bubble:not([hidden])', timeout=6000)
    await pg.wait_for_timeout(300)
    say = await pg.text_content('.du-say')
    res = await pg.get_attribute('.du-out', 'data-result')
    ok(res == 'good' and say == '딱 좋아요!', f'{tag} 정답대로 입으면 딱 좋아요 {res} {say}')
    face = await pg.evaluate("() => { const c = document.querySelector('.du-walker .du-char'); return c && c.dataset.mood }")
    ok(face == 'happy', f'{tag} 웃는 모습 {face}')
    if SHOTS and who == 'j' and wx == 'clear': await pg.screenshot(path=os.path.join(SHOTS, 'outside-good.png'))
    ok(not errs, f'{tag} 오류 없음 {errs[:2]}')
    await pg.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        for wx in WX:
            for who in WHO:
                await run(b, wx, who)
        # 애니메이션 줄이기: prefers-reduced-motion 이면 still
        ctx = await b.new_context(viewport={'width': 1920, 'height': 1080}, reduced_motion='reduce')
        pg = await ctx.new_page()
        await pg.goto(f'{BASE}?dressup=1&mockweather=snow&dresschar=j', wait_until='load')
        await pg.wait_for_selector('.jmdu .du-win', timeout=20000)
        ok(await pg.evaluate("() => document.querySelector('.jmdu').classList.contains('still')"), '애니메이션 줄이기(still)')
        await ctx.close(); await b.close()
    print(('실패 %d / %d' % (len(fails), n)) if fails else '모두 통과 (%d)' % n)
    sys.exit(1 if fails else 0)

asyncio.run(main())
