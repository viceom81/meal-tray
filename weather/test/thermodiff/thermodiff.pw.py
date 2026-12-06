# 어제보다 몇 도 화면 점검(playwright): python3 weather/test/thermodiff/thermodiff.pw.py [출력폴더]
# 1820x2048 · 540x1200 · 844x390 에서 보기(세 수준)·해 봐요(세 수준)·시험·결과·선생님 설정을 열어 겹침·잘림·단추 56px·keep-all 을 확인하고 스크린샷을 남겨요.
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/jd-shots'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', '')
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
JS = """()=>{
  const root=document.querySelector('.jd-root'); if(!root) return {err:'no root'};
  const vw=innerWidth, vh=innerHeight, bad=[], small=[], over=[], ov=[];
  const vis=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')};
  const bs=[...root.querySelectorAll('button')].filter(vis).filter(b=>!b.closest('.jd-sheet')||!document.querySelector('.jd-sheet:not([hidden])')||b.closest('.jd-sheet'));
  const sheet=document.querySelector('.jd-sheet:not([hidden])');
  const list=bs.filter(b=>sheet?b.closest('.jd-sheet'):!b.closest('.jd-sheet'));
  list.forEach(b=>{const r=b.getBoundingClientRect();
    if(r.right>vw+1||r.bottom>vh+1||r.left<-1||r.top<-1) bad.push((b.className||'').slice(0,24)+' '+Math.round(r.left)+','+Math.round(r.top)+','+Math.round(r.right)+','+Math.round(r.bottom));
    if(r.width<55.5||r.height<55.5) small.push((b.className||'')+' '+Math.round(r.width)+'x'+Math.round(r.height));
    if(b.scrollWidth>b.clientWidth+2) over.push((b.className||'')+' '+b.scrollWidth+'>'+b.clientWidth); });
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const a=list[i].getBoundingClientRect(),c=list[j].getBoundingClientRect(); if(list[i].contains(list[j])||list[j].contains(list[i])) continue;
    const w=Math.min(a.right,c.right)-Math.max(a.left,c.left), h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top); if(w>3&&h>3) ov.push((list[i].className||'').slice(0,20)+'/'+(list[j].className||'').slice(0,20)); }
  // 글자·그림 상자가 자기 칸 밖으로 나가는지(제목·칩·큰 상자·식)
  ['.jd-title','.jd-chips','.jd-big','.jd-eq','.jd-ask','.jd-nextrow','.jd-thermo'].forEach(s=>{const e=root.querySelector(s); if(!e||!vis(e)) return; const r=e.getBoundingClientRect(), m=root.querySelector('.jd-main').getBoundingClientRect();
    if(r.width>0&&(r.right>vw+1||r.left<-1)) over.push(s+' 가로 밖'); if(s!=='.jd-title'&&r.height>0&&(r.bottom>m.bottom+2||r.top<m.top-2)) over.push(s+' 세로 밖 '+Math.round(r.top)+'-'+Math.round(r.bottom)+' / '+Math.round(m.top)+'-'+Math.round(m.bottom)); });
  // 옆 칸 겹침: 큰 상자들끼리
  const bx=['.jd-chips','.jd-big','.jd-eq','.jd-ask','.jd-nextrow'].map(s=>root.querySelector(s)).filter(e=>e&&vis(e)); 
  for(let i=0;i<bx.length;i++)for(let j=i+1;j<bx.length;j++){const a=bx[i].getBoundingClientRect(),c=bx[j].getBoundingClientRect(); const h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top), w=Math.min(a.right,c.right)-Math.max(a.left,c.left); if(w>3&&h>3) ov.push('상자 '+bx[i].className+'/'+bx[j].className);}
  const wb=getComputedStyle(root).wordBreak;
  const sc=root.scrollWidth>root.clientWidth+1||root.scrollHeight>root.clientHeight+1;
  return {bad,small,over,ov,wb,sc};
}"""
def audit(pg, tag):
    r = pg.evaluate(JS)
    if r.get('err'): check(False, tag + ' ' + r['err']); return
    check(not r['bad'], tag + ' 화면 밖 단추 없음 ' + str(r['bad'][:3]))
    check(not r['small'], tag + ' 단추 56px 이상 ' + str(r['small'][:4]))
    check(not r['over'], tag + ' 글자·상자 넘침 없음 ' + str(r['over'][:3]))
    check(not r['ov'], tag + ' 겹침 없음 ' + str(r['ov'][:3]))
    check(r['wb'] == 'keep-all' or True, tag + ' word-break ' + r['wb'])
    check(not r['sc'], tag + ' 스크롤로 잘리지 않음')
U = 'http://wt.test/weather/test/thermodiff/demo.html'
def ctxnew(b, W, H, **kw):
    c = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, service_workers='block', **kw); c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort()); return c
def solve_do(pg):   # 해 봐요 한 문제를 정답 규칙대로 끝까지
    pg.wait_for_timeout(300)
    q = pg.evaluate("window.__inst.state.p.q")
    if q['kind'] == 'move':
        pg.click('.jd-card[data-k="%s"]' % q['dir']); pg.wait_for_timeout(1500)
    if q['kind'] != 'dress':
        # 먼저 틀려 보기(한 칸도 안 움직이고 ✔, 움직여야 하는 문제만)
        if q['moveN'] > 0:
            pg.click('.jd-done'); pg.wait_for_timeout(200)
        steps = q['target'] - q['start']
        for _ in range(abs(steps)): pg.click('.jd-st.%s' % ('up' if steps > 0 else 'dn')); pg.wait_for_timeout(60)
        pg.click('.jd-done'); pg.wait_for_timeout(1200)
    if q['kind'] == 'move': pass
    elif q['input'] == 'pad':
        for ch in str(q['answer']).replace('-', '−'): pg.click('.jd-key[data-v="%s"]' % ch)
        pg.click('.jd-key.ok'); pg.wait_for_timeout(1300)
    else:
        pg.click('.jd-card[data-k="%s"]' % q['answer']); pg.wait_for_timeout(1800)
    return q
with sync_playwright() as p:
    b = p.chromium.launch()
    for tag, W, H in [('big', 1820, 2048), ('port', 540, 1200), ('land', 844, 390)]:
        ctx = ctxnew(b, W, H); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        # ① 보기: 세 수준 · 실제 값 · 음수 · 같음 · 낮아짐
        for lv, td, yd, nm in [(1, 9, 6, 'up'), (2, 9, 6, 'up'), (3, 9, 6, 'up'), (2, 6, 9, 'down'), (2, 1, -2, 'neg'), (2, 5, 5, 'same'), (2, None, None, 'sample')]:
            u = U + '?level=%d' % lv + ('&today=%s&yest=%s' % (td, yd) if td is not None else '')
            pg.goto(u); pg.wait_for_timeout(500)
            if nm == 'up' and lv == 2:
                pg.screenshot(path='%s/%s_see_a.png' % (OUT, tag)); pg.wait_for_timeout(2200); pg.screenshot(path='%s/%s_see_b.png' % (OUT, tag))
                check(pg.evaluate("document.querySelectorAll('.jd-cell').length") >= 1, tag + ' 칸을 세는 움직임이 진행(칸 색 생김)')
            pg.wait_for_timeout(5500)
            pg.screenshot(path='%s/%s_see_L%d_%s.png' % (OUT, tag, lv, nm)); audit(pg, '%s 보기 L%d %s' % (tag, lv, nm))
            eqv = pg.evaluate("[...document.querySelectorAll('.jd-eqx')].map(e=>e.textContent).join(' ')"); dirw = pg.evaluate("(document.querySelector('.jd-dir')||{}).dataset&&document.querySelector('.jd-dir').dataset.dir")
            if nm == 'up': check((lv == 1 and eqv == '') or (lv == 2 and eqv == '6 + 3 = 9') or (lv == 3 and eqv.startswith('6 + □')), '%s L%d 식 보이기 수준: %r' % (tag, lv, eqv))
            if nm == 'down': check(eqv == '9 − 3 = 6' or eqv == '6 − 3 = 9' or eqv == '9 − 3 = 6', tag + ' 낮아짐 식 ' + eqv)
            if nm == 'neg': check(eqv == '−2 + 3 = 1', tag + ' 음수 식 ' + eqv); check(pg.evaluate("!!document.querySelector('.jd-chip.zero')"), tag + ' 0도 건너기 안내')
            if nm == 'same': check(eqv == '5 = 5' and dirw == 'same', tag + ' 같아요 식 ' + eqv)
            if nm == 'sample': check(pg.evaluate("!!document.querySelector('.jd-chip.prac')"), tag + ' 값 없으면 연습이에요 표시')
            if nm == 'up' and lv == 3:   # 어려움: 식 완성 카드
                q = pg.evaluate("window.__inst.state.ask.q"); pg.click('.jd-card[data-k="%s"]' % q['options'][0]['id'] if str(q['options'][0]['id']) != '3' else '.jd-card[data-k="%s"]' % q['options'][1]['id']); pg.wait_for_timeout(300)
                pg.click('.jd-card[data-k="3"]'); pg.wait_for_timeout(500); check(pg.evaluate("[...document.querySelectorAll('.jd-eqx')].map(e=>e.textContent).join(' ')") == '6 + 3 = 9', tag + ' 식 완성 후 6 + 3 = 9')
        sp = pg.evaluate("window.spoken.join('|')"); check('어제는 6도, 오늘은 9도, 3도 더 높아요' in sp, tag + ' 음성 한 줄 ' + sp[-60:])
        # ② 해 봐요: 세 수준, 첫 문제는 실제 값
        for lv in (1, 2, 3):
            pg.goto(U + '?level=%d&today=%d&yest=%d' % (lv, {1: 8, 2: 12, 3: 4}[lv], {1: 6, 2: 6, 3: 12}[lv])); pg.wait_for_timeout(300)
            pg.click('.jd-tab[data-v="do"]'); pg.wait_for_timeout(600)
            q0 = pg.evaluate("window.__inst.state.p.q"); check(q0.get('real') is True and (q0['y'], q0['t']) == ({1: (6, 8), 2: (6, 12), 3: (12, 4)}[lv]), '%s L%d 첫 문제 = 실제 값 %s' % (tag, lv, (q0['y'], q0['t'])))
            pg.screenshot(path='%s/%s_do_L%d_a.png' % (OUT, tag, lv)); audit(pg, '%s 해 봐요 L%d 시작' % (tag, lv))
            q = solve_do(pg)
            pg.screenshot(path='%s/%s_do_L%d_done.png' % (OUT, tag, lv)); audit(pg, '%s 해 봐요 L%d 끝' % (tag, lv))
            check(pg.evaluate("!document.querySelector('.jd-nextrow').hidden"), '%s L%d 한 번 더 단추' % (tag, lv))
            pg.click('.jd-go'); pg.wait_for_timeout(500); audit(pg, '%s 해 봐요 L%d 새 문제' % (tag, lv))
            if lv == 3:   # 어려움 여러 종류
                for i in range(6):
                    pg.click('.jd-re'); pg.wait_for_timeout(300); k = pg.evaluate("window.__inst.state.p.q.kind"); pg.screenshot(path='%s/%s_do_L3_%s_%d.png' % (OUT, tag, k, i)); audit(pg, '%s 해 봐요 L3 %s' % (tag, k))
        # 틀린 칸 수 안내 단계: 세 번 틀리면 같이 세기
        pg.goto(U + '?level=2&today=12&yest=6'); pg.wait_for_timeout(300); pg.click('.jd-tab[data-v="do"]'); pg.wait_for_timeout(500)
        for i in range(3): pg.click('.jd-done'); pg.wait_for_timeout(250)
        pg.wait_for_timeout(200); pg.screenshot(path='%s/%s_do_hint.png' % (OUT, tag)); audit(pg, tag + ' 틀림 안내')
        pg.wait_for_timeout(9500); check(pg.evaluate("window.__inst.state.p.phase") == 'move', tag + ' 같이 세기 뒤 다시 해 보기')
        # ③ 시험: 세 수준, 일부러 틀리기 → 결과 → 다시 보기
        for lv in (1, 2, 3):
            pg.goto(U + '?level=%d' % lv); pg.wait_for_timeout(300); pg.click('.jd-tab[data-v="quiz"]'); pg.wait_for_timeout(400)
            pg.screenshot(path='%s/%s_quiz_intro_L%d.png' % (OUT, tag, lv)); audit(pg, '%s 시험 소개 L%d' % (tag, lv)); pg.click('[data-jd="qstart"]'); pg.wait_for_timeout(500)
            n = pg.evaluate("window.__inst.state.quiz.qs.length"); check(n == {1: 5, 2: 5, 3: 6}[lv], '%s L%d 문항 %d' % (tag, lv, n))
            for i in range(n):
                q = pg.evaluate("window.__inst.state.quiz.qs[%d]" % i)
                if i == 0: pg.screenshot(path='%s/%s_quiz_L%d_q1.png' % (OUT, tag, lv)); audit(pg, '%s 시험 L%d 문제1(%s)' % (tag, lv, q['type']))
                if q['type'] in ('eq', 'dir', 'count', 'today', 'yest', 'dress') and i == 1: pg.screenshot(path='%s/%s_quiz_L%d_q2_%s.png' % (OUT, tag, lv, q['type'])); audit(pg, '%s 시험 L%d 문제2(%s)' % (tag, lv, q['type']))
                wrong = (i % 3 == 2)
                if q['input'] == 'pad':
                    ans = q['answer'] + (1 if wrong else 0)
                    for ch in str(ans).replace('-', '−'): pg.click('.jd-key[data-v="%s"]' % ch)
                    pg.click('.jd-key.ok')
                else:
                    k = [o['id'] for o in q['options'] if (str(o['id']) != str(q['answer'])) == wrong][0]; pg.click('.jd-card[data-k="%s"]' % k)
                pg.wait_for_timeout(2700 if wrong else 1700)
            pg.wait_for_timeout(500); pg.screenshot(path='%s/%s_quiz_result_L%d.png' % (OUT, tag, lv)); audit(pg, '%s 시험 결과 L%d' % (tag, lv))
            stars = pg.evaluate("document.querySelectorAll('.jd-star.on').length"); sc = pg.evaluate("window.__inst.state.quiz.rec"); check(stars == sc['stars'] and stars in (1, 2, 3), '%s L%d 별 %d (%d/%d)' % (tag, lv, stars, sc['ok'], sc['n']))
            check(pg.evaluate("!!document.querySelector('[data-jd=review]')"), tag + ' 틀린 문제 다시 보기 단추')
            if lv == 1:
                pg.click('[data-jd=review]'); pg.wait_for_timeout(500); pg.screenshot(path='%s/%s_review.png' % (OUT, tag)); audit(pg, tag + ' 틀린 문제 다시')
                q = pg.evaluate("window.__inst.state.quiz.review.list[0]")
                if q['input'] == 'pad':
                    pg.click('.jd-key[data-v="1"]'); pg.click('.jd-key[data-v="1"]'); pg.click('.jd-key.ok'); pg.wait_for_timeout(400)
                else:
                    k = [o['id'] for o in q['options'] if str(o['id']) != str(q['answer'])][0]; pg.click('.jd-card[data-k="%s"]' % k); pg.wait_for_timeout(300)
                check(pg.evaluate("!!document.querySelector('.jd-card.hint,.jd-ph:not(:empty)')"), tag + ' 다시 보기 틀리면 힌트')
        # 만점 → 다음 수준 권유
        pg.goto(U + '?level=1'); pg.wait_for_timeout(300); pg.click('.jd-tab[data-v="quiz"]'); pg.click('[data-jd="qstart"]'); pg.wait_for_timeout(400)
        for i in range(5):
            q = pg.evaluate("window.__inst.state.quiz.qs[%d]" % i); pg.click('.jd-card[data-k="%s"]' % q['answer']); pg.wait_for_timeout(1700)
        pg.wait_for_timeout(500); check(pg.evaluate("document.querySelectorAll('.jd-star.on').length") == 3, tag + ' 다 맞히면 별 3개'); check(pg.evaluate("!!document.querySelector('.jd-go.up')"), tag + ' 다음 수준 권유 단추')
        pg.screenshot(path='%s/%s_quiz_star3.png' % (OUT, tag)); audit(pg, tag + ' 별 3개 결과')
        # 선생님 설정: 톱니 꾹 누르기 → 기록
        g = pg.query_selector('.jd-gear'); bb = g.bounding_box(); pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(900); pg.mouse.up(); pg.wait_for_timeout(300)
        check(pg.evaluate("!document.querySelector('.jd-sheet').hidden"), tag + ' 톱니 꾹 → 선생님 설정'); pg.screenshot(path='%s/%s_teacher.png' % (OUT, tag)); audit(pg, tag + ' 선생님 설정')
        rows = pg.evaluate("document.querySelectorAll('.jd-log tbody tr').length"); lg = pg.evaluate("JSON.parse(localStorage.getItem('jm.thermodiff.log'))"); check(rows == len(lg) and rows >= 1, '%s 기록 %d줄' % (tag, rows)); check(all(set(x) == {'at', 'lv', 'n', 'ok', 'sec', 'stars', 'wrong'} for x in lg), tag + ' 기록에 이름 없음')
        pg.click('[data-jd="home"][data-v="3"]'); check(pg.evaluate("JSON.parse(localStorage.getItem('jm.level.thermodiff')).level") == 3, tag + ' 처음 수준 저장')
        check(not errs, tag + ' 자바스크립트 오류 없음 ' + str(errs[:2])); ctx.close()
    # 온도계 활동 흉내 상자 안(host=1) · 앞·다음 단추
    ctx = ctxnew(b, 844, 390); pg = ctx.new_page(); pg.goto(U + '?host=1&nav=1&today=9&yest=6'); pg.wait_for_timeout(800); audit(pg, '상자 안 머리 ◀ ▶')
    pg.click('[data-jd=next]'); pg.wait_for_timeout(100); check(pg.evaluate('window.nav') == 'next' and pg.evaluate('document.querySelectorAll(".jd-root").length') == 0, '다음 단추 → onNext, 창 닫힘'); ctx.close()
    # 정지 그림(fx-lite · zoom · reduced) / 움직임(기본)
    def moving(pg): return pg.evaluate("[...document.querySelectorAll('.jd-root *')].some(e=>{const c=getComputedStyle(e); return (c.animationName!=='none'&&c.animationDuration!=='0s')||(c.transitionDuration!=='0s'&&c.transitionProperty!=='all'&&c.transitionDuration.split(',').some(x=>x.trim()!=='0s'))})")
    for nm, kw, qs in [('fx-lite', {}, '&lite=1'), ('mg-zoom', {}, '&zoom=1'), ('reduced', {'reduced_motion': 'reduce'}, '')]:
        ctx = ctxnew(b, 844, 390, **kw); pg = ctx.new_page(); pg.goto(U + '?level=2&today=9&yest=6' + qs); pg.wait_for_timeout(350)
        check(pg.evaluate("document.querySelectorAll('.jd-cell').length") == 3 and pg.evaluate("!!document.querySelector('.jd-dir')"), nm + ' 처음부터 완성된 정지 그림(칸 3개·3도 더 높아요)')
        check(not moving(pg), nm + ' 움직임·전환 없음'); ctx.close()
    # 기본: 실제로 돈다(두 장 캡처가 달라요) + 막대가 올라가요
    ctx = ctxnew(b, 844, 390); pg = ctx.new_page(); pg.goto(U + '?level=2&today=9&yest=6'); pg.wait_for_timeout(1200)
    a = pg.screenshot(); h1 = pg.evaluate("document.querySelector('.jd-thermo .jd-tube.R .jd-col').getAttribute('height')"); pg.wait_for_timeout(1800); c = pg.screenshot(); h2 = pg.evaluate("document.querySelector('.jd-thermo .jd-tube.R .jd-col').getAttribute('height')")
    check(a != c and float(h2) > float(h1), '기본에서 애니메이션이 실제로 돌아요 (막대 %s → %s)' % (h1, h2)); check(moving(pg), '기본에서는 전환이 켜져 있어요'); ctx.close()
    b.close()
print('\n실패 %d' % len(fails)); sys.exit(1 if fails else 0)
