# 글자 짝꿍 곳곳에(B팀) 화면 점검(playwright): python3 weather/test/hangul-hooks/hangul-hooks.pw.py [출력폴더] [--real]
# 상황판 index.html 을 1920x1080 · 1820x2048 · 540x1200 · 844x390 에서 열어
#  ① A팀 약속 API(JMHangulFlip.button·mount)가 없으면 「가+」가 하나도 안 붙는지(숨김) + 하루 열기 칸(hangul-meal 등)이 낱말 배열로 열리는지
#  ② 약속 API 가 있으면(없을 때는 시험용 대역을 끼워요, --real 이면 진짜만) 창마다 「가+」 하나 · 달력은 위젯 하나 · 누르면 그 공급자 낱말로 열리는지
#  ③ 창 제목·닫기 단추와 겹치지 않고 화면 밖으로 안 나가는지 · 콘솔 오류 0(바깥 주소 막힘 「Failed to load resource」는 빼고)
#  ④ 급식판 차리기(tray): 위 도구 줄 「가+ 급식 글자」(첫 화면부터) · 다 차린 뒤 메뉴별 「가+」(그 메뉴부터) · 칭찬 화면 「가+」 · hangulhooks=off 면 모두 사라짐
import os, sys, mimetypes, json
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/hh-shots')
REAL = '--real' in sys.argv
ROOT = os.environ.get('HH_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))  # HH_ROOT: 복사본 폴더로 점검
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', '')
    fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def ctxnew(b, W, H):
    c = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, service_workers='block')
    c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort()); return c
DAY = '2026-12-07'  # 월요일
SEED = """()=>{
  localStorage.setItem('jm-weather.tt.class', JSON.stringify({course:'초등',grade:6,classNo:1}));
  localStorage.setItem('jm-weather.tt.week.초등-6-1.20261207', JSON.stringify({at:Date.now(), days:{'20261207':['국어','실과','[기]수학','음악','의사소통']}}));
  localStorage.setItem('jm-tray.cache', JSON.stringify({'20261207':{ymd:'20261207',rice:'돼지고기김치볶음밥',soup:'계란국',small:['깍두기','감귤']},'20261208':{ymd:'20261208',rice:'귀리밥',soup:'곤약어묵국',small:['닭강정']}}));
}"""
# 시험용 대역: 약속 API 모양만(누르면 open 을 기록). 진짜 open 은 부르지 않아요.
STUB = """()=>{
  const F=window.JMHangulFlip; window.__hh=[];
  if(!F.__realOpen) F.__realOpen=F.open;
  F.open=function(host,o){ window.__hh.push({words:o&&o.words, title:o&&o.title, startWord:o&&o.startWord}); return {close(){}} };
  if(typeof F.button!=='function'||F.button.__stub){ F.button=function(el,o){ const b=document.createElement('button'); b.type='button'; b.className='hh-stub-btn'; b.textContent='가+'; b.setAttribute('aria-label',(o.label||'글자 만들기'));
      b.style.cssText='min-width:56px;height:56px;border-radius:28px;border:3px solid #F0805F;background:#FFF4E8;font:24px Jua,sans-serif;color:#B5470A;padding:0 12px;cursor:pointer';
      b.onclick=function(e){e.stopPropagation(); F.open(document.body,{words:o.provider||o.word, title:o.title});}; el.appendChild(b); return {destroy(){b.remove()}} }; F.button.__stub=1; }
  if(typeof F.mount!=='function'||F.mount.__stub){ F.mount=function(el,o){ const d=document.createElement('button'); d.type='button'; d.className='hh-stub-mount'; d.textContent=(o.word||'')+' 가+';
      d.style.cssText='min-height:56px;padding:0 16px;border-radius:16px;border:3px dashed #F0805F;background:#fff;font:26px Jua,sans-serif;color:#5B4636';
      d.onclick=function(){ o.openFull&&o.openFull(); }; el.appendChild(d); return {destroy(){d.remove()}} }; F.mount.__stub=1; }
  JMHangulHooks.scan();
}"""
AUDIT = """(sel)=>{
  const vw=innerWidth, vh=innerHeight, s=document.querySelectorAll(sel); const out={n:s.length, bad:[], ov:[]};
  s.forEach(el=>{ const r=el.getBoundingClientRect(); out.rect=[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];
    if(r.width<2||r.height<2) out.bad.push('안 보임'); if(r.right>vw+1||r.bottom>vh+1||r.left<-1||r.top<-1) out.bad.push('화면 밖 '+out.rect);
    const box=el.closest('#modalBox')||el.closest('#sfBar')||el.closest('#done')||document; [...box.querySelectorAll('button, .m-title, .cb-month, .dsc-t1, .dsc-date, .tt-date, .tt-plate'), ...document.querySelectorAll('#recess.in')].forEach(o=>{ if(el.contains(o)||o.contains(el)) return; const q=o.getBoundingClientRect(); if(q.width<2) return;
      const w=Math.min(r.right,q.right)-Math.max(r.left,q.left), h=Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top); if(w>3&&h>3) out.ov.push((o.className||o.tagName).toString().slice(0,24)); }); });
  return out; }"""
OPEN = [  # (이름, 여는 코드, 기대 공급자, 붙는 모양)
    ('weather', "JMBoard.act.wx('detail')", 'weather', '.hh-slot'),
    ('outfit', "JMBoard.feature('outfit')", 'outfit', '.hh-slot'),
    ('dust', "JMBoard.feature('dust')", 'dust', '.hh-slot'),
    ('calendar', "JMBoard.feature('calendar')", 'day', '.hh-mount'),
    ('timetable', "JMTT.openPopup()", 'subject', '.hh-slot'),
    ('daily', "JMBoard.feature('daily')", 'subject', '.hh-slot'),
    ('classplate', "JMClassPlate.open()", 'school', '.hh-slot'),
]
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in [(1920, 1080), (1820, 2048), (540, 1200), (844, 390)]:
        tg = '%dx%d' % (W, H)
        ctx = ctxnew(b, W, H); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto('http://wt.test/weather/index.html?mock=1&date=' + DAY + '&time=10:30'); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(3500)
        api = pg.evaluate("!!(window.JMHangulFlip&&typeof JMHangulFlip.button==='function')")
        # ① API 없으면 숨김
        if not api:
            pg.evaluate("JMBoard.act.wx('detail')"); pg.wait_for_timeout(900)
            check(pg.evaluate("document.querySelectorAll('.hh-slot,.hh-mount').length") == 0, tg + ' A팀 API 없음 → 「가+」 숨김')
            pg.evaluate("JMBoard.closeModal()")
            # 하루 열기 칸: 낱말 배열로 열림(예전 open)
            r = pg.evaluate("""()=>{ const F=JMHangulFlip, o=F.open; let got=null; F.open=function(h,x){got=x; return null}; const ok=JMActivities.open('hangul-meal'); return new Promise(res=>setTimeout(()=>{F.open=o; res({ok, got})},400)); }""")
            check(r['ok'] and isinstance((r['got'] or {}).get('words', None) if r['got'] else None, list) or (r['ok'] and r['got'] == {}), tg + ' API 없을 때 hangul-meal 은 낱말 배열(또는 기본)로 열림 ' + json.dumps(r, ensure_ascii=False)[:120])
        if REAL and not api:
            print('skip  --real: A팀 button API 가 아직 없어요'); ctx.close(); continue
        pg.evaluate(STUB)
        # 하루 열기 등록 · 「급식 전」 기본 칸
        reg = pg.evaluate("['hangul-meal','hangul-weather','hangul-day','hangul-subject'].map(id=>!!JMActivities.get(id))")
        check(all(reg), tg + ' 하루 열기 활동 4개 등록')
        lunch = pg.evaluate("(JMDayOpen.timeSlots||[]).filter(t=>t.k==='lunch').map(t=>t.slots)[0]")
        check(lunch and 'hangul-meal' in lunch and lunch.index('hangul-meal') == lunch.index('tray') + 1, tg + ' 「급식 전」 기본 칸에 급식 글자(급식판 차리기 다음) ' + str(lunch))
        for (nm, js, prov, sel) in OPEN:
            try: pg.evaluate(js)
            except Exception as e: check(False, tg + ' ' + nm + ' 열기 ' + str(e)[:80]); continue
            pg.wait_for_timeout(1400)
            a = pg.evaluate(AUDIT, sel)
            check(a['n'] == 1, '%s %s 「가+」 하나(%s %d개)' % (tg, nm, sel, a['n']))
            check(not a['bad'], '%s %s 화면 안 %s' % (tg, nm, a['bad']))
            check(not a['ov'], '%s %s 다른 단추·제목과 안 겹침 %s' % (tg, nm, a['ov']))
            pg.screenshot(path='%s/%s_%s.png' % (OUT, tg, nm))
            if a['n']:
                stub = pg.evaluate("!!JMHangulFlip.button.__stub")
                pg.evaluate("window.__hh=[]")
                if sel == '.hh-mount' and not stub: pg.click(sel + ' .hfw-go')  # v2 작은 위젯의 「가+ 만들기」 단추
                elif a['ov']: pg.evaluate("s=>document.querySelector(s).click()", sel + ' button')  # 가려진 것은 위에서 FAIL 로 알렸어요 → 나머지 점검은 이어서
                else: pg.click(sel + ' button')
                pg.wait_for_timeout(200 if stub else 1200)
                if stub or sel == '.hh-mount':  # 위젯의 「가+ 만들기」 = 우리 openWords(시험에서는 open 을 기록)
                    got = pg.evaluate("window.__hh.slice(-1)[0]||null")
                    if sel == '.hh-mount': check(got and got.get('startWord') == '월요일', '%s %s 크게 하면 그 요일부터 %s' % (tg, nm, got))
                    check(got and got['words'] == prov, '%s %s 누르면 「%s」 낱말로 열림 %s' % (tg, nm, prov, got))
                else:  # 진짜 글자 짝꿍: 열린 창 제목이 그 공급자 제목 · 낱말 수 · 날씨 틀 숨김
                    r = pg.evaluate("p=>{const h=document.querySelector('body > .hf-root'); return h?{t:h.textContent.slice(0,400), want:JMHangulDomains.TITLES[p], flip:document.documentElement.classList.contains('hh-flip-open'), sf:(document.getElementById('sfBar')||{}).hidden!==false?'none':getComputedStyle(document.getElementById('sfBar')).visibility}:null}", prov)
                    want = r and r['want']
                    check(r and (want in r['t'] or nm == 'calendar'), '%s %s 누르면 글자 짝꿍(「%s」) %s' % (tg, nm, want, (r or {}).get('t', '')[:60]))
                    check(r and r['flip'] and r['sf'] in ('none', 'hidden'), '%s %s 글자 짝꿍 열린 동안 날씨 틀 숨김 %s' % (tg, nm, r and r['sf']))
                    pg.screenshot(path='%s/%s_%s_flip.png' % (OUT, tg, nm))
                    pg.evaluate("()=>{const x=document.querySelector('body > .hf-root [data-a=close]'); x&&x.click()}"); pg.wait_for_timeout(500)
                    check(not pg.evaluate("!!document.querySelector('body > .hf-root')") and not pg.evaluate("document.documentElement.classList.contains('hh-flip-open')"), '%s %s 닫으면 원래대로' % (tg, nm))
                lst = pg.evaluate("n=>{const g=JMHangulWords.get(n); return (g&&g.then?g:JMHangulDomains.words(n)).then(a=>a.map(x=>x.word))}", prov)
                check(len(lst) >= 3, '%s %s 공급자 낱말 %d개: %s' % (tg, nm, len(lst), ' '.join(lst[:8])))
            pg.evaluate("JMBoard.closeModal()"); pg.wait_for_timeout(300)
        # 급식 낱말: 긴 메뉴 그대로 · 사진
        meal = pg.evaluate("JMHangulDomains.words('meal').then(a=>a.map(x=>[x.word,!!x.pic]))")
        check(meal[:2] == [['돼지고기김치볶음밥', False], ['계란국', True]], tg + ' 급식 낱말(오늘 먼저·긴 메뉴 그대로·사진) ' + str(meal[:5]))
        subj = pg.evaluate("JMHangulDomains.words('subject').then(a=>a.slice(0,5).map(x=>x.word))")
        check(subj == ['국어', '실과', '수학', '음악', '의사소통'], tg + ' 과목 낱말(오늘 시간표 먼저) ' + str(subj))
        day = pg.evaluate("JMHangulDomains.words('day').then(a=>a[0].word)")
        check(day == '월요일', tg + ' 요일 낱말 오늘 먼저 ' + day)
        wx = pg.evaluate("JMHangulDomains.words('weather').then(a=>a.slice(0,3).map(x=>x.word))")
        check(len(wx) == 3, tg + ' 날씨 낱말 ' + str(wx))
        # 하루 열기 칸(새 API): 공급자 이름으로 열림
        pg.evaluate("window.__hh=[]; JMActivities.open('hangul-meal')"); pg.wait_for_timeout(1200)
        check(pg.evaluate("(window.__hh[0]||{}).words") == 'meal', tg + ' 하루 열기 「급식 글자 만들기」 → meal')
        pg.evaluate("window.__hh=[]")
        e2 = real_errs(errs)
        check(not e2, tg + ' 콘솔 오류 0 ' + str(e2[:3]))
        ctx.close()
    # ④ 급식판 차리기 칭찬 화면
    for (W, H) in [(1920, 1080), (844, 390)]:
        tg = 'tray %dx%d' % (W, H)
        ctx = ctxnew(b, W, H); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto('http://wt.test/tray/index.html?from=board&mock&date=' + DAY + '&level=1'); pg.wait_for_timeout(2500)
        api = pg.evaluate("!!(window.JMHangulFlip&&typeof JMHangulFlip.button==='function')")
        if not api:
            pg.evaluate("document.getElementById('lvPick').hidden=true; document.getElementById('done').hidden=false"); pg.wait_for_timeout(500)
            check(pg.evaluate("document.querySelectorAll('#done .hh-slot').length") == 0, tg + ' A팀 API 없음 → 칭찬 화면 「가+」 숨김')
            pg.evaluate("document.getElementById('done').hidden=true"); pg.wait_for_timeout(200)
        pg.evaluate(STUB)
        pg.evaluate("document.getElementById('lvPick').hidden=true"); pg.wait_for_timeout(300)
        # 첫 화면(차리기 전) 위 도구 줄 「가+ 급식 글자」: 늘 보임 · 56px 이상 · 누르면 meal
        tb = pg.evaluate("(()=>{const b=document.querySelector('.tools .hh-trtop button'); if(!b) return null; const r=b.getBoundingClientRect(); return {w:r.width,h:r.height,in:r.right<=innerWidth&&r.bottom<=innerHeight}})()")
        check(bool(tb) and tb['w'] >= 56 and tb['h'] >= 56 and tb['in'], tg + ' 첫 화면 위 도구 줄 「가+ 급식 글자」 ' + str(tb))
        if tb:
            pg.evaluate("window.__hh=[]"); pg.click('.tools .hh-trtop button'); pg.wait_for_timeout(300)
            check(pg.evaluate("(window.__hh[0]||{}).words") == 'meal', tg + ' 위 「가+」 누르면 meal')
        check(pg.evaluate("document.querySelectorAll('.hh-menus').length") == 0, tg + ' 차리는 중에는 메뉴별 「가+」 없음')
        pg.evaluate("(()=>{const S=__tray.S; S.round.slots.forEach(s=>{const c=S.round.cards.find(x=>x.today&&x.name===s.name); S.placed[s.key]=c.id;}); dispatchEvent(new CustomEvent('jm-tray-change'));})()"); pg.wait_for_timeout(300)
        mn = pg.evaluate("[...document.querySelectorAll('.side .hh-menus .hh-mb')].map(b=>b.dataset.word)")
        check(len(mn) >= 3, tg + ' 다 차린 뒤 메뉴별 「가+」 ' + ' '.join(mn))
        if mn:
            pg.evaluate("window.__hh=[]"); pg.click('.hh-mb >> nth=1'); pg.wait_for_timeout(300)
            check(pg.evaluate("(window.__hh[0]||{}).startWord") == mn[1], tg + ' 메뉴 「가+」 누르면 그 메뉴부터 ' + mn[1])
        pg.evaluate("document.getElementById('done').hidden=false"); pg.wait_for_timeout(600)
        a = pg.evaluate(AUDIT, '#done .hh-slot')
        check(a['n'] == 1 and not a['bad'], tg + ' 칭찬 화면 「가+ 급식 글자」 하나 ' + str(a))
        pg.screenshot(path='%s/%s_done.png' % (OUT, tg.replace(' ', '_')))
        if a['n']:
            pg.evaluate("window.__hh=[]"); pg.click('#done .hh-slot button'); pg.wait_for_timeout(1500)
            if pg.evaluate("!!JMHangulFlip.button.__stub"): check(pg.evaluate("(window.__hh[0]||{}).words") == 'meal', tg + ' 누르면 meal')
            else:
                t = pg.evaluate("(document.querySelector('body > .hf-root')||{}).textContent||''")
                check('급식' in t, tg + ' 누르면 급식 낱말로 글자 짝꿍 ' + t[:80])
                pg.screenshot(path='%s/%s_flip.png' % (OUT, tg.replace(' ', '_')))
            meal = pg.evaluate("JMHangulDomains.words('meal').then(a=>a.map(x=>x.word))")
            check(len(meal) >= 3, tg + ' 급식판 앱 시험 메뉴로 낱말 ' + ' '.join(meal[:6]))
        e2 = real_errs(errs)
        check(not e2, tg + ' 콘솔 오류 0 ' + str(e2[:3]))
        ctx.close()
    # ⑤ 끄기: ?hangulhooks=off
    ctx = ctxnew(b, 1920, 1080); pg = ctx.new_page()
    pg.goto('http://wt.test/weather/index.html?mock=1&hangulhooks=off'); pg.wait_for_timeout(3000)
    pg.evaluate(STUB); pg.evaluate("JMBoard.act.wx('detail')"); pg.wait_for_timeout(800)
    check(pg.evaluate("document.querySelectorAll('.hh-slot,.hh-mount').length") == 0, '끄기(hangulhooks=off) → 단추 없음')
    lunch = pg.evaluate("(JMDayOpen.timeSlots||[]).filter(t=>t.k==='lunch').map(t=>t.slots)[0]")
    check('hangul-meal' not in lunch, '끄기 → 「급식 전」 기본 칸 그대로 ' + str(lunch))
    ctx.close()
    b.close()
print('\n실패 %d개' % len(fails) if fails else '\n모두 통과'); sys.exit(1 if fails else 0)
