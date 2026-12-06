# 관리 화면 「글자 짝꿍」 탭 + 하루 열기 「글자 칸 넣기」 화면 점검(playwright): python3 weather/test/hangul-hooks/hangul-hooks-admin.pw.py [출력폴더]
# 상황판 index.html 을 1920x1080 · 540x1200 · 844x390 에서 열어
#  ① 관리 화면(관리자 기기)에 「글자 짝꿍」 탭이 보이고, 위치 9곳 스위치(56px 이상)·기본 수준·힌트 시간이 있는지
#  ② 날씨 자세히 창을 연 채로 탭의 「날씨 자세히」 스위치를 끄면 새로고침 없이 「가+」가 사라지고, 켜면 다시 붙는지 · 전체 끄기/켜기도
#  ③ 저장값 jm.hangul.hooks = {on, off} · 기본 수준·힌트 시간은 jm.level.hangul 의 level·hintSec
#  ④ 급식판 차리기 앱(/tray/) 칭찬 화면: 같은 키에서 tray 를 끄면 단추가 숨고, 켜면 다시 붙는지(다른 창 storage 이벤트)
#  ⑤ 하루 열기 편집창 「가+ 글자 칸 넣기」: 저장된 아침 묶음에 요일 글자 하나 · 두 번째는 흐림
#  ⑥ 콘솔 오류 0(바깥 주소 막힘은 빼고) · 스크린샷 눈 확인용
import os, sys, mimetypes, json
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/hha-shots')
ROOT = os.environ.get('HH_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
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
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
DAY = '2026-12-07'
SEED = """()=>{
  localStorage.setItem('jm-weather.adminmode','1');
  localStorage.setItem('jm-weather.tt.class', JSON.stringify({course:'초등',grade:6,classNo:1}));
  localStorage.setItem('jm-tray.cache', JSON.stringify({'20261207':{ymd:'20261207',rice:'돼지고기김치볶음밥',soup:'계란국',small:['깍두기','감귤']}}));
  localStorage.removeItem('jm.hangul.hooks');
  localStorage.setItem('jm-weather.dayopen', JSON.stringify({v:2,classes:{'초등-6-1':{sets:[
    {id:'sM',name:'아침 열기',slots:['calendar','weather','timetable','daily'],remind:{on:false,time:''},ts:'morning'},
    {id:'sL',name:'급식 전',slots:['tray','brush','timetable'],remind:{on:false,time:''},ts:'lunch'},
    {id:'sC',name:'수업 중',slots:['timetable','study'],remind:{on:false,time:''},ts:'class'},
    {id:'sD',name:'하교',slots:['timetable','daily'],remind:{on:false,time:''},ts:'dismiss'}],current:'sM',def:'sM',tsInit:true}}}));
}"""
SLOT = "document.querySelectorAll('#sfBar .hh-slot, #modalBox .hh-slot').length"
with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in [(1920, 1080), (540, 1200), (844, 390)]:
        tg = '%dx%d' % (W, H)
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, service_workers='block')
        ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto('http://wt.test/weather/index.html?mock=1&date=' + DAY + '&time=08:40'); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(3500)
        check(pg.evaluate("localStorage.getItem('jm.hangul.hooks')") is None, tg + ' 처음엔 저장값 없음(config 기본값)')
        # 저장된 반의 묶음은 그대로(아침 열기 4칸)
        m = pg.evaluate("JSON.parse(localStorage.getItem('jm-weather.dayopen')).classes['초등-6-1'].sets.find(s=>s.ts==='morning').slots")
        check(m == ['calendar', 'weather', 'timetable', 'daily'], tg + ' 저장된 반의 아침 열기 칸 그대로 ' + json.dumps(m))
        # ② 날씨 자세히 창 열기 → 「가+」
        pg.evaluate("JMBoard.act.wx('detail')"); pg.wait_for_timeout(1200)
        n0 = pg.evaluate(SLOT)
        check(n0 == 1, tg + ' 날씨 자세히 「가+」 하나(설정 전) n=%d' % n0)
        # ① 관리 화면 「글자 짝꿍」 탭 (날씨 창은 열어 둔 채로)
        pg.evaluate("NoticeAdmin.open({tab:'hangulhooks'})"); pg.wait_for_timeout(700)
        pg.evaluate("document.querySelector('.adm-tab[data-tab=\"hangulhooks\"]') && document.querySelector('.adm-tab[data-tab=\"hangulhooks\"]').click()"); pg.wait_for_timeout(400)
        tab = pg.evaluate("""()=>{ const t=document.querySelector('.adm-tab[data-tab="hangulhooks"]'); const r=t&&t.getBoundingClientRect(); const p=document.querySelector('.adm-pane[data-pane="hangulhooks"]');
           const sws=[...document.querySelectorAll('.adm-hha .hha-sw:not([data-hh-pkb])')].map(s=>[s.offsetWidth,s.offsetHeight]); const pks=[...document.querySelectorAll('.adm-hha .hha-sw[data-hh-pkb]')].map(s=>[s.offsetWidth,s.offsetHeight,s.dataset.hhPkb]);  // 무대(1920) 기준 CSS 크기 — 작은 화면은 관리 화면 전체가 같은 비율로 줄어요
           return {tab: !!t && r.width>2 && r.height>2, on: t&&t.classList.contains('on'), pane: !!p && !p.hidden, sws, pks, pkv: (document.querySelector('#hhaPkV')||{}).textContent||'', lv: document.querySelectorAll('.adm-hha [data-hh-lv]').length, hint: !!document.querySelector('#hhaHint'), keys:[...document.querySelectorAll('.adm-hha [data-hh-key]')].map(s=>s.dataset.hhKey)} }""")
        check(tab['tab'] and tab['on'] and tab['pane'], tg + ' 「글자 짝꿍」 탭이 보이고 열림')
        check(len(tab['keys']) == 9, tg + ' 위치 스위치 9곳 ' + ','.join(tab['keys']))
        check(all(h >= 56 for (w, h) in tab['sws']) and len(tab['sws']) == 10, tg + ' 토글 10개(전체+9) 모두 56px 이상 ' + json.dumps(tab['sws'][:2]))
        check(len(tab['pks']) == 4 and all(x[1] >= 56 for x in tab['pks']) and tab['pkv'] == '2.5초', tg + ' 글자 보기 힌트: 스위치 4개 56px↑ · 시간 2.5초 ' + json.dumps(tab['pks'], ensure_ascii=False) + ' ' + tab['pkv'])
        check(tab['lv'] == 3 and tab['hint'], tg + ' 기본 수준 3개 · 힌트 시간 밀대')
        pg.screenshot(path=os.path.join(OUT, tg + '-1-tab.png'))
        # 글자 보기 힌트: 스위치·시간 → jm.level.hangul 에 합쳐 저장(다른 칸 그대로)
        pg.evaluate("localStorage.setItem('jm.level.hangul', JSON.stringify({level:2, scope:'all', input:'dial', hintSec:6}))")
        pg.evaluate("document.querySelector('.adm-hha [data-hh-pkb=\"peekFrame\"]').click()"); pg.wait_for_timeout(150)
        pg.evaluate("document.querySelector('.adm-hha [data-hh-pk=\"0.5\"]').click()"); pg.wait_for_timeout(150)
        lr = pg.evaluate("JSON.parse(localStorage.getItem('jm.level.hangul'))")
        check(lr == {'level': 2, 'scope': 'all', 'input': 'dial', 'hintSec': 6, 'peekFrame': False, 'peekSec': 3}, tg + ' 글자 보기 힌트 저장 병합 ' + json.dumps(lr))
        check(pg.evaluate("document.querySelector('.adm-hha [data-hh-pkb=\"peekFrame\"]').getAttribute('aria-checked')") == 'false' and pg.evaluate("document.querySelector('#hhaPkV').textContent") == '3초', tg + ' 스위치·시간 표시 바뀜')
        pg.evaluate("localStorage.removeItem('jm.level.hangul')"); pg.evaluate("NoticeAdmin.open({tab:'hangulhooks'})"); pg.wait_for_timeout(200)
        # 날씨 자세히 끄기 → 즉시 사라짐
        pg.click('.adm-hha [data-hh-key="weather"]'); pg.wait_for_timeout(250)
        st = pg.evaluate("JSON.parse(localStorage.getItem('jm.hangul.hooks'))")
        check(st == {'off': ['weather']}, tg + ' 저장값 {off:[weather]} ' + json.dumps(st))
        check(pg.evaluate(SLOT) == 0, tg + ' 끄자마자 날씨 자세히 「가+」 사라짐(새로고침 없음)')
        check(pg.evaluate("document.querySelector('.adm-hha [data-hh-key=\"weather\"]').getAttribute('aria-checked')") == 'false', tg + ' 스위치 꺼짐 표시')
        pg.screenshot(path=os.path.join(OUT, tg + '-2-weather-off.png'))
        pg.click('.adm-hha [data-hh-key="weather"]'); pg.wait_for_timeout(300)
        check(pg.evaluate(SLOT) == 1, tg + ' 다시 켜면 바로 붙음')
        # 전체 끄기·켜기
        pg.click('#hhaAll'); pg.wait_for_timeout(250)
        check(pg.evaluate(SLOT) == 0 and pg.evaluate("JSON.parse(localStorage.getItem('jm.hangul.hooks')).on") is False, tg + ' 전체 끄면 사라짐 · on:false 저장')
        check(pg.evaluate("[...document.querySelectorAll('.adm-hha [data-hh-key]')].every(s=>s.disabled)"), tg + ' 전체 끄면 위치 스위치 흐림')
        pg.screenshot(path=os.path.join(OUT, tg + '-3-all-off.png'))
        pg.click('#hhaAll'); pg.wait_for_timeout(300)
        check(pg.evaluate(SLOT) == 1, tg + ' 전체 켜면 다시 붙음')
        # 기본 수준 · 힌트
        pg.click('.adm-hha [data-hh-lv="2"]'); pg.click('.adm-hha [data-hh-step="1"]'); pg.wait_for_timeout(150)
        rec = pg.evaluate("JSON.parse(localStorage.getItem('jm.level.hangul')||'{}')")
        check(rec.get('level') == 2 and rec.get('hintSec') == 5, tg + ' 기본 수준·힌트 저장 ' + json.dumps(rec))
        check(pg.evaluate("document.querySelector('.adm-hha [data-hh-lv=\"2\"]').getAttribute('aria-pressed')") == 'true', tg + ' 「보통」 눌림 표시')
        pg.screenshot(path=os.path.join(OUT, tg + '-4-level.png'))
        # 화면 밖으로 안 나가는지(탭 줄·전체 스위치)
        pg.evaluate("document.getElementById('hhaAll').scrollIntoView({block:'nearest'})"); pg.wait_for_timeout(200)   # 설정 칸이 늘어 아래로 내려가 있을 수 있어요(범위·조작) — 세로는 스크롤, 가로 넘침만 봐요
        ob = pg.evaluate("""()=>{ const vw=innerWidth, vh=innerHeight; return [...document.querySelectorAll('.adm-tab[data-tab="hangulhooks"], #hhaAll')].map(e=>{const r=e.getBoundingClientRect(); return r.left>=-1&&r.right<=vw+1&&r.top>=-1&&r.bottom<=vh+1}) }""")
        check(all(ob), tg + ' 탭·전체 스위치가 화면 안 ' + json.dumps(ob))
        # 만들 범위: 기본(jm.level.hangul.scope, input 등 다른 칸 그대로) · 위치별(jm.hangul.hooks.scope) — 2026-12-07
        pg.evaluate("localStorage.setItem('jm.level.hangul', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('jm.level.hangul')||'{}'),{input:'dial'})))")
        pg.click('.adm-hha [data-hh-scd="all"]'); pg.wait_for_timeout(200)
        rec = pg.evaluate("JSON.parse(localStorage.getItem('jm.level.hangul')||'{}')")
        check(rec.get('scope') == 'all' and rec.get('input') == 'dial' and rec.get('level') == 2, tg + ' 기본 만들 범위 저장(다른 칸 그대로) ' + json.dumps(rec))
        pg.select_option('.adm-hha select[data-hh-sc="tray"]', 'chunks'); pg.wait_for_timeout(200)
        hk = pg.evaluate("JSON.parse(localStorage.getItem('jm.hangul.hooks')||'{}')")
        check((hk.get('scope') or {}).get('tray') == 'chunks' and pg.evaluate("JMHangulHooks.scopeFor('tray')") == 'chunks', tg + ' 위치별 범위(급식판 앱 = 덩어리 전부) ' + json.dumps(hk))
        sw = pg.evaluate("(()=>{const e=document.querySelector('.adm-hha select[data-hh-sc=\"tray\"]'), t=e.closest('.hha-row').querySelector('b'); return [e.offsetHeight, t.offsetWidth, t.offsetHeight]})()")   # 무대 축소(transform) 전 CSS 크기
        check(sw[0] >= 48 and sw[1] > sw[2], tg + ' 범위 칸 48px 이상·위치 이름이 눌리지 않음 ' + json.dumps(sw))
        pg.evaluate("document.querySelector('.adm-hha select[data-hh-sc=\"tray\"]').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200)
        pg.screenshot(path=os.path.join(OUT, tg + '-5-scope.png'))
        pg.select_option('.adm-hha select[data-hh-sc="tray"]', ''); pg.wait_for_timeout(200)
        check(pg.evaluate("JMHangulHooks.scopeFor('tray')") is None, tg + ' 「기본 따름」으로 되돌림')
        pg.click('.adm-hha [data-hh-scd="level"]'); pg.wait_for_timeout(100)
        pg.evaluate("NoticeAdmin.close()"); pg.evaluate("JMBoard.closeModal&&JMBoard.closeModal()"); pg.wait_for_timeout(300)
        # ⑤ 하루 열기 편집창 「가+ 글자 칸 넣기」
        if W == 1920:
            pg.evaluate("JMDayOpen.open&&JMDayOpen.open()"); pg.wait_for_timeout(900)
            okOpen = pg.evaluate("window.JMDaySetUI&&JMDaySetUI.open('sM')")
            pg.wait_for_timeout(400)
            if okOpen:
                lbl = pg.evaluate("(document.querySelector('.dse-b.glyph')||{}).textContent||''")
                check('글자 칸 넣기' in lbl and '요일' in lbl, tg + ' 편집창 도우미 단추 「' + lbl + '」')
                pg.click('.dse-b.glyph'); pg.wait_for_timeout(250)
                dr = pg.evaluate("JMDaySetUI.state().draft.slots")
                check(dr == ['calendar', 'hangul-day', 'weather', 'timetable', 'daily'], tg + ' 누르면 달력 뒤 요일 글자 ' + json.dumps(dr))
                check(pg.evaluate("document.querySelector('.dse-b.glyph').disabled"), tg + ' 한 번 넣으면 단추 흐림(중복 방지)')
                pg.screenshot(path=os.path.join(OUT, tg + '-5-dayset-glyph.png'))
                check(pg.evaluate("JSON.parse(localStorage.getItem('jm-weather.dayopen')).classes['초등-6-1'].sets.find(s=>s.ts==='morning').slots.length") == 4, tg + ' 저장 전에는 저장값 그대로')
                pg.click('.dse-b.main'); pg.wait_for_timeout(300)
                sv = pg.evaluate("JSON.parse(localStorage.getItem('jm-weather.dayopen')).classes['초등-6-1'].sets.find(s=>s.ts==='morning').slots")
                check(sv == ['calendar', 'hangul-day', 'weather', 'timetable', 'daily'], tg + ' 저장하면 들어감 ' + json.dumps(sv))
            else:
                check(False, tg + ' 하루 열기 편집창 열기 실패')
        # ④ 급식판 앱 칭찬 화면
        if W == 1920:
            tp = ctx.new_page(); terr = []
            tp.on('pageerror', lambda e: terr.append('PE ' + str(e))); tp.on('console', lambda m: terr.append(m.text) if m.type == 'error' else None)
            tp.goto('http://wt.test/tray/index.html?from=board&mock&date=' + DAY + '&level=1'); tp.wait_for_timeout(2500)
            tp.evaluate("document.getElementById('lvPick').hidden=true; document.getElementById('done').hidden=false"); tp.wait_for_timeout(700)
            n1 = tp.evaluate("document.querySelectorAll('#done .hh-slot').length")
            check(n1 == 1, '급식판 칭찬 화면 「가+」 붙음 n=%d' % n1)
            pg.evaluate("JMHangulHooks.setPrefs({off:['tray']})"); tp.wait_for_timeout(600)  # 다른 창(상황판)에서 바꿈 → storage 이벤트
            check(tp.evaluate("document.querySelectorAll('#done .hh-slot').length") == 0, '상황판에서 tray 끄면 급식판 칭찬 화면 단추 숨김(새로고침 없음)')
            tp.screenshot(path=os.path.join(OUT, 'tray-off.png'))
            pg.evaluate("JMHangulHooks.setPrefs({off:[]})"); tp.wait_for_timeout(600)
            check(tp.evaluate("document.querySelectorAll('#done .hh-slot').length") == 1, '다시 켜면 급식판 칭찬 화면 단추 붙음')
            tp.screenshot(path=os.path.join(OUT, 'tray-on.png'))
            te = real_errs(terr); check(not te, '급식판 콘솔 오류 0 ' + json.dumps(te[:3], ensure_ascii=False))
            tp.close()
        e = real_errs(errs); check(not e, tg + ' 콘솔 오류 0 ' + json.dumps(e[:3], ensure_ascii=False))
        ctx.close()
    b.close()
print('\n실패 %d개' % len(fails) if fails else '\n모두 통과')
sys.exit(1 if fails else 0)
