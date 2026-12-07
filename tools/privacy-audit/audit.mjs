#!/usr/bin/env node
// 개인정보 감사 도구 — 의존성 없이 node 만으로 돌아가요.
// 사용: node tools/privacy-audit/audit.mjs [--school baebong|jeongmun|all] [--md out.md] [--history] [--quiet] [--fail-on 높음|중간|없음]
// 규칙·허용 목록은 같은 폴더의 rules.json 에 있어요(README.md 참고). 이 파일은 읽기만 해요(검사 대상을 고치지 않아요).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SEV_ORDER = { '높음': 3, '중간': 2, '참고': 1 };

// ───────────────────────── 도우미 ─────────────────────────
export function loadRules(p) { return JSON.parse(fs.readFileSync(p || path.join(HERE, 'rules.json'), 'utf8')); }

export function globToRe(g) {
  let s = '', i = 0;
  while (i < g.length) {
    const c = g[i];
    if (c === '*') {
      if (g[i + 1] === '*') {
        if (g[i + 2] === '/') { s += '(?:.*/)?'; i += 3; continue; }
        s += '.*'; i += 2; continue;
      }
      s += '[^/]*'; i++; continue;
    }
    if (c === '?') { s += '[^/]'; i++; continue; }
    s += c.replace(/[.+^${}()|[\]\\]/g, '\\$&'); i++;
  }
  return new RegExp('^' + s + '$');
}
const reCache = new Map();
export function globMatch(g, f) { let r = reCache.get(g); if (!r) { r = globToRe(g); reCache.set(g, r); } return r.test(f); }
const anyGlob = (list, f) => list.some((g) => globMatch(typeof g === 'string' ? g : g.glob, f));

export function mask(v, kind) {
  v = String(v);
  if (kind === 'email') { const [a, d] = v.split('@'); return (a.slice(0, 1) + '***@' + (d || '')); }
  if (kind === 'phone') return v.replace(/\d(?=(?:[^\d]*\d){4})/g, '*');
  if (kind === 'rrn') return v.slice(0, 2) + '****-*******';
  if (kind === 'name') return v.slice(0, 1) + '○'.repeat(Math.max(1, v.length - 1));
  return v.slice(0, Math.min(4, Math.ceil(v.length / 4))) + '***(가림)';
}
function snip(line, masks) {
  let s = line.trim();
  for (const [val, kind] of masks || []) s = s.split(val).join(mask(val, kind));
  return s.length > 150 ? s.slice(0, 150) + '…' : s;
}
export function secretFileFinding(rel, rules) {
  const base = path.basename(rel);
  if (rules.pii.secrets.secretFileNames.some((r) => new RegExp(r, 'i').test(base))) {
    return { rule: 'P-secretfile', sev: '높음', file: rel, line: 0, title: '비밀 파일 이름(.env·키 파일)', why: '이런 이름의 파일은 비밀을 담는 경우가 많아요.', fix: '저장소에서 빼고(.gitignore) 이미 올라갔다면 키를 폐기하세요.', snippet: base };
  }
  return null;
}
export function isTextFile(rel, rules) {
  const ext = path.extname(rel).slice(1).toLowerCase();
  return rules.scan.textExtensions.includes(ext);
}
export function isTestLike(rel, rules) { return anyGlob(rules.scan.testLike || [], rel); }

/** 줄마다 주석을 걷어낸 코드 줄 배열(줄 번호는 그대로). js/html 용 단순 처리(완벽하지 않음). */
export function codeLines(text, rel) {
  const ext = path.extname(rel).slice(1).toLowerCase();
  const lines = text.split(/\r?\n/);
  if (!['js', 'mjs', 'cjs', 'html', 'htm', 'gs'].includes(ext)) return lines;
  const html = ext === 'html' || ext === 'htm';
  let inBlock = false, inHtml = false;
  return lines.map((ln) => {
    let s = ln;
    if (inBlock) { const e = s.indexOf('*/'); if (e < 0) return ''; s = s.slice(e + 2); inBlock = false; }
    if (html) {
      if (inHtml) { const e = s.indexOf('-->'); if (e < 0) return ''; s = s.slice(e + 3); inHtml = false; }
      s = s.replace(/<!--.*?-->/g, '');
      const o = s.indexOf('<!--'); if (o >= 0) { s = s.slice(0, o); inHtml = true; }
    }
    s = s.replace(/\/\*.*?\*\//g, '');
    const o = s.indexOf('/*');
    if (o >= 0 && !/['"`]/.test(s.slice(0, o).slice(-1))) { s = s.slice(0, o); inBlock = true; }
    s = s.replace(/(^|[\s;,{}()])\/\/.*$/, '$1');
    return /^\s*\*/.test(s) && !/\*\s*\//.test(s) && /^\s*\*\s/.test(s) ? '' : s;
  });
}

function hostOf(u) { try { return new URL(u.replace(/\$\{.*$/, '')).hostname.toLowerCase(); } catch (e) { return ''; } }
function allowedHost(rules, host, rel) {
  for (const h of rules.allowedHosts.hosts) {
    if (host === h.host || host.endsWith('.' + h.host)) {
      if (h.paths && !anyGlob(h.paths, rel)) continue;
      return h;
    }
  }
  return null;
}
function hostRestrictedElsewhere(rules, host) {
  return rules.allowedHosts.hosts.find((h) => h.paths && (host === h.host || host.endsWith('.' + h.host)));
}

// ───────────────────────── 파일 하나 검사 ─────────────────────────
/**
 * @returns {{findings:object[], senders:object[], allowed:Map, sendHits:object[]}}
 * ctx.allowed: Map(규칙id → {n, why})
 */
export function auditText(rel, text, rules, ctx) {
  ctx = ctx || {};
  const out = { findings: [], senders: [], sendHits: [] };
  const allowedMap = ctx.allowed || (ctx.allowed = new Map());
  const note = (id, why) => { const o = allowedMap.get(id) || { n: 0, why }; o.n++; allowedMap.set(id, o); };
  const push = (f) => out.findings.push(Object.assign({ file: rel }, f));
  const sf = secretFileFinding(rel, rules);
  if (sf) out.findings.push(sf);
  const raw = text.split(/\r?\n/);
  const code = codeLines(text, rel);
  const testLike = isTestLike(rel, rules);
  const maxLen = rules.scan.maxLineLength;

  // 1) PII · 비밀 (주석 포함 원문 줄 검사)
  if (isTextFile(rel, rules)) {
    const P = rules.pii;
    const rePhone = new RegExp(P.phone.regex, 'g'), reFake = new RegExp(P.phone.fakePattern);
    const reRrn = new RegExp(P.rrn.regex, 'g');
    const rrnAllow = (P.rrn.allow || []).map((x) => new RegExp(x.regex));
    const reEmail = new RegExp(P.email.regex, 'g');
    const emailAllow = P.email.allow.map((a) => new RegExp(a.regex, 'i'));
    const phoneAllow = (P.phone.allow || []).filter((a) => a.regex !== '^$').map((a) => new RegExp(a.regex));
    const K = P.koreanName, sn = K.surnames, nonNames = new Set(K.nonNames);
    const reNameAfter = new RegExp('(?<![가-힣])([' + sn + '][가-힣]{1,2})(?=\\s?(?:' + K.after + '))', 'g');
    const reNameBefore = new RegExp('(?:' + K.before + ')(?:' + K.beforeSeparator + ')([' + sn + '][가-힣]{1,2})(?![가-힣])', 'g');
    const reBadEnd = new RegExp(K.badEnd);
    const nameAllow = (K.allow || []).filter((a) => a.regex !== '^$').map((a) => new RegExp(a.regex));
    const S = P.secrets;
    const secRes = S.patterns.map((p) => ({ name: p.name, re: new RegExp(p.regex, 'g') }));
    const reAssign = new RegExp(S.assignRegex, 'gi'), reIgnoreVal = new RegExp(S.assignIgnoreValue, 'i');
    const secAllow = (S.allow || []).filter((a) => a.regex !== '^$').map((a) => new RegExp(a.regex));
    for (let i = 0; i < raw.length; i++) {
      const ln = raw[i];
      if (!ln || ln.length > maxLen) continue;
      const n = i + 1;
      let m;
      rePhone.lastIndex = 0;
      while ((m = rePhone.exec(ln))) {
        if (reFake.test(m[0])) { note('P-phone-fake', P.phone.fakePatternWhy); continue; }
        if (phoneAllow.some((r) => r.test(m[0]))) { note('P-phone-allow', '허용 목록(전화번호)'); continue; }
        push({ rule: 'P-phone', sev: P.phone.sev, line: n, title: P.phone.title, why: P.phone.why, fix: P.phone.fix, snippet: snip(ln, [[m[0], 'phone']]) });
      }
      reRrn.lastIndex = 0;
      while ((m = reRrn.exec(ln))) {
        if (rrnAllow.some((r) => r.test(m[0]))) { note('P-rrn-allow', '허용 목록(시험용 가짜 주민번호)'); continue; }
        push({ rule: 'P-rrn', sev: P.rrn.sev, line: n, title: P.rrn.title, why: P.rrn.why, fix: P.rrn.fix, snippet: snip(ln, [[m[0], 'rrn']]) });
      }
      reEmail.lastIndex = 0;
      while ((m = reEmail.exec(ln))) {
        if (emailAllow.some((r) => r.test(m[0]))) { note('P-email-allow', '허용 목록(가짜·시험·noreply)'); continue; }
        push({ rule: 'P-email', sev: P.email.sev, line: n, title: P.email.title, why: P.email.why, fix: P.email.fix, snippet: snip(ln, [[m[0], 'email']]), human: true });
      }
      for (const re of [reNameAfter, reNameBefore]) {
        re.lastIndex = 0;
        while ((m = re.exec(ln))) {
          const nm = m[1];
          if (nonNames.has(nm) || nonNames.has(nm.slice(0, 2)) || reBadEnd.test(nm)) continue;
          if (nameAllow.some((r) => r.test(nm))) { note('P-name-allow', '허용 목록(이름 오탐)'); continue; }
          push({ rule: 'P-name', sev: K.sev, line: n, title: K.title, why: K.why, fix: K.fix, snippet: snip(ln, [[nm, 'name']]), human: true });
        }
      }
      for (const sr of secRes) {
        sr.re.lastIndex = 0;
        while ((m = sr.re.exec(ln))) {
          if (secAllow.some((r) => r.test(m[0]))) { note('P-secret-allow', '허용 목록(비밀 꼴)'); continue; }
          push({ rule: 'P-secret', sev: S.sev, line: n, title: S.title + ' — ' + sr.name, why: S.why, fix: S.fix, snippet: snip(ln, [[m[0], 'secret']]) });
        }
      }
      reAssign.lastIndex = 0;
      while ((m = reAssign.exec(ln))) {
        const val = m[1];
        if (reIgnoreVal.test(val)) { if (/^[0-9]{6}$/.test(val)) { if (testLike) { note('P-pin6-test', '시험 코드의 가짜 PIN'); continue; } push({ rule: 'P-pin6', sev: '참고', line: n, title: '6자리 숫자 PIN 꼴(시험용 가짜 값 가능)', why: '값이 가짜 시험 PIN 인지 실제 PIN 인지 정적 분석으로는 알 수 없어요.', fix: '실제 PIN 이면 지우고 서버에 두세요. 시험 값이면 그대로 두세요.', snippet: snip(ln, [[val, 'secret']]), human: true }); } else note('P-secret-placeholder', S.assignIgnoreValueWhy); continue; }
        if (secAllow.some((r) => r.test(val))) { note('P-secret-allow', '허용 목록(비밀 꼴)'); continue; }
        // 코드가 값을 변수·함수로 받는 모양(따옴표 안 글자가 식별자)은 비밀이 아님
        if (/^[A-Za-z_$][\w$.]*$/.test(val) && !/\d/.test(val) && val.length < 40) { note('P-secret-ident', '값이 이름(변수명)처럼 보임'); continue; }
        push({ rule: 'P-secret', sev: S.assignSev, line: n, title: S.title + ' — 이름=값 대입', why: S.why, fix: S.fix, snippet: snip(ln, [[val, 'secret']]), human: true });
      }
    }
  }

  // 2) 네트워크·저장소 (코드 파일만, 시험·데모 코드는 제외)
  const ext = path.extname(rel).slice(1).toLowerCase();
  if (!['js', 'mjs', 'cjs', 'html', 'htm'].includes(ext) || testLike) return out;
  const N = rules.network;
  const sinks = N.sinks.map((s) => Object.assign({}, s, { re: new RegExp(s.regex) }));
  const reLoad = new RegExp(N.loadAttributes.regex, 'g');
  const hints = N.localHints.regex.map((r) => new RegExp(r));
  const postHints = N.postHints.regex.map((r) => new RegExp(r));
  const reStud = new RegExp(N.studentVars.regex);
  const win = N.studentVars.windowLines;
  const senderRule = N.allowedSenders.find((a) => globMatch(a.glob, rel));
  const noSend = N.noSendPaths.find((a) => globMatch(a.glob, rel));
  const shareRule = N.allowedShare.find((a) => globMatch(a.glob, rel));
  const winText = (i, k) => code.slice(i, i + (k || win)).join(' ');

  for (let i = 0; i < code.length; i++) {
    const ln = code[i];
    if (!ln || !ln.trim() || ln.length > maxLen) continue;
    const n = i + 1;
    for (const s of sinks) {
      const m = s.re.exec(ln);
      if (!m) continue;
      if (s.id === 'N-fetch' && /(?:\basync\s+|^\s*(?:static\s+)?)fetch\s*\([^)]*\)\s*\{/.test(ln)) continue; // 함수 정의(호출 아님)
      const rest = ln.slice(m.index + m[0].length);
      const w = winText(i);
      const isSendWin = postHints.some((r) => r.test(w));
      const lit = /^\s*(['"`])((?:https?|wss?):\/\/[^'"`]*)/.exec(rest);
      const host = lit ? hostOf(lit[2].replace(/^ws/, 'http')) : '';
      let sendish = s.kind === 'send' || (s.kind === 'fetch' && isSendWin) || s.id === 'N-form' || s.id === 'N-mailto';
      const base = { rule: s.id, line: n, snippet: snip(ln) };

      // 학생 정보 변수가 보내는 요청 근처에 섞였는가(허용 주소여도 확인)
      if (sendish && s.id !== 'N-mailto') {
        const sm = reStud.exec(w);
        if (sm) push(Object.assign({}, base, { sev: '높음', title: '보내는 요청 근처에 학생 정보 변수(' + sm[0] + ')', why: '허용 주소로 가는 요청이라도 본문·주소에 별칭·사진 같은 학생 정보가 섞일 수 있어요(정적 추적이라 확정은 아님).', fix: '그 변수가 요청에 실제로 들어가는지 확인하고, 들어간다면 빼세요. 아니라면 변수 이름을 바꾸거나 rules.json studentVars 를 조정하세요.', human: true }));
      }
      out.sendHits.push({ line: n, id: s.id, send: sendish });

      if (noSend) {
        const sev = sendish || host ? '높음' : (s.kind === 'fetch' ? '중간' : '높음');
        push(Object.assign({}, base, { sev, title: '「' + s.title + '」 — 서버로 보내지 않기로 한 폴더에 있어요', why: noSend.이유, fix: '이 코드를 지우세요(이 도구는 고치지 않고 보고만 해요).' }));
        continue;
      }

      if (s.kind === 'fetch' || s.kind === 'send') {
        if (host) {
          const h = allowedHost(rules, host, rel);
          if (!h) {
            push(Object.assign({}, base, { sev: s.sev, title: s.title + ' — 허용 목록에 없는 주소(' + host + ')', why: s.why, fix: s.fix }));
          }
        } else if (s.kind === 'fetch' && !hints.some((r) => r.test(ln))) {
          const dyn = (N.allowedDynamicFetch || []).find((d) => globMatch(d.glob, rel));
          if (dyn) note('N-dynamic-fetch', dyn.이유); else push(Object.assign({}, base, { sev: '참고', title: s.title + ' — 주소가 변수라 어디로 가는지 정적 분석으로 알 수 없어요', why: '변수에 든 주소는 실행해 봐야 알 수 있어요.', fix: '주소 변수가 허용된 주소만 가리키는지 사람이 확인하세요.', human: true }));
        }
        if (sendish) {
          if (senderRule) {
            out.senders.push({ file: rel, line: n, id: s.id, why: senderRule.이유 });
            if (senderRule.sev) push(Object.assign({}, base, { rule: 'N-send-free', sev: senderRule.sev, title: '사용자가 적은 글이 서버로 나가는 길(' + rel + ')', why: senderRule.이유, fix: '화면에 「이름·학생 정보를 적지 마세요」 안내가 있는지, 서버가 어떻게 저장하는지 확인하세요.', human: true }));
          }
          else {
            push(Object.assign({}, base, { rule: 'N-send', sev: '중간', title: '데이터를 서버로 보내는 길(' + s.title + ') — allowedSenders 에 없음', why: '본문이 나가는 요청이에요. 무엇이 나가는지 사람이 확인한 곳만 allowedSenders 에 있어요.', fix: '무엇을 보내는지 확인하고, 문제 없으면 rules.json allowedSenders 에 이유와 함께 등록하세요.', human: true }));
          }
        }
        continue;
      }
      if (s.kind === 'iframe') {
        const w2 = winText(i, 2);
        const um = /src\s*=\s*["'](https?:\/\/[^"'$]+)/.exec(w2) || /src\s*=\s*['"]?\s*['"]?\s*(https?:\/\/[^"'?$]+)/.exec(w2);
        if (um) {
          const h = hostOf(um[1]);
          if (!allowedHost(rules, h, rel)) push(Object.assign({}, base, { sev: s.sev, title: s.title + ' — 허용 목록에 없는 주소(' + h + ')', why: s.why, fix: s.fix }));
        } else {
          const ai = (N.allowedIframes || []).find((d) => globMatch(d.glob, rel));
          if (ai && !ai.sev) { note('N-iframe-allowed', ai.이유); continue; }
          push(Object.assign({}, base, { sev: '참고', title: s.title + ' — 주소가 변수예요' + (ai ? ' [허용 목록: ' + ai.이유 + ']' : ''), why: '끼워 넣는 화면 주소를 정적 분석으로 알 수 없어요.', fix: '허용된 주소만 끼워 넣는지 확인하세요.', human: true }));
        }
        continue;
      }
      if (s.kind === 'always') {
        if (s.id === 'N-share' && shareRule) { push(Object.assign({}, base, { sev: shareRule.sev || s.sev, title: s.title, why: s.why + ' (' + shareRule.이유 + ')', fix: s.fix, human: true })); continue; }
        if (s.id === 'N-form' && /method\s*=\s*["']?dialog/i.test(ln)) continue;
        push(Object.assign({}, base, { sev: s.sev, title: s.title, why: s.why, fix: s.fix }));
        continue;
      }
      if (s.kind === 'load') {
        const um = /(https?:\/\/[^'"`\s)]+)/.exec(ln.slice(m.index));
        const h = um ? hostOf(um[1]) : '';
        if (!h || !allowedHost(rules, h, rel)) push(Object.assign({}, base, { sev: s.sev, title: s.title + (h ? ' (' + h + ')' : ''), why: s.why, fix: s.fix }));
      }
    }
    // 바깥 주소 불러오기(script/img/link/...)
    reLoad.lastIndex = 0;
    let lm;
    while ((lm = reLoad.exec(ln))) {
      const h = hostOf(lm[1]);
      if (!h) continue;
      if (/^(?:www\.)?w3\.org$|^schemas\./.test(h)) continue;
      if (!allowedHost(rules, h, rel)) {
        push({ rule: 'N-load', sev: N.loadAttributes.sev, line: n, title: N.loadAttributes.title + ' (' + h + ')', why: '화면이 열릴 때 그 서버로 접속해요(접속 기록·공급망 위험).', fix: '꼭 필요하면 allowedHosts 에 이유와 함께 등록하고, 아니면 파일을 저장소 안에 넣으세요.', snippet: snip(ln) });
      }
    }
    // 서버 주소 글자가 허용된 경로 밖에 직접 적힘 (script.google.com 처럼 paths 가 있는 주소)
    for (const um of ln.matchAll(/https?:\/\/[^'"`\s)<>]+/g)) {
      const h = hostOf(um[0]);
      if (!h || !hostRestrictedElsewhere(rules, h)) continue;
      if (allowedHost(rules, h, rel)) continue;
      if (reLoad.lastIndex && um[0] === (lm && lm[1])) continue;
      push({ rule: 'N-hostpath', sev: '중간', line: n, title: '서버 주소(' + h + ')가 학교 프로필 밖 코드에 직접 적혀 있어요', why: '서버 주소는 weather/schools 프로필에서만 정하는 게 학교 간 섞임을 막아요.', fix: '프로필(servers)에서 읽도록 바꾸거나, 이유와 함께 allowedHosts paths 에 등록하세요.', snippet: snip(ln), human: true });
    }
  }

  // 3) 사진·학생 데이터 저장
  const T = rules.storage;
  const reStore = new RegExp(T.storeRegex), rePhotoWord = new RegExp(T.photoWords, 'i');
  const ignoreLine = T.ignoreLineIf.map((x) => new RegExp(x.regex, 'i'));
  const ban = T.banPaths.find((b) => globMatch(b.glob, rel));
  const stAllowFor = (rule) => T.allow.find((a) => globMatch(a.glob, rel) && (!a.rules || a.rules.includes(rule)));
  const stPush = (rule, n, ln, title, why) => {
    const stAllow = stAllowFor(rule);
    let sev = ban ? '높음' : '중간';
    if (!ban && stAllow) {
      if (stAllow.sev) sev = stAllow.sev; else { note(rule, stAllow.이유); return; }
    }
    push({ rule, sev, line: n, title, why: why + (stAllow && !ban ? ' [허용 목록: ' + stAllow.이유 + ']' : ''), fix: ban ? '이 폴더에서는 사진 기능을 지워야 해요(이 도구는 고치지 않고 보고만 해요).' : '학생 얼굴·이름 사진을 저장하지 않는지 확인하세요. 괜찮으면 storage.allow 에 이유와 함께 등록하세요.', snippet: snip(ln), human: !ban });
  };
  for (let i = 0; i < code.length; i++) {
    const ln = code[i];
    if (!ln || !ln.trim() || ln.length > maxLen) continue;
    const n = i + 1;
    if (ignoreLine.some((r) => r.test(ln))) { note('S-ignored-line', '허용된 모양(JSON·SVG·옛 사진 정리)'); continue; }
    if (reStore.test(ln) && rePhotoWord.test(ln)) {
      stPush('S-store-photo', n, ln, '사진·그림 관련 변수가 브라우저 저장소 코드 근처에 있어요', '사진이 localStorage/IndexedDB/쿠키/캐시에 저장될 수 있어요.');
    }
    for (const a of T.photoApis) {
      if (new RegExp(a.regex).test(ln)) stPush(a.id, n, ln, a.title, '사진·학생 이미지를 읽거나 저장하는 데 쓰이는 API 예요.');
    }
  }
  // 서비스워커
  if (path.basename(rel) === 'sw.js') {
    const reF = new RegExp(T.serviceWorker.forbiddenWords, 'i');
    const dir = path.posix.dirname(rel) === '.' ? '' : path.posix.dirname(rel);
    for (let i = 0; i < code.length; i++) {
      if (code[i] && reF.test(code[i])) push({ rule: 'S-sw', sev: '중간', line: i + 1, title: '서비스워커에 학생·특수학급 관련 글자', why: T.serviceWorker.forbiddenWhy, fix: '캐시 대상에서 빼세요.', snippet: snip(code[i]), human: true });
    }
    if (dir === '' || dir === 'special' || 'special/'.startsWith(dir + '/')) {
      push({ rule: 'S-sw-scope', sev: '중간', line: 1, title: '서비스워커 범위가 special/ 폴더를 포함해요', why: '특수학급 화면 파일이 이 서비스워커 캐시에 들어가요.', fix: '범위를 좁히세요.' });
    }
  }
  return out;
}

// ───────────────────────── 저장소 전체 ─────────────────────────
export function schoolIds(rules) { return Object.keys(rules.schools).filter((k) => !k.startsWith('_')); }
export function schoolsOf(rel, rules) {
  const own = schoolIds(rules).filter((id) => anyGlob(rules.schools[id].paths, rel));
  return own.length ? own : schoolIds(rules);
}
function listFiles(root, rules) {
  let list = [];
  try {
    const o = execFileSync('git', ['-C', root, 'ls-files', '-co', '--exclude-standard', '-z'], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8');
    list = o.split('\0').filter(Boolean);
  } catch (e) {
    const walk = (d) => { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const r = d ? d + '/' + e.name : e.name; if (e.isDirectory()) { if (e.name !== '.git' && e.name !== 'node_modules') walk(r); } else list.push(r); } };
    walk('');
  }
  return list.filter((f) => fs.existsSync(path.join(root, f)) && !anyGlob(rules.scan.skipPaths, f));
}

function stripJsonComments(s) { return s; }
function readProfile(root, rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) return null;
  const t = fs.readFileSync(p, 'utf8');
  try {
    if (rel.endsWith('.json')) return JSON.parse(stripJsonComments(t));
    const m = /=\s*(\{[\s\S]*\})\s*;?\s*$/.exec(t);
    return m ? JSON.parse(m[1]) : null;
  } catch (e) { return null; }
}

export function auditProfiles(root, rules, files) {
  const F = [], PR = rules.profiles;
  const prof = {};
  for (const id of schoolIds(rules)) {
    const jf = rules.schools[id].profile;
    prof[id] = { json: readProfile(root, jf), js: readProfile(root, jf.replace(/\.json$/, '.js')), jsonFile: jf };
    if (!prof[id].json) F.push({ rule: 'PF-missing', sev: '참고', file: jf, line: 0, title: '학교 프로필 JSON 을 읽지 못했어요', why: '프로필이 없거나 형식이 달라 서버 주소 점검을 못 했어요.', fix: '파일 위치·형식을 확인하세요.', schools: [id], human: true });
  }
  const reKey = new RegExp(PR.keyPattern, 'i'), reScript = new RegExp(PR.scriptUrlPattern);
  for (const id of Object.keys(prof)) {
    const P = prof[id];
    if (!P.json) continue;
    const srv = P.json.servers || {};
    // 같은 학교 .js 와 .json 서버 칸이 같은지
    if (P.js && JSON.stringify(P.js.servers || {}) !== JSON.stringify(srv)) F.push({ rule: 'PF-js-json', sev: '중간', file: P.jsonFile, line: 0, title: '같은 학교의 .js 와 .json 서버 주소가 서로 달라요', why: '한쪽은 허브, 한쪽은 상황판이 읽어서 서로 다른 서버로 가게 돼요.', fix: '두 파일의 servers 를 같게 맞추세요.', schools: [id] });
    for (const k of PR.serverKeys) {
      const v = srv[k];
      if (!v) continue;
      if (!reScript.test(v)) {
        const h = hostOf(v);
        if (!allowedHost(rules, h, P.jsonFile)) F.push({ rule: 'PF-server-odd', sev: '중간', file: P.jsonFile, line: 0, title: 'servers.' + k + ' 가 허용 목록에 없는 주소(' + (h || '?') + ')', why: '프로필 서버 주소는 Apps Script 웹앱이어야 해요.', fix: '주소를 확인하세요.', schools: [id] });
      }
    }
    // 프로필 안에 키·토큰 꼴 이름/값
    const walk = (o, p) => { if (o && typeof o === 'object') for (const k of Object.keys(o)) walk(o[k], p + '.' + k); else if (typeof o === 'string') { if (reKey.test(p.split('.').pop()) || /AIza[0-9A-Za-z_-]{20,}|ghp_|sk-[A-Za-z0-9]{20,}/.test(o)) F.push({ rule: 'PF-key', sev: '높음', file: P.jsonFile, line: 0, title: '프로필에 키·토큰 꼴 칸(' + p + ')', why: PR.keyPattern, fix: '프로필에서 지우세요.', schools: [id] }); } };
    walk(P.json, '');
    if (id !== 'jeongmun' && P.json.msgboxSchool === '') F.push({ rule: 'PF-msgbox', sev: '중간', file: P.jsonFile, line: 0, title: '쪽지함 학교 구분 값(msgboxSchool)이 비어 있어요', why: '공용 쪽지함 서버에서 학교가 섞일 수 있어요.', fix: '학교 코드를 넣으세요.', schools: [id], human: true });
  }
  // 학교 간 섞임
  const ids = Object.keys(prof);
  for (const a of ids) for (const b of ids) {
    if (a >= b || !prof[a].json || !prof[b].json) continue;
    const sa = prof[a].json.servers || {}, sb = prof[b].json.servers || {};
    for (const k of Object.keys(sa)) {
      if (!sa[k] || sa[k] !== sb[k]) continue;
      if (PR.readOnlySharedKeys.includes(k)) { F.push({ rule: 'PF-shared-ro', sev: '참고', file: prof[b].jsonFile, line: 0, title: 'servers.' + k + ' 를 두 학교가 같이 써요(읽기 전용)', why: PR.readOnlySharedWhy, fix: '그대로 두어도 돼요.', schools: [a, b] }); continue; }
      const extra = [a, b].map((s) => s + ':msgboxSchool=' + JSON.stringify(prof[s].json.msgboxSchool || '')).join(', ');
      F.push({ rule: 'PF-shared-server', sev: '중간', file: prof[b].jsonFile, line: 0, title: 'servers.' + k + ' 가 ' + rules.schools[a].name + ' 와 ' + rules.schools[b].name + ' 에서 같은 서버예요', why: '두 학교 자료가 한 서버(Apps Script)에 모여요. 서버가 학교별로 나눠 저장·접근 제한하는지 확인이 필요해요. (' + extra + ')', fix: '의도한 공용 서버라면 서버 코드가 학교 값으로 구분하는지 확인하고, 아니면 학교별 서버로 나누세요.', schools: [a, b], human: true });
    }
  }
  // 허브·통계 전송 파일에 학생 정보 변수
  const reHub = new RegExp(PR.hubForbiddenVars);
  for (const f of PR.hubFiles) {
    if (!fs.existsSync(path.join(root, f))) continue;
    const t = fs.readFileSync(path.join(root, f), 'utf8'), cl = codeLines(t, f);
    cl.forEach((ln, i) => {
      if (!ln || ln.length > 4000) return;
      const m = reHub.exec(ln);
      if (m) F.push({ rule: 'PF-hub-var', sev: /body|stringify|action\s*:/.test(ln) ? '높음' : '참고', file: f, line: i + 1, title: '허브·통계 전송 파일에 학생 정보 변수 이름(' + m[0] + ')', why: '이 파일은 서버로 보내는 코드예요. 학생 정보가 body 에 담기면 안 돼요.', fix: '변수가 전송 내용에 들어가는지 확인하고 빼세요.', snippet: snip(ln), schools: schoolIds(rules), human: true });
    });
  }
  return F;
}

function resolveLocal(from, spec) {
  spec = spec.split('#')[0].split('?')[0];
  if (!spec || /^(?:[a-z]+:)?\/\//i.test(spec) || spec.startsWith('data:')) return null;
  if (!spec.startsWith('.') && !spec.startsWith('/')) spec = './' + spec;
  const r = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  return r.startsWith('..') ? null : r;
}
export function reachable(root, entry) {
  const seen = new Set(), q = [entry];
  while (q.length) {
    const f = q.shift();
    if (seen.has(f)) continue;
    const p = path.join(root, f);
    if (!fs.existsSync(p) || !/\.(?:html?|m?js)$/.test(f)) { if (fs.existsSync(p)) seen.add(f); continue; }
    seen.add(f);
    const t = fs.readFileSync(p, 'utf8');
    const specs = [];
    for (const m of t.matchAll(/<script\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/gi)) specs.push(m[1]);
    for (const m of t.matchAll(/\bimport\s+(?:[^'";]*?\sfrom\s+)?["'](\.[^"']+)["']/g)) specs.push(m[1]);
    for (const m of t.matchAll(/\bimport\(\s*["'](\.[^"']+)["']/g)) specs.push(m[1]);
    for (const s of specs) { const r = resolveLocal(f, s); if (r) q.push(r); }
  }
  return [...seen];
}

function walkDirs(root, glob) {
  // glob 의 마지막 칸에만 * 를 허용(예: tray/photos_*)
  const parts = glob.split('/');
  let cur = [''];
  for (const part of parts) {
    const next = [];
    for (const c of cur) {
      const dir = path.join(root, c);
      if (part.includes('*')) {
        if (!fs.existsSync(dir)) continue;
        const re = globToRe(part);
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory() && re.test(e.name)) next.push(c ? c + '/' + e.name : e.name);
      } else if (fs.existsSync(path.join(dir, part))) next.push(c ? c + '/' + part : part);
    }
    cur = next;
  }
  return cur;
}
export function auditPhotoFolders(root, rules) {
  const F = [], PF = rules.photoFolders;
  const reHint = new RegExp(PF.nameHints, 'i'), reMk = new RegExp(PF.exifMakers);
  const dirs = new Set();
  for (const g of PF.globs) for (const d of walkDirs(root, g)) dirs.add(d);
  for (const d of dirs) {
    const abs = path.join(root, d);
    let st; try { st = fs.statSync(abs); } catch (e) { continue; }
    if (!st.isDirectory()) continue;
    const files = [];
    const walk = (dd, rel) => { for (const e of fs.readdirSync(dd, { withFileTypes: true })) { if (e.isDirectory()) walk(path.join(dd, e.name), rel + e.name + '/'); else if (/\.(?:jpe?g|png|webp|gif|heic)$/i.test(e.name)) files.push({ abs: path.join(dd, e.name), rel: rel + e.name, size: fs.statSync(path.join(dd, e.name)).size }); } };
    walk(abs, '');
    if (!files.length) continue;
    const total = files.reduce((a, f) => a + f.size, 0);
    let cam = 0, hint = 0; const camS = [], hintS = [];
    for (const f of files) {
      if (reHint.test(f.rel)) { hint++; if (hintS.length < 3) hintS.push(f.rel); }
      if (/\.jpe?g$/i.test(f.rel)) {
        try {
          const fd = fs.openSync(f.abs, 'r'), b = Buffer.alloc(Math.min(65536, f.size)); fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd);
          const head = b.toString('latin1');
          if (head.includes('Exif') && (reMk.test(head) || head.includes('GPS'))) { cam++; if (camS.length < 3) camS.push(f.rel); }
        } catch (e) { /* 읽기 실패는 넘김 */ }
      }
    }
    const sch = schoolsOf(d + '/x', rules);
    const mb = (total / 1048576).toFixed(1);
    F.push({ rule: 'R-photofolder', sev: cam ? '중간' : '참고', file: d + '/', line: 0, title: '사진 폴더 — 사람 확인 필요(그림 ' + files.length + '장, ' + mb + 'MB)', why: '이 폴더에 학생 얼굴·이름이 보이는 사진이 섞여 있지 않은지는 도구가 알 수 없어요(공개 저장소라 누구나 볼 수 있어요).' + (cam ? ' 카메라로 찍은 원본 흔적(EXIF 제조사·GPS)이 있는 파일 ' + cam + '장: ' + camS.join(', ') + '.' : '') + (hint ? ' 파일 이름에 사람·카메라 단서가 있는 것 ' + hint + '장: ' + hintS.join(', ') + '.' : ''), fix: '폴더 그림을 한 번 훑어 보고, 학생이 나온 사진이 있으면 지우세요(커밋 기록에도 남으니 사용자와 상의).', snippet: '', schools: sch, human: true });
  }
  return F;
}

export function auditHistory(root, rules) {
  const F = [], H = rules.history;
  const git = (args) => execFileSync('git', ['-C', root, ...args], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8');
  for (const p of H.patterns) {
    let o = '';
    try { o = git(['log', '--all', '-G' + p.regex, '--format=@%h', '--name-only', '--', '.', H.excludePathspec]); } catch (e) { continue; }
    const hits = {}; let cur = '';
    for (const l of o.split('\n')) { if (l.startsWith('@')) cur = l.slice(1); else if (l.trim() && cur) (hits[l] = hits[l] || new Set()).add(cur); }
    for (const [f, cs] of Object.entries(hits)) {
      if (/\.(?:png|jpe?g|webp|gif|mp3|mp4|woff2?)$/i.test(f) || anyGlob(rules.scan.skipPaths, f)) continue;
      F.push({ rule: 'H-secret', sev: '중간', file: f, line: 0, title: '커밋 기록에 ' + p.name + ' 꼴이 남아 있어요', why: '현재 파일에서는 지워졌어도 git 기록에는 남아 누구나 볼 수 있어요. 시험용 가짜 값일 수도 있어요(사람 확인).', fix: '실제 키라면 폐기(재발급)하세요. 기록 지우기는 사용자와 상의.', snippet: 'commits: ' + [...cs].slice(0, 4).join(', '), human: true });
    }
  }
  try {
    const names = new Set(git(['log', '--all', '--name-only', '--format=']).split('\n').filter(Boolean));
    const res = H.deletedSecretFileNames.map((r) => new RegExp(r, 'i'));
    for (const f of names) if (res.some((r) => r.test(f)) && !anyGlob(rules.scan.skipPaths, f)) F.push({ rule: 'H-secretfile', sev: '중간', file: f, line: 0, title: '커밋 기록에 비밀 파일 이름이 있어요', why: '.env·키 파일이 한 번이라도 올라갔는지 확인이 필요해요.', fix: '내용을 확인하고 실제 키였다면 폐기하세요.', snippet: '', human: true });
  } catch (e) { /* 무시 */ }
  return F;
}

export function runAudit(root, rules, opts) {
  opts = opts || {};
  const ctx = { allowed: new Map() };
  const files = listFiles(root, rules);
  let findings = [], senders = [], scanned = 0;
  const sendByFile = {};
  for (const rel of files) {
    if (!isTextFile(rel, rules)) {
      const sf = secretFileFinding(rel, rules);
      if (sf) { sf.schools = schoolsOf(rel, rules); findings.push(sf); }
      continue;
    }
    let st; try { st = fs.statSync(path.join(root, rel)); } catch (e) { continue; }
    if (st.size > rules.scan.maxFileBytes) continue;
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    scanned++;
    const r = auditText(rel, text, rules, ctx);
    const sch = schoolsOf(rel, rules);
    for (const f of r.findings) { f.schools = f.schools || sch; findings.push(f); }
    for (const s of r.senders) { s.schools = sch; senders.push(s); }
    sendByFile[rel] = r.sendHits;
  }
  findings.push(...auditProfiles(root, rules, files));
  findings.push(...auditPhotoFolders(root, rules));
  // 진입 화면이 불러오는 파일 따라가기(정적 추적)
  const traces = [];
  for (const ep of rules.network.entryPoints) {
    if (!fs.existsSync(path.join(root, ep.html))) continue;
    const reach = reachable(root, ep.html);
    traces.push({ name: ep.name, html: ep.html, files: reach });
    const reForb = rules.network.forbiddenScriptsInEntry;
    for (const f of reach) {
      const bn = path.basename(f);
      if (reForb.some((w) => bn.includes(w))) findings.push({ rule: 'N-entry-forbidden', sev: '높음', file: f, line: 0, title: ep.name + ' 화면이 보내기 기능 파일(' + bn + ')을 불러와요', why: '이 화면은 사용 기록·방문 수·의견·쪽지 같은 전송 기능을 붙이지 않기로 했어요.', fix: '해당 script/import 를 빼세요(보고만 해요).', schools: [ep.school] });
      const pm = /^weather\/schools\/([a-z0-9_-]+)\.js$/.exec(f);
      if (pm && pm[1] !== ep.school && rules.schools[pm[1]]) findings.push({ rule: 'PF-cross-profile-load', sev: '참고', file: ep.html, line: 0, title: ep.name + ' 화면이 다른 학교(' + rules.schools[pm[1]].name + ') 프로필 파일도 불러와요', why: '그 프로필에는 ' + rules.schools[pm[1]].name + ' 서버 주소가 들어 있어요. school.js 가 학교를 골라 쓰고 이 화면에는 전송 코드가 없지만, 학교 선택(?school=)이 잘못되면 다른 학교 값이 쓰일 수 있어요.', fix: '필요한 학교 프로필만 불러오게 하거나, 그대로 두려면 학교 선택 코드(weather/js/school.js)를 확인하세요.', schools: [ep.school], human: true });
      const hits = (sendByFile[f] || []).filter((h) => h.send);
      if (hits.length && !f.startsWith(path.posix.dirname(ep.html) + '/')) findings.push({ rule: 'N-entry-send', sev: '참고', file: f, line: hits[0].line, title: ep.name + ' 화면이 불러오는 파일에 보내기 코드가 있어요(' + hits.length + '곳)', why: '실제로 이 화면에서 호출되는지는 정적 분석으로 알 수 없어요.', fix: '호출되지 않는지(설정으로 꺼져 있는지) 확인하세요.', schools: [ep.school], human: true });
    }
  }
  if (opts.history) findings.push(...auditHistory(root, rules));
  // 사용자 지정 끄기
  const ign = (rules.ignoreFindings || []).filter((x) => !x.disabled);
  if (ign.length) findings = findings.filter((f) => !ign.some((x) => (x.rule === f.rule) && (!x.glob || globMatch(x.glob, f.file))));
  // 같은 규칙·파일·줄·제목 중복 제거
  const seen = new Set();
  findings = findings.filter((f) => { const k = [f.rule, f.file, f.line, f.title].join('|'); if (seen.has(k)) return false; seen.add(k); return true; });
  findings.sort((a, b) => SEV_ORDER[b.sev] - SEV_ORDER[a.sev] || (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
  return { findings, senders, allowed: ctx.allowed, scanned, files: files.length, traces };
}

// ───────────────────────── 보고서 ─────────────────────────
export function grade(findings, school) {
  const mine = findings.filter((f) => f.schools.includes(school));
  const c = { '높음': 0, '중간': 0, '참고': 0 };
  mine.forEach((f) => c[f.sev]++);
  return { counts: c, label: c['높음'] ? '위험' : c['중간'] ? '주의' : '합격' };
}
function group(list) {
  const g = new Map();
  for (const f of list) { const k = f.rule + '|' + f.title.replace(/\(.*?\)|\[.*?\]/g, ''); if (!g.has(k)) g.set(k, { first: f, items: [] }); g.get(k).items.push(f); }
  return [...g.values()];
}
const loc = (f) => f.file + (f.line ? ':' + f.line : '');

export function buildReport(res, rules, opt) {
  const { findings } = res, schools = opt.schools;
  const L = [];
  const today = opt.date || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  L.push('# 개인정보 점검 보고서', '');
  L.push('- 점검일: ' + today + (opt.commit ? ' · 기준 커밋 ' + opt.commit : '') + ' · 검사한 글 파일 ' + res.scanned + '개 · 커밋 기록 검사: ' + (opt.history ? '함' : '안 함(--history 로 켬)'));
  L.push('- 정적 분석이라 완벽하지 않아요(맨 아래 「한계」 참고). 값은 가려서(마스킹) 적었고, 이 보고서에 실제 개인정보는 없어요.', '');
  L.push('## 1. 종합 한 장', '');
  L.push('| 학교 | 판정 | 높음 | 중간 | 참고 |', '|---|---|---|---|---|');
  for (const s of schools) { const g = grade(findings, s); L.push(`| ${rules.schools[s].name} | **${g.label}** | ${g.counts['높음']} | ${g.counts['중간']} | ${g.counts['참고']} |`); }
  L.push('', '판정: 높음이 하나라도 있으면 **위험**(올리기 전에 막힘), 중간이 있으면 **주의**, 둘 다 없으면 **합격**. 공용 코드의 항목은 두 학교 모두에 셈해요.', '');

  const scoped = findings.filter((f) => f.schools.some((s) => schools.includes(s)));
  const sectionOf = (f) => (f.schools.length === schoolIds(rules).length ? '공용' : f.schools[0]);
  const sevBlock = (sev, title) => {
    const list = scoped.filter((f) => f.sev === sev);
    L.push('## ' + title + ' (' + list.length + ')', '');
    if (!list.length) { L.push('없어요.', ''); return; }
    for (const sec of ['공용', ...schoolIds(rules)]) {
      const part = list.filter((f) => sectionOf(f) === sec);
      if (!part.length) continue;
      L.push('### ' + (sec === '공용' ? '공용 코드(두 학교 모두)' : rules.schools[sec].name + ' 전용'), '');
      for (const g of group(part)) {
        const f = g.first;
        L.push(`**[${sev}] ${f.title}** — ${g.items.length}곳`);
        L.push('- 이유: ' + f.why);
        L.push('- 고치는 법: ' + f.fix);
        const show = g.items.slice(0, sev === '높음' ? 40 : 12);
        for (const it of show) L.push('  - `' + loc(it) + '`' + (it.snippet ? ' — `' + it.snippet.replace(/`/g, "'") + '`' : ''));
        if (g.items.length > show.length) L.push('  - … 외 ' + (g.items.length - show.length) + '곳');
        L.push('');
      }
    }
  };
  sevBlock('높음', '2. 위험(높음) 항목 상세');
  sevBlock('중간', '3. 주의(중간) 항목 상세');

  const info = scoped.filter((f) => f.sev === '참고');
  L.push('## 4. 참고 (' + info.length + ')', '');
  for (const g of group(info)) { L.push(`- **${g.first.title}** — ${g.items.length}곳: ` + g.items.slice(0, 6).map((i) => '`' + loc(i) + '`').join(', ') + (g.items.length > 6 ? ' 외 ' + (g.items.length - 6) + '곳' : '') + (g.first.why ? ' · ' + (g.first.why.length > 110 ? g.first.why.slice(0, 110) + '…' : g.first.why) : '')); }
  L.push('');

  const human = []; const hs = new Set();
  for (const f of scoped) if (f.human) { const k = f.rule + '|' + f.file + '|' + f.title.replace(/\(.*?\)/g, ''); if (!hs.has(k)) { hs.add(k); human.push(f); } }
  L.push('## 5. 사람이 확인해야 하는 것 (' + human.length + ')', '');
  L.push('도구가 맞는지 틀린지 확정할 수 없는 항목이에요. 한 줄씩 훑어보세요.', '');
  human.sort((a, b) => SEV_ORDER[b.sev] - SEV_ORDER[a.sev]);
  for (const f of human.slice(0, 80)) L.push(`- [ ] [${f.sev}] \`${loc(f)}\` — ${f.title}`);
  if (human.length > 80) L.push('- … 외 ' + (human.length - 80) + '건');
  L.push('');

  const sendersSc = res.senders.filter((s) => s.schools.some((x) => schools.includes(x)));
  L.push('## 6. 허용 목록으로 통과시킨 「데이터가 나가는 길」 (' + sendersSc.length + '곳)', '');
  L.push('rules.json allowedSenders 에 이유가 적힌 파일만 보내기가 허용돼요. 내용이 바뀌면(특히 body) 다시 확인하세요.', '');
  const sf = {}; for (const s of sendersSc) (sf[s.file] = sf[s.file] || { why: s.why, lines: [] }).lines.push(s.line);
  L.push('| 파일 | 줄 | 허용 이유 |', '|---|---|---|');
  for (const [f, v] of Object.entries(sf)) L.push(`| \`${f}\` | ${v.lines.join(', ')} | ${v.why} |`);
  L.push('');
  if (res.traces.length) {
    L.push('### 진입 화면이 불러오는 파일(정적 추적)', '');
    for (const t of res.traces) L.push(`- ${t.name} (\`${t.html}\`): ${t.files.length}개 파일 — ` + t.files.map((f) => '`' + f + '`').join(', '));
    L.push('');
  }
  L.push('## 7. 허용 목록·규칙 예외로 걸러진 것', '');
  L.push('| 규칙 | 걸러진 수 | 이유 |', '|---|---|---|');
  for (const [id, v] of [...res.allowed.entries()].sort()) L.push(`| ${id} | ${v.n} | ${v.why} |`);
  L.push('');
  L.push('## 8. 한계', '');
  L.push('- 정적 분석: 코드를 실행하지 않고 글자 모양만 봐요. 주소·변수를 이어 붙여 만드는 요청, 난독화, 서버 쪽 코드(Apps Script 안)는 못 봐요.');
  L.push('- 학생 정보 추적은 「요청 근처 몇 줄에 별칭·사진 같은 이름이 있는가」만 봐요. 변수 이름을 바꾸면 놓칠 수 있어요.');
  L.push('- 사진 폴더는 파일 이름·카메라 흔적(EXIF)만 봐요. 얼굴이 있는지는 사람이 봐야 해요.');
  L.push('- 한글 실명 탐지는 ‘학생·선생님·이름’ 곁의 글자 모양만 봐서 오탐·미탐이 있어요.');
  L.push('- 커밋 기록은 `--history` 로 몇 가지 패턴만 점검해요.', '');
  return L.join('\n');
}

// ───────────────────────── 실행 ─────────────────────────
function parseArgs(argv) {
  const o = { school: 'all', md: '', history: false, quiet: false, failOn: '높음', root: '', rules: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--school') o.school = argv[++i];
    else if (a === '--md') o.md = argv[++i];
    else if (a === '--history') o.history = true;
    else if (a === '--quiet') o.quiet = true;
    else if (a === '--fail-on') o.failOn = argv[++i];
    else if (a === '--root') o.root = argv[++i];
    else if (a === '--rules') o.rules = argv[++i];
    else if (a === '-h' || a === '--help') o.help = true;
    else { console.error('모르는 옵션: ' + a); o.bad = true; }
  }
  return o;
}

export function main(argv) {
  const o = parseArgs(argv);
  if (o.help || o.bad) {
    console.log('사용: node tools/privacy-audit/audit.mjs [--school baebong|jeongmun|all] [--md 저장파일.md] [--history] [--quiet] [--fail-on 높음|중간|없음]');
    return o.bad ? 2 : 0;
  }
  const rules = loadRules(o.rules);
  const root = path.resolve(o.root || path.join(HERE, '..', '..'));
  const all = schoolIds(rules);
  if (o.school !== 'all' && !all.includes(o.school)) { console.error('학교는 ' + all.join('|') + '|all 중 하나여야 해요.'); return 2; }
  const schools = o.school === 'all' ? all : [o.school];
  const res = runAudit(root, rules, { history: o.history });
  let commit = '';
  try { commit = execFileSync('git', ['-C', root, 'rev-parse', '--short', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { /* git 없음 */ }
  const md = buildReport(res, rules, { schools, history: o.history, commit });
  if (o.md) { fs.mkdirSync(path.dirname(path.resolve(o.md)), { recursive: true }); fs.writeFileSync(o.md, md); }
  const mine = res.findings.filter((f) => f.schools.some((s) => schools.includes(s)));
  if (o.quiet) {
    console.log('개인정보 점검 요약');
    for (const s of schools) { const g = grade(res.findings, s); console.log(`  ${rules.schools[s].name}: ${g.label} (높음 ${g.counts['높음']} · 중간 ${g.counts['중간']} · 참고 ${g.counts['참고']})`); }
    for (const f of mine.filter((x) => x.sev === '높음').slice(0, 30)) console.log(`  [높음] ${loc(f)} — ${f.title}\n         이유: ${f.why}\n         고치는 법: ${f.fix}`);
    if (o.md) console.log('  전체 보고서: ' + o.md);
  } else console.log(md);
  const lim = SEV_ORDER[o.failOn] || 99;
  const bad = mine.some((f) => SEV_ORDER[f.sev] >= lim);
  if (bad && o.quiet) console.log('\n※ 「' + o.failOn + '」 이상 항목이 있어 실패로 처리해요. 전체 내용: node tools/privacy-audit/audit.mjs');
  return bad ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exit(main(process.argv.slice(2)));
