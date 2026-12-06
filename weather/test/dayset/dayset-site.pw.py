# 하루 고치기 「인터넷 사이트」·「에이랩」 칸 넣기 화면 점검(playwright): python3 weather/test/dayset/dayset-site.pw.py [출력폴더]
# 1920x1080 · 1820x2048(폴드 펼침) · 844x390 · 540x1200 에서
#  ① 오른쪽 「인터넷 사이트」 묶음 · 옛 안내 문구 없음 · 아래 단추 「쉽게 고치기」
#  ② 「＋ 새 사이트」 → http:// 주소는 부드러운 안내(칸 안 들어감) → https 주소·그림 고르고 「넣기」 → 칸 구성에 이름+도메인 · 같은 사이트 칩 ✓
#  ③ 입력 칸·단추가 화면/기둥 밖으로 잘리거나 서로 겹치지 않는지 · 단추 56px 이상(무대 기준)
#  ④ 에이랩 작품 칩(가짜 갤러리 ?mockgallery)으로 에이랩 칸 넣기 · 「저장」 → 새로고침 뒤에도 그대로
#  ⑤ 하루 열기 실행에서 그 사이트 칸이 상황판 안 창으로 열리는지(바깥 주소는 실제로 받지 않아요 — 막아 두고 열기 호출만 봐요) · 콘솔 오류 0
import os, sys, mimetypes, json
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/ds-site-shots')
ROOT = os.environ.get('DS_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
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
DAY = '2026-12-07'
SEED = """()=>{ localStorage.setItem('jm-weather.tt.class', JSON.stringify({course:'초등',grade:6,classNo:1})); }"""
MID = "JMDayOpen.ds.bk().sets.find(s=>s.ts==='morning').id"
# 겹침·잘림 점검: 새 사이트 칸 안의 입력·단추가 (1) 화면 안 (2) 오른쪽 기둥의 보이는 영역 안(스크롤해서 보인 뒤) (3) 서로 안 겹침 · 단추 높이(무대 px)
AUDIT = """()=>{
  const f=document.querySelector('.dse-ns'); if(!f) return {err:'no form'};
  const col=f.closest('.dse-col'), cr=col.getBoundingClientRect(), vw=innerWidth, vh=innerHeight, bad=[], ov=[];
  const els=[...f.querySelectorAll('input, .dse-nsbtn button, .dse-nshint')];
  els.forEach(e=>{ e.scrollIntoView({block:'nearest'}); const r=e.getBoundingClientRect();
    if(r.left<-1||r.right>vw+1||r.top<-1||r.bottom>vh+1) bad.push('화면 밖 '+(e.id||e.textContent).slice(0,12));
    if(r.left<cr.left-1||r.right>cr.right+1||r.top<cr.top-1||r.bottom>cr.bottom+1) bad.push('기둥 밖 '+(e.id||e.textContent).slice(0,12)); });
  for(let i=0;i<els.length;i++) for(let j=i+1;j<els.length;j++){ const a=els[i].getBoundingClientRect(), b=els[j].getBoundingClientRect();
    const w=Math.min(a.right,b.right)-Math.max(a.left,b.left), h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top); if(w>2&&h>2) ov.push((els[i].id||els[i].textContent).slice(0,10)+'×'+(els[j].id||els[j].textContent).slice(0,10)); }
  const small=[...document.querySelectorAll('.dse-ov button')].filter(b=>b.offsetParent&&b.offsetHeight<56).map(b=>(b.textContent||b.getAttribute('aria-label')||'').slice(0,10));
  const p=document.querySelector('.dse-panel').getBoundingClientRect();
  return {bad, ov, small, panel:[Math.round(p.left),Math.round(p.top),Math.round(p.right),Math.round(p.bottom)], vw, vh, panelIn: p.left>=-1&&p.top>=-1&&p.right<=vw+1&&p.bottom<=vh+1};
}"""
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in [(1920, 1080), (1820, 2048), (844, 390), (540, 1200)]:
        tg = '%dx%d' % (W, H); outside.clear()
        ctx = ctxnew(b, W, H); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        URL = 'http://wt.test/weather/index.html?mock=1&mockgallery=1&date=' + DAY + '&time=08:30'
        pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(3500)
        pg.evaluate("JMDayOpen.open()"); pg.wait_for_timeout(700)
        mid = pg.evaluate(MID)
        check(pg.evaluate("JMDaySetUI.open('%s')" % mid), tg + ' 하루 고치기 열림')
        pg.wait_for_timeout(1200)
        # ① 묶음·문구·단추 이름
        txt = pg.evaluate("document.querySelector('.dse-c3').textContent")
        check('인터넷 사이트' in txt and '새 사이트' in txt, tg + ' 「인터넷 사이트」 묶음 · 「＋ 새 사이트」')
        check('자세히 고치기' not in pg.evaluate("document.querySelector('.dse-ov').textContent"), tg + ' 「자세히 고치기」 글자 없음')
        check(pg.evaluate("[...document.querySelectorAll('.dse-foot button')].some(b=>b.textContent==='쉽게 고치기')"), tg + ' 아래 단추 「쉽게 고치기」')
        # ② 새 사이트
        pg.click('[data-a="nsopen"]'); pg.wait_for_timeout(350)
        check(pg.evaluate("document.activeElement&&document.activeElement.id") == 'dseNsName', tg + ' 새 사이트 칸 열리면 이름 칸에 커서')
        pg.fill('#dseNsName', '우리반노래연습장이요')
        check(pg.evaluate("document.querySelector('#dseNsName').value.length") <= 8, tg + ' 이름 8자까지')
        pg.fill('#dseNsName', '노래 연습')
        pg.fill('#dseNsUrl', 'http://example.org/old')
        hint = pg.evaluate("document.querySelector('#dseNsHint').textContent")
        check('https://' in hint, tg + ' http 주소 입력 중 부드러운 안내: ' + hint)
        n0 = pg.evaluate("JMDaySetUI.state().draft.slots.length")
        pg.click('[data-a="nsadd"]'); pg.wait_for_timeout(250)
        st = pg.evaluate("JMDaySetUI.state().draft.slots.length")
        check(st == n0 and pg.evaluate("document.querySelector('#dseNsHint').classList.contains('err')") and pg.evaluate("document.activeElement.id") == 'dseNsUrl', tg + ' 잘못된 주소는 안 넣고 안내 + 주소 칸으로')
        pg.fill('#dseNsUrl', 'https://example.org/song')
        check(pg.evaluate("document.querySelector('#dseNsHint').classList.contains('ok')"), tg + ' 맞는 주소면 ✓ 안내')
        pg.click('.dse-nsic [data-v="btn_meal.png"]') if pg.evaluate("!!document.querySelector('.dse-nsic [data-v=\"btn_meal.png\"]')") else None
        pg.wait_for_timeout(200)
        check(pg.evaluate("document.querySelector('#dseNsUrl').value") == 'https://example.org/song', tg + ' 그림 고른 뒤에도 입력값 그대로')
        a = pg.evaluate(AUDIT)
        check(not a.get('bad') and not a.get('ov') and a.get('panelIn'), tg + ' 새 사이트 칸 잘림·겹침 없음 ' + json.dumps(a, ensure_ascii=False)[:220])
        check(not a.get('small'), tg + ' 단추 56px 이상(무대 기준) ' + json.dumps(a.get('small'), ensure_ascii=False)[:160])
        pg.screenshot(path=os.path.join(OUT, tg + '-1-form.png'))
        pg.click('[data-a="nsadd"]'); pg.wait_for_timeout(300)
        sl = pg.evaluate("JMDaySetUI.state().draft.slots")
        site = [x for x in sl if isinstance(x, dict) and x.get('t') == 'site']
        check(len(site) == 1 and site[0]['u'] == 'https://example.org/song' and site[0]['n'] == '노래 연습' and site[0].get('ic') in ('btn_meal.png', None), tg + ' 넣기 → 사이트 칸 ' + json.dumps(site, ensure_ascii=False))
        row = pg.evaluate("[...document.querySelectorAll('.dse-row')].map(r=>r.querySelector('.dse-rn').innerText.replace(/\\n/g,'|')).filter(t=>t.includes('노래 연습'))")
        check(row == ['노래 연습|example.org'], tg + ' 칸 구성: 이름 + 도메인 작게 ' + json.dumps(row, ensure_ascii=False))
        check(pg.evaluate("!document.querySelector('.dse-ns')"), tg + ' 넣으면 입력 칸 닫힘')
        # 칩 ✓ · 다시 누르면 빠지고 · 또 누르면 들어감(중복 없음)
        chip = "[...document.querySelectorAll('.dse-b.xc')].find(b=>b.textContent.includes('노래 연습'))"
        check(pg.evaluate(chip + ".getAttribute('aria-pressed')") == 'true', tg + ' 같은 사이트 칩 ✓')
        pg.evaluate(chip + ".click()"); pg.wait_for_timeout(200)
        check(not [x for x in pg.evaluate("JMDaySetUI.state().draft.slots") if isinstance(x, dict) and x.get('t') == 'site'], tg + ' 칩 다시 누르면 빠짐')
        pg.evaluate(chip + ".click()"); pg.wait_for_timeout(200)
        sl = pg.evaluate("JMDaySetUI.state().draft.slots")
        check(len([x for x in sl if isinstance(x, dict) and x.get('t') == 'site']) == 1, tg + ' 칩으로 다시 넣기(한 칸만)')
        # 중복 주소를 새 사이트로 또 넣으면 안내
        pg.click('[data-a="nsopen"]'); pg.wait_for_timeout(200); pg.fill('#dseNsUrl', 'example.org/song'); pg.click('[data-a="nsadd"]'); pg.wait_for_timeout(200)
        check('이미' in pg.evaluate("document.querySelector('#dseNsHint').textContent"), tg + ' 같은 사이트는 「이미 들어 있어요」')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        check(pg.evaluate("!document.querySelector('.dse-ns') && !!document.querySelector('.dse-ov')"), tg + ' Esc 는 새 사이트 칸만 닫음')
        # ④ 에이랩 작품 칩
        lab = pg.evaluate("[...document.querySelectorAll('.dse-b.xc')].filter(b=>(b.title||'')==='에이랩 작품').length")
        check(lab > 0, tg + ' 에이랩 작품 칩 %d개(가짜 갤러리)' % lab)
        if lab:
            pg.evaluate("[...document.querySelectorAll('.dse-b.xc')].find(b=>(b.title||'')==='에이랩 작품').click()"); pg.wait_for_timeout(200)
            check(any(isinstance(x, dict) and x.get('t') == 'gal' for x in pg.evaluate("JMDaySetUI.state().draft.slots")), tg + ' 에이랩 칸 들어감')
        # 사이트 칸을 맨 앞으로(실행 때 바로 열리게)
        for _ in range(12):
            i = pg.evaluate("JMDaySetUI.state().draft.slots.findIndex(x=>x&&x.t==='site')")
            if i <= 0: break
            pg.evaluate("document.querySelectorAll('.dse-row')[%d].querySelector('[data-a=\"up\"]').click()" % i); pg.wait_for_timeout(80)
        pg.evaluate("document.querySelector('.dse-c2').scrollTop=0"); pg.wait_for_timeout(100)
        pg.screenshot(path=os.path.join(OUT, tg + '-2-added.png'))
        pg.click('.dse-b.main'); pg.wait_for_timeout(400)
        saved = pg.evaluate("JSON.parse(localStorage.getItem('jm-weather.dayopen')).classes['초등-6-1'].sets.find(s=>s.ts==='morning').slots")
        check(isinstance(saved[0], dict) and saved[0].get('u') == 'https://example.org/song', tg + ' 저장됨 ' + json.dumps(saved, ensure_ascii=False)[:160])
        check(any(x.get('u') == 'https://example.org/song' for x in pg.evaluate("JMDayOpen.sites()")), tg + ' 내 사이트 목록에도 기억')
        # 새로고침 뒤에도
        pg.reload(); pg.wait_for_timeout(3500)
        pg.evaluate("JMDayOpen.open()"); pg.wait_for_timeout(600)
        pg.evaluate("JMDaySetUI.open(%s)" % MID); pg.wait_for_timeout(500)
        row = pg.evaluate("[...document.querySelectorAll('.dse-row')].map(r=>r.querySelector('.dse-rn').innerText.replace(/\\n/g,'|'))")
        check(row[0] == '노래 연습|example.org', tg + ' 새로고침 뒤에도 사이트 칸 ' + json.dumps(row[:3], ensure_ascii=False))
        pg.click('[data-a="cancel"]'); pg.wait_for_timeout(300)
        # ⑤ 실행: 첫 칸 사이트 → 상황판 안 창(열기 호출만)
        pg.evaluate("window.__opened=[]; window.open=function(u){ window.__opened.push(u); return null; }")
        mid2 = pg.evaluate(MID); pg.evaluate("document.querySelector('[data-card=\"%s\"]').click()" % mid2); pg.wait_for_timeout(1200)
        so = pg.evaluate("(()=>{const o=document.getElementById('doSiteOv'); if(!o) return null; const f=o.querySelector('iframe'); return {shown:!o.hidden, title:o.querySelector('.tl-title').textContent, src:f?f.getAttribute('src'):'', sandbox:f?f.getAttribute('sandbox'):''}})()")
        check(bool(so) and so['shown'] and so['title'] == '노래 연습' and so['src'] == 'https://example.org/song' and 'allow-scripts' in (so['sandbox'] or ''), tg + ' 실행: 사이트 칸이 상황판 안 창으로(기존과 같음) ' + json.dumps(so, ensure_ascii=False))
        check(any('example.org' in u for u in outside), tg + ' 바깥 주소는 막혀서 실제로 받지 않음')
        pg.screenshot(path=os.path.join(OUT, tg + '-3-run.png'))
        pg.evaluate("JMDayOpen.stop()"); pg.wait_for_timeout(300)
        e = real_errs(errs); check(not e, tg + ' 콘솔 오류 0 ' + json.dumps(e[:3], ensure_ascii=False))
        ctx.close()
    b.close()
print('\n실패 %d개' % len(fails) if fails else '\n모두 통과')
sys.exit(1 if fails else 0)
