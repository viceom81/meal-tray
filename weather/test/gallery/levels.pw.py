# 에이랩 학교급·교과 분류와 「수업」·「업무」 두 줄 화면 점검: python3 weather/test/gallery/levels.pw.py [출력폴더] [--data=<jm-gallery 폴더>]
#  진짜 서버는 부르지 않아요(목록·올리기 모두 가짜 응답). --data 를 주면 그 폴더의 진짜 목록으로 그려요(미리 보기용, 2배 크기).
import os, sys, json, threading, functools, http.server
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/alab_levels'); os.makedirs(OUT, exist_ok=True)
DATA = next((a[7:] for a in sys.argv[1:] if a.startswith('--data=')), '')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
LAB = 'http://127.0.0.1:%d/weather/gallery/' % srv.server_port
fails, posts, CORS = [], [], {'Access-Control-Allow-Origin': '*'}
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: fails.append(m)
def link(i, t, s, g): return {'id': i, 'title': t, 'desc': '설명', 'author': '시험', 'subjects': s, 'grades': g, 'url': 'https://viceom81.github.io/a/'}
def up(i, t, s, sc): return {'id': i, 'title': t, 'desc': '설명', 'author': '시험', 'authorShown': True, 'subjects': s, 'grades': ['전학년'], 'type': 'link', 'url': 'https://padlet.com/example/a', 'file': '', 'status': 'published', 'school': sc, 'created': '2026-12-08', 'updated': '2026-12-08'}
LINKS = {'v': 1, 'links': [link('l-old-1', '옛 글자 수학', 'math', '초1~2'), link('l-old-2', '옛 글자 중고', ['science'], '중고'), link('l-all', '모두 국어', ['korean'], ['전학년']), link('l-job', '직업 놀이', ['practical_arts', 'career'], ['초5~6', '중', '고·전공'])]}
INDEX = {'v': 1, 'apps': []}
if DATA: LINKS, INDEX = [json.load(open(os.path.join(DATA, n), encoding='utf-8')) for n in ('links.json', 'index.json')]
INDEX['apps'] += [up('g-biz-01', '연수 이수 정리표', ['biz_training'], 'baebong'), up('g-biz-02', '가정통신문 틀 모음', ['biz_docs'], 'baebong')]
def ext(route):
    p = route.request.url.split('?')[0]; J = lambda o: route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(o))
    if p.endswith('/jm-gallery/index.json'): return J(INDEX)
    if p.endswith('/jm-gallery/links.json'): return J(LINKS)
    if p.endswith('/jm-gallery/rules.json'): return J(json.load(open(ROOT + '/weather/gallery/rules.json', encoding='utf-8')))
    if DATA and '/jm-gallery/' in p and os.path.isfile(os.path.join(DATA, p.split('/jm-gallery/')[1])): return route.fulfill(status=200, headers=CORS, path=os.path.join(DATA, p.split('/jm-gallery/')[1]))
    if p.startswith('https://script.google.com/') and route.request.method == 'POST':
        b = json.loads(route.request.post_data or '{}'); posts.append(b)
        return J({'ok': True, 'ids': [], 'likes': {}} if b.get('action') == 'galleryBlocklist' else {'ok': True, 'id': 'g-new-1', 'status': 'published'})
    route.abort()
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def new(q=''):
        c = b.new_context(viewport={'width': 1366, 'height': 768}, device_scale_factor=2 if DATA else 1, service_workers='block'); c.set_default_timeout(8000)
        c.route(lambda u: not u.startswith('http://127.0.0.1'), ext); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(LAB + q); return c, pg, errs
    shot = lambda pg, n: (pg.wait_for_timeout(500), pg.screenshot(path=OUT + '/' + n + '.png'))
    chips = lambda pg, k: pg.locator('.gl-chip[data-key=%s]' % k).all_inner_texts()
    ids = lambda pg: pg.locator('.gl-card').evaluate_all('l=>l.map(e=>e.dataset.id)')
    flt = lambda pg, k, v: pg.locator('.gl-chip[data-key=%s][data-v="%s"]' % (k, v)).click()
    # ① 정문: 수업만
    c, pg, errs = new(); pg.locator('.gl-card').first.wait_for(); shot(pg, '1_정문_전체')
    check(chips(pg, 'grade') == ['전체', '초', '중', '고(전공)'], '정문: 학교급 단추')
    check(pg.locator('.gl-line').count() == 0 and not [i for i in ids(pg) if i.startswith('g-biz')], '정문: 업무 줄도 업무 자료도 안 보임')
    flt(pg, 'grade', '초'); t = chips(pg, 'subj'); check(t[1:7] == ['국어', '수학', '바른 생활', '슬기로운 생활', '즐거운 생활', '사회'] and '진로와 직업' not in t, '정문 초: 초등 교과 ' + str(t)); shot(pg, '2_정문_초')
    flt(pg, 'grade', '고·전공'); t = chips(pg, 'subj'); check('진로와 직업' in t and '실과' not in t and '바른 생활' not in t, '정문 고(전공): 고등 교과 ' + str(t)); shot(pg, '3_정문_고전공')
    check(pg.locator('.gl-chip[data-key=subj][data-v=health]').is_disabled(), '작품이 없는 교과(보건)는 흐리게')
    if not DATA:
        check(ids(pg) == ['l-old-2', 'l-all', 'l-job'], '고(전공): 옛 「중고」 글자와 전 학년도 나옴 ' + str(ids(pg)))
        flt(pg, 'subj', 'career'); check(ids(pg) == ['l-job'], '고(전공) 진로와 직업'); flt(pg, 'grade', '초'); check(ids(pg) == ['l-old-1', 'l-all', 'l-job'], '초등에 없는 교과를 고른 채 초로 바꾸면 「전체」로 ' + str(ids(pg)))
    check(errs == [], '정문 오류 0 ' + str(errs)); c.close()
    # ② 정문에서도 업무 홈이 주는 주소(?app=)로는 열려요
    c, pg, errs = new('?app=g-biz-01'); pg.locator('.gl-detail').wait_for(); check('연수 이수 정리표' in pg.locator('.gl-detail').inner_text() and '연수·복무' in pg.locator('.gl-detail').inner_text(), '정문: ?app= 으로 업무 자료 열림'); c.close()
    # ③ 정문 올리기: 줄 고르기 없음, 학교 이름표 안 보냄
    def send(pg, t):
        pg.locator('#fLinkUrl').fill('https://padlet.com/example/' + t); pg.locator('#fTitle').fill('시험 ' + t); pg.locator('#fDesc').fill('설명'); pg.locator('#fName').fill('시험선생')
    c, pg, errs = new('?tab=upload'); pg.locator('.gl-choice').nth(1).click(); check(pg.locator('.gl-upline').count() == 0, '정문 올리기: 줄 고르기 없음'); send(pg, 'one')
    pg.locator('[data-act=more]').click(); g = lambda v: pg.locator('.gl-chip[data-act=mchip][data-v="%s"]' % v)
    g('중').click(); check(g('right_life').count() == 0 and g('career').count() == 1, '올리기: 중을 고르면 중학교 교과만'); g('career').click(); shot(pg, '4_정문_올리기'); pg.locator('[data-act=final]').click(); pg.locator('#glNext').click(); pg.locator('.gl-wait').wait_for()
    m = posts[-1]; check(m['meta']['subjects'] == ['career'] and m['meta']['grades'] == ['중'] and 'school' not in m, '정문 올리기 내용 ' + str(m['meta']['subjects'])); check(errs == [], '올리기 오류 0 ' + str(errs)); c.close()
    # ④ 다른 학교: 수업·업무 두 줄
    c, pg, errs = new('?school=baebong'); pg.locator('.gl-card').first.wait_for(); check(pg.locator('.gl-line').count() == 2 and not [i for i in ids(pg) if i.startswith('g-biz')], '배봉초: 두 줄, 처음은 수업'); shot(pg, '5_다른학교_수업')
    pg.locator('.gl-line[data-v=work]').click(); check(ids(pg) == ['g-biz-02', 'g-biz-01'] and pg.locator('.gl-chip[data-key=grade]').count() == 0, '배봉초 업무 줄 ' + str(ids(pg))); shot(pg, '6_다른학교_업무')
    flt(pg, 'subj', 'biz_training'); check(ids(pg) == ['g-biz-01'], '업무 갈래로 거르기')
    pg.locator('[data-t=upload]').click(); pg.locator('.gl-choice').nth(1).click(); check(pg.locator('.gl-upline .gl-line.on').get_attribute('data-v') == 'work', '업무 줄에서 올리면 업무로'); send(pg, 'two'); shot(pg, '7_다른학교_업무올리기')
    pg.locator('[data-act=final]').click(); pg.locator('#glNext').click(); pg.locator('.gl-wait').wait_for(); m = posts[-1]; check(m['meta']['subjects'] == ['biz_etc'] and m['school'] == 'baebong', '업무 올리기: 갈래와 올린 학교 ' + str((m['meta']['subjects'], m.get('school'))))
    check(errs == [], '배봉초 오류 0 ' + str(errs)); c.close(); b.close()
print('실패 %d건' % len(fails), fails); sys.exit(1 if fails else 0)
