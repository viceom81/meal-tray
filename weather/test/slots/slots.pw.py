# 하루 열기 시간대 묶음·활동 연동 화면 점검(playwright, 파이썬): python3 weather/test/slots/slots.pw.py [출력폴더]
# 가짜 시계(?date=&time=)로 시간대 표시, 활동 등록부에 가짜 활동을 넣어 고르기 판·단계 창 단추에 나오는지, 온도계 열기→닫기→단계 화면으로 돌아오는지 봐요.
import os, sys, json, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/slots'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))   # 저장소 맨 위
os.makedirs(OUT, exist_ok=True)
BASE = 'http://wt.test/weather/index.html'
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', '')
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    body = open(fp, 'rb').read()
    if u.endswith('/weather/index.html'):   # index.html 에 activities.js 가 아직 없으면 dayopen.js 앞에 끼워 넣어 시험해요
        t = body.decode('utf-8')
        if 'js/activities.js' not in t: t = t.replace('<script src="js/dayopen.js', '<script src="js/activities.js"></script><script src="js/dayopen.js', 1)
        body = t.encode('utf-8')
    route.fulfill(status=200, body=body, content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def mk(p, w, h, touch=False):
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, service_workers='block')
    ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); return b, pg, errs
def rect_in(pg, sel, W, H):
    r = pg.evaluate("(s)=>{var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}", sel)
    return r and r[0] >= -1 and r[1] >= -1 and r[2] <= W + 1 and r[3] <= H + 1
with sync_playwright() as p:
    for tag, W, H in [('wide', 1920, 1080), ('fold', 884, 1104), ('big', 1820, 2048), ('land', 844, 390), ('port', 390, 844)]:
        b, pg, errs = mk(p, W, H, touch=W < 900)
        pg.goto(BASE + '?dayopen=open&date=2026-12-04&time=08:30&sw=off'); pg.wait_for_timeout(4200)
        pg.evaluate("JMActivities.register({id:'fake-act',name:'가짜 활동',icon:'btn_site.svg',group:'날씨',open:function(){JMBoard.openModal('<div id=\"fk\" style=\"padding:40px\">가짜</div>',{name:'fake',width:600,label:'가짜'});return true;}})")
        check(pg.evaluate("!!document.querySelector('.do-card.now')"), f'{tag}: 카드 + 「지금」')
        check(rect_in(pg, '.do-box', W, H), f'{tag}: 창이 화면 안')
        pg.screenshot(path=f'{OUT}/{tag}_1cards.png')
        pg.click('.do-card.now'); pg.wait_for_timeout(1600); pg.click('.do-bb[data-r=next]'); pg.wait_for_timeout(2600)
        check(pg.evaluate("JMDayOpen.state().run.id") == 'weather', f'{tag}: 날씨 단계')
        acts = pg.evaluate("JMDayOpen.stepActs('weather')")
        check('thermo' in acts and 'fake-act' in acts, f'{tag}: 날씨 단계에 온도계 공부 + 새로 등록한 활동 단추 {acts}')
        check(rect_in(pg, '.do-band', W, H) and rect_in(pg, '.do-acts', W, H), f'{tag}: 진행 띠·활동 줄이 화면 안')
        pg.screenshot(path=f'{OUT}/{tag}_2weather.png')
        pg.click('.do-act[data-a=thermo]'); pg.wait_for_timeout(4000)
        check(pg.evaluate("!!document.querySelector('.jmth')") and pg.evaluate("JMDayOpen.state().run.phase") == 'act', f'{tag}: 온도계 활동 열림')
        check(rect_in(pg, '.do-band', W, H), f'{tag}: 활동 중에도 진행 띠 보임')
        pg.screenshot(path=f'{OUT}/{tag}_3thermo.png')
        pg.click('.jmth [data-act=close]'); pg.wait_for_timeout(3500)
        check(pg.evaluate("JMDayOpen.state().run.id") == 'weather' and pg.evaluate("JMDayOpen.state().run.phase") == 'open' and pg.evaluate("JMBoard.modalName()") == 'detail', f'{tag}: 닫으면 하루 열기 날씨 단계로 돌아옴(메인 화면 아님)')
        pg.click('.do-act[data-a=fake-act]'); pg.wait_for_timeout(2500)
        check(pg.evaluate("JMBoard.modalName()") == 'fake', f'{tag}: 가짜 활동도 열림')
        pg.evaluate("JMBoard.closeModal()"); pg.wait_for_timeout(3500)
        check(pg.evaluate("JMDayOpen.state().run.id") == 'weather' and pg.evaluate("JMBoard.modalName()") == 'detail', f'{tag}: 가짜 활동도 닫으면 단계로 돌아옴')
        check(not errs, f'{tag}: 오류 없음 {errs}')
        b.close()
    # 고르기 판에 등록부 활동이 나오는지
    b, pg, errs = mk(p, 1920, 1080)
    pg.goto(BASE + '?dayopen=edit&date=2026-12-04&time=08:30&sw=off'); pg.wait_for_timeout(4200)
    pg.evaluate("JMActivities.register({id:'fake-act',name:'가짜 활동',icon:'btn_site.svg',group:'날씨',open:function(){return true}})")
    pg.wait_for_timeout(300); pg.click('.do-slot[data-slot="0"]'); pg.click('[data-do=pick]'); pg.wait_for_timeout(500)
    names = pg.evaluate("[].map.call(document.querySelectorAll('.do-pgrid .do-pc b'),function(e){return e.textContent})")
    check('온도계 공부' in names and '가짜 활동' in names, '고르기 판에 온도계 공부·가짜 활동')
    pg.screenshot(path=f'{OUT}/picker.png'); b.close()
    # 가짜 시계: 시간대 표시 한 개 · 토요일은 없음
    for tag, d, t, want in [('0830', '2026-12-04', '08:30', '아침 열기'), ('1030', '2026-12-04', '10:30', '수업 중'), ('1150', '2026-12-04', '11:50', '급식 전'), ('1330', '2026-12-04', '13:30', '수업 중'), ('sat', '2026-12-05', '10:30', None)]:
        b, pg, errs = mk(p, 1920, 1080)
        pg.goto(BASE + f'?dayopen=open&date={d}&time={t}&sw=off'); pg.wait_for_timeout(4200)
        marks = pg.evaluate("[].map.call(document.querySelectorAll('.do-now-tag'),function(e){return e.closest('.do-cardw').querySelector('.do-cname').textContent})")
        check((marks == [want]) if want else marks == [], f'{tag} {t}: 「지금」 = {marks}')
        pg.screenshot(path=f'{OUT}/clock_{tag}.png'); b.close()
print('FAILED: %d' % len(fails) if fails else 'ALL OK'); sys.exit(1 if fails else 0)
