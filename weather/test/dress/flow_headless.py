#!/usr/bin/env python3
"""「오늘 뭐 입을까?」 헤드리스 흐름 시험 — ?mockweather 6가지 × 캐릭터(정이·무니 — 율이·별이는 config.js dressUp.kids 로 켜면 ?dresskids=1 과 함께 시험해요)
   창밖(4칸 = 기온 공용 모듈) → 누가 나갈까요 → 현관(그대로 나가기: 피드백 = 규칙 결과) → 다시 입어 볼래요 → 정답대로 입기(크게 보기 카드 → 입혀 줄래요) → 「딱 좋아요!」
   + 옷 크게 보기 카드 · 입히는 모습 · 비교 줄 · 다른 옷 볼래요 · 벗기 · 끌어서 입히기 · 바로 입히기 설정 · 애니메이션 줄이기(motion_tests)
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

async def wait_idle(pg, ms=4000):
    for _ in range(ms // 50):
        if not await pg.evaluate("() => JMDressUp.current.busy()"): return True
        await pg.wait_for_timeout(50)
    return False

async def wear_item(pg, k):
    """옷 칸 누르기 → (크게 보기 카드) 입혀 줄래요 → 다 입을 때까지"""
    await pg.click(f'.du-item[data-k="{k}"]', force=True)
    await pg.wait_for_timeout(60)
    if await pg.query_selector('.du-card'):
        await pg.click('.du-card [data-act="wearit"]', force=True)
    return await wait_idle(pg)

async def run(b, wx, who):
    pg = await b.new_page()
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
            ok(await wear_item(pg, k), f'{tag} {k} 입히기 끝남')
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
        await pg.click(f'.du-item[data-k="{k0}"]', force=True); await wait_idle(pg)
        s2 = await state(pg)
        ok(k0 not in s2['worn'] and s2['said'][-1].endswith('접었어요' if k0 == 'umbrella' else '벗었어요'), f'{tag} 다시 누르면 벗기 {k0} {s2["said"][-1]}')
        await wear_item(pg, k0)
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

async def open_closet(b, wx, who, extra='', reduced=False):
    ctx = await b.new_context(viewport={'width': 1920, 'height': 1080}, reduced_motion='reduce' if reduced else 'no-preference')
    pg = await ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script("try{localStorage.removeItem('jm-weather.dressUp')}catch(e){}")
    await pg.goto(f'{BASE}?dressup=1&mockweather={wx}&dresschar={who}&dresslevel=all{extra}', wait_until='load')
    await pg.wait_for_selector('.jmdu .du-win', timeout=20000)
    await pg.evaluate("() => JMDressUp.current.go('closet')")
    await pg.wait_for_selector('.du-closet', timeout=5000)
    await pg.wait_for_timeout(500)
    return ctx, pg, errs

async def motion_tests(b):
    """옷 크게 보기 카드 · 입히는 모습 · 비교 줄 · 다른 옷 볼래요 · 벗기 · 끌어서 입히기 · 바로 입히기 설정 · 애니메이션 줄이기"""
    who = 'j'; tag = 'card'
    ctx, pg, errs = await open_closet(b, 'snow', who)
    # 1) 카드 열기
    await pg.click('.du-item[data-k="padding"]', force=True)
    await pg.wait_for_selector('.du-card', timeout=3000); await pg.wait_for_timeout(500)
    c = await pg.evaluate("""() => { const c = document.querySelector('.du-card'), a = c.querySelector('.du-art'), r = a.getBoundingClientRect(), s = JMDressUp.current.state();
      return { name: c.querySelector('.du-card-name').textContent, desc: c.querySelector('.du-card-desc').textContent, h: r.height, cmp: [...c.querySelectorAll('.du-cmp-it b')].map(e => e.textContent), diff: (c.querySelector('.du-diff') || {}).textContent || '',
        img: (a.querySelector('img') || {}).src || '', said: s.said.slice(-1)[0], worn: s.worn } }""")
    ok(c['name'] == '패딩' and c['desc'] == '아주 추운 날 입어요.', f'{tag} 이름·설명 {c["name"]} {c["desc"]}')
    ok(c['h'] >= 540, f'{tag} 그림 높이 무대의 50% 이상 {c["h"]}')
    ok('cards/padding_j.webp' in c['img'], f'{tag} 정이가 입는 실제 패딩 그림 {c["img"]}')
    ok(c['said'].startswith('패딩이에요. 아주 추운 날 입어요.'), f'{tag} 음성 {c["said"]}')
    ok(len(c['cmp']) == 2 and '패딩' in c['cmp'] and '다른 점' in c['diff'], f'{tag} 비교 줄 {c["cmp"]} {c["diff"]}')
    ok('padding' not in c['worn'], f'{tag} 카드만 열면 아직 안 입어요')
    if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'card-padding.png'))
    # 2) 비교 줄에서 다른 옷 누르기 → 그 옷 카드
    other = await pg.evaluate("() => { const b = [...document.querySelectorAll('.du-cmp-it')].find(x => !x.classList.contains('on') && !x.disabled); return b ? b.dataset.cmp : null }")
    if other:
        await pg.click(f'.du-cmp-it[data-cmp="{other}"]', force=True); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("() => JMDressUp.current.card()") == other, f'{tag} 비교 줄 → {other} 카드')
    # 3) 다른 옷 볼래요 → 닫힘, 안 입음
    await pg.click('.du-card [data-act="cardclose"]', force=True); await pg.wait_for_timeout(200)
    s = await state(pg)
    ok(not await pg.query_selector('.du-card') and s['worn'] == ['tshirt', 'shorts'], f'{tag} 다른 옷 볼래요 {s["worn"]}')
    # 4) 입혀 줄래요 → 날아가 입혀져요
    await pg.click('.du-item[data-k="padding"]', force=True); await pg.wait_for_selector('.du-card'); await pg.wait_for_timeout(350)
    await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab')
    ok(await pg.evaluate("() => !!document.activeElement.closest('.du-card')"), f'{tag} 키보드가 카드 안에서만 움직여요')
    await pg.click('.du-card [data-act="wearit"]', force=True)
    await pg.wait_for_timeout(380)
    fly = await pg.query_selector('.du-fly')
    ok(fly is not None, f'{tag} 옷이 캐릭터 쪽으로 날아가요')
    if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'dressing-mid.png'))
    ok(await wait_idle(pg), f'{tag} 입히기 끝남')
    await pg.wait_for_timeout(250)
    s = await state(pg)
    done = await pg.text_content('.du-done') if await pg.query_selector('.du-done') else ''
    ok('padding' in s['worn'] and done == '패딩을 입었어요!' and s['said'][-1] == '패딩을 입었어요!', f'{tag} 입은 상태 {s["worn"]} {done}')
    ok(await pg.evaluate("() => !!document.querySelector('.du-char-slot [data-k=\"padding\"]')"), f'{tag} 캐릭터 그림에 패딩 층')
    if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'dressed.png'))
    # 5) 다시 누르면 벗기(옷걸이로 돌아가요)
    await pg.click('.du-item[data-k="padding"]', force=True); await pg.wait_for_timeout(300)
    ok(await pg.query_selector('.du-fly') is not None, f'{tag} 벗을 때도 옷이 옷걸이로 날아가요')
    await wait_idle(pg); s = await state(pg)
    ok('padding' not in s['worn'] and s['said'][-1] == '패딩을 벗었어요', f'{tag} 벗기 {s["worn"]} {s["said"][-1]}')
    # 6) 끌어서 바로 입히기(입히는 모습도)
    src = await pg.eval_on_selector('.du-item[data-k="scarf"]', 'e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }')
    dst = await pg.eval_on_selector('.du-char-slot', 'e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }')
    await pg.mouse.move(*src); await pg.mouse.down()
    for i in range(1, 16): await pg.mouse.move(src[0] + (dst[0] - src[0]) * i / 15, src[1] + (dst[1] - src[1]) * i / 15); await pg.wait_for_timeout(16)
    await pg.mouse.up(); await pg.wait_for_timeout(200)
    flew = await pg.query_selector('.du-fly') is not None
    await wait_idle(pg); s = await state(pg)
    ok('scarf' in s['worn'] and flew and not await pg.query_selector('.du-card') and s['said'][-1] == '목도리를 둘렀어요!', f'{tag} 끌어서 입히기 {s["worn"]} {flew} {s["said"][-1]}')
    # 7) Escape 로 카드 닫기
    await pg.click('.du-item[data-k="gloves"]', force=True); await pg.wait_for_selector('.du-card')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
    ok(not await pg.query_selector('.du-card') and await pg.query_selector('.jmdu'), f'{tag} Escape 는 카드만 닫아요')
    # 8) 선생님 설정: 크게 보여 주기 끄기(바로 입히기)
    await pg.click('[data-act="settings"]', force=True); await pg.click('[data-card="0"]', force=True); await pg.click('[data-act="pclose"]', force=True)
    await pg.click('.du-item[data-k="gloves"]', force=True); await pg.wait_for_timeout(150)
    nocard = not await pg.query_selector('.du-card')
    await wait_idle(pg); s = await state(pg)
    ok(nocard and 'gloves' in s['worn'] and s['said'][-1] == '장갑을 꼈어요!', f'{tag} 바로 입히기 설정 {s["worn"]}')
    ok(not errs, f'{tag} 오류 없음 {errs[:2]}')
    await ctx.close()
    # 9) 비교 카드 캡처(비 · 무니 · 장화)
    ctx, pg, errs = await open_closet(b, 'rain', 'm')
    await pg.click('.du-item[data-k="boots"]', force=True); await pg.wait_for_selector('.du-card'); await pg.wait_for_timeout(500)
    cm = await pg.eval_on_selector_all('.du-cmp-it b', 'els => els.map(e => e.textContent)')
    ok(cm == ['장화', '털장화'], f'{tag} 장화·털장화 비교 {cm}')
    if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'card-compare.png'))
    await ctx.close()
    # 10) 애니메이션 줄이기: 날아가는 그림 없이 짧게
    ctx, pg, errs = await open_closet(b, 'snow', 'm', reduced=True)
    await pg.click('.du-item[data-k="padding"]', force=True); await pg.wait_for_selector('.du-card')
    await pg.click('.du-card [data-act="wearit"]', force=True); await pg.wait_for_timeout(60)
    nofly = not await pg.query_selector('.du-fly')
    t0 = asyncio.get_event_loop().time(); await wait_idle(pg); dt = asyncio.get_event_loop().time() - t0
    s = await state(pg)
    ok(nofly and dt < 0.8 and 'padding' in s['worn'], f'{tag} 애니메이션 줄이기 {nofly} {dt:.2f}s')
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        fast = await b.new_context(viewport={'width': 1920, 'height': 1080}, reduced_motion='reduce')
        for wx in WX:
            for who in WHO:
                await run(fast, wx, who)
        await fast.close()
        await motion_tests(b)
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
