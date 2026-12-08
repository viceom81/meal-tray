# 폰 관리자 앱 통계 정렬 화면 시험(playwright): python3 weather/test/admin/stats-sort.pw.py [출력폴더]
import os, sys, mimetypes, re
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/stats_shots'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
H = 'http://wt.test'
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    u = route.request.url.split('?')[0].replace(H, '')
    fp = ROOT + u
    if u.endswith('/'): fp += 'index.html'
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def names(pg): return pg.eval_on_selector_all('#stScroll .st-card:has(.st-sort) .st-hr .n', 'els=>els.map(e=>e.textContent)')
def vals(pg): return pg.eval_on_selector_all('#stScroll .st-card:has(.st-sort) .st-hr', 'els=>els.map(e=>[e.querySelector(".n").textContent,e.querySelector(".v").textContent,e.querySelector(".bar i").style.width])')
with sync_playwright() as p:
    b = p.chromium.launch()
    for tag, vp in (('phone', {'width': 390, 'height': 844}), ('pc', {'width': 1920, 'height': 1080})):
        ctx = b.new_context(viewport=vp, timezone_id='Asia/Seoul', service_workers='block', has_touch=(tag == 'phone'), is_mobile=(tag == 'phone'))
        ctx.route(re.compile(r'^http://wt\.test/.*'), serve)
        ctx.route(re.compile(r'^https://(?!wt\.test).*'), lambda r: r.abort())
        pg = ctx.new_page(); errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_FAILED' not in m.text and 'Failed to load resource' not in m.text else None)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(H + '/weather/admin/index.html?mock&mockmanycls'); pg.wait_for_timeout(1200)
        # 로그인(시험 PIN)이 필요하면 안내 문구에서 읽어 입력
        hint = pg.inner_text('#mockHint') if pg.query_selector('#mockHint') else ''
        m = re.search(r'PIN: (\S+)', hint)
        inp = pg.query_selector('input[type=password]:visible, input[inputmode=numeric]:visible')
        if inp and m:
            inp.fill(m.group(1).strip('.')); inp.press('Enter'); pg.wait_for_timeout(1000)
        pg.evaluate("JMAdminApp.ext.setView('st')"); pg.wait_for_selector('.st-sort', timeout=8000); pg.wait_for_timeout(300)
        base = vals(pg)
        check(len(base) == 13, tag + ' 반 13줄')
        check(names(pg)[0] == '초6-1', tag + ' 기본 = 사용 시간 많은 순(초6-1 맨 위)')
        bs = pg.eval_on_selector_all('.st-sb', 'els=>els.map(e=>[e.getBoundingClientRect().height,e.getBoundingClientRect().top,e.scrollWidth<=e.clientWidth+1,e.textContent])')
        check(len(bs) == 4 and all(x[0] >= 45 for x in bs), tag + ' 단추 4개·높이 45px 이상 ' + str([round(x[0]) for x in bs]))
        check(len(set(round(x[1]) for x in bs)) == 1 and all(x[2] for x in bs), tag + ' 단추 한 줄·글자 안 잘림')
        exp = {'time': None, 'visit': None, 'grade': ['초1-2', '초1-10', '초4-1', '초4-2', '초6-1', '초6-15', '중1-1', '고1-1', '고3-3', '전공1-1', '전공2-1', '특이이름', '반미설정'], 'name': None}
        by = {k: sorted(base) for k in exp}
        for i, k in enumerate(['visit', 'grade', 'name', 'time']):
            pg.click('.st-sb[data-s=%s]' % k); pg.wait_for_timeout(200)
            pg.evaluate("document.querySelector('.st-sort').scrollIntoView({block:'start'})"); pg.wait_for_timeout(150)
            pg.screenshot(path='%s/%s_%s.png' % (OUT, tag, k))
            cur = vals(pg)
            check(sorted(cur) == sorted(base), tag + ' ' + k + ': 이름·수치·막대 길이 그대로')
            if exp[k]: check(names(pg) == exp[k], tag + ' ' + k + ' 순서 ' + ','.join(names(pg)))
            if k == 'visit':
                w = pg.eval_on_selector_all('#stScroll .st-card:has(.st-sort) .st-hr .v', 'els=>els.map(e=>+((e.textContent.split("방문 ")[1])||"0").replace(/,/g,""))')
                check(w == sorted(w, reverse=True), tag + ' 방문 많은 순')
            if k == 'name': check(names(pg)[0] == '고1-1', tag + ' 이름순 첫 줄 ' + names(pg)[0])
            pg.click('.st-sb[data-s=%s]' % k) if False else None
        check(names(pg)[0] == '초6-1', tag + ' 다시 시간순')
        # 기간 전환·새로고침해도 유지
        pg.click('.st-sb[data-s=grade]'); pg.click('#stChips .chip[data-d="30"]'); pg.wait_for_timeout(500)
        check(names(pg)[0] == '초1-2' and pg.get_attribute('.st-sb[data-s=grade]', 'aria-checked') == 'true', tag + ' 30일로 바꿔도 학년·반 순 유지')
        pg.click('#stChips .chip[data-d="1"]'); pg.wait_for_timeout(400)
        check(names(pg)[0] == '초1-2', tag + ' 오늘로 바꿔도 유지')
        pg.reload(); pg.wait_for_timeout(1500)
        inp = pg.query_selector('input[type=password]:visible, input[inputmode=numeric]:visible')
        if inp and m:
            inp.fill(m.group(1).strip('.')); inp.press('Enter'); pg.wait_for_timeout(1000)
        pg.evaluate("JMAdminApp.ext.setView('st')"); pg.wait_for_selector('.st-sort', timeout=8000); pg.wait_for_timeout(300)
        check(names(pg)[0] == '초1-2', tag + ' 새로고침해도 유지')
        pg.evaluate("document.querySelector('.st-sort').scrollIntoView({block:'start'})"); pg.wait_for_timeout(150)
        pg.screenshot(path='%s/%s_reload_grade.png' % (OUT, tag))
        check(not errs, tag + ' 콘솔 오류 0 ' + str(errs[:3]))
        ctx.close()
    b.close()
print('FAILS:', fails)
sys.exit(1 if fails else 0)
