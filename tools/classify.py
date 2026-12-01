import re
def clean(s):
    s=re.sub(r"<[^>]+>","",s).strip(); s=re.sub(r"^[@n*#]+","",s); s=re.sub(r"\([^)]*\)","",s)
    s=re.sub(r"\s*&.*$","",s); s=re.sub(r"(.)\*.*$",r"\1",s); s=s.split("/")[0]
    s=re.sub(r'[\\:?"<>|*]',"",s); return s.strip()
KIM=("김치","깍두기","섞박지","겉절이","단무지","피클","무생채","소박이")
FRU=("감","배","사과","귤","키위","메론","멜론","수박","참외","포도","파인애플","바나나","오렌지","딸기","자두","복숭아","한라봉","천혜향","레드향","망고","블루베리","체리","방울토마토","요구르트","요플레","요거트","주스","푸딩","아이스")
SOUP=("국","찌개","탕","개장","전골","수제비","스프","짬뽕","우동")
def classify(items):
    n=[clean(x) for x in items if clean(x)]; n=[x for x in n if not x.startswith("우유")]
    rice=next((x for x in n if x.endswith("밥")),None)
    soup=next((x for x in n if x!=rice and any(k in x for k in SOUP)),None)
    rest=[x for x in n if x not in (rice,soup)]
    isf=lambda x:any(x==f or x.endswith(f) for f in FRU)
    main=[x for x in rest if not any(k in x for k in KIM) and not isf(x)]
    if rice is None and main: rice=main.pop(0)
    if soup is None and main: soup=main.pop(0)
    kim=[x for x in rest if any(k in x for k in KIM)]; fru=[x for x in rest if x not in main and x not in kim and x not in (rice,soup)]
    small=main+kim+fru
    while len(small)>4:
        e=next((x for x in small if "요플레" in x or "요거트" in x),small[-1]); small.remove(e)
    return {"rice":rice,"soup":soup,"small":small}


if __name__ == "__main__":
    # 사용법: python3 tools/classify.py menus.json
    #   menus.json = {"YYYYMMDD": ["@칼슘강화쌀밥 ", "@육개장 (5.6.16)", ...], ...}  (나이스 DDISH_NM을 <br/>로 나눈 원문)
    # 출력: 날짜별 분류 결과와, photos.json에 아직 없는 메뉴 이름 목록(MISSING)
    import json, os, sys
    menus = json.load(open(sys.argv[1], encoding="utf-8"))
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    have = set(json.load(open(os.path.join(root, "photos.json"), encoding="utf-8")))
    missing = []
    for d in sorted(menus):
        c = classify(menus[d])
        print(d, json.dumps(c, ensure_ascii=False))
        for n in [c["rice"], c["soup"], *c["small"]]:
            if n and n not in have and n not in missing:
                missing.append(n)
    print("MISSING", json.dumps(missing, ensure_ascii=False))
