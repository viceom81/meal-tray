#!/usr/bin/env node
// 글자 짝꿍 앱의 css/styles.css → css/embed.css (상황판·급식판 안에서 열 때 쓰는 것)
//   모든 규칙을 글자 짝꿍 창(.hgv2-overlay) 안에서만 통하게 가둬요. 그대로 불러오면 .modal-box·.btn·button 같은
//   흔한 이름이 상황판의 다른 창까지 바꿔요(2026-12-23: 가+ 를 한 번 연 뒤 달력 묶음 창이 520px 로 좁아지던 까닭).
// 사용: node hangul/tools/scope-css.mjs   (css/styles.css 를 고친 뒤 꼭 돌려요. 안 돌리면 hangul/test/embed-css.test.mjs 가 알려 줘요)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = '.hgv2-overlay', IN = ':where(' + HOST + ')'; // :where 는 우선순위를 올리지 않아 창 안 모양이 예전과 같아요

function splitTop(s, ch) { const out = []; let d = 0, q = '', b = ''; for (const c of s) { if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; if (c === ch && !d && !q) { out.push(b); b = ''; } else b += c; } out.push(b); return out; }
function scopeSel(sel) { const s = sel.trim(); const m = /^(:root|html|body)(?=$|[\s.:[>#])/.exec(s); return m ? (IN + s.slice(m[0].length)).replace(/^(\S+)\s+body\b/, '$1') : IN + ' ' + s; }
export function scope(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]);
  const anim = body => names.reduce((t, n) => t.replace(new RegExp('((?:^|;|\\{)\\s*animation(?:-name)?\\s*:[^;}]*?)(?<![\\w-])' + n + '(?![\\w-])', 'g'), '$1hgv2-' + n), body);
  function walk(src) {
    let out = '', i = 0;
    while (i < src.length) {
      const o = src.indexOf('{', i); if (o < 0) break;
      let d = 1, j = o + 1; while (d && j < src.length) { if (src[j] === '{') d++; else if (src[j] === '}') d--; j++; }
      const head = src.slice(i, o).trim(), body = src.slice(o + 1, j - 1); i = j;
      if (/^@keyframes/.test(head)) out += head.replace(/@keyframes\s+/, '@keyframes hgv2-') + ' {' + body.replace(/\s+/g, ' ') + '}\n';
      else if (/^@media\s+print/.test(head)) continue;               // 인쇄 모양은 앱에서만(상황판 학습지 인쇄에 끼어들지 않게)
      else if (/^@(media|supports)/.test(head)) out += head + ' {\n' + walk(body) + '}\n';
      else if (head[0] === '@') throw new Error('모르는 규칙: ' + head);
      else out += splitTop(head, ',').map(scopeSel).join(', ') + ' {' + anim(body).replace(/\s+/g, ' ') + '}\n';
    }
    return out;
  }
  return '/* 자동으로 만든 파일이에요. 고치지 말고 css/styles.css 를 고친 뒤 node hangul/tools/scope-css.mjs */\n' + walk(css);
}
export const SRC = path.join(DIR, 'css/styles.css'), OUT = path.join(DIR, 'css/embed.css');
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { fs.writeFileSync(OUT, scope(fs.readFileSync(SRC, 'utf8'))); console.log('css/embed.css 를 만들었어요(' + fs.statSync(OUT).size + '바이트)'); }
