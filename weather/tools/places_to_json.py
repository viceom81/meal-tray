#!/usr/bin/env python3
"""학교 기본 장소표(엑셀 .xlsx / .csv) → weather/data/places_base.json

쓰는 법:  python3 weather/tools/places_to_json.py 장소표.xlsx  [-o weather/data/places_base.json] [--sheet 시트이름]

열(첫 줄 제목, 순서는 상관없음 · 없는 열은 빈 칸으로):
  과정  초등 | 중학 | 고등 | 전공과   (빈 칸 = 모든 과정)
  학년  1~6                         (빈 칸 = 모든 학년)
  반    1~4                         (빈 칸 = 모든 반)
  요일  월 | 화 | 수 | 목 | 금        (빈 칸 = 매일)
  교시  1~7                         (빈 칸 = 모든 교시)
  과목  나이스 과목 이름(예: 체육, 진로와 직업 · [기]는 떼도 되고 안 떼도 돼요)  (빈 칸 = 모든 과목)
  장소  체육관 · 음악실 · 강당 · 급식실 · 우리 반 교실 …   ← 꼭 있어야 해요
  메모  (읽지 않아요)
여러 줄이 맞으면 더 자세한 줄(요일·교시·과목 > 과정·학년·반)이 이겨요.
반 선생님이 상황판에서 정한 장소가 이 표보다 앞서요(날짜·교시 > 요일·교시 > 과목 기본 > 이 표).
외부 라이브러리 없이 돌아가요(xlsx 는 표준 zipfile 로 읽어요).
"""
import csv, json, re, sys, zipfile, datetime, argparse, os
import xml.etree.ElementTree as ET

COLS = {'과정': 'course', '학년': 'grade', '반': 'classNo', '요일': 'weekday', '교시': 'period', '과목': 'subject', '장소': 'place'}
COURSE = {'초등': '초등', '초등학교': '초등', '초저': '초등', '중학': '중학', '중학교': '중학', '고등': '고등', '고등학교': '고등', '전공': '전공과', '전공과': '전공과'}
WEEK = {'월': '월', '화': '화', '수': '수', '목': '목', '금': '금', '월요일': '월', '화요일': '화', '수요일': '수', '목요일': '목', '금요일': '금'}
NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', 'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}


def read_xlsx(path, sheet=None):
    z = zipfile.ZipFile(path)
    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', NS):
            shared.append(''.join(t.text or '' for t in si.iter('{%s}t' % NS['m'])))
    wb = ET.fromstring(z.read('xl/workbook.xml'))
    rels = ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))
    rmap = {r.get('Id'): r.get('Target') for r in rels}
    sheets = wb.findall('m:sheets/m:sheet', NS)
    sh = next((s for s in sheets if s.get('name') == sheet), sheets[0]) if sheet else sheets[0]
    target = rmap[sh.get('{%s}id' % NS['r'])].lstrip('/')
    target = target if target.startswith('xl/') else 'xl/' + target
    rows = []
    for row in ET.fromstring(z.read(target)).iter('{%s}row' % NS['m']):
        vals = {}
        for c in row.findall('m:c', NS):
            ref = re.match(r'([A-Z]+)', c.get('r')).group(1)
            col = 0
            for ch in ref:
                col = col * 26 + ord(ch) - 64
            t, v = c.get('t'), c.find('m:v', NS)
            if t == 's' and v is not None:
                val = shared[int(v.text)]
            elif t == 'inlineStr':
                val = ''.join(x.text or '' for x in c.iter('{%s}t' % NS['m']))
            else:
                val = v.text if v is not None else ''
            vals[col - 1] = val
        if vals:
            rows.append([vals.get(i, '') for i in range(max(vals) + 1)])
    return rows


def read_csv(path):
    for enc in ('utf-8-sig', 'cp949'):
        try:
            with open(path, encoding=enc, newline='') as f:
                return list(csv.reader(f))
        except UnicodeDecodeError:
            continue
    raise SystemExit('CSV 글자 인코딩을 읽지 못했어요(UTF-8 또는 CP949 로 저장해 주세요).')


def num(v):
    v = str(v or '').strip()
    m = re.match(r'^(\d+)', v)
    return int(m.group(1)) if m else None


def convert(table):
    head = [str(h or '').strip() for h in table[0]]
    idx = {COLS[h]: i for i, h in enumerate(head) if h in COLS}
    if 'place' not in idx:
        raise SystemExit('첫 줄에 "장소" 열이 있어야 해요. 지금 첫 줄: ' + ', '.join(head))
    out, warn = [], []
    for n, r in enumerate(table[1:], start=2):
        g = lambda k: str(r[idx[k]]).strip() if k in idx and idx[k] < len(r) and r[idx[k]] is not None else ''
        place = g('place')
        if not place:
            continue
        course = g('course')
        if course and course not in COURSE:
            warn.append('%d줄: 과정 "%s"?' % (n, course))
        wd = g('weekday')
        if wd and wd not in WEEK:
            warn.append('%d줄: 요일 "%s"?' % (n, wd))
        subj = re.sub(r'^\s*(\[[^\]]*\]\s*)+', '', g('subject'))
        row = {'course': COURSE.get(course, course) or None, 'grade': num(g('grade')), 'classNo': num(g('classNo')),
               'weekday': WEEK.get(wd, wd) or None, 'period': num(g('period')), 'subject': subj or None, 'place': place}
        out.append({k: v for k, v in row.items() if v is not None})
    return out, warn


def main():
    ap = argparse.ArgumentParser(description='학교 기본 장소표 → places_base.json')
    ap.add_argument('src')
    ap.add_argument('-o', '--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'places_base.json'))
    ap.add_argument('--sheet')
    a = ap.parse_args()
    table = read_xlsx(a.src, a.sheet) if a.src.lower().endswith(('.xlsx', '.xlsm')) else read_csv(a.src)
    table = [r for r in table if any(str(x or '').strip() for x in r)]
    if not table:
        raise SystemExit('빈 파일이에요.')
    rows, warn = convert(table)
    doc = {'_note': '학교 기본 장소표 — tools/places_to_json.py 로 만든 파일(손으로 고치지 말고 엑셀을 고쳐 다시 만들어요). 빈 값 = 모두.',
           'columns': list(COLS.keys()), 'source': os.path.basename(a.src), 'updated': datetime.date.today().isoformat(), 'rows': rows}
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write('\n')
    for w in warn:
        print('주의:', w)
    print('%d줄 → %s' % (len(rows), os.path.normpath(a.out)))


if __name__ == '__main__':
    main()
