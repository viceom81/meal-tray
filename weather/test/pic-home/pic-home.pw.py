# 급식 그림 전용 저장소(menu-photos) 화면 시험(playwright): python3 weather/test/pic-home/pic-home.pw.py [캡처폴더]
#  새 저장소는 실제 주소를 흉내 내요(--live 를 붙이면 진짜 저장소에서 받아요).
#  정문·배봉초·새 학교(창고 판) × 정상 · 새 저장소 막힘 · 그림만 안 열림 → 급식판·흑백 견본·오늘 급식·PPT·수저 고르기·생각하기·글자 짝꿍
import json, mimetypes, os, subprocess, sys, tempfile, zipfile
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
LIVE = '--live' in sys.argv
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/pic-home'); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
HOME = 'https://viceom81.github.io/menu-photos/'
MP = tempfile.mkdtemp(); subprocess.run(['node', ROOT + '/tools/menu-photos/sync.mjs', MP], check=True, stdout=subprocess.DEVNULL)
ST = tempfile.mkdtemp(); subprocess.run(['node', ROOT + '/tools/store/build.mjs', 'program', ST], check=True, stdout=subprocess.DEVNULL)
CARD = subprocess.run(['node', '--input-type=module', '-e', "import {HOUSES} from '%s/tools/store/schools.mjs'; console.log(JSON.stringify(HOUSES.find(h=>h.practice&&h.model==='class')))" % ROOT], check=True, capture_output=True, text=True).stdout.strip()
DAY = '20261203'
DISH = {'a': '흑미밥<br/>콩비지찌개<br/>임연수카레구이<br/>삼색나물무침<br/>배추김치<br/>메론', 'b': '달걀찜<br/>된장국<br/>깻잎김치<br/>사과<br/>쌀밥<br/>오이무침'}
fails = []; PPT = {}
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: fails.append(m)
def answer(route, fp, cors=False):
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream', headers={'Access-Control-Allow-Origin': '*'} if cors else {})
mimetypes.add_type('image/webp', '.webp')
def ctx(b, mode, store=False):
    c = b.new_context(viewport={'width': 1600, 'height': 900}, service_workers='block', locale='ko-KR', timezone_id='Asia/Seoul', accept_downloads=True); c.seen = []
    def go(route):
        u = route.request.url; p = unquote(u.split('?')[0]); c.seen.append(p)
        if u.startswith('http://wt.test/meal-tray/'): return answer(route, ROOT + p[len('http://wt.test/meal-tray'):])
        if u.startswith('http://st.test/now/'): return answer(route, ST + p[len('http://st.test/now'):])
        if u.startswith(HOME):
            if mode == 'blocked' or (mode == 'nopics' and not p.endswith('list.json')): return route.abort()
            if LIVE: return route.continue_()
            return answer(route, MP + p[len(HOME) - 1:], True)
        if 'mealServiceDietInfo' in u: return route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps({'mealServiceDietInfo': [{'head': []}, {'row': [{'MLSV_YMD': DAY, 'MMEAL_SC_NM': '중식', 'DDISH_NM': DISH['b' if store else 'a']}]}]}, ensure_ascii=False))
        route.abort()
    c.route('**/*', go)
    if store: c.add_init_script('if(!window.name)window.name=' + json.dumps('jmhouse:' + json.dumps(dict(json.loads(CARD), practice=False), ensure_ascii=False)) + ';')
    return c
PICS = "[...document.images].filter(i=>/photos_(food|shared|baebong)\\//.test(i.src)).map(i=>({s:decodeURIComponent(i.src),w:i.complete?i.naturalWidth:0}))"
def look(pg, name, mode, need=3, home=True):
    pics = pg.evaluate(PICS); bad = [x['s'] for x in pics if not x['w']]; frm = [x for x in pics if x['s'].startswith(HOME)]
    check(len(pics) >= need and not bad, '%s [%s] 그림 %d장 모두 보임 %s' % (name, mode, len(pics), bad[:2]))
    if mode == 'ok' and home: check(len(frm) >= need, '%s [%s] 새 저장소에서 온 그림 %d장' % (name, mode, len(frm)))
    if mode != 'ok': check(not frm, '%s [%s] 예전 자리 그림으로 보임' % (name, mode))
def errs(pg):
    e = []; pg.on('pageerror', lambda x: e.append(str(x))); return e
with sync_playwright() as p:
    b = p.chromium.launch(channel=os.environ.get('PW_CHANNEL') or None)
    for mode in (['ok'] if LIVE else ['ok', 'nopics', 'blocked']):
        for school, base, q in [('정문', 'http://wt.test/meal-tray/', ''), ('배봉초', 'http://wt.test/meal-tray/', '&school=baebong'), ('새 학교', 'http://st.test/now/', '')]:
            tag = {'정문': 'jm', '배봉초': 'bb', '새 학교': 'new'}[school]; store = school == '새 학교'; c = ctx(b, mode, store)
            # 급식판: 1단계(컬러) · 2단계(흑백 견본은 캔버스로 만들어요)
            for lv in (1, 2):
                pg = c.new_page(); e = errs(pg); pg.goto(base + 'tray/index.html?from=board&date=2026-12-03&level=%d%s' % (lv, q)); pg.wait_for_selector('.card img', timeout=15000); pg.wait_for_timeout(1500)
                look(pg, '%s 급식판 %d단계' % (school, lv), mode, 2 if store else 3, home=school != '배봉초' )
                if lv == 2: check(pg.evaluate("[...document.images].filter(i=>i.src.startsWith('data:image/png')&&i.naturalWidth>0).length") >= 2, '%s [%s] 흑백 견본이 만들어짐' % (school, mode))
                pg.screenshot(path='%s/%s_%s_tray%d.png' % (OUT, tag, mode, lv)); check(not e, '%s 급식판 %d 오류 0 %s' % (school, lv, e[:1])); pg.close()
            if school == '배봉초': check(any('photos_baebong/' in u for u in c.seen) and not any(u.startswith(HOME) and 'baebong' in u for u in c.seen), '배봉초 사진은 이 저장소에서만')
            if school == '정문' and mode == 'ok': check(not any('meal-tray/photos_food/' in u and '수제야채피클' not in u for u in c.seen), '정문 급식판: 예전 그림 폴더를 읽지 않음')
            # 오늘 급식 한 장 · PPT
            pg = c.new_page(); e = errs(pg); pg.goto(base + 'index.html?from=board&view=today&date=' + DAY + q); pg.wait_for_selector('img.food', timeout=15000); pg.wait_for_timeout(1500)
            look(pg, school + ' 오늘 급식', mode, 2 if store else 3, home=school != '배봉초'); pg.screenshot(path='%s/%s_%s_today.png' % (OUT, tag, mode)); pg.close()
            pg = c.new_page(); e = errs(pg); pg.goto(base + 'index.html?from=board' + q); pg.wait_for_selector('[data-dl]', timeout=15000); pg.wait_for_timeout(1000)
            with pg.expect_download(timeout=60000) as dl: pg.click('[data-dl]')
            z = zipfile.ZipFile(dl.value.path()); names = z.namelist(); n = [sum('ppt/media/' in x for x in names), sum(z.read(x).decode('utf8').count('준비 중') for x in names if x.startswith('ppt/slides/slide'))]
            check(n[0] >= 8, '%s [%s] PPT 에 그림이 들어감(그림 수, 준비 중 글자 수) %s' % (school, mode, n)); PPT.setdefault(school, []).append(n)
            check(not e, school + ' 오늘 급식 오류 0 ' + str(e[:1])); pg.close(); c.close()
        # 정문: 수저 고르기 · 생각하기 · 글자 짝꿍 낱말 · 낱말 학습지
        c = ctx(b, mode)
        for name, u, need in [('수저 고르기', 'weather/pbs/utensil/index.html?mock&seed=3', 1), ('생각하기', 'weather/pbs/think/index.html?mock&seed=3', 1)]:
            pg = c.new_page(); e = errs(pg); pg.goto('http://wt.test/meal-tray/' + u); pg.wait_for_timeout(3500); look(pg, name, mode, need); check(not e, name + ' 오류 0 ' + str(e[:1])); pg.close()
        c.seen.clear(); pg = c.new_page(); e = errs(pg); pg.goto('http://wt.test/meal-tray/weather/index.html?date=2026-12-03&time=11:30'); pg.wait_for_timeout(5000)
        check(not any(u.startswith(HOME) and not u.endswith('list.json') for u in c.seen) and sum(u.endswith('menu-photos/list.json') for u in c.seen) <= 1, '상황판 첫 화면: 그림은 받지 않고 이름 목록만 많아야 한 번')
        r = pg.evaluate("""async()=>{localStorage.setItem('jm-tray.cache',JSON.stringify({'20261203':{ymd:'20261203',rice:'흑미밥',soup:'콩비지찌개',small:['배추김치','메론']}}));const l=await JMHangulWords.get('meal').catch(()=>null)||[];return l.filter(x=>x.pic).map(x=>new URL(x.pic,location.href).href)}""")
        check(len(r) >= 3 and all(x.startswith(HOME) == (mode != 'blocked') for x in r), '글자 짝꿍 급식 낱말 그림 주소 [%s] %d개' % (mode, len(r))); check(not e, '상황판 오류 0 ' + str(e[:1])); pg.close(); c.close()
    for s, v in PPT.items(): check(all(x == v[0] for x in v), '%s PPT 는 어느 쪽에서 받아도 그림 수가 같음 %s' % (s, v))
    b.close()
print('\nFAIL %d' % len(fails) if fails else '\n전부 통과'); sys.exit(1 if fails else 0)
