# 글자 짝꿍 단독 앱 화면 점검(playwright): python3 hangul/test/app.pw.py [출력폴더] [대표 스크린샷 폴더]
#   1920x1080 · 1820x2048 · 540x1200 · 844x390 · 390x844(아이폰) 에서
#   사진 올리기(시험용 그림을 만들어서) → 자르기(확대·옮기기) → 이름 「사과」·「돼지고기김치볶음밥」(검증: 영어·낱자·중복 거절) → 꾸러미 저장
#   → 학습 시작(쉬움·누르기 끝까지 · 어려움·다이얼 끝까지, 그림 자리에 내 사진) → 새로고침 후 유지 → 내보내기(.json 사진 포함) → 꾸러미 지우기 → 가져오기
#   → 오프라인(서비스 워커)으로 다시 열고 학습 시작 · 단추 56px·가로 스크롤·넘침 · 콘솔 오류 0 · 스크린샷
# 필요: python3 -m pip install playwright pillow && playwright install chromium (저장소 바깥 폴더를 http 로 직접 띄워요 — 서비스 워커 점검 때문)
import os, sys, json, threading, functools, tempfile, http.server, socketserver
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hg-shots'
REP = sys.argv[2] if len(sys.argv) > 2 else OUT
ONLY = os.environ.get('HG_ONLY', '')
os.makedirs(OUT, exist_ok=True); os.makedirs(REP, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: fails.append(m)

# ── 시험용 그림 ──
TMP = tempfile.mkdtemp(prefix='hg-img-')
im = Image.new('RGB', (900, 600), '#BFE6FB'); d = ImageDraw.Draw(im)
d.ellipse((300, 150, 600, 450), fill='#E53935', outline='#5B4636', width=8); d.rectangle((440, 90, 460, 170), fill='#7A5A3A'); d.ellipse((460, 100, 560, 150), fill='#5DB35A')
APPLE = os.path.join(TMP, 'apple.jpg'); im.save(APPLE, quality=90)
im = Image.new('RGBA', (500, 800), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.ellipse((60, 250, 440, 560), fill='#F5F5F0', outline='#5B4636', width=8); d.ellipse((120, 300, 380, 520), fill='#C68642')
for x, y in [(170, 350), (250, 420), (320, 360), (200, 470)]: d.ellipse((x, y, x + 40, y + 30), fill='#B71C1C')
RICE = os.path.join(TMP, 'rice.png'); im.save(RICE)

# ── http 서버(저장소의 부모 폴더 → /meal-tray/hangul/) ──
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=os.path.dirname(REPO)))
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = 'http://127.0.0.1:%d/%s/hangul/' % (srv.server_address[1], os.path.basename(REPO))

AUDIT = """()=>{
  const vw=innerWidth, vh=innerHeight, out=[], small=[], over=[];
  const view=document.querySelector('.view:not([hidden])'), dlg=document.querySelector('.dlg:not([hidden])'), scope=dlg||view;
  const vis=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&!e.closest('[hidden]')&&getComputedStyle(e).visibility!=='hidden'};
  const els=[...scope.querySelectorAll('button,.btn,select,input[type=text]')].filter(vis);
  els.forEach(b=>{const r=b.getBoundingClientRect(), nm=(b.id||b.className||b.tagName).toString().slice(0,24)+':'+(b.textContent||'').trim().slice(0,10);
    if(r.left<-1||r.right>vw+1) out.push(nm+' '+Math.round(r.left)+'~'+Math.round(r.right));
    if(r.width<55.5||r.height<55.5) small.push(nm+' '+Math.round(r.width)+'x'+Math.round(r.height));
    if(b.tagName==='BUTTON'&&b.scrollWidth>b.clientWidth+2) over.push('글 넘침 '+nm+' '+b.scrollWidth+'>'+b.clientWidth); });
  [...scope.querySelectorAll('h1,h2,.pk-t b,.wd-t,.name-msg,.hint,.privacy')].filter(vis).forEach(e=>{const r=e.getBoundingClientRect(); if(r.right>vw+1) over.push('화면 밖 글 '+e.className+' '+e.textContent.slice(0,12));});
  const hs=document.documentElement.scrollWidth>vw+1;
  return {out,small,over,hs,wb:getComputedStyle(document.body).wordBreak, view:view&&view.dataset.view};
}"""
def audit(pg, tag, allow=()):
    r = pg.evaluate(AUDIT)
    sm = [x for x in r['small'] if not any(a in x for a in allow)]
    check(not r['out'], tag + ' 화면 밖 단추 없음 ' + str(r['out'][:3]))
    check(not sm, tag + ' 단추 56px 이상 ' + str(sm[:4]))
    check(not r['over'], tag + ' 글 넘침 없음 ' + str(r['over'][:3]))
    check(not r['hs'], tag + ' 가로 스크롤 없음')
    check(r['wb'] == 'keep-all', tag + ' keep-all')
    return r

ENG = "document.querySelector('.hf-root')&&document.querySelector('.hf-root')._hf"
TSTATE = """(()=>{const a=document.querySelector('.hf-root')&&document.querySelector('.hf-root')._hf; if(!a) return {ph:'none'}; const s=a.state, st=s.steps[s.pi], b=s.dial;
  const o={ph:s.phase, kind:st&&st.kind, word:s.word, wi:s.wi, n:s.round.length, t:s.pk.todo[0]||null, pend:!!s.pk.pend, pcs:document.querySelectorAll('.hf-pc:not(.hf-lock):not(.hf-gone)').length,
    rec:s.pk.rec?s.pk.rec.r:null, okdis:(document.querySelector('.hf-ok')||{}).disabled, board:!!b, input:s.input, lv:s.lv&&s.lv.id,
    cont:!!document.querySelector('[data-a=cont]'), next:!!document.querySelector('[data-a=nextword]'), hear:!!document.querySelector('[data-a=hear]'), go:!!document.querySelector('.hf-go')};
  if(b){const r=b.current(), d=r&&b.dials[r]; o.r=r; o.busy=b.state.busy; o.demo=b.state.demo; if(d){o.idx=d.index(); o.ans=d.ans; o.dn=d.n; o.locked=d.isLocked();}}
  return o;})()"""
def click(pg, sel):
    pg.locator(sel).first.click()
def solve(pg, tag, shot=None, want_words=None):
    """한 판(낱말 여러 개)을 결과 화면까지. 누르기·다이얼 둘 다"""
    seen = []; shot_done = False; last = None; stall = 0
    for _ in range(6000):
        pg.wait_for_timeout(60)
        s = pg.evaluate(TSTATE)
        if s['ph'] == 'result': break
        if s['ph'] == 'none': check(False, tag + ' 활동 창이 사라짐'); return seen
        if s['word'] and (not seen or seen[-1] != s['word']): seen.append(s['word'])
        if s['ph'] == 'intro':
            if pg.locator('.hf-go').first.is_disabled(): click(pg, '.hf-pic')
            pg.wait_for_timeout(120); click(pg, '.hf-go'); continue
        if s['ph'] == 'done':
            if s['next']: pg.wait_for_timeout(300); click(pg, '[data-a=nextword]'); pg.wait_for_timeout(300)
            continue
        if s['ph'] != 'build': continue
        if shot and not shot_done and (s['t'] or s['board']) and s['kind'] not in ('see', 'demo'):
            pg.wait_for_timeout(700); pg.screenshot(path=shot); shot_done = True
        if s['cont']: click(pg, '[data-a=cont]'); continue
        if s['kind'] in ('see',): continue
        if s['kind'] == 'demo':
            for sel in ('.hf-split', '.hf-join', '[data-a=skip]'):
                if pg.locator(sel + ':not([disabled])').count(): click(pg, sel); pg.wait_for_timeout(400); break
            continue
        if s['kind'] == 'hear':
            if s['hear']: click(pg, '[data-a=hear]'); pg.wait_for_timeout(500)
            if pg.locator('.hf-ok:not([disabled])').count(): click(pg, '.hf-ok')
            continue
        if s['board']:
            if not s.get('r') or s.get('busy') or s.get('locked') or s.get('demo'): continue
            dd = (s['ans'] - s['idx']) % s['dn']; bw = s['dn'] - dd
            if dd:
                sel, k = ('.hdb-up', dd) if dd <= bw else ('.hdb-dn', bw)
                for _ in range(k): click(pg, sel); pg.wait_for_timeout(260)
                pg.wait_for_timeout(350); continue
            click(pg, '.hdb-ok'); pg.wait_for_timeout(350); continue
        t = s['t']
        if t and s['pcs'] > 0 and not s['pend'] and s['rec'] == t['r']:
            pg.locator('.hf-pc[data-j="%s"][data-r="%s"]:not(.hf-lock)' % (t['j'], t['r'])).first.click(); pg.wait_for_timeout(250); continue
        if s['pend'] and s['okdis'] is False: click(pg, '.hf-ok'); pg.wait_for_timeout(200); continue
        key = json.dumps(s, sort_keys=True)
        stall = stall + 1 if key == last else 0; last = key
    else:
        check(False, tag + ' 결과까지 못 감 ' + json.dumps(pg.evaluate(TSTATE), ensure_ascii=False))
    check(pg.evaluate(TSTATE)['ph'] == 'result', tag + ' 결과 화면까지(낱말 ' + ','.join(seen) + ')')
    if want_words: check(all(w in seen for w in want_words), tag + ' 내 낱말로 했어요 ' + str(want_words))
    return seen

def add_word(pg, tag, img, name, shots=None, first=False):
    if pg.locator('#addPackRow:not([hidden])').count():
        check('내 꾸러미' in pg.inner_text('#addPack'), tag + ' 꾸러미가 없으면 「새 꾸러미: 내 꾸러미」')
    pg.set_input_files('#inFile', img)
    pg.wait_for_selector('#s2:not([hidden]) canvas.cr-cv', timeout=8000); pg.wait_for_timeout(300)
    if shots and shots.get('crop0'): audit(pg, tag + ' 자르기')
    click(pg, '#zIn'); pg.wait_for_timeout(100)
    bb = pg.locator('.cr-cv').bounding_box(); cx, cy = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx + 40, cy + 25, steps=6); pg.mouse.up()
    z = float(pg.input_value('#zRange')); check(z > 1.1, tag + ' 확대 단추 → 배율 %.2f' % z)
    if shots and shots.get('crop'): pg.screenshot(path=shots['crop'])
    click(pg, '#btnCropOk'); pg.wait_for_selector('#s3:not([hidden])'); pg.wait_for_timeout(200)
    check(pg.locator('#namePic img').count() == 1, tag + ' 자른 사진 미리보기')
    if first:   # 검증: 영어·낱자 거절, 정리 안내
        pg.fill('#inName', 'apple'); check(pg.locator('#btnSave').is_disabled() and '한글' in pg.inner_text('#nameMsg'), tag + ' 영어만 → 저장 막힘')
        pg.fill('#inName', 'ㅅㅏ과'); check(pg.locator('#btnSave').is_disabled() and '낱자' in pg.inner_text('#nameMsg'), tag + ' 낱자 → 저장 막힘')
        pg.fill('#inName', '사과(국내산)'); check(not pg.locator('#btnSave').is_disabled() and '「사과」' in pg.inner_text('#nameMsg'), tag + ' 괄호 정리 안내')
    pg.fill('#inName', name); pg.wait_for_timeout(100)
    check(not pg.locator('#btnSave').is_disabled(), tag + ' 「%s」 저장 가능 · %s' % (name, pg.inner_text('#nameMsg')))
    if len(name) >= 7: check('덩어리' in pg.inner_text('#nameSplit'), tag + ' 긴 낱말 덩어리 미리보기 ' + pg.inner_text('#nameSplit'))
    if shots and shots.get('name'): pg.wait_for_timeout(200); pg.screenshot(path=shots['name'])
    audit(pg, tag + ' 이름 화면')
    click(pg, '#btnSave'); pg.wait_for_selector('#vPack:not([hidden])', timeout=8000); pg.wait_for_timeout(400)

def set_opt(pg, seg, v):
    pg.locator('#%s button[data-v="%s"]' % (seg, v)).click(); pg.wait_for_timeout(80)

SIZES = [('big', 1920, 1080, False), ('tall', 1820, 2048, False), ('port', 540, 1200, True), ('land', 844, 390, True), ('iphone', 390, 844, True)]
with sync_playwright() as p:
    b = p.chromium.launch()
    for tag, W, H, touch in SIZES:
        if ONLY and tag not in ONLY.split(','): continue
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, accept_downloads=True, locale='ko-KR')
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('dialog', lambda d: d.dismiss())
        rep = tag == 'big'
        pg.goto(BASE + '?tempo=0.3&mockfb'); pg.wait_for_selector('#packs .pk'); pg.wait_for_timeout(600)
        check(pg.locator('.pk-b').count() == 2, tag + ' 기본 꾸러미 2개(기본 낱말 · 정이·무니)')
        check(pg.locator('.v-home [data-fb]:not([hidden])').count() == 1 or not pg.evaluate("!!window.JMFeedback"), tag + ' 의견 보내기 단추(모듈이 있으면 보임)')
        pg.screenshot(path=OUT + '/%s-home0.png' % tag); audit(pg, tag + ' 첫 화면')
        if pg.evaluate("!!window.JMFeedback"):   # 의견 창(상황판 공용 모듈) 열기만 — 보내지 않아요
            click(pg, '.v-home [data-fb]'); pg.wait_for_selector('#jfbOv:not([hidden])', timeout=5000)
            check('글자 짝꿍' in pg.inner_text('#jfbApp'), tag + ' 의견 창: ' + pg.inner_text('#jfbApp'))
            if rep: pg.wait_for_timeout(300); pg.screenshot(path=OUT + '/%s-feedback.png' % tag)
            click(pg, '#jfbOv [data-jfb=close]'); pg.wait_for_selector('#jfbOv', state='hidden', timeout=5000)
        else: check(False, tag + ' 의견 보내기 모듈(../weather/js/feedback.js)이 없음')

        # ── 낱말 만들기 ×2 ──
        click(pg, '.home-acts [data-go=add]'); pg.wait_for_selector('#vAdd:not([hidden])')
        audit(pg, tag + ' 사진 고르기')
        if rep: pg.screenshot(path=REP + '/hangul-app-add-pick.png')
        add_word(pg, tag, APPLE, '사과', shots={'crop0': 1, 'crop': OUT + '/%s-crop.png' % tag, 'name': (REP + '/hangul-app-add.png') if rep else OUT + '/%s-name.png' % tag}, first=True)
        check(pg.inner_text('#packTitle') == '내 꾸러미', tag + ' 첫 낱말 → 「내 꾸러미」 자동으로')
        click(pg, '#btnPackAdd'); pg.wait_for_selector('#vAdd:not([hidden]) #s1:not([hidden])')
        check(pg.locator('#addPackRow[hidden]').count() == 1, tag + ' 꾸러미 안에서 넣을 때는 꾸러미 고르기 숨김')
        add_word(pg, tag, RICE, '돼지고기김치볶음밥')
        # 같은 낱말 거절
        click(pg, '#btnPackAdd'); pg.wait_for_selector('#s1:not([hidden])'); click(pg, '#btnNoPhoto'); pg.fill('#inName', '사과')
        check(pg.locator('#btnSave').is_disabled() and '벌써' in pg.inner_text('#nameMsg'), tag + ' 같은 꾸러미에 같은 낱말 거절')
        click(pg, '#vAdd [data-back]'); pg.wait_for_selector('#vPack:not([hidden])')
        n_w = pg.locator('#words .wd:not(.wd-new)').count(); check(n_w == 2, tag + ' 꾸러미 낱말 2개 (%d)' % n_w)
        pg.wait_for_function("document.querySelectorAll('#words .th[data-wid] img').length==2", timeout=5000)
        check(True, tag + ' 꾸러미 화면에 내 사진 2장')
        info = pg.evaluate("(()=>{const l=__hg.list(); return l.packs.map(p=>({name:p.name, words:p.words.map(w=>[w.word,w.photo])}))})()")
        check(info == [{'name': '내 꾸러미', 'words': [['사과', True], ['돼지고기김치볶음밥', True]]}], tag + ' 저장 목록 ' + json.dumps(info, ensure_ascii=False))
        sz = pg.evaluate("Promise.all(__hg.list().packs[0].words.map(w=>__hg.photoGet(w.id))).then(a=>a.map(b=>b&&[b.size,b.type]))")
        check(all(x and x[0] < 200000 and x[1] in ('image/webp', 'image/jpeg') for x in sz), tag + ' 사진 줄임(WebP/JPEG, 200KB 미만) ' + str(sz))
        dims = pg.evaluate("__hg.photoGet(__hg.list().packs[0].words[0].id).then(b=>createImageBitmap(b)).then(i=>[i.width,i.height])")
        check(dims[0] == dims[1] and dims[0] <= 512, tag + ' 정사각형·512px 이하 ' + str(dims))
        pg.screenshot(path=OUT + '/%s-pack.png' % tag); audit(pg, tag + ' 꾸러미 화면')

        # ── 학습: 쉬움 · 누르기 ──
        click(pg, '#vPack [data-back]'); pg.wait_for_selector('#vHome:not([hidden])')
        set_opt(pg, 'segLv', '1'); set_opt(pg, 'segSc', 'level'); set_opt(pg, 'segIn', 'tap')
        rec = pg.evaluate("JSON.parse(localStorage.getItem('jm.level.hangul'))")
        check(rec.get('level') == 1 and rec.get('scope') == 'level' and rec.get('input') == 'tap', tag + ' 설정은 엔진 저장값 jm.level.hangul ' + json.dumps(rec, ensure_ascii=False))
        if rep: pg.wait_for_timeout(300); pg.screenshot(path=REP + '/hangul-app-home.png')
        pg.locator('article.pk:not(.pk-b) [data-start]').first.click()
        pg.wait_for_function(ENG, timeout=8000); pg.wait_for_timeout(500)
        check(pg.evaluate("location.hash") == '#learn', tag + ' 학습 중 주소 #learn(뒤로 키로 닫힘)')
        check(pg.locator('.hf-pic img[src^="blob:"]').count() == 1, tag + ' 그림 자리에 내 사진(blob 주소)')
        pic = pg.locator('.hf-pic').bounding_box(); check(pic['width'] >= 100, tag + ' 사진이 크게 (%dpx)' % pic['width'])
        solve(pg, tag + ' 쉬움·누르기', shot=(REP + '/hangul-app-learn.png') if rep else OUT + '/%s-learn-easy.png' % tag, want_words=['사과', '돼지고기김치볶음밥'])
        pg.wait_for_timeout(500); pg.screenshot(path=OUT + '/%s-result-easy.png' % tag)
        click(pg, '.hf-root [data-a=close]'); pg.wait_for_selector('#vHome:not([hidden])', timeout=5000); pg.wait_for_timeout(300)
        check(pg.locator('.hf-root').count() == 0 and pg.evaluate("location.hash") == '', tag + ' 닫으면 첫 화면으로')

        # ── 학습: 어려움 · 다이얼 ──
        set_opt(pg, 'segLv', '3'); set_opt(pg, 'segIn', 'dial')
        pg.locator('article.pk:not(.pk-b) [data-start]').first.click(); pg.wait_for_function(ENG, timeout=8000); pg.wait_for_timeout(400)
        check(pg.evaluate("document.querySelector('.hf-root')._hf.state.input") == 'dial', tag + ' 다이얼 조작으로 열림')
        solve(pg, tag + ' 어려움·다이얼', shot=(REP + '/hangul-app-learn-dial.png') if rep else OUT + '/%s-learn-dial.png' % tag, want_words=['사과', '돼지고기김치볶음밥'])
        pg.go_back(); pg.wait_for_selector('#vHome:not([hidden])', timeout=5000); pg.wait_for_timeout(300)
        check(pg.locator('.hf-root').count() == 0, tag + ' 폰 뒤로 키(history.back)로 활동 닫힘')
        nlog = pg.evaluate("JSON.parse(localStorage.getItem('jm.hangul.log')||'[]').length"); check(nlog >= 2, tag + ' 기록 %d회' % nlog)

        # ── 기본 꾸러미(정이·무니)도 열림 ──
        set_opt(pg, 'segLv', 'pick'); pg.locator('.pk-b[data-id="b-jm"] [data-start]').click(); pg.wait_for_function(ENG, timeout=8000); pg.wait_for_timeout(300)
        check(pg.locator('.hf-picker').count() == 1 and '정이·무니' in pg.inner_text('.hf-picker'), tag + ' 「시작할 때 고르기」 → 엔진 수준 고르기 화면(제목 정이·무니)')
        click(pg, '.hf-root [data-a=close]'); pg.wait_for_selector('#vHome:not([hidden])')

        # ── 새로고침 후 유지 ──
        pg.reload(); pg.wait_for_selector('#packs .pk'); pg.wait_for_function("document.querySelectorAll('article.pk:not(.pk-b) .th[data-wid] img').length==2", timeout=5000)
        check(pg.locator('article.pk:not(.pk-b)').count() == 1, tag + ' 새로고침 뒤에도 꾸러미·사진 그대로')
        check(pg.locator('#segLv button.on').get_attribute('data-v') == 'pick', tag + ' 새로고침 뒤 설정 유지')

        # ── 기록 화면 ──
        click(pg, '.home-acts [data-go=log]'); pg.wait_for_selector('#vLog:not([hidden])')
        check(pg.locator('#logBox tbody tr').count() >= 2, tag + ' 교사용 기록 표'); audit(pg, tag + ' 기록 화면')
        pg.screenshot(path=OUT + '/%s-log.png' % tag)
        click(pg, '#vLog [data-back]'); pg.wait_for_selector('#vHome:not([hidden])')

        # ── 내보내기 → 지우기 → 가져오기 ──
        pg.locator('article.pk:not(.pk-b) [data-edit]').click(); pg.wait_for_selector('#vPack:not([hidden])')
        with pg.expect_download(timeout=10000) as dl: click(pg, '#btnPackExport')
        path = dl.value.path(); data = json.load(open(path, encoding='utf-8'))
        check(dl.value.suggested_filename.endswith('.json') and '내_꾸러미' in dl.value.suggested_filename, tag + ' 내보내기 파일 이름 ' + dl.value.suggested_filename)
        ws = data['packs'][0]['words']
        check(data['format'] == 'jm-hangul-pack' and [w['word'] for w in ws] == ['사과', '돼지고기김치볶음밥'] and all(w.get('photo', '').startswith('data:image/') for w in ws), tag + ' 내보내기 형식(사진 dataURL 포함)')
        click(pg, '#btnPackDel'); pg.wait_for_selector('#dlg:not([hidden])'); audit(pg, tag + ' 확인 창'); click(pg, '#dlgOk')
        pg.wait_for_selector('#vHome:not([hidden])'); check(pg.locator('article.pk:not(.pk-b)').count() == 0, tag + ' 꾸러미 지움(확인 뒤)')
        left = pg.evaluate("new Promise(ok=>{const r=indexedDB.open('jm-hangul-app');r.onsuccess=()=>{const q=r.result.transaction('photos').objectStore('photos').count();q.onsuccess=()=>ok(q.result)}})")
        check(left == 0, tag + ' 사진도 함께 지움(IndexedDB %d)' % left)
        pg.set_input_files('#fileImport', path); pg.wait_for_function("document.querySelectorAll('article.pk:not(.pk-b) .th[data-wid] img').length==2", timeout=8000)
        check(pg.locator('article.pk:not(.pk-b) .pk-t b').inner_text() == '내 꾸러미', tag + ' 가져오기 → 꾸러미·사진 되살아남')

        # ── 설정 화면 ──
        click(pg, '.top [data-go=set]'); pg.wait_for_selector('#vSet:not([hidden])'); pg.wait_for_timeout(300)
        audit(pg, tag + ' 설정 화면'); pg.screenshot(path=OUT + '/%s-set.png' % tag)
        click(pg, '#vSet [data-back]'); pg.wait_for_selector('#vHome:not([hidden])')

        # ── 오프라인(서비스 워커) ──
        pg.goto(BASE); pg.wait_for_function("navigator.serviceWorker.controller!==null", timeout=15000); pg.wait_for_timeout(2500)   # 보관함 채우기(warm)
        ctx.set_offline(True)
        pg.reload(); pg.wait_for_selector('#packs .pk', timeout=10000); pg.wait_for_timeout(500)
        check(pg.evaluate("!!window.JMHangulFlip && !!window.JMHangulDial") and pg.locator('article.pk:not(.pk-b)').count() == 1, tag + ' 오프라인으로 다시 열림(엔진·꾸러미)')
        pg.locator('article.pk:not(.pk-b) [data-start]').first.click(); pg.wait_for_function(ENG, timeout=8000); pg.wait_for_timeout(600)
        check(pg.locator('.hf-picker, .hf-pic').count() >= 1, tag + ' 오프라인에서 학습 시작')
        fonts = pg.evaluate("document.fonts.check('20px Jua')"); check(fonts, tag + ' 오프라인 Jua 글꼴')
        pg.screenshot(path=OUT + '/%s-offline.png' % tag)
        ctx.set_offline(False)
        errs2 = [e for e in errs if 'net::ERR_INTERNET_DISCONNECTED' not in e and 'Failed to load resource' not in e]
        check(not errs2, tag + ' 콘솔 오류 0 ' + str(errs2[:4]))
        ctx.close()
    b.close()
srv.shutdown()
print('\n' + ('모두 통과' if not fails else '실패 %d개:\n  ' % len(fails) + '\n  '.join(fails)))
sys.exit(1 if fails else 0)
