# 에이랩 링크: 서버 배포 없이 동작하는 호환 카드 · 즉시 공개 · 신고 · 관리자 화면 점검(playwright)
#   python3 weather/test/gallery/link-compat.pw.py [출력폴더]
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
def block(route): outside.append(route.request.url); route.abort()
def boot(b, W, H, extra):
    ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, service_workers='block')
    ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), block)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto('http://wt.test/weather/index.html?mock=1&date=2026-12-08&time=08:30&' + extra); pg.wait_for_timeout(2500)
    return ctx, pg, errs
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
def fill_link(pg, url, title, desc, how=''):
    pg.evaluate("JMGallery.open('upload')"); pg.wait_for_timeout(1200)
    pg.locator('.gl-choice').nth(1).click(); pg.wait_for_timeout(300)
    pg.fill('#fLinkUrl', url); pg.fill('#fTitle', title); pg.fill('#fDesc', desc); pg.fill('#fName', '시험선생')
    if how:
        pg.click('.gl-more-btn, [data-act="more"]'); pg.wait_for_timeout(200); pg.fill('#fHow', how)
    pg.click('.gl-chk[data-act="final"]'); pg.click('#glNext'); pg.wait_for_timeout(2500)
def shelf(pg): pg.evaluate("JMGallery.open('shelf')"); pg.wait_for_timeout(1300)
URL = 'https://padlet.com/example/old-link?a=1&b=2'
with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in [(1920, 1080), (844, 390)]:
        tg = '%dx%d' % (W, H)
        # ① 옛 서버: 올리기 → (대기: 목록에 없음) → 승인 → 목록·상세가 링크 카드
        outside.clear(); ctx, pg, errs = boot(b, W, H, 'mockgallery=oldserver')
        fill_link(pg, URL, '옛 서버 링크 시험', '호환 표식 시험', '1. 주소를 열어요\n2. 시작을 눌러요')
        wt = pg.inner_text('.gl-wait')
        check('올렸어요' in wt and '아직 전시관에는 보이지 않아요' in wt and '전시관에 걸렸어요' not in wt, tg + ' 옛 서버: 거짓 없이 「아직 전시 전」 안내: ' + wt.replace('\n', ' ')[:90])
        sent = pg.evaluate("JMGalleryMock.sent()")
        how = sent[0]['meta']['how'] if sent else ''
        check(len(sent) == 1 and how.startswith('[에이랩링크:v1] https://padlet.com/example/old') and '2. 시작을 눌러요' in how and sent[0]['meta']['tags'] == ['링크'] and sent[0]['meta']['sources'] == '링크(주소가 글로 적힌 카드)', tg + ' 서버 저장 모양(표식·태그·출처): ' + how.replace('\n', ' | ')[:80])
        pg.screenshot(path=OUT + '/compat_done_%s.png' % tg)
        pg.keyboard.press('Escape'); shelf(pg)
        check(pg.locator('.gl-card', has_text='옛 서버 링크 시험').count() == 0, tg + ' 승인 전에는 목록에 없음')
        pg.evaluate("JMGalleryMock.approve('%s')" % sent[0]['id']); pg.evaluate("JMGallery.refresh && JMGallery.refresh()"); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        pg.reload(); pg.wait_for_timeout(2500)
        # 새로 불러오면 가짜 서버 상태가 사라지므로, 같은 모양의 카드를 서버 응답 그대로 넣어서 봐요
        ctx.close()
        ctx, pg, errs = boot(b, W, H, 'mockgallery=oldserver')
        fill_link(pg, URL, '옛 서버 링크 시험', '호환 표식 시험', '1. 주소를 열어요\n2. 시작을 눌러요')
        sid = pg.evaluate("JMGalleryMock.sent()[0].id"); pg.evaluate("JMGalleryMock.approve('%s')" % sid)
        pg.evaluate("JMGallery.close && JMGallery.close()"); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        shelf(pg)
        pg.evaluate("JMGallery.refresh && JMGallery.refresh()"); pg.wait_for_timeout(1200)
        card = pg.locator('.gl-card', has_text='옛 서버 링크 시험')
        check(card.count() == 1, tg + ' 승인 뒤 목록에 카드가 나옴')
        check('링크' in card.locator('.gl-ext').inner_text() and card.locator('.gl-lnk').count() == 1, tg + ' 카드에 「🔗 링크」')
        check('링크' not in (card.locator('.gl-meta').inner_text() or ''), tg + ' 「링크」 태그가 두 번 안 나옴')
        pg.screenshot(path=OUT + '/compat_shelf_%s.png' % tg)
        card.click(); pg.wait_for_timeout(600)
        a = pg.locator('.gl-actions a[data-act="linkopen"]')
        check(a.count() == 1 and a.get_attribute('href') == URL, tg + ' 상세 단추 주소가 입력한 그대로(& 보존): %s' % a.get_attribute('href'))
        rel = a.get_attribute('rel') or ''
        check(a.get_attribute('target') == '_blank' and 'noopener' in rel and 'noreferrer' in rel, tg + ' 새 탭 noopener noreferrer')
        dt = pg.inner_text('.gl-detail')
        check('바깥 사이트로 이동해요' in dt and 'padlet.com' in dt and '바깥 사이트 열기' in dt, tg + ' 이동 안내·호스트·단추 글')
        check('에이랩링크' not in dt and '링크(주소가 글로' not in dt and '출처' not in dt, tg + ' 표식·출처가 화면에 안 보임')
        check('주소를 열어요' in dt and '시작을 눌러요' in dt, tg + ' 선생님이 쓴 사용법은 그대로')
        check(pg.locator('#galleryOv iframe').count() == 0 and pg.locator('.gl-actions [data-act="run"], .gl-actions [data-act="linkframe"]').count() == 0, tg + ' 본문(html) 열기·iframe 없음')
        pg.screenshot(path=OUT + '/compat_detail_%s.png' % tg)
        with ctx.expect_page() as np_: a.click()
        np_.value.wait_for_timeout(300)
        check(any(u.startswith('https://padlet.com/example/old-link') for u in outside), tg + ' 새 탭이 그 주소를 열려 했어요')
        apps = pg.evaluate("JMGallery.apps().then(a=>a.map(x=>x.id))"); check(sid not in apps, tg + ' JMGallery.apps()(하루 열기용)에서 제외')
        # 옛 서버는 신고를 모름 → 거짓 「알렸어요」 없이 솔직한 안내
        pg.click('.gl-report'); pg.wait_for_timeout(700)
        rt = pg.inner_text('.gl-detail')
        check('받지 못해요' in rt and '알렸어요' not in rt and pg.evaluate("JMGalleryMock.reports.length") == 0, tg + ' 옛 서버: 신고를 못 받는다고 솔직히 안내')
        check(real_errs(errs) == [], tg + ' 콘솔 오류 0 ' + str(real_errs(errs)))
        ctx.close()
    # ② 위조·오탐: 표식이 있어도 조건이 하나라도 틀리면 그냥 html 카드
    ctx, pg, errs = boot(b, 1920, 1080, 'mockgallery=1')
    MK = '[에이랩링크:v1] '; SRC = '링크(주소가 글로 적힌 카드)'
    cases = [('위조A 출처다름', dict(how=MK + 'https://padlet.com/a1', tags=['링크'], sources='직접 만듦')),
             ('위조B 태그없음', dict(how=MK + 'https://padlet.com/a2', tags=[], sources=SRC)),
             ('위조C http', dict(how=MK + 'http://padlet.com/a3', tags=['링크'], sources=SRC)),
             ('위조D 단축주소', dict(how=MK + 'https://bit.ly/abc', tags=['링크'], sources=SRC)),
             ('위조E 둘째줄', dict(how='먼저\n' + MK + 'https://padlet.com/a5', tags=['링크'], sources=SRC)),
             ('위조F js', dict(how=MK + 'javascript:alert(1)', tags=['링크'], sources=SRC)),
             ('우연G 설명에 표식', dict(desc='설명에 ' + MK + 'https://padlet.com/a7 라고 씀', how='', tags=['링크'], sources=SRC))]
    shelf(pg)
    for t, r in cases: pg.evaluate("JMGalleryMock.add(Object.assign({title:%r},%s))" % (t, __import__('json').dumps(r)))
    pg.evaluate("JMGalleryMock.add({title:'진짜 호환 카드', how:%r, tags:['링크'], sources:%r})" % (MK + 'https://padlet.com/real', SRC))
    shelf(pg); pg.evaluate("JMGallery.refresh && JMGallery.refresh()"); pg.wait_for_timeout(1200)
    for t, r in cases:
        c = pg.locator('.gl-card', has_text=t)
        check(c.count() == 1 and c.locator('.gl-lnk').count() == 0, '거짓 표식은 링크 카드가 아님: ' + t)
    check(pg.locator('.gl-card', has_text='진짜 호환 카드').locator('.gl-lnk').count() == 1, '조건이 맞는 표식은 링크 카드')
    pg.locator('.gl-card', has_text='위조A').click(); pg.wait_for_timeout(500)
    check(pg.locator('.gl-actions [data-act="run"]').count() == 1 and pg.locator('.gl-actions a[data-act="linkopen"]').count() == 0, '위조 카드 상세는 기존 html(격리 창 열기)')
    check(real_errs(errs) == [], '위조 시험 콘솔 오류 0 ' + str(real_errs(errs)))
    ctx.close()
    # ③ 새 서버 즉시 공개(사후 검토): 올리면 바로 전시 + 신고
    ctx, pg, errs = boot(b, 1920, 1080, 'mockgallery=instant')
    fill_link(pg, 'https://padlet.com/example/live-1', '즉시 공개 시험', '바로 전시')
    wt = pg.inner_text('.gl-wait')
    check('전시관에 걸렸어요' in wt and '나중에' in wt, '즉시 공개 서버: 「전시관에 걸렸어요」(서버가 published 로 답했을 때만): ' + wt.replace('\n', ' ')[:80])
    pg.screenshot(path=OUT + '/instant_done.png')
    pg.keyboard.press('Escape'); shelf(pg); pg.evaluate("JMGallery.refresh && JMGallery.refresh()"); pg.wait_for_timeout(1200)
    c = pg.locator('.gl-card', has_text='즉시 공개 시험'); check(c.count() == 1 and c.locator('.gl-lnk').count() == 1, '바로 전시관에 링크 카드')
    c.click(); pg.wait_for_timeout(500)
    check(pg.locator('.gl-report').count() == 1, '링크 상세에 「문제가 있어요(신고)」 단추 1개')
    pg.click('.gl-report'); pg.wait_for_timeout(700)
    check('알렸어요' in pg.inner_text('.gl-detail') and pg.evaluate("JMGalleryMock.reports.length") == 1 and pg.locator('.gl-report[disabled]').count() == 1, '신고 전송 1번 · 다시 못 누름')
    html_card_detail = pg.evaluate("JMGallery.open('shelf')"); pg.wait_for_timeout(500)
    pg.locator('.gl-card', has_text='급식판 차려요').click(); pg.wait_for_timeout(400)
    check(pg.locator('.gl-report').count() == 0, 'html 카드 상세에는 신고 단추 없음(기존 그대로)')
    check(real_errs(errs) == [], '즉시 공개 콘솔 오류 0 ' + str(real_errs(errs)))
    ctx.close()
    # ④ 관리자 화면: 호환 줄은 링크 줄로(주소·새 탭만), 위조 줄은 html, 최근 올라온 링크 + 내리기
    ctx, pg, errs = boot(b, 1920, 1080, 'mockgallery=1&mockgalleryadmin=quiet&mockcompat=1')
    pg.evaluate("JMGalleryAdmin.open()"); pg.wait_for_timeout(1800)
    pg.locator('[data-ga="pick"]', has_text='옛 서버로 올린 링크').first.click(); pg.wait_for_timeout(700)
    pv = pg.inner_text('#gaPv'); aa = pg.locator('#gaPv a')
    check('이 화면 안에서는 열지 않아요' in pv and 'padlet.com' in pv and 'stub-body-should-not-show' not in pv, '관리자: 호환 줄은 주소만(본문 안 보임) ' + pv.replace('\n', ' ')[:70])
    check(aa.count() == 1 and aa.get_attribute('href') == 'https://padlet.com/example/old&x=1' and aa.get_attribute('target') == '_blank' and 'noopener' in (aa.get_attribute('rel') or '') and 'noreferrer' in (aa.get_attribute('rel') or ''), '관리자: 새 탭 열기(noopener noreferrer) 주소 ' + str(aa.get_attribute('href')))
    check(pg.locator('#gaPv iframe').count() == 0, '관리자: 호환 줄 미리보기에 iframe 없음')
    check('안내 카드(html) 본문은 열지 않아요' in pv, '관리자: 호환 안내 글')
    pg.screenshot(path=OUT + '/compat_admin.png')
    pg.locator('[data-ga="pick"]', has_text='표식 흉내(위조 시험)').first.click(); pg.wait_for_timeout(900)
    check(pg.locator('#gaPv iframe').count() == 1, '관리자: 위조 줄은 기존 html 미리보기(격리 칸)')
    # 목록은 칸이 셋(기다려요·전시 중·내렸어요), 한 작품은 한 칸에만
    wl = pg.inner_text('#gaLeft'); check('옛 서버로 올린 링크' in wl and '즉시 공개된 링크' not in wl, '관리자: 전시 중인 링크는 「기다려요」 칸에 겹쳐 나오지 않음')
    pg.click('[data-b="live"]'); pg.wait_for_timeout(700)
    lv = pg.inner_text('#gaLeft'); check('즉시 공개된 링크' in lv and '신고 2건' in lv and '옛 서버로 올린 링크' not in lv, '관리자: 「전시 중」 칸(신고 건수 포함)')
    check(pg.locator('#gaPv').bounding_box()['height'] < 260 and pg.locator('#gaPv a').bounding_box()['width'] > 200, '관리자: 링크는 빈 미리보기 칸 없이, 여는 단추가 찌그러지지 않음')
    pg.screenshot(path=OUT + '/live_admin.png')
    pg.locator('[data-ga="pick"]', has_text='즉시 공개된 링크').click(); pg.click('[data-ga="hide"]'); pg.wait_for_timeout(1500)
    check('즉시 공개된 링크' in pg.inner_text('#gaLeft') and '비공개' in pg.inner_text('#gaLeft') and pg.locator('[data-b="off"].on').count() == 1 and '내렸어요' in pg.inner_text('#gaMsg'), '관리자: 전시 내리면 「내렸어요」 칸으로 따라감')
    pg.click('[data-ga="unhide"]'); pg.wait_for_timeout(1500)
    check(pg.locator('[data-b="live"].on').count() == 1 and '즉시 공개된 링크' in pg.inner_text('#gaInfo'), '관리자: 다시 전시하기')
    # 승인: 확인을 모두 눌러야 켜지고, 승인하면 다음 대기 작품으로
    pg.click('[data-b="wait"]'); pg.wait_for_timeout(900); n0 = pg.evaluate('JMGalleryAdmin.count()'); t0 = pg.inner_text('#gaInfo h2')
    check(pg.is_disabled('[data-ga="approve"]'), '관리자: 확인 전에는 승인 못 함')
    pg.click('[data-ga="piiok"]'); check(pg.is_disabled('[data-ga="approve"]'), '관리자: 하나만 확인하면 아직 못 함')
    for x in range(pg.locator('.ga-hum:not(.on)').count()): pg.locator('.ga-hum:not(.on)').first.click()
    pg.click('[data-ga="approve"]'); pg.wait_for_timeout(1500)
    check(pg.evaluate('JMGalleryAdmin.count()') == n0 - 1 and pg.inner_text('#gaInfo h2') != t0 and '승인했어요' in pg.inner_text('#gaMsg'), '관리자: 승인하면 다음 작품으로')
    # 반려(까닭이 비면 막힘)
    pg.click('[data-ga="reject"]'); pg.click('[data-ga="rejsend"]'); check('적어' in pg.inner_text('#gaMsg') and pg.evaluate('JMGalleryAdmin.count()') == n0 - 1, '관리자: 까닭 없이 반려 못 함')
    pg.locator('[data-ga="chip"]').first.click(); pg.click('[data-ga="rejsend"]'); pg.wait_for_timeout(1500)
    check(pg.evaluate('JMGalleryAdmin.count()') == n0 - 2, '관리자: 반려')
    # 이미 처리한 파일 작품: 여는 주소, 삭제(묻고 나서)
    pg.click('[data-b="live"]'); pg.wait_for_timeout(300); pg.locator('[data-ga="pick"]', has_text='모양 찾기 놀이').click(); pg.wait_for_timeout(800)
    check('/gallery/?app=g-20261202-001' in (pg.get_attribute('#gaPv a', 'href') or ''), '관리자: 전시 중인 작품은 에이랩 페이지로 열기')
    pg.once('dialog', lambda d: d.dismiss()); pg.click('[data-ga="del"]'); pg.wait_for_timeout(600)
    check('모양 찾기 놀이' in pg.inner_text('#gaLeft'), '관리자: 삭제를 취소하면 그대로')
    pg.once('dialog', lambda d: d.accept()); pg.click('[data-ga="del"]'); pg.wait_for_timeout(1500)
    check('모양 찾기 놀이' not in pg.inner_text('#gaLeft'), '관리자: 삭제')
    # 「더보기」 안의 네 가지
    pg.click('#gaMenuB'); check(pg.locator('#gaMenu button:visible').count() == 4, '관리자: 더보기에 네 가지')
    pg.click('#gaTabR'); pg.wait_for_timeout(600); check(pg.locator('.ga-card').count() >= 5 and pg.is_visible('[data-ga="edsave"]'), '관리자: 주의사항 고치기')
    pg.click('#gaBackB'); pg.wait_for_timeout(500); check(pg.is_visible('#gaLeft'), '관리자: 돌아가기')
    pg.click('#gaMenuB'); pg.click('#gaManage'); pg.wait_for_timeout(1200); check(pg.is_visible('.gm-panel'), '관리자: 모든 프로그램 고치기'); pg.keyboard.press('Escape'); pg.wait_for_timeout(700)
    if pg.is_visible(".gm-panel"): pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
    check(pg.evaluate("JMGalleryAdmin.running()"), "관리자: 고치기 화면에서 Esc 는 관리 창까지 닫지 않음")
    pg.click('#gaMenuB'); pg.click('#gaOpenG'); pg.wait_for_timeout(900); check(pg.is_visible('.gl-ov') and not pg.evaluate('JMGalleryAdmin.running()'), '관리자: 에이랩 열기(관리 창은 닫힘)')
    iso = [e for e in real_errs(errs) if not re.search(r"sandboxed|Content Security Policy|Unsafe attempt|Fetch API", e)]
    check(iso == [], '관리자 콘솔 오류 0 ' + str(iso))
    ctx.close(); b.close()
print('\n실패 %d건' % len(fails)); [print(' -', f) for f in fails]
sys.exit(1 if fails else 0)
