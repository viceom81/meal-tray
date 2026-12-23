#!/usr/bin/env python3
"""옷 카드 그림(img/outfit/icon_*_j|m.png) 만들기 — 「펼쳐 놓은 옷」 모양으로 직접 그린 그림이에요.
예전 그림은 팔을 든 정이·무니에서 옷 층만 오려 낸 조각이라 구멍이 나고 팔이 꺾여 알아보기 어려웠어요(2026-12-23 새로 그림).
쓰는 법: weather 폴더에서  python3 tools/gen-outfit-icons.py   (Playwright 와 크롬이 필요해요)
색: j = 정이, m = 무니. 색 값은 (바탕, 진한 색, 밝은 색)."""
import os, sys
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img', 'outfit')
W = 'stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"'
def ln(d, c, w=8, extra=''): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'
def dot(x, y, c, r=9): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
# 긴 소매 두 개 + 몸통. b = 몸통 아래 끝, hw = 아래 폭의 반
def sleeves(c, d, cuff=None):
    L = 'M176 92 L112 126 Q96 136 90 158 L48 356 Q46 368 58 372 L104 382 Q116 384 119 372 L172 200 Z'
    Cl = 'M53 333 L46 364 Q45 374 56 377 L106 387 Q117 388 120 378 L128 349 Z'
    s = f'<path d="{L}" fill="{c}"/><path d="{Cl}" fill="{cuff or d}"/>'
    return s + f'<g transform="translate(512 0) scale(-1 1)">{s}</g>'
def body(c, b=404, hw=104): return f'<path d="M176 90 Q256 128 336 90 L356 104 L{256+hw} {b-14} Q{256+hw} {b} {256+hw-14} {b} L{256-hw+14} {b} Q{256-hw} {b} {256-hw} {b-14} L156 104 Z" fill="{c}"/>'
def seam(d): return ln('M164 190 L158 268', d, 7) + ln('M348 190 L354 268', d, 7)
def neck(d, l): return f'<path d="M186 90 Q256 62 326 90 Q256 156 186 90 Z" fill="{l}"/>' + ln('M182 90 Q256 160 330 90', d, 13)
def longsleeve(c, d, l):
    return sleeves(c, d) + body(c) + seam(d) + neck(d, l) + ln('M166 384 L346 384', d, 7) + ''.join(ln(f'M166 {y} L346 {y}', l, 15) for y in (232, 284, 336))
def cardigan(c, d, l):
    return sleeves(c, d) + body(c) + seam(d) + f'<path d="M190 84 Q256 60 322 84 L256 262 Z" fill="#fff"/><path d="M190 84 Q256 60 322 84 Q256 104 190 84 Z" fill="{l}"/>' + ln('M184 88 L256 262 L328 88', d, 15) + ln('M256 262 L256 398', d, 9) + ''.join(dot(274, y, '#fff', 10) for y in (286, 326, 366)) + ln('M182 326 L228 326 M294 326 L330 326', d, 8)
def zipper(d, top=112, b=396): return ln(f'M256 {top} L256 {b}', '#fff', 13) + ln(f'M256 {top} L256 {b}', d, 6, 'stroke-dasharray="1 12"') + f'<rect x="247" y="{top+18}" width="18" height="34" rx="7" fill="{d}"/>'
def windbreaker(c, d, l):   # 모자 달린 바람막이: 어깨에 흰 띠, 고무 밑단
    hood = f'<path d="M170 112 Q160 26 256 24 Q352 26 342 112 Q256 152 170 112 Z" fill="{d}"/><path d="M196 104 Q190 52 256 50 Q322 52 316 104 Q256 132 196 104 Z" fill="{l}"/>'
    return hood + sleeves(c, d) + body(c) + seam(d) + ln('M160 176 L352 176', '#fff', 20) + zipper(d, 118, 380) + f'<path d="M153 382 L359 382 L359 394 Q359 404 346 404 L166 404 Q153 404 153 394 Z" fill="{d}"/>' + ln('M232 130 L226 186 M280 130 L286 186', '#fff', 7) + dot(226, 190, d, 8) + dot(286, 190, d, 8) + ln('M184 306 L222 330 M328 306 L290 330', d, 9)
def jumper(c, d, l):        # 잠바: 세운 깃 + 골지 소매·밑단 + 주머니
    rib = ''.join(ln(f'M{x} 384 L{x} 408', l, 5) for x in range(172, 346, 17))
    return sleeves(c, d) + body(c, 386) + seam(d) + f'<path d="M184 96 L194 56 Q256 40 318 56 L328 96 Q256 132 184 96 Z" fill="{d}"/>' + f'<rect x="150" y="374" width="212" height="42" rx="14" fill="{d}"/>' + rib + zipper(d, 104, 374) + f'<rect x="180" y="280" width="54" height="60" rx="10" fill="{l}"/><rect x="278" y="280" width="54" height="60" rx="10" fill="{l}"/>' + ln('M180 300 L234 300 M278 300 L332 300', d, 6)
def lapel(d, l): return f'<path d="M190 86 Q256 62 322 86 L256 206 Z" fill="#fff"/><path d="M184 84 L160 146 L200 156 L190 176 L256 226 L212 92 Z" fill="{d}"/><path d="M328 84 L352 146 L312 156 L322 176 L256 226 L300 92 Z" fill="{d}"/>'
def coat(c, d, l):
    return sleeves(c, d) + body(c, 478, 122) + seam(d) + lapel(d, l) + ln('M256 226 L256 472', d, 8) + ''.join(dot(280, y, d, 13) for y in (256, 312, 368)) + ''.join(f'<rect x="{x}" y="334" width="60" height="20" rx="7" fill="{d}"/>' for x in (158, 300))
def trench(c, d, l):        # 트렌치코트: 단추 두 줄 + 허리띠 + 어깨 덮개
    return sleeves(c, d) + body(c, 478, 126) + seam(d) + lapel(d, l) + ln('M256 226 L256 472', d, 8) + ''.join(dot(x, y, d, 11) for x in (224, 288) for y in (244, 280, 380, 420)) + f'<rect x="146" y="312" width="220" height="34" rx="8" fill="{d}"/><rect x="230" y="304" width="52" height="50" rx="9" fill="none" stroke="#fff" stroke-width="9"/>' + f'<path d="M286 344 L330 398 L306 412 L268 346 Z" fill="{d}"/>'
def raincoat(c, d, l):      # 우비: 모자 + 넓은 품 + 빗방울
    hood = f'<path d="M160 122 Q146 18 256 16 Q366 18 352 122 Q256 166 160 122 Z" fill="{c}"/><path d="M192 110 Q184 48 256 46 Q328 48 320 110 Q256 140 192 110 Z" fill="{d}"/>'
    drop = lambda x, y: f'<path d="M{x} {y} q-15 23 0 32 q15 -9 0 -32 Z" fill="#5BB4EA" stroke="#fff" stroke-width="4"/>'
    return sleeves(c, d) + body(c, 452, 134) + seam(d) + hood + ln('M160 122 Q256 166 352 122', d, 9) + ln('M256 150 L256 446', d, 8) + ''.join(f'<rect x="234" y="{y}" width="44" height="15" rx="7" fill="{d}"/>' for y in (196, 262, 328)) + ''.join(f'<path d="M{x} 340 h58 v36 q0 12 -12 12 h-34 q-12 0 -12 -12 Z" fill="{l}"/>' + ln(f'M{x} 340 h58', d, 8) for x in (158, 296)) + drop(196, 206) + drop(326, 230) + drop(112, 236) + drop(402, 216)
def vest(c, d, l):          # 안전조끼: 소매 없음 + 어깨 띠 + 은색 반사띠 두 줄
    B = 'M176 62 L214 62 L256 176 L298 62 L336 62 Q352 62 356 78 Q360 160 410 200 L410 436 Q410 450 396 450 L116 450 Q102 450 102 436 L102 200 Q152 160 156 78 Q160 62 176 62 Z'
    band = lambda y: f'<rect x="96" y="{y}" width="320" height="50" fill="#E3E8EC"/><path d="M96 {y+2} H416 M96 {y+48} H416" stroke="#9AA7B1" stroke-width="5"/>'
    return f'<clipPath id="v"><path d="{B}"/></clipPath><path d="{B}" fill="{c}"/><g clip-path="url(#v)"><path d="M172 50 H214 V280 H172 Z M298 50 H340 V280 H298 Z" fill="#E3E8EC"/><path d="M172 50 V280 M214 50 V280 M298 50 V280 M340 50 V280" stroke="#9AA7B1" stroke-width="5"/>' + band(262) + band(352) + '</g>' + ln('M256 178 L256 446', '#fff', 14) + ln('M256 178 L256 446', d, 6, 'stroke-dasharray="1 12"') + f'<path d="{B}" fill="none" stroke="{d}" stroke-width="10" stroke-linejoin="round"/>'
def scarf_thin(c, d, l):    # 얇은 스카프: 목에 둘러 앞에서 묶은 모양 + 점무늬
    pts = [(140, 142), (182, 172), (330, 172), (372, 142), (214, 300), (190, 350), (222, 384), (296, 310), (322, 362), (294, 392), (256, 156)]
    return f'<path d="M92 104 Q256 188 420 104 Q438 176 292 222 L220 222 Q74 176 92 104 Z" fill="{c}"/><path d="M226 226 L150 430 Q190 452 236 444 L262 244 Z" fill="{c}"/><path d="M286 226 L362 414 Q326 440 282 434 L250 244 Z" fill="{d}"/>' + ln('M122 142 Q256 206 390 142', d, 7) + f'<rect x="214" y="190" width="84" height="66" rx="26" fill="{d}" stroke="#fff" stroke-width="7"/>' + ''.join(dot(x, y, '#fff', 8) for x, y in pts)
def drink(c, d, l):         # 시원한 음료수: 컵 + 빨대 + 얼음
    return ln('M276 150 L302 44 L362 30', '#E5575C', 20) + f'<path d="M142 150 L370 150 L342 460 Q340 474 326 474 L186 474 Q172 474 170 460 Z" fill="#DDF1FC"/><path d="M150 226 L363 226 L342 458 Q340 472 326 472 L186 472 Q172 472 170 458 Z" fill="{c}"/>' + ''.join(f'<rect x="{x}" y="{y}" width="58" height="58" rx="12" fill="#fff" opacity=".78" transform="rotate({r} {x+29} {y+29})"/>' for x, y, r in ((178, 206, -12), (268, 214, 14), (218, 270, 8))) + f'<rect x="122" y="128" width="268" height="36" rx="18" fill="{d}"/>' + ln('M186 330 L196 432', '#fff', 12, 'opacity=".7"')
def handwarmer(c, d, l):    # 핫팩: 주머니 + 따뜻한 김 + 웃는 불꽃
    st = ''.join(ln(f'M{x} 138 q-24 -26 0 -52 q24 -26 0 -52', '#F2A65A', 15) for x in (180, 256, 332))
    return st + f'<rect x="112" y="166" width="288" height="310" rx="40" fill="{c}"/><rect x="134" y="188" width="244" height="266" rx="26" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="4 18" stroke-linecap="round"/><path d="M256 214 Q330 282 326 344 Q320 414 256 414 Q192 414 186 344 Q186 306 216 280 Q222 306 238 306 Q262 280 256 214 Z" fill="#FFD25E"/>' + dot(232, 348, '#5A4038', 9) + dot(280, 348, '#5A4038', 9) + ln('M238 374 Q256 392 274 374', '#5A4038', 8)
def winterboots(c, d, l):   # 털장화: 복슬복슬한 흰 털 + 두꺼운 밑창
    one = f'<path d="M92 176 L212 176 L212 330 Q212 352 226 362 L70 412 L70 396 Q92 380 92 330 Z" fill="{c}"/><path d="M92 300 L212 300 L212 336 Q214 356 212 412 L34 412 Q28 356 92 334 Z" fill="{c}"/><rect x="24" y="404" width="198" height="34" rx="14" fill="{d}"/>' + ''.join(f'<circle cx="{x}" cy="164" r="27" fill="#FFF8EE" stroke="#DCCBB6" stroke-width="6"/>' for x in (92, 122, 152, 182, 212)) + '<rect x="88" y="152" width="128" height="26" rx="12" fill="#FFF8EE"/>' + ln('M110 246 L194 246 M110 286 L194 286', l, 9)
    return f'<g transform="translate(14 20)">{one}</g><g transform="translate(498 20) scale(-1 1)">{one}</g>'
C = {
 'longsleeve': (longsleeve, ('#F5A3B7', '#D9708B', '#FBD3DD'), ('#F6C46C', '#D9982F', '#FCE5B8')),
 'cardigan': (cardigan, ('#B49FE2', '#8468C0', '#DCD0F4'), ('#F6AE66', '#D37E2C', '#FBDDBB')),
 'windbreaker': (windbreaker, ('#74BEEC', '#3A8CC4', '#CDE9FA'), ('#F29292', '#CC5C5F', '#FAD3D3')),
 'jumper': (jumper, ('#56C4A2', '#2B8F70', '#A9E3D0'), ('#F0CE48', '#BF9716', '#FAE9A4')),
 'trench': (trench, ('#DEC49C', '#A98654', '#F1E3CB'), ('#BFA96F', '#86713A', '#E3D7B3')),
 'coat': (coat, ('#C99058', '#8E5C2C', '#E6C6A4'), ('#A97BCB', '#754A98', '#D9C2E9')),
 'raincoat': (raincoat, ('#FFD23E', '#D79E08', '#FFE99A'), ('#FFC62E', '#CF9200', '#FFE28A')),
 'vest': (vest, ('#D6E83A', '#8FA00E', '#EEF6A0'), ('#FF9F38', '#C96A08', '#FFD3A0')),
 'scarf_thin': (scarf_thin, ('#C6B2EF', '#9C82D6', '#E6DCFA'), ('#F8B26C', '#DB8630', '#FCDDBB')),
 'drink': (drink, ('#FFB03E', '#6FB8E6', ''), ('#FFB03E', '#F0888C', '')),
 'handwarmer': (handwarmer, ('#F0684E', '#B93C26', ''), ('#F0684E', '#B93C26', '')),
 'winterboots': (winterboots, ('#A8703F', '#6E4320', '#D6A878'), ('#86604A', '#523626', '#BE967C')),
}
def main():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        g = b.new_page(viewport={'width': 512, 'height': 512})
        for k, (fn, j, m) in C.items():
            for who, col in (('j', j), ('m', m)):
                g.set_content(f'<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">{fn(*col)}</svg>')
                g.screenshot(path=os.path.join(OUT, f'icon_{k}_{who}.png'), omit_background=True)
        b.close()
if __name__ == '__main__': main()
