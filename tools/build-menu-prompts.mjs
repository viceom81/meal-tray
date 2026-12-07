#!/usr/bin/env node
/* build-menu-prompts.mjs — 새로 그릴 급식 메뉴(tier new)로 제미나이용 프롬프트 묶음 파일을 만들어요.
 * 입력: tray/data/menu-draw-worklist.json, tools/data/menu-prompt-desc.json(짧은 구성 설명)
 * 출력: docs/menu-prompts/ 그림_프롬프트_NN.txt, 메뉴_목록.csv  (00_사용법.txt 는 손으로 쓴 파일)
 * 실행: node tools/build-menu-prompts.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'menu-prompts');
const HAVE = new Set(['오렌지', '모듬과일', '참외']); // 새로_넣기 에 이미 이름 붙은 그림이 있는 메뉴
const PER = 10;

const wl = JSON.parse(fs.readFileSync(path.join(ROOT, 'tray/data/menu-draw-worklist.json'), 'utf8'));
const desc = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/data/menu-prompt-desc.json'), 'utf8'));
const meta = new Map(wl.items.filter(i => i.tier === 'new').map(i => [i.name, i]));

// 용기 없이는 모양이 안 서는 종류
const LUMP_CAT = new Set(['국·찌개', '반찬(볶음·조림·무침 등)', '김치·나물', '소스·양념', '밥', '면', '샐러드']);
const LUMP_NAME = /조림|찜|볶음|무침|스튜|화채|사발|냉채|초회/;
const DRINK = /주스|쥬스|우유|라떼|에이드|요구르트|러쉬|젤리음료|라씨|요거톡/;
// 반찬 종류지만 그 자체로 모양이 서는 것
const SOLID = new Set(['계란후라이', '군만두', '교자만두', '상추', '순대', '쌈채소', '로메인', '깻잎쌈', '양배추쌈', '무쌈', '곱창김', '무조미김', '아란치즈', '카사바칩', '두부덴푸라', '꿔바로우', '바사삭가자미', '아오리사과', '아이스망고바', '스틱생야채', '동파육', '스승의달칩톡톡', '짭잘이토마토', '오리쌈', '짬뽕군만두', '오징어야채어묵바', '청경채', '석류무쌈', '레몬무쌈', '오절판', '감자그라탕', '시금치프리타타', '야채계란찜', '햄계란찜', '일본식새우계란찜', '스크램블에그', '두부스크램블에그', '양배추찜', '모닝빵', '단무지', '꼬들단무지', '충무김밥', '유부초밥', '스팸마요삼각주먹밥', '흔들도시락']);

export function templateOf(name, category) {
  if (category === '음료·간식' && DRINK.test(name)) return '음료형';
  if (SOLID.has(name)) return '기본형';
  if (LUMP_CAT.has(category)) return '덩어리형';
  if (LUMP_NAME.test(name)) return '덩어리형';
  return '기본형';
}

export function promptOf(name, template, d) {
  const head = d ? `${name}(${d})` : name;
  const lump = template === '기본형' ? '' : '용기 없이 음식 덩어리 모양만, ';
  return `${head} — 그릇·접시·식판·컵·손·수저 없이 음식 자체만, ${lump}위에서 내려다본 실사 사진, 순백 배경에 음식만 단독으로, 그림자 최소, 1:1 정사각, 글씨·로고·상표 없음.`;
}

export function build() {
  const ordered = [];
  for (const b of wl.batches) for (const n of b.names) if (meta.has(n)) ordered.push(n);
  if (new Set(ordered).size !== ordered.length) throw new Error('메뉴 이름이 겹쳐요');
  const rows = [];
  let bundleCount = 0, pending = 0;
  ordered.forEach((name, idx) => {
    const m = meta.get(name);
    const t = templateOf(name, m.category);
    const have = HAVE.has(name);
    let bundle = '';
    if (!have) { bundle = Math.floor(pending / PER) + 1; pending++; bundleCount = bundle; }
    rows.push({ no: idx + 1, name, bundle, template: t, pri: m.wave === 0 ? 'T0' : 'W' + m.wave, status: have ? '이미 있음' : '대기', prompt: promptOf(name, t, desc[name]) });
  });
  return { rows, bundleCount };
}

const HEAD = (n, total) => `그림_프롬프트_${String(n).padStart(2, '0')}  (묶음 ${n} / ${total})
────────────────────────────────────────
사용법 두 가지 중 하나를 골라요. 자세한 것은 00_사용법.txt 를 보세요.
 가. 한 메뉴씩: 아래 번호마다 「프롬프트」 한 줄을 복사해서 붙여 넣고, 그림이 나오면 다음 줄을 붙여 넣어요(같은 대화에서 순서대로).
 나. 묶음 한 번에: 이 파일의 「=== 여기부터 ===」 아래를 통째로 복사해서 붙여 넣으면 「각각 한 장씩」 그려 줘요.
    ※ 제미나이 웹이 한 번에 여러 장을 안정적으로 주는지는 아직 확인되지 않았어요. 먼저 4개 묶음으로 시험해 보고, 안 되면 가 방법으로 해요.
 그림은 받은 순서를 바꾸지 말고 새로_넣기 폴더에 그대로 받아 두세요. 한 묶음이 끝나면 Claude에게 「${n}번 묶음 받았어」라고 알려 주세요.
────────────────────────────────────────
=== 여기부터 ===
아래 ${'{N}'}가지 메뉴를 위에서부터 순서대로, 각각 한 장씩 그려 주세요. 메뉴마다 그림 한 장이에요.
`;

function main() {
  const { rows, bundleCount } = build();
  fs.mkdirSync(OUT, { recursive: true });
  for (let b = 1; b <= bundleCount; b++) {
    const mem = rows.filter(r => r.bundle === b);
    let s = HEAD(b, bundleCount).replace('{N}', String(mem.length));
    mem.forEach((r, i) => { s += `\n${i + 1}. ${r.name}  [${r.template}]\n${r.prompt}\n`; });
    fs.writeFileSync(path.join(OUT, `그림_프롬프트_${String(b).padStart(2, '0')}.txt`), s, 'utf8');
  }
  const q = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  const csv = '﻿번호,메뉴 이름,묶음 번호,템플릿 종류,우선순위,상태\n' + rows.map(r => [r.no, r.name, r.bundle, r.template, r.pri, r.status].map(q).join(',')).join('\n') + '\n';
  fs.writeFileSync(path.join(OUT, '메뉴_목록.csv'), csv, 'utf8');
  const cnt = k => rows.filter(r => r.template === k).length;
  console.log(`메뉴 ${rows.length}개, 대기 ${rows.filter(r => r.status === '대기').length}개, 묶음 ${bundleCount}개 | 기본형 ${cnt('기본형')} 덩어리형 ${cnt('덩어리형')} 음료형 ${cnt('음료형')}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
