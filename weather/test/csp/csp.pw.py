# 보안 정책(CSP, index.html 맨 위 meta) · 바깥 글 안전 화면 시험(playwright): python3 weather/test/csp/csp.pw.py [출력폴더] [baebong] [--taint]
# 바깥 주소를 모두 가짜로 대답하게 하고 창·활동을 하나씩 열어, 정책이 막은 것(콘솔 「Refused to」·securitypolicyviolation)이 0건인지 봐요. 진짜 서버에는 아무것도 보내지 않아요.
# --taint: 나이스·건의 글·공지·갤러리·별명 같은 바깥 글에 따옴표와 꺾쇠를 섞어, 화면에 표시(zqz)가 요소·속성으로 새는지 봐요(0건이어야 해요).
import os, sys, re, json, mimetypes, datetime
from urllib.parse import urlparse, parse_qs, unquote
from playwright.sync_api import sync_playwright
A = [a for a in sys.argv[1:] if not a.startswith('--')]; TAINT = '--taint' in sys.argv
OUT = A[0] if A else '/tmp/csp-test'; SCHOOL = A[1] if len(A) > 1 else ''
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')); os.makedirs(OUT, exist_ok=True)
H = 'http://wt.test'; CORS = {'access-control-allow-origin': '*'}
D0 = datetime.date(2026, 12, 22)
def day(n): return (D0 + datetime.timedelta(days=n)).strftime('%Y%m%d')
def serve(r):
    u = unquote(r.request.url.split('?')[0].replace(H, '')); u += 'index.html' if u.endswith('/') else ''
    if not os.path.isfile(ROOT + u): r.fulfill(status=404, body='nf'); return
    r.fulfill(status=200, body=open(ROOT + u, 'rb').read(), content_type=mimetypes.guess_type(u)[0] or 'application/octet-stream')
seen = {}
def neis(url, q):
    svc = urlparse(url).path.split('/')[-1]; f = q.get('AA_FROM_YMD', q.get('TI_FROM_YMD', q.get('MLSV_FROM_YMD', [day(0)])))[0]; t = q.get('AA_TO_YMD', q.get('TI_TO_YMD', q.get('MLSV_TO_YMD', [f])))[0]
    days = [day(i) for i in range(-10, 40) if f <= day(i) <= t]
    if svc == 'SchoolSchedule': rows = [{'AA_YMD': d, 'EVENT_NM': n, 'SBTR_DD_SC_NM': '해당없음'} for d, n in ((day(0), '학생자치회'), (day(1), '현장체험학습'), (day(3), '성탄절')) if d in days]
    elif svc == 'mealServiceDietInfo': rows = [{'MLSV_YMD': d, 'DDISH_NM': '쌀밥<br/>미역국 (5.6)<br/>불고기 (10)<br/>배추김치 (9)<br/>우유 (2)', 'CAL_INFO': '600 Kcal', 'MMEAL_SC_NM': '중식'} for d in days]
    elif 'imetable' in svc: rows = [{'ALL_TI_YMD': d, 'PERIO': str(p), 'ITRT_CNTNT': s, 'CLASS_NM': '1', 'GRADE': '3', 'CLRM_NM': '1'} for d in days for p, s in enumerate(['국어', '수학', '체육', '음악', '미술'], 1)]
    elif svc == 'classInfo': rows = [{'GRADE': '3', 'CLASS_NM': str(i), 'AY': '2026', 'SCHUL_CRSE_SC_NM': '초등학교'} for i in (1, 2)]
    else: rows = []
    if not rows: return {'RESULT': {'CODE': 'INFO-200', 'MESSAGE': '없음'}}
    return {svc: [{'head': [{'list_total_count': len(rows)}, {'RESULT': {'CODE': 'INFO-000'}}]}, {'row': rows}]}
def gas(q, body):
    a = (body or {}).get('action') or q.get('action', [''])[0]
    if a in ('visitGet', 'visitAdd', 'visit'): return {'ok': True, 'v': 1, 'today': 3, 'total': 1234}
    if a == 'evtGet': return {'ok': True, 'items': [{'id': 'e1', 'date': day(0), 'title': '학생자치회 포스터', 'type': '포스터', 'link': 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view', 'from': day(-3), 'to': day(5), 'aud': 'student', 'ref': '학생자치회'},
        {'id': 'e2', 'date': day(0), 'title': '안내 영상', 'type': '영상', 'link': 'https://youtu.be/i6eSBXc1Pq0', 'from': day(-3), 'to': day(5), 'aud': 'student', 'ref': '현장체험학습'}]}
    if not a or a == 'list': return {'ok': True, 'items': [{'start': day(0), 'end': day(1), 'title': '체육 수업', 'text': '체육 수업이 있어요', 'teacherText': '강당', 'place': '강당'}]}
    return {'ok': True, 'items': [], 'msgs': [], 'rev': '1'}
def meteo(url):
    t = [(datetime.datetime(2026, 12, 21) + datetime.timedelta(hours=h)).strftime('%Y-%m-%dT%H:00') for h in range(24 * 9)]; ds = sorted({x[:10] for x in t}); q = parse_qs(urlparse(url).query)
    ks = [k for v in q.get('hourly', []) for k in v.split(',')]; cs = [k for v in q.get('current', []) for k in v.split(',')]; dk = [k for v in q.get('daily', []) for k in v.split(',')]
    val = lambda k: 3 if k == 'weather_code' else 1 if k == 'is_day' else 20000 if k == 'visibility' else 20
    return {'utc_offset_seconds': 32400, 'hourly': dict({'time': t}, **{k: [val(k)] * len(t) for k in ks}), 'current': dict({'time': '2026-12-22T10:00'}, **{k: val(k) for k in cs}),
            'daily': dict({'time': ds}, **{k: ([d + 'T07:40' for d in ds] if k in ('sunrise', 'sunset') else [5] * len(ds)) for k in dk})}
PX = bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8ffff3f0005fe02fea7359f810000000049454e44ae426082')
YT = "window.YT={PlayerState:{ENDED:0,PLAYING:1},Player:function(id,o){var e=typeof id==='string'?document.getElementById(id):id;var f=document.createElement('iframe');f.src='https://www.youtube-nocookie.com/embed/'+((o||{}).videoId||'x');if(e)e.replaceWith(f);this.getIframe=function(){return f};this.playVideo=this.pauseVideo=this.destroy=this.setVolume=this.unMute=this.mute=this.stopVideo=function(){};this.getCurrentTime=this.getDuration=this.getPlayerState=function(){return 1};var s=this;setTimeout(function(){o&&o.events&&o.events.onReady&&o.events.onReady({target:s})},50)}};var s=document.createElement('script');s.src='https://www.youtube.com/s/player/abc/www-widgetapi.js';document.head.appendChild(s);setTimeout(function(){window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady()},30);"
def outside(r):
    url = r.request.url; p = urlparse(url); q = parse_qs(p.query); h = p.hostname or ''; seen[h] = seen.get(h, 0) + 1
    def j(o): r.fulfill(status=200, content_type='application/json', headers=CORS, body=json.dumps(o, ensure_ascii=False))
    if 'open-meteo' in h: j(meteo(url))
    elif 'neis' in h: j(neis(url, q))
    elif h in ('script.google.com', 'script.googleusercontent.com'):
        try: b = json.loads(r.request.post_data or 'null')
        except Exception: b = None
        o = gas(q, b)
        if 'callback' in q: r.fulfill(status=200, content_type='application/javascript', body='%s(%s)' % (q['callback'][0], json.dumps(o)))
        elif JSONP[0]: r.abort()     # fetch 가 막힌 학교망 흉내 → JSONP 길
        else: j(o)
    elif url.startswith('https://www.youtube.com/iframe_api'): r.fulfill(status=200, content_type='application/javascript', body=YT)
    elif url.startswith('https://www.youtube.com/s/'): r.fulfill(status=200, content_type='application/javascript', body='window.__widget=1')
    elif r.request.resource_type == 'document': r.fulfill(status=200, content_type='text/html', body='<title>ok</title><script>1</script><p>ok</p>')
    elif r.request.resource_type == 'image': r.fulfill(status=200, content_type='image/png', headers=CORS, body=PX)
    elif h == 'viceom81.github.io': r.fulfill(status=404, headers=CORS, body='nf')
    else: r.abort()
JSONP = [False]; fails = []; n = [0]
def ok(c, m):
    n[0] += 1; print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
WATCH = "addEventListener('securitypolicyviolation',e=>{(window.__cv=window.__cv||[]).push(e.violatedDirective+' '+e.blockedURI+' '+(e.sourceFile||'').split('/').pop()+':'+e.lineNumber)});window.print=function(){};"
P = "\"' zqz='<i zqz>"
TAINTJS = r'''(()=>{ const P=%s; const K=/^(title|text|name|desc|EVENT_NM|ITRT_CNTNT|DDISH_NM|CLRM_NM|SBTR_DD_SC_NM|nickname|nick|student|teacher|teacherText|studentText|place|dept|body|by|author|sources|how|howto|message|ref|cls|videoTitle|reason|note|lines|label|channel|memo|who|subject|subjects|tags|n|ua|page|kind|ver)$/;
  const map=(o,k,d)=>{ if(d>9) return o; if(typeof o==='string') return K.test(k||'')&&!/^[\d.:T-]*$/.test(o)&&o.indexOf('zqz')<0&&!/^(https?:|img\/|student$|teacher$|both$|class$|app$|link$|user$)/.test(o)&&/[가-힣]/.test(o)?o.slice(0,14)+P:o; if(Array.isArray(o)) return o.map(x=>map(x,k,d+1)); if(o&&typeof o==='object'&&(o.constructor===Object||!o.constructor)){ for(const q in o) try{o[q]=map(o[q],q,d+1)}catch(e){} } return o; };
  const J=Response.prototype.json; Response.prototype.json=function(){ const u=this.url; return J.call(this).then(o=>/^http:\/\/wt\.test/.test(u)&&!/schedule|programs|index|gallery/.test(u)?o:map(o,'',0)); };
  ['JMGalleryMock','JMGalleryAdminMock','JMMsgMock','JMClassStatsMock'].forEach(N=>{ let v; Object.defineProperty(window,N,{configurable:true,get(){return v},set(x){ v=x; for(const f in x) if(typeof x[f]==='function'){ const g=x[f]; x[f]=function(){ const r=g.apply(this,arguments); return r&&r.then?r.then(o=>map(o,'',0)):map(r,'',0); }; } }}); });
  window.__zq=[]; const chk=r=>{ if(!r.querySelectorAll) return; [r,...r.querySelectorAll('[zqz]')].forEach(e=>{ if(e.hasAttribute&&e.hasAttribute('zqz')){ let q=e,a=[]; while(q&&q!==document.body&&a.length<6){a.push(q.tagName.toLowerCase()+(q.id?'#'+q.id:'')+(typeof q.className==='string'&&q.className?'.'+q.className.split(' ')[0]:'')); q=q.parentElement} window.__zq.push(a.join(' < ')); } }); };
  new MutationObserver(ms=>ms.forEach(m=>{m.addedNodes.forEach(chk); if(m.type==='attributes') chk(m.target)})).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['zqz']}); })();''' % json.dumps(P)
STEPS = [("하단 바 " + i, "document.querySelector('.bar-btn[data-id=%s]').click()" % i) for i in ('btn_weather', 'btn_outfit', 'btn_dust', 'btn_meal', 'btn_timetable', 'btn_calendar', 'btn_daily', 'btn_dayopen', 'btn_worksheet', 'btn_gallery', 'btn_stats', 'btn_install', 'btn_credits')] + [
    ("아래 메뉴 " + i, "document.querySelector('#dock [data-dk=%s]').click()" % i) for i in ('btn_weather', 'btn_meal', 'btn_timetable', 'btn_calendar')] + [
    ('설정', "document.getElementById('spk').click()"), ('의견 보내기', "document.querySelector('[data-jm-feedback]').click()"), ('설정 옮기기', "JMSettingsTransfer&&JMSettingsTransfer.open&&JMSettingsTransfer.open()"),
    ('메시지함', "document.querySelector('.sg-box-btn').click()"), ('관리 로그인', "JMBoard.feature&&JMBoard.feature('admin');var a=document.querySelector('[data-id=btn_admin],#admOpen,.adm-open');a&&a.click()"),
    ('패들렛', "document.querySelector('.sg-box-btn').click();setTimeout(()=>{var b=[...document.querySelectorAll('.sg-ov button, .sg-ov [data-act]')].find(x=>/패들렛/.test(x.textContent));b&&b.click()},900)"),
    ('미세먼지 영상', "document.querySelector('.bar-btn[data-id=btn_dust]').click();setTimeout(()=>{var c=document.querySelector('.dvid-card');c&&c.click()},1500)"),
    ('동요 전체 화면', "JMSong.setPrefs({url:'https://www.youtube.com/watch?v=i6eSBXc1Pq0'});JMSong.testPlay()"), ('점심 영상', "JMLunch.testPlay(0)"),
    ('행사 자료', "var b=document.querySelector('.calm-evt,.jc-evmedia');b?b.click():EvtMedia.load().then(()=>EvtMedia.open(EvtMedia.visible('20261222'),0))"),
    ('크리스마스 놀이터', "JMXmasPlay.open()"), ('PBS 게시판', "JMPbs.open()"), ('묶음 시간표', "JMBundle.open('time')"), ('묶음 날짜', "JMBundle.open('date')"), ('급식판 차리기', "JMTray.open()"),
    ('에이랩 실행', "JMGallery.open();setTimeout(()=>{var c=document.querySelector('.gl-card');c&&c.click();setTimeout(()=>{var r=document.querySelector('[data-act=run]');r&&r.click()},700)},1300)"),
    ('에이랩 올리기', "JMGallery.open('upload')"), ('학습지 PDF 내려받기', "DustWorksheet.download({}).catch(e=>console.warn(e))"), ('학습지 인쇄', "DustWorksheet.print({}).catch(e=>console.warn(e))"),
    ('읽어 주기', "JMVoice&&JMVoice.speak?JMVoice.speak('안녕하세요'):JMBoard.speak('안녕하세요')")]
CLOSE = "(()=>{for(var i=0;i<5;i++){var t=window.JMBack&&JMBack.top();if(t)JMBack.close()} document.querySelectorAll('.lk-x,.wa-x,.fsu-x,.da-pick [data-a=close],.hf-x,.jfb-x,.dse-x,.gm-x,.jst-x').forEach(b=>{try{b.click()}catch(e){}}); var s=document.getElementById('sndMenu'); if(s&&!s.hidden)document.getElementById('sndClose').click()})()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block', accept_downloads=True, locale='ko-KR', timezone_id='Asia/Seoul')
    ctx.route(lambda u: not u.startswith(H), outside); ctx.route(H + '/**', serve)
    ctx.add_init_script(WATCH + (TAINTJS if TAINT else '')); cons = []; errs = []; pops = []; dls = []; where = ['처음']
    BAD = re.compile(r'Refused to|Content Security Policy|violates the following')
    MOCKTRY = re.compile(r'example\.com|sandboxed frame|frame with URL .about:srcdoc')   # 위와 같은 일부러 새 보는 시험
    def hook(pg):
        pg.on('console', lambda m: cons.append(where[0] + ': ' + m.text[:260]) if BAD.search(m.text) and not MOCKTRY.search(m.text) else (errs.append(where[0] + ': ' + m.text[:200]) if m.type == 'error' and not MOCKTRY.search(m.text) and 'Failed to load resource' not in m.text and 'net::' not in m.text else None))
        pg.on('pageerror', lambda e: errs.append(where[0] + ': ' + str(e)[:200])); pg.on('download', lambda d: dls.append(d.suggested_filename)); pg.on('dialog', lambda d: d.dismiss())
    ctx.on('page', lambda x: pops.append(x))
    q = 'date=2026-12-22&time=10:10&fresh=1&mockgallery=1&mockmsg=1&mockstats=1&nudge=0' + ('&school=' + SCHOOL if SCHOOL else '')
    pg = ctx.new_page(); hook(pg)
    def viol(): 
        o = []
        for f in pg.frames:
            try: o += f.evaluate('(()=>{var v=window.__cv||[];window.__cv=[];return v})()')
            except Exception: pass
        return [x for x in o if 'https://example.com/' not in x]   # 에이랩 심사 시험 자료(gallery-admin-mock.js)가 일부러 새 보려는 주소: 격리 창이 막는 것이 맞아요
    def leaks():
        if not TAINT: return []
        o = []
        for f in pg.frames:   # 급식·학습지처럼 안 창으로 뜨는 화면까지
            try: r = f.evaluate('(()=>{var v=window.__zq||[];window.__zq=[];var t=(document.body.textContent.match(/ zqz=/g)||[]).length;return [[...new Set(v)],t]})()'); o += r[0]; shown[where[0]] = shown.get(where[0], 0) + r[1]
            except Exception: pass
        return o
    shown = {}; allv = []; zq = {}; closed = []
    def visit(label, js, wait=2300):
        where[0] = label
        try: r = pg.evaluate("(()=>{try{" + js + ";return ''}catch(e){return String(e)}})()")
        except Exception as e: r = str(e)[:80]
        pg.wait_for_timeout(wait)
        v = viol(); allv.extend(label + ': ' + x for x in v)
        for z in leaks(): zq.setdefault(z, label)
        nm = re.sub(r'[^\w가-힣]+', '_', label)
        if os.environ.get('SHOTS'): pg.screenshot(path='%s/%s%s.png' % (OUT, nm, '_' + SCHOOL if SCHOOL else ''))
        opened = pg.evaluate("!!(window.JMBack&&JMBack.top())||!!document.querySelector('.lk-root,.wa-root,.da-pick,.hf-root,.jfb-ov,.fsu-wrap')||!document.getElementById('sndMenu').hidden")
        if not opened and not re.search('읽어|학습지|sheets|패들렛|dustws', label): closed.append(label)
        print('  · %-22s %s%s%s' % (label, '열림' if opened else '-', ' [' + r + ']' if r else '', ' 막힘 %d' % len(v) if v else ''))
        try: pg.evaluate(CLOSE)
        except Exception: pass
        pg.wait_for_timeout(350)
        for x in pops[1:]:
            try: x.wait_for_timeout(700); x.close()
            except Exception: pass
        del pops[1:]
    def boot(extra=''):
        pg.goto(H + '/weather/index.html?' + q + extra); pg.wait_for_selector('#barBtns .bar-btn', state='attached', timeout=20000); pg.wait_for_timeout(6500)
    boot()
    if TAINT: pg.evaluate("(P)=>{const k='jm-weather.mockmsg.db',d=JSON.parse(localStorage.getItem(k)||'{}');d.users=d.users||{};d.users.u1={id:'u1',name:'햇살'+P,kind:'class',t:Date.now()};d.msgs=(d.msgs||[]).concat([{id:'m1',u:'u1',uid:'u1',dir:'in',t:Date.now(),text:'건의해요'+P},{id:'m2',u:'*',uid:'*',bc:1,dir:'out',t:Date.now(),text:'공지해요'+P}]);localStorage.setItem(k,JSON.stringify(d))}", P)
    if True:   # 반·별명을 넣고 다시 열어요
        pg.evaluate("(n)=>import('./js/timetable-core.js').then(T=>T.saveClass({course:'초등',grade:3,classNo:1,nickname:n})).catch(e=>console.error('반 저장 실패 '+e))", '별' + ("\"'><i zqz>" if TAINT else '님'))
        pg.wait_for_timeout(500); boot()
    allv += viol()
    for i, (name, js) in enumerate(STEPS):
        if i and i % 14 == 0: where[0] = '다시 열기'; boot()   # 메모리를 덜 쓰게 중간에 새로 열어요
        visit(name, js)
    boot()
    for a in pg.evaluate("JMActivities.list().map(x=>x.id)"): visit('활동 ' + a, "JMActivities.open('%s')" % a)
    where[0] = '관리'; boot('&mockgalleryadmin=1'); pg.evaluate("window.JMGalleryAdmin&&JMGalleryAdmin.close&&JMGalleryAdmin.close()")
    # 관리 화면: 로그인 칸, 그리고(이 시험 브라우저에만) 관리자 모드로 탭을 하나씩
    visit('관리 로그인 칸', "document.querySelector('.bar-btn[data-id=btn_admin]').click()")
    pg.evaluate("window.JMAdminMode&&JMAdminMode.set(true,'pin')"); pg.wait_for_timeout(500)
    tabs = "[...document.querySelectorAll('#adm [data-tab], #adm .adm-tabs button')]"
    pg.evaluate("document.querySelector('.bar-btn[data-id=btn_admin]').click()"); pg.wait_for_timeout(2500)
    for i in range(pg.evaluate(tabs + ".length")):
        nm = pg.evaluate(tabs + "[%d].textContent.trim().slice(0,14)" % i); visit('관리 탭 ' + nm, "if(document.getElementById('adm').hidden)document.querySelector('.bar-btn[data-id=btn_admin]').click();" + tabs + "[%d].click()" % i, 1300)
    for lab, js in (('메시지함(관리)', "document.querySelector('.sg-box-btn').click()"), ('에이랩 심사', "JMGalleryAdmin.open&&JMGalleryAdmin.open()"), ('에이랩 관리', "JMGalleryAdmin.openManage()"), ('개발자 노트', "JMDevNote.open()"), ('통계 반별', "JMStats.open()")): visit(lab, js, 2500)
    # 에이랩 격리 창에서 올린 프로그램(인라인 스크립트·onclick·data: 그림·blob:)이 그대로 도는지
    where[0] = '에이랩 격리 창'
    r = pg.evaluate("""()=>new Promise(ok=>{ const h='<!doctype html><body><button onclick="window.k=1" id=b>x</button><canvas id=c></canvas><img id=i src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA="><script>b.click();c.toBlob(function(x){var m=new Image();m.onload=function(){parent.postMessage({t:"iso",k:window.k,img:i.naturalWidth,blob:1},"*")};m.src=URL.createObjectURL(x)});<\\/script>';
      addEventListener('message',e=>{ if(e.data&&e.data.t==='iso') ok(e.data) }); const f=JMGalleryCore.makeFrame(h,'시험'); document.body.appendChild(f); setTimeout(()=>ok(null),4000) })""")
    ok(bool(r) and r['k'] == 1 and r['img'] == 1 and r['blob'] == 1, '에이랩 격리 창: 인라인 스크립트·onclick·data:·blob: 그림이 그대로 돎 %s' % r)
    allv += viol()
    # 바깥 주소 하나씩: 연결·코드가 되는지, 모르는 주소는 막히는지
    where[0] = '주소 확인'
    F = "(u)=>fetch(u,{mode:'no-cors'}).then(()=>true,()=>false)"
    for u in ('https://api.open-meteo.com/v1/forecast?a=1', 'https://air-quality-api.open-meteo.com/v1/air-quality?a=1', 'https://open.neis.go.kr/hub/SchoolSchedule?a=1', 'https://script.google.com/macros/s/AK/exec?action=visitGet', 'https://script.googleusercontent.com/macros/echo?a=1', 'https://viceom81.github.io/jm-gallery/index.json'):
        ok(pg.evaluate(F, u), '연결됨: ' + u.split('?')[0])
    ok(pg.evaluate("()=>navigator.sendBeacon('https://script.google.com/macros/s/AK/exec','x')"), '닫을 때 보내기(sendBeacon) 됨')
    S = "(u)=>new Promise(ok=>{const s=document.createElement('script');s.src=u;s.onload=()=>ok(true);s.onerror=()=>ok(false);document.head.appendChild(s)})"
    for u in ('https://script.google.com/macros/s/AK/exec?callback=String', 'https://script.googleusercontent.com/macros/echo?callback=String', 'https://www.youtube.com/iframe_api', 'https://www.youtube.com/s/player/x.js', H + '/weather/js/util.js?late=1'):
        ok(pg.evaluate(S, u), '코드 불러옴: ' + u.split('?')[0])
    allv += viol()
    ok(not allv, '정책이 막은 것 0건' + (' — ' + ' | '.join(sorted(set(allv))[:8]) if allv else '')); ok(not cons, '콘솔 「Refused to」 0건' + (' — ' + ' | '.join(cons[:5]) if cons else ''))
    ok(dls and any(d.endswith('.pdf') for d in dls), 'PDF 내려받기 됨 %s' % dls[:4])
    print('  (창으로 안 잡힌 것: %s)' % ', '.join(closed))
    if TAINT:
        print('  (따옴표·꺾쇠가 글자 그대로 보인 곳: %s)' % ', '.join('%s %d' % x for x in shown.items() if x[1])); ok(sum(1 for v in shown.values() if v) > 5, '섞은 글이 실제로 여러 화면에 닿음')
        ok(not zq, '바깥 글이 요소·속성으로 새는 곳 0건' + ''.join('\n      %s  (%s)' % (k, v) for k, v in zq.items()))
    ok(not errs, '콘솔·화면 오류 0건' + (' — ' + ' | '.join(errs[:6]) if errs else ''))
    where[0] = '막혀야 함'
    ok(not pg.evaluate(F, 'https://evil.example/x') and not pg.evaluate(S, 'https://evil.example/x.js'), '모르는 주소는 연결·코드 모두 막힘'); ok(any('evil.example' in x for x in viol()), '막혔다는 신호가 잡힘(시험이 진짜로 보고 있음)')
    # fetch 가 막힌 학교망: JSONP 로 방문자 수·안내
    JSONP[0] = True; cons.clear(); where[0] = 'JSONP'; pg.evaluate("localStorage.removeItem('jm-weather.vis.lastAt')"); boot(); v = viol(); ok(not v and not cons, 'fetch 가 막혀 JSONP 로 받을 때도 막힘 0건 %s' % v[:2])
    pg.screenshot(path='%s/main%s.png' % (OUT, '_' + SCHOOL if SCHOOL else '')); b.close()
print('바깥 요청:', seen); print('%d개 가운데 %d개 통과' % (n[0], n[0] - len(fails))); print('ALL OK' if not fails else 'FAILED: %d' % len(fails)); sys.exit(1 if fails else 0)
