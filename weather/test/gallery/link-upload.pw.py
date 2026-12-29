# 에이랩 「무엇을 올릴까요? ① html 파일 ② 링크」 화면 점검(playwright): python3 weather/test/gallery/link-upload.pw.py [출력폴더]
#  ① 선택창(큰 단추 45px 이상) → ② 링크: 주소 칸 검사(위험 주소는 입력 중 안내+올리기 막힘) · 제목·설명·만든 선생님 → 올리기(가짜 서버: 파일 없이 type:'link')
#  ③ 같은 주소 다시 올리기 막힘 · ④ 전시관 카드 「🔗 링크」 표시 · 상세는 새 탭(noopener noreferrer)·「바깥 사이트로 이동해요」·iframe 없음
#  ⑤ 옛 서버 흉내(?mockgallery=oldserver): 안내 카드(html)로 호환 올리기 · ⑥ 관리자 심사 화면의 링크 줄 · 콘솔 오류 0 · 4가지 화면 크기
import os, sys, mimetypes, re
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/alab_shots')
ROOT = os.environ.get('AL_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
outside = []
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', '')
    fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def block(route):
    outside.append(route.request.url); route.abort()
def ctxnew(b, W, H):
    c = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, service_workers='block')
    c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), block); return c
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
DAY = '2026-12-08'
BASE = 'http://wt.test/weather/index.html?mock=1&date=' + DAY + '&time=08:30'
GOOD = 'https://padlet.com/example/number-play-2'
def boot(b, W, H, extra='mockgallery=1'):
    ctx = ctxnew(b, W, H); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(BASE + '&' + extra); pg.wait_for_function('window.JMGallery', timeout=20000)
    return ctx, pg, errs
def open_upload(pg):
    pg.evaluate("JMGallery.open('upload')"); pg.wait_for_timeout(1500)
SMALL = """()=>[...document.querySelectorAll('#galleryOv button, #galleryOv a.gl-btn')].filter(b=>b.offsetParent&&!b.disabled&&b.offsetHeight<45&&b.closest('.gl-up,.gl-choose,.gl-typebar,.gl-detail')).map(b=>(b.textContent||'').trim().slice(0,12)+':'+b.offsetHeight)"""
OVERFLOW = """()=>{ const o=document.querySelector('#galleryOv .gl-box').getBoundingClientRect(); return [...document.querySelectorAll('#galleryOv .gl-choose, #galleryOv .gl-up, #galleryOv .gl-typebar, #galleryOv .gl-foot')].map(e=>{const r=e.getBoundingClientRect(); return (r.left<o.left-1||r.right>o.right+1||r.bottom>o.bottom+1)?e.className:null}).filter(Boolean) }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in [(1920, 1080), (1820, 2048), (844, 390), (540, 1200)]:
        tg = '%dx%d' % (W, H); outside.clear()
        ctx, pg, errs = boot(b, W, H)
        open_upload(pg)
        # ① 선택창
        check(pg.locator('.gl-choose h2').inner_text().strip() == '무엇을 올릴까요?', tg + ' 제목 「무엇을 올릴까요?」')
        ch = pg.locator('.gl-choice'); check(ch.count() == 2, tg + ' 선택 단추 2개')
        txt = [ch.nth(i).inner_text() for i in range(2)]
        check('html 파일 올리기' in txt[0] and '링크(주소) 넣기' in txt[1], tg + ' ① html 파일 올리기 · ② 링크(주소) 넣기: ' + str(txt).replace('\n', ' '))
        hs = pg.evaluate("[...document.querySelectorAll('.gl-choice')].map(b=>b.offsetHeight)"); check(min(hs) >= 45, tg + ' 선택 단추 높이 %s ≥ 45' % hs)
        check(pg.evaluate("document.querySelector('#glNext')") is None, tg + ' 고르기 전에는 올리기 단추 없음')
        check(pg.evaluate(OVERFLOW) == [], tg + ' 선택창 잘림 없음')
        pg.screenshot(path=OUT + '/choose_%s.png' % tg)
        # html 쪽: 기존 화면 그대로(파일 고르기·프로그램 이름)
        ch.nth(0).click(); pg.wait_for_timeout(300)
        check(pg.locator('#glDrop').count() == 1 and pg.locator('#fTitle').count() == 1 and pg.locator('#fLinkUrl').count() == 0, tg + ' html 선택 → 기존 올리기 화면(파일 칸·프로그램 이름)')
        check(pg.locator('.gl-typebar').count() == 1, tg + ' 종류 다시 고르기 줄')
        pg.screenshot(path=OUT + '/html_%s.png' % tg)
        pg.click('.gl-typebar button'); pg.wait_for_timeout(300)
        check(pg.locator('.gl-choice').count() == 2, tg + ' 종류 다시 고르기 → 선택창')
        # ② 링크 화면
        pg.locator('.gl-choice').nth(1).click(); pg.wait_for_timeout(400)
        check(pg.evaluate("document.activeElement&&document.activeElement.id") == 'fLinkUrl', tg + ' 주소 칸에 커서')
        body = pg.inner_text('.gl-up')
        check('바깥 사이트로 이동해요' in body and '새 탭' in body, tg + ' 「바깥 사이트로 이동해요」 안내')
        check('개인정보' in body or '전화번호' in body, tg + ' 선생님 개인정보 안내')
        check(pg.locator('#fTitle').count() == 1 and pg.locator('#fDesc').count() == 1 and pg.locator('#fName').count() == 1, tg + ' 제목·설명·만든 선생님 칸')
        check(pg.locator('#glNext').is_disabled(), tg + ' 처음엔 올리기 막힘')
        # 위험 주소는 입력 중 안내 + 올리기 막힘
        for u, want in [('javascript:alert(1)', '쓸 수 없'), ('data:text/html,<b>x', '쓸 수 없'), ('http://padlet.com/a', 'https://'), ('https://bit.ly/abc', '줄인 주소'), ('https://a.com/setup.exe', '내려받는 주소'), ('https://localhost/x', '공개된'), ('https://user:pw@a.com/', '아이디'), ('www.naver.com', 'https://')]:
            pg.fill('#fLinkUrl', u); h = pg.inner_text('#cLink')
            check(want in h and pg.locator('#cLink.bad').count() == 1, tg + ' 위험 주소 안내 %s → %s' % (u[:24], h[:30]))
        pg.fill('#fTitle', '숫자 놀이 모음'); pg.fill('#fDesc', '1부터 10까지 세어 봐요'); pg.fill('#fName', '시험선생')
        pg.click('.gl-chk[data-act="final"]'); pg.wait_for_timeout(150)
        check(pg.locator('#glNext').is_disabled(), tg + ' 위험 주소면 다 채워도 올리기 막힘')
        check('올바른 주소' in pg.inner_text('#glMsg'), tg + ' 남은 것에 「올바른 주소」')
        pg.fill('#fLinkUrl', GOOD); h = pg.inner_text('#cLink')
        check('✓' in h and 'padlet.com' in h and pg.locator('#cLink.bad').count() == 0, tg + ' 좋은 주소 ✓ ' + h)
        check(pg.locator('#glNext').is_enabled(), tg + ' 다 채우면 올리기 켜짐')
        # 규칙 목록(링크용만)
        pg.click('.gl-link[data-act="rules"]'); pg.wait_for_timeout(150)
        rl = pg.inner_text('.gl-rl'); check('HTML 파일 하나' not in rl and '외부 사이트로 정보를 보내는 코드' not in rl, tg + ' 링크 주의사항에 html 전용 항목 없음')
        pg.click('.gl-link[data-act="rules"]')
        pg.screenshot(path=OUT + '/link_form_%s.png' % tg)
        check(pg.evaluate(SMALL) == [], tg + ' 올리기 화면 단추 45px 이상: %s' % pg.evaluate(SMALL))
        check(pg.evaluate(OVERFLOW) == [], tg + ' 링크 화면 잘림 없음')
        # 개인정보 모양 제목은 막고 안내
        pg.fill('#fDesc', '연락은 ' + '-'.join(['010','0000','0000']) + ' 로'); pg.click('#glNext'); pg.wait_for_timeout(200)
        check('전화번호' in pg.inner_text('#glMsg'), tg + ' 설명에 전화번호 모양 → 막고 안내')
        pg.fill('#fDesc', '1부터 10까지 세어 봐요')
        pg.click('#glNext'); pg.wait_for_timeout(1800)
        check('링크로 올렸어요' in pg.inner_text('.gl-wait'), tg + ' 올림 완료 화면(링크)')
        sent = pg.evaluate("JMGalleryMock.sent()")
        check(len(sent) == 1 and sent[0].get('type') == 'link' and sent[0].get('url') == GOOD, tg + ' 서버에는 type=link + 주소만 갔어요(파일 없음): %s' % sent)
        check('R-send' not in sent[0]['agreed'] and 'R-size' not in sent[0]['agreed'] and 'R-priv' in sent[0]['agreed'], tg + ' 동의 항목은 링크에 맞는 것만: %s' % sent[0]['agreed'])
        pg.screenshot(path=OUT + '/link_done_%s.png' % tg)
        # ③ 같은 주소 다시
        pg.click('[data-act="again"]'); pg.wait_for_timeout(200)
        check(pg.locator('.gl-choice').count() == 2, tg + ' 「다른 프로그램 올리기」 → 선택창')
        pg.locator('.gl-choice').nth(1).click(); pg.wait_for_timeout(200)
        pg.fill('#fLinkUrl', 'https://www.padlet.com/example/number-play-2/'); pg.fill('#fTitle', '또 올림'); pg.fill('#fDesc', '같은 주소'); pg.fill('#fName', '시험선생')
        pg.click('.gl-chk[data-act="final"]'); pg.click('#glNext'); pg.wait_for_timeout(250)
        check('이미 올렸' in pg.inner_text('#glMsg'), tg + ' 같은 주소 반복 입력 막힘')
        check(len(pg.evaluate("JMGalleryMock.sent()")) == 1, tg + ' 서버로 두 번째는 안 감')
        pg.keyboard.press('Escape')
        # ④ 전시관 카드·상세
        pg.evaluate("JMGallery.open('shelf')"); pg.wait_for_timeout(1200)
        card = pg.locator('.gl-card', has_text='숫자 놀이 모음(링크)')
        check(card.count() == 1, tg + ' 링크 카드가 목록에 있어요')
        check('링크' in card.locator('.gl-ext').inner_text(), tg + ' 카드에 「링크」 표시')
        other = pg.locator('.gl-card', has_text='급식판 차려요')
        check(other.count() == 1 and other.locator('.gl-lnk').count() == 0, tg + ' html 카드에는 링크 표시 없음')
        pg.screenshot(path=OUT + '/shelf_%s.png' % tg)
        card.click(); pg.wait_for_timeout(500)
        a = pg.locator('.gl-actions a[data-act="linkopen"]')
        check(a.count() == 1, tg + ' 상세에 열기 링크 1개')
        rel = a.get_attribute('rel') or ''
        check(a.get_attribute('target') == '_blank' and 'noopener' in rel and 'noreferrer' in rel, tg + ' 새 탭 + noopener noreferrer: target=%s rel=%s' % (a.get_attribute('target'), rel))
        check((a.get_attribute('href') or '').startswith('https://padlet.com/'), tg + ' href https')
        dt = pg.inner_text('.gl-detail')
        check('바깥 사이트로 이동해요' in dt and 'padlet.com' in dt, tg + ' 상세에 「바깥 사이트로 이동해요」·호스트')
        check(pg.locator('#galleryOv iframe').count() == 0, tg + ' 상황판 안 iframe 없음')
        check(pg.locator('.gl-actions [data-act="run"], .gl-actions [data-act="linkframe"]').count() == 0, tg + ' 격리 창/안 창 열기 단추 없음(링크는 새 탭만)')
        check(pg.evaluate(SMALL) == [], tg + ' 상세 단추 45px 이상: %s' % pg.evaluate(SMALL))
        pg.screenshot(path=OUT + '/detail_%s.png' % tg)
        with ctx.expect_page() as np_:
            a.click()
        npg = np_.value; npg.wait_for_timeout(300)
        check(any(u.startswith('https://padlet.com/example/number-play') for u in outside), tg + ' 새 탭으로 그 주소를 열려 했어요(바깥 주소는 시험에서 막아 둠): ' + str(outside[-1:]))
        check(pg.locator('#galleryOv .gl-detail').count() == 1, tg + ' 상황판 화면은 그대로')
        # 하루 열기용 apps() 에는 링크 작품이 안 섞여요
        apps = pg.evaluate("JMGallery.apps().then(a=>a.map(x=>x.id))")
        check('g-mock-link-1' not in apps and 'g-mock-001' in apps, tg + ' JMGallery.apps() 에서 링크 제외')
        check(real_errs(errs) == [], tg + ' 콘솔 오류 0 ' + str(real_errs(errs)))
        ctx.close()
    # ⑤ 옛 서버 호환
    outside.clear()
    ctx, pg, errs = boot(b, 1920, 1080, 'mockgallery=oldserver')
    open_upload(pg); pg.locator('.gl-choice').nth(1).click(); pg.wait_for_timeout(200)
    pg.fill('#fLinkUrl', 'https://padlet.com/example/old-1'); pg.fill('#fTitle', '옛 서버 시험 <b>'); pg.fill('#fDesc', '호환 길'); pg.fill('#fName', '시험선생')
    pg.click('.gl-chk[data-act="final"]'); pg.click('#glNext'); pg.wait_for_function('window.JMGallery', timeout=20000)
    wt = pg.inner_text('.gl-wait')
    check('링크로 올렸어요' in wt and '링크」 카드' in wt and '아직 전시관에는 보이지 않아요' in wt, '옛 서버: 호환 길로 올라감(거짓 없는 안내) ' + wt.replace('\n', ' ')[:80])
    sent = pg.evaluate("JMGalleryMock.sent()")
    check(len(sent) == 1 and sent[0].get('type') is None and sent[0]['bytes'] > 100 and 'R-send' in sent[0]['agreed'], '옛 서버: 안내 카드(html)로 1건만 저장, 모든 필수 항목 동의: %s' % sent)
    pg.screenshot(path=OUT + '/oldserver_done.png')
    check(real_errs(errs) == [], '옛 서버 콘솔 오류 0 ' + str(real_errs(errs)))
    ctx.close()
    # 규칙이 안 불러와지는 등으로 JMGalleryLink 가 없는 화면(옛 캐시)에서는 선택창 없이 기존 html 올리기
    ctx = ctxnew(b, 1920, 1080); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.route('http://wt.test/weather/js/gallery-link.js*', lambda r: r.fulfill(status=404, body='nf'))
    pg.goto(BASE + '&mockgallery=1'); pg.wait_for_function('window.JMGallery', timeout=20000); open_upload(pg)
    check(pg.locator('.gl-choose').count() == 0 and pg.locator('#glDrop').count() == 1, '링크 모듈이 없으면 선택창 없이 기존 html 올리기')
    pg.evaluate("JMGallery.open('shelf')"); pg.wait_for_timeout(800)
    check(pg.locator('.gl-card').count() >= 8, '링크 모듈이 없어도 목록은 정상(%d장)' % pg.locator('.gl-card').count())
    check(real_errs(errs) == [], '모듈 없음 콘솔 오류 0 ' + str(real_errs(errs)))
    ctx.close()
    # ⑥ 관리자 심사 화면의 링크 줄
    outside.clear()
    ctx = ctxnew(b, 1920, 1080); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(BASE + '&mockgallery=1&mockgalleryadmin=quiet'); pg.wait_for_function('window.JMGallery', timeout=20000)
    pg.evaluate("JMGalleryAdmin.open()"); pg.wait_for_timeout(1500)
    row = pg.locator('[data-ga="sel"]', has_text='숫자 놀이 모음(링크)')
    if row.count() == 0: row = pg.locator('#gaOv', has_text='숫자 놀이 모음(링크)').locator('text=숫자 놀이 모음(링크)').first
    row.click(); pg.wait_for_timeout(800)
    pvt = pg.inner_text('#gaPv')
    check('이 화면 안에서는 열지 않아요' in pvt and 'https://padlet.com/' in pvt and 'padlet.com' in pvt, '관리자: 링크 줄은 안에서 열지 않음 ' + pvt.replace('\n', ' ')[:70])
    aa = pg.locator('#gaPv a')
    check(aa.count() == 1 and aa.get_attribute('target') == '_blank' and 'noopener' in (aa.get_attribute('rel') or '') and 'noreferrer' in (aa.get_attribute('rel') or ''), '관리자: 새 탭 열기 링크(noopener noreferrer)')
    check(pg.locator('#gaPv iframe').count() == 0, '관리자: 미리보기에 iframe 없음')
    check('학생 이름·얼굴·연락처가 없는지 확인했어요' in pg.inner_text('#gaOv'), '관리자: 승인 전 확인 칸 그대로')
    pg.screenshot(path=OUT + '/admin_link.png')
    iso = [e for e in real_errs(errs) if not re.search(r"sandboxed|Content Security Policy|Unsafe attempt|Fetch API", e)]  # 시험 서버의 「격리 시험 화면」이 일부러 일으키는 막힘 메시지는 빼요
    check(iso == [], '관리자 콘솔 오류 0 ' + str(iso))
    ctx.close()
    b.close()
print('\n실패 %d건' % len(fails)); [print(' -', f) for f in fails]
sys.exit(1 if fails else 0)
