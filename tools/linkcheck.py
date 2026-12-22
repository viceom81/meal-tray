#!/usr/bin/env python3
"""상황판·시간표·달력·급식 페이지의 내부 링크 점검: 파일 없음(404), 옛 경로, ?v= 캐시 문자열 불일치.
사용: python3 tools/linkcheck.py   (저장소 루트에서)"""
import re, sys, os, glob
from urllib.parse import urlparse, unquote
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pages = ['index.html','weather/index.html','timetable/index.html','calendar/index.html','calendar/print.html','weather/worksheet/worksheet.html','weather/admin/index.html']
js = glob.glob('weather/js/*.js')+glob.glob('weather/admin/js/*.js')+glob.glob('timetable/js/*.js')+glob.glob('calendar/js/*.js')
bad=[]; checked=0; vs={}
pat = re.compile(r'''(?:href|src)\s*=\s*["']([^"'#]+)["']|(?:window\.open|location\.href\s*=|go|import)\(?\s*['"](\.{1,2}/[^'"]+)['"]''')
def chk(src, ref, mod=False):
    global checked
    u=urlparse(ref)
    if u.scheme or ref.startswith(('data:','//','mailto:','javascript:')) or '${' in ref or '" +' in ref or "' +" in ref: return
    path=unquote(u.path)
    if not path or path.endswith('/') and False: return
    base=os.path.dirname(src)
    if not mod and '/js/' in '/'+src and not src.startswith('index'): base=os.path.dirname(base)  # 일반 JS의 주소는 이 JS를 부른 페이지 기준
    full=os.path.normpath(os.path.join(ROOT, base, path))
    checked+=1
    if os.path.isdir(full):
        if not os.path.exists(os.path.join(full,'index.html')) and not any(x in path for x in ('timetable','calendar','weather')): return  # 자료 폴더 주소
        full=os.path.join(full,'index.html')
    if not os.path.exists(full): bad.append((src,ref,'파일 없음'))
    m=re.search(r'v=([\w-]+)',u.query)
    if m: vs.setdefault(os.path.normpath(os.path.join(base,path)),set()).add(m.group(1))
os.chdir(ROOT)
for f in pages+js:
    if not os.path.exists(f): bad.append((f,'','목록의 파일이 없음')); continue
    t=open(f,encoding='utf-8',errors='ignore').read()
    for m in pat.finditer(t):
        r=m.group(1) or m.group(2)
        if r and not r.startswith('{'): chk(f,r, mod=m.group(0).lstrip().startswith('import'))
    for o in re.findall(r'meal-tray/(?:weather|timetable|calendar)?[^"\' ]*',t):
        if 'github.io' not in t: pass
for p,s in vs.items():
    s={x for x in s if not re.fullmatch(r'h[0-9a-f]{8}',x)}   # 내용 지문(weather/index.html 의 ?v=h…)은 판 번호와 같이 있어도 돼요
    if len(s)>1: bad.append((p,sorted(s),'같은 파일에 다른 ?v= 문자열'))
# --- APP_V 형식 점검: 옛 판 상황판의 새 판 감지 정규식은 작은따옴표만 읽어요. 큰따옴표로 바뀌면 자동 갱신이 멈춰요(2026-12-02 사고).
try:
    _h=open('weather/index.html',encoding='utf-8').read()
    if not re.search(r"window\.APP_V\s*=\s*'[0-9]{8}-[0-9]+'",_h): bad.append(('weather/index.html','','APP_V 는 작은따옴표 \'YYYYMMDD-NN\' 형식이어야 해요(옛 판 자동 갱신 호환)'))
    _m=re.search(r"window\.APP_V\s*=\s*'([^']+)'",_h)
    if _m and ('?v='+_m.group(1)) not in _h: bad.append(('weather/index.html',_m.group(1),'APP_V 와 같은 ?v= 가 하나도 없어요(캐시 번호 불일치)'))
except Exception as e: bad.append(('APP_V 점검','',str(e)))
# --- 하단 바 단추 ↔ 핸들러 짝 점검: bar_spec.json 의 모든 단추가 app.js barPress() 안에 처리 코드가 있어야 해요.
# (예전에 popup_calendar 처리가 빠져 「달력」이 '준비 중'만 띄운 적이 있어요)
import json
try:
    spec=json.load(open('weather/bar/bar_spec.json',encoding='utf-8'))
    app=open('weather/js/app.js',encoding='utf-8').read()
    i=app.index('function barPress'); j=app.index('function toggleBar',i)
    body=app[i:j]
    for b in spec.get('buttons',[]):
        a=b.get('action') or {}; ty=a.get('type'); tg=a.get('target')
        if ty=='coming_soon':
            if b.get('status')=='live': bad.append(('bar_spec.json',b['id'],'status 가 live 인데 action 이 coming_soon'))
            continue
        ok = False
        if ty=='popup': ok = bool(tg) and ("'"+tg+"'") in body  # 단추 id 만으로는 인정 안 함(popup 갈래가 먼저 return 해서 뒤쪽 id 처리는 닿지 않아요)
        elif ty=='link': ok = bool(a.get('url')) and "a.type === 'link'" in body
        else: ok = ("a.type === '"+str(ty)+"'") in body
        checked+=1
        if not ok: bad.append(('bar_spec.json',b['id']+' → '+str(ty)+(':'+tg if tg else ''),'barPress() 에 처리 코드가 없음(누르면 「준비 중」이 떠요)'))
except Exception as e:
    bad.append(('tools/linkcheck.py','bar 점검','실패: '+str(e)))
# --- 「상황판 거쳐 오기」 점검(2026-12-03): 급식판·시간표·달력 페이지는 <head> 맨 위 같은 코드로, 상황판을 거치지 않은 주소 접속을 상황판으로 돌려보내요.
# ① 다섯 페이지의 코드가 VIA·HOME 만 빼고 똑같은지 ② 다른 <script> 보다 먼저인지 ③ 상황판에서 그 페이지로 가는 주소에 ?from=board 가 붙었는지.
GATE={'index.html':('meal','weather/'),'tray/index.html':('tray','../weather/'),'timetable/index.html':('timetable','../weather/'),'calendar/index.html':('calendar','../weather/'),'calendar/print.html':('calendar','../weather/')}
_gref=None
for f,(via,home) in GATE.items():
    try:
        t=open(f,encoding='utf-8').read(); checked+=1
        m=re.search(r"<script>/\* 상황판 거쳐 오기.*?\n(\(function\(\)\{.*?\}\)\(\);)\s*</script>",t,re.S)
        if not m: bad.append((f,'','「상황판 거쳐 오기」 코드가 없어요')); continue
        if t.find('<script')!=m.start(): bad.append((f,'','「상황판 거쳐 오기」가 첫 <script> 가 아니에요(앞 스크립트가 먼저 실행돼요)'))
        g=m.group(1); want="var VIA='%s', HOME='%s'"%(via,home)
        if want not in g: bad.append((f,want,'VIA·HOME 값이 달라요'))
        g=re.sub(r"//[^\n]*","",g.replace(want,"var VIA='', HOME=''")); g=re.sub(r"\s+"," ",g).strip()
        if _gref is None: _gref=(f,g)
        elif g!=_gref[1]: bad.append((f,_gref[0],'「상황판 거쳐 오기」 코드가 다른 페이지와 달라요(VIA·HOME 말고는 똑같아야 해요)'))
    except Exception as e: bad.append((f,'거쳐 오기 점검',str(e)))
_navpat=re.compile(r"""['"](\.\./(?:timetable/|calendar/|tray/)?(?:index\.html|print\.html)?(?:\?[^'"]*)?|print\.html\?[^'"]*)['"]""")
for f in glob.glob('weather/js/*.js')+['weather/index.html','calendar/index.html','index.html']:
    t=open(f,encoding='utf-8',errors='ignore').read()
    for m in _navpat.finditer(t):
        u=m.group(1)
        if u in ('../','../timetable/','../calendar/','../tray/') and not re.search(r"(href=|location\.href\s*=|window\.open\(|go\()\s*$",t[max(0,m.start()-30):m.start()]): continue  # 자료 폴더 이름(그림·코드 불러오기)
        if u.startswith('../calendar/js') or u.startswith('../calendar/img'): continue
        checked+=1
        if 'from=board' not in u: bad.append((f,u,'상황판 → 급식판·시간표·달력 주소에 ?from=board 가 없어요(누르면 상황판으로 돌아와요)'))
try:
    for b in json.load(open('weather/bar/bar_spec.json',encoding='utf-8')).get('buttons',[]):
        u=(b.get('action') or {}).get('url') or ''
        if re.match(r"\.\./(timetable/|calendar/|tray/)?(\?|index|print|$)",u):
            checked+=1
            if 'from=board' not in u: bad.append(('bar_spec.json',b['id']+' → '+u,'?from=board 가 없어요'))
except Exception as e: bad.append(('bar_spec.json','from=board 점검',str(e)))
print(f'검사한 링크 {checked}개, 문제 {len(bad)}개')
for b in bad: print(' -',*b)
sys.exit(1 if bad else 0)
