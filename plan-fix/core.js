// 작년 계획서 고치기 — 한글 문서(hwpx)에서 글자만 바꾸고 나머지는 그대로 두는 부분이에요.
// 인터넷도 AI도 쓰지 않아요. 브라우저와 node 양쪽에서 돌아요.
(function (root) {
  'use strict';
  class DocError extends Error { constructor(code) { super(code); this.code = code; } }

  /* ---------- 1. 압축 파일 열고 닫기 ---------- */
  const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  const inflate = b => pipe(b, new DecompressionStream('deflate-raw'));
  const deflate = b => pipe(b, new CompressionStream('deflate-raw'));
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

  function openZip(buf) {
    const u = new Uint8Array(buf), v = new DataView(buf);
    if (u.length > 8 && u[0] === 0xD0 && u[1] === 0xCF && u[2] === 0x11 && u[3] === 0xE0) throw new DocError('hwp');
    if (u.length < 22 || u[0] !== 0x50 || u[1] !== 0x4B) throw new DocError('not-hwpx');
    let e = u.length - 22;
    const stop = Math.max(0, u.length - 22 - 65535);
    while (e >= stop && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < stop) throw new DocError('broken');
    const files = [], dec = new TextDecoder();
    let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new DocError('broken');
      const nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), size = v.getUint32(p + 20, true);
      const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
      files.push({
        name: dec.decode(u.subarray(p + 46, p + 46 + nl)), nameRaw: u.slice(p + 46, p + 46 + nl), flag: v.getUint16(p + 8, true) & 0x0800,
        method: v.getUint16(p + 10, true), time: v.getUint32(p + 12, true), crc: v.getUint32(p + 16, true), raw: u.slice(s, s + size), size: v.getUint32(p + 24, true),
      });
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return files;
  }
  async function readText(f) {
    if (f.method !== 0 && f.method !== 8) throw new DocError('broken');
    return new TextDecoder('utf-8', { ignoreBOM: true }).decode(f.method ? await inflate(f.raw) : f.raw);
  }
  async function writeText(f, text) {
    const b = new TextEncoder().encode(text);
    return { ...f, crc: crc32(b), size: b.length, raw: f.method ? await deflate(b) : b };
  }
  function makeZip(files) {
    const parts = [], tail = [];
    let at = 0, tailLen = 0;
    const fill = (len, list) => { const h = new Uint8Array(len), d = new DataView(h.buffer); for (const [o, x, n] of list) n === 4 ? d.setUint32(o, x, true) : d.setUint16(o, x, true); return h; };
    for (const f of files) {
      const nl = f.nameRaw.length, zl = f.raw.length;
      parts.push(fill(30, [[0, 0x04034b50, 4], [4, 20, 2], [6, f.flag, 2], [8, f.method, 2], [10, f.time, 4], [14, f.crc, 4], [18, zl, 4], [22, f.size, 4], [26, nl, 2]]), f.nameRaw, f.raw);
      tail.push(fill(46, [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, f.flag, 2], [10, f.method, 2], [12, f.time, 4], [16, f.crc, 4], [20, zl, 4], [24, f.size, 4], [28, nl, 2], [42, at, 4]]), f.nameRaw);
      at += 30 + nl + zl; tailLen += 46 + nl;
    }
    const end = fill(22, [[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, tailLen, 4], [16, at, 4]]);
    const all = [...parts, ...tail, end], out = new Uint8Array(at + tailLen + 22);
    let o = 0;
    for (const x of all) { out.set(x, o); o += x.length; }
    return out;
  }

  /* ---------- 2. 글자마다 원본의 어느 자리인지 적어 두며 읽기 ---------- */
  const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
  const unesc = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, k) => k[0] === '#' ? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1)) : (ENT[k] || m));
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const INLINE = { tab: '\t', lineBreak: '\n', fwSpace: '\u3000', nbSpace: '\u00a0', hyphen: '-' };

  // 줄(문단) 하나: text=보이는 글, pos[i]=[원본 시작, 원본 끝] 또는 null(탭 같은 표시), segs=줄 자리 정보가 있는 곳
  function readSection(xml, sec, lines) {
    const re = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<[?!][^>]*>|<\/([^>\s]+)\s*>|<([^\s\/>]+)((?:\s+[^\s=>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
    const blocks = [], stack = [{ kind: 'root', out: blocks }], ps = [];
    let inT = 0, hide = 0, segAt = -1;
    const attr = (s, k) => { const m = new RegExp('\\b' + k + '="([^"]*)"').exec(s || ''); return m ? +m[1] : NaN; };
    const top = k => { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].kind === k) return stack[i]; };
    for (let m; (m = re.exec(xml));) {
      const name = (m[1] || m[2] || '').replace(/^.*:/, ''), p = ps[ps.length - 1];
      if (m[2]) {
        const open = !m[4];
        if (name === 'p' && open) {
          const line = { id: lines.length, sec, text: '', pos: [], segs: [], up: p ? p.id : -1, link: false };
          lines.push(line); ps.push(line); stack.push({ kind: 'p', out: [] });
        } else if (name === 'tbl' && open) stack.push({ kind: 'tbl', rows: [] });
        else if (name === 'tc' && open) stack.push({ kind: 'tc', out: [], r: 0, c: 0, rs: 1, cs: 1 });
        else if (name === 'cellAddr') { const t = top('tc'); if (t) { t.c = attr(m[3], 'colAddr'); t.r = attr(m[3], 'rowAddr'); } }
        else if (name === 'cellSpan') { const t = top('tc'); if (t) { t.cs = attr(m[3], 'colSpan') || 1; t.rs = attr(m[3], 'rowSpan') || 1; } }
        else if (name === 't' && open) inT++;
        else if (name === 'linesegarray' && p) { if (open) segAt = m.index; else p.segs.push([m.index, re.lastIndex]); }
        else if (name === 'fieldBegin' && p && /type="HYPERLINK"/.test(m[3])) p.link = true;
        else if (name === 'hiddenComment' && open) hide++; // 숨은 설명은 건드리지 않아요.
        else if (inT && p && !hide && INLINE[name]) { p.text += INLINE[name]; p.pos.push(null); }
      } else if (m[1]) {
        if (name === 'p') { // 표가 든 문단은 글을 먼저 놓고 표를 이어 놓아요.
          const done = stack.pop(), line = ps.pop(), box = stack[stack.length - 1];
          (box.out || box.rows).push({ line: line.id }, ...done.out);
        } else if (name === 'tc') { const t = stack.pop(), b = top('tbl'); if (b) b.rows.push(t); }
        else if (name === 'tbl') { const t = stack.pop(), b = stack[stack.length - 1]; (b.out || b.rows).push({ table: t.rows.filter(x => x.kind === 'tc') }); }
        else if (name === 't') inT--;
        else if (name === 'linesegarray' && p && segAt >= 0) { p.segs.push([segAt, re.lastIndex]); segAt = -1; }
        else if (name === 'hiddenComment') hide--;
      } else if (m[5] !== undefined && inT && p && !hide) {
        const cr = /&(?:#x?[0-9a-f]+|\w+);|[\s\S]/gi;
        for (let c; (c = cr.exec(m[5]));) {
          const s = unesc(c[0]), at = m.index + c.index, z = at + c[0].length;
          for (let i = 0; i < s.length; i++) p.pos.push(i ? [z, z] : [at, z]);
          p.text += s;
        }
      }
    }
    return blocks;
  }

  async function open(buf) {
    const files = openZip(buf), mf = files.find(f => f.name === 'META-INF/manifest.xml');
    if (mf && /encryption-data/.test(await readText(mf))) throw new DocError('locked');
    const secs = files.filter(f => /^Contents\/section\d+\.xml$/.test(f.name)).sort((a, b) => a.name.match(/\d+/)[0] - b.name.match(/\d+/)[0]);
    if (!secs.length) throw new DocError('not-hwpx');
    const doc = { files, secs: [], lines: [], blocks: [] };
    for (const f of secs) { const xml = await readText(f); for (const b of readSection(xml, doc.secs.length, doc.lines)) doc.blocks.push(b); doc.secs.push({ name: f.name, xml }); }
    return doc;
  }

  /* ---------- 3. 날짜와 쉬는 날 ---------- */
  const DAY = 864e5, WD = '일월화수목금토';
  const D = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
  const iso = t => t.toISOString().slice(0, 10);
  const real = (y, m, d) => { const t = D(y, m, d); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t : null; };
  const wd = t => WD[t.getUTCDay()];
  const holiCache = {};
  // 2026년부터 노동절(5. 1.)과 제헌절(7. 17.)도 공휴일이에요. 음력은 브라우저 달력으로 계산해요. 임시공휴일·선거일은 몰라요.
  function holidays(y) {
    if (holiCache[y]) return holiCache[y];
    const list = [[1, 1, '새해 첫날', ''], [3, 1, '삼일절', '주말'], [5, 5, '어린이날', '주말'], [6, 6, '현충일', ''], [8, 15, '광복절', '주말'], [10, 3, '개천절', '주말'], [10, 9, '한글날', '주말'], [12, 25, '성탄절', '주말'],
      ...(y >= 2026 ? [[5, 1, '노동절', '주말'], [7, 17, '제헌절', '주말']] : [])].map(([m, d, n, sub]) => ({ ds: [D(y, m, d)], n, sub }));
    try {
      const f = new Intl.DateTimeFormat('en-u-ca-dangi', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
      if (f.resolvedOptions().calendar === 'dangi') for (let t = D(y, 1, 1); t.getUTCFullYear() === y; t = new Date(+t + DAY)) {
        const s = f.format(t), three = [new Date(+t - DAY), t, new Date(+t + DAY)];
        if (s === '1/1') list.push({ ds: three, n: '설 연휴', sub: '일요일' });
        if (s === '8/15') list.push({ ds: three, n: '추석 연휴', sub: '일요일' });
        if (s === '4/8') list.push({ ds: [t], n: '부처님오신날', sub: '주말' });
      }
    } catch (e) { /* 음력을 모르는 브라우저면 양력 공휴일만 알려요 */ }
    const h = {}, n = {};
    list.sort((a, b) => a.ds[0] - b.ds[0]);
    for (const g of list) for (const t of g.ds) { const k = iso(t); n[k] = (n[k] || 0) + 1; h[k] = h[k] ? h[k] + '·' + g.n : g.n; }
    const made = new Set();
    for (const g of list) {
      const both = g.ds.find(t => n[iso(t)] > 1); // 공휴일끼리 겹친 날은 대체공휴일이 하루만 생겨요.
      const hit = g.sub && g.ds.some(t => t.getUTCDay() === 0 || (g.sub === '주말' && t.getUTCDay() === 6));
      if (!hit && !(both && g.sub && !made.has(iso(both)))) continue;
      if (both) made.add(iso(both));
      let t = new Date(+g.ds[g.ds.length - 1] + DAY);
      while (h[iso(t)] || t.getUTCDay() % 6 === 0) t = new Date(+t + DAY);
      h[iso(t)] = g.n.replace(' 연휴', '') + ' 대체공휴일';
    }
    return (holiCache[y] = h);
  }
  const offReason = t => holidays(t.getUTCFullYear())[iso(t)] || (t.getUTCDay() === 6 ? '토요일' : t.getUTCDay() === 0 ? '일요일' : '');
  const sameDate = (t, y) => real(y, t.getUTCMonth() + 1, t.getUTCDate()) || D(y, 2, 28);
  // 작년과 같은 요일이 되게, 가장 가까운 날로 옮겨요. 2026. 5. 15.(금) → 2027. 5. 14.(금)
  function sameWeekday(t, y) {
    const n = sameDate(t, y);
    let k = (t.getUTCDay() - n.getUTCDay() + 7) % 7;
    if (k > 3) k -= 7;
    return new Date(+n + k * DAY);
  }

  /* ---------- 4. 바꿀 곳 찾기 ---------- */
  const DATE = new RegExp([
    // 2026. 5. 15.(금) / 2026.05.15 / 2026-05-15 / '26. 5. 15.
    "(?<![\\d.])(?<y>20\\d\\d|['’‘]\\d\\d)(?<s1>\\s*[.\\-/]\\s*)(?<m>\\d{1,2})(?<s2>\\s*[.\\-/]\\s*)(?<d>\\d{1,2})(?!\\d)(?<e>\\.?)(?:(?<w1>\\s*[(（]\\s*)(?<w>[월화수목금토일])(?=(?:요일)?\\s*[)）]))?",
    // 2026년 5월 15일(금) / 5월 15일
    "(?<![\\d.])(?:(?<y2>20\\d\\d|['’‘]?\\d\\d)(?<t1>\\s*년\\s*))?(?<m2>\\d{1,2})(?<t2>\\s*월\\s*)(?<d2>\\d{1,2})(?<e2>\\s*일)(?:(?<w3>\\s*[(（]?\\s*)(?<w2>[월화수목금토일])(?=요일|\\s*[)）]))?",
    // 5. 15.(금) / 5/15(금) : 해가 없으면 요일이 붙은 것만 날짜로 봐요.
    "(?<![\\d.\\-/])(?<m3>\\d{1,2})(?<u2>\\s*[./]\\s*)(?<d3>\\d{1,2})(?<e3>\\.?)(?<w5>\\s*[(（]\\s*)(?<w4>[월화수목금토일])(?=(?:요일)?\\s*[)）])",
  ].join('|'), 'g');
  // 앞 날짜 바로 뒤의 「~ 27.(금)」「~ 27일」「~ 6. 27.」
  const TAIL = /^((?:요일)?\s*[)）]?\s*[~∼～\-–]\s*)(?:(\d{1,2})(\s*[.\/]\s*|\s*월\s*))?(\d{1,2})(\.|\s*일)(?:(\s*[(（]\s*)([월화수목금토일])(?=(?:요일)?\s*[)）]))?(?!\s*\d)/;
  const LAW = /법률|법령|시행령|시행규칙|조례|규정|규칙|고시|훈령|예규|지침|개정|제정|공포|법\s*제\s*\d/;
  const UNIT = '명|개\\s*반|개\\s*학급|학급|개\\s*조|개\\s*팀|팀|모둠|대(?!\\s*[가-힣]*(?:회|상))|만\\s*원|천\\s*원|원';
  const NUM = new RegExp('(?<![\\d,.~])(\\d{1,3}(?:,\\d{3})+|\\d+)(?![\\d%㎜㎝]|,\\d)(\\s*(?:' + UNIT + '))?', 'g');
  const y4 = s => { const n = +s.replace(/\D/g, ''); return n < 100 ? 2000 + n : n; };

  // 법령 줄에 든, 작년보다 앞선 해는 바꾸면 안 돼요.
  const isLaw = (line, year, base) => year < base && LAW.test(line.text);

  function baseYear(doc) {
    const n = {}, add = (y, k) => { n[y] = (n[y] || 0) + k; };
    for (const l of doc.lines) {
      const s = l.text.replace(/https?:\S+/g, '');
      for (const m of s.matchAll(/(?<!\d)(20\d\d|['’‘]?\d\d)\s*학년도/g)) add(y4(m[1]), 6);
      if (!LAW.test(s)) for (const m of s.matchAll(/(?<!\d)(20\d\d)(?=\s*[년.\-/]|\s)/g)) add(+m[1], 2);
    }
    const best = Object.entries(n).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    return best ? +best[0] : null;
  }

  // 찾은 것 하나: line, s~e 자리, kind(date·year·num·nth·url·tel)
  function scan(doc, base) {
    const marks = [], school = doc.lines.some(l => /학년도/.test(l.text));
    for (const l of doc.lines) {
      const t = l.text, used = new Uint8Array(t.length);
      const free = (s, e) => { for (let i = s; i < e; i++) if (used[i]) return false; return true; };
      const put = (s, e, o) => { used.fill(1, s, e); marks.push({ line: l.id, s, e, old: t.slice(s, e), ...o }); };
      for (const m of t.matchAll(/(?:https?:\/\/|www\.)[^\s()（）<>]+/g)) put(m.index, m.index + m[0].length, { kind: 'url' });
      for (const m of t.matchAll(/(?<!\d)0\d{1,2}[-.)]\s?\d{3,4}-\d{4}(?!\d)/g)) put(m.index, m.index + m[0].length, { kind: 'tel' });
      for (const m of t.matchAll(DATE)) {
        const g = m.groups, s = m.index, e = s + m[0].length;
        if (!free(s, e)) continue;
        const yt = g.y || g.y2 || '', mt = g.m || g.m2 || g.m3, dt = g.d || g.d2 || g.d3, w = g.w || g.w2 || g.w4 || '', M = +mt, d0 = +dt;
        let year = yt ? y4(yt) : 0;
        if (!year) { // 해가 안 적힌 날짜는 요일이 맞는 해를 찾아요.
          const c = [base, base + 1].filter(y => { const x = real(y, M, d0); return x && (!w || wd(x) === w); });
          year = c.length === 1 ? c[0] : school && M <= 2 ? base + 1 : base;
        }
        const day = M >= 1 && M <= 12 && d0 >= 1 && real(year, M, d0);
        if (!day) continue;
        const parts = g.y ? [[yt, 'y'], [g.s1], [mt, 'm'], [g.s2], [dt, 'd'], [g.e || ''], [g.w1 || ''], [w, 'w']]
          : g.m2 ? [[yt, 'y'], [g.t1 || ''], [mt, 'm'], [g.t2], [dt, 'd'], [g.e2], [g.w3 || ''], [w, 'w']]
            : [[mt, 'm'], [g.u2], [dt, 'd'], [g.e3], [g.w5], [w, 'w']];
        const law = isLaw(l, year, base);
        put(s, e, { kind: 'date', day: iso(day), year, w, parts, law });
        let prev = day, at = e;
        for (let r; (r = TAIL.exec(t.slice(at)));) { // 기간의 뒷날짜
          const s2 = at + r[1].length, e2 = at + r[0].length;
          let d2 = real(prev.getUTCFullYear(), r[2] ? +r[2] : prev.getUTCMonth() + 1, +r[4]);
          if (d2 && r[2] && d2 < prev) d2 = real(prev.getUTCFullYear() + 1, +r[2], +r[4]);
          if (!d2 || d2 < prev || !free(s2, e2)) break;
          put(s2, e2, { kind: 'date', day: iso(d2), year: d2.getUTCFullYear(), w: r[7] || '', after: iso(prev), law,
            parts: [...(r[2] ? [[r[2], 'm'], [r[3]]] : [['', 'm?', /일/.test(r[5]) ? '월 ' : '. ']]), [r[4], 'd'], [r[5]], [r[6] || ''], [r[7] || '', 'w']] });
          prev = d2; at = e2;
        }
      }
      // 해도 요일도 없는 「5. 8.까지」는 날짜인지 확실하지 않아서, 저절로 바꾸지 않고 물어봐요.
      for (const m of t.matchAll(/(?<![\d.\-/]|\d\s)(\d{1,2})(\.\s?)(\d{1,2})(\.)(?=\s*(?:까지|부터|에(?![가-힣])|이후|이전|[~∼～]|[)）]|$))(?!\s*[)）]?\s*%)/g)) {
        const s = m.index, e = s + m[0].length, M = +m[1], day = M >= 1 && M <= 12 && +m[3] >= 1 && real(school && M <= 2 ? base + 1 : base, M, +m[3]);
        if (day && free(s, e) && !LAW.test(t)) put(s, e, { kind: 'date', day: iso(day), year: day.getUTCFullYear(), w: '', loose: true, law: false, parts: [[m[1], 'm'], [m[2]], [m[3], 'd'], [m[4]]] });
      }
      for (const m of t.matchAll(/(?<![\d,.])(20\d\d|['’‘]\d\d(?=\s*[년.학])|\d\d(?=\s*학년도))(?!\d|,\d|\s*(?:명|원|타|px|시간|개|점))/g)) {
        const s = m.index, e = s + m[0].length;
        if (!free(s, e) || (y4(m[1]) !== base && /[가-힣A-Za-z]/.test(t[s - 1] || ''))) continue; // 「한글2020」 같은 이름
        const year = y4(m[1]), mo = /^\s*[.년\-/]\s*(\d{1,2})(?!\d)/.exec(t.slice(e));
        put(s, e, { kind: 'year', year, month: mo ? +mo[1] : 0, law: isLaw(l, year, base) });
      }
      if (!LAW.test(t)) for (const m of t.matchAll(/제\s?(\d{1,3})(?=\s?(?:회|기)(?![가-힣]))/g)) {
        const e = m.index + m[0].length, s = e - m[1].length;
        if (free(s, e)) put(s, e, { kind: 'nth', n: +m[1] });
      }
      for (const m of t.matchAll(NUM)) {
        const s = m.index, e = s + m[1].length;
        if (free(s, e) && (m[2] || (m[1].includes(',') && !LAW.test(t)))) put(s, e, { kind: 'num', unit: (m[2] || '').replace(/\s/g, '') });
      }
    }
    return marks.sort((a, b) => a.line - b.line || a.s - b.s);
  }

  // 저절로 바꿀 해인지: 작년이거나, 작년 학년도에 든 다음 해 1·2월이면 그래요.
  const inBase = (m, base) => !m.law && !m.loose && (m.year === base || (m.year === base + 1 && (m.kind === 'date' ? +m.day.slice(5, 7) <= 2 : m.month > 0 && m.month <= 2)));

  const writeYear = (old, y) => old.replace(/\D/g, '').length === 2 ? (/^\D/.test(old) ? old[0] : '') + String(y % 100).padStart(2, '0') : String(y);
  function writeDate(m, day, prevNew) {
    const t = new Date(day), M = t.getUTCMonth() + 1, z = m.parts.some(p => (p[1] === 'm' || p[1] === 'd') && /^0/.test(p[0])), pad = n => z ? String(n).padStart(2, '0') : String(n);
    return m.parts.map(([s, k, sep]) => k === 'y' ? (s ? writeYear(s, t.getUTCFullYear()) : '') : k === 'm' ? pad(M) : k === 'd' ? pad(t.getUTCDate()) : k === 'w' ? (s ? wd(t) : '')
      : k === 'm?' ? (prevNew && prevNew.slice(5, 7) !== day.slice(5, 7) ? M + sep : '') : s).join('');
  }

  /* ---------- 5. 계획: 무엇을 무엇으로 바꿀지 ---------- */
  // 처음에 권하는 값이에요. 선생님이 화면에서 바꿔요.
  //   dates[].next=새 날짜(''면 그대로), nums[i]=새 숫자, more[i]=저절로 안 바꾸는 것도 바꾸기, hand[줄]=직접 고친 글
  function plan(doc, base, target) {
    const marks = scan(doc, base), gap = target - base, dates = new Map();
    for (const m of marks) if (m.kind === 'date' && inBase(m, base)) {
      if (!dates.has(m.day)) dates.set(m.day, { old: m.day, marks: [], w: false });
      const g = dates.get(m.day); g.marks.push(m); g.w = g.w || !!m.w;
    }
    for (const g of dates.values()) {
      const t = new Date(g.old), y = t.getUTCFullYear() + gap;
      g.sameDate = iso(sameDate(t, y)); g.sameWeekday = iso(sameWeekday(t, y));
      g.next = !g.w && (!offReason(new Date(g.sameDate)) || offReason(t)) ? g.sameDate : g.sameWeekday;
    }
    return { base, target, marks, dates: [...dates.values()].sort((a, b) => a.old < b.old ? -1 : 1), nums: {}, more: {}, hand: {} };
  }

  function build(doc, p) {
    const to = new Map(p.dates.map(g => [g.old, g.next])), ops = new Map(), gap = p.target - p.base, out = new Map();
    p.marks.forEach((m, i) => {
      let now = m.old;
      const auto = (m.kind === 'date' || m.kind === 'year') && inBase(m, p.base);
      if (m.kind === 'date') {
        if (auto) { if (to.get(m.day)) now = writeDate(m, to.get(m.day), m.after && (to.get(m.after) || m.after)); }
        else if (p.more[i]) { const t = new Date(m.day); now = writeDate(m, iso((m.w ? sameWeekday : sameDate)(t, m.year + gap))); }
      } else if (m.kind === 'year' && (auto || p.more[i])) now = writeYear(m.old, m.year + gap);
      else if (m.kind === 'nth' && p.more[i]) now = String(m.n + gap);
      else if (m.kind === 'num' && p.nums[i]) now = p.nums[i];
      if (now !== m.old) { if (!ops.has(m.line)) ops.set(m.line, []); ops.get(m.line).push({ s: m.s, e: m.e, now, i }); }
    });
    for (const l of doc.lines) {
      const list = ops.get(l.id) || [], hand = p.hand[l.id];
      if (hand !== undefined) { if (hand !== l.text || list.length) out.set(l.id, { text: hand, ops: diff(l.text, hand), hand: true }); continue; }
      if (!list.length) continue;
      let text = l.text;
      for (const o of [...list].reverse()) text = text.slice(0, o.s) + o.now + text.slice(o.e);
      out.set(l.id, { text, ops: list, hand: false });
    }
    return out;
  }

  // 직접 고친 줄은 낱말끼리 견줘 바뀐 낱말만 갈아 끼워요. 그래야 굵은 글씨 같은 모양이 남아요.
  function diff(a, b) {
    const cut = s => s.match(/\s|[^\s]+/g) || [], A = cut(a), B = cut(b), n = A.length, m = B.length, ops = [];
    const add = (s, e, now) => { const q = ops[ops.length - 1]; if (q && q.e === s) { q.e = e; q.now += now; } else ops.push({ s, e, now }); };
    if (n * m > 250000) add(0, a.length, b);
    else {
      const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); // 가장 긴 같은 차례
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      for (let i = 0, j = 0, at = 0; i < n || j < m;) {
        if (i < n && j < m && A[i] === B[j]) { at += A[i].length; i++; j++; }
        else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) { add(at, at + A[i].length, ''); at += A[i++].length; }
        else add(at, at, B[j++]);
      }
    }
    return ops.map(({ s, e, now }) => { // 낱말 안에서도 앞뒤 같은 글자는 빼요.
      while (s < e && now && a[s] === now[0]) { now = now.slice(1); s++; }
      while (s < e && now && a[e - 1] === now[now.length - 1]) { now = now.slice(0, -1); e--; }
      return { s, e, now };
    }).filter(o => o.s < o.e || o.now);
  }

  // 내기 전에 한 번 더 볼 곳: 작년 것이 남은 곳과, 해마다 바뀌기 쉬운 줄
  const ASK = [[/담당|감독|인솔|강사|책임자|위원장/, '맡은 사람'], [/장소|집결지|행선지/, '장소'], [/업체|기관명|계약/, '업체나 기관']];
  function leftovers(doc, p, built) {
    const out = [], seen = new Set(), say = o => { const k = [o.line, o.why, o.old].join('/'); if (!seen.has(k)) { seen.add(k); out.push(o); } };
    const left = new Set(p.dates.filter(g => !g.next).map(g => g.old));
    p.marks.forEach((m, i) => {
      const b = built.get(m.line);
      if (b && b.hand && !b.text.includes(m.old)) return;
      const o = { line: m.line, old: m.old, mark: i };
      if (m.kind === 'year' || m.kind === 'date') {
        if (m.law) say({ ...o, why: 'law' });
        else if (!inBase(m, p.base)) { if (m.year !== p.target || p.more[i]) say({ ...o, why: m.loose ? 'loose' : 'other', can: true, year: m.year }); }
        else if (m.kind === 'date' && left.has(m.day)) say({ ...o, why: 'stay' });
      } else if (m.kind === 'nth') say({ ...o, why: 'nth', can: true, n: m.n });
      else if (m.kind === 'url' || m.kind === 'tel') say({ ...o, why: m.kind });
    });
    for (const [id, b] of built) if (b.hand && new RegExp('(?<!\\d)' + p.base + '(?!\\d)').test(b.text)) say({ line: id, old: String(p.base), why: 'again' });
    for (const l of doc.lines) { const a = l.text.trim().length < 45 && !/니다/.test(l.text) && ASK.find(x => x[0].test(l.text)); if (a) say({ line: l.id, why: 'ask', what: a[1] }); }
    return out;
  }

  /* ---------- 6. 새 파일 만들기 ---------- */
  // 바뀐 글자만 원본(xml)에 갈아 끼워요. 바뀐 문단의 줄 자리 정보(linesegarray)는 지워서, 한글이 열 때 줄바꿈을 다시 계산하게 해요.
  function patchSection(doc, sec, built) {
    const cuts = [], xml = doc.secs[sec].xml, segs = new Set();
    for (const [id, b] of built) {
      const l = doc.lines[id];
      if (l.sec !== sec || !b.ops.length) continue;
      for (const o of b.ops) {
        const span = l.pos.slice(o.s, o.e).filter(Boolean), now = esc(o.now.replace(/[\u0000-\u001f]/g, ' '));
        if (span.length) span.forEach(([a, z], k) => cuts.push([a, z, k ? '' : now]));
        else {
          const before = l.pos.slice(0, o.s).filter(Boolean).pop(), after = l.pos.slice(o.s).find(Boolean), at = before ? before[1] : after ? after[0] : -1;
          if (at >= 0) cuts.push([at, at, now]);
        }
      }
      for (let q = l; q; q = doc.lines[q.up]) q.segs.forEach(s => segs.add(s));
    }
    for (const [a, z] of segs) cuts.push([a, z, '']);
    cuts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let out = '', at = 0;
    for (const [a, z, s] of cuts) { out += xml.slice(at, a) + s; at = z; }
    return out + xml.slice(at);
  }
  async function save(doc, built) {
    const files = [], pairs = [...built].map(([id, b]) => [doc.lines[id].text.trim(), b.text.trim()]).filter(x => x[0].length > 3);
    const fix = s => pairs.reduce((q, [a, z]) => q.split(a).join(z), s);
    for (const f of doc.files) {
      const i = doc.secs.findIndex(s => s.name === f.name);
      let old = null, now = null;
      if (i >= 0) { old = doc.secs[i].xml; now = patchSection(doc, i, built); }
      else if (/^Preview\/PrvText\.txt$/.test(f.name)) { old = await readText(f); now = fix(old); } // 미리 보기 글과 문서 제목에도 작년이 남지 않게 해요.
      else if (/\.hpf$/.test(f.name)) { old = await readText(f); now = old.replace(/(<opf:title>)([^<]*)(<\/opf:title>)/, (_, a, t, z) => a + esc(fix(unesc(t))) + z); }
      files.push(old === now ? f : await writeText(f, now));
    }
    return makeZip(files);
  }
  function newName(name, base, target) {
    const s = name.replace(/\.hwpx$/i, '');
    const n = s.replace(new RegExp('(?<!\\d)' + base + '(?!\\d)', 'g'), target).replace(new RegExp('(?<!\\d)' + String(base % 100).padStart(2, '0') + '(?=\\s*학년도)', 'g'), String(target % 100).padStart(2, '0'));
    return (n === s ? s + '_' + target : n) + '.hwpx';
  }

  const api = { open, makeZip, writeText, baseYear, plan, build, diff, leftovers, save, newName, holidays, offReason, inBase, iso, wd, DocError };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.PlanFix = api;
})(typeof self !== 'undefined' ? self : globalThis);
