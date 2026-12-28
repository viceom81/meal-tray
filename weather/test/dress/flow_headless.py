#!/usr/bin/env python3
"""「오늘 뭐 입을까?」 헤드리스 흐름 시험 — ?mockweather 6가지 × 캐릭터(정이·무니 · --kids 를 붙이면 율이·별이도 — config.js dressUp.kids = true 라 고르기 화면에는 늘 4명)
   창밖(4칸 = 기온 공용 모듈) → 누가 나갈까요 → 현관(그대로 나가기: 피드백 = 규칙 결과) → 다시 입어 볼래요 → 정답대로 입기(크게 보기 카드 → 입혀 줄래요) → 「딱 좋아요!」
   + 옷 크게 보기 카드 · 입히는 모습 · 비교 줄 · 다른 옷 볼래요 · 벗기 · 끌어서 입히기 · 바로 입히기 설정 · 애니메이션 줄이기(motion_tests)
   쓰는 법: (저장소 맨 위에서) python3 -m http.server 8731 &  →  python3 weather/test/dress/flow_headless.py [http://127.0.0.1:8731] [--shots 폴더]
   크롬 경로: 환경 변수 CHROME(기본 /usr/bin/google-chrome)"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].startswith('http') else 'http://127.0.0.1:8731') + '/weather/index.html'
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
WX = ['clear', 'rain', 'snow', 'heat', 'coldwave', 'dust']
KIDS = '--kids' in sys.argv or '--part' in sys.argv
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
    ok(names == [NAME[w] for w in ['boy', 'girl', 'j', 'm']], f'{tag} 캐릭터 이름 {names}')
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
        ok(k0 not in s2['worn'] and s2['said'][-1].endswith('접어요' if k0 == 'umbrella' else '벗어요'), f'{tag} 다시 누르면 벗기 {k0} {s2["said"][-1]}')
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
    ok('padding' not in s['worn'] and s['said'][-1] == '패딩을 벗어요', f'{tag} 벗기 {s["worn"]} {s["said"][-1]}')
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
    await pg.click('[data-act="settings"]', force=True, delay=1600); await pg.click('[data-card="0"]', force=True); await pg.click('[data-act="pclose"]', force=True)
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
    ok(cm == ['장화', '털부츠'], f'{tag} 장화·털부츠 비교 {cm}')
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

async def click_body_on(pg, k, tries=60):
    """캐릭터 몸에서 그 옷이 보이는 곳을 찾아 눌러요(그림 픽셀 판정) → 「○○을 벗을까요?」"""
    pts = await pg.evaluate("""(k) => { const r = JMDressUp.current.hitRect(k), s = document.querySelector('.du-stage').getBoundingClientRect(), sc = s.width / 1920, out = [];
      if (!r) return out; for (let j = 1; j < 8; j++) for (let i = 1; i < 8; i++) out.push([s.left + (r.x + r.w * i / 8) * sc, s.top + (r.y + r.h * j / 8) * sc]); return out; }""", k)
    for x, y in pts[:tries]:
        await pg.mouse.click(x, y); await pg.wait_for_timeout(40)
        got = await pg.evaluate("() => JMDressUp.current.ask()")
        if got == k: return True
        if got: await pg.keyboard.press('Escape')
    return False

async def undress_tests(b, who):
    tag = 'undress/' + who
    extra = '&dresskids=1' if who in ('boy', 'girl') else ''
    ctx, pg, errs = await open_closet(b, 'snow', who, extra)
    outer = 'padding'; kid = who in ('boy', 'girl'); PAD = '짧은 패딩' if kid else '패딩'   # 율이·별이는 롱패딩과 짧은 패딩을 나눠 불러요
    sock = {'socks'} if kid else set()   # 율이·별이는 양말을 신은 채 시작해요
    await pg.evaluate("() => { for (const k of ['longsleeve', 'pants', 'padding', 'scarf', 'umbrella', 'winterboots']) JMDressUp.current.wear(k) }"); await pg.wait_for_timeout(400)
    strip = await pg.eval_on_selector_all('.du-wi', 'els => els.map(e => e.dataset.k)')
    ok(set(strip) == {'longsleeve', 'pants', 'padding', 'scarf', 'umbrella', 'winterboots'} | sock and len(await pg.query_selector_all('.du-wx')) == len(strip), f'{tag} 입은 옷 줄 {strip}')
    if SHOTS and who == 'j': await pg.screenshot(path=os.path.join(SHOTS, 'undress-strip.png'))
    # 입은 옷 줄 ✕ → 그 옷만
    await pg.click('.du-wx[data-off="scarf"]'); await wait_idle(pg); s = await state(pg)
    ok('scarf' not in s['worn'] and 'padding' in s['worn'] and s['said'][-1] == '목도리를 벗어요', f'{tag} ✕ 목도리 {s["worn"]} {s["said"][-1]}')
    await pg.click('.du-wx[data-off="umbrella"]'); await wait_idle(pg); s = await state(pg)
    ok('umbrella' not in s['worn'] and s['said'][-1] == '우산을 접어요', f'{tag} ✕ 우산은 접어요 {s["said"][-1]}')
    # 겹친 옷: 패딩 안의 긴팔 · 장화 안의 긴바지
    await pg.click('.du-wx[data-off="longsleeve"]'); await pg.wait_for_timeout(150); s = await state(pg)
    ok('longsleeve' in s['worn'] and 'padding' in s['worn'] and s['said'][-1] == f'먼저 {PAD}을 벗어야 해요', f'{tag} 겹친 옷 안내 {s["said"][-1]}')
    await pg.click('.du-wx[data-off="pants"]'); await pg.wait_for_timeout(150); s = await state(pg)
    ok('pants' in s['worn'] and s['said'][-1] == '먼저 털부츠를 벗어야 해요', f'{tag} 장화 안의 바지 {s["said"][-1]}')
    # 몸에서 바로 벗기
    hit = await click_body_on(pg, outer)
    q = await pg.text_content('.du-ask p') if hit else ''
    ok(hit and q == f'{PAD}을 벗을까요?' and await pg.query_selector(f'.du-char-slot .du-hl[data-k="{outer}"]'), f'{tag} 몸에서 누르기 → {q}')
    if SHOTS and who == 'j': await pg.screenshot(path=os.path.join(SHOTS, 'undress-body.png'))
    if hit:
        await pg.wait_for_timeout(200)
        ok(await pg.evaluate("() => document.activeElement && document.activeElement.classList.contains('du-askoff')"), f'{tag} [벗을래요]에 키보드 초점')
        await pg.keyboard.press('Enter'); await wait_idle(pg); s = await state(pg)
        ok(outer not in s['worn'] and s['said'][-1] == f'{PAD}을 벗어요' and not await pg.query_selector('.du-ask'), f'{tag} 몸에서 벗기 {s["worn"]} {s["said"][-1]}')
    # 이제 긴팔은 벗을 수 있어요(반팔로 돌아가요) — 키보드로 ✕
    await pg.focus('.du-wx[data-off="longsleeve"]'); await pg.keyboard.press('Enter'); await wait_idle(pg); s = await state(pg)
    ok('longsleeve' not in s['worn'] and 'tshirt' in s['worn'] and s['said'][-1] == '긴소매 티셔츠를 벗어요', f'{tag} 키보드 ✕ 긴팔 {s["worn"]}')
    # 설정 「겹친 옷 순서 지키기」 끄면 안쪽 옷도 바로
    await pg.evaluate("() => { for (const k of ['longsleeve', 'padding']) JMDressUp.current.wear(k) }"); await pg.wait_for_timeout(200)
    await pg.click('[data-act="settings"]', force=True, delay=1600); await pg.click('[data-order="0"]', force=True); await pg.click('[data-act="pclose"]', force=True)
    await pg.click('.du-wx[data-off="longsleeve"]'); await wait_idle(pg); s = await state(pg)
    ok('longsleeve' not in s['worn'] and 'padding' in s['worn'], f'{tag} 순서 끄기 → 안쪽 긴팔만 {s["worn"]}')
    # 모두 벗기
    await pg.click('[data-act="alloff"]', force=True); await wait_idle(pg); s = await state(pg)
    ok(s['worn'] == ['tshirt', 'shorts'] + (['socks', 'sneakers'] if kid else []) and s['said'][-1].startswith('모두 벗어요') and len(await pg.query_selector_all('.du-wx')) == (2 if kid else 0), f'{tag} 모두 벗기 {s["worn"]}')
    ok(not errs, f'{tag} 오류 없음 {errs[:2]}')
    await ctx.close()
    # 나가기 피드백: 더운 날 패딩 → 표시 + 「패딩을 벗어 볼까요?」 + [벗을래요] → 현관에서 그 옷만 벗겨져요
    for wx, extra_k, want in (('heat', 'padding', f'더워요. {PAD}을 벗어 볼까요?'), ('clear', 'raincoat', '오늘은 비가 안 와요. 비옷을 벗어 볼까요?')):
        ctx, pg, errs = await open_closet(b, wx, who, extra)
        await pg.evaluate("(ex) => { const s = JMDressUp.current.state(); for (const k of (s.cplan || s.plan).items.concat([ex])) if (!JMDressUp.current.state().worn.includes(k)) JMDressUp.current.wear(k) }", extra_k)
        before = (await state(pg))['worn']
        await pg.click('[data-act="out"]', force=True); await pg.wait_for_selector('.du-bubble:not([hidden])', timeout=6000); await pg.wait_for_timeout(300)
        say = await pg.text_content('.du-say'); hl = await pg.eval_on_selector_all('.du-walker .du-hl', 'els => [...new Set(els.map(e => e.dataset.k))]')
        btn = await pg.text_content('[data-act="offnow"]') if await pg.query_selector('[data-act="offnow"]') else ''
        ok(say == want and hl == [extra_k] and btn == '벗을래요', f'{tag} 피드백 {wx} {say} {hl} {btn}')
        if SHOTS and who == 'j' and wx == 'heat': await pg.screenshot(path=os.path.join(SHOTS, 'undress-feedback.png'))
        await pg.click('[data-act="offnow"]', force=True); await pg.wait_for_selector('.du-closet'); await wait_idle(pg, 6000); await pg.wait_for_timeout(700); await wait_idle(pg)
        s = await state(pg)
        ok(s['phase'] == 'closet' and s['worn'] == [k for k in before if k != extra_k], f'{tag} [벗을래요] → 현관, 그 옷만 {s["worn"]}')
        ok(not errs, f'{tag} {wx} 오류 없음 {errs[:2]}')
        await ctx.close()

async def kids_tests(b):
    """율이·별이(v3 그림): 앞머리 겹치기 · 옷 칸(니트·치마·귀마개·안전 조끼) · 꾸미기 머리띠(하나만 · 판정 제외 · 모자가 덮음) · v3 카드 · 표정 · 미리 불러오기/자리 표시 · 이름 조사"""
    # 1) 기본 몸을 받는 동안 자리 표시(.du-char.loading) → 다 받으면 사라져요
    ctx = await b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block'); pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    gate = asyncio.Event()
    async def hold(route):
        await gate.wait(); await route.continue_()
    await pg.route('**/dressup/chars/*/base.svg*', hold)
    await pg.add_init_script("try{localStorage.removeItem('jm-weather.dressUp')}catch(e){}")
    await pg.goto(f'{BASE}?dressup=1&mockweather=clear', wait_until='load')
    await pg.wait_for_selector('.jmdu .du-win', timeout=20000)
    await pg.evaluate("() => JMDressUp.current.go('pick')"); await pg.wait_for_selector('.du-pick')
    n_load = len(await pg.query_selector_all('.du-pc .du-char.loading'))
    ok(n_load == 2, f'kids 기본 몸 받는 동안 자리 표시 {n_load}')
    gate.set(); await pg.wait_for_timeout(1500)
    ok(len(await pg.query_selector_all('.du-char.loading')) == 0 and await pg.evaluate("() => Object.keys(JMDressUp.BASE_OK).length") == 2, 'kids 다 받으면 자리 표시 사라짐(율이·별이 미리 불러오기)')
    if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'kids-pick.png'))
    ok(len(await pg.query_selector_all('.du-pc[data-who="girl"] img.du-over')) == 1 and len(await pg.query_selector_all('.du-pc[data-who="boy"] img.du-over')) == 0, 'kids 별이만 앞머리(hair_front) 겹치기')
    await pg.click('.du-pc[data-who="girl"]', force=True); await pg.wait_for_selector('.du-closet', timeout=5000); await pg.wait_for_timeout(500)
    s = await state(pg)
    ok(any('별이가 나가요' in t for t in s['said']) and any(t.startswith('별이는 무엇을 입을까요') for t in s['said']), f'kids 별이가/별이는 {s["said"][-3:]}')
    ok(not errs, f'kids 자리 표시 오류 없음 {errs[:2]}')
    await ctx.close()
    # 2) 별이 현관(전체): 칸 · 꾸미기 · 카드 · 겹치기
    ctx, pg, errs = await open_closet(b, 'snow', 'girl')
    ks = await pg.eval_on_selector_all('.du-item:not(.deco)', 'els => els.map(e => e.dataset.k)')
    want = ['cardigan', 'windbreaker', 'padding', 'longpadding', 'coat', 'sweatshirt', 'hoodie', 'socks', 'longsocks', 'sneakers', 'fingergloves', 'raincoat', 'longsleeve', 'tshirt', 'knit', 'pants', 'shorts', 'skirt', 'boots', 'winterboots', 'sandals', 'umbrella', 'mask', 'scarf', 'gloves', 'earmuffs', 'beanie', 'sunhat', 'sunglasses', 'vest']
    ok(all(k in ks for k in want), f'kids 별이 옷 31종 모두 {[k for k in want if k not in ks]}')
    deco = await pg.eval_on_selector_all('.du-deco .du-item', 'els => els.map(e => e.dataset.k)')
    ok(deco == ['hairband_flower_pink', 'hairband_flower_yellow', 'hairband_ribbon'], f'kids 꾸미기 머리띠 3종 {deco}')
    ov = await pg.evaluate("""() => { const z = document.querySelector('.du-zones').getBoundingClientRect(), f = document.querySelector('.du-foot').getBoundingClientRect(); const its = [...document.querySelectorAll('.du-item')].map(e => e.getBoundingClientRect());
      return { out: its.filter(r => r.bottom > f.top + 4 || r.right > z.right + 4).length } }""")
    ok(ov['out'] == 0, f'kids 옷 칸이 아래 단추·화면 밖으로 넘치지 않아요 {ov}')
    icon = await pg.get_attribute('.du-item[data-k="padding"] image', 'href')
    ok(icon and 'chars/byeol/padding.svg' in icon, f'kids 옷 칸 그림 = 입는 그림 그대로 {icon}')
    await pg.click('.du-item[data-k="padding"]', force=True); await pg.wait_for_selector('.du-card')
    card = await pg.get_attribute('.du-card .du-art image', 'href')
    ok(card and 'chars/byeol/padding.svg' in card, f'kids 크게 보기 = 입는 그림 그대로 {card}')
    await pg.click('.du-card [data-act="wearit"]', force=True); await wait_idle(pg)
    zs = await pg.evaluate("() => [...document.querySelectorAll('.du-char-slot .du-ci > img')].map(e => (e.dataset.k || e.className) + ':' + e.getAttribute('src').split('/').pop().split('?')[0])")
    ok(zs.index('du-over:hair_front.svg') > zs.index('padding:padding.svg'), f'kids 앞머리가 패딩 위 {zs}')
    # 꾸미기: 하나만 · 판정 제외 · 모자·털모자·후드가 덮어요
    await wear_item(pg, 'hairband_ribbon'); await wear_item(pg, 'hairband_flower_pink'); s = await state(pg)
    ok('hairband_flower_pink' in s['worn'] and 'hairband_ribbon' not in s['worn'] and s['said'][-1] == '분홍 꽃 머리띠를 했어요!', f'kids 머리띠는 하나만 {s["worn"]} {s["said"][-1]}')
    ok(await pg.query_selector('.du-char-slot img[data-k="hairband_flower_pink"]') is not None, 'kids 머리띠 그림')
    same = await pg.evaluate("() => { const s = JMDressUp.current.state(), p = s.cplan || s.plan, a = JMDressRules.evaluate(p, s.worn), b = JMDressRules.evaluate(p, s.worn.filter(k => !k.startsWith('hairband'))); return a.ok === b.ok && a.kind === b.kind && a.item === b.item && a.say === b.say }")
    ok(same, 'kids 머리띠는 피드백 판정에서 빠져요')
    await wear_item(pg, 'beanie')
    ok(await pg.query_selector('.du-char-slot img[data-k="hairband_flower_pink"]') is None and 'hairband_flower_pink' in (await state(pg))['worn'], 'kids 털모자가 머리띠를 덮어요')
    await pg.click('.du-wx[data-off="beanie"]'); await wait_idle(pg)
    await wear_item(pg, 'earmuffs'); await wear_item(pg, 'vest')
    srcs = await pg.evaluate("() => ['earmuffs', 'vest'].map(k => { const e = document.querySelector('.du-char-slot img[data-k=\"' + k + '\"]'); return e ? e.getAttribute('src').split('?')[0] : '' })")
    ok(srcs[0].endswith('byeol/earmuffs.svg') and srcs[1].endswith('byeol/vest.svg'), f'kids 귀마개·안전 조끼 그림 층 {srcs}')
    await pg.click('.du-wx[data-off="hairband_flower_pink"]'); await wait_idle(pg); s = await state(pg)
    ok('hairband_flower_pink' not in s['worn'] and s['said'][-1] == '분홍 꽃 머리띠를 벗어요', f'kids 머리띠 벗기 {s["said"][-1]}')
    await wear_item(pg, 'skirt'); s = await state(pg)
    ok('skirt' in s['worn'] and 'shorts' not in s['worn'], f'kids 치마 {s["worn"]}')
    await wear_item(pg, 'hairband_flower_yellow')
    if SHOTS: await pg.wait_for_timeout(300); await pg.screenshot(path=os.path.join(SHOTS, 'kids-closet.png'))
    # 눈 오는 날 치마 → 다리가 추워요 · 추운 얼굴 덧그림(다른 옷은 정답대로)
    await pg.evaluate("() => { const s = JMDressUp.current.state(); for (const k of (s.cplan || s.plan).items) if (k !== 'pants' && !JMDressUp.current.state().worn.includes(k)) JMDressUp.current.wear(k); if (!JMDressUp.current.state().worn.includes('skirt')) JMDressUp.current.wear('skirt') }"); await pg.wait_for_timeout(300)
    await pg.click('[data-act="out"]', force=True); await pg.wait_for_selector('.du-bubble:not([hidden])', timeout=6000); await pg.wait_for_timeout(300)
    s = await state(pg); face = await pg.evaluate("() => { const e = document.querySelector('.du-walker img.du-face'); return e ? e.getAttribute('src').split('?')[0] : '' }")
    ok(s['ev']['kind'] == 'cold' and s['ev']['item'] == 'pants' and face.endswith('byeol/face_cold.svg'), f'kids 추운 날 치마 → 긴바지 · 추운 표정 {s["ev"]} {face}')
    ok(not errs, f'kids 별이 오류 없음 {errs[:2]}')
    await ctx.close()
    # 3) 율이: 치마·머리띠는 없어요(니트는 있어요) · 비 오는 날 정답대로 → 딱 좋아요(웃는 얼굴)
    ctx, pg, errs = await open_closet(b, 'rain', 'boy')
    ks = await pg.eval_on_selector_all('.du-item', 'els => els.map(e => e.dataset.k)')
    ok('knit' in ks and 'skirt' not in ks and not any(k.startswith('hairband') for k in ks) and 'earmuffs' in ks, f'kids 율이 옷 칸 {ks}')
    await pg.evaluate("() => { const s = JMDressUp.current.state(); for (const k of (s.cplan || s.plan).items) if (!JMDressUp.current.state().worn.includes(k)) JMDressUp.current.wear(k) }"); await pg.wait_for_timeout(300)
    await pg.click('[data-act="out"]', force=True); await pg.wait_for_selector('.du-bubble:not([hidden])', timeout=6000); await pg.wait_for_timeout(900)
    s = await state(pg); face = await pg.evaluate("() => { const e = document.querySelector('.du-walker img.du-face'); return e ? e.getAttribute('src').split('?')[0] : '' }")
    ok(s['ev']['ok'] and face.endswith('yul/face_smile.svg') and any('율이가 날씨에 맞게 입었어요' in t for t in s['said']), f'kids 율이 비 오는 날 딱 좋아요 {s["ev"]} {face}')
    if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'kids-outside.png'))
    await pg.click('[data-act="again"]', force=True); await pg.wait_for_timeout(300)
    ok(not errs, f'kids 율이 오류 없음 {errs[:2]}')
    await ctx.close()
    # 3-1) 칸 넘침 없음: 별이·율이 × 날씨 6 × 4개·8개
    ctx = await b.new_context(viewport={'width': 1920, 'height': 1080}, reduced_motion='reduce'); pg = await ctx.new_page()
    await pg.add_init_script("try{localStorage.removeItem('jm-weather.dressUp')}catch(e){}")
    for who in ('girl', 'boy'):
        for wx in WX:
            for lv in (4, 8):
                await pg.goto(f'{BASE}?dressup=1&mockweather={wx}&dresschar={who}&dresslevel={lv}', wait_until='load'); await pg.wait_for_selector('.jmdu .du-win', timeout=20000)
                await pg.evaluate("() => JMDressUp.current.go('closet')"); await pg.wait_for_selector('.du-closet')
                r = await pg.evaluate("""() => { const z = document.querySelector('.du-zones').getBoundingClientRect(), f = document.querySelector('.du-foot .du-out').getBoundingClientRect(), m = document.querySelector('.du-foot .du-alloff').getBoundingClientRect();
                  const its = [...document.querySelectorAll('.du-item')].map(e => e.getBoundingClientRect()), hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
                  return its.filter(r => r.right > z.right + 4 || r.bottom > z.bottom + 4 || hit(r, f) || hit(r, m)).length + (JMDressUp.current.state().choice.items.length === document.querySelectorAll('.du-item:not(.deco)').length ? 0 : 100) }""")
                ok(r == 0, f'kids 칸 넘침 없음 {who}/{wx}/{lv} {r}')
    await ctx.close()
    # 4) 율이를: 다시 입어 볼래요 → 「율이를 도와줘요.」
    ctx, pg, errs = await open_closet(b, 'rain', 'boy')
    await pg.click('[data-act="out"]', force=True); await pg.wait_for_selector('.du-bubble:not([hidden])', timeout=6000); await pg.wait_for_timeout(300)
    await pg.click('[data-act="retry"]', force=True); await pg.wait_for_timeout(300); s = await state(pg)
    ok(any(t.startswith('율이를 도와줘요.') for t in s['said']), f'kids 율이를 {s["said"][-2:]}')
    await ctx.close()

async def wardrobe_tests(b, who):
    """율이·별이 새 옷장: 양말·운동화는 스스로 신고 벗기 · 옷 색 고르기 · 새 이름 · 맨발로 나가면 알려 주기"""
    tag = 'wardrobe/' + who
    ctx, pg, errs = await open_closet(b, 'coldwave', who)
    s = await state(pg)
    ok('socks' in s['choice'] and s['choice'].index('socks') >= 0 and await pg.evaluate("() => ['socks', 'sneakers'].every(k => document.querySelector('.du-item[data-k=\"' + k + '\"]').classList.contains('on'))"), f'{tag} 양말·운동화를 신은 채 시작')
    names = await pg.evaluate("() => Object.fromEntries([...document.querySelectorAll('.du-item:not(.deco)')].map(e => [e.dataset.k, e.querySelector('b').textContent]))")
    ok(names.get('padding') == '짧은 패딩' and names.get('longpadding') == '롱패딩' and names.get('gloves') == '손모아장갑' and names.get('fingergloves') == '손가락장갑', f'{tag} 이름 {names}')
    await pg.click('.du-item[data-k="socks"]', force=True); await pg.wait_for_timeout(300); s = await state(pg)
    ok(s['said'][-1] == '먼저 운동화를 벗어야 해요', f'{tag} 신발 먼저 벗기 {s["said"][-1]}')
    for k in ('sneakers', 'socks'): await pg.click(f'.du-item[data-k="{k}"]', force=True); await wait_idle(pg)
    # 색 고르기: 고른 색으로 입고, 말에도 색 이름
    await pg.click('.du-item[data-k="longpadding"]', force=True); await pg.wait_for_selector('.du-card .du-col')
    ok(len(await pg.query_selector_all('.du-col')) == 16 and len(await pg.query_selector_all('.du-pat')) == 4, f'{tag} 처음부터 색 16가지와 무늬 4가지')
    fit = await pg.evaluate("() => { const c = document.querySelector('.du-card-txt'); return c.scrollHeight - c.clientHeight }"); ok(fit <= 1, f'{tag} 글 칸이 넘치지 않아요 {fit}')
    plain = await pg.evaluate("() => { return document.querySelector('.du-card .du-art image').getAttribute('href') }")
    await pg.click('.du-col >> nth=0', force=True); await pg.wait_for_timeout(1200)
    dyed = await pg.evaluate("() => document.querySelector('.du-card .du-art image').getAttribute('href')")
    ok(dyed != plain and dyed.startswith('blob:'), f'{tag} 고른 색으로 바뀌어요 {dyed[:40]}')
    await pg.click('.du-card [data-act="wearit"]', force=True); await wait_idle(pg); s = await state(pg)
    ok('longpadding' in s['worn'] and s['said'][-1] == '빨간 롱패딩을 입었어요!', f'{tag} 색 이름까지 말하기 {s["said"][-1]}')
    ok(await pg.evaluate("() => document.querySelector('.du-char-slot img[data-k=\"longpadding\"]').src.startsWith('blob:')"), f'{tag} 입은 옷도 고른 색')
    # 무늬: 색과 함께 골라요
    await pg.click('.du-item[data-k="sweatshirt"]', force=True); await pg.wait_for_selector('.du-card .du-pat')
    await pg.click('.du-col[aria-label="하늘색"]', force=True); await pg.click('.du-pat[data-pat="stripe"]', force=True); await pg.wait_for_timeout(1200)
    await pg.click('.du-card [data-act="wearit"]', force=True); await wait_idle(pg); s = await state(pg)
    ok(s['said'][-1] == '하늘색 줄무늬 맨투맨을 입었어요!', f'{tag} 무늬 이름까지 말하기 {s["said"][-1]}')
    # 겉옷은 하나만: 짧은 패딩을 입으면 롱패딩이 벗겨져요
    await wear_item(pg, 'padding'); s = await state(pg)
    ok('padding' in s['worn'] and 'longpadding' not in s['worn'], f'{tag} 겉옷은 하나만 {s["worn"]}')
    # 맨발로 나가기(다른 옷은 정답대로)
    await pg.evaluate("() => { const s = JMDressUp.current.state(); for (const k of (s.cplan || s.plan).items) if (!['socks', 'longsocks', 'sneakers', 'winterboots', 'boots'].includes(k) && !JMDressUp.current.state().worn.includes(k)) JMDressUp.current.wear(k) }"); await pg.wait_for_timeout(300)
    await pg.click('[data-act="out"]', force=True); await pg.wait_for_selector('.du-bubble:not([hidden])', timeout=6000); await pg.wait_for_timeout(300); s = await state(pg)
    ok(s['ev']['kind'] == 'foot' and s['ev']['say'].startswith('발이 아파요'), f'{tag} 맨발 {s["ev"]}')
    ok(not errs, f'{tag} 오류 없음 {errs[:2]}')
    await ctx.close()

PART = sys.argv[sys.argv.index('--part') + 1].split(':') if '--part' in sys.argv else None   # 나눠 돌리기: run:snow:girl · motion · undress:boy · kids · wardrobe:girl

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        if '--only-kids' in sys.argv:   # 율이·별이 시험만 빠르게
            await kids_tests(b); await b.close()
            print(('실패 %d / %d' % (len(fails), n)) if fails else '모두 통과 (%d)' % n); sys.exit(1 if fails else 0)
        if PART:
            f = {'motion': motion_tests, 'undress': undress_tests, 'kids': kids_tests, 'wardrobe': wardrobe_tests}
            if PART[0] == 'run':
                c = await b.new_context(viewport={'width': 1920, 'height': 1080}, reduced_motion='reduce'); await run(c, PART[1], PART[2])
            else: await f[PART[0]](b, *PART[1:])
            await b.close(); print(('실패 %d / %d' % (len(fails), n)) if fails else '모두 통과 (%d)' % n); sys.exit(1 if fails else 0)
        fast = await b.new_context(viewport={'width': 1920, 'height': 1080}, reduced_motion='reduce')
        for wx in WX:
            for who in WHO:
                await run(fast, wx, who)
        await fast.close()
        await motion_tests(b)
        for w in WHO: await undress_tests(b, w)
        if KIDS:
            await kids_tests(b)
            for w in ('boy', 'girl'): await wardrobe_tests(b, w)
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
