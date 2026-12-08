# 「미리 생각해요」(Step2)·「집에서도」(Step4) 화면 점검(playwright): python3 weather/test/pbs/step24.pw.py [출력폴더]  (기본 /tmp/pbs_shots, think_*.png · home_*.png)
#  단계별 구성 · 45px 이상 단추 · 누르기 흐름(생각했어요→고르기→다음) · 정답/오답/힌트 · 스티커·저장(이 기기) · 인쇄 한 쪽(PDF 1쪽) · 콘솔 오류 0 · 폰 · 정문 상황판·배봉에서 새 페이지 요청 0
import os, sys, mimetypes, json, re
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/pbs_shots')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []; REQ = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    REQ.append(route.request.url)
    u = unquote(route.request.url.split('?')[0].replace('http://wt.test', '')); fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def ctxnew(b, W, H, touch=False):
    c = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, service_workers='block', locale='ko-KR')
    c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
    return c
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
def new(b, url, W=1920, H=1080, touch=False, wait='#guide'):
    c = ctxnew(b, W, H, touch); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto('http://wt.test/weather/pbs/' + url); pg.wait_for_selector(wait, timeout=8000); pg.wait_for_timeout(700); return c, pg, errs
def size_ok(pg, sel, minpx=45):
    r = pg.evaluate("(s)=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent!==null).map(e=>{const b=e.getBoundingClientRect();return [Math.round(b.width),Math.round(b.height)]})", sel)
    return all(w >= minpx and h >= minpx for w, h in r) and len(r) > 0, r
def inside(pg, sel):
    return pg.evaluate("(s)=>{const W=innerWidth;return [...document.querySelectorAll(s)].filter(e=>e.offsetParent!==null).every(e=>{const b=e.getBoundingClientRect();return b.left>=-1&&b.right<=W+1})}", sel)
TS = "(()=>{const s=JMThink.state(),g=s.game,c=g.current();return {level:s.level,idx:g.idx,total:g.total,kind:c&&c.kind,tool:c&&(c.kind==='meal'?c.answer:c.tool),name:c&&c.name,choices:[...document.querySelectorAll('.choice')].filter(e=>e.offsetParent!==null).map(e=>e.dataset.c),hint:[...document.querySelectorAll('.choice.hint')].map(e=>e.dataset.c),thinkVis:!document.getElementById('thinkbtn').hidden,chVis:!document.getElementById('choices').hidden,nextVis:!document.getElementById('nextbtn').hidden,guide:document.getElementById('guide').textContent,praise:!document.getElementById('praise').hidden,foods:document.querySelectorAll('.meal .mf').length,img:!!document.querySelector('.fcard img.fp')}})()"
def tstate(pg): return pg.evaluate(TS)
def finish_all(pg, W=0):
    for _ in range(12):
        s = tstate(pg)
        if s['praise']: return
        if s['thinkVis']: pg.click('#thinkbtn'); pg.wait_for_timeout(80)
        pg.click('.choice[data-c="%s"]' % tstate(pg)['tool'], force=True); pg.wait_for_timeout(80); pg.click('#nextbtn'); pg.wait_for_timeout(120)
with sync_playwright() as p:
    b = p.chromium.launch()
    # ───── 미리 생각해요 · 쉬움 1920 ─────
    c, pg, errs = new(b, 'think/index.html?mock&level=easy&seed=1&sound=off&date=2026-12-08&from=pbs', wait='.choice')
    s = tstate(pg)
    check(s['total'] == 3 and s['kind'] == 'food' and sorted(s['choices']) == ['chopsticks', 'spoon'], '생각 쉬움: 음식 3개 · 두 선택지(숟가락·젓가락)')
    check(not s['thinkVis'] and s['chVis'] and s['img'], '생각 쉬움: 큰 음식 그림 + 바로 고르기(생각했어요 단추 없음)')
    check('이걸 먹을 때 무엇을 쓸까요?' in s['guide'], '생각 쉬움: 안내 문구 ' + s['guide'])
    for sel, nm in [('.choice', '선택 카드'), ('.lv button', '단계 단추'), ('#sound', '소리 단추'), ('#back', '상황판으로')]:
        ok_, r = size_ok(pg, sel); check(ok_, '생각 쉬움 1920: %s 45px 이상 %s' % (nm, r[:3]))
    check(pg.evaluate("[...document.querySelectorAll('.choice')].every(e=>e.getBoundingClientRect().height>=120)"), '생각 쉬움 1920: 선택 카드 높이 120 이상')
    check(pg.evaluate("[...document.querySelectorAll('.choice img')].every(i=>i.complete&&i.naturalWidth>0)") and pg.evaluate("document.querySelector('.fcard img.fp').naturalWidth")>0, '생각 쉬움: 숟가락·젓가락 사진(utensil/img 재사용)·음식 그림이 보임')
    pg.screenshot(path=OUT + '/think_1920_easy.png')
    wrong = [x for x in s['choices'] if x != s['tool']][0]
    pg.click('.choice[data-c="%s"]' % wrong, force=True); pg.wait_for_timeout(120); s2 = tstate(pg)
    check(s2['idx'] == 0 and not s2['nextVis'] and s2['hint'] == [s['tool']] and '반짝' in s2['guide'], '생각 쉬움: 한 번 틀리면 벌 없이 정답이 반짝: ' + s2['guide'])
    pg.screenshot(path=OUT + '/think_1920_easy_hint.png')
    pg.click('.choice[data-c="%s"]' % s['tool'], force=True); pg.wait_for_timeout(120); s3 = tstate(pg)
    check(s3['nextVis'] and '맞아요' in s3['guide'] and pg.evaluate("document.querySelectorAll('.choice:disabled').length") == 2, '생각 쉬움: 맞으면 칭찬 글·다음 단추: ' + s3['guide'])
    ok_, r = size_ok(pg, '#nextbtn'); check(ok_, '생각 쉬움: 다음 단추 45px 이상 %s' % r)
    pg.screenshot(path=OUT + '/think_1920_easy_ok.png')
    pg.click('#nextbtn'); pg.wait_for_timeout(120); check(tstate(pg)['idx'] == 1 and pg.evaluate("document.querySelectorAll('#dots i.done').length") == 1, '생각 쉬움: 다음 음식으로·진행 점')
    finish_all(pg); s = tstate(pg)
    check(s['praise'] and pg.evaluate("document.getElementById('next').hidden") is False, '생각 쉬움: 끝나면 칭찬 창 + 「다음 단계」')
    pg.screenshot(path=OUT + '/think_1920_easy_done.png')
    st = pg.evaluate("JMThink.stats()"); check(st['levels']['easy'].get('th_pick_ok') == 3 and st['levels']['easy'].get('th_done') == 1 and st['levels']['easy'].get('th_pick_wrong') == 1 and st['levels']['easy'].get('th_hint') == 1, '생각: 익명 횟수 기록 ' + json.dumps(st['levels']['easy']))
    check(not re.search(r'비빔밥|국|김치|name|이름', json.dumps(st, ensure_ascii=False)), '생각: 기록에 음식·이름 없음')
    pg.click('#next'); pg.wait_for_timeout(300); check(tstate(pg)['level'] == 'normal' and not tstate(pg)['praise'], '생각: 다음 단계 → 보통')
    check(real_errs(errs) == [], '생각 쉬움: 콘솔 오류 0 %s' % real_errs(errs)); c.close()
    # ───── 보통 1920 ─────
    c, pg, errs = new(b, 'think/index.html?mock&level=normal&seed=2&sound=off&date=2026-12-08', wait='#thinkbtn')
    s = tstate(pg)
    check(s['total'] == 3 and s['thinkVis'] and not s['chVis'] and '먼저 생각해' in s['guide'], '생각 보통: 음식 3개 · 먼저 「생각했어요」 · 선택지는 아직 숨김')
    check(pg.evaluate("!!document.querySelector('.bubble')") and size_ok(pg, '#thinkbtn')[0], '생각 보통: 생각 말풍선 · 생각했어요 단추 45px 이상')
    pg.screenshot(path=OUT + '/think_1920_normal_think.png')
    pg.click('#thinkbtn'); pg.wait_for_timeout(120); s = tstate(pg)
    check(s['chVis'] and not s['thinkVis'] and sorted(s['choices']) == ['both', 'chopsticks', 'spoon'], '생각 보통: 누르면 세 선택지')
    pg.screenshot(path=OUT + '/think_1920_normal.png')
    wrong = [x for x in s['choices'] if x != s['tool']]
    pg.click('.choice[data-c="%s"]' % wrong[0], force=True); pg.wait_for_timeout(100); check(tstate(pg)['hint'] == [] and '다시' in tstate(pg)['guide'], '생각 보통: 한 번 틀려도 힌트 없음·부드러운 말')
    pg.click('.choice[data-c="%s"]' % wrong[1], force=True); pg.wait_for_timeout(100); check(tstate(pg)['hint'] == [s['tool']], '생각 보통: 두 번 틀리면 반짝')
    finish_all(pg); check(tstate(pg)['praise'], '생각 보통: 끝까지 해서 칭찬 창')
    check(real_errs(errs) == [], '생각 보통: 콘솔 오류 0 %s' % real_errs(errs)); c.close()
    # ───── 어려움 1920 ─────
    c, pg, errs = new(b, 'think/index.html?mock&level=hard&seed=3&sound=off&date=2026-12-08', wait='#thinkbtn')
    s = tstate(pg)
    check(s['kind'] == 'meal' and s['foods'] >= 5 and '둘 다 쓸까요' in s['guide'], '생각 어려움: 한 끼 전체(%d개) 그림 + 「둘 다 쓸까요?」' % s['foods'])
    pg.screenshot(path=OUT + '/think_1920_hard_meal.png')
    pg.click('#thinkbtn'); pg.wait_for_timeout(100); s = tstate(pg)
    check(sorted(s['choices']) == ['both', 'chopsticks', 'spoon'] and pg.evaluate("[...document.querySelectorAll('.choice .lb')].map(e=>e.textContent).join()") == '숟가락만,젓가락만,둘 다', '생각 어려움: 한 끼 선택지 숟가락만·젓가락만·둘 다')
    pg.click('.choice[data-c="%s"]' % s['tool'], force=True); pg.wait_for_timeout(100); pg.click('#nextbtn'); pg.wait_for_timeout(150); s = tstate(pg)
    check(s['kind'] == 'food' and s['thinkVis'] and s['idx'] == 1 and s['total'] >= 6, '생각 어려움: 이어서 음식별 생각하기(%d/%d)' % (s['idx'] + 1, s['total']))
    pg.screenshot(path=OUT + '/think_1920_hard_food.png')
    finish_all(pg); check(tstate(pg)['praise'] and pg.evaluate("document.getElementById('next').hidden"), '생각 어려움: 칭찬 창(다음 단계 단추 없음)')
    check(real_errs(errs) == [], '생각 어려움: 콘솔 오류 0 %s' % real_errs(errs)); c.close()
    # ───── 폰·1366·메뉴 없음 ─────
    for tag, W, H, touch in [('phone', 540, 1000, True), ('1366', 1366, 768, False)]:
        c, pg, errs = new(b, 'think/index.html?mock&level=normal&seed=4&sound=off&from=pbs', W, H, touch, wait='#thinkbtn')
        (pg.tap if touch else pg.click)('#thinkbtn'); pg.wait_for_timeout(150)
        check(size_ok(pg, '.choice')[0] and size_ok(pg, '.lv button')[0] and inside(pg, '.choice') and inside(pg, '.top *'), '생각 %s: 단추 45px 이상·화면 안' % tag)
        check(pg.evaluate("(()=>{const r=document.getElementById('choices').getBoundingClientRect();return r.bottom<=innerHeight+1&&r.top>=0})()"), '생각 %s: 선택지가 화면 아래로 안 잘림' % tag)
        pg.screenshot(path=OUT + '/think_%s_normal.png' % tag)
        if touch:
            s = tstate(pg); pg.tap('.choice[data-c="%s"]' % s['tool']); pg.wait_for_timeout(120); pg.tap('#nextbtn'); pg.wait_for_timeout(120); check(tstate(pg)['idx'] == 1, '생각 폰: 터치로 정답→다음')
        check(real_errs(errs) == [], '생각 %s: 콘솔 오류 0 %s' % (tag, real_errs(errs))); c.close()
    c, pg, errs = new(b, 'think/index.html?level=easy&seed=1&sound=off&date=2026-12-12', wait='.choice')   # 토요일: 메뉴 없음
    check(pg.evaluate("!document.getElementById('note').hidden") and tstate(pg)['total'] == 3 and tstate(pg)['img'], '생각: 메뉴 없는 날은 연습 음식(그림 있음)·안내 글'); pg.screenshot(path=OUT + '/think_1920_nomenu.png'); c.close()
    c, pg, errs = new(b, 'think/index.html?mock&level=easy&seed=1&sound=off', wait='.choice')
    check(pg.evaluate("document.getElementById('back').hidden"), '생각: from=pbs 없으면 「상황판으로」 없음')
    c.close()
    c, pg, errs = new(b, 'think/index.html?mock&level=easy&seed=1&sound=off&from=pbs', wait='.choice')
    pg.click('#back'); pg.wait_for_timeout(700); check(pg.url.endswith('/weather/') or pg.url.endswith('/weather/index.html') or '/weather/' in pg.url and '/pbs/' not in pg.url, '생각: 상황판으로 단추(새 탭이 아니면 상황판 주소로) ' + pg.url.split('/weather')[-1]); c.close()

    # ───── 집에서도 ─────
    HS = "(()=>{const s=JMHome.state();return {level:s.level,one:s.state.one,meals:s.state.meals,days:s.state.days,stamps:[...document.querySelectorAll('.stamp')].map(e=>({on:e.classList.contains('on'),today:e.classList.contains('today'),pressed:e.getAttribute('aria-pressed')})),cheer:!document.getElementById('cheer').hidden,guide:document.getElementById('guide').textContent,cards:document.querySelectorAll('.card').length}})()"
    c, pg, errs = new(b, 'home/index.html?level=easy&sound=off&date=2026-12-08&from=pbs', wait='.stamp')
    s = pg.evaluate(HS)
    check(s['cards'] == 4 and len(s['stamps']) == 1 and not s['cheer'], '집 쉬움: 그림 카드 4장 + 스티커 1개')
    check(pg.evaluate("[...document.querySelectorAll('.card h2')].map(e=>e.textContent).join()") == '학교에서 썼어요,집 밥상에 놓아요,스스로 먹었어요,가족에게 보여 줘요', '집: 카드 4장 이름')
    for sel, nm in [('.stamp', '스티커'), ('.card', '그림 카드'), ('.lv button', '단계 단추'), ('#sound', '소리'), ('#printOpen', '인쇄 단추'), ('#back', '상황판으로')]:
        ok_, r = size_ok(pg, sel); check(ok_, '집 쉬움 1920: %s 45px 이상 %s' % (nm, r[:4]))
    check(pg.evaluate("document.querySelector('.stamp').getBoundingClientRect().width")>=150 and pg.evaluate("[...document.querySelectorAll('.card img')].every(i=>i.complete&&i.naturalWidth>0)"), '집 쉬움: 큰 스티커·사진이 보임')
    check(pg.evaluate("document.documentElement.scrollHeight<=innerHeight+1"), '집 쉬움 1920: 한 화면에 다 보임')
    pg.screenshot(path=OUT + '/home_1920_easy.png')
    pg.click('.stamp'); pg.wait_for_timeout(150); s = pg.evaluate(HS)
    check(s['one'] == 1 and s['stamps'][0]['on'] and s['cheer'] and '참 잘했어요' in s['guide'], '집 쉬움: 누르면 별 스티커 + 칭찬: ' + s['guide'])
    pg.screenshot(path=OUT + '/home_1920_easy_done.png')
    pg.reload(); pg.wait_for_selector('.stamp'); pg.wait_for_timeout(200); check(pg.evaluate(HS)['one'] == 1, '집: 새로 고쳐도 이 기기에 남음')
    pg.click('.stamp'); pg.wait_for_timeout(100); check(pg.evaluate(HS)['one'] == 0 and not pg.evaluate(HS)['cheer'], '집 쉬움: 다시 누르면 스티커 떨어짐(벌 없음)')
    ls = pg.evaluate("localStorage.getItem('jm-home.state')"); check(not re.search(r'name|이름|school|학교', ls), '집: 저장 내용에 이름·학교 없음 ' + ls)
    st = pg.evaluate("JMHome.stats()"); check(st['levels']['easy'].get('hm_stamp') == 1 and st['levels']['easy'].get('hm_unstamp') == 1 and st['levels']['easy'].get('hm_done') == 1, '집: 익명 횟수 ' + json.dumps(st['levels']['easy']))
    pg.click('.card[data-card="3"]'); check(pg.evaluate("JMHome.stats().levels.easy.hm_card") == 1, '집: 카드 누르기 기록')
    # 보통
    pg.click('.lv button[data-lv="normal"]'); pg.wait_for_timeout(150); s = pg.evaluate(HS)
    check(s['level'] == 'normal' and len(s['stamps']) == 3 and pg.evaluate("[...document.querySelectorAll('.stamp .lb')].map(e=>e.textContent).join()") == '아침,점심,저녁', '집 보통: 끼니 3개(아침·점심·저녁)')
    pg.screenshot(path=OUT + '/home_1920_normal.png')
    for i in range(3): pg.click('.stamp >> nth=%d' % i); pg.wait_for_timeout(80)
    s = pg.evaluate(HS); check(s['meals'] == [1, 1, 1] and s['cheer'], '집 보통: 3개 다 붙이면 칭찬')
    pg.screenshot(path=OUT + '/home_1920_normal_done.png')
    # 어려움
    pg.click('.lv button[data-lv="hard"]'); pg.wait_for_timeout(150); s = pg.evaluate(HS)
    check(len(s['stamps']) == 7 and pg.evaluate("[...document.querySelectorAll('.stamp .lb')].map(e=>e.textContent).join('')") == '월화수목금토일' and [i for i, x in enumerate(s['stamps']) if x['today']] == [1], '집 어려움: 한 주 7칸(월~일), 오늘(화) 표시')
    ok_, r = size_ok(pg, '.stamp'); check(ok_, '집 어려움 1920: 칸 45px 이상 %s' % r[:3])
    pg.click('.stamp >> nth=1'); pg.click('.stamp >> nth=0'); pg.wait_for_timeout(100); s = pg.evaluate(HS); check(s['days'][:2] == [1, 1] and not s['cheer'], '집 어려움: 칸 누르면 별')
    pg.screenshot(path=OUT + '/home_1920_hard.png')
    for i in range(7):
        if not pg.evaluate(HS)['days'][i]: pg.click('.stamp >> nth=%d' % i)
    pg.wait_for_timeout(150); check(pg.evaluate(HS)['cheer'], '집 어려움: 7칸 다 채우면 칭찬')
    pg.goto('http://wt.test/weather/pbs/home/index.html?sound=off&date=2026-12-08'); pg.wait_for_selector('.stamp'); pg.wait_for_timeout(200); s = pg.evaluate(HS); check(s['level'] == 'hard' and s['days'] == [1] * 7, '집: 단계·한 주 칸이 이 기기에 남음')
    c.close()
    # 날짜 바뀜(다음 날 · 다음 주)
    c, pg, errs = new(b, 'home/index.html?level=hard&sound=off&date=2026-12-09', wait='.stamp')
    pg.evaluate("localStorage.setItem('jm-home.state',JSON.stringify({v:1,date:'2026-12-08',one:1,meals:[1,1,1],weekStart:'2026-12-07',days:[1,1,0,0,0,0,0]}))"); pg.reload(); pg.wait_for_selector('.stamp'); pg.wait_for_timeout(200)
    s = pg.evaluate(HS); check(s['days'][:2] == [1, 1] and s['meals'] == [0, 0, 0] and s['one'] == 0, '집: 다음 날엔 오늘 칸만 비고 한 주 칸은 유지')
    pg.goto('http://wt.test/weather/pbs/home/index.html?level=hard&sound=off&date=2026-12-15'); pg.wait_for_selector('.stamp'); pg.wait_for_timeout(200)
    check(pg.evaluate(HS)['days'] == [0] * 7, '집: 다음 주엔 한 주 칸이 비워짐'); c.close()
    # 인쇄 한 쪽
    c, pg, errs = new(b, 'home/index.html?level=easy&sound=off&date=2026-12-08', wait='.stamp')
    pg.click('#printOpen'); pg.wait_for_timeout(200)
    check(pg.evaluate("!document.getElementById('sheet').hidden") and size_ok(pg, '#doPrint, #sheetClose')[0], '집: 가정 안내 보기(인쇄·닫기 단추 45px 이상)')
    txt = pg.evaluate("document.getElementById('a4').innerText")
    check('정문' not in txt and '학교' in txt and re.search(r'이름', txt) and not re.search(r'서울|초등|학년|반\b', txt), '집 안내: 학교 이름 없음·이름은 빈칸만')
    check(all(x in txt for x in ['식사도구로 스스로(바르게) 먹어요', '스티커', '칭찬']) and pg.evaluate("[...document.querySelectorAll('#a4 .tools img')].every(i=>i.complete&&i.naturalWidth>0)"), '집 안내: 이달 규칙·도움말·사진')
    pg.screenshot(path=OUT + '/home_1920_sheet.png')
    pg.emulate_media(media='print'); pg.wait_for_timeout(100)
    check(pg.evaluate("getComputedStyle(document.getElementById('app')).display")=='none' and pg.evaluate("getComputedStyle(document.querySelector('.sheetbar')).display")=='none', '집 안내: 인쇄할 때 화면 단추는 안 찍힘')
    pdf = pg.pdf(format='A4', print_background=True); open('/tmp/home_sheet.pdf', 'wb').write(pdf)
    pages = len(re.findall(rb'/Type\s*/Page[^s]', pdf)); check(pages == 1, '집 안내: 인쇄하면 A4 한 쪽(%d쪽)' % pages)
    pg.emulate_media(media='screen'); c.close()
    # 폰 · 1366
    for tag, W, H, touch in [('phone', 540, 1000, True), ('1366', 1366, 768, False)]:
        for lv in ['easy', 'normal', 'hard']:
            c, pg, errs = new(b, 'home/index.html?level=%s&sound=off&date=2026-12-08' % lv, W, H, touch, wait='.stamp')
            check(size_ok(pg, '.stamp')[0] and size_ok(pg, '.lv button')[0] and inside(pg, '.stamp') and inside(pg, '.card'), '집 %s %s: 단추 45px 이상·화면 안' % (tag, lv))
            check(pg.evaluate("[...document.querySelectorAll('.stamp,#printOpen')].every(e=>{const r=e.getBoundingClientRect();return r.bottom<=innerHeight+1||document.documentElement.scrollHeight>innerHeight})"), '집 %s %s: 세로로 밀어서 볼 수 있음' % (tag, lv))
            if lv == 'hard' or tag == 'phone': pg.screenshot(path=OUT + '/home_%s_%s.png' % (tag, lv))
            check(real_errs(errs) == [], '집 %s %s: 콘솔 오류 0 %s' % (tag, lv, real_errs(errs))); c.close()
    c, pg, errs = new(b, 'home/index.html?sound=off&date=2026-12-08', wait='.stamp'); check(pg.evaluate("document.getElementById('back').hidden") and real_errs(errs) == [], '집: from=pbs 없으면 상황판으로 없음·콘솔 오류 0'); c.close()

    # ───── 정문 상황판·배봉: 새 페이지 요청 0 ─────
    for nm, q in [('정문', ''), ('배봉', 'school=baebong&')]:
        c = ctxnew(b, 1920, 1080); pg = c.new_page(); REQ.clear(); pg.goto('http://wt.test/weather/index.html?' + q + 'date=2026-12-08&time=09:10'); pg.wait_for_timeout(5000)
        check(not any(re.search(r'/pbs/(think|home)/|pbs-common', u) for u in REQ), '%s 상황판 첫 화면: 새 페이지 요청 0' % nm); c.close()
    c = ctxnew(b, 1920, 1080); pg = c.new_page(); REQ.clear(); pg.goto('http://wt.test/weather/index.html?school=baebong&date=2026-12-08&time=09:10'); pg.wait_for_timeout(5000)
    check(not any('/pbs/' in u for u in REQ), '배봉: pbs 요청 0'); c.close()
    b.close()
print('\n실패 %d개' % len(fails)); [print('  - ' + f) for f in fails]
sys.exit(1 if fails else 0)
