#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""pbs-build.py — 「정문 PBS 게시판」 새 달 자료 만들기 (docs/pbs-board.md)

  새 달 PDF 한 개를 넣으면 같은 규칙으로 아래를 한꺼번에 만들어요.
    weather/pbs/<YYYY-MM>/p1.webp … pN.webp   쪽 이미지(가로 1092px(원본 크기), 쪽당 150KB 이하 목표)
    weather/pbs/<YYYY-MM>/t1.webp … tN.webp   벽 모니터에서 돌아가는 작은 쪽 그림(240px, 쪽당 약 10KB)
    weather/pbs/<YYYY-MM>/pbs.pdf             PDF 원본(그대로 복사)
    weather/pbs/manifest.json                 「이번 달은 이거예요」 한 곳(js/pbs-board.js 가 읽어요)
  쓰는 법(저장소 맨 위 폴더에서):
    python3 weather/tools/pbs-build.py "12월_긍정적행동지원_카드뉴스.pdf"
    python3 weather/tools/pbs-build.py 새PDF.pdf --month 2027-01 --title "1월 긍정적행동지원 카드뉴스"
  옵션: --month YYYY-MM(없으면 파일 이름의 「N월」과 오늘 날짜로 알아내요) · --title · --width 1092 · --max-kb 150
        --alts "표지,규칙 가르치기,..."(쪽마다 그림 설명, 소리 내어 읽어 주는 안내용) · --rule "이달의 학교규칙 한 줄" · --pdf-name 「받기」 때 쓸 파일 이름 · --prune(이전 달 폴더 지우기) · --dry(만들지 않고 확인만)
  필요한 것: pdftoppm(poppler) + Pillow. (pdftoppm 이 없으면 PyMuPDF 로 대신해요)
  개인정보: 학생 이름·사진이 든 자료는 올리지 않아요(공개 저장소). 게시 전에 PDF 를 한 번 훑어 주세요.
"""
import argparse, datetime, glob, io, json, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
WEATHER = os.path.abspath(os.path.join(HERE, '..'))
PBS = os.path.join(WEATHER, 'pbs')
MAX_PAGES = 12

def die(msg, code=1):
    print('오류: ' + msg, file=sys.stderr); sys.exit(code)

def kst_today():
    return (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).date()

def guess_month(name):
    m = re.search(r'(\d{4})[-_.년 ]*(\d{1,2})월?', name) or None
    if m and 2000 < int(m.group(1)) < 2100 and 1 <= int(m.group(2)) <= 12:
        return '%04d-%02d' % (int(m.group(1)), int(m.group(2)))
    m = re.search(r'(\d{1,2})\s*월', name)
    if not m: return None
    mo = int(m.group(1))
    if not 1 <= mo <= 12: return None
    t = kst_today(); y = t.year
    if mo < t.month - 6: y += 1          # 12월에 「1월」 자료를 올리면 내년 1월
    elif mo > t.month + 6: y -= 1
    return '%04d-%02d' % (y, mo)

def render_pages(pdf, width, tmp):
    """PDF → 쪽마다 PNG(가로 width px). 쪽 수와 PNG 경로 목록을 돌려줘요."""
    if shutil.which('pdftoppm'):
        subprocess.run(['pdftoppm', '-png', '-scale-to-x', str(width), '-scale-to-y', '-1', pdf, os.path.join(tmp, 'pg')], check=True)
        files = sorted(glob.glob(os.path.join(tmp, 'pg-*.png')), key=lambda p: int(re.search(r'-(\d+)\.png$', p).group(1)))
        return files
    try:
        import fitz  # PyMuPDF
    except ImportError:
        die('pdftoppm(poppler) 도 PyMuPDF 도 없어요. 둘 중 하나를 설치해 주세요.')
    doc = fitz.open(pdf); out = []
    for i, pg in enumerate(doc):
        z = width / pg.rect.width
        p = os.path.join(tmp, 'pg-%d.png' % (i + 1)); pg.get_pixmap(matrix=fitz.Matrix(z, z)).save(p); out.append(p)
    return out

def save_webp(im, path, max_kb, q0=82):
    """품질을 한 단계씩 낮춰 max_kb 이하로. 돌려주는 값: (바이트, 쓴 품질)"""
    q = q0
    while True:
        buf = io.BytesIO(); im.save(buf, 'WEBP', quality=q, method=6)
        if buf.tell() <= max_kb * 1024 or q <= 50: break
        q -= 6
    with open(path, 'wb') as f: f.write(buf.getvalue())
    return buf.tell(), q

def main():
    ap = argparse.ArgumentParser(description='정문 PBS 게시판 새 달 자료 만들기')
    ap.add_argument('pdf'); ap.add_argument('--month'); ap.add_argument('--title'); ap.add_argument('--alts'); ap.add_argument('--pdf-name'); ap.add_argument('--rule', default='')
    ap.add_argument('--width', type=int, default=1092); ap.add_argument('--max-kb', type=int, default=150)
    ap.add_argument('--prune', action='store_true'); ap.add_argument('--dry', action='store_true')
    a = ap.parse_args()
    pdf = os.path.abspath(a.pdf)
    if not os.path.isfile(pdf): die('PDF 를 못 찾았어요: ' + a.pdf)
    if open(pdf, 'rb').read(5) != b'%PDF-': die('PDF 파일이 아니에요.')
    base = os.path.basename(pdf)
    if a.pdf_name and not a.pdf_name.lower().endswith('.pdf'): a.pdf_name += '.pdf'
    month = a.month or guess_month(base)
    if not month or not re.match(r'^\d{4}-(0[1-9]|1[0-2])$', month): die('달을 알 수 없어요. --month 2027-01 처럼 적어 주세요.')
    mo = int(month[5:]); label = '%d월' % mo
    title = a.title or '%s 긍정적행동지원 카드뉴스' % label
    from PIL import Image
    with tempfile.TemporaryDirectory() as tmp:
        pngs = render_pages(pdf, a.width, tmp)
        n = len(pngs)
        if n < 1: die('쪽 이미지를 못 만들었어요.')
        if n > MAX_PAGES: die('쪽이 너무 많아요(%d쪽, 최대 %d쪽).' % (n, MAX_PAGES))
        alts = [s.strip() for s in (a.alts or '').split(',') if s.strip()]
        if alts and len(alts) != n: die('--alts 가 %d개인데 쪽은 %d개예요.' % (len(alts), n))
        out = os.path.join(PBS, month)
        print('%s · %d쪽 → %s' % (base, n, os.path.relpath(out, WEATHER)))
        if a.dry: print('(--dry: 만들지 않았어요)'); return
        os.makedirs(out, exist_ok=True)
        total = 0
        for i, p in enumerate(pngs, 1):
            im = Image.open(p).convert('RGB')
            sz, q = save_webp(im, os.path.join(out, 'p%d.webp' % i), a.max_kb)
            total += sz
            print('  p%d.webp  %dx%d  %dKB (품질 %d)%s' % (i, im.width, im.height, round(sz / 1024), q, '  ← 목표보다 커요' if sz > a.max_kb * 1024 else ''))
            tw = 240; th = round(im.height * tw / im.width)   # 벽 모니터에서 돌아가는 작은 쪽 그림(쪽마다)
            tsz, tq = save_webp(im.resize((tw, th), Image.LANCZOS), os.path.join(out, 't%d.webp' % i), 30, 78)
            print('  t%d.webp  %dx%d  %dKB' % (i, tw, th, round(tsz / 1024))); total += tsz
        shutil.copyfile(pdf, os.path.join(out, 'pbs.pdf')); total += os.path.getsize(pdf)
    man = {'v': 1, 'month': month, 'label': label, 'title': title, 'dir': month, 'pdf': 'pbs.pdf', 'pdfName': a.pdf_name or base,
           'rule': a.rule.strip(), 'pages': n, 'alts': alts, 'updated': kst_today().isoformat(), 'rev': int(__import__('time').time())}
    with open(os.path.join(PBS, 'manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(man, f, ensure_ascii=False, indent=2); f.write('\n')
    print('manifest.json 갱신 · 이번 달 폴더 합계 %.1fMB' % (total / 1048576))
    olds = sorted(d for d in os.listdir(PBS) if re.match(r'^\d{4}-\d{2}$', d) and d != month and os.path.isdir(os.path.join(PBS, d)))
    if olds:
        if a.prune:
            for d in olds: shutil.rmtree(os.path.join(PBS, d)); print('  지움: pbs/' + d)
        else:
            print('이전 달 폴더가 남아 있어요(%s). 용량을 줄이려면 --prune 으로 다시 돌리거나 폴더를 지워요.' % ', '.join(olds))
    print('다음: cd weather && node tools/bump-version.mjs  →  시험(node test/pbs/pbs.test.mjs)  →  commit·push')

if __name__ == '__main__':
    main()
