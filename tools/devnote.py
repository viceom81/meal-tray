#!/usr/bin/env python3
"""업데이트 노트(개발자 노트) 초안 만들기 — 비서(Claude)가 업데이트마다 쓰는 도구.
초안은 weather/devnotes/pending/<id>.json + 그림 weather/devnotes/img/ 에 만들어져요. 선생님이 상황판 승인 팝업에서 「보내기」를 누르기 전에는 아무에게도 안 보여요.
규칙·절차: weather/devnotes/README.md

사용(저장소 루트에서):
  python3 tools/devnote.py new --id 20261203-admin-mode --title "관리자 모드가 생겼어요" \\
      --line "선생님 기기에서 한 번 켜 두면 …" --line "반 깃발에 이름이 …" --line "…" \\
      --image /tmp/shot1.png                                          # 그림은 1~2장, 가로 960px 이하·200KB 안팎 JPEG 로 줄여 저장
  python3 tools/devnote.py check              # 모든 초안이 규칙에 맞는지 점검(푸시 전 꼭)
  python3 tools/devnote.py index              # pending/index.json 다시 만들기(new/drop 이 자동으로 해요)
  python3 tools/devnote.py drop 20261203-admin-mode   # 보내지 않을 초안과 그 그림 지우기
  python3 tools/devnote.py drop 20261203-admin-mode --keep-images   # 이미 보낸 초안 파일만 정리(그림은 보낸 노트가 계속 써요)
옵션: --date YYYY-MM-DD(기본 오늘, 한국 시간) · --ver YYYYMMDD-NN(기본 weather/index.html 의 APP_V) · --force(같은 id 덮어쓰기)
"""
import argparse, io, json, os, re, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEV = os.path.join(ROOT, 'weather', 'devnotes')
PEND = os.path.join(DEV, 'pending')
IMG = os.path.join(DEV, 'img')
ID_RE = re.compile(r'^[A-Za-z0-9][A-Za-z0-9_-]{2,48}$')
IMG_RE = re.compile(r'^devnotes/img/[A-Za-z0-9][A-Za-z0-9._-]{0,60}\.(jpg|jpeg|png|webp)$')
MAX_TITLE, MAX_LINE, SOFT_LINE, MIN_LINES, MAX_LINES, MAX_IMG = 40, 120, 60, 3, 6, 2
MAX_W, TARGET_KB, HARD_KB = 960, 200, 320


def die(msg):
    print('오류:', msg, file=sys.stderr)
    sys.exit(1)


def today():
    return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime('%Y-%m-%d')


def app_v():
    try:
        h = open(os.path.join(ROOT, 'weather', 'index.html'), encoding='utf-8').read()
        return re.search(r"window\.APP_V\s*=\s*'([^']+)'", h).group(1)
    except Exception:
        return ''


def shrink(src, dst):
    """그림을 가로 960px 이하로 줄이고 JPEG 200KB 안팎으로 저장."""
    from PIL import Image
    im = Image.open(src)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        bg = Image.new('RGB', im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[-1])
        im = bg
    else:
        im = im.convert('RGB')
    if im.width > MAX_W:
        im = im.resize((MAX_W, round(im.height * MAX_W / im.width)), Image.LANCZOS)
    q = 88
    while True:
        buf = io.BytesIO()
        im.save(buf, 'JPEG', quality=q, optimize=True, progressive=True)
        if buf.tell() <= TARGET_KB * 1024 or q <= 45:
            break
        q -= 6
    if buf.tell() > HARD_KB * 1024 and im.width > 720:  # 그래도 크면 한 번 더 줄여요
        im = im.resize((720, round(im.height * 720 / im.width)), Image.LANCZOS)
        buf = io.BytesIO(); im.save(buf, 'JPEG', quality=70, optimize=True, progressive=True)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    open(dst, 'wb').write(buf.getvalue())
    return buf.tell(), im.size


def write_index():
    os.makedirs(PEND, exist_ok=True)
    ids = sorted(f[:-5] for f in os.listdir(PEND) if f.endswith('.json') and f != 'index.json' and ID_RE.match(f[:-5]))
    with open(os.path.join(PEND, 'index.json'), 'w', encoding='utf-8') as f:
        json.dump({'ids': ids}, f, ensure_ascii=False, indent=1); f.write('\n')
    return ids


def problems(path):
    out = []
    try:
        j = json.load(open(path, encoding='utf-8'))
    except Exception as e:
        return ['JSON 을 읽지 못함: %s' % e]
    i = os.path.basename(path)[:-5]
    if j.get('id') != i: out.append('id(%r)가 파일 이름(%s)과 달라요' % (j.get('id'), i))
    if not ID_RE.match(str(j.get('id', ''))): out.append('id 모양이 맞지 않아요')
    if not re.match(r'^\d{4}-\d{2}-\d{2}$', str(j.get('date', ''))): out.append('date 는 YYYY-MM-DD')
    t = str(j.get('title', ''))
    if not t.strip(): out.append('제목이 비었어요')
    if len(t) > MAX_TITLE: out.append('제목이 %d자 넘어요' % MAX_TITLE)
    ls = j.get('lines') or []
    if not (MIN_LINES <= len(ls) <= MAX_LINES): out.append('본문은 %d~%d줄(지금 %d줄)' % (MIN_LINES, MAX_LINES, len(ls)))
    for n, l in enumerate(ls, 1):
        if len(str(l)) > MAX_LINE: out.append('%d번째 줄이 %d자 넘어요(서버가 거절해요)' % (n, MAX_LINE))
        elif len(str(l)) > SOFT_LINE: out.append('(권장) %d번째 줄이 %d자보다 길어요 — 쉬운 말 짧은 문장으로' % (n, SOFT_LINE))
    ims = j.get('images') or []
    if not (1 <= len(ims) <= MAX_IMG): out.append('그림은 1~%d장(지금 %d장)' % (MAX_IMG, len(ims)))
    for u in ims:
        if not IMG_RE.match(str(u)): out.append('그림 경로 모양이 맞지 않아요: %s' % u); continue
        p = os.path.join(ROOT, 'weather', u)
        if not os.path.exists(p): out.append('그림 파일이 없어요: %s' % u); continue
        kb = os.path.getsize(p) / 1024
        if kb > HARD_KB: out.append('그림이 너무 커요(%dKB): %s' % (kb, u))
        try:
            from PIL import Image
            w = Image.open(p).width
            if w > MAX_W: out.append('그림 가로가 %dpx 넘어요: %s' % (MAX_W, u))
        except Exception: pass
    if not re.match(r'^\d{8}-\d{1,4}$', str(j.get('ver', ''))): out.append('(권장) ver 는 APP_V 모양 YYYYMMDD-NN')
    return out


def cmd_new(a):
    if not ID_RE.match(a.id): die('id 는 영문·숫자·-·_ 3~49자(예: 20261203-admin-mode)')
    if not a.title.strip() or len(a.title) > MAX_TITLE: die('제목은 1~%d자' % MAX_TITLE)
    lines = [l.strip() for l in (a.line or []) if l.strip()]
    if not (MIN_LINES <= len(lines) <= MAX_LINES): die('--line 은 %d~%d개(지금 %d개)' % (MIN_LINES, MAX_LINES, len(lines)))
    srcs = a.image or []
    if not (1 <= len(srcs) <= MAX_IMG): die('--image 는 1~%d장' % MAX_IMG)
    dst_json = os.path.join(PEND, a.id + '.json')
    if os.path.exists(dst_json) and not a.force: die('이미 있는 초안이에요(%s). 덮어쓰려면 --force' % a.id)
    paths = []
    for n, s in enumerate(srcs, 1):
        if not os.path.exists(s): die('그림 파일이 없어요: %s' % s)
        name = '%s-%d.jpg' % (a.id, n)
        size, wh = shrink(s, os.path.join(IMG, name))
        print('그림 %s  %dx%d  %dKB' % (name, wh[0], wh[1], size // 1024))
        paths.append('devnotes/img/' + name)
    note = {'id': a.id, 'date': a.date or today(), 'title': a.title.strip(), 'lines': lines, 'images': paths, 'ver': a.ver or app_v()}
    os.makedirs(PEND, exist_ok=True)
    with open(dst_json, 'w', encoding='utf-8') as f:
        json.dump(note, f, ensure_ascii=False, indent=1); f.write('\n')
    write_index()
    bad = problems(dst_json)
    print('만들었어요:', os.path.relpath(dst_json, ROOT))
    for b in bad: print(' -', b)


def cmd_check(a):
    ids = write_index() if a.fix else sorted(f[:-5] for f in os.listdir(PEND) if f.endswith('.json') and f != 'index.json') if os.path.isdir(PEND) else []
    bad = 0
    idx = os.path.join(PEND, 'index.json')
    listed = json.load(open(idx, encoding='utf-8')).get('ids', []) if os.path.exists(idx) else []
    if sorted(listed) != ids: print(' - index.json 이 파일 목록과 달라요(python3 tools/devnote.py index)'); bad += 1
    for i in ids:
        for p in problems(os.path.join(PEND, i + '.json')):
            if not p.startswith('(권장)'): bad += 1
            print(' -', i, p)
    print('초안 %d건, 문제 %d개' % (len(ids), bad))
    sys.exit(1 if bad else 0)


def cmd_drop(a):
    p = os.path.join(PEND, a.id + '.json')
    if not os.path.exists(p): die('그런 초안이 없어요: ' + a.id)
    j = json.load(open(p, encoding='utf-8'))
    os.remove(p)
    for u in ([] if a.keep_images else j.get('images', [])):
        f = os.path.join(ROOT, 'weather', u)
        if IMG_RE.match(u) and os.path.exists(f) and u.startswith('devnotes/img/' + a.id + '-'): os.remove(f)
    write_index(); print('지웠어요:', a.id)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest='cmd', required=True)
    n = sp.add_parser('new'); n.add_argument('--id', required=True); n.add_argument('--title', required=True)
    n.add_argument('--line', action='append'); n.add_argument('--image', action='append')
    n.add_argument('--date'); n.add_argument('--ver'); n.add_argument('--force', action='store_true'); n.set_defaults(f=cmd_new)
    c = sp.add_parser('check'); c.add_argument('--fix', action='store_true', help='index.json 을 다시 만들며 점검'); c.set_defaults(f=cmd_check)
    i = sp.add_parser('index'); i.set_defaults(f=lambda a: print('목록:', write_index()))
    d = sp.add_parser('drop'); d.add_argument('id'); d.add_argument('--keep-images', action='store_true', help='그림은 남김(이미 보낸 노트가 쓰는 그림)'); d.set_defaults(f=cmd_drop)
    a = ap.parse_args(); a.f(a)


if __name__ == '__main__':
    main()
